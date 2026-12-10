/**
 * A recipe for every Upload (Nate, 2026-12-06). No network, no production database: an in-memory Postgres (PGlite)
 * with every migration before 0063_upload_recipes.sql, then that file part by part, read as studio_writer; pictures in a
 * temporary folder (GROUPS_TEST_STORE), never in a bucket. Fails (exit 1) on any problem; rules are proven on planted
 * faults ("proof: …").
 *
 *   npm run test:upload-recipes
 *
 * - The migration: who runs it; A is B word for word and leaves nothing; an Upload stored before it starts its recipe
 *   from its credit and how it was made; B applies twice; C passes and keeps nothing; D is refused once a recipe is on
 *   record and undoes everything without one (0060's publishing check back as it was); B again after D.
 * - The rules (src/lib/groups/upload-recipe.ts): what each kind needs to be complete; unknown fields dropped.
 * - The recipe's states, through the site's routes: incomplete (saved, "Recipe incomplete"), complete, frozen (409), and
 *   edited by someone who is neither its uploader nor the lead (403); the lead may; every edit kept.
 * - References: the group's own live Uploads and Versions only, never itself, checked before the picture is stored and
 *   again in the database. Publishing (for the publishing phase): refused while any Upload in the chain is incomplete.
 * - Uploads on for approved groups only; the switch; the config's words; the Terms and Privacy lines; P1f, P4a, P6b.
 */
import path from 'node:path';
import os from 'node:os';
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import sharp from 'sharp';
import { gatePglite } from './lib/pglite-gate';
import { p4aProblems } from './lib/p4a';

process.env.IMAGES_TICKET_SECRET ||= 'test-secret-'.padEnd(48, 'x');
process.env.FARCASTER_API_URL = 'http://127.0.0.1:9';
delete process.env.VERCEL;
const STORE = mkdtempSync(path.join(os.tmpdir(), 'upload-recipes-test-'));
process.env.GROUPS_TEST_STORE = STORE;
const ROOT = path.resolve(import.meta.dirname, '..');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passed++;
  else failures.push(`${label}${detail ? `: ${detail}` : ''}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${!ok && detail ? ` (${detail})` : ''}`);
};
const proof = (label: string, caught: boolean) => check(`proof: ${label}`, caught);
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const walk = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(`${dir}/${d.name}`) : /\.(tsx?|css)$/.test(d.name) ? [`${dir}/${d.name}`] : []));
const throws = async (f: () => Promise<unknown>, re?: RegExp) => {
  try { await f(); return false; } catch (e) { return re ? re.test(String((e as Error).message)) : true; }
};

