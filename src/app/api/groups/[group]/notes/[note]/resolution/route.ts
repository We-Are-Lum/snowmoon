import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { body, failed, groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { resolveNote } from '~/lib/groups/store';

/**
 * Resolve, Won't do, or reopen an ask (Nate, 2026-12-08/09): resolved by its author or the lead, Won't do by the lead
 * with a reason, reopened as resolveNote says. Recorded, append only; the latest counts. Members only.
 */
export async function POST(request: Request, { params }: { params: Promise<{ group: string; note: string }> }) {
  const { group, note } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    return json(await resolveNote(sql, group, note, person, isLead(group, person), b.action, b.reason ?? null));
  } catch (e) { return failed(e); }
}
