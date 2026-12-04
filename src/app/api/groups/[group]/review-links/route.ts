import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { body, failed, groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { createReviewLink } from '~/lib/groups/store';

/**
 * The lead makes a Review link for a Scene, a Study or a Run: anyone with the link can look (no notes, no names),
 * until he revokes it. Unlisted, not access-controlled (Nate, 2026-12-03: fine for phase 1). The link is shown once;
 * only its hash is kept.
 */
export async function POST(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  if (!isLead(group, person)) return json({ error: 'Only the group lead makes Review links.' }, 403);
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    const l = await createReviewLink(sql, group, { kind: b.kind, id: b.id }, person);
    return json({ link: l.id, path: `/review/${l.token}` });
  } catch (e) { return failed(e); }
}
