import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { body, failed, groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';
import { setChosen } from '~/lib/groups/store';

/**
 * The lead marks a Design for "Chosen for this group" (Nate, 2026-12-09): { as: "city" | "style" | "character" }, or
 * { as: null } to take it off. The group's own choice; the site's character pages don't change.
 */
export async function POST(request: Request, { params }: { params: Promise<{ group: string; item: string }> }) {
  const { group, item } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const id = idParam(item);
  if (!isMember(group, person) || id === null) return notFound();
  if (!isLead(group, person)) return json({ error: 'Only the group lead chooses.' }, 403);
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    await setChosen(sql, group, id, b.as ?? null, person);
    return json({ chosenAs: b.as ?? null });
  } catch (e) { return failed(e); }
}
