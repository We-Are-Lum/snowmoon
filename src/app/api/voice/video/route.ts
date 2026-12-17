import { NextResponse } from 'next/server';
import { db } from '~/lib/db';
import { getPerson } from '~/lib/auth';
import { voiceTestPerson } from '~/lib/voice/flag';
import { noStore } from '~/lib/voice/server';
import { ensureVideo, later, partBVideoInput, videoFor, videoOwner } from '~/lib/voice/server-video';

/**
 * A published Part B storyboard's video (Nate, 2026-12-15; storyboards only since 2026-12-16). GET ?kind=part-b&id=: its address once made
 * ({ url }), or { url: null } while it is being made; 404 if it isn't live (never published, unpublished, taken down or
 * hidden). Videos are public, as the take or storyboard is. POST {kind, id}: its owner asks for it to be made when it
 * isn't there (a video that failed, or a take published before videos), once: never made again if it exists.
 */
export const maxDuration = 300;

// Part B storyboards only (Nate, 2026-12-16): a take has no video; ?kind=take answers 404.
const kindOf = (k: unknown) => (k === 'part-b' ? k : null);
const inputFor = async (sql: NonNullable<ReturnType<typeof db>>, _kind: 'part-b', id: string) => partBVideoInput(sql, id);

export async function GET(request: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  const q = new URL(request.url).searchParams;
  const kind = kindOf(q.get('kind'));
  const id = String(q.get('id') ?? '');
  if (!kind || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const input = await inputFor(sql, kind, id);
  if (!input) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: noStore });
  // Whether the one asking made it (2026-12-16): its page then offers its maker the video (and "Try again").
  const who = voiceTestPerson(request) ?? (await getPerson(request).catch(() => null));
  const mine = who !== null && (await videoOwner(sql, kind, id)) === who;
  return NextResponse.json({ url: await videoFor(input), mine }, { headers: noStore });
}

export async function POST(request: Request) {
  const fid = voiceTestPerson(request) ?? (await getPerson(request));
  if (fid === null) return NextResponse.json({ error: 'Sign in' }, { status: 401 });
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  const b = (await request.json().catch(() => ({}))) as { kind?: unknown; id?: unknown };
  const kind = kindOf(b.kind);
  const id = String(b.id ?? '');
  if (!kind || (await videoOwner(sql, kind, id)) !== fid) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: noStore });
  const input = await inputFor(sql, kind, id);
  if (!input) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: noStore });
  const url = await videoFor(input);
  if (!url) later(() => ensureVideo(input));
  return NextResponse.json({ url, making: !url }, { headers: noStore });
}
