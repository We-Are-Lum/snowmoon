import { createPublicKey, verify } from 'node:crypto';
import { xEnv } from '../../x-posts/apis';

/**
 * Working groups in Discord (docs/proposals/working-groups-discord.md): the settings, and Discord's request signature.
 * The same Discord app as X posts (branch x-posts): the same DISCORD_PUBLIC_KEY, DISCORD_APPLICATION_ID,
 * DISCORD_BOT_TOKEN and DISCORD_GUILD_ID, so there is never a second bot. One setting is the working groups' own:
 * DISCORD_GROUPS_ROLES, each group's role in the Snowmoon server ("ep1:<role ID>"), which the bot gives a member's
 * connected Discord account so the group's channels show (Nate, 2026-12-08: "Anyone in a group can see its Discord
 * channels"). Who is who is the site's: each person connects their own Discord account (src/lib/discord/connections.ts),
 * which replaced DISCORD_GROUPS_MEMBERS. Read when asked, never at import; a missing value is an empty string (or an
 * empty map), and every check then refuses. Discord's API address comes from X posts' settings (DISCORD_API_URL points
 * it at a stand-in for the tests).
 */
export type GroupsDiscordEnv = {
  publicKey: string;
  applicationId: string;
  botToken: string;
  guildId: string;
  /** Group key → the group's role in the server. */
  roles: ReadonlyMap<string, string>;
  discordApi: string;
};

/** "ep1:123456789012345678,other:234567890123456789": only well-formed pairs; a group listed twice counts for neither. */
export function parseRoles(s: string): Map<string, string> {
  const out = new Map<string, string>(), twice = new Set<string>();
  for (const pair of s.split(',')) {
    const m = pair.trim().match(/^([a-z0-9][a-z0-9-]{1,39}):(\d{17,20})$/);
    if (!m) continue;
    if (out.has(m[1])) twice.add(m[1]);
    out.set(m[1], m[2]);
  }
  for (const g of twice) out.delete(g);
  return out;
}

export function groupsDiscordEnv(e: NodeJS.ProcessEnv = process.env): GroupsDiscordEnv {
  return {
    publicKey: e.DISCORD_PUBLIC_KEY ?? '',
    applicationId: e.DISCORD_APPLICATION_ID ?? '',
    botToken: e.DISCORD_BOT_TOKEN ?? '',
    guildId: e.DISCORD_GUILD_ID ?? '',
    roles: parseRoles(e.DISCORD_GROUPS_ROLES ?? ''),
    // Discord's API address is X posts' (one app, one place): DISCORD_API_URL, else Discord's own.
    discordApi: xEnv(e).discordApi,
  };
}

/** DER prefix that turns a raw 32-byte Ed25519 public key into an SPKI key Node can read. */
const ED25519_SPKI = Buffer.from('302a300506032b6570032100', 'hex');
/** A request older than this is refused, so a captured one can't be replayed later. */
export const MAX_AGE_SECONDS = 5 * 60;

/** Discord's signature: Ed25519 over timestamp + raw body, with the app's public key (as branch x-posts checks it). */
export function verifyDiscord(publicKeyHex: string, signatureHex: string | null, timestamp: string | null, body: string, now = Date.now()): boolean {
  if (!/^[0-9a-f]{64}$/i.test(publicKeyHex) || !signatureHex || !/^[0-9a-f]{128}$/i.test(signatureHex) || !timestamp || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > MAX_AGE_SECONDS) return false;
  try {
    const key = createPublicKey({ key: Buffer.concat([ED25519_SPKI, Buffer.from(publicKeyHex, 'hex')]), format: 'der', type: 'spki' });
    return verify(null, Buffer.from(timestamp + body), key, Buffer.from(signatureHex, 'hex'));
  } catch {
    return false;
  }
}
