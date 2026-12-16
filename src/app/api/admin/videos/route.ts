import { NextResponse } from 'next/server';
import { getFid } from '~/lib/auth';
import { isAdmin } from '~/lib/admins';
import { db } from '~/lib/db';
import { catchUpList, catchUpOne } from '~/lib/voice/video-catch-up';

/**
 * /admin/videos' data (Nate, 2026-12-16): admins only: signed out, 401; anyone else, 404; before anything is read. GET: every live take
 * and published Part B storyboard, with its video's address or null. POST {kind, id}: make that one's video now, on this
 * server, as publishing does; answers its address and how long it took. Never cached.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  const fid = await getFid(request);
  if (fid === null) return NextResponse.json({ error: 'Sign in' }, { status: 401, headers: NO_STORE });
  const sql = db();
  if (!isAdmin(fid)) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503, headers: NO_STORE });
  return NextResponse.json({ items: await catchUpList(sql) }, { headers: NO_STORE });
}

export async function POST(request: Request) {
  const fid = await getFid(request);
  if (fid === null) return NextResponse.json({ error: 'Sign in' }, { status: 401, headers: NO_STORE });
  const sql = db();
  if (!isAdmin(fid)) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503, headers: NO_STORE });
  const b = (await request.json().catch(() => ({}))) as { kind?: unknown; id?: unknown };
  const kind = b.kind === 'take' || b.kind === 'part-b' ? b.kind : null;
  const id = String(b.id ?? '');
  if (!kind || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
  const r = await catchUpOne(sql, kind, id).catch((e) => ({ error: e instanceof Error ? e.message.slice(0, 200) : 'failed' }));
  if (!r) return NextResponse.json({ error: 'Not live' }, { status: 404, headers: NO_STORE });
  if ('error' in r) return NextResponse.json(r, { status: 500, headers: NO_STORE });
  return NextResponse.json(r, { headers: NO_STORE });
}
