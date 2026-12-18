/**
 * Working groups, phase 1 (docs/proposals/working-groups-studio.md, brief v4; Nate, 2026-12-03). No network, no
 * production database: an in-memory Postgres (PGlite) with every migration before it, then 0060_working_groups.sql part
 * by part, read as studio_writer; pictures in a temporary folder (GROUPS_TEST_STORE), never in a bucket. Fails (exit 1)
 * on any problem; rules are proven on planted faults ("proof: …").
 *
 *   npm run test:groups
 *
 * - The migration: who runs it; A is B word for word and leaves nothing; B applies twice; C passes and keeps nothing;
 *   D is refused while a group has content and undoes everything without; B again after D.
 * - The records: boards and items per group; Versions numbered under a lock, never changed; references only to the
 *   group's own Versions and Uploads; notes, answers and open notes; picks and the "made with an earlier pick" mark;
 *   Review links (hash kept, revocable, only their own pictures); a blocked Upload is never used and stops publishing.
 * - The routes: signed out 401, not a member 404, member vs lead; pictures private, never shared-cached; Uploads refused
 *   while the switch is off or the group isn't approved, and only with the agreement in the exact words.
 * - The agent tools: listed only to members' agents; writes for the lead's agent only; a model outside the group's
 *   list is refused (its picture would be an Upload); P4a: draft-only, no publish or keep.
 * - Config, legal lines and privacy: Uploads off; the held lines are not in the Terms or Privacy.
 */
import path from 'node:path';
import os from 'node:os';
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import sharp from 'sharp';
import { gatePglite } from './lib/pglite-gate';
import { p4aProblems, agentToolProblems } from './lib/p4a';

process.env.IMAGES_TICKET_SECRET ||= 'test-secret-'.padEnd(48, 'x');
process.env.FARCASTER_API_URL = 'http://127.0.0.1:9';
delete process.env.VERCEL;
const STORE = mkdtempSync(path.join(os.tmpdir(), 'groups-test-'));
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
  readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(`${dir}/${d.name}`) : /\.(tsx?|css|sql|json)$/.test(d.name) ? [`${dir}/${d.name}`] : []));
// After a refused statement through the PGlite socket, the site connection's next answer comes back empty (a harness
// artifact: on a real database every statement gets its own answer). settle() absorbs it with a throwaway query.
let settle = async () => {};
const throws = async (f: () => Promise<unknown>, re?: RegExp) => {
  try { await f(); return false; } catch (e) { await settle(); return re ? re.test(String((e as Error).message)) : true; }
};

