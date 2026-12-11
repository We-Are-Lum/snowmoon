import { NextResponse } from 'next/server';
import { db } from '~/lib/db';
import { noStore, voicePerson } from '~/lib/voice/server';
import { enterPartB, withdrawPartB } from '~/lib/voice/part-b-server';

/**
 * Part B: enter a saved storyboard (POST {speech, version}; one per person per speech, entering again replaces it) or
 * withdraw it (DELETE ?speech=). Off on the site until the entries migration is applied (PART_B.entries). DRAFT.
 */
export async function POST(request: Request) {
  const who = await voicePerson(request);
  if (who instanceof NextResponse) return who;
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  const r = await enterPartB(sql, who.fid, (await request.json().catch(() => ({}))) as { speech?: unknown; version?: unknown });
  return NextResponse.json(r.json, { status: r.status, headers: noStore });
}

export async function DELETE(request: Request) {
  const who = await voicePerson(request);
  if (who instanceof NextResponse) return who;
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  const r = await withdrawPartB(sql, who.fid, String(new URL(request.url).searchParams.get('speech') ?? ''));
  return NextResponse.json(r.json, { status: r.status, headers: noStore });
}
