import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { body, failed, groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { askAgain } from '~/lib/groups/store';

/** "Ask again" on an answered ask: a new ask in new words, following it (its author or the lead). Members only. */
export async function POST(request: Request, { params }: { params: Promise<{ group: string; note: string }> }) {
  const { group, note } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    return json({ note: await askAgain(sql, group, note, person, isLead(group, person), b.body) });
  } catch (e) { return failed(e); }
}
