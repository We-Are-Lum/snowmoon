import { getPerson } from '~/lib/auth';
import { WORKING_GROUPS } from '~/lib/config';
import { groupByKey, roleIn, uploadsOpen, UPLOAD_AGREEMENT } from '~/lib/groups/access';
import { groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { activity, asksFor, chosen, groupPictures, overview, readyRuns, reviewLinks } from '~/lib/groups/store';
import { uploadUrl } from '~/lib/groups/files';

/**
 * A group's Scenes and Studies, Runs and Uploads: to its members only (everyone else: 404). With what the group's Home
 * shows this member (Nate, 2026-12-08): what is new to them since they last looked, their answered asks, the Questions
 * waiting, and who did what lately.
 */
export async function GET(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return json({ error: 'Sign in first' }, 401);
  const role = roleIn(group, person);
  if (!role) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const o = await overview(sql, group, person);
  const asks = await asksFor(sql, group, person);
  const g = groupByKey(group)!;
  return json({
    group: { key: g.key, name: g.name, lead: g.lead, members: g.members }, role,
    uploads: { ...uploadsOpen(group), agreement: UPLOAD_AGREEMENT },
    models: WORKING_GROUPS.models,
    boards: o.boards,
    // Rounds (Nate, 2026-12-09): a Run is ready for the next once two members have given feedback on it.
    runs: await (async () => { const ready = await readyRuns(sql, group, [...new Set([g.lead, ...g.members])]); return o.runs.map((r) => ({ ...r, ready: ready.has(r.id) })); })(),
    uploadList: o.uploads.map((u) => ({ ...u, url: u.status === 'live' ? uploadUrl(u.key) : null, canEdit: !u.frozen && u.status === 'live' && (u.uploadedBy === person || role === 'lead') })),
    pictures: await groupPictures(sql, group),
    reviewLinks: role === 'lead' ? await reviewLinks(sql, group) : [],
    me: person,
    // "Chosen for this group" (Nate, 2026-12-09): the city, the drawing style and each character, with their current picks.
    chosen: await chosen(sql, group),
    asks,
    activity: await activity(sql, group),
    // Working groups in Discord: the lead's "Match Discord roles", only while the switch is on.
    ...(WORKING_GROUPS.discord ? { discord: true } : {}),
  });
}