// --- The migration file -------------------------------------------------------------------------------------------
const FILE = 'supabase/migrations/0063_upload_recipes.sql';
const text = read(FILE);
const at = (h: string) => text.indexOf(`\n-- ${h}`);
const between = (a: string, b: string | null) => text.slice(text.indexOf('\n', at(a) + 1) + 1, b ? at(b) : text.length);
const strip = (s: string) => s.replace(/^\s*--[^\n]*$/gm, '').trim();
const dry = strip(between('A. DRY RUN', 'B. MIGRATION'));
const mig = strip(between('B. MIGRATION', 'C. READ-BACK'));
const readBack = strip(between('C. READ-BACK', 'D. UNDO'));
const uncomment = (s: string) => {
  const lines = s.split('\n');
  const i = lines.findIndex((l) => l === '-- begin;');
  const j = lines.map((l, k) => (/^-- (rollback|commit);$/.test(l) ? k : -1)).filter((k) => k > i).pop() ?? -1;
  return i < 0 || j < 0 ? '' : lines.slice(i, j + 1).map((l) => l.replace(/^-- ?/, '')).join('\n');
};
const undo = uncomment(between('D. UNDO', null));
check('M1 the file says who runs it (postgres, in the Supabase SQL Editor), that the owner applied it, and needs 0060', /MUST RUN AS postgres/.test(text) && /Supabase SQL Editor/.test(text) && /APPLIED by the owner in production on 2026-12-07/.test(text) && /Requires 0060_working_groups\.sql/.test(text));
check('M2 numbered at merge, 0063, after main\'s 0062, and the only 0063', path.basename(FILE) === '0063_upload_recipes.sql' && readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.startsWith('0063_')).length === 1 && readdirSync(path.join(ROOT, 'supabase/migrations')).includes('0062_paid_voice.sql'));
check('M3 A ends in rollback, B in commit, C is a rolled-back read-back ending READ-BACK PASSED, D undoes', dry.startsWith('begin;') && dry.endsWith('rollback;') && mig.startsWith('begin;') && mig.endsWith('commit;') && readBack.startsWith('begin;') && readBack.endsWith('rollback;') && /READ-BACK PASSED/.test(readBack) && /drop table if exists studio\.group_upload_recipe_edits/.test(undo));
check('M4 the dry run is the migration word for word', dry.slice(0, -'rollback;'.length) === mig.slice(0, -'commit;'.length));
check('M5 the read-back uses realistic Uploads and recipes (through the functions) and deletes rows', /group_add_upload\('ep1', 193912/.test(readBack) && /group_set_upload_recipe\(/.test(readBack) && /delete from studio\.group_uploads/.test(readBack) && /delete from studio\.group_upload_recipe_edits/.test(readBack));
check('M6 the read-back sets no role (the SQL Editor cannot)', !/set role/i.test(readBack));

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f < path.basename(FILE)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
// An Upload stored before recipes existed (as 0060 allowed).
await pg.exec(`insert into studio.group_uploads (group_key, uploaded_by, media_key, sha256, width, height, credit, made_how, publish_agreed_at, agreement)
  values ('ep1', 193912, 'groups/uploads/ep1/${'9'.repeat(32)}.png', '${'9'.repeat(64)}', 10, 10, 'Garance', 'Midjourney, then painted over', now(), 'If a work that uses this picture is published, the picture is published with it.')`);
const fnSrc = async () => (await pg.query<{ s: string }>(`select prosrc as s from pg_proc where proname = 'group_version_publishable'`)).rows[0].s.replace(/\s+/g, ' ').trim();
const snapshot = async () => {
  const q = async (s: string) => JSON.stringify((await pg.query(s)).rows);
  return [
    await q(`select column_name from information_schema.columns where table_schema = 'studio' and table_name = 'group_uploads' order by 1`),
    await q(`select count(*) from information_schema.tables where table_schema = 'studio'`),
    await q(`select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'studio' and proname like 'group\\_%' order by 1`),
    await q(`select has_table_privilege('studio_writer', 'studio.group_uploads', 'insert') as i`),
    await fnSrc(),
  ].join('\n');
};
const before = await snapshot();
await pg.exec(dry);
check('M7 the dry run leaves everything as it was', (await snapshot()) === before);
await pg.exec(mig);
const old = (await pg.query<{ recipe: Record<string, unknown>; recipe_complete: boolean }>(`select recipe, recipe_complete from studio.group_uploads where credit = 'Garance'`)).rows[0];
check('M8 an Upload stored before starts its recipe from its credit and how it was made, unfinished', old.recipe.made_by === 'Garance' && old.recipe.anything_else === 'Midjourney, then painted over' && old.recipe.kind === null && old.recipe_complete === false);
check('M9 B applies twice', !(await throws(() => pg.exec(mig))));
check('M10 C passes', !(await throws(() => pg.exec(readBack))));
check('M11 C keeps nothing', (await pg.query<{ n: number }>(`select (select count(*) from studio.group_upload_recipe_edits) + (select count(*) from studio.group_boards) as n`)).rows[0].n == 0);
await pg.exec(`select studio.group_add_upload('ep1', 6786, 'groups/uploads/ep1/${'8'.repeat(32)}.png', '${'8'.repeat(64)}', 10, 10, 'Nate', 'A photo', 'If a work that uses this picture is published, it is published with it.', '{"v": 1, "made_by": "Nate", "kind": "photo"}', false)`);
check('M12 D is refused once a recipe is on record', await (async () => { try { await pg.exec(undo); return false; } catch (e) { return /UNDO REFUSED/.test((e as Error).message); } })());
await pg.exec('rollback');
await pg.exec(`delete from studio.group_upload_recipe_edits; delete from studio.group_uploads where media_key like '%8888%'`);
check('M13 D undoes everything without one: the columns, the table, the functions, the insert right and 0060\'s publishing check', !(await throws(() => pg.exec(undo))) && (await snapshot()) === before);
await pg.exec(mig);
check('M14 B and C again after D', !(await throws(() => pg.exec(readBack))));
{
  await pg.exec(`grant insert on studio.group_uploads to studio_writer`);
  proof('C fails when studio_writer can insert Uploads directly', await throws(() => pg.exec(readBack), /READ-BACK FAILED/));
  await pg.exec('rollback');
  await pg.exec(`revoke insert on studio.group_uploads from studio_writer`);
  const lax = mig.match(/create or replace function studio\.group_set_upload_recipe[\s\S]*?end \$fn\$;/)![0].replace("if p_by is distinct from u.uploaded_by and not coalesce(p_by_lead, false) then", 'if false then');
  await pg.exec(lax);
  proof('C fails when anyone may edit a recipe', await throws(() => pg.exec(readBack), /READ-BACK FAILED/));
  await pg.exec('rollback');
  await pg.exec(mig);
  check('M15 C passes again with the real functions', !(await throws(() => pg.exec(readBack))));
}

// --- The rules ------------------------------------------------------------------------------------------------------
const R = await import('../src/lib/groups/upload-recipe');
const ai = { v: 1 as const, made_by: 'Garance', kind: 'ai' as const, tool: 'Midjourney', tool_version: '7', prompt: 'street clothes', settings: '--ar 3:2', rerun: R.CLOSE_MATCH };
check('U1 who made it and what kind are needed', R.recipeMissing(R.normalizeRecipe({})).join() === 'who made it,what kind of picture it is');
check('U2 an AI tool: tool, exact version, prompt, every setting, and a seed or "no seed"', R.recipeMissing(R.normalizeRecipe({ v: 1, made_by: 'G', kind: 'ai' })).join('|') === 'the tool or model|its exact version|the exact prompt|every setting|the seed, or "no seed"');
check('U3 … complete with "no seed" (the close-match line, word for word) or with a whole-number seed', R.recipeComplete(R.normalizeRecipe(ai)) && R.recipeComplete(R.normalizeRecipe({ ...ai, rerun: undefined, seed: '1234' })) && !R.recipeComplete(R.normalizeRecipe({ ...ai, rerun: 'close enough' })) && !R.recipeComplete(R.normalizeRecipe({ ...ai, rerun: undefined, seed: 'x1' })));
check('U4 code: the script, its commit or version, its inputs', R.recipeMissing(R.normalizeRecipe({ v: 1, made_by: 'N', kind: 'code' })).join('|') === 'the script|its commit or version|its inputs' && R.recipeComplete(R.normalizeRecipe({ v: 1, made_by: 'N', kind: 'code', script: 'blocking.ts', commit: 'a0da9941', inputs: 'view=overhead' })));
check('U5 by hand: what it was made with', R.recipeMissing(R.normalizeRecipe({ v: 1, made_by: 'G', kind: 'hand' })).join() === 'what it was made with' && R.recipeComplete(R.normalizeRecipe({ v: 1, made_by: 'G', kind: 'hand', made_with: 'pencil' })));
check('U6 a photo or other: what is needed to recreate it', R.recipeMissing(R.normalizeRecipe({ v: 1, made_by: 'N', kind: 'photo' })).join() === 'what is needed to recreate it' && R.recipeComplete(R.normalizeRecipe({ v: 1, made_by: 'N', kind: 'other', anything_else: 'a collage of two prints' })));
check('U7 a reference without what it was for is unfinished', !R.recipeComplete(R.normalizeRecipe({ ...ai, references: [{ kind: 'version', id: 3, what: '' }] })));
check('U8 unknown fields are dropped; text is trimmed and capped', !('secret' in R.normalizeRecipe({ ...ai, secret: 'x' })) && R.normalizeRecipe({ ...ai, made_by: '  G  ' }).made_by === 'G' && R.normalizeRecipe({ ...ai, prompt: 'p'.repeat(9000) }).prompt!.length === 8000);
check('U9 the line is word for word: "a re-run gives a close match, not the same picture"', R.CLOSE_MATCH === 'a re-run gives a close match, not the same picture');

// --- The site, as studio_writer -----------------------------------------------------------------------------------
const gate = gatePglite(pg);
// The store reads notes' states (NEXT_group_review.sql, branch group-review): its migration (B) too.
{
  const t = read('supabase/migrations/NEXT_group_review.sql');
  const at = (h: string) => t.indexOf(`\n-- ${h}`);
  await pg.exec(t.slice(t.indexOf('\n', at('B. MIGRATION') + 1) + 1, at('C. READ-BACK')));
}
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
const PORT = (server as unknown as { port: number }).port;
process.env.STUDIO_DATABASE_URL = `postgres://studio_writer@127.0.0.1:${PORT}/postgres`;
const { db } = await import('../src/lib/db');
const sql = db()!;
await sql`set role studio_writer`;
let settle = async () => {};
settle = async () => { for (let k = 0; k < 3; k++) if ((await sql`select 1 as x`).length === 1) return; };
const { WORKING_GROUPS } = await import('../src/lib/config');
const A = await import('../src/lib/groups/access');
const F = await import('../src/lib/groups/files');
const S = await import('../src/lib/groups/store');
const { signFarcasterSession } = await import('../src/lib/farcaster-session');
const NATE = 6786, GARANCE = 193912, MEMBER = 7777, OTHER_LEAD = 5151;
// In memory only: a third member of ours, and a group Nate hasn't approved.
(WORKING_GROUPS.groups as unknown as { members: number[] }[])[0].members = [...WORKING_GROUPS.groups[0].members, MEMBER];
(WORKING_GROUPS.groups as unknown as { key: string; name: string; lead: number; members: number[]; approved: boolean }[]).push({ key: 'other', name: 'Other', lead: OTHER_LEAD, members: [OTHER_LEAD], approved: false });
const W = sql as unknown as Parameters<typeof S.overview>[0];
const png = (w: number, h: number, c: string) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).png().toBuffer();

check('C1 Uploads are on, for approved groups only; the Cloudflare Privacy line is still held', WORKING_GROUPS.uploads === true && A.uploadsOpen('ep1').open && !A.uploadsOpen('other').open && WORKING_GROUPS.privacyCloudflareLine === false);
check('C2 the config says what is checked before an unapproved group gets uploads: NCMEC, counsel\'s answer and D1', /Before any group Nate hasn't approved gets uploads,\s*\*?\s*we check again: NCMEC registration, counsel's answer \(counsel question 3\) and D1/.test(read('src/lib/config.ts').replace(/\n \*\s+/g, ' ')) && !/OFF until Nate turns it on/.test(read('src/lib/config.ts')));

const study = await S.createBoard(W, 'ep1', 'study', 'Dzego clothing', NATE);
const design = await S.createItem(W, 'ep1', study, 'Street style', NATE);
const run = await S.startRun(W, 'ep1', { changes: [{ change: 'street style', notes: [] }], capUsd: 1, approvedBy: NATE, approvedWords: 'Go, up to $1.', agentId: null, agentName: 'Claude' });
const vrecipe = { model: 'openai/gpt-image-2.5-sunburst', model_version: 'test', prompt: 'street clothes', rerun: R.CLOSE_MATCH };
const v1 = await S.addVersion(W, 'ep1', { itemId: design, runId: run, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(64, 48, '#456')), recipe: vrecipe, costUsd: 0.067, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [], answers: [] });

