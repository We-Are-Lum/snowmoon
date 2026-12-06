import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { preserveUpload } from '~/lib/groups/files';
import { body, failed, groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';
import { blockUpload, uploadKey } from '~/lib/groups/store';

/**
 * A match (docs/proposals/working-groups-studio.md, "On a match"): the lead blocks an Upload. Its file leaves the public
 * bucket for the private one (kept, never deleted), it is shown nowhere, can't be used again, and no work using it can
 * be published. The note records what happened (e.g. the date of Cloudflare's email). Reporting is counsel question 3.
 */
export async function POST(request: Request, { params }: { params: Promise<{ group: string; upload: string }> }) {
  const { group, upload } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const id = idParam(upload);
  if (!isMember(group, person) || id === null) return notFound();
  if (!isLead(group, person)) return json({ error: 'Only the group lead blocks an Upload.' }, 403);
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 2000) : '';
  if (!note) return json({ error: 'Say why (for the record).' }, 400);
  try {
    const u = await uploadKey(sql, group, id);
    if (!u) return notFound();
    if (u.status !== 'live') return json({ error: 'already blocked' }, 409);
    const preserved = await preserveUpload(u.key);
    await blockUpload(sql, group, id, person, note, preserved);
    return json({ blocked: id });
  } catch (e) { return failed(e); }
}
