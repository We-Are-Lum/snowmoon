import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isLead, isMember } from '~/lib/groups/access';
import { uploadUrl } from '~/lib/groups/files';
import { body, failed, groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';
import { recipeRefsProblem, setUploadRecipe, uploadView } from '~/lib/groups/store';

/** One Upload with its recipe: to the group's members only. Says whether this member may edit the recipe. */
export async function GET(request: Request, { params }: { params: Promise<{ group: string; upload: string }> }) {
  const { group, upload } = await params;
  const person = await getPerson(request);
  if (person === null) return json({ error: 'Sign in first' }, 401);
  const id = idParam(upload);
  if (!isMember(group, person) || id === null) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const u = await uploadView(sql, group, id);
  if (!u) return notFound();
  return json({ ...u, url: u.status === 'live' ? uploadUrl(u.key) : null, canEdit: !u.frozen && u.status === 'live' && (u.uploadedBy === person || isLead(group, person)) });
}

/**
 * The uploader or the group's lead edits the recipe (finished or not) until a published work uses the picture; then it
 * is frozen. Every edit is kept. Anyone else: 403.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ group: string; upload: string }> }) {
  const { group, upload } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const id = idParam(upload);
  if (!isMember(group, person) || id === null) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    // Answered here first (the database checks the same again): frozen, blocked, or not the uploader's or the lead's.
    const u = await uploadView(sql, group, id);
    if (!u) return notFound();
    if (u.frozen) return json({ error: 'Frozen: a published work uses this picture, so its recipe can’t change.' }, 409);
    if (u.status !== 'live') return json({ error: 'This Upload is blocked.' }, 400);
    if (u.uploadedBy !== person && !isLead(group, person)) return json({ error: 'Only its uploader or the group lead can edit this recipe.' }, 403);
    const refs = await recipeRefsProblem(sql, group, b.recipe, id);
    if (refs) return json({ error: refs }, 400);
    const r = await setUploadRecipe(sql, group, id, person, isLead(group, person), b.recipe);
    return json({ upload: id, ...r });
  } catch (e) { return failed(e); }
}
