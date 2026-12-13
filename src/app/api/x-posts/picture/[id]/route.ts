import { NextResponse } from 'next/server';
import { db } from '~/lib/db';
import { xEnv } from '~/lib/x-posts/apis';
import { pictureFor } from '~/lib/x-posts/serve';

/**
 * A card's picture, for its preview in Discord (X posts, release 3; owner, 2026-12-09). Read only: GET, through the
 * signed link the card carries; 404 for anything else. Kept by Discord's own image proxy, so a long cache is fine: a new
 * picture is a new link (the link names the picture's sha256).
 */
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await pictureFor(db(), xEnv().botToken, id, new URL(request.url).searchParams.get('s'));
  if (a.status !== 200) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  return new NextResponse(new Uint8Array(a.bytes), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400, immutable', 'X-Content-Type-Options': 'nosniff' } });
}