const req = (url: string, who: number | null, init: RequestInit = {}) => {
  const headers = new Headers(init.headers);
  if (who) headers.set('authorization', `Bearer ${signFarcasterSession(who)}`);
  return new Request(`http://localhost${url}`, { ...init, headers });
};
const P = <T extends Record<string, string | string[]>>(p: T) => ({ params: Promise.resolve(p) });
const uploads = await import('../src/app/api/groups/[group]/uploads/route');
const one = await import('../src/app/api/groups/[group]/uploads/[upload]/route');
const group = await import('../src/app/api/groups/[group]/route');
const form = async (recipe: unknown, agreement: string | null = A.UPLOAD_AGREEMENT, colour = '#c84') => {
  const f = new FormData();
  f.set('file', new Blob([new Uint8Array(await png(120, 80, colour))], { type: 'image/png' }), 'pic.png');
  if (recipe !== undefined) f.set('recipe', JSON.stringify(recipe));
  if (agreement !== null) f.set('agreement', agreement);
  return f;
};
const post = async (who: number, f: FormData, g = 'ep1') => {
  const r = await uploads.POST(req(`/api/groups/${g}/uploads`, who, { method: 'POST', body: f }), P({ group: g }));
  return { status: r.status, body: (await r.json()) as { upload?: number; complete?: boolean; missing?: string[]; error?: string } };
};
const patch = async (who: number, id: number, recipe: unknown) => {
  const r = await one.PATCH(req(`/api/groups/ep1/uploads/${id}`, who, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ recipe }) }), P({ group: 'ep1', upload: String(id) }));
  return { status: r.status, body: (await r.json()) as { complete?: boolean; error?: string } };
};
const view = async (who: number, id: number) => {
  const r = await one.GET(req(`/api/groups/ep1/uploads/${id}`, who), P({ group: 'ep1', upload: String(id) }));
  return { status: r.status, body: r.status === 200 ? ((await r.json()) as { recipeComplete: boolean; missing: string[]; frozen: boolean; canEdit: boolean; edits: number; recipe: { made_by: string; kind: string | null } }) : null };
};
const files = () => (existsSync(path.join(STORE, 'public', 'groups', 'uploads', 'ep1')) ? readdirSync(path.join(STORE, 'public', 'groups', 'uploads', 'ep1')).length : 0);

