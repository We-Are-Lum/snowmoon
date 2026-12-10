import { getPerson } from '~/lib/auth';
import { groupByKey, isMember } from '~/lib/groups/access';
import { groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';
import { runRound, runView } from '~/lib/groups/store';

/**
 * One Run: its changes, the cap and the lead's words, its cost, the Versions it made, and who has gone through it (Nate,
 * 2026-12-09: rounds; ready once two members have given feedback; never started on its own). Members only.
 */
export async function GET(request: Request, { params }: { params: Promise<{ group: string; run: string }> }) {
  const { group, run } = await params;
  const person = await getPerson(request);
  if (person === null) return json({ error: 'Sign in first' }, 401);
  const id = idParam(run);
  if (!isMember(group, person) || id === null) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const r = await runView(sql, group, id);
  if (!r) return notFound();
  const g = groupByKey(group)!;
  const members = [...new Set([g.lead, ...g.members])];
  return json({ ...r, round: await runRound(sql, group, id, members, person) });
}
