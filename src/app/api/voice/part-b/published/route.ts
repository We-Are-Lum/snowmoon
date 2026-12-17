import { NextResponse } from 'next/server';
import { db } from '~/lib/db';
import { noStore } from '~/lib/voice/server';
import { PART_B } from '~/lib/voice/part-b';
import { listPublishedPartB, partBSource } from '~/lib/voice/part-b-server';

/**
 * "Published storyboards" (Nate, 2026-12-17): GET ?speech=<id>&before=<iso>: the live published Part B storyboards,
 * newest first, 24 at a time, and the speeches to filter by. Public, as each storyboard's page is; read-only.
 */
export async function GET(request: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  const q = new URL(request.url).searchParams;
  const items = await listPublishedPartB(sql, { speech: q.get('speech'), before: q.get('before') });
  const speeches = (await Promise.all(PART_B.takes.map(async (t) => ({ id: t.speechId, title: (await partBSource(sql, t.speechId).catch(() => null))?.take.title ?? null })))).filter((s): s is { id: string; title: string } => !!s.title);
  return NextResponse.json({ items, speeches, more: items.length === 24 }, { headers: noStore });
}
