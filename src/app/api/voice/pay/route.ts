import { NextResponse } from 'next/server';
import { db } from '~/lib/db';
import { noStore, voicePerson } from '~/lib/voice/server';
import { submissionsClosed, CLOSED_WORDING } from '~/lib/voice/closes';
import { voiceInsider } from '~/lib/voice/flag';
import { addBack, charge, paidOpen, priceOf } from '~/lib/wallet/paid';
import { EPHELION_PAID } from '~/lib/config';
import { PAID_WORDING as PW } from '~/lib/wallet/paid-wording';
import { alongsideAccount, paidLeft, recordPaid } from '~/lib/voice/paid-voice';

/**
 * Buy an extra generation for the Ephelion challenge (Nate, 2026-12-04; NEXT_paid_voice.sql): POST { item, speechId }.
 * 'ephelion-entry' ($1.00): one whole conversion and up to 3 redone sentences; 'ephelion-again' ($0.50): one more whole
 * conversion. Charged to the prepaid balance (#245's charge: caps, locks), then recorded as this person's to use; if
 * recording fails, the charge goes back to the balance. A Lens or Bluesky person pays from the wallet signed in alongside
 * (X-Wallet-Session). Off with EPHELION_PAID: 404. GET: what this person has paid for and not used.
 */
const ITEMS = ['ephelion-entry', 'ephelion-again'] as const;
type Item = (typeof ITEMS)[number];
const isItem = (x: unknown): x is Item => typeof x === 'string' && (ITEMS as readonly string[]).includes(x);

export async function GET(request: Request) {
  const who = await voicePerson(request, 'record');
  if (who instanceof NextResponse) return who;
  if (!paidOpen()) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: noStore });
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503, headers: noStore });
  return NextResponse.json({ left: await paidLeft(sql, who.fid), prices: { generation: priceOf('ephelion-entry'), again: priceOf('ephelion-again') } }, { headers: noStore });
}

export async function POST(request: Request) {
  const who = await voicePerson(request, 'record');
  if (who instanceof NextResponse) return who;
  if (!paidOpen()) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: noStore });
  if (submissionsClosed() && !voiceInsider(who.fid)) return NextResponse.json({ error: CLOSED_WORDING.closed, reason: 'closed' }, { status: 403, headers: noStore });
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503, headers: noStore });
  const body = (await request.json().catch(() => ({}))) as { item?: unknown; speechId?: unknown };
  if (!isItem(body.item)) return NextResponse.json({ error: 'Bad request' }, { status: 400, headers: noStore });
  const ref = typeof body.speechId === 'string' && /^[a-z0-9-]{1,80}$/.test(body.speechId) ? body.speechId : null;
  const c = await charge(sql, who.fid, body.item, ref, await alongsideAccount(request, who.fid));
  if (!c.ok) {
    const why = c.refusal === 'balance' ? PW.costs(priceOf(body.item), Math.max(0, priceOf(body.item) - (c.shortUsd ?? 0)))
      : c.refusal === 'no-wallet' ? PW.noWallet
      : c.refusal === 'person-cap' ? PW.personCap(EPHELION_PAID.perPersonPerDay[body.item], body.item === 'ephelion-again' ? 'conversions' : 'generations')
      : c.refusal === 'site-cap' ? PW.siteCap : 'Not available right now';
    return NextResponse.json({ error: why, reason: c.refusal, shortUsd: c.shortUsd ?? null }, { status: c.refusal === 'balance' ? 402 : c.refusal === 'no-wallet' ? 403 : c.refusal === 'off' ? 404 : 429, headers: noStore });
  }
  try {
    await recordPaid(sql, c.debitId, who.fid);
  } catch {
    await addBack(sql, c.debitId, 'failed').catch(() => undefined);
    return NextResponse.json({ error: PW.failed, reason: 'failed' }, { status: 500, headers: noStore });
  }
  return NextResponse.json({ paid: body.item, usd: c.usd, left: await paidLeft(sql, who.fid) }, { headers: noStore });
}