// --- The migration file -------------------------------------------------------------------------------------------
const FILE = 'supabase/migrations/0060_working_groups.sql';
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
check('M1 the file says who runs it (postgres, in the Supabase SQL Editor), and that the owner applied it', /MUST RUN AS postgres/.test(text) && /Supabase SQL Editor/.test(text) && /APPLIED by the owner/.test(text) && !/NOT APPLIED/.test(text));
check('M2 numbered at merge, 0060, after main\'s 0059', path.basename(FILE) === '0060_working_groups.sql' && !readdirSync(path.join(ROOT, 'supabase/migrations')).some((f) => f.startsWith('0060_') && f !== path.basename(FILE)));
check('M3 A ends in rollback, B in commit, C is a rolled-back read-back ending READ-BACK PASSED, D undoes', dry.startsWith('begin;') && dry.endsWith('rollback;') && mig.startsWith('begin;') && mig.endsWith('commit;') && readBack.startsWith('begin;') && readBack.endsWith('rollback;') && /READ-BACK PASSED/.test(readBack) && /drop table/.test(undo));
check('M4 the dry run is the migration word for word', dry.slice(0, -'rollback;'.length) === mig.slice(0, -'commit;'.length));
const TABLES = ['group_boards', 'group_items', 'group_runs', 'group_uploads', 'group_versions', 'group_version_refs', 'group_notes', 'group_version_answers', 'group_picks', 'group_review_links', 'group_run_calls'];
check('M5 the read-back inserts realistic rows in the tables the site writes, and deletes one (a note)', ['group_boards', 'group_items', 'group_runs', 'group_uploads', 'group_notes', 'group_picks', 'group_review_links'].every((t) => new RegExp(`insert into studio\\.${t}`).test(readBack)) && /group_add_version\(/.test(readBack) && /delete from studio\.group_notes/.test(readBack));
check('M6 the read-back sets no role (the SQL Editor cannot)', !/set role/i.test(readBack));

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f < path.basename(FILE)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
const snapshot = async () => {
  const q = async (s: string) => JSON.stringify((await pg.query(s)).rows);
  return [
    await q(`select table_name, column_name from information_schema.columns where table_schema = 'studio' and table_name like 'group\\_%' order by 1, 2`),
    await q(`select count(*) from information_schema.tables where table_schema = 'studio'`),
    await q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'studio' and p.proname like 'group\\_%'`),
  ].join('\n');
};
const before = await snapshot();
await pg.exec(dry);
check('M7 the dry run leaves everything as it was', (await snapshot()) === before);
await pg.exec(mig);
check('M8 B makes the eleven tables', (await pg.query<{ n: number }>(`select count(*)::int as n from information_schema.tables where table_schema = 'studio' and table_name = any($1)`, [TABLES])).rows[0].n === 11);
check('M9 B applies twice', !(await throws(() => pg.exec(mig))));
check('M10 C passes', !(await throws(() => pg.exec(readBack))));
check('M11 C keeps nothing', (await pg.query<{ n: number }>(`select (select count(*) from studio.group_boards) + (select count(*) from studio.group_uploads) + (select count(*) from studio.group_runs) as n`)).rows[0].n == 0);
await pg.exec(`insert into studio.group_boards (group_key, kind, title, created_by) values ('ep1', 'study', 'Undo test', 6786)`);
check('M12 D is refused while a group has content', await throws(() => pg.exec(undo), /UNDO REFUSED/));
await pg.exec('rollback');
await pg.exec(`delete from studio.group_boards where title = 'Undo test'`);
check('M13 D undoes everything without content', !(await throws(() => pg.exec(undo))) && (await snapshot()) === before);
await pg.exec(mig);
check('M14 B and C again after D', !(await throws(() => pg.exec(readBack))));
{
  // Planted faults: C catches a write right studio_writer must not have, and a broken numbering.
  await pg.exec(`grant insert on studio.group_versions to studio_writer`);
  proof('C fails when studio_writer can insert Versions directly', await throws(() => pg.exec(readBack), /READ-BACK FAILED/));
  await pg.exec('rollback');
  await pg.exec(`revoke insert on studio.group_versions from studio_writer`);
  check('M15 C passes again once the right is gone', !(await throws(() => pg.exec(readBack))));
  // A function that forgets one group check: C must catch it.
  const lax = mig.match(/create or replace function studio\.group_add_version[\s\S]*?end \$fn\$;/)![0].replace("if p_run is not null and not exists (select 1 from studio.group_runs gr where gr.id = p_run and gr.group_key = v_group) then", "if false then");
  await pg.exec(lax);
  proof('C fails when group_add_version takes another group\'s Run', await throws(() => pg.exec(readBack), /READ-BACK FAILED/));
  await pg.exec('rollback');
  await pg.exec(mig);
  check('M16 C passes again with the real function', !(await throws(() => pg.exec(readBack))));
}
{
  // A copy where the earlier draft of B ran (the cap was a check, block_upload took no group): the new B upgrades it.
  const old = new PGlite();
  await old.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
  for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f < path.basename(FILE)).sort()) await old.exec(read(`supabase/migrations/${f}`));
  await old.exec(`begin; create table studio.group_runs (id bigint generated by default as identity primary key, group_key text not null, changes jsonb not null default '[]', cap_usd numeric(10,4) not null,
    approved_by bigint not null, approved_words text not null, cost_usd numeric(10,4) not null default 0, agent_id uuid, agent_name text, made_at timestamptz not null default now(), check (cost_usd <= cap_usd));
    create function studio.group_block_upload(p_upload bigint, p_by bigint, p_note text, p_preserved_key text) returns boolean language sql as $$ select false $$; commit;`);
  check('M17 B upgrades a copy that ran the earlier draft (cap check dropped, over_cap added, old block function replaced)', !(await throws(() => old.exec(mig))) && !(await throws(() => old.exec(readBack)))
    && (await old.query<{ n: number }>(`select count(*)::int as n from pg_proc where proname = 'group_block_upload'`)).rows[0].n === 1);
  await old.close();
}

// The migrations after 0060 (upload recipes, and anything later), so the site below runs on today's schema.
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql') && f > path.basename(FILE)).sort()) await pg.exec(read(`supabase/migrations/${f}`));

// --- The site, as studio_writer -----------------------------------------------------------------------------------
const gate = gatePglite(pg);
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
const PORT = (server as unknown as { port: number }).port;
process.env.STUDIO_DATABASE_URL = `postgres://studio_writer@127.0.0.1:${PORT}/postgres`;
const { db } = await import('../src/lib/db');
const sql = db()!;
await sql`set role studio_writer`;
settle = async () => { for (let k = 0; k < 3; k++) if ((await sql`select 1 as x`).length === 1) return; };
const { WORKING_GROUPS } = await import('../src/lib/config');
const A = await import('../src/lib/groups/access');
const F = await import('../src/lib/groups/files');
const S = await import('../src/lib/groups/store');
const { signFarcasterSession } = await import('../src/lib/farcaster-session');
const NATE = 6786, GARANCE = 193912, STRANGER = 4242, OTHER_LEAD = 5151;
// A second group, for the isolation checks (config is code; the test adds one in memory only).
(WORKING_GROUPS.groups as unknown as { key: string; name: string; lead: number; members: number[]; approved: boolean }[]).push({ key: 'other', name: 'Other', lead: OTHER_LEAD, members: [OTHER_LEAD], approved: false });
const png = (w: number, h: number, c: string) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).png().toBuffer();

// Config and access
check('C1 Uploads are on (approved groups only, 2026-12-06), and the Cloudflare Privacy line is held', WORKING_GROUPS.uploads === true && WORKING_GROUPS.privacyCloudflareLine === false);
check('C2 the Episode 1 group: Nate leads, Garance (193912) is a member, approved by Nate', A.isLead('ep1', NATE) && A.isMember('ep1', GARANCE) && !A.isLead('ep1', GARANCE) && A.groupByKey('ep1')?.approved === true);
check('C3 nobody else is in it', !A.isMember('ep1', STRANGER) && !A.isMember('ep1', null) && A.groupsOf(STRANGER).length === 0);
check('C4 Uploads open for our approved group, closed for one Nate hasn\'t approved', A.uploadsOpen('ep1').open && !A.uploadsOpen('other').open && /not approved/.test((A.uploadsOpen('other') as { why: string }).why));
check('C5 the group models are closed models with their makers', WORKING_GROUPS.models.length > 0 && WORKING_GROUPS.models.every((m) => /^(openai|google)\//.test(m.id) && (m.maker === 'OpenAI' || m.maker === 'Google')));

// Records
const W = sql as unknown as Parameters<typeof S.overview>[0];
const study = await S.createBoard(W, 'ep1', 'study', 'Arena and pods', NATE);
const scene = await S.createBoard(W, 'ep1', 'scene', 'Cold open', NATE);
const otherStudy = await S.createBoard(W, 'other', 'study', 'Arena and pods', OTHER_LEAD);
check('R1 the same title can be used by two groups', otherStudy > 0);
check('R2 a group cannot have two boards with one title', await throws(() => S.createBoard(W, 'ep1', 'scene', 'Arena and pods', NATE), /already has/));
const pod = await S.createItem(W, 'ep1', study, 'Pod', NATE);
const clothes = await S.createItem(W, 'ep1', study, 'Dzego street clothes', NATE);
const shot = await S.createItem(W, 'ep1', scene, 'F03 Arena, wide', NATE);
check('R3 a Study holds Designs, a Scene Shots', (await sql`select kind from studio.group_items where id = ${pod}`)[0].kind === 'design' && (await sql`select kind from studio.group_items where id = ${shot}`)[0].kind === 'shot');
check('R4 an item can\'t be added to another group\'s board', await throws(() => S.createItem(W, 'ep1', otherStudy, 'Pod', NATE), /no such/));
const run = await S.startRun(W, 'ep1', { changes: [{ change: 'Pod: lower the knee wall', notes: [] }], capUsd: 1, approvedBy: NATE, approvedWords: 'Go, up to $1.', agentId: null, agentName: 'Claude' });
const otherRun = await S.startRun(W, 'other', { changes: [{ change: 'x', notes: [] }], capUsd: 1, approvedBy: OTHER_LEAD, approvedWords: 'go', agentId: null, agentName: null });
const img1 = await F.saveVersionImage('ep1', await png(96, 64, '#335'));
check('R5 a Version\'s picture is kept privately, under its group, re-encoded', F.VERSION_KEY.test(img1.key) && img1.key.startsWith('groups/versions/ep1/') && existsSync(path.join(STORE, 'private', img1.key)) && img1.width === 96 && img1.height === 64);
check('R6 anything that isn\'t a PNG, JPEG or WebP is refused', await throws(() => F.saveVersionImage('ep1', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))));
const recipe = (p: string) => ({ model: 'openai/gpt-image-2.5-sunburst', model_version: 'gpt-image-2.5-sunburst (test)', maker: 'OpenAI', prompt: p, rerun: S.CLOSE_MATCH });
const codeRecipe = { code: 'scripts/studio/blocking.ts', commit: 'a0da9941', inputs: { view: 'overhead' } };
const v1 = await S.addVersion(W, 'ep1', { itemId: pod, runId: run, parentId: null, source: 'model', image: img1, recipe: recipe('a pod, v1'), costUsd: 0.067, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [], answers: [] });
const v2 = await S.addVersion(W, 'ep1', { itemId: pod, runId: run, parentId: v1.id, source: 'model', image: await F.saveVersionImage('ep1', await png(96, 64, '#353')), recipe: recipe('a pod, v2'), costUsd: 0.067, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [], answers: [] });
check('R7 Versions are numbered 1, 2 per Shot or Design', v1.n === 1 && v2.n === 2);
check('R8 the Run\'s cost is the sum of its Versions', Number((await sql`select cost_usd from studio.group_runs where id = ${run}`)[0].cost_usd) === 0.134);
const refused = async (q: string) => pg.query(q).then(() => false, () => true);
check('R9 a Version can\'t be changed or deleted by the site (studio_writer)', (await refused(`update studio.group_versions set recipe = '{}' where id = ${v1.id}`)) && (await refused(`delete from studio.group_versions where id = ${v1.id}`)));
check('R10 a Version of one group can\'t use another group\'s Run', await throws(async () => S.addVersion(W, 'ep1', { itemId: pod, runId: otherRun, parentId: null, source: 'model', image: img1, recipe: recipe('x'), costUsd: 0, directedBy: NATE, agentId: null, agentName: null, refs: [], answers: [] }), /no such Run/));
// Straight to the test database (a refusal from the database over the site's connection trips a test-harness quirk).
check('R11 a picture is never stored twice under one key (unique image key)', await refused(`select * from studio.group_add_version(${clothes}, ${run}, null, 'model', '${img1.key}', '${img1.sha256}', 8, 8,
  '{"model": "openai/gpt-image-2.5-sunburst", "model_version": "v", "prompt": "p", "rerun": "x"}', 0, ${NATE}, null, null, '[]', null)`));
const n1 = await S.addNote(W, 'ep1', v2.id, GARANCE, 'The knee wall should match the rail.', 'change');
const n2 = await S.addNote(W, 'ep1', v2.id, NATE, 'Make the hologram translucent.', 'change');
check('R12 a note on another group\'s Version is refused', await throws(() => S.addNote(W, 'other', v2.id, OTHER_LEAD, 'x'), /no such Version/));
check('R13 open notes list both, oldest first, with who wrote them', JSON.stringify((await S.openNotes(W, 'ep1')).map((x) => [x.id, x.person])) === JSON.stringify([[n1, GARANCE], [n2, NATE]]));
check('R14 another group sees none of them', (await S.openNotes(W, 'other')).length === 0);
const v3 = await S.addVersion(W, 'ep1', { itemId: pod, runId: run, parentId: v2.id, source: 'model', image: await F.saveVersionImage('ep1', await png(96, 64, '#533')), recipe: recipe('a pod, v3'), costUsd: 0.067, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [{ kind: 'version', id: v2.id, what: 'the pod, version 2' }], answers: [n1] });
check('R15 a Version answering a note closes it', (await S.openNotes(W, 'ep1')).map((x) => x.id).join() === String(n2));
check('R16 a note of another group can\'t be answered', await throws(async () => S.addVersion(W, 'ep1', { itemId: pod, runId: run, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(8, 8, '#000')), recipe: recipe('x'), costUsd: 0, directedBy: NATE, agentId: null, agentName: null, refs: [], answers: [999999] }), /not in this group/));
check('R17 a reference to another group\'s Version is refused', await throws(async () => {
  const oi = await S.createItem(W, 'other', otherStudy, 'Pod', OTHER_LEAD);
  const ov = await S.addVersion(W, 'other', { itemId: oi, runId: otherRun, parentId: null, source: 'model', image: await F.saveVersionImage('other', await png(8, 8, '#111')), recipe: recipe('x'), costUsd: 0, directedBy: OTHER_LEAD, agentId: null, agentName: null, refs: [], answers: [] });
  await S.addVersion(W, 'ep1', { itemId: clothes, runId: run, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(8, 8, '#222')), recipe: recipe('x'), costUsd: 0, directedBy: NATE, agentId: null, agentName: null, refs: [{ kind: 'version', id: ov.id, what: 'theirs' }], answers: [] });
}, /no such Version in this group/));
// Picks and the "made with an earlier pick" mark: a clothes Design uses pod v2 while v2 is picked, then v3 is picked.
await S.pickVersion(W, 'ep1', v2.id, NATE);
const c1 = await S.addVersion(W, 'ep1', { itemId: clothes, runId: run, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(64, 96, '#a35')), recipe: recipe('clothes in the pod'), costUsd: 0.05, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [{ kind: 'version', id: v2.id, what: 'the pod it stands in' }], answers: [] });
let cv = await S.itemView(W, 'ep1', clothes);
check('R18 no mark while the Version it used is still the pick', cv!.versions[0].earlierPicks.length === 0);
await S.pickVersion(W, 'ep1', v3.id, NATE);
cv = await S.itemView(W, 'ep1', clothes);
check('R19 "made with an earlier pick" once another Version is picked, naming the pick now', cv!.versions[0].earlierPicks.length === 1 && cv!.versions[0].earlierPicks[0].currentN === 3);
const pv = await S.itemView(W, 'ep1', pod);
check('R20 the item shows every Version, newest first, the current pick, what each used and the notes it answers', pv!.pick === v3.id && pv!.versions.map((v) => v.n).join() === '3,2,1' && pv!.versions[0].refs[0]?.version?.n === 2 && pv!.versions[0].answers[0]?.noteId === n1 && pv!.versions[1].notes.length === 2);
check('R20b a Version that changes its own earlier Version is not marked', pv!.versions.every((v) => v.earlierPicks.length === 0));
check('R21 another group can\'t read this item', (await S.itemView(W, 'other', pod)) === null);
const ov1 = await S.overview(W, 'ep1');
const podCard = ov1.boards.find((b) => b.id === study)!.items.find((i) => i.id === pod)!;
check('R22 the overview shows the pick, the open asks and the mark', podCard.picked && podCard.shown?.n === 3 && podCard.openAsks === 1 && ov1.boards.find((b) => b.id === study)!.items.find((i) => i.id === clothes)!.marked);
check('R23 a pick of another group\'s Version is refused', await throws(() => S.pickVersion(W, 'other', v1.id, OTHER_LEAD), /no such Version/));
check('R24 a member deletes only their own note', await throws(() => S.deleteNote(W, 'ep1', n1, NATE), /no note of yours/) && !(await throws(() => S.deleteNote(W, 'ep1', n2, NATE))));
// The open list (Nate, 2026-12-16, his answer (a)): a Note is not an open ask, but it isn't dropped: it is listed, marked
// as a Note, while its Version is the newest; once a newer Version exists it leaves by itself. Asks stay until answered.
{
  const ob = await S.createBoard(W, 'ep1', 'study', 'Open list (test)', NATE);
  const lens = await S.createItem(W, 'ep1', ob, 'Lens', NATE);
  let shade = 0;
  const draw = async (parentId: number | null, answers: number[] = []) => S.addVersion(W, 'ep1', { itemId: lens, runId: null, parentId, source: 'code', image: await F.saveVersionImage('ep1', await png(32, 32, ['#1a2b3c', '#2b3c4d', '#3c4d5e', '#4d5e6f'][shade++])), recipe: codeRecipe, costUsd: 0, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [], answers });
  const l1 = await draw(null), l2 = await draw(l1.id);
  const nOld = await S.addNote(W, 'ep1', l1.id, GARANCE, 'The first one had better light.', 'note');
  const qOld = await S.addNote(W, 'ep1', l1.id, GARANCE, 'Why is the rim thinner?', 'question');
  const nNew = await S.addNote(W, 'ep1', l2.id, GARANCE, 'Love this one.', 'note');
  const cNew = await S.addNote(W, 'ep1', l2.id, NATE, 'A brass rim.', 'change');
  let open = await S.openNotes(W, 'ep1');
  const at = (id: number) => open.find((x) => x.id === id);
  const o1 = (l: typeof open) => l.find((x) => x.id === nNew)?.kind === 'note' && l.find((x) => x.id === nNew)?.ask === false && !l.some((x) => x.id === nOld);
  const first = open;
  check('OL1 a Note on the newest Version is on the open list, marked as a Note, not an ask; a Note on an older Version is not', o1(first));
  proof('OL1 catches an open list that drops Notes, or keeps one on an older Version', !o1(first.filter((x) => x.ask)) && !o1([...first, { ...first.find((x) => x.id === nNew)!, id: nOld }]));
  check('OL2 asks are on it, on any Version, marked as asks', at(qOld)?.ask === true && at(cNew)?.ask === true);
  const tile = (await S.overview(W, 'ep1')).boards.find((b) => b.id === ob)!.items.find((i) => i.id === lens)!;
  check('OL3 the group page counts open asks only: two, the Notes not among them', tile.openAsks === 2);
  const l3 = await draw(l2.id, [cNew]);
  open = await S.openNotes(W, 'ep1');
  check('OL4 once a newer Version exists, the Note on the older one leaves by itself; the unanswered question stays; the answered ask goes', !at(nNew) && !!at(qOld) && !at(cNew));
  await draw(l3.id, [qOld]);
  open = await S.openNotes(W, 'ep1');
  check('OL5 the question leaves only when a Version answers it', !at(qOld));
  check('OL6 nothing is dropped: every note is still on its Version\'s page', (await S.itemView(W, 'ep1', lens))!.versions.flatMap((v) => v.notes.map((x) => x.id)).sort().join() === [nOld, qOld, nNew, cNew].sort().join());
}

