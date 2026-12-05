import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { body, failed, groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { pickVersion } from '~/lib/groups/store';

/** The lead picks a Version for its Shot or Design (kept as a history; the latest pick is current). */
export async function POST(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  if (!isLead(group, person)) return json({ error: 'Only the group lead picks.' }, 403);
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    await pickVersion(sql, group, b.version, person);
    return json({ picked: Number(b.version) });
  } catch (e) { return failed(e); }
}
