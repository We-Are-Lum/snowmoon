import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { removeCard } from '~/lib/groups/cards';
import { failed, groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';

/**
 * Removing a card Version (Nate, 2026-12-15: "a member can remove a card Version they wrote, and the lead can remove
 * any"): its words, passages and links are deleted, and the same parts later Versions kept unchanged; its number, who
 * wrote it and when stay, with who removed it and when. The person comes from the sign-in, never an agent's key.
 */
export async function DELETE(request: Request, { params }: { params: Promise<{ group: string; card: string }> }) {
  const { group, card } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const id = idParam(card);
  if (!isMember(group, person) || id === null) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  try {
    return json({ done: await removeCard(sql, group, id, person, isLead(group, person)) });
  } catch (e) { return failed(e); }
}
