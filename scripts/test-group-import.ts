/**
 * The Episode 1 import into a working group (scripts/studio/import-to-group.ts), end to end, twice, against an in-memory
 * Postgres (PGlite, every migration) and a temporary picture folder (GROUPS_TEST_STORE): no network, no bucket, no model.
 * Needs the storyboard checkout (--from, or ../snowmoon-ep1-storyboard); without it, says so and stops.
 *
 *   npm run test:group-import -- --from=/Users/nathan/snowmoon-ep1-storyboard
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const ROOT = path.resolve(import.meta.dirname, '..');
const FROM = process.argv.find((a) => a.startsWith('--from='))?.split('=')[1] ?? path.resolve(ROOT, '../snowmoon-ep1-storyboard');
if (!existsSync(path.join(FROM, 'adaptations/episode-1'))) { console.log(`No storyboard checkout at ${FROM}: nothing tested.`); process.exit(2); }
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passed++;
  else failures.push(`${label}${detail ? `: ${detail}` : ''}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${!ok && detail ? ` (${detail})` : ''}`);
};

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort()) await pg.exec(read(`supabase/migrations/${f}`));
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
const PORT = (server as unknown as { port: number }).port;
const STORE = mkdtempSync(path.join(os.tmpdir(), 'group-import-test-'));
const env = { ...process.env, STUDIO_DATABASE_URL: `postgres://studio_writer@127.0.0.1:${PORT}/postgres`, GROUPS_TEST_STORE: STORE, VERCEL: '' };
delete (env as Record<string, string | undefined>).VERCEL;
// Asynchronously: the test's own database server (in this process) has to answer the import while it runs.
const run = (extra: string[], report: string) => new Promise<{ status: number | null; stdout: string; stderr: string }>((resolve) => {
  const c = spawn(path.join(ROOT, 'node_modules/.bin/tsx'), ['--conditions=react-server', path.join(ROOT, 'scripts/studio/import-to-group.ts'), `--from=${FROM}`, '--group=ep1', '--date=2026-12-06', `--report=${report}`, ...extra], { env });
  let stdout = '', stderr = '';
  c.stdout.on('data', (d) => (stdout += d)); c.stderr.on('data', (d) => (stderr += d));
  c.on('close', (status) => resolve({ status, stdout, stderr }));
});
const q = async <T>(s: string) => (await pg.query<T>(s)).rows;

// The dry run writes nothing.
const dry = await run([], path.join(STORE, 'dry.json'));
const plan = JSON.parse(readFileSync(path.join(STORE, 'dry.json'), 'utf8')) as { counts: Record<string, number>; left_out: { version: string; reasons: string[] }[]; boards: { title: string; items: string[] }[] };
check('D1 the dry run writes nothing', dry.status === 0 && (await q<{ n: number }>(`select count(*)::int as n from studio.group_boards`))[0].n === 0, dry.stderr.slice(-300));
check('D2 every left-out Version says why', plan.left_out.every((x) => x.reasons.length > 0));

// The import.
const first = await run(['--go'], path.join(STORE, 'go1.json'));
if (first.status !== 0) { console.log('IMPORT OUTPUT:\n' + (first.stdout + first.stderr).slice(-2500)); process.exit(1); }
const r1 = JSON.parse(readFileSync(path.join(STORE, 'go1.json'), 'utf8')) as { written: Record<string, number> };
check('I1 the import runs', first.status === 0, (first.stdout + first.stderr).slice(-600));
const counts = (await q<{ boards: number; items: number; versions: number; runs: number; calls: number; refs: number; parents: number }>(`select
  (select count(*)::int from studio.group_boards) as boards, (select count(*)::int from studio.group_items) as items, (select count(*)::int from studio.group_versions) as versions,
  (select count(*)::int from studio.group_runs) as runs, (select count(*)::int from studio.group_run_calls) as calls, (select count(*)::int from studio.group_version_refs) as refs,
  (select count(*)::int from studio.group_versions where parent_version_id is not null) as parents`))[0];
check('I2 the planned Scenes, Studies, Shots, Designs, Versions, references and parents went in', counts.boards === plan.counts.scenes + plan.counts.studies && counts.items === plan.counts.shots + plan.counts.designs
  && counts.versions === plan.counts.versions_in && counts.refs === plan.counts.references && counts.parents === plan.counts.with_parent, JSON.stringify(counts));
check('I3 every paid call is recorded against its Run (kept or left out): 358 calls', counts.calls === plan.counts.calls && counts.runs === plan.counts.runs, `${counts.calls} calls, ${counts.runs} runs`);
const runs = await q<{ cost: string; cap: string; words: string }>(`select cost_usd as cost, cap_usd as cap, approved_words as words from studio.group_runs order by id`);
const spent = runs.reduce((n, r) => n + Number(r.cost), 0);
check('I4 each Run\'s cost is its ledger\'s; together $22.481097', Math.abs(spent - plan.counts.spent_usd) < 0.0005 && runs.length === 4, `${spent}`);
check('I5 a Run says where its cap came from: Nate\'s words where the ledger has them, else that they weren\'t recorded', runs.some((r) => /I'm fine with going up to 20/.test(r.words)) && runs.filter((r) => /weren't recorded/.test(r.words)).length === 3);
const recipes = await q<{ r: Record<string, unknown> }>(`select recipe as r from studio.group_versions where source = 'model'`);
const coded = await q<{ r: Record<string, unknown>; run: string | null; parent: string | null; cost: string; title: string }>(`select gv.recipe as r, gv.run_id as run, gv.parent_version_id as parent, gv.cost_usd as cost, gb.title
  from studio.group_versions gv join studio.group_items gi on gi.id = gv.item_id join studio.group_boards gb on gb.id = gi.board_id where gv.source = 'code'`);
const drawings = existsSync(path.join(FROM, 'adaptations/episode-1/code-drawings.json')) ? (JSON.parse(readFileSync(path.join(FROM, 'adaptations/episode-1/code-drawings.json'), 'utf8')) as { drawings: { sha256: string; stored_as: string }[] }).drawings : [];
const fileSha = (f: string) => createHash('sha256').update(readFileSync(f)).digest('hex');
check('C1 each picture drawn in code with a recorded recipe comes in as a code-drawn Version, in "The arena: drawn in code": no Run, no parent, no cost',
  coded.length === drawings.length && coded.length === (plan.counts as Record<string, number>).code_drawings_in && coded.every((c) => c.run === null && c.parent === null && Number(c.cost) === 0 && c.title === 'The arena: drawn in code'), `${coded.length} of ${drawings.length}`);
check('C2 its recipe has the script, the commit (in full), the inputs and the reproduced line; its output is the recorded file, byte for byte',
  coded.every(({ r }) => typeof r.code === 'string' && /^[0-9a-f]{40}$/.test(String(r.commit)) && typeof r.inputs === 'object' && /byte for byte/.test(String(r.reproduced))
    && drawings.some((d) => d.sha256 === (r.output as { sha256: string }).sha256 && fileSha(path.join(FROM, d.stored_as)) === d.sha256)));
check('C3 a Version that used a drawing no recorded commit reproduces stays out, and says so', plan.left_out.some((x) => x.reasons.some((y) => /no recorded commit reproduces byte for byte/.test(y))));
check('I6 every Version\'s recipe has the model, its version filled from the ledger (and says so), endpoint, settings, prompt, the close-match line and where it came from',
  recipes.every(({ r }) => typeof r.model === 'string' && /, as sent on \d{4}-\d{2}-\d{2}$/.test(String(r.model_version)) && /filled from the ledger at import/.test(String(r.model_version_source))
    && /^ai-gateway /.test(String(r.endpoint)) && r.settings && String(r.prompt).length > 0 && r.rerun === 'a re-run gives a close match, not the same picture' && (r.imported as { id?: string })?.id));
check('I7 each reference in a recipe names the Version it is (and a crop, as recorded)', recipes.every(({ r }) => ((r.references as { id: number | null }[]) ?? []).every((x) => typeof x.id === 'number')));
check('I8 each Version is marked imported, with the date', recipes.every(({ r }) => (r.imported as { on?: string })?.on === '2026-12-06'));
check('I9 the pictures went to the test folder\'s private half (never a public or media bucket)', existsSync(path.join(STORE, 'private', 'groups', 'versions', 'ep1')) && readdirSync(path.join(STORE, 'private', 'groups', 'versions', 'ep1')).length === counts.versions && !existsSync(path.join(STORE, 'public')));
check('I10 no Picks without Nate\'s list', (await q<{ n: number }>(`select count(*)::int as n from studio.group_picks`))[0].n === 0);
check('I11 no Notes are made from old feedback', (await q<{ n: number }>(`select count(*)::int as n from studio.group_notes`))[0].n === 0);

// Twice: nothing new.
const second = await run(['--go'], path.join(STORE, 'go2.json'));
const r2 = JSON.parse(readFileSync(path.join(STORE, 'go2.json'), 'utf8')) as { written: Record<string, number> };
const again = (await q<{ n: number }>(`select (select count(*) from studio.group_versions) + (select count(*) from studio.group_boards) + (select count(*) from studio.group_items) + (select count(*) from studio.group_runs) + (select count(*) from studio.group_run_calls) as n`))[0].n;
check('T1 run again: nothing new (no duplicates)', second.status === 0 && r2.written.versions === 0 && r2.written.boards === 0 && r2.written.items === 0 && r2.written.runs === 0 && r2.written.calls === 0
  && Number(again) === counts.versions + counts.boards + counts.items + counts.runs + counts.calls, JSON.stringify(r2.written));
check('T2 the first run wrote exactly the plan', r1.written.versions === plan.counts.versions_in && r1.written.runs === 4);

const src = read('scripts/studio/import-to-group.ts');
check('S1 it writes only through the group\'s store functions (no raw insert or update), and calls no model', !/insert into|update studio|delete from/i.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')) && !/batch-model|closedImage|AI_GATEWAY/.test(src));
check('S2 it never touches the book\'s media bucket', !/snowmoon-media|media\.snowmoon\.party|putPublic/.test(src));

await server.stop();
await pg.close();
// The temporary folder this test made (its own copies of the pictures, about 0.4 GB): removed when it finishes.
if (STORE.startsWith(os.tmpdir()) && path.basename(STORE).startsWith('group-import-test-')) rmSync(STORE, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.log(`  - ${f}`); process.exit(1); }
process.exit(0);
