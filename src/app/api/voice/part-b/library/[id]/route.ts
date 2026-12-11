import { NextResponse } from 'next/server';

import { libraryPicture } from '~/lib/voice/part-b';
import { getAudio } from '~/lib/voice/store';
import { partBPerson } from '~/lib/voice/part-b-server';

/**
 * A Part B library picture kept in the private bucket (2026-12-10): served only to whom Part B is open, until Nate
 * publishes the library. A published picture is never served here (its tile uses the public address).
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const who = await partBPerson(request);
  if (who instanceof NextResponse) return who;
  const { id } = await params;
  const p = libraryPicture(id);
  if (!p || !('key' in p.src)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const bytes = await getAudio(p.src.key);
  if (!bytes) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return new NextResponse(Buffer.from(bytes), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600' } });
}
