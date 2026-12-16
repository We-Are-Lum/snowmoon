import { NextResponse } from 'next/server';
import { getWallet } from '~/lib/auth';
import { socialByline } from '~/lib/social/byline';
import { shortAddress } from '~/lib/wallet/session';
import { db } from '~/lib/db';
import { noStore, voicePerson } from '~/lib/voice/server';
import { publishDeps, takesOn } from '~/lib/voice/publish-deps';
import { publicStoreReady } from '~/lib/voice/public-store';
import { enterTake, takeOptions } from '~/lib/voice/takes';
import { voiceTestOn } from '~/lib/voice/flag';
import { ensureVideo, later, takeGone, takeVideoInput } from '~/lib/voice/server-video';

// The video is made after the response (2026-12-15): up to 5 minutes for a long take.
export const maxDuration = 300;

/**
 * Entering a take (Nate, 2026-11-26; src/lib/voice/takes.ts), for those the voice switch lets in, while VOICE.publishTakes
 * is on. GET: the pictures the entry step offers. POST {draftId, picture: {source, id | ticket+image}, named, nameProof,
 * replace}: copy the take and its picture under takes/<id>/ and publish it; 409 "entered" asks before replacing.
 */
const fetchPicture = async (url: string): Promise<Uint8Array | null> => {
  // The local tests' stand-in pictures are served by the test server itself.
  const r = await fetch(url, { cache: 'no-store' }).catch(() => null);
  return r?.ok ? new Uint8Array(await r.arrayBuffer()) : null;
};

export async function GET(request: Request) {
  const who = await voicePerson(request, 'record');
  if (who instanceof NextResponse) return who;
  if (!takesOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  return NextResponse.json(await takeOptions(sql, who.fid), { headers: noStore });
}

export async function POST(request: Request) {
  const who = await voicePerson(request, 'record');
  if (who instanceof NextResponse) return who;
  if (!takesOn()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const sql = db();
  if (!sql || !publicStoreReady()) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  const d = publishDeps();
  // The performer's name, as a picture's byline is written (src/app/api/images/publish/route.ts): a wallet's shortened
  // address, a Lens or Bluesky account's handle, a Farcaster name (0059_voice_every_signin.sql: every sign-in).
  const name = async (fid: number, proof: unknown) => {
    if (fid !== who.fid || fid > 0) return d.name(fid, proof);
    const wallet = await getWallet(request);
    if (wallet) return shortAddress(wallet.address);
    return (await socialByline(request, fid))?.name ?? null;
  };
  const body = (await request.json().catch(() => ({}))) as { draftId?: unknown };
  // The take this one may replace (same person, same speech), so its video can go once it is taken down (2026-12-15).
  const [prev] = typeof body.draftId === 'string' && /^[0-9a-f-]{36}$/.test(body.draftId)
    ? await sql`select p.id::text as id from studio.voice_publications p join studio.voice_drafts d on d.id = ${body.draftId}::uuid
        where p.fid = ${who.fid} and p.kind = 'take' and p.speech_id = d.speech_id and p.taken_down_at is null`
    : [];
  const r = await enterTake(sql, who.fid, body, { name, getPrivate: d.getPrivate, putPublic: d.putPublic, deletePublic: d.deletePublic, fetchPicture: voiceTestOn() && process.env.VOICE_TEST_PICTURE_DIR ? (await import('~/lib/voice/test-pictures')).localPicture : fetchPicture });
  // Its video, made once, after the response; a take it replaced loses its video (Nate, 2026-12-15).
  const made = (r.json as { id?: string }).id;
  if (r.status === 200 && made) {
    later(async () => {
      if (prev && prev.id !== made) await takeGone(sql, String(prev.id));
      await ensureVideo(await takeVideoInput(sql, made));
    });
  }
  return NextResponse.json(r.json, { status: r.status, headers: noStore });
}
