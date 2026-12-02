/**
 * scripts/add-ready-pictures.ts against PGlite (every migration, served on a local socket, written as studio_writer),
 * with a stand-in for R2 that writes to a temp folder, a temp ledger folder and small PNGs made here. No production, no
 * R2, no network, no model. A published Lord Ephelion sheet stands in for "Lord Ephelion, welcoming" under its real
 * version id (deb30fee), so the script runs on its default sheet with no test switch.
 *
 *   npm run test:add-ready-pictures
 *
 * Written by the coding agent (Claude, a closed model by Anthropic), 2026-11-30.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import postgres from 'postgres';
import sharp from 'sharp';
import { PROMPT_CHECK, WELCOMING_VERSION, modelFromLabel, type LedgerRow } from './add-ready-pictures';

const ROOT = path.resolve(import.meta.dirname, '..');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passed++;
  else failures.push(`${label}${detail ? `: ${String(detail).slice(0, 900)}` : ''}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
};
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
/** JSON with sorted keys (jsonb keeps its own key order). */
const canon = (v: unknown): string => Array.isArray(v) ? `[${v.map(canon).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon((v as Record<string, unknown>)[k])}`).join(',')}}` : JSON.stringify(v);
const LABEL = 'GPT Image 2.5 Sunburst, a closed model by OpenAI';
const FRONT = 'a'.repeat(64); // the stand-in sheet's front
const ZEI_FRONT = 'b'.repeat(64);
const ZEI_SHEET = '11111111-2222-4333-8444-555555555555';
const PAGE = (v: string) => `https://snowmoon.party/references/designs/${v}`;

// ---- The drafts' folder ----
const tmp = mkdtempSync(path.join(tmpdir(), 'add-ready-pictures-'));
const pic = (r: number, g: number, b: number) => sharp({ create: { width: 60, height: 40, channels: 4, background: { r, g, b, alpha: 1 } } }).png().toBuffer();
const studyOld = await pic(10, 20, 30);
const study = await pic(120, 90, 60);
const onair = await pic(200, 190, 170);
const poster = await pic(5, 80, 5);
const zeiPic = await pic(40, 40, 200);
const settings = { size: '1536x1024', quality: 'high', n: 1, output_format: 'png', gateway: { only: ['openai'], disallowPromptTraining: true },
  retention: { provider: 'openai', zero_data_retention: false, no_training: true, endpoint_list_read_at: '2026-11-29T20:00:00.000Z', kept: { source: 'https://developers.openai.com/api/docs/guides/your-data', read: '2026-11-03' } } };