// Review links
const link = await S.createReviewLink(W, 'ep1', { kind: 'board', id: study }, NATE);
check('R25 only the token\'s hash is kept', (await sql`select count(*)::int as n from studio.group_review_links where token_sha256 = ${link.token}`)[0].n === 0 && /^[A-Za-z0-9_-]{32}$/.test(link.token));
const rv = await S.review(W, link.token);
check('R26 a Review link shows its Study, its pictures and nothing else', rv?.kind === 'board' && rv.board.id === study && !JSON.stringify(rv).includes('knee wall') && !JSON.stringify(rv).includes(String(GARANCE)));
check('R27 its pictures: the Study\'s, not another board\'s', (await S.reviewShows(W, link.token, v3.id)) && !(await S.reviewShows(W, link.token, (await S.addVersion(W, 'ep1', { itemId: shot, runId: run, parentId: null, source: 'code', image: await F.saveVersionImage('ep1', await png(32, 18, '#777')), recipe: codeRecipe, costUsd: 0, directedBy: NATE, agentId: null, agentName: null, refs: [], answers: [] })).id)));
check('R28 a link to another group\'s board can\'t be made', await throws(() => S.createReviewLink(W, 'ep1', { kind: 'board', id: otherStudy }, NATE), /no such/));
await S.revokeReviewLink(W, 'ep1', link.id, NATE);
check('R29 a revoked link shows nothing and serves no picture', (await S.review(W, link.token)) === null && !(await S.reviewShows(W, link.token, v3.id)));
check('R30 a made-up token shows nothing', (await S.review(W, 'x'.repeat(32))) === null && (await S.review(W, '../../etc')) === null);
check('R31 a code-drawn Version costs nothing and needs its code in the recipe', await throws(async () => S.addVersion(W, 'ep1', { itemId: shot, runId: null, parentId: null, source: 'code', image: await F.saveVersionImage('ep1', await png(8, 8, '#010')), recipe: { prompt: 'x' }, costUsd: 0, directedBy: NATE, agentId: null, agentName: null, refs: [], answers: [] })));
check('R32 a model\'s Version needs its Run', await throws(async () => S.addVersion(W, 'ep1', { itemId: shot, runId: null, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(8, 8, '#020')), recipe: recipe('x'), costUsd: 0, directedBy: NATE, agentId: null, agentName: null, refs: [], answers: [] })));

