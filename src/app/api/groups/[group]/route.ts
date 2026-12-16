import { getPerson } from '~/lib/auth';
import { WORKING_GROUPS } from '~/lib/config';
import { groupByKey, roleIn, uploadsOpen, UPLOAD_AGREEMENT } from '~/lib/groups/access';
import { groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { groupPictures, overview, reviewLinks } from '~/lib/groups/store';
import { uploadUrl } from '~/lib/groups/files';
import { cardSummaries } from '~/lib/groups/cards';

/** A group's Scenes and Studies, Runs and Uploads: to its members only (everyone else: 404). */
export async function GET(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return json({ error: 'Sign in first' }, 401);
  const role = roleIn(group, person);
  if (!role) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const o = await overview(sql, group);
  const cards = await cardSummaries(sql, group);
  const g = groupByKey(group)!;
  return json({
    group: { key: g.key, name: g.name, lead: g.lead, members: g.members }, role, me: person,
    uploads: { ...uploadsOpen(group), agreement: UPLOAD_AGREEMENT },
    models: WORKING_GROUPS.models,
    // Each Design's and Study's card: its newest Version not removed, and the notes on it not yet answered.
    boards: o.boards.map((b) => ({ ...b, card: b.kind === 'study' ? cards.studies.get(b.id) ?? null : null, items: b.items.map((i) => ({ ...i, card: i.kind === 'design' ? cards.designs.get(i.id) ?? null : null })) })),
    runs: o.runs,
    uploadList: o.uploads.map((u) => ({ ...u, url: u.status === 'live' ? uploadUrl(u.key) : null, canEdit: !u.frozen && u.status === 'live' && (u.uploadedBy === person || role === 'lead') })),
    pictures: await groupPictures(sql, group),
    reviewLinks: role === 'lead' ? await reviewLinks(sql, group) : [],
  });
}
