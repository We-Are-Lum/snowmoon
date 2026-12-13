import 'server-only';
import type postgres from 'postgres';
import { GroupError } from '../store';

/**
 * Working groups in Discord: which Shot or Design a Discord thread is linked to (studio.group_discord_threads,
 * NEXT_groups_discord.sql), and what the commands read. Every function takes the groups the person belongs to, or the
 * group's key, and never reaches another group's work. The lead-only rule for linking is the caller's (interactions.ts).
 */
type Sql = postgres.Sql;
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export type ItemHome = { itemId: number; group: string; label: string; kind: string; board: string };

/** A Shot or Design, with its group, its name and its Scene's or Study's title. */
export async function itemHome(sql: Sql, itemId: number): Promise<ItemHome | null> {
  if (!Number.isSafeInteger(itemId) || itemId <= 0) return null;
  const [r] = await sql<{ id: string; group_key: string; label: string; kind: string; title: string }[]>`
    select i.id, b.group_key, i.label, i.kind, b.title from studio.group_items i join studio.group_boards b on b.id = i.board_id where i.id = ${itemId}`;
  return r ? { itemId: n(r.id)!, group: r.group_key, label: r.label, kind: r.kind, board: r.title } : null;
}

/** The Shot or Design a thread is linked to, or null. */
export async function threadItem(sql: Sql, channelId: string): Promise<ItemHome | null> {
  if (!/^\d{17,20}$/.test(channelId)) return null;
  const [r] = await sql<{ item_id: string }[]>`select item_id from studio.group_discord_threads where channel_id = ${channelId}`;
  return r ? itemHome(sql, n(r.item_id)!) : null;
}

/** Links a thread to a Shot or Design of this group (linking again moves it). */
export async function linkThread(sql: Sql, group: string, channelId: string, itemId: number, by: number): Promise<ItemHome> {
  if (!/^\d{17,20}$/.test(channelId)) throw new GroupError('not a Discord thread');
  const home = await itemHome(sql, itemId);
  if (!home || home.group !== group) throw new GroupError('no such Shot or Design', 404);
  await sql`insert into studio.group_discord_threads (channel_id, item_id, linked_by) values (${channelId}, ${itemId}, ${by})
    on conflict (channel_id) do update set item_id = excluded.item_id, linked_by = excluded.linked_by, linked_at = now()`;
  return home;
}

/** Unlinks a thread, only if it is linked to this group's work. */
export async function unlinkThread(sql: Sql, group: string, channelId: string): Promise<boolean> {
  const r = await sql`delete from studio.group_discord_threads t using studio.group_items i, studio.group_boards b
    where t.channel_id = ${channelId} and i.id = t.item_id and b.id = i.board_id and b.group_key = ${group}`;
  return r.count > 0;
}

/** The Version a Shot or Design shows: its pick, else its newest (as the site shows it). */
export async function shownVersion(sql: Sql, group: string, itemId: number): Promise<{ id: number; n: number; imageKey: string } | null> {
  const [r] = await sql<{ id: string; n: number; image_key: string }[]>`
    select v.id, v.n, v.image_key from studio.group_versions v join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id
    where v.item_id = ${itemId} and b.group_key = ${group}
    order by (v.id = (select cp.version_id from studio.group_current_picks cp where cp.item_id = ${itemId})) desc nulls last, v.n desc limit 1`;
  return r ? { id: n(r.id)!, n: r.n, imageKey: r.image_key } : null;
}

/** A Version's Shot or Design, number and group, for a button or box that names it. */
export async function versionItem(sql: Sql, versionId: number): Promise<(ItemHome & { versionId: number; n: number }) | null> {
  if (!Number.isSafeInteger(versionId) || versionId <= 0) return null;
  const [r] = await sql<{ item_id: string; n: number }[]>`select item_id, n from studio.group_versions where id = ${versionId}`;
  const home = r ? await itemHome(sql, n(r.item_id)!) : null;
  return home ? { ...home, versionId, n: r.n } : null;
}

/** Shots and Designs of these groups whose name or Scene/Study matches what was typed (for Discord's autocomplete; at most 25). */
export async function searchItems(sql: Sql, groups: string[], typed: string): Promise<ItemHome[]> {
  if (!groups.length) return [];
  const like = `%${typed.replace(/[\\%_]/g, (c) => `\\${c}`).slice(0, 80)}%`;
  const rows = await sql<{ id: string; group_key: string; label: string; kind: string; title: string }[]>`
    select i.id, b.group_key, i.label, i.kind, b.title from studio.group_items i join studio.group_boards b on b.id = i.board_id
    where b.group_key in ${sql(groups)} and (i.label ilike ${like} or b.title ilike ${like})
    order by b.title, i.label limit 25`;
  return rows.map((r) => ({ itemId: n(r.id)!, group: r.group_key, label: r.label, kind: r.kind, board: r.title }));
}

/**
 * A picture a member chose with "Add as upload" (or /upload), held while Discord's form is open (Nate, 2026-12-08,
 * decision 5; NEXT_groups_discord_uploads.sql): the form must be Discord's first answer and doesn't carry the picture's
 * link back, so the link waits here, at most 15 minutes. Used once; then the Upload it became is linked and the link
 * cleared (or cleared if the copy failed). Links never used are deleted after a day.
 */
export type HeldPicture = { id: number; group: string; person: number; channelId: string; messageId: string | null; url: string; contentType: string; size: number };
export const HOLD_MINUTES = 15;

export async function holdPicture(sql: Sql, p: Omit<HeldPicture, 'id'>): Promise<number> {
  await sql`delete from studio.group_discord_uploads where used_at is null and expires_at < now() - interval '1 day'`;
  const [r] = await sql<{ id: string }[]>`insert into studio.group_discord_uploads (group_key, person, channel_id, message_id, attachment_url, content_type, size_bytes, expires_at)
    values (${p.group}, ${p.person}, ${p.channelId}, ${p.messageId}, ${p.url}, ${p.contentType}, ${p.size}, now() + make_interval(mins => ${HOLD_MINUTES})) returning id`;
  return n(r.id)!;
}

/** The form came back: the held picture, used once, only by the member who chose it and only in time; else null. */
export async function useHeldPicture(sql: Sql, id: number, person: number): Promise<HeldPicture | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const [r] = await sql<{ id: string; group_key: string; person: string; channel_id: string; message_id: string | null; attachment_url: string; content_type: string; size_bytes: number }[]>`
    update studio.group_discord_uploads set used_at = now() where id = ${id} and person = ${person} and used_at is null and expires_at > now()
    returning id, group_key, person, channel_id, message_id, attachment_url, content_type, size_bytes`;
  return r ? { id: n(r.id)!, group: r.group_key, person: n(r.person)!, channelId: r.channel_id, messageId: r.message_id, url: r.attachment_url, contentType: r.content_type, size: r.size_bytes } : null;
}

/** The Upload it became; the Discord link is cleared at the same time. */
export async function linkHeldPicture(sql: Sql, id: number, uploadId: number): Promise<void> {
  await sql`update studio.group_discord_uploads set upload_id = ${uploadId}, attachment_url = null where id = ${id}`;
}

/** The copy failed: the link is cleared all the same (the member uses "Add as upload" again). */
export async function clearHeldLink(sql: Sql, id: number): Promise<void> {
  await sql`update studio.group_discord_uploads set attachment_url = null where id = ${id} and upload_id is null`;
}
