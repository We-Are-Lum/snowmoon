import { NextResponse } from 'next/server';
import { db } from '~/lib/db';
import { noStore } from '~/lib/voice/server';
import { publicationFor, publishPartB, unpublishPartB, partBPerson } from '~/lib/voice/part-b-server';
import { deleteVideos, ensureVideo, later, partBVideoInput } from '~/lib/voice/server-video';

// The video is made after the response (2026-12-15): up to 5 minutes for a long take.
export const maxDuration = 300;
import { bylineName } from '~/lib/names';
import { getWallet } from '~/lib/auth';
import { shortAddress } from '~/lib/wallet/session';
import { socialByline } from '~/lib/social/byline';

/**
 * Part B: publish a saved storyboard at its public page (POST {speech, version, nameProof}; one per person per speech,
 * publishing again replaces it) or unpublish it (DELETE ?speech=). Off on the site until the publications migration is
 * applied (PART_B.publishing). The byline is read as a take's is (src/app/api/voice/takes/route.ts): a Farcaster name, a
 * wallet's shortened address, a Lens or Bluesky account's handle. DRAFT (Nate, 2026-12-15).
 */
export async function POST(request: Request) {
  const who = await partBPerson(request);
  if (who instanceof NextResponse) return who;
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { speech?: unknown; version?: unknown; nameProof?: unknown };
  let name: string | null = null;
  if (who.fid > 0) name = (await bylineName(who.fid, body.nameProof).catch(() => ({ name: null }))).name;
  else {
    const wallet = await getWallet(request).catch(() => null);
    name = wallet ? shortAddress(wallet.address) : ((await socialByline(request, who.fid).catch(() => null))?.name ?? null);
  }
  const before = await publicationFor(sql, who.fid, String(body.speech ?? ''));
  const r = await publishPartB(sql, who.fid, body, name);
  // Its video, made once, after the response; the one it replaced goes (Nate, 2026-12-15).
  const now = (r.json as { published?: { id: string } | null }).published;
  if (r.status === 200 && now) {
    later(async () => {
      if (before && before.id !== now.id) await deleteVideos('part-b', before.id);
      await ensureVideo(await partBVideoInput(sql, now.id));
    });
  }
  return NextResponse.json(r.json, { status: r.status, headers: noStore });
}

export async function DELETE(request: Request) {
  const who = await partBPerson(request);
  if (who instanceof NextResponse) return who;
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  const speech = String(new URL(request.url).searchParams.get('speech') ?? '');
  const live = await publicationFor(sql, who.fid, speech);
  const r = await unpublishPartB(sql, who.fid, speech);
  // Unpublished: its video goes with it (Nate, 2026-12-15).
  if (r.status === 200 && live) await deleteVideos('part-b', live.id).catch(() => {});
  return NextResponse.json(r.json, { status: r.status, headers: noStore });
}
