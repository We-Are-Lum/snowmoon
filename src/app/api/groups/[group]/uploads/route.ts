import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember, uploadsOpen, UPLOAD_AGREEMENT } from '~/lib/groups/access';
import { MAX_BYTES, saveUpload, uploadUrl } from '~/lib/groups/files';
import { failed, groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { addUpload, recipeRefsProblem } from '~/lib/groups/store';
import { normalizeRecipe, recipeFromCredit } from '~/lib/groups/upload-recipe';

/**
 * A member uploads a picture from outside (a drawing, another tool's picture): an Upload, with its recipe, finished or
 * not (Nate, 2026-12-06). Refused while the switch is off (WORKING_GROUPS.uploads) or the group isn't approved. Taken only with the uploader's agreement to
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
  // Its recipe (Nate, 2026-12-06), finished or not; without one, the credit and "how it was made" start it.
  const rawRecipe = form.get('recipe');
  let recipe: unknown;
  try { recipe = typeof rawRecipe === 'string' ? JSON.parse(rawRecipe) : recipeFromCredit(String(form.get('credit') ?? ''), String(form.get('made_how') ?? '')); }
  catch { return json({ error: 'The recipe could not be read.' }, 400); }
  if (!normalizeRecipe(recipe).made_by) return json({ error: 'Say who made it.' }, 400);
  try {
    const refs = await recipeRefsProblem(sql, group, recipe, null);
    if (refs) return json({ error: refs }, 400);
    const saved = await saveUpload(group, Buffer.from(await file.arrayBuffer())).catch((e: Error) => { throw Object.assign(e, { picture: true }); });
    const u = await addUpload(sql, group, person, saved, recipe, UPLOAD_AGREEMENT);
    return json({ upload: u.id, complete: u.complete, missing: u.missing, url: uploadUrl(saved.key) });
  } catch (e) {
    if ((e as { picture?: boolean }).picture) return json({ error: (e as Error).message }, 400);
    return failed(e);
  }
}
