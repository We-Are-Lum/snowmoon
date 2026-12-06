import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { failed, groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';
import { deleteNote } from '~/lib/groups/store';

/** A member deletes a note of their own. */
export async function DELETE(request: Request, { params }: { params: Promise<{ group: string; note: string }> }) {
  const { group, note } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const id = idParam(note);
  if (!isMember(group, person) || id === null) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  try {
    await deleteNote(sql, group, id, person);
    return json({ deleted: id });
  } catch (e) { return failed(e); }
}
