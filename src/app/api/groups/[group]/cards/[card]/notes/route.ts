import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { addCardNote } from '~/lib/groups/cards';
import { body, failed, groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';

/** A member's note on a card Version: about the card, not the picture; private to the group, never published. */
export async function POST(request: Request, { params }: { params: Promise<{ group: string; card: string }> }) {
  const { group, card } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const id = idParam(card);
  if (!isMember(group, person) || id === null) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    return json({ note: await addCardNote(sql, group, id, person, b.body, b.kind) });
  } catch (e) { return failed(e); }
}
