import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { body, failed, groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { addNote } from '~/lib/groups/store';

/** A member's note on a Version: private to the group, never published. */
export async function POST(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    return json({ note: await addNote(sql, group, b.version, person, b.body, b.kind) });
  } catch (e) { return failed(e); }
}
