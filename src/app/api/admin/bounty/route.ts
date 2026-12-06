import { NextResponse } from 'next/server';
import { getFid } from '~/lib/auth';
import { db } from '~/lib/db';
import { reviewView } from '~/lib/review/review';
import { isReviewBounty } from '~/lib/config';

/**
 * /admin/bounty's data (owner, 2026-11-23; branch bounty-review): the poidh bounty's claims, read on Base, and the
 * challenge's entries, each with the admins' private labels. Admins only: everyone else gets 404 before anything is
 * read (src/lib/review/review.ts). Never cached: who asks decides the answer. ?fresh=1 reads Base again now.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  const fid = await getFid(request);
  const q = new URL(request.url).searchParams;
  const fresh = q.get('fresh') === '1';
  // ?bounty=ephelion (the default, owner 2026-12-05) or ?bounty=backstory (archived).
  const b = q.get('bounty');
  const a = await reviewView(db(), fid, { fresh, bounty: isReviewBounty(b) ? b : 'ephelion' });
  return NextResponse.json(a.body, { status: a.status, headers: NO_STORE });
}
