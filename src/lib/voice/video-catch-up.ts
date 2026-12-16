import 'server-only';
import type postgres from 'postgres';
import { deleteVideos, ensureVideo, partBVideoInput, videoFor } from './server-video';
import { listPublic } from './public-store';

type Sql = postgres.Sql;

/**
 * The videos made after the fact (Nate, 2026-12-16): published Part B storyboards whose video is missing (published
 * before videos, or the video failed). Only storyboards have videos (Nate, 2026-12-16: "videos only for published Part B
 * storyboards, not for takes"). The same video, made the same way (on the site's server, src/lib/voice/server-video.ts)
 * at the same address; an admin makes them one at a time from /admin/videos, oldest first. It also counts any take
 * video files left (under takes/<id>/video-, for every take, live or not) and removes them on the admin's tap.
 */
export type CatchUpItem = { kind: 'part-b'; id: string; title: string; by: string | null; url: string | null };

export async function catchUpList(sql: Sql): Promise<CatchUpItem[]> {
  const pubs = await sql`select id::text, speech_id, name, published_at from studio.part_b_publications where unpublished_at is null order by published_at`;
  const out: CatchUpItem[] = [];
  for (const p of pubs) out.push({ kind: 'part-b', id: String(p.id), title: String(p.speech_id), by: (p.name as string | null) ?? null, url: await videoFor(await partBVideoInput(sql, String(p.id))) });
  return out;
}

/** Make one storyboard's video now (if it isn't there yet), and how long it took on this server. */
export async function catchUpOne(sql: Sql, id: string): Promise<{ url: string | null; seconds: number; made: boolean } | null> {
  const input = await partBVideoInput(sql, id);
  if (!input) return null;
  const had = await videoFor(input);
  if (had) return { url: had, seconds: 0, made: false };
  const t0 = Date.now();
  const url = await ensureVideo(input);
  const seconds = Math.round((Date.now() - t0) / 100) / 10;
  console.log(`video made part-b ${id} in ${seconds} s`);
  return { url, seconds, made: true };
}

/** The take video files left in the public bucket (every take, live or not): their keys. */
export async function takeVideoFiles(sql: Sql): Promise<string[]> {
  const ids = (await sql`select id::text from studio.voice_publications where kind = 'take'`).map((r) => String(r.id));
  const keys: string[] = [];
  for (const id of ids) keys.push(...(await listPublic(`takes/${id}/video-`)).filter((k) => k.endsWith('.mp4')));
  return keys;
}

/** Remove every take video file: how many were removed. */
export async function deleteTakeVideos(sql: Sql): Promise<number> {
  const ids = (await sql`select id::text from studio.voice_publications where kind = 'take'`).map((r) => String(r.id));
  let n = 0;
  for (const id of ids) n += await deleteVideos('take', id);
  return n;
}