// Incomplete: saved, and marked.
const inc = await post(GARANCE, await form({ v: 1, made_by: 'Garance', kind: 'ai', tool: 'Midjourney', references: [{ kind: 'version', id: v1.id, what: 'the pod' }] }));
const up1 = inc.body.upload!;
check('S1 an Upload with an unfinished recipe is saved, and says what is missing', inc.status === 200 && inc.body.complete === false && (inc.body.missing ?? []).includes('its exact version'));
const g1 = (await (await group.GET(req('/api/groups/ep1', MEMBER), P({ group: 'ep1' }))).json()) as { uploadList: { id: number; recipeComplete: boolean; canEdit: boolean }[]; pictures: { versions: { id: number }[]; uploads: { id: number }[] } };
check('S2 the group page lists it as incomplete; the picker offers the group\'s Uploads and Versions', g1.uploadList.find((u) => u.id === up1)?.recipeComplete === false && g1.pictures.versions.some((v) => v.id === v1.id) && g1.pictures.uploads.some((u) => u.id === up1));
check('S3 "Recipe incomplete" shows wherever an Upload shows (the list, its page, a Version\'s references)', /Recipe incomplete/.test(read('src/components/groups/upload-screens.tsx')) && (read('src/components/groups/groups-app.tsx').match(/<IncompleteTag complete=/g) ?? []).length >= 2 && /<IncompleteTag complete=\{x\.recipeComplete\}/.test(read('src/components/groups/upload-screens.tsx')));
// Complete.
const done = await patch(GARANCE, up1, { v: 1, made_by: 'Garance', kind: 'ai', tool: 'Midjourney', tool_version: '7', prompt: 'street clothes, Dzego', settings: '--ar 3:2 --stylize 250', rerun: R.CLOSE_MATCH, references: [{ kind: 'version', id: v1.id, what: 'the pod' }] });
const vd = await view(GARANCE, up1);
check('S4 its uploader completes it: complete, two edits kept', done.status === 200 && done.body.complete === true && vd.body?.recipeComplete === true && vd.body?.edits === 2 && vd.body?.missing.length === 0);
// Edited by someone who is neither its uploader nor the lead: refused.
const other = await patch(MEMBER, up1, { v: 1, made_by: 'someone else', kind: 'other', anything_else: 'x' });
check('S5 a member who is neither its uploader nor the lead: refused (403), nothing changed', other.status === 403 && (await view(GARANCE, up1)).body?.recipe.made_by === 'Garance');
check('S6 … and the page doesn\'t offer them the edit', (await view(MEMBER, up1)).body?.canEdit === false && (await view(GARANCE, up1)).body?.canEdit === true && (await view(NATE, up1)).body?.canEdit === true);
const byLead = await patch(NATE, up1, { v: 1, made_by: 'Garance', kind: 'ai', tool: 'Midjourney', tool_version: '7', prompt: 'street clothes, Dzego', settings: '--ar 3:2 --stylize 250', rerun: R.CLOSE_MATCH, references: [{ kind: 'version', id: v1.id, what: 'the pod it stands in' }] });
check('S7 the lead may edit it; three edits kept, the last by the lead', byLead.status === 200 && (await view(NATE, up1)).body?.edits === 3 && Number((await sql`select recipe_edited_by from studio.group_uploads where id = ${up1}`)[0].recipe_edited_by) === NATE);
// References.
const oUp = await S.addUpload(W, 'other', OTHER_LEAD, { key: `groups/uploads/other/${'b'.repeat(32)}.png`, sha256: 'b'.repeat(64), width: 8, height: 8 }, { v: 1, made_by: 'Them', kind: 'hand', made_with: 'pencil' }, A.UPLOAD_AGREEMENT);
const filesBefore = files();
const theirs = await post(GARANCE, await form({ v: 1, made_by: 'Garance', kind: 'hand', made_with: 'ink', references: [{ kind: 'upload', id: oUp.id, what: 'theirs' }] }));
check('R1 a reference to another group\'s Upload is refused, before the picture is stored', theirs.status === 400 && /not a live Upload of this group/.test(theirs.body.error ?? '') && files() === filesBefore);
check('R2 an Upload can\'t be its own reference', (await patch(GARANCE, up1, { v: 1, made_by: 'Garance', kind: 'hand', made_with: 'ink', references: [{ kind: 'upload', id: up1, what: 'itself' }] })).status === 400);
const refusedWith = async (q: string, re: RegExp) => pg.query(q).then(() => false, (e: Error) => re.test(e.message));
check('R3 the database itself refuses another group\'s reference (the function is security definer)', await refusedWith(`select studio.group_set_upload_recipe('ep1', ${up1}, ${GARANCE}, false, 'G', 'x', '{"v": 1, "made_by": "G", "references": [{"kind": "upload", "id": ${oUp.id}, "what": "x"}]}', false)`, /not a live Upload of this group/));
check('R4 … and an editor who is neither uploader nor lead', await refusedWith(`select studio.group_set_upload_recipe('ep1', ${up1}, ${MEMBER}, false, 'G', 'x', '{"v": 1, "made_by": "G"}', false)`, /only its uploader or the group lead/));
check('R5 studio_writer can\'t write an Upload or its recipe directly', await refusedWith(`update studio.group_uploads set recipe_complete = true where id = ${up1}`, /permission denied/) && await refusedWith(`insert into studio.group_upload_recipe_edits (upload_id, recipe, complete, edited_by) values (${up1}, '{}', true, 1)`, /permission denied/));
// Publishing (for the publishing phase): the whole chain, Uploads' own references included.
const ph = await post(NATE, await form({ v: 1, made_by: 'Nate', kind: 'photo' }, A.UPLOAD_AGREEMENT, '#3a7'));
const up2 = ph.body.upload!;
const v2 = await S.addVersion(W, 'ep1', { itemId: design, runId: run, parentId: v1.id, source: 'model', image: await F.saveVersionImage('ep1', await png(64, 48, '#567')), recipe: vrecipe, costUsd: 0.067, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [{ kind: 'upload', id: up1, what: 'her clothes' }], answers: [] });
const pub = async () => (await sql`select studio.group_version_publishable(${v2.id}) as ok`)[0].ok as boolean;
check('P1 a work whose Uploads all have complete recipes could publish', await pub());
await patch(GARANCE, up1, { v: 1, made_by: 'Garance', kind: 'ai', tool: 'Midjourney', tool_version: '7', prompt: 'street clothes, Dzego', settings: '--ar 3:2', rerun: R.CLOSE_MATCH, references: [{ kind: 'upload', id: up2, what: 'the market photo' }] });
check('P2 not while an Upload further down the chain (a reference of a reference) is incomplete', !(await pub()));
await patch(NATE, up2, { v: 1, made_by: 'Nate', kind: 'photo', anything_else: 'phone camera, the market at noon' });
check('P3 again once every recipe in the chain is complete', await pub());
// Frozen.
await sql`reset role`;
await sql`update studio.group_uploads set recipe_frozen_at = now() where id = ${up1}`;
await sql`set role studio_writer`;
const fr = await patch(GARANCE, up1, { v: 1, made_by: 'Garance', kind: 'hand', made_with: 'x' });
const fv = await view(GARANCE, up1);
check('F1 once a published work uses the picture its recipe is frozen: an edit is refused (409), even by the lead', fr.status === 409 && (await patch(NATE, up1, { v: 1, made_by: 'G', kind: 'hand', made_with: 'x' })).status === 409);
check('F2 … and its page says Frozen, with no edit offered', fv.body?.frozen === true && fv.body?.canEdit === false);
// The switch and the approval.
check('W1 a group Nate hasn\'t approved: refused (403)', (await post(OTHER_LEAD, await form({ v: 1, made_by: 'x', kind: 'other', anything_else: 'x' }), 'other')).status === 403);
(WORKING_GROUPS as { uploads: boolean }).uploads = false;
check('W2 the switch off: refused (403)', (await post(GARANCE, await form({ v: 1, made_by: 'x', kind: 'other', anything_else: 'x' }))).status === 403);
(WORKING_GROUPS as { uploads: boolean }).uploads = true;
check('W3 without the agreement in its exact words: refused', (await post(GARANCE, await form({ v: 1, made_by: 'x', kind: 'other', anything_else: 'x' }, 'I agree'))).status === 400);
check('W4 without who made it: refused', (await post(GARANCE, await form({ v: 1, made_by: '  ', kind: 'other', anything_else: 'x' }))).status === 400);
const legacy = await (async () => { const f = await form(undefined, A.UPLOAD_AGREEMENT, '#999'); f.set('credit', 'Garance'); f.set('made_how', 'drawn by hand, scanned'); return post(GARANCE, f); })();
const lv = await view(GARANCE, legacy.body.upload!);
check('W5 an upload with only a credit and how it was made starts its recipe from them, unfinished', legacy.status === 200 && lv.body?.recipe.made_by === 'Garance' && lv.body?.recipe.kind === null && lv.body?.recipeComplete === false);
await settle();

