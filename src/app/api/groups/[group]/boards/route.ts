import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { body, failed, groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { createBoard } from '~/lib/groups/store';

/** The lead adds a Scene or a Study. */
export async function POST(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  if (!isLead(group, person)) return json({ error: 'Only the group lead adds Scenes and Studies.' }, 403);
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    return json({ board: await createBoard(sql, group, b.kind, b.title, person) });
  } catch (e) { return failed(e); }
}
