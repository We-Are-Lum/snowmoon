import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { body, failed, groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { replyToQuestion } from '~/lib/groups/store';

/** A reply to a Question (any member): it answers the Question. Members only; private to the group. */
export async function POST(request: Request, { params }: { params: Promise<{ group: string; note: string }> }) {
  const { group, note } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    return json({ note: await replyToQuestion(sql, group, note, person, b.body) });
  } catch (e) { return failed(e); }
}
