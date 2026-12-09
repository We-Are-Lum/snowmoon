import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { body, failed, groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';
import { moveItem } from '~/lib/groups/store';

/**
 * The lead moves a Shot or Design to another Scene or Study of the group, and may rename it (Nate, 2026-12-09):
 * { board, label? }. Every Version, note and pick goes with it.
 */
export async function POST(request: Request, { params }: { params: Promise<{ group: string; item: string }> }) {
  const { group, item } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const id = idParam(item);
  if (!isMember(group, person) || id === null) return notFound();
  if (!isLead(group, person)) return json({ error: 'Only the group lead moves Shots and Designs.' }, 403);
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    await moveItem(sql, group, id, b.board, b.label ?? null);
    return json({ moved: true });
  } catch (e) { return failed(e); }
}
