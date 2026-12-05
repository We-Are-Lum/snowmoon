import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';
import { runView } from '~/lib/groups/store';

/** One Run: its changes, the cap and the lead's words, its cost, and the Versions it made. Members only. */
export async function GET(request: Request, { params }: { params: Promise<{ group: string; run: string }> }) {
  const { group, run } = await params;
  const person = await getPerson(request);
  if (person === null) return json({ error: 'Sign in first' }, 401);
  const id = idParam(run);
  if (!isMember(group, person) || id === null) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const r = await runView(sql, group, id);
  return r ? json(r) : notFound();
}