const row = (id: string, file: string, bytes: Buffer, o: Partial<LedgerRow> = {}): LedgerRow => ({
  id, at: '2026-11-29T20:01:02.000Z', costUsd: 0.051262, requestId: `gen_${id}`, sha256: sha(bytes), file,
  ref: { from: PAGE(WELCOMING_VERSION), sha256: FRONT }, prompt: `Draw the same man as in the reference picture (${id}).`, model: LABEL, settings, ...o,
});
const folder = (name: string, rows: LedgerRow[], files: [string, Buffer][]) => {
  const d = path.join(tmp, name);
  mkdirSync(d, { recursive: true });
  writeFileSync(path.join(d, 'ledger.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  for (const [f, b] of files) writeFileSync(path.join(d, f), b);
  return d;
};
const goodRows = [
  row('w2-study-wide', 'w2-study-wide.png', studyOld, { at: '2026-11-29T19:00:00.000Z' }), // made twice: the later row wins
  row('s-onair-medium', 's-onair-medium.png', onair),
  row('w2-study-wide', 'w2-study-wide-2.png', study, { at: '2026-11-29T21:00:00.000Z' }),
  row('g-study-wide', 'g-study-wide.png', poster, { ref: { from: 'https://snowmoon.party/challenge/p/70762e34-5d10-4c73-96cd-dba19ef956c6', sha256: 'c'.repeat(64) } }),
  row('bad-model', 'bad-model.png', poster, { model: 'Pictomatic, a closed model by Nobody' }),
  row('no-gateway', 'no-gateway.png', poster, { settings: { size: '1536x1024' } }),
  row('wrong-front', 'wrong-front.png', poster, { ref: { from: PAGE(WELCOMING_VERSION), sha256: 'd'.repeat(64) } }),
];
const goodFiles: [string, Buffer][] = [['w2-study-wide.png', studyOld], ['w2-study-wide-2.png', study], ['s-onair-medium.png', onair], ['g-study-wide.png', poster], ['bad-model.png', poster], ['no-gateway.png', poster], ['wrong-front.png', poster]];
const good = folder('drafts', goodRows, goodFiles);
const tampered = path.join(tmp, 'tampered');
cpSync(good, tampered, { recursive: true });
{ const t = Buffer.from(onair); t[t.length - 20] ^= 1; writeFileSync(path.join(tampered, 's-onair-medium.png'), t); }
const zeiDir = folder('zei', [row('z-close', 'z-close.png', zeiPic, { ref: { from: PAGE(ZEI_SHEET), sha256: ZEI_FRONT } })], [['z-close.png', zeiPic]]);
const IDS = '--ids=w2-study-wide,s-onair-medium';

// ---- The pure part ----
{
  const m = modelFromLabel(LABEL, ROOT);
  check('the ledger\'s label names gpt-image-2.5-sunburst, on config/models.json as a closed model by OpenAI', m?.id === 'gpt-image-2.5-sunburst' && m.slug === 'openai/gpt-image-2.5-sunburst' && m.maker === 'OpenAI', JSON.stringify(m));
  check('planted: a label with another maker is not a model', modelFromLabel('GPT Image 2.5 Sunburst, a closed model by Google', ROOT) === null && modelFromLabel('Pictomatic, a closed model by Nobody', ROOT) === null);
}

// ---- The database ----
const db = new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) await db.exec(readFileSync(path.join(ROOT, 'supabase/migrations', f), 'utf8'));
await db.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
// The owner's sheet under its real id, and a Zei sheet (as postgres, the way published sheets exist in production).
for (const [name, vid, title, front] of [['Lord Ephelion', WELCOMING_VERSION, 'Lord Ephelion, welcoming', FRONT], ['Zei Leimin', ZEI_SHEET, 'Zei, base', ZEI_FRONT]] as const) {
  const body = JSON.stringify({ title, text: `${name}'s sheet text`, samples: [], views: { front: { url: `https://pictures.example.test/images/readers/${front.slice(0, 32)}.jpg`, sha256: front, recipe: {} } }, by_name: 'naaate', by_name_source: null, role: 'maintainer', assist: null, style: null });
  await db.query(`with en as (insert into studio.entities (work_id, kind, name) values ('snowmoon','character',$1) on conflict (work_id, kind, name) do update set name = excluded.name returning id),
    el as (insert into studio.elements (work_id, element_type, entity_id, created_by_fid) select 'snowmoon','design', id, 6786 from en returning id)
    insert into studio.element_versions (id, element_id, version_no, body) select $2::uuid, id, 1, $3::jsonb from el`, [name, vid, body]);
}
const PORT = 54397;
const server = new PGLiteSocketServer({ db, port: PORT, host: '127.0.0.1' });
await server.start();
const URL_ = `postgres://studio_writer@127.0.0.1:${PORT}/postgres`;
const storage = path.join(tmp, 'r2');
const run = (args: string[]) => new Promise<{ status: number | null; out: string }>((resolve) => {
  const p = spawn(path.join(ROOT, 'node_modules/.bin/tsx'), ['--conditions=react-server', 'scripts/add-ready-pictures.ts', ...args], { cwd: ROOT, env: { ...process.env, STUDIO_DATABASE_URL: '', R2_IMAGES_PUBLIC_URL: 'https://pictures.example.test' } });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  p.on('close', (status) => resolve({ status, out }));
});
const add = (dir: string, more: string[] = []) => run([`--dir=${dir}`, `--db=${URL_}`, '--set-role=studio_writer', ...more]);
const APPLY = ['--apply', '--confirm-owner-go', `--storage-dir=${storage}`];
const q = async <T>(f: (s: postgres.Sql) => Promise<T>) => { const s = postgres(URL_, { prepare: false, max: 1, onnotice: () => {} }); try { return await f(s); } finally { await s.end(); } };
const counts = () => q(async (s) => JSON.stringify((await s`select (select count(*)::int from studio.elements) as elements, (select count(*)::int from studio.element_versions) as versions,
  (select count(*)::int from studio.recipes) as recipes, (select count(*)::int from studio.links) as links, (select count(*)::int from studio.anchors) as anchors`)[0]));
const stored = () => { try { return readdirSync(path.join(storage, 'images/readers')).sort(); } catch { return []; } };
const untouched = async (before: string) => (await counts()) === before && stored().length === 0;

const zero = await counts();
const dry = await add(good, [IDS]);
check('dry run: exits 0, plans both pictures with their file, both sha256s and recipe, says nothing was written', dry.status === 0 && /Would publish 2; 0 already published\./.test(dry.out) && /Dry run: nothing written, nothing uploaded\./.test(dry.out)
  && dry.out.includes('file w2-study-wide-2.png') && dry.out.includes(`png sha256 ${sha(study)}`) && /jpeg sha256 [0-9a-f]{64}/.test(dry.out) && /recipe: \{"source":"in_app"/.test(dry.out), dry.out.slice(-1500));
check('dry run: writes nothing to the database or storage', await untouched(zero));
const dryStore = await add(good, [IDS, `--storage-dir=${storage}`]);
check('dry run with --storage-dir (no --apply): still writes nothing', dryStore.status === 0 && await untouched(zero));
const noGo = await add(good, [IDS, '--apply', `--storage-dir=${storage}`]);
check('--apply without --confirm-owner-go is refused, nothing written', noGo.status === 3 && /confirm-owner-go/.test(noGo.out) && await untouched(zero), noGo.out.slice(-400));
const remote = await run([`--dir=${good}`, IDS, '--db=postgres://x@db.example.test/postgres', `--storage-dir=${storage}`, '--apply', '--confirm-owner-go']);
check('--storage-dir with a database that isn\'t local is refused before connecting', remote.status === 2 && /local test database only/.test(remote.out));
const noIds = await run([`--dir=${good}`, `--db=${URL_}`]);
check('without --ids it does nothing', noIds.status === 2 && /Usage: --ids=/.test(noIds.out));
const noStorage = await add(good, [IDS, '--apply', '--confirm-owner-go']);
check('--apply without the storage settings (and no --storage-dir) is refused, nothing written', noStorage.status === 4 && /storage settings are needed/.test(noStorage.out) && await untouched(zero), noStorage.out.slice(-400));

const refused = async (label: string, dir: string, ids: string, re: RegExp, more: string[] = []) => {
  const r = await add(dir, [`--ids=${ids}`, ...APPLY, ...more]);
  check(label, r.status === 3 && re.test(r.out) && await untouched(zero), r.out.slice(-500));
};
await refused('planted: an unknown id refuses the whole run (the good one included), nothing written', good, 'w2-study-wide,no-such-picture', /no-such-picture: not in the ledger/);
await refused('planted: a tampered file (sha256 not its ledger row\'s) refuses the whole run, nothing written', tampered, 'w2-study-wide,s-onair-medium', /sha256: the file's is [0-9a-f]{64}, not its ledger row's/);
await refused('planted: a sheet that isn\'t Lord Ephelion\'s (Zei\'s, with --design) is refused, nothing written', zeiDir, 'z-close', /it is Zei Leimin's, not Lord Ephelion's/, [`--design=${ZEI_SHEET}`]);
await refused('planted: a sheet that isn\'t in the database is refused, nothing written', good, 'w2-study-wide', /not in this database/, ['--design=00000000-0000-4000-8000-000000000000']);
await refused('planted: a picture made from another reference (the poster) is refused, nothing written', good, 'g-study-wide', /reference: made from https:\/\/snowmoon\.party\/challenge\/p\//);
await refused('planted: a reference whose sha256 isn\'t the sheet\'s front is refused, nothing written', good, 'wrong-front', /is not the sheet's front/);
await refused('planted: a model that isn\'t a closed model on config/models.json is refused, nothing written', good, 'bad-model', /model "Pictomatic, a closed model by Nobody": not a closed model on config\/models\.json/);
await refused('planted: settings without the gateway options and retention are refused, nothing written', good, 'no-gateway', /gateway options .* are missing[\s\S]*retention that applied is missing/);

const outFile = path.join(tmp, 'ready.json');
const go = await add(good, [IDS, ...APPLY, `--out=${outFile}`]);
check('--apply --confirm-owner-go publishes both', go.status === 0 && (go.out.match(/: published, version /g) ?? []).length === 2 && /done\./.test(go.out), go.out.slice(-1500));
const after = JSON.parse(await counts());
const z = JSON.parse(zero);
check('exactly two elements, two versions, two recipes and two links more; no anchor', after.elements === z.elements + 2 && after.versions === z.versions + 2 && after.recipes === z.recipes + 2 && after.links === z.links + 2 && after.anchors === z.anchors, `${zero} -> ${JSON.stringify(after)}`);
const pics = await q((s) => s`select v.id::text as id, v.version_no, v.body, v.asset_url, v.asset_sha256, e.element_type, e.status, e.created_by_fid, e.entity_id, e.work_id,
    r.source, r.provider, r.model, r.model_version, r.prompt, r.params, r.seed, r.assist, r.cost_usd::float8 as cost_usd, r.created_by_fid as recipe_fid,
    (select count(*)::int from studio.anchors a where a.version_id = v.id) as anchors,
    coalesce((select json_agg(json_build_object('to', l.to_version_id::text, 'kind', l.kind)) from studio.links l where l.from_version_id = v.id), '[]'::json) as links
  from studio.element_versions v join studio.elements e on e.id = v.element_id join studio.recipes r on r.id = v.recipe_id where e.element_type = 'image'`);
type Pic = (typeof pics)[number];
const goodPic = (p: Pic, r: LedgerRow, png: Buffer) => {
  const pa = p.params ?? {};
  const file = path.join(storage, 'images/readers', `${String(p.asset_sha256).slice(0, 32)}.jpg`);
  return p.element_type === 'image' && p.status === 'published' && Number(p.created_by_fid) === 6786 && p.entity_id === null && p.work_id === 'snowmoon' && p.version_no === 1
    && JSON.stringify(p.body) === JSON.stringify({ lettering: [] })
    && p.source === 'in_app' && p.provider === 'Vercel AI Gateway' && p.model === 'gpt-image-2.5-sunburst' && p.model_version === 'openai/gpt-image-2.5-sunburst' && p.prompt === r.prompt
    && p.seed === null && p.cost_usd === 0.0513 && Number(p.recipe_fid) === 6786
    && p.assist?.model === 'claude-coding-agent' && p.assist?.drafted?.[0] === 'prompt' && /Claude, a closed model by Anthropic/.test(p.assist?.source)
    && canon(pa.settings) === canon(r.settings) && pa.request_id === r.requestId && pa.made_at === r.at
    && pa.output_sha256 === p.asset_sha256 && pa.size?.width === 60 && pa.size?.height === 40
    && pa.checks?.prompt === PROMPT_CHECK && pa.checks?.host_safety_checker === null && pa.by_name === 'naaate' && pa.by_name_source === null
    && pa.references?.length === 1 && pa.references[0].sha256 === FRONT && pa.references[0].what === '@naaate\'s sheet \'Lord Ephelion, welcoming\', its front'
    && /batch script \(scripts\/ephelion-profile\.ts\) through the Vercel AI Gateway, at the owner's request/.test(pa.made_with?.line) && /published by the owner/.test(pa.made_with?.line) && pa.made_with?.ledger?.id === r.id
    && pa.original?.sha256 === sha(png) && pa.original?.file === r.file && pa.converted?.quality === 92 && pa.converted?.jpeg_sha256 === p.asset_sha256 && p.asset_sha256 !== sha(png)
    && !('challenge' in pa) && !('anchor' in pa) && p.anchors === 0
    && p.links.length === 1 && p.links[0].kind === 'uses' && p.links[0].to === WELCOMING_VERSION
    && existsSync(file) && sha(readFileSync(file)) === p.asset_sha256 && /^https:\/\/pictures\.example\.test\/images\/readers\/[0-9a-f]{32}\.jpg$/.test(p.asset_url);
};
const studyP = pics.find((p) => p.params?.made_with?.ledger?.id === 'w2-study-wide');
const onairP = pics.find((p) => p.params?.made_with?.ledger?.id === 's-onair-medium');
check('w2-study-wide: an image by 6786, its recipe from the LATEST ledger row, JPEG stored under its sha256, one uses link to deb30fee, no anchor, no challenge', !!studyP && goodPic(studyP, goodRows[2], study), JSON.stringify(studyP).slice(0, 1500));
check('s-onair-medium: the same', !!onairP && goodPic(onairP, goodRows[1], onair), JSON.stringify(onairP).slice(0, 1500));
// The checker's own planted failures: each must fail it.
if (studyP) {
  const p = studyP;
  check('planted: the check fails a picture with params.challenge', !goodPic({ ...p, params: { ...p.params, challenge: { character: 'ephelion' } } } as Pic, goodRows[2], study));
  check('planted: the check fails a picture with an anchor', !goodPic({ ...p, anchors: 1 } as Pic, goodRows[2], study));
  check('planted: the check fails a picture with a second link, or a remixed_from link', !goodPic({ ...p, links: [...p.links, { to: ZEI_SHEET, kind: 'uses' }] } as Pic, goodRows[2], study) && !goodPic({ ...p, links: [{ to: WELCOMING_VERSION, kind: 'remixed_from' }] } as Pic, goodRows[2], study));
  check('planted: the check fails a picture made from the older ledger row', !goodPic(p, goodRows[0], studyOld));
  check('planted: the check fails a recipe without the gateway options, or with a prompt check that claims to have run', !goodPic({ ...p, params: { ...p.params, settings: { ...p.params.settings, gateway: undefined } } } as Pic, goodRows[2], study) && !goodPic({ ...p, params: { ...p.params, checks: { prompt: { model: 'x', verdict: 'ok' }, host_safety_checker: null } } } as Pic, goodRows[2], study));
  check('planted: the check fails a picture by another FID, or a sheet instead of an image', !goodPic({ ...p, created_by_fid: 1 } as Pic, goodRows[2], study) && !goodPic({ ...p, element_type: 'design' } as Pic, goodRows[2], study));
  check('planted: the check fails a recipe whose source isn\'t in_app, or whose model isn\'t the closed id', !goodPic({ ...p, source: 'human_authored' } as Pic, goodRows[2], study) && !goodPic({ ...p, model: 'GPT Image 2.5 Sunburst, a closed model by OpenAI' } as Pic, goodRows[2], study));
}
// picture_is_of: true for the new pictures, false for an image without the link (planted, as postgres).
const of = (v: string, c = 'Lord Ephelion') => q(async (s) => (await s`select studio.picture_is_of(${v}::uuid, ${c}) as of`)[0].of as boolean);
const BARE = '99999999-8888-4777-8666-555555555555';
await db.query(`with el as (insert into studio.elements (work_id, element_type, created_by_fid) values ('snowmoon','image',6786) returning id)
  insert into studio.element_versions (id, element_id, version_no, body, asset_sha256) select $1::uuid, id, 1, '{"lettering":[]}'::jsonb, $2 from el`, [BARE, 'e'.repeat(64)]);
check('picture_is_of(v, \'Lord Ephelion\') is true for both new pictures', !!studyP && !!onairP && (await of(studyP.id)) === true && (await of(onairP.id)) === true);
check('planted: picture_is_of is false for a published image without the uses link', (await of(BARE)) === false);
check('planted: picture_is_of is false for the new picture and another character', !!studyP && (await of(studyP.id, 'Zei Leimin')) === false);
check('apply printed the read-only picture_is_of check true for each new version', !!studyP && !!onairP && go.out.includes(`${studyP.id}  w2-study-wide  picture_is_of: true`) && go.out.includes(`${onairP.id}  s-onair-medium  picture_is_of: true`) && !/picture_is_of: false/.test(go.out), go.out.slice(-800));
const out = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : null;
check('it prints each new version id with its ledger id, and --out writes them', !!studyP && !!onairP && go.out.includes(`    w2-study-wide: '${studyP.id}',`) && go.out.includes(`    s-onair-medium: '${onairP.id}',`)
  && out?.published?.some((x: { id: string; versionId: string }) => x.id === 'w2-study-wide' && x.versionId === studyP.id) && out?.published?.length === 2, go.out.slice(-600));

const before = await counts();
const files2 = stored().length;
const again = await add(good, [IDS, ...APPLY]);
check('a second --apply skips both by their original PNG sha256 and writes nothing', again.status === 0 && (again.out.match(/SKIP: already published by 6786/g) ?? []).length === 2 && /\(none new\)/.test(again.out) && (await counts()) === before && stored().length === files2, again.out.slice(-600));
const dryAgain = await add(good, [IDS]);
check('a dry run after publishing says both are already published', dryAgain.status === 0 && /Would publish 0; 2 already published\./.test(dryAgain.out));

// Two references (owner, 2026-11-30): @garance's picture for the composition, the sheet's front for the face. Only the
// sheet gets a 'uses' link; Garance is credited by name and sha256, never linked.
{
  const gd = await pic(90, 110, 130);
  const gdNone = await pic(91, 111, 131);
  const GARANCE = { from: '@garance\'s picture of Lord Ephelion speaking at the podium, closer (ephelion_2.jpeg), used with his agreement', sha256: 'f'.repeat(64), used_for: 'the composition: setting, framing, pose, gesture and crowd, and the illustrated style' };
  const FACE = { from: PAGE(WELCOMING_VERSION), sha256: FRONT, used_for: 'the face only: its shape, eyes and glasses' };
  const two = { ...settings, images_in: 2 };
  const gdRow = row('gd-podium-close', 'gd-podium-close.png', gd, { ref: { from: GARANCE.from, sha256: GARANCE.sha256 }, refs: [GARANCE, FACE], settings: two });
  const noneRow = row('gd-neither', 'gd-neither.png', gdNone, { ref: { from: GARANCE.from, sha256: GARANCE.sha256 }, refs: [GARANCE, { from: 'https://snowmoon.party/challenge/p/70762e34-5d10-4c73-96cd-dba19ef956c6', sha256: 'c'.repeat(64), used_for: 'the face' }], settings: two });
  const gdDir = folder('two-refs', [gdRow, noneRow], [['gd-podium-close.png', gd], ['gd-neither.png', gdNone]]);
  const b0 = await counts();
  const nr = await add(gdDir, ['--ids=gd-neither', ...APPLY]);
  check('planted: a two-reference row where neither reference is the sheet is refused, nothing written', nr.status === 3 && /reference: made from @garance's picture .* and https:\/\/snowmoon\.party\/challenge\/p\/.*, not the sheet/.test(nr.out) && (await counts()) === b0, nr.out.slice(-600));
  const files0 = stored().length;
  const ga = await add(gdDir, ['--ids=gd-podium-close', ...APPLY]);
  const a0 = JSON.parse(b0), a1 = JSON.parse(await counts());
  check('a two-reference row publishes one picture: one element, version, recipe and exactly one link more; no anchor', ga.status === 0 && /gd-podium-close: published/.test(ga.out) && a1.elements === a0.elements + 1 && a1.versions === a0.versions + 1 && a1.recipes === a0.recipes + 1 && a1.links === a0.links + 1 && a1.anchors === a0.anchors && stored().length === files0 + 1, `${ga.out.slice(-800)} ${JSON.stringify(a1)}`);
  const [p] = await q((s) => s`select v.id::text as id, r.params, coalesce((select json_agg(json_build_object('to', l.to_version_id::text, 'kind', l.kind)) from studio.links l where l.from_version_id = v.id), '[]'::json) as links
    from studio.element_versions v join studio.recipes r on r.id = v.recipe_id where r.params->'original'->>'sha256' = ${sha(gd)}`);
  const goodTwo = (x: typeof p) => {
    const refs = x?.params?.references ?? [];
    return !!x && x.links.length === 1 && x.links[0].kind === 'uses' && x.links[0].to === WELCOMING_VERSION
      && refs.length === 2 && refs[0].sha256 === GARANCE.sha256 && refs[0].what === GARANCE.from && refs[0].used_for === GARANCE.used_for && !('version_id' in refs[0])
      && refs[1].sha256 === FRONT && refs[1].used_for === FACE.used_for && refs[1].version_id === WELCOMING_VERSION && /sheet 'Lord Ephelion, welcoming', its front/.test(refs[1].what)
      && x.params.credits?.length === 1 && x.params.credits[0].who === '@garance' && x.params.credits[0].for === GARANCE.used_for && /used with his agreement; not published on the site, credited by its sha256/.test(x.params.credits[0].note)
      && /from 2 references: @garance's picture .*\(for the composition.*; and @naaate's sheet 'Lord Ephelion, welcoming', its front \(for the face only/.test(x.params.made_with?.line)
      && !('challenge' in x.params) && !('anchor' in x.params);
  };
  check('the two-reference picture: one uses link (to the sheet), both references in order (Garance\'s by his words and sha256, no version id), Garance credited, made_with names both', goodTwo(p), JSON.stringify(p).slice(0, 1500));
  check('planted: the check fails a copy that links the second reference too', !!p && !goodTwo({ ...p, links: [...p.links, { to: '00000000-0000-4000-8000-00000000000f', kind: 'uses' }] }));
  check('planted: the check fails a copy without Garance\'s credit, or with his reference given a version id', !!p && !goodTwo({ ...p, params: { ...p.params, credits: [] } }) && !goodTwo({ ...p, params: { ...p.params, references: [{ ...p.params.references[0], version_id: WELCOMING_VERSION }, p.params.references[1]] } }));
  check('picture_is_of(v, \'Lord Ephelion\') is true for the two-reference picture, and apply printed it', !!p && (await of(p.id)) === true && ga.out.includes(`${p.id}  gd-podium-close  picture_is_of: true`));
  const fresh = await pic(92, 112, 132);
  const noImages = folder('two-refs-images-in', [row('gd-images-in', 'gd-images-in.png', fresh, { ref: gdRow.ref, refs: [GARANCE, FACE], settings })], [['gd-images-in.png', fresh]]);
  const b1 = await counts();
  const ni = await add(noImages, ['--ids=gd-images-in', ...APPLY]);
  check('planted: a two-reference row whose settings don\'t say images_in: 2 is refused, nothing written', ni.status === 3 && /images_in is not 2/.test(ni.out) && !/sha256: the file's/.test(ni.out) && (await counts()) === b1, ni.out.slice(-500));
}

// Sheet mode (owner, 2026-12-02): t-close-none published as an image AND as a new sheet of Lord Ephelion, a fork of deb30fee.
{
  const tc = await pic(150, 140, 120);
  const tp = await pic(151, 141, 121);
  const tcRow = row('t-close-none', 't-close-none.png', tc);
  const tpRow = row('t-poster', 't-poster.png', tp, { ref: { from: 'https://snowmoon.party/challenge/p/70762e34-5d10-4c73-96cd-dba19ef956c6', sha256: 'c'.repeat(64) } });
  const sDir = folder('sheet', [tcRow, tpRow], [['t-close-none.png', tc], ['t-poster.png', tp]]);
  const textFile = path.join(tmp, 'sheet-text.txt');
  const TEXT = 'Lord Ephelion on camera: a distinguished man in his late forties, clean-shaven, round gold-rimmed glasses.';
  writeFileSync(textFile, `${TEXT}\n`);
  const TITLE = 'Lord Ephelion, on camera';
  const sheetFlags = (id = 't-close-none') => [`--sheet=${id}`, `--sheet-title=${TITLE}`, `--sheet-text=${textFile}`];
  const b0 = await counts();
  const files0 = stored().length;
  const same = async () => (await counts()) === b0 && stored().length === files0;
  const noTitle = await add(sDir, ['--sheet=t-close-none', `--sheet-text=${textFile}`, ...APPLY]);
  check('sheet: a missing --sheet-title is refused, nothing written', noTitle.status === 3 && /--sheet needs --sheet-title/.test(noTitle.out) && await same(), noTitle.out.slice(-500));
  const noText = await add(sDir, ['--sheet=t-close-none', `--sheet-title=${TITLE}`, ...APPLY]);
  check('sheet: a missing --sheet-text is refused, nothing written', noText.status === 3 && /--sheet needs --sheet-text/.test(noText.out) && await same(), noText.out.slice(-500));
  const emptyText = path.join(tmp, 'empty.txt'); writeFileSync(emptyText, '  \n');
  const eT = await add(sDir, ['--sheet=t-close-none', `--sheet-title=${TITLE}`, `--sheet-text=${emptyText}`, ...APPLY]);
  check('sheet: an empty text file is refused, nothing written', eT.status === 3 && /the text must be 1 to 600 characters/.test(eT.out) && await same(), eT.out.slice(-500));
  const poster = await add(sDir, [...sheetFlags('t-poster'), ...APPLY]);
  check('sheet: a ledger row whose reference isn\'t deb30fee\'s front is refused, nothing written', poster.status === 3 && /t-poster \(new sheet\): reference: made from https:\/\/snowmoon\.party\/challenge\/p\//.test(poster.out) && await same(), poster.out.slice(-500));
  const mixed = await add(sDir, ['--ids=t-close-none', ...sheetFlags('t-poster'), ...APPLY]);
  check('sheet: a refused sheet refuses the whole run, the good image included', mixed.status === 3 && await same(), mixed.out.slice(-500));
  const sDry = await add(sDir, ['--ids=t-close-none', ...sheetFlags()]);
  check('sheet: the dry run (with --ids) plans the image and the sheet, prints the front recipe, writes nothing', sDry.status === 0 && /Would publish 1; 0 already published\./.test(sDry.out) && /New sheet: would publish 1\./.test(sDry.out) && /front recipe: \{"prompt"/.test(sDry.out) && sDry.out.includes(`title: "${TITLE}"`) && await same(), sDry.out.slice(-1200));
  const sGo = await add(sDir, ['--ids=t-close-none', ...sheetFlags(), ...APPLY]);
  const c1 = JSON.parse(await counts()), c0 = JSON.parse(b0);
  check('sheet: apply (with --ids) makes one image and one sheet: elements +2, versions +2, recipes +1 (the image\'s), links +2 (its uses, the sheet\'s remixed_from), no anchor', sGo.status === 0 && c1.elements === c0.elements + 2 && c1.versions === c0.versions + 2 && c1.recipes === c0.recipes + 1 && c1.links === c0.links + 2 && c1.anchors === c0.anchors && stored().length === files0 + 1, `${sGo.out.slice(-1500)} ${JSON.stringify(c1)}`);
  const [d] = await q((s) => s`select v.id::text as id, e.id::text as element_id, v.version_no, v.body, v.asset_sha256, v.recipe_id, e.element_type, e.status, e.created_by_fid, en.kind, en.name,
      coalesce((select json_agg(json_build_object('to', l.to_version_id::text, 'kind', l.kind)) from studio.links l where l.from_version_id = v.id), '[]'::json) as links
    from studio.element_versions v join studio.elements e on e.id = v.element_id join studio.entities en on en.id = e.entity_id
    where e.element_type = 'design' and v.body->'views'->'front'->'recipe'->'settings'->'original'->>'sha256' = ${sha(tc)}`);
  type D = typeof d;
  const goodSheet = (x: D) => {
    const b = x?.body; const f = b?.views?.front; const r = f?.recipe; const st = r?.settings;
    const file = f ? path.join(storage, 'images/readers', `${String(f.sha256).slice(0, 32)}.jpg`) : '';
    return !!x && x.element_type === 'design' && x.status === 'published' && Number(x.created_by_fid) === 6786 && x.kind === 'character' && x.name === 'Lord Ephelion' && x.version_no === 1
      && x.asset_sha256 === null && x.recipe_id === null
      && x.links.length === 1 && x.links[0].kind === 'remixed_from' && x.links[0].to === WELCOMING_VERSION
      && b.title === TITLE && b.text === TEXT && Array.isArray(b.samples) && b.samples.length === 0 && Object.keys(b.views).join() === 'front'
      && b.by_name === 'naaate' && b.by_name_source === null && b.role === 'maintainer' && b.style === null
      && b.assist?.model === 'claude-coding-agent' && b.assist.drafted.join('|') === 'the front\'s prompt|the sheet\'s text'
      && /^https:\/\/pictures\.example\.test\/images\/readers\/[0-9a-f]{32}\.jpg$/.test(f.url) && existsSync(file) && sha(readFileSync(file)) === f.sha256 && f.sha256 !== sha(tc)
      && r.prompt === tcRow.prompt && r.model === 'gpt-image-2.5-sunburst' && r.endpoint === 'openai/gpt-image-2.5-sunburst' && r.host === 'Vercel AI Gateway'
      && r.seed === null && r.request_id === tcRow.requestId && r.cost_usd === 0.0513 && r.made_at === tcRow.at && r.width === 60 && r.height === 40
      && r.references?.length === 1 && r.references[0].sha256 === FRONT && /sheet 'Lord Ephelion, welcoming', its front/.test(r.references[0].what)
      && r.checks?.prompt?.verdict === 'not run' && r.checks?.prompt?.model === 'none' && r.checks?.host_safety_checker === 'not run'
      && r.assist?.model === 'claude-coding-agent' && r.assist?.drafted?.[0] === 'prompt'
      && canon(st?.gateway) === canon(settings.gateway) && canon(st?.retention) === canon(settings.retention) && st?.size === '1536x1024'
      && /batch script \(scripts\/ephelion-profile\.ts\) through the Vercel AI Gateway/.test(st?.made_with?.line) && st?.made_with?.ledger?.id === 't-close-none'
      && st?.original?.sha256 === sha(tc) && st?.converted?.sha256 === sha(tc) && st?.converted?.jpeg_sha256 === f.sha256;
  };
  check('sheet: a published design of Lord Ephelion by 6786, one remixed_from link to deb30fee and no other link, its title, text, assist, only a front, with the front recipe\'s fields', goodSheet(d), JSON.stringify(d).slice(0, 2000));
  if (d) {
    check('planted: the sheet check fails a copy with a uses link instead of remixed_from, or a second link', !goodSheet({ ...d, links: [{ to: WELCOMING_VERSION, kind: 'uses' }] }) && !goodSheet({ ...d, links: [...d.links, { to: ZEI_SHEET, kind: 'remixed_from' }] }));
    check('planted: the sheet check fails a copy forked from another sheet, or of another character', !goodSheet({ ...d, links: [{ to: ZEI_SHEET, kind: 'remixed_from' }] }) && !goodSheet({ ...d, name: 'Zei Leimin' }));
    const fr = d.body.views.front;
    check('planted: the sheet check fails a front whose recipe lacks the original sha256, or claims a check ran', !goodSheet({ ...d, body: { ...d.body, views: { front: { ...fr, recipe: { ...fr.recipe, settings: { ...fr.recipe.settings, original: undefined } } } } } }) && !goodSheet({ ...d, body: { ...d.body, views: { front: { ...fr, recipe: { ...fr.recipe, checks: { prompt: { model: 'x', verdict: 'ok' }, host_safety_checker: 'passed' } } } } } }));
    check('planted: the sheet check fails a copy with a side view or samples', !goodSheet({ ...d, body: { ...d.body, views: { ...d.body.views, side: fr } } }) && !goodSheet({ ...d, body: { ...d.body, samples: [fr] } }));
    check('sheet: apply prints its version and element id, and the read-only check says OK', sGo.out.includes(`New sheet: t-close-none: version '${d.id}', element '${d.element_id}'`) && new RegExp(`version ${d.id}  element ${d.element_id}  design, published, Lord Ephelion; remixed_from ${WELCOMING_VERSION}: true  OK`).test(sGo.out), sGo.out.slice(-900));
  }
  const tImg = await q((s) => s`select v.id::text as id from studio.element_versions v join studio.recipes r on r.id = v.recipe_id where r.params->'original'->>'sha256' = ${sha(tc)}`);
  check('sheet: the same run also published t-close-none as an image, and picture_is_of is true for it', tImg.length === 1 && (await of(tImg[0].id)) === true && sGo.out.includes(`${tImg[0].id}  t-close-none  picture_is_of: true`));
  const b2 = await counts(); const f2 = stored().length;
  const sAgain = await add(sDir, ['--ids=t-close-none', ...sheetFlags(), ...APPLY]);
  check('sheet: a second apply skips the image and the sheet, writes nothing', sAgain.status === 0 && /SKIP: already published by 6786, version/.test(sAgain.out) && /SKIP: already published by 6786 as a sheet, version/.test(sAgain.out) && (await counts()) === b2 && stored().length === f2, sAgain.out.slice(-800));
  const sAlone = await add(sDir, sheetFlags());
  check('sheet: --sheet alone (dry run) says it is already published', sAlone.status === 0 && !!d && sAlone.out.includes(`New sheet: already published (${d.id})`), sAlone.out.slice(-500));
}

await server.stop();
await db.close();
rmSync(tmp, { recursive: true, force: true });
console.log(`\ntest:add-ready-pictures: ${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.log(`  FAIL ${f}`); process.exit(1); }
process.exit(0);
