import 'server-only';
import { createHash, randomInt } from 'node:crypto';
import type postgres from 'postgres';

/**
 * A person's Discord account, connected to their account on the site (Nate, 2026-12-08: decision 1 of
 * docs/proposals/working-groups-group-page-and-discord.md, "The site is the record of who's who; each person connects
 * their Discord account to their site account (replacing DISCORD_GROUPS_MEMBERS)"; answer 3, "Connect Discord by
 * one-time code (/connect). The code: at least 8 random characters, single use, 10 minutes, and a limit on wrong tries
 * per Discord user"). Tables: NEXT_discord_connections.sql.
 *
 * A signed-in working group member makes a code on the site; typed with /connect in the Snowmoon server, it connects
 * the Discord account that typed it to the person who made it. The code is shown once and kept only as its sha256.
 * Connecting again (either side) ends the earlier connection ("replaced"); rows are never deleted, so the history stays.
 */
type Sql = postgres.Sql;

export const CONNECT = {
  /** Characters in a code: 10 from 30 (about 49 bits). */
  length: 10,
  minutes: 10,
  /** Codes a person may make in an hour. */
  codesPerHour: 5,
  /** Wrong codes a Discord account may type in an hour; after that, even a right one is refused until the hour passes. */
  missesPerHour: 5,
} as const;
/** No 0/O, 1/I/L or U: easy to read and type. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{${CONNECT.length}}$`);
const isDiscordId = (s: unknown): s is string => typeof s === 'string' && /^\d{17,20}$/.test(s);
const hash = (code: string) => createHash('sha256').update(code, 'utf8').digest('hex');

export function newCode(): string {
  let s = '';
  for (let k = 0; k < CONNECT.length; k++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}
/** As shown and typed: "K7Q4M-ZP2XB". */
export const showCode = (code: string) => `${code.slice(0, 5)}-${code.slice(5)}`;
/** What someone typed, as a code: capitals, without spaces or dashes; null if it can't be one. */
export function normalizeCode(typed: string): string | null {
  const s = String(typed ?? '').toUpperCase().replace(/[\s-]/g, '');
  return CODE_RE.test(s) ? s : null;
}

export type MadeCode = { ok: true; code: string; expiresAt: string } | { ok: false; why: 'too-many' };