// --- Principles and legal -------------------------------------------------------------------------------------------
const routes = walk('src/app/api/groups').filter((f) => f.endsWith('route.ts')).map((f) => ({ file: f, src: read(f) }));
check('L1 P4a: every group write route, the recipe edit included, requires a signed-in person (401)', p4aProblems(routes, read).length === 0, p4aProblems(routes, read).join('; '));
const tf = read('src/components/groups/group-text-field.tsx');
check('L2 P1f: the recipe\'s boxes say they are private, and published with the picture as part of its recipe', /published with it, as part of its recipe/.test(tf) && /Never published/.test(tf) && /aria-describedby/.test(tf) && /published with it, as part of its recipe/.test(read('scripts/check-principles.ts')));
const bare = (t: string) => [...t.matchAll(/<textarea\b|<input\b(?![^>]*type=["'](?:hidden|checkbox|radio|range|submit|button|file)["'])[^>]*>/g)].length;
check('L3 P1f: the upload screens have no bare text box (every one is the group\'s text box)', bare(read('src/components/groups/upload-screens.tsx')) === 0 && bare(read('src/components/groups/groups-app.tsx')) === 0);
proof('a bare text box is caught', bare('<input type="text" />') === 1);
check('L4 P6b: the recipe edits (who edited) are private', /'group_upload_recipe_edits'\]/.test(read('scripts/check-principles.ts')) && /group_upload_recipe_edits: 'edited_by = 42'/.test(read('scripts/check-principles.ts')));
{
  const { TERMS, PRIVACY } = await import('../src/lib/legal');
  const terms = TERMS.sections.find((x) => x.n === '6g')!.body.flat().join('\n');
  const privacy = PRIVACY.sections.flatMap((x) => x.body.flat()).join('\n');
  check('L5 Terms 6g: approved groups upload with a recipe; the publishing rule; complete recipes', terms.includes('Members of a group we have approved can upload pictures to it, each with a recipe saying who made it and how.') && terms.includes('If you upload a picture, you agree that if a work using it is published, the picture is published with it, with its credit, its recipe and the work\'s full recipe; upload only pictures you have the right to publish that way.') && terms.includes('A work can\'t be published while a picture it uses lacks that agreement or a complete recipe.'));
  check('L6 Privacy §4: what is kept and who sees it; anyone with a picture\'s link can open it', privacy.includes('If you upload a picture to a group, we keep the picture, without its embedded data such as location, its recipe and every change to it (who made the change and when), its credit, and that you uploaded it and agreed to the publishing rule, and when. The group\'s members see these, and anyone with the picture\'s link can open the picture.'));
  check('L7 the Cloudflare scanning line is held until Cloudflare confirms', !/uploaded to a working group are checked by Cloudflare/i.test(privacy) && WORKING_GROUPS.privacyCloudflareLine === false);
}
{
  const withExif = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#a52' } }).jpeg().withMetadata({ exif: { IFD0: { Copyright: 'someone', ImageDescription: 'GPS test' } } }).toBuffer();
  const sent = !!(await sharp(withExif).metadata()).exif;
  const f = new FormData();
  f.set('file', new Blob([new Uint8Array(withExif)], { type: 'image/jpeg' }), 'exif.jpg'); f.set('agreement', A.UPLOAD_AGREEMENT); f.set('recipe', JSON.stringify({ v: 1, made_by: 'Nate', kind: 'photo', anything_else: 'a test photo' }));
  const r = await post(NATE, f);
  const key = (await sql`select media_key from studio.group_uploads where id = ${r.body.upload!}`)[0].media_key as string;
  const meta = await sharp(readFileSync(path.join(STORE, 'public', key))).metadata();
  check('L8 a picture sent with embedded data (EXIF) is stored without it', sent && r.status === 200 && !meta.exif && !meta.xmp && !meta.iptc);
}
{
  // A phone photo taken upright: the camera's pixels are 40 × 20, with EXIF orientation 6 (turn 90° clockwise to view),
  // so the picture is 20 wide and 40 tall (Nate, 2026-12-07).
  const rotated = await sharp({ create: { width: 40, height: 20, channels: 3, background: '#357' } }).jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const sentOrientation = (await sharp(rotated).metadata()).orientation;
  const c = await F.clean(rotated);
  const cm = await sharp(c.bytes).metadata();
  check('O1 clean(): a photo with an EXIF rotation is stored upright, and its width and height are the stored picture\'s (not swapped)',
    sentOrientation === 6 && c.width === 20 && c.height === 40 && cm.width === 20 && cm.height === 40 && !cm.orientation, `${c.width}×${c.height}, stored ${cm.width}×${cm.height}`);
  const f = new FormData();
  f.set('file', new Blob([new Uint8Array(rotated)], { type: 'image/jpeg' }), 'phone.jpg'); f.set('agreement', A.UPLOAD_AGREEMENT); f.set('recipe', JSON.stringify({ v: 1, made_by: 'Nate', kind: 'photo', anything_else: 'a phone photo, taken upright' }));
  const r = await post(NATE, f);
  const [row] = await sql<{ media_key: string; width: number; height: number }[]>`select media_key, width, height from studio.group_uploads where id = ${r.body.upload!}`;
  const stored = await sharp(readFileSync(path.join(STORE, 'public', row.media_key))).metadata();
  check('O2 uploaded through the site, the record\'s width and height match the stored picture (20 × 40)', r.status === 200 && row.width === 20 && row.height === 40 && stored.width === 20 && stored.height === 40, `record ${row.width}×${row.height}, file ${stored.width}×${stored.height}`);
}

check('G1 no protocol errors between the site and the test database', gate.protocolErrors().length === 0, gate.protocolErrors().join('; '));
// "Upload a picture" near the top of the group's page and of every Shot and Design (Nate, 2026-12-09).
{
  const app = read('src/components/groups/groups-app.tsx');
  const group = app.slice(app.indexOf('function GroupPage('), app.indexOf('function BoardView('));
  const item = app.slice(app.indexOf('function ItemPage('), app.indexOf('function VersionView('));
  const top = (src: string) => src.indexOf('<UploadTop ') > 0 && src.indexOf('<UploadTop ') < src.search(/<section|\{\[\['Scenes'|d\.versions\.length === 0/);
  check('U-TOP "Upload a picture" near the top of the group\'s page (before the Scenes and Studies) and of every Shot and Design (before its Versions), only while the group takes Uploads',
    top(group) && top(item) && /function UploadTop\(\{ group, open \}[\s\S]*?if \(!open\) return null;/.test(app) && /uploads: \{ open: uploadsOpen\(group\)\.open \}/.test(read('src/app/api/groups/[group]/items/[item]/route.ts')));
}
await sql.end({ timeout: 1 }).catch(() => {});
await server.stop();
await pg.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
process.exit(0);
