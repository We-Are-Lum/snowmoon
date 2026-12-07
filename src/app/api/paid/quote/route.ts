import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { EPHELION_PAID, IMAGES } from '~/lib/config';
import { db } from '~/lib/db';
import { isPaidItem, paidOpen, quote } from '~/lib/wallet/paid';
import { alongsideAccount } from '~/lib/voice/paid-voice';
import { PAID_WORDING as W } from '~/lib/wallet/paid-wording';

/**
 * What the top-up panel shows before anyone pays (owner, 2026-11-25), for the connected wallet (?address=): whether this
 * person may pay from it, its balance, exactly what's missing, and where to pay (USDC on Base). Read only. OFF with
 * EPHELION_PAID: 404.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  // Refusals in words: the top-up shows them as they are (2026-12-06).
  if (!paidOpen()) return NextResponse.json({ error: W.unavailable }, { status: 404, headers: NO_STORE });
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: W.signInAgain }, { status: 401, headers: NO_STORE });
  const params = new URL(request.url).searchParams;
  const item = params.get('item');
  if (!isPaidItem(item)) return NextResponse.json({ error: W.unavailable }, { status: 400, headers: NO_STORE });
  const sql = db();
  if (!sql) return NextResponse.json({ error: W.unavailable }, { status: 503, headers: NO_STORE });
  // For the wallet that will pay: the connected address (answered before anything is sent).
  // A Lens or Bluesky person pays from the wallet signed in alongside (X-Wallet-Session; Nate, 2026-12-04).
  const q = await quote(sql, person, item, params.get('address'), undefined, await alongsideAccount(request, person));
  return NextResponse.json({ ...q, extraUsd: EPHELION_PAID.topUpExtraUsd, payTo: IMAGES.prepaid.payTo, usdc: IMAGES.prepaid.usdc, chainId: IMAGES.prepaid.chainId }, { headers: NO_STORE });
}
