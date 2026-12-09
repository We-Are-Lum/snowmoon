import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { goThrough, parseGoSet } from '~/lib/groups/store';

/**
 * A set to go through ("Go through", Nate, 2026-12-09): /new (what is new to you since you last looked), /board/<id>
 * (a Scene or Study) or /run/<id> (a Run). Members only; private to the group.
 */
export async function GET(request: Request, { params }: { params: Promise<{ group: string; set: string[] }> }) {
  const { group, set } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  const which = parseGoSet(set);
  if (!which) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const r = await goThrough(sql, group, person, which);
  return r ? json(r) : notFound();
}
