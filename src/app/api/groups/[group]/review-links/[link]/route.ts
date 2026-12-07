import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { failed, groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';
import { revokeReviewLink } from '~/lib/groups/store';

/** The lead revokes a Review link: it stops working at once. */
export async function PATCH(request: Request, { params }: { params: Promise<{ group: string; link: string }> }) {
  const { group, link } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const id = idParam(link);
  if (!isMember(group, person) || id === null) return notFound();
  if (!isLead(group, person)) return json({ error: 'Only the group lead revokes Review links.' }, 403);
  const sql = groupDb();
  if (!sql) return noDb();
  try {
    await revokeReviewLink(sql, group, id, person);
    return json({ revoked: id });
  } catch (e) { return failed(e); }
}
