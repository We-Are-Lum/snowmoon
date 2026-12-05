import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember, uploadsOpen, UPLOAD_AGREEMENT } from '~/lib/groups/access';
import { MAX_BYTES, saveUpload, uploadUrl } from '~/lib/groups/files';
import { failed, groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { addUpload } from '~/lib/groups/store';

/**
 * A member uploads a picture from outside (a drawing, another tool's picture): an Upload. Refused while the switch is
 * off (WORKING_GROUPS.uploads, OFF in phase 1) or the group isn't approved. Taken only with the uploader's agreement to
 * the publishing rule, in exactly the words shown (UPLOAD_AGREEMENT), kept with the Upload. Stored on the site's
 * picture domain, where Cloudflare's CSAM Scanning Tool sees it.
 */
export async function POST(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  const open = uploadsOpen(group);
  if (!open.open) return json({ error: open.why }, 403);
  const sql = groupDb();
  if (!sql) return noDb();
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!form || !(file instanceof Blob)) return json({ error: 'Choose a picture.' }, 400);
  if (file.size > MAX_BYTES) return json({ error: `A picture must be at most ${MAX_BYTES / 1024 / 1024} MB.` }, 413);
  if (form.get('agreement') !== UPLOAD_AGREEMENT) return json({ error: 'Agree to the publishing rule first.', agreement: UPLOAD_AGREEMENT }, 400);
  const credit = form.get('credit'), madeHow = form.get('made_how');
  if (typeof credit !== 'string' || !credit.trim() || typeof madeHow !== 'string' || !madeHow.trim()) return json({ error: 'Say who made it and how.' }, 400);
  try {
    const saved = await saveUpload(group, Buffer.from(await file.arrayBuffer())).catch((e: Error) => { throw Object.assign(e, { picture: true }); });
    const id = await addUpload(sql, group, person, saved, credit, madeHow, UPLOAD_AGREEMENT);
    return json({ upload: id, url: uploadUrl(saved.key) });
  } catch (e) {
    if ((e as { picture?: boolean }).picture) return json({ error: (e as Error).message }, 400);
    return failed(e);
  }
}
