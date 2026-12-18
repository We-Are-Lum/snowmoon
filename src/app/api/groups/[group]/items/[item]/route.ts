import { getPerson } from '~/lib/auth';
import { isLead, isMember, uploadsOpen } from '~/lib/groups/access';
import { groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';
import { uploadUrl } from '~/lib/groups/files';
import { itemView } from '~/lib/groups/store';
import { cardOf } from '~/lib/groups/cards';

/** One Shot or Design with every Version, what each used, and the notes; a Design's card too: to the group's members only. */
export async function GET(request: Request, { params }: { params: Promise<{ group: string; item: string }> }) {
  const { group, item } = await params;
  const person = await getPerson(request);
  if (person === null) return json({ error: 'Sign in first' }, 401);
  const id = idParam(item);
  if (!isMember(group, person) || id === null) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const v = await itemView(sql, group, id);
  if (!v) return notFound();
  return json({
    ...v, lead: isLead(group, person), me: person,
    // "Upload a picture" on the Shot's or Design's page too (Nate, 2026-12-09), while the group takes Uploads.
    uploads: { open: uploadsOpen(group).open },
    // A Design's written card, every Version with its notes (src/lib/groups/cards.ts); Shots have none in this release.
    card: v.item.kind === 'design' ? (await cardOf(sql, group, { design: id })).versions : null,
    versions: v.versions.map((x) => ({ ...x, refs: x.refs.map((r) => ({ ...r, upload: r.upload ? { ...r.upload, url: r.upload.status === 'live' ? uploadUrl(r.upload.key) : null } : null })) })),
  });
}
