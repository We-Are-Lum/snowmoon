import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { body, failed, groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';
import { approveRunCap, lapseHolds, runView, stopRun } from '~/lib/groups/store';

/** One Run: its changes, the cap and the lead's words, its approval on the site, its cost, and the Versions it made. Members only. */
export async function GET(request: Request, { params }: { params: Promise<{ group: string; run: string }> }) {
  const { group, run } = await params;
  const person = await getPerson(request);
  if (person === null) return json({ error: 'Sign in first' }, 401);
  const id = idParam(run);
  if (!isMember(group, person) || id === null) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  await lapseHolds(sql, group);
  const r = await runView(sql, group, id);
  return r ? json({ ...r, lead: isLead(group, person) }) : notFound();
}

/**
 * The lead approves a Run's cap with one tap ({ action: "approve" }), so the site may make its pictures
 * (group_make_version), or stops it ({ action: "stop" }): nothing more is made on it. Nate, 2026-12-13: "I approve each
 * Run's cap with one tap on its page before group_make_version can spend on it. Words in chat don't count." The lead only.
 */
export async function POST(request: Request, { params }: { params: Promise<{ group: string; run: string }> }) {
  const { group, run } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const id = idParam(run);
  if (!isMember(group, person) || id === null) return notFound();
  if (!isLead(group, person)) return json({ error: 'Only the group lead approves or stops a Run.' }, 403);
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    if (b.action === 'approve') return json({ done: await approveRunCap(sql, group, id, person) });
    if (b.action === 'stop') return json({ done: await stopRun(sql, group, id, person) });
    return json({ error: 'action: "approve" or "stop"' }, 400);
  } catch (e) { return failed(e); }
}