/** A new one-time code for this person (at most CONNECT.codesPerHour an hour). Codes and misses older than a day go. */
export async function makeConnectCode(sql: Sql, person: number): Promise<MadeCode> {
  if (!Number.isSafeInteger(person) || person === 0) throw new Error('bad person');
  return (await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${`discord-code:${person}`}))`;
    await tx`delete from studio.discord_connect_codes where made_at < now() - interval '1 day'`;
    await tx`delete from studio.discord_connect_misses where at < now() - interval '1 day'`;
    const [c] = await tx<{ n: number }[]>`select count(*)::int as n from studio.discord_connect_codes where person = ${person} and made_at > now() - interval '1 hour'`;
    if (c.n >= CONNECT.codesPerHour) return { ok: false, why: 'too-many' };
    const code = newCode();
    const [r] = await tx<{ expires_at: Date }[]>`insert into studio.discord_connect_codes (code_hash, person, expires_at)
      values (${hash(code)}, ${person}, now() + make_interval(mins => ${CONNECT.minutes})) returning expires_at`;
    return { ok: true, code, expiresAt: new Date(r.expires_at).toISOString() };
  })) as MadeCode;
}

export type UsedCode =
  | { ok: true; person: number; endedDiscordIds: string[] }
  | { ok: false; why: 'wrong' | 'too-many-tries' };

/**
 * A Discord account types a code. Right, unused and in time: that account is connected to the code's person (ending
 * either side's earlier connection) and the code is used up. Anything else counts as a wrong try; after
 * CONNECT.missesPerHour wrong tries in an hour, every try is refused until the hour passes. `endedDiscordIds` are the
 * other Discord accounts whose connection this ended (the person's earlier account), so their group roles can go.
 */
export async function useConnectCode(sql: Sql, discordUserId: string, typed: string): Promise<UsedCode> {
  if (!isDiscordId(discordUserId)) return { ok: false, why: 'wrong' };
  return (await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${`discord-try:${discordUserId}`}))`;
    const [m] = await tx<{ n: number }[]>`select count(*)::int as n from studio.discord_connect_misses where discord_user_id = ${discordUserId} and at > now() - interval '1 hour'`;
    if (m.n >= CONNECT.missesPerHour) return { ok: false, why: 'too-many-tries' };
    const code = normalizeCode(typed);
    // One atomic step (Nate, 2026-12-09): a single update that only succeeds while the code is unused and in time, so
    // two uses at once can't both succeed (the second waits for the first, then finds it used).
    const [c] = code ? await tx<{ person: string }[]>`update studio.discord_connect_codes set used_at = now(), used_by = ${discordUserId}
      where code_hash = ${hash(code)} and used_at is null and expires_at > now() returning person` : [];
    if (!code || !c) {
      await tx`insert into studio.discord_connect_misses (discord_user_id) values (${discordUserId})`;
      return { ok: false, why: m.n + 1 >= CONNECT.missesPerHour ? 'too-many-tries' : 'wrong' };
    }
    const person = Number(c.person);
    // One person's two codes used at once, from two Discord accounts: one after the other.
    await tx`select pg_advisory_xact_lock(hashtext(${`discord-person:${person}`}))`;
    const ended = await tx<{ discord_user_id: string }[]>`update studio.discord_connections set ended_at = now(), ended_by = 'replaced'
      where ended_at is null and (person = ${person} or discord_user_id = ${discordUserId}) returning discord_user_id`;
    await tx`insert into studio.discord_connections (person, discord_user_id) values (${person}, ${discordUserId})`;
    return { ok: true, person, endedDiscordIds: [...new Set(ended.map((e) => e.discord_user_id))].filter((d) => d !== discordUserId) };
  })) as UsedCode;
}

/** The person a Discord account is connected to, or null. */
export async function personForDiscord(sql: Sql, discordUserId: string): Promise<number | null> {
  if (!isDiscordId(discordUserId)) return null;
  const [r] = await sql<{ person: string }[]>`select person from studio.discord_connections where discord_user_id = ${discordUserId} and ended_at is null`;
  return r ? Number(r.person) : null;
}

/** This person's live connection: since when (the Discord user ID stays on the server). */
export async function connectionOf(sql: Sql, person: number): Promise<{ since: string; discordUserId: string } | null> {
  const [r] = await sql<{ connected_at: Date; discord_user_id: string }[]>`select connected_at, discord_user_id from studio.discord_connections where person = ${person} and ended_at is null`;
  return r ? { since: new Date(r.connected_at).toISOString(), discordUserId: r.discord_user_id } : null;
}

/** Disconnect, from the site: ends this person's connection. Returns the Discord account it ended, or null. */
export async function disconnectPerson(sql: Sql, person: number): Promise<string | null> {
  const [r] = await sql<{ discord_user_id: string }[]>`update studio.discord_connections set ended_at = now(), ended_by = 'person'
    where person = ${person} and ended_at is null returning discord_user_id`;
  return r?.discord_user_id ?? null;
}

/** Disconnect, from Discord (/disconnect): ends this Discord account's connection. Returns the person it was, or null. */
export async function disconnectDiscord(sql: Sql, discordUserId: string): Promise<number | null> {
  if (!isDiscordId(discordUserId)) return null;
  const [r] = await sql<{ person: string }[]>`update studio.discord_connections set ended_at = now(), ended_by = 'person'
    where discord_user_id = ${discordUserId} and ended_at is null returning person`;
  return r ? Number(r.person) : null;
}

/** Every live connection, for matching a group's Discord role to its members. */
export async function liveConnections(sql: Sql): Promise<{ person: number; discordUserId: string }[]> {
  const rows = await sql<{ person: string; discord_user_id: string }[]>`select person, discord_user_id from studio.discord_connections where ended_at is null order by id`;
  return rows.map((r) => ({ person: Number(r.person), discordUserId: r.discord_user_id }));
}
