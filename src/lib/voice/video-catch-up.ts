import 'server-only';
import type postgres from 'postgres';
import { PART_B } from './part-b';
import { ensureVideo, partBVideoInput, takeVideoInput, videoFor } from './server-video';

type Sql = postgres.Sql;

/**
 * The videos made after the fact (Nate, 2026-12-16): live takes and published Part B storyboards published before the
 * site made videos, or whose video failed. The same video, made the same way (on the site's server, src/lib/voice/
 * server-video.ts) at the same address; an admin makes them one at a time from /admin/videos. Part A's winning take
 * first, then the takes oldest first, then the storyboards.
 */
export type CatchUpItem = { kind: 'take' | 'part-b'; id: string; title: string; by: string | null; url: string | null };

export async function catchUpList(sql: Sql): Promise<CatchUpItem[]> {
  const winners = new Set(PART_B.takes.filter((t) => t.winner).map((t) => t.publicationId));
  const takes = await sql`select id::text, recipe->'speech'->>'title' as title, recipe->'performer'->>'name' as by, published_at from studio.voice_publications
    where kind = 'take' and taken_down_at is null and hidden_at is null order by published_at`;
  const pubs = await sql`select id::text, speech_id, name, published_at from studio.part_b_publications where unpublished_at is null order by published_at`;
  const out: CatchUpItem[] = [];
  for (const t of [...takes].sort((a, b) => Number(winners.has(String(b.id))) - Number(winners.has(String(a.id))))) {
    out.push({ kind: 'take', id: String(t.id), title: String(t.title ?? 'A take'), by: (t.by as string | null) ?? null, url: await videoFor(await takeVideoInput(sql, String(t.id))) });
  }
  for (const p of pubs) out.push({ kind: 'part-b', id: String(p.id), title: String(p.speech_id), by: (p.name as string | null) ?? null, url: await videoFor(await partBVideoInput(sql, String(p.id))) });
  return out;
}

/** Make one item's video now (if it isn't there yet), and how long it took on this server. */
export async function catchUpOne(sql: Sql, kind: 'take' | 'part-b', id: string): Promise<{ url: string | null; seconds: number; made: boolean } | null> {
  const input = kind === 'take' ? await takeVideoInput(sql, id) : await partBVideoInput(sql, id);
  if (!input) return null;
  const had = await videoFor(input);
  if (had) return { url: had, seconds: 0, made: false };
  const t0 = Date.now();
  const url = await ensureVideo(input);
  const seconds = Math.round((Date.now() - t0) / 100) / 10;
  console.log(`video made ${kind} ${id} in ${seconds} s`);
  return { url, seconds, made: true };
}