// Every Version's recipe can be published later (Nate, 2026-12-04): refused without these.
const addWith = async (source: 'model' | 'code', r: Record<string, unknown>, cost = 0) => S.addVersion(W, 'ep1', { itemId: shot, runId: source === 'model' ? run : null, parentId: null, source,
  image: await F.saveVersionImage('ep1', await png(8, 8, '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'))), recipe: r, costUsd: cost, directedBy: NATE, agentId: null, agentName: null, refs: [], answers: [] });
const { model_version: _mv, ...noVersion } = recipe('p');
const { rerun: _rr, ...noRerun } = recipe('p');
check('V1 a model\'s Version without its exact model version is refused', await throws(() => addWith('model', noVersion), /model_version/));
check('V2 … without a seed and without the "close match" line', await throws(() => addWith('model', noRerun), /recipe\.seed, or/));
check('V3 … with other words in place of the "close match" line', await throws(() => addWith('model', { ...noRerun, rerun: 'close enough' }), /recipe\.seed, or/));
check('V4 … with a seed that isn\'t a whole number', await throws(() => addWith('model', { ...noRerun, seed: 1.5 }), /whole number/));
check('V5 a seed in place of the line is taken', !(await throws(() => addWith('model', { ...noRerun, seed: 42 }))));
check('V6 a code-drawn Version without its commit is refused', await throws(() => addWith('code', { code: 'scripts/studio/blocking.ts', inputs: {} }), /recipe\.commit/));
check('V7 … without its inputs', await throws(() => addWith('code', { code: 'scripts/studio/blocking.ts', commit: 'a0da9941' }), /recipe\.inputs/));
check('V8 with its script, commit and inputs ({} when it reads none) it is taken', !(await throws(() => addWith('code', { ...codeRecipe, inputs: {} }))));
check('V9 the line is word for word: "a re-run gives a close match, not the same picture"', S.CLOSE_MATCH === 'a re-run gives a close match, not the same picture');

// The function itself refuses another group's rows (it is security definer), whatever the site checks first.
const oItem = await S.createItem(W, 'other', otherStudy, 'Their design', OTHER_LEAD);
const oV = await S.addVersion(W, 'other', { itemId: oItem, runId: otherRun, parentId: null, source: 'model', image: await F.saveVersionImage('other', await png(8, 8, '#123')), recipe: recipe('theirs'), costUsd: 0.05, directedBy: OTHER_LEAD, agentId: null, agentName: null, refs: [], answers: [] });
// Uploads come only through studio.group_add_upload (0063_upload_recipes.sql), with their recipe.
const oUp = await S.addUpload(W, 'other', OTHER_LEAD, { key: 'groups/uploads/other/' + 'e'.repeat(32) + '.png', sha256: 'f'.repeat(64), width: 8, height: 8 },
  { v: 1, made_by: 'Them', kind: 'hand', made_with: 'pencil' }, A.UPLOAD_AGREEMENT);
const oNote = await S.addNote(W, 'other', oV.id, OTHER_LEAD, 'their note');
const fn = (item: number, o: { run?: number | null; parent?: number | null; refs?: unknown[]; answers?: number[]; cost?: number; key: string }) =>
  `select * from studio.group_add_version(${item}, ${o.run === undefined ? run : o.run}, ${o.parent ?? 'null'}, 'model', 'groups/versions/ep1/${o.key.repeat(32).slice(0, 32)}.png', '${'0'.repeat(64)}', 8, 8,
    '{"model": "openai/gpt-image-2.5-sunburst", "prompt": "p"}', ${o.cost ?? 0}, ${NATE}, null, null, '${JSON.stringify(o.refs ?? [])}', ${o.answers ? `array[${o.answers.join(',')}]::bigint[]` : 'null'})`;
const refusedWith = async (q: string, re: RegExp) => pg.query(q).then(() => false, (e: Error) => re.test(e.message));
const before1 = (await sql`select count(*)::int as n from studio.group_versions where item_id = ${clothes}`)[0].n;
const otherCost = Number((await sql`select cost_usd from studio.group_runs where id = ${otherRun}`)[0].cost_usd);
check('F1 the function refuses another group\'s Version as a reference', await refusedWith(fn(clothes, { key: 'a', refs: [{ kind: 'version', id: oV.id, what: 'theirs' }] }), /not a Version of this group/));
check('F2 … another group\'s Upload', await refusedWith(fn(clothes, { key: 'b', refs: [{ kind: 'upload', id: Number(oUp.id), what: 'theirs' }] }), /not an Upload of this group/));
check('F3 … a parent of another group', await refusedWith(fn(clothes, { key: 'c', parent: oV.id }), /same Shot or Design/));
check('F4 … a parent of another Shot or Design of the same group', await refusedWith(fn(clothes, { key: 'd', parent: v1.id }), /same Shot or Design/));
check('F5 … another group\'s Run', await refusedWith(fn(clothes, { key: 'e', run: otherRun, cost: 0.01 }), /not this group's/));
check('F6 … answering another group\'s note', await refusedWith(fn(clothes, { key: 'f', answers: [oNote] }), /note \d+ is not this group's/));
check('F7 … a sheet that isn\'t published', await refusedWith(fn(clothes, { key: '1', refs: [{ kind: 'sheet', id: '00000000-0000-4000-8000-00000000dead', what: 'x' }] }), /not a published sheet/));
check('F8 a call can\'t be recorded against another group\'s Run', await refusedWith(`select studio.group_record_call('ep1', ${otherRun}, 0.01, 'x', null, null)`, /not this group's/));
check('F9 one group can\'t block another\'s Upload', (await pg.query<{ ok: boolean }>(`select studio.group_block_upload('ep1', ${oUp.id}, ${NATE}, 'not ours', null) as ok`)).rows[0].ok === false);
check('F10 nothing refused left anything behind', (await sql`select count(*)::int as n from studio.group_versions where item_id = ${clothes}`)[0].n === before1 && Number((await sql`select cost_usd from studio.group_runs where id = ${otherRun}`)[0].cost_usd) === otherCost
  && (await sql`select status from studio.group_uploads where id = ${oUp.id}`)[0].status === 'live');
// Over the cap: recorded and marked, never refused; every paid call counts, added or not.
const small = await S.startRun(W, 'ep1', { changes: [{ change: 'one more pass', notes: [] }], capUsd: 0.1, approvedBy: NATE, approvedWords: 'Ten cents.', agentId: null, agentName: 'Claude' });
await S.addVersion(W, 'ep1', { itemId: shot, runId: small, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(32, 18, '#456')), recipe: recipe('F03'), costUsd: 0.067, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [], answers: [] });
let sv = (await S.runView(W, 'ep1', small))!;
check('O1 under the cap: not marked; the Version\'s call is recorded', !sv.overCap && sv.calls === 1 && sv.callsAdded === 1 && sv.costUsd === 0.067);
await S.recordCall(W, 'ep1', small, 0.05, 'F03, second try, set aside', null, 'Claude');
sv = (await S.runView(W, 'ep1', small))!;
check('O2 a call that made no Version counts too, and past the cap it is recorded and marked', sv.overCap && sv.calls === 2 && sv.callsAdded === 1 && Math.abs(sv.costUsd - 0.117) < 1e-9);
await S.addVersion(W, 'ep1', { itemId: shot, runId: small, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(32, 18, '#567')), recipe: recipe('F03 again'), costUsd: 0.067, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [], answers: [] });
check('O3 a Version made past the cap is taken, not refused', (await S.runView(W, 'ep1', small))!.calls === 3);
check('O4 the site can\'t change a Run\'s cost or its calls directly', (await refused(`update studio.group_runs set cost_usd = 0 where id = ${small}`)) && (await refused(`delete from studio.group_run_calls where run_id = ${small}`)) && (await refused(`insert into studio.group_run_calls (run_id, cost_usd, what) values (${small}, 1, 'x')`)));
const runLink = await S.createReviewLink(W, 'ep1', { kind: 'run', id: small }, NATE);
const rr2 = await S.review(W, runLink.token);
check('R33 a Run\'s Review link: only its pictures with their titles (no change list, words, cost or names)', rr2?.kind === 'run' && rr2.run.versions.length === 2 && !JSON.stringify(rr2).includes('one more pass') && !JSON.stringify(rr2).includes('Ten cents') && !/cost|changes|approved/i.test(JSON.stringify(rr2)));
check('R34 the Review page shows no change list', !/changes/.test(read('src/app/review/[token]/page.tsx')));

// --- Routes -------------------------------------------------------------------------------------------------------
const req = (url: string, who: number | null, init: RequestInit = {}) => {
  const headers = new Headers(init.headers);
  if (who) headers.set('authorization', `Bearer ${signFarcasterSession(who)}`);
  return new Request(`http://localhost${url}`, { ...init, headers });
};
const P = <T extends Record<string, string | string[]>>(p: T) => ({ params: Promise.resolve(p) });
const jsonInit = (b: unknown, method = 'POST'): RequestInit => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
const list = await import('../src/app/api/groups/route');
const group = await import('../src/app/api/groups/[group]/route');
const boards = await import('../src/app/api/groups/[group]/boards/route');
const items = await import('../src/app/api/groups/[group]/items/route');
const item = await import('../src/app/api/groups/[group]/items/[item]/route');
const notes = await import('../src/app/api/groups/[group]/notes/route');
const note = await import('../src/app/api/groups/[group]/notes/[note]/route');
const picks = await import('../src/app/api/groups/[group]/picks/route');
const runR = await import('../src/app/api/groups/[group]/runs/[run]/route');
const links = await import('../src/app/api/groups/[group]/review-links/route');
const linkR = await import('../src/app/api/groups/[group]/review-links/[link]/route');
const uploads = await import('../src/app/api/groups/[group]/uploads/route');
const block = await import('../src/app/api/groups/[group]/uploads/[upload]/block/route');
const image = await import('../src/app/api/groups/image/[version]/route');
const testFile = await import('../src/app/api/groups/test-file/[...key]/route');

check('H1 signed out: 401 from the group\'s routes', (await list.GET(req('/api/groups', null))).status === 401 && (await group.GET(req('/api/groups/ep1', null), P({ group: 'ep1' }))).status === 401 && (await notes.POST(req('/api/groups/ep1/notes', null, jsonInit({ version: v3.id, body: 'x' })), P({ group: 'ep1' }))).status === 401);
check('H2 not a member: 404, the same as no group at all', (await group.GET(req('/api/groups/ep1', STRANGER), P({ group: 'ep1' }))).status === 404 && (await group.GET(req('/api/groups/nope', NATE), P({ group: 'nope' }))).status === 404 && (await item.GET(req(`/api/groups/ep1/items/${pod}`, STRANGER), P({ group: 'ep1', item: String(pod) }))).status === 404);
const myGroups = (await (await list.GET(req('/api/groups', GARANCE))).json()) as { groups: { key: string; role: string }[] };
check('H3 a member\'s groups list shows her group and role, and no one else\'s', myGroups.groups.length === 1 && myGroups.groups[0].key === 'ep1' && myGroups.groups[0].role === 'member');
const gres = await group.GET(req('/api/groups/ep1', GARANCE), P({ group: 'ep1' }));
const gbody = (await gres.json()) as { role: string; reviewLinks: unknown[]; uploads: { open: boolean; why: string; agreement: string } };
check('H4 a member reads the group; review links are the lead\'s only; never shared-cached', gres.status === 200 && gbody.role === 'member' && gbody.reviewLinks.length === 0 && /private, no-store/.test(gres.headers.get('cache-control') ?? ''));
check('H5 the group page says Uploads are open, with the exact agreement words', gbody.uploads.open === true && gbody.uploads.agreement === A.UPLOAD_AGREEMENT);
check('H6 a member can\'t add boards, items, picks or Review links (403)', (await boards.POST(req('/api/groups/ep1/boards', GARANCE, jsonInit({ kind: 'study', title: 'Hers' })), P({ group: 'ep1' }))).status === 403 && (await items.POST(req('/api/groups/ep1/items', GARANCE, jsonInit({ board: study, label: 'x' })), P({ group: 'ep1' }))).status === 403 && (await picks.POST(req('/api/groups/ep1/picks', GARANCE, jsonInit({ version: v1.id })), P({ group: 'ep1' }))).status === 403 && (await links.POST(req('/api/groups/ep1/review-links', GARANCE, jsonInit({ kind: 'board', id: study })), P({ group: 'ep1' }))).status === 403);
const nb = await boards.POST(req('/api/groups/ep1/boards', NATE, jsonInit({ kind: 'study', title: 'Holograms' })), P({ group: 'ep1' }));
check('H7 the lead adds a Study', nb.status === 200 && typeof ((await nb.json()) as { board: number }).board === 'number');
const nres = await notes.POST(req('/api/groups/ep1/notes', GARANCE, jsonInit({ version: v3.id, body: 'Closer, but the rail is too thin.', kind: 'change' })), P({ group: 'ep1' }));
const nid = ((await nres.json()) as { note: number }).note;
check('H8 a member leaves a note', nres.status === 200 && nid > 0);
check('H9 a note on a Version that isn\'t the group\'s: 404', (await notes.POST(req('/api/groups/other/notes', OTHER_LEAD, jsonInit({ version: v3.id, body: 'x' })), P({ group: 'other' }))).status === 404);
check('H10 the lead can\'t delete her note; she can', (await note.DELETE(req(`/api/groups/ep1/notes/${nid}`, NATE, { method: 'DELETE' }), P({ group: 'ep1', note: String(nid) }))).status === 404 && (await note.DELETE(req(`/api/groups/ep1/notes/${nid}`, GARANCE, { method: 'DELETE' }), P({ group: 'ep1', note: String(nid) }))).status === 200);
const ires = await item.GET(req(`/api/groups/ep1/items/${clothes}`, GARANCE), P({ group: 'ep1', item: String(clothes) }));
const ibody = (await ires.json()) as { versions: { earlierPicks: unknown[]; recipe: { model: string } }[]; lead: boolean };
check('H11 the item route: Versions with the mark and the recipe; she is not the lead', ires.status === 200 && ibody.versions[0].earlierPicks.length === 1 && ibody.versions[0].recipe.model === 'openai/gpt-image-2.5-sunburst' && ibody.lead === false);
check('H12 the lead picks', (await picks.POST(req('/api/groups/ep1/picks', NATE, jsonInit({ version: c1.id })), P({ group: 'ep1' }))).status === 200);
const rr = await runR.GET(req(`/api/groups/ep1/runs/${run}`, GARANCE), P({ group: 'ep1', run: String(run) }));
check('H13 a Run: its changes, the cap and the lead\'s words, the Versions it made', rr.status === 200 && ((await rr.json()) as { approvedWords: string; versions: unknown[] }).versions.length >= 4 && (await runR.GET(req(`/api/groups/ep1/runs/${otherRun}`, NATE), P({ group: 'ep1', run: String(otherRun) }))).status === 404);
// Pictures
const pic = await image.GET(req(`/api/groups/image/${v3.id}`, GARANCE), P({ version: String(v3.id) }));
check('H14 a member gets a Version\'s picture (its full view, a WebP; Nate, 2026-12-08): kept by their browser only (a year, keyed on the sign-in), nosniff, noindex', pic.status === 200 && pic.headers.get('content-type') === 'image/webp' && pic.headers.get('cache-control') === 'private, max-age=31536000, immutable' && pic.headers.get('vary') === 'Authorization' && pic.headers.get('x-content-type-options') === 'nosniff' && /noindex/.test(pic.headers.get('x-robots-tag') ?? ''));
check('H15 signed out or not a member: 404', (await image.GET(req(`/api/groups/image/${v3.id}`, null), P({ version: String(v3.id) }))).status === 404 && (await image.GET(req(`/api/groups/image/${v3.id}`, STRANGER), P({ version: String(v3.id) }))).status === 404);
const lres = await links.POST(req('/api/groups/ep1/review-links', NATE, jsonInit({ kind: 'board', id: study })), P({ group: 'ep1' }));
const lpath = ((await lres.json()) as { path: string; link: number });
const tok = lpath.path.split('/').pop()!;
const viaLink = await image.GET(req(`/api/groups/image/${v3.id}?review=${tok}`, null), P({ version: String(v3.id) }));
check('H16 with a live Review link: the board\'s pictures, signed out, never kept (no-store)', lres.status === 200 && viaLink.status === 200 && viaLink.headers.get('cache-control') === 'private, no-store');
check('H17 a Review link serves no picture outside its board', (await image.GET(req(`/api/groups/image/${v1.id + 1000}?review=${tok}`, null), P({ version: String(v1.id + 1000) }))).status === 404);
check('H18 the lead revokes it; then 404', (await linkR.PATCH(req(`/api/groups/ep1/review-links/${lpath.link}`, NATE, { method: 'PATCH' }), P({ group: 'ep1', link: String(lpath.link) }))).status === 200 && (await image.GET(req(`/api/groups/image/${v3.id}?review=${tok}`, null), P({ version: String(v3.id) }))).status === 404);
// Uploads
const form = async (agreement: string | null, credit = 'Garance', how = 'drawn by hand, scanned') => {
  const f = new FormData();
  f.set('file', new Blob([new Uint8Array(await png(120, 80, '#c84'))], { type: 'image/png' }), 'clothes.png');
  f.set('credit', credit); f.set('made_how', how);
  if (agreement !== null) f.set('agreement', agreement);
  return f;
};
const up = (who: number | null, f: FormData, g = 'ep1') => uploads.POST(req(`/api/groups/${g}/uploads`, who, { method: 'POST', body: f }), P({ group: g }));
(WORKING_GROUPS as { uploads: boolean }).uploads = false;
const off = await up(GARANCE, await form(A.UPLOAD_AGREEMENT));
check('H19 Uploads refused while the switch is off (403, "Uploads are off for now.")', off.status === 403 && /off for now/.test(((await off.json()) as { error: string }).error));
check('H20 nothing was stored', !existsSync(path.join(STORE, 'public', 'groups', 'uploads')));
(WORKING_GROUPS as { uploads: boolean }).uploads = true;
check('H21 switch on, but a group Nate hasn\'t approved: refused', (await up(OTHER_LEAD, await form(A.UPLOAD_AGREEMENT), 'other')).status === 403);
check('H22 refused without the agreement, or with other words', (await up(GARANCE, await form(null))).status === 400 && (await up(GARANCE, await form('I agree'))).status === 400);
check('H23 refused without who made it or how', (await up(GARANCE, await form(A.UPLOAD_AGREEMENT, ' '))).status === 400);
const ok = await up(GARANCE, await form(A.UPLOAD_AGREEMENT));
const okb = (await ok.json()) as { upload: number; url: string };
const urow = (await sql`select media_key, agreement, publish_agreed_at, uploaded_by, credit from studio.group_uploads where id = ${okb.upload}`)[0];
check('H24 switch on and approved: stored with the agreement\'s exact words, who and when', ok.status === 200 && urow.agreement === A.UPLOAD_AGREEMENT && urow.publish_agreed_at !== null && Number(urow.uploaded_by) === GARANCE && urow.credit === 'Garance');
check('H25 an Upload is kept on the public side (the picture domain), at a random address', F.UPLOAD_KEY.test(urow.media_key) && existsSync(path.join(STORE, 'public', urow.media_key)));
const tf = await testFile.GET(req(okb.url, null), P({ key: urow.media_key.split('/') }));
check('H26 the test store\'s file route serves it', tf.status === 200);
const used = await S.addVersion(W, 'ep1', { itemId: clothes, runId: run, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(64, 96, '#5a3')), recipe: recipe('clothes from her drawing'), costUsd: 0.05, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [{ kind: 'upload', id: okb.upload, what: 'Garance\'s drawing' }], answers: [] });
const pub = async (id: number) => (await sql`select studio.group_version_publishable(${id}) as ok`)[0].ok as boolean;
check('H27a a Version using an Upload whose recipe is unfinished can\'t be published (2026-12-06)', !(await pub(used.id)));
await S.setUploadRecipe(W, 'ep1', okb.upload, GARANCE, false, { v: 1, made_by: 'Garance', kind: 'hand', made_with: 'pencil and a scanner' });
check('H27 once its recipe is complete, a Version using the live Upload with its agreement could be published', await pub(used.id));
check('H28 a member can\'t block; the lead can', (await block.POST(req(`/api/groups/ep1/uploads/${okb.upload}/block`, GARANCE, jsonInit({ note: 'x' })), P({ group: 'ep1', upload: String(okb.upload) }))).status === 403 && (await block.POST(req(`/api/groups/ep1/uploads/${okb.upload}/block`, NATE, jsonInit({ note: 'Cloudflare email of 2026-12-04 (test)' })), P({ group: 'ep1', upload: String(okb.upload) }))).status === 200);
const brow = (await sql`select status, preserved_key, blocked_by from studio.group_uploads where id = ${okb.upload}`)[0];
check('H29 blocked: the file left the public side and is kept privately, never deleted', brow.status === 'blocked' && Number(brow.blocked_by) === NATE && !existsSync(path.join(STORE, 'public', urow.media_key)) && existsSync(path.join(STORE, 'private', brow.preserved_key)));
check('H30 a blocked Upload stops publishing of every Version that used it', !(await pub(used.id)));
check('H31 and can\'t be used again', await throws(async () => S.addVersion(W, 'ep1', { itemId: clothes, runId: run, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(8, 8, '#030')), recipe: recipe('x'), costUsd: 0, directedBy: NATE, agentId: null, agentName: null, refs: [{ kind: 'upload', id: okb.upload, what: 'x' }], answers: [] }), /blocked/));
check('H32 the group page lists it as blocked, with no address', ((await (await group.GET(req('/api/groups/ep1', NATE), P({ group: 'ep1' }))).json()) as { uploadList: { id: number; url: string | null; status: string }[] }).uploadList.find((u) => u.id === okb.upload)?.url === null);
(WORKING_GROUPS as { uploads: boolean }).uploads = false;
delete process.env.GROUPS_TEST_STORE;
check('H33 without the test store, the test file route is a 404', (await testFile.GET(req('/x', null), P({ key: urow.media_key.split('/') }))).status === 404);
process.env.GROUPS_TEST_STORE = STORE;
process.env.VERCEL = '1';
check('H34 the test store is never used on Vercel', F.testStore() === null);
delete process.env.VERCEL;

// --- Agent tools ----------------------------------------------------------------------------------------------------
const { GROUP_TOOLS } = await import('../src/lib/agents/groups');
await sql`reset role`;
const [agentRow] = await sql<{ id: string }[]>`insert into studio.agents (person, route, name, scopes, expires_at, spend_cap_usd) values (${NATE}, 'key', 'Claude', '{read,drafts}', now() + interval '1 day', 1) returning id`;
await sql`set role studio_writer`;
const agent = (person: number) => ({ id: agentRow.id, person, route: 'key' as const, name: 'Claude', scopes: ['read', 'drafts'] as never[], clientId: null, address: null }) as unknown as Parameters<(typeof GROUP_TOOLS)[number]['run']>[0];
const tool = (n: string) => GROUP_TOOLS.find((t) => t.name === n)!;
check('T1 ten tools: read notes, add a Scene or Study, add a Shot or Design, record a Run, record a paid call, add a Version, make a Version on the site, see a picture, read a card, write a card', GROUP_TOOLS.map((t) => t.name).join() === 'group_read_notes,group_add_board,group_add_item,group_start_run,group_record_call,group_add_version,group_make_version,group_view,group_read_card,group_add_card');
check('T2 listed only to an agent whose person is in a group', GROUP_TOOLS.every((t) => t.listed!(agent(NATE)) && t.listed!(agent(GARANCE)) && !t.listed!(agent(STRANGER))));
const open1 = await S.addNote(W, 'ep1', v3.id, GARANCE, 'The rail could be brass.', 'change');
const rn = (await tool('group_read_notes').run(agent(NATE), { group: 'ep1' })) as { notes: { id: number; body: string; person: number }[]; boards: unknown[] };
check('T3 a member\'s agent reads the open notes (with who wrote them) and the Shots and Designs', rn.boards.length >= 3 && rn.notes.some((x) => x.id === open1 && x.person === GARANCE));
check('T4 not a member: no such group', await throws(() => tool('group_read_notes').run(agent(STRANGER), { group: 'ep1' }), /no such group/));
check('T5 a member\'s agent can\'t record a Run or add a Version (lead\'s agent only)', await throws(() => tool('group_start_run').run(agent(GARANCE), { group: 'ep1', changes: [{ change: 'x' }], cap_usd: 1, approved_words: 'go' }), /lead/) && await throws(() => tool('group_add_version').run(agent(GARANCE), { group: 'ep1', item: pod, source: 'code', image_base64: 'AA', recipe: { code: 'x' } }), /lead/));
const tr = (await tool('group_start_run').run(agent(NATE), { group: 'ep1', changes: [{ change: 'Pod: thicker rail', notes: [n1] }], cap_usd: 0.5, approved_words: 'Go, up to 50 cents.' })) as { run: number };
check('T6 the lead\'s agent records a Run with the cap and his words', tr.run > 0 && (await sql`select approved_words, agent_name from studio.group_runs where id = ${tr.run}`)[0].approved_words === 'Go, up to 50 cents.');
check('T7 a cap over $100 is refused', await throws(() => tool('group_start_run').run(agent(NATE), { group: 'ep1', changes: [{ change: 'x' }], cap_usd: 101, approved_words: 'go' })));
const b64 = (await png(64, 48, '#246')).toString('base64');
check('T8 a model\'s picture is refused here, even from the group\'s own models: it is made on the site with group_make_version (Nate, 2026-12-13); a picture from elsewhere is an Upload', await throws(() => tool('group_add_version').run(agent(NATE), { group: 'ep1', item: pod, run: tr.run, source: 'model', image_base64: b64, recipe: { model: 'midjourney', prompt: 'x' }, cost_usd: 0.05 }), /group_make_version/) && await throws(() => tool('group_add_version').run(agent(NATE), { group: 'ep1', item: pod, run: tr.run, source: 'model', image_base64: b64, recipe: { model: 'openai/gpt-image-2.5-sunburst', model_version: 'x', prompt: 'p', rerun: S.CLOSE_MATCH }, cost_usd: 0.05 }), /group_make_version/));
check('T9 a code drawing with a cost is refused', await throws(() => tool('group_add_version').run(agent(NATE), { group: 'ep1', item: pod, source: 'code', image_base64: b64, recipe: { code: 'x' }, cost_usd: 0.01 }), /costs nothing/));
const tv = (await tool('group_add_version').run(agent(NATE), { group: 'ep1', item: pod, parent: v3.id, source: 'code', image_base64: b64, recipe: { code: 'scripts/studio/blocking.ts', commit: 'a0da9941', inputs: { view: 'front' } }, refs: [{ kind: 'version', id: v3.id, what: 'the pod, version 3' }], answers: [n1] })) as { n: number; version: number };
check('T10 the lead\'s agent adds the next Version drawn in code, with its references and the agent\'s name', tv.n === 4 && (await sql`select agent_name, agent_id from studio.group_versions where id = ${tv.version}`)[0].agent_name === 'Claude');
check('T12 the lead\'s agent records a paid call that made no Version; a member\'s can\'t', ((await tool('group_record_call').run(agent(NATE), { group: 'ep1', run: tr.run, cost_usd: 0.067, what: 'K5, failed the check' })) as { call: number }).call > 0
  && Number((await sql`select cost_usd from studio.group_runs where id = ${tr.run}`)[0].cost_usd) === 0.067 && await throws(() => tool('group_record_call').run(agent(GARANCE), { group: 'ep1', run: tr.run, cost_usd: 0.01, what: 'x' }), /lead/));
{
  const dir = path.join(STORE, 'private', 'groups', 'versions', 'ep1');
  const files = () => readdirSync(dir).length;
  const before2 = files();
  const refusedTool = await throws(() => tool('group_add_version').run(agent(NATE), { group: 'ep1', item: pod, source: 'code', image_base64: b64, recipe: { code: 'x', inputs: {} } }), /commit/);
  check('T13 the tool refuses a recipe without what it needs (here a code drawing\'s commit), before storing the picture', refusedTool && files() === before2);
}
check('T11 an unknown argument is refused', await throws(() => tool('group_read_notes').run(agent(NATE), { group: 'ep1', publish: true })));
{
  // Scenes, Studies, Shots and Designs from the lead's agent (Nate, 2026-12-12).
  const ab = (await tool('group_add_board').run(agent(NATE), { group: 'ep1', kind: 'study', title: 'Items of desire' })) as { board: number; kind: string };
  const [brow] = await sql<{ group_key: string; kind: string; title: string; created_by: string }[]>`select group_key, kind, title, created_by from studio.group_boards where id = ${ab.board}`;
  check('T14 the lead\'s agent adds a Study, recorded as the lead\'s', ab.board > 0 && brow.group_key === 'ep1' && brow.kind === 'study' && brow.title === 'Items of desire' && Number(brow.created_by) === NATE);
  const ai = (await tool('group_add_item').run(agent(NATE), { group: 'ep1', board: ab.board, label: 'S2-staff-blade-breaker-standard' })) as { item: number };
  const [irow] = await sql<{ kind: string; board_id: string; label: string; created_by: string }[]>`select kind, board_id, label, created_by from studio.group_items where id = ${ai.item}`;
  check('T15 the lead\'s agent adds a Design to it, empty until a Version', ai.item > 0 && irow.kind === 'design' && Number(irow.board_id) === ab.board && irow.label === 'S2-staff-blade-breaker-standard' && Number(irow.created_by) === NATE
    && Number((await sql`select count(*)::int as n from studio.group_versions where item_id = ${ai.item}`)[0].n) === 0);
  const sc = (await tool('group_add_board').run(agent(NATE), { group: 'ep1', kind: 'scene', title: 'Scene I: items' })) as { board: number };
  const shot = (await tool('group_add_item').run(agent(NATE), { group: 'ep1', board: sc.board, label: 'I01' })) as { item: number };
  check('T16 a Scene takes Shots', (await sql`select kind from studio.group_items where id = ${shot.item}`)[0].kind === 'shot');
  check('T17 a member\'s agent can\'t add a Scene, Study, Shot or Design (lead\'s agent only)', await throws(() => tool('group_add_board').run(agent(GARANCE), { group: 'ep1', kind: 'study', title: 'Hers' }), /lead/)
    && await throws(() => tool('group_add_item').run(agent(GARANCE), { group: 'ep1', board: ab.board, label: 'G9' }), /lead/));
  check('T18 not a member: no such group', await throws(() => tool('group_add_board').run(agent(STRANGER), { group: 'ep1', kind: 'study', title: 'X' }), /no such group/));
  check('T19 a title already in the group, or a name already in the Study, is refused', await throws(() => tool('group_add_board').run(agent(NATE), { group: 'ep1', kind: 'scene', title: 'Items of desire' }), /already/)
    && await throws(() => tool('group_add_item').run(agent(NATE), { group: 'ep1', board: ab.board, label: 'S2-staff-blade-breaker-standard' }), /already/));
  check('T20 a kind other than scene or study, an empty or too long title, or a Scene or Study not in the group is refused', await throws(() => tool('group_add_board').run(agent(NATE), { group: 'ep1', kind: 'shot', title: 'X' }))
    && await throws(() => tool('group_add_board').run(agent(NATE), { group: 'ep1', kind: 'study', title: '  ' })) && await throws(() => tool('group_add_board').run(agent(NATE), { group: 'ep1', kind: 'study', title: 'x'.repeat(121) }))
    && await throws(() => tool('group_add_item').run(agent(NATE), { group: 'ep1', board: 999999, label: 'X' }), /no such Scene or Study/));
  check('T21 an unknown argument is refused (no move, rename or delete through these tools)', await throws(() => tool('group_add_item').run(agent(NATE), { group: 'ep1', board: ab.board, label: 'Y', delete: true }), /unknown argument/));
}

// --- Principles ---------------------------------------------------------------------------------------------------
const routes = walk('src/app/api/groups').filter((f) => f.endsWith('route.ts')).map((f) => ({ file: f, src: read(f) }));
check('P1 P4a: every group write route requires a signed-in person (401)', p4aProblems(routes, read).length === 0, p4aProblems(routes, read).join('; '));
proof('a group write route without sign-in is caught', p4aProblems([{ file: 'src/app/api/groups/[group]/planted/route.ts', src: 'export async function POST() { return 1; }' }], read).length === 1);
check('P2 P4a: the agent tools, ./groups included, only draft (no publish or keep)', agentToolProblems(read).length === 0, agentToolProblems(read).join('; '));
proof('a "keep" in the group tools is caught', agentToolProblems((f) => (f === 'src/lib/agents/groups.ts' ? `${read(f)}\nconst x = 'keep';` : read(f))).some((p) => /groups\.ts/.test(p)));
check('P3 the MCP list and runTool both ask a group tool whether it is listed', /toolListedTo\(t, agent\)/.test(read('src/app/mcp/route.ts')) && /tool\.listed && !tool\.listed\(agent\)/.test(read('src/lib/agents/tools.ts')));
const OWN = /^(src\/lib\/groups\/|src\/lib\/agents\/groups\.ts$|src\/app\/api\/groups\/|src\/app\/review\/\[token\]\/page\.tsx$)/;
const readers = walk('src').filter((f) => !OWN.test(f) && /studio\.group_\w+/.test(read(f)));
check('P4 only the groups\' own files read the group tables', readers.length === 0, readers.join(', '));
check('P5 every /groups page is a 404 to everyone (drawn only in a member\'s browser)', walk('src/app/groups').filter((f) => f.endsWith('page.tsx')).every((f) => /notFound\(\);/.test(read(f)) && /index: false/.test(read(f))) && /GroupsApp fallback=\{<NotFound \/>\}/.test(read('src/app/groups/not-found.tsx')));
check('P6 the Review page: never indexed, no referrer, dynamic', /index: false/.test(read('src/app/review/[token]/page.tsx')) && /referrer: 'no-referrer'/.test(read('src/app/review/[token]/page.tsx')) && /force-dynamic/.test(read('src/app/review/[token]/page.tsx')));
const ui = read('src/components/groups/groups-app.tsx');
check('P7 the words on screen: Scene, Study, Shot, Design, Version, Run, never "take"', ['Scene', 'Study', 'Shot', 'Design', 'Version', 'Run'].every((w) => ui.includes(w)) && !/\b[Tt]akes?\b/.test(ui.replace(/\/\*[\s\S]*?\*\//g, '')));
check('P8 the page names each model with its maker as a closed model', /closed model/.test(ui) && /modelName\(/.test(ui));

// --- Legal --------------------------------------------------------------------------------------------------------
{
  const { TERMS, PRIVACY } = await import('../src/lib/legal');
  const terms = TERMS.sections.flatMap((x) => x.body.flat()).join('\n');
  const privacy = PRIVACY.sections.flatMap((x) => x.body.flat()).join('\n');
  check('L1 Terms 6g: working groups, members only, review links, nothing published', TERMS.sections.some((s) => s.n === '6g' && s.head === 'Working groups.') && terms.includes('Nothing a group makes is published.'));
  check('L2 Privacy §4: notes, picks, runs and review links, and members\' agents', privacy.includes('If you are in a working group (for now, only people we invite)') && privacy.includes('which can read the group\'s open notes'));
  check('L2b Privacy §4: "A review link shows only the pictures, with their titles." (Nate, 2026-12-04)', privacy.includes('A review link shows only the pictures, with their titles.'));
  check('L3 the Uploads lines ship with Uploads on (Terms 6g, the Privacy item)', /If you upload a picture, you agree that if a work using it is published/.test(terms) && /If you upload a picture to a group, we keep the picture/.test(privacy));
  check('L4 the Cloudflare line is held until Cloudflare confirms', !/uploaded to a working group are checked by Cloudflare/i.test(privacy));
  check('L5 the draft doc names every held line and the decision on the domain', /## Held/.test(read('docs/legal/working-groups-draft.md')) && /media\.snowmoon\.party/.test(read('docs/legal/working-groups-draft.md')));
}

check('G1 no protocol errors between the site and the test database', gate.protocolErrors().length === 0, gate.protocolErrors().join('; '));
await sql.end({ timeout: 1 }).catch(() => {});
await server.stop();
await pg.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
process.exit(0);
