/**
 * Styles, character sheets, forks and picks (step 4, docs/proposals/style-guides-and-sheets.md).
 * Fails (exit 1) on any problem. No paid call is made: nothing here reaches fal.ai or Groq.
 *
 *   npm run test:designs        (also run by npm run test:images)
 *
 * Runs every migration in an in-memory Postgres (PGlite), as studio_writer. Checks:
 * - making a style, a sheet for a book character, a fork ("remixed from", for good) and a new
 *   version; only the maker adds versions; style names can't collide (any case);
 * - "built on" counts published images with a 'uses' link to any version, never hidden ones;
 *   the two orders (newest, most built on) and their labels;
 * - picks: only ever the signed-in person's own; one per style or character; never readable by the
 *   public roles; no code outside the picks route, the composer's status and Generate reads them,
 *   and nothing counts them;
 * - the caps: a reference-picture (edit) call is counted and reserved like any Generate, with its
 *   own worst case, and refused past the day's limit or the spend caps;
 * - a sample's signed record is not an image's, and the reverse;
 * - report and hide: a design's files are all moved; reported designs reach the moderator queue;
 *   Dismiss never makes anything public; a hidden design leaves every public read and the composer.
 */
import path from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import postgres from 'postgres';
import { expectRefusal } from './lib/pglite-refusal';
import { IMAGES, imagesDailySpendCapUsd } from '../src/lib/config';

const ROOT = path.resolve(import.meta.dirname, '..');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => (ok ? passed++ : failures.push(`${label}${detail ? `: ${detail}` : ''}`));
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
function walk(dir: string): string[] {
  return readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(`${dir}/${d.name}`) : /\.tsx?$/.test(d.name) ? [`${dir}/${d.name}`] : []));
}

// --- Pure rules ------------------------------------------------------------------
const { wordDiff, mentions, samplePrompt, viewPrompt, viewLinesFor, SAMPLE_SUBJECTS, VIEW_LINES } = await import('../src/lib/images/design-rules');
const diff = wordDiff('Flat paper-cut layers, muted greens, no outlines', 'Flat paper-cut layers, deep blue and silver, no outlines');
check('a fork shades only its own words', diff.filter((d) => d.changed).map((d) => d.text).join('|') === 'deep blue and silver,', JSON.stringify(diff));
check('unchanged text has nothing shaded', wordDiff('a b c', 'a b c').every((d) => !d.changed));
check('a passage names a character by a word of their name', mentions('Zei looked up.', 'Zei Leimin') && mentions('said General Lektor', 'General Lektor'));
check('only whole words, case kept', !mentions('the minute', 'Min') && !mentions('Zeitgeist', 'Zei Leimin'));
check('a sample prompt is subject, text, no-words line', samplePrompt(SAMPLE_SUBJECTS[0], 'Thin washes.') === `${SAMPLE_SUBJECTS[0]}\n\nThin washes.\n\n${IMAGES.suffix}`);
check("a view's prompt is the view line, the style's text, the sheet's text, no-words line (a sheet is always made in a style)", viewPrompt(VIEW_LINES.front, 'Ink lines, flat colour.', 'Eighteen, slight.') === `${VIEW_LINES.front}\n\nInk lines, flat colour.\n\nEighteen, slight.\n\n${IMAGES.suffix}`);
const { finalPrompt } = await import('../src/lib/images/rules');
check('sheets come after the style, before the no-words line', finalPrompt('A path', 'STYLE', ['SHEET']) === `A path\n\nSTYLE\n\nSHEET\n\n${IMAGES.suffix}`);
check('an image with no picks keeps the same prompt as before', finalPrompt('A path', null) === `A path\n\n${IMAGES.suffix}`);

// --- The prompt check's budget for a sheet's views (owner, 2026-11-03) ------------------------------------------
{
  const { guardWorstUsd } = await import('../src/lib/images/guard');
  const { REMIX } = await import('../src/lib/config');
  const sampleRoute = read('src/app/api/designs/sample/route.ts');
  const budgetPassed = (src: string) => /guardMaxTokens: slot === 'sample' \? undefined : IMAGES\.designs\.guardMaxTokens,/.test(src);
  const { PROMPT_CHECK_MAX_TOKENS } = await import('../src/lib/config');
  check('a sheet view\'s prompt check and a style sample\'s both get 2,000 tokens (every check\'s budget, owner 2026-11-22)', PROMPT_CHECK_MAX_TOKENS === 2000 && IMAGES.designs.guardMaxTokens === 2000 && REMIX.guardMaxTokens === 2000 && budgetPassed(sampleRoute));
  check('paidPicture hands the budget to the prompt check', /checkPrompt\(job\.checkText, request, job\.guardMaxTokens\)/.test(read('src/lib/images/paid.ts')));
  check('the prompt check\'s default is 2,000 (PROMPT_CHECK_MAX_TOKENS), for a style sample and everything else', /maxTokens: number = PROMPT_CHECK_MAX_TOKENS\)/.test(read('src/lib/images/guard.ts')));
  check('proof: a route that drops the sheet budget is caught', !budgetPassed(sampleRoute.replace("guardMaxTokens: slot === 'sample' ? undefined : IMAGES.designs.guardMaxTokens,", '')));
  // The longest view prompt a sheet can send: the longest view line, a style's and a sheet's text at their limits.
  const longest = Math.max(...Object.values(VIEW_LINES).map((l) => viewPrompt(l, 'x'.repeat(IMAGES.designs.textMaxChars), 'y'.repeat(IMAGES.designs.textMaxChars)).length));
  const share = IMAGES.reserveUsd - IMAGES.pricePerMp; // the reservation's share for the prompt check
  const editShare = IMAGES.editReserveUsd(1) - 2 * IMAGES.editPricePerMp; // a side or back view: front in, one picture out
  const { guardWorstWithRetryUsd } = await import('../src/lib/images/guard');
  const worst = guardWorstWithRetryUsd(longest, IMAGES.designs.guardMaxTokens);
  check('two worst-case prompt checks (the retry) at 2,000 tokens fit the reservation (a front view, and a side or back from it)', worst > 0 && worst === 2 * guardWorstUsd(longest, 2000) && worst <= share + 1e-12 && worst <= editShare + 1e-12, `worst $${worst.toFixed(6)}, share $${share.toFixed(6)}, edit share $${editShare.toFixed(6)}`);
  check('proof: a budget the reservation can\'t cover is caught', guardWorstWithRetryUsd(longest, 10_000) > share);
  check('proof: the old share ($0.0015) can\'t cover two checks at 2,000 tokens (caught)', worst > 0.0015);
}

// --- Signed records: a sample's is not an image's ----------------------------------
process.env.IMAGES_TICKET_SECRET = 'z'.repeat(40);
const { signTicket, readTicket, signSampleTicket, readSampleTicket } = await import('../src/lib/images/ticket');
const at = new Date().toISOString();
const sample = signSampleTicket({ v: 1, kind: 'design-sample', fid: 6786, slot: 'sample', text: 't', subject: 's', prompt: 'p', model: 'm', endpoint: 'e', host: 'fal.ai', settings: {}, seed: 1, requestId: null, sha256: 'a'.repeat(64), width: 1024, height: 576, costUsd: 0.003, guard: { model: 'g', verdict: 'ok' }, at });
check('a sample record reads back', readSampleTicket(sample)?.slot === 'sample');
check('a sample record is not an image draft', readTicket(sample) === null);
const image = signTicket({ v: 1, fid: 6786, chapter: 1, start: 1, end: 1, userPrompt: 'u', style: null, prompt: 'p', model: 'm', endpoint: 'e', host: 'h', settings: {}, seed: 1, requestId: null, sha256: 'b'.repeat(64), width: 1024, height: 576, costUsd: 0.003, guard: { model: 'g', verdict: 'ok' }, at });
check('an image draft is not a sample record', readSampleTicket(image) === null && readTicket(image)?.fid === 6786);

// --- The database --------------------------------------------------------------------
const db = new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(read(`supabase/migrations/${f}`));
await db.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
const PORT = 54333;
const server = new PGLiteSocketServer({ db, port: PORT, host: '127.0.0.1' });
await server.start();
const sql = postgres(`postgres://studio_writer@127.0.0.1:${PORT}/postgres`, { prepare: false, max: 1 });
await sql`set role studio_writer`;
const D = await import('../src/lib/images/designs');
type Sql = Parameters<typeof D.listDesigns>[0];
const S = sql as unknown as Sql;
const pic = (n: number) => ({ url: `https://pictures.example/${n}.jpg`, sha256: String(n).repeat(64).slice(0, 64), recipe: { prompt: 'p', model: 'z-image-turbo', endpoint: 'fal-ai/z-image/turbo', host: 'fal.ai', settings: {}, seed: 1, request_id: 'r', cost_usd: 0.003, made_at: at, width: 1024, height: 576, checks: { prompt: { model: 'g', verdict: 'ok' as const }, host_safety_checker: 'passed' as const }, assist: null } });
const body = (title: string, text: string, n = 1) => ({ title, text, samples: [pic(n), pic(n + 1)], views: {}, by_name: 'tovah', by_name_source: 'relay' as const, assist: null });

const a = await D.makeDesign(S, { fid: 100, mode: 'create', kind: 'style', styleName: 'Kalimar paper', body: body('Kalimar paper', 'Flat paper-cut layers, muted greens, no outlines') });
check('a new style is published', (await D.designByVersion(S, a.versionId))?.title === 'Kalimar paper');
const statusOf = (r: { refused: boolean; error: unknown }) => (!r.refused ? '' : r.error instanceof D.MakeRefused ? String(r.error.status) : 'other');
let refused = statusOf(await expectRefusal(sql, () => D.makeDesign(S, { fid: 101, mode: 'create', kind: 'style', styleName: 'KALIMAR PAPER', body: body('KALIMAR PAPER', 'x') })));
check('a style name is taken in any case', refused === '409', refused);
const fork = await D.makeDesign(S, { fid: 200, mode: 'fork', kind: 'style', fromVersionId: a.versionId, body: body('Kalimar paper, night', 'Flat paper-cut layers, deep blue and silver, no outlines', 3) });
const fp = await D.designByVersion(S, fork.versionId);
check('a fork is a new design on the same style', fp?.entityId === (await D.designByVersion(S, a.versionId))?.entityId && fp?.elementId !== a.elementId);
check('a fork carries "remixed from" its source version', fp?.remixedFrom?.hidden === false && fp.remixedFrom.versionId === a.versionId, JSON.stringify(fp?.remixedFrom));
const [link] = await sql`select kind from studio.links where from_version_id = ${fork.versionId} and to_version_id = ${a.versionId}`;
check('the credit is a remixed_from link', link?.kind === 'remixed_from');
const changed = !(await expectRefusal(sql, () => sql`delete from studio.links where from_version_id = ${fork.versionId}`)).refused;
check('the credit can\'t be removed (links are append-only)', !changed);
refused = statusOf(await expectRefusal(sql, () => D.makeDesign(S, { fid: 999, mode: 'version', kind: 'style', fromVersionId: a.versionId, body: body('x', 'y') })));
check('only the maker adds a version', refused === '403', refused);
const a2 = await D.makeDesign(S, { fid: 100, mode: 'version', kind: 'style', fromVersionId: a.versionId, body: body('Kalimar paper', 'Flat paper-cut layers, muted greens, warmer evening light, no outlines', 5) });
const p2 = await D.designByVersion(S, a2.versionId);
check('a new version is v2 of the same design', p2?.shown.versionNo === 2 && p2.elementId === a.elementId && p2.history.length === 2);
const v1page = await D.designByVersion(S, a.versionId);
check('an old version still has its own page', v1page?.shown.versionNo === 1 && v1page.versionNo === 2);
check('designs published today are counted for the daily cap', (await D.designPublishesToday(S, 100)) === 2);

// Sheets: only the book's characters; the entity is made once.
const zei = D.bookCharacter('zei')!;
check('the book\'s characters are listed', D.bookCharacters().length >= 20 && zei.name === 'Zei Leimin');
const s1 = await D.makeDesign(S, { fid: 300, mode: 'create', kind: 'character', character: zei, body: { ...body('', 'Eighteen, slight, short dark hair'), samples: [], views: { front: pic(7) } } });
const s2 = await D.makeDesign(S, { fid: 301, mode: 'create', kind: 'character', character: zei, body: { ...body('', 'Tall, quick hands'), samples: [], views: { front: pic(8) }, style: { version_id: s1.versionId, title: 'Ink' } } });
check("a sheet keeps the style its views were made in (owner, 2026-10-14)", (await D.designByVersion(S, s2.versionId))?.shown.body.style?.title === 'Ink');
const ents = await sql`select count(*)::int as n from studio.entities where kind = 'character' and name = 'Zei Leimin'`;
check('a character\'s entity is made once', ents[0].n === 1);
// Place sheets (owner, 2026-10-14): one of the book's places, its entity of kind 'location', listed, counted and picked as a character's are.
const autobus = { name: 'Autobus', setting: 'veridia', firstChapter: 1 };
const pl1 = await D.makeDesign(S, { fid: 300, mode: 'create', kind: 'location', place: autobus, body: { ...body('', 'Long, low, glass roof'), samples: [], views: { front: pic(9) }, style: { version_id: s1.versionId, title: 'Ink' } } });
const pl2 = await D.makeDesign(S, { fid: 301, mode: 'create', kind: 'location', place: autobus, body: { ...body('', 'Green seats'), samples: [], views: { front: pic(10) } } });
const placeId = await D.placeEntity(S, 'Autobus');
check("a place's entity is made once, of kind 'location'", placeId !== null && (await sql`select count(*)::int as n from studio.entities where kind = 'location' and name = 'Autobus'`)[0].n === 1);
check("both place sheets list under the place", (await D.listDesigns(S, 'location', 'new', placeId!)).length === 2 && (await D.sheetCounts(S, 'location')).get('Autobus') === 2);
check("place sheets are not counted as characters' sheets", !(await D.sheetCounts(S)).has('Autobus'));
await D.setPick(S, 44, pl1.versionId);
check('a picked place sheet is offered when making an image', D.composerPicks(await D.myPicks(S, 44)).places.map((x) => x.versionId).join() === pl1.versionId);
check("a fork of a place sheet stays on the place", (await D.makeDesign(S, { fid: 302, mode: 'fork', kind: 'location', fromVersionId: pl2.versionId, body: body('', 'Green seats, worn') })).versionId.length === 36);
check("a place sheet's views have their own lines", viewLinesFor('location').front !== viewLinesFor('character').front && /no people/.test(viewLinesFor('location').front));
check('both sheets list under the character', (await D.listDesigns(S, 'character', 'new', (await D.characterEntity(S, zei))!)).length === 2);
check('sheet counts are of published sheets', (await D.sheetCounts(S)).get('Zei Leimin') === 2);
check('a covered character starts where the book first names them (decision 19)', zei.firstChapter === 2 && D.bookCharacter('min')!.firstChapter === 5 && D.bookCharacter('ephelion')!.firstChapter === 3);
const files = D.bookCharacters().map((c) => JSON.parse(read(`content/snowmoon/designs/characters/${c.slug}.json`)) as { first_appearance?: { chapter: number } });
check('every character file records its first appearance', files.every((f) => Number.isInteger(f.first_appearance?.chapter)));

// Built on: published images with 'uses' links to any version.
async function imageUsing(uses: string[], status = 'published') {
  const [el] = await sql`insert into studio.elements (work_id, element_type, created_by_fid, status) values ('snowmoon', 'image', 5, ${status}) returning id`;
  const [v] = await sql`insert into studio.element_versions (element_id, version_no, body) values (${el.id}, 1, '{"lettering":[]}') returning id`;
  await sql`insert into studio.anchors (version_id, work_id, chapter, start_idx, end_idx) values (${v.id}, 'snowmoon', 1, 2, 3)`;
  for (const u of uses) await sql`insert into studio.links (from_version_id, to_version_id, kind) values (${v.id}, ${u}, 'uses')`;
  return String(v.id);
}
await imageUsing([a.versionId]);
await imageUsing([a2.versionId]);
await imageUsing([a.versionId, s1.versionId]);
await imageUsing([a.versionId], 'hidden');
await imageUsing([fork.versionId]);
const styles = await D.listDesigns(S, 'style', 'built');
check('built on counts published images that used any version', styles.find((s) => s.elementId === a.elementId)?.builtOn === 3, JSON.stringify(styles.map((s) => [s.title, s.builtOn])));
check('a hidden image is not counted', styles.find((s) => s.elementId === fork.elementId)?.builtOn === 1);
const hist = (await D.designByVersion(S, a2.versionId))!.history.map((h) => `v${h.versionNo}:${h.builtOn}`).join(' ');
check('per-version counts, newest first', hist === 'v2:1 v1:2', hist);
check('"most built on" puts the most used first', styles[0].elementId === a.elementId);
const newest = await D.listDesigns(S, 'style', 'new');
check('"newest" orders by the latest version', newest[0].elementId === a.elementId && newest[1].elementId === fork.elementId, newest.map((s) => s.title).join(', '));
check('a sheet built on counts too', (await D.listDesigns(S, 'character', 'built'))[0].versionId === s1.versionId);

// Picks: private.
await D.setPick(S, 42, a.versionId);
await D.setPick(S, 42, s1.versionId);
await D.setPick(S, 43, fork.versionId);
const mine = await D.myPicks(S, 42);
check('my picks are mine only', mine.length === 2 && mine.every((p) => [a.versionId, s1.versionId].includes(p.versionId)));
check('someone else\'s picks are theirs only', (await D.myPicks(S, 43)).map((p) => p.versionId).join() === fork.versionId);
check('a pick is kept at its version; a newer one is offered, not applied', mine.find((p) => p.kind === 'style')?.versionNo === 1 && mine.find((p) => p.kind === 'style')?.newer?.versionNo === 2);
await D.setPick(S, 43, a.versionId);
check('one pick per style: picking another version of it replaces it', (await D.myPicks(S, 43)).length === 1 && (await D.myPicks(S, 43))[0].versionId === a.versionId);
await D.setPick(S, 42, a2.versionId);
check('switching to the newer version', (await D.myPicks(S, 42)).find((p) => p.kind === 'style')?.versionNo === 2);
// Several styles picked: the composer offers the one picked most recently.
const other = await D.makeDesign(S, { fid: 400, mode: 'create', kind: 'style', styleName: 'Meldan at dusk', body: body('Meldan at dusk', 'Low sun, long blue shadows', 9) });
await new Promise((r) => setTimeout(r, 10));
await D.setPick(S, 42, other.versionId);
const offered = D.composerPicks(await D.myPicks(S, 42)).styles.map((x) => x.versionId);
check('every picked style is offered, the newest pick first (decision 3)', offered.length === 2 && offered[0] === other.versionId, offered.join());
check('picked characters are offered', D.composerPicks(await D.myPicks(S, 42)).characters.map((c) => c.versionId).join() === s1.versionId);
await D.clearPick(S, 42, (await D.myPicks(S, 42)).find((p) => p.versionId === other.versionId)!.entityId);
check('clearing a pick', !(await D.myPicks(S, 42)).some((p) => p.versionId === other.versionId));
check('a pick must be a published design', (await D.setPick(S, 42, '00000000-0000-0000-0000-000000000000')) === null);
// Picks are open to everyone signed in, Farcaster or wallet (owner, 2026-10-19); making designs stays invited-only.
await D.setPick(S, -99, s1.versionId);
check('a wallet account keeps its own picks, apart from the FID with the same number', (await D.myPicks(S, -99)).map((p) => p.versionId).join() === s1.versionId && (await D.myPicks(S, 99)).length === 0);
{
  const route = readFileSync('src/app/api/designs/picks/route.ts', 'utf8');
  check('the picks route has no invite gate and takes a wallet sign-in', !/invited/.test(route.replace(/\/\*[\s\S]*?\*\//g, '')) && /getPerson\(request\)/.test(route));
  check('making styles and sheets is still invited-only', /IMAGES\.invited\.includes/.test(readFileSync('src/app/api/designs/route.ts', 'utf8')) && /IMAGES\.invited\.includes/.test(readFileSync('src/app/api/designs/sample/route.ts', 'utf8')));
  check('the browser sends a wallet sign-in to the picks route', /'\/api\/designs\/picks'/.test(readFileSync('src/lib/client-auth.ts', 'utf8')));
}
for (const role of ['anon', 'authenticated']) {
  await db.exec(`set role ${role}`);
  try {
    const r = await db.query<{ n: number }>('select count(*)::int as n from studio.picks');
    failures.push(`${role} can read studio.picks (${r.rows[0].n} rows)`);
  } catch {
    passed++;
  }
  await db.exec('reset role');
}
// Nothing outside the picks route, the composer's status and Generate reads picks; nothing counts them.
const src = walk('src').map((f) => ({ f, t: read(f) }));
const readsPicks = src.filter(({ t }) => /studio\.picks|myPicks\(|setPick\(|clearPick\(/.test(t)).map(({ f }) => f).sort();
const allowed = ['src/app/api/designs/picks/route.ts', 'src/app/api/images/generate/route.ts', 'src/app/api/images/status/route.ts', 'src/lib/images/designs.ts'];
check('only the picks route, the status and Generate read picks', JSON.stringify(readsPicks) === JSON.stringify(allowed), readsPicks.join(', '));
for (const f of allowed.filter((f) => f.includes('/api/'))) check(`${f} reads picks only for the signed-in person`, /(getFid|getPerson)\(request\)/.test(read(f)) && !/myPicks\(\w+, (?!w\.fid|fid)/.test(read(f)));
const dsrc = read('src/lib/images/designs.ts');
check('the picks queries always filter to one FID', [...dsrc.matchAll(/from studio\.picks[\s\S]{0,400}?where.{0,40}/g)].every((m) => /p\.fid = \$\{fid\}|fid = \$\{fid\}/.test(m[0])) && /delete from studio\.picks where fid = \$\{fid\}/.test(dsrc));
check('nothing counts picks', !/count\([^)]*\)[^;]{0,200}studio\.picks/.test(dsrc) && !src.some(({ t }) => /picks?_count|pickCount|count\(.{0,40}pick/i.test(t)));
const publicSql = dsrc.slice(dsrc.indexOf('const BUILT_ON'), dsrc.indexOf('// Picks: private'));
check('no public query touches picks', !/picks/.test(publicSql.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')));

// The order is always named.
const idx = read('src/components/design-index.tsx');
check('the index names both orders', /W\.index\.newest/.test(idx) && /W\.index\.built/.test(idx) && /aria-label=\{sort === 'built' \? W\.index\.built : W\.index\.newest\}/.test(idx));
const { IMAGE_WORDING } = await import('../src/lib/images/wording');
check('the order labels say what they are', IMAGE_WORDING.designs.index.newest === 'Newest first' && IMAGE_WORDING.designs.index.built === 'Most built on');
const MARK = /\b(canon|canonical|official|featured|pinned|editor'?s pick|staff pick)\b/i;
const designFiles = src.filter(({ f }) => /design|my-picks|images\/picks/.test(f));
check('nothing official, featured or pinned on the new screens', designFiles.every(({ t }) => !MARK.test(t.replace(/Nothing here is official\.?/g, '').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''))), designFiles.filter(({ t }) => MARK.test(t.replace(/Nothing here is official\.?/g, '').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''))).map(({ f }) => f).join(', '));

// The caps: an edit call is counted and reserved like any Generate, with its own worst case.
const { reserve, settle, generationsLeft } = await import('../src/lib/images/limits');
const edit = { model: IMAGES.editModel, reserveUsd: IMAGES.editReserveUsd(3) };
const r1 = await reserve(S, 7000, edit);
check('an edit call is counted', r1.ok && (await generationsLeft(S, 7000)) === IMAGES.generationsPerDay - 1);
const [res] = await sql`select calls, cost_usd::float8 as usd from studio.image_costs where kind = 'reserved' and model = ${IMAGES.editModel.id}`;
check('its worst case is reserved under the edit model', res?.calls === 1 && Math.abs(res.usd - IMAGES.editReserveUsd(3)) < 1e-9, JSON.stringify(res));
check('the edit worst case counts every input picture', Math.abs(IMAGES.editReserveUsd(3) - (4 * IMAGES.editPricePerMp + 0.0025)) < 1e-9); // the prompt check's share, PROMPT_CHECK_SHARE_USD (0.0015 before 2026-11-22)
await settle(S, { guard: { costUsd: 0.0002, provider: 'groq', verdict: 'ok' }, image: { costUsd: 0.0118, verdict: 'ok' } }, edit);
const [after] = await sql`select (select cost_usd::float8 from studio.image_costs where kind = 'reserved' and model = ${IMAGES.editModel.id}) as reserved,
  (select cost_usd::float8 from studio.image_costs where kind = 'image' and model = ${IMAGES.editModel.id}) as spent`;
check('settling an edit takes its reservation back and records its cost', Math.abs(after.reserved) < 1e-9 && Math.abs(after.spent - 0.0118) < 1e-9, JSON.stringify(after));
// The blocked-names list stops a paid call before any model, and the reservation is returned.
const { paidPicture } = await import('../src/lib/images/paid');
let made = 0;
const blocked = await paidPicture(S, 7000, new Request('http://x'), { checkText: 'Vitalik on the sky bridge', spend: edit, make: async () => { made++; throw new Error('no'); } });
check('a blocked prompt costs no picture', !blocked.ok && blocked.status === 422 && made === 0);
check('a blocked attempt still counts toward the day', (await generationsLeft(S, 7000)) === IMAGES.generationsPerDay - 2);
for (let i = 0; i < IMAGES.generationsPerDay - 2; i++) {
  const r = await reserve(S, 7000, edit);
  if (r.ok) await settle(S, {}, edit);
}
const over = await paidPicture(S, 7000, new Request('http://x'), { checkText: 'a path', spend: edit, make: async () => { made++; throw new Error('no'); } });
check('the day\'s limit stops an edit call before anything is spent', !over.ok && over.status === 429 && made === 0);
// The daily cap (the all-days cap is gone, owner 2026-10-09): fill today to 3 cents under it.
const [spentToday] = await sql`select coalesce(sum(cost_usd), 0)::float8 as usd from studio.image_costs where day = (now() at time zone 'utc')::date`;
await sql`insert into studio.image_costs (kind, model, provider, verdict, calls, cost_usd) values ('image', 'test', 'fal.ai', 'ok', 1, ${imagesDailySpendCapUsd() - spentToday.usd - 0.03})`;
const cap = await reserve(S, 7001, edit);
check('the daily spend cap stops an edit whose worst case would pass it', !cap.ok && cap.refusal === 'spend', JSON.stringify(cap));
const cheap = await reserve(S, 7001);
check('…while a text-to-image call still fits', cheap.ok);

// Report and hide.
const w = await D.workOf(S, fork.versionId);
check('a design\'s files are all its pictures', w?.type === 'design' && w.files.length === 2, JSON.stringify(w));
const ws = await D.workOf(S, s1.versionId);
check('a sheet\'s files are its views', ws?.files.length === 1);
await sql`insert into studio.removal_log ${sql({ element_id: fork.elementId, step: 'reported', by_fid: 9, role: 'reader', reason: 'someone_elses_work', note: 'a famous comic' })}`;
const q = await D.fullQueue(S);
const item = q.find((x) => x.version_id === fork.versionId);
check('a reported design is in the moderator queue', item?.type === 'design' && JSON.stringify((item as { reasons: unknown }).reasons).includes('someone_elses_work'));
check('the queue never names a reporter', !JSON.stringify(q).includes('"by_fid"'));
await sql`update studio.elements set status = 'hidden' where id = ${fork.elementId}`;
await sql`insert into studio.removal_log ${sql({ element_id: fork.elementId, step: 'hidden', by_fid: 6786, role: 'moderator' })}`;
check('a hidden design leaves the lists', !(await D.listDesigns(S, 'style', 'new')).some((s) => s.elementId === fork.elementId));
check('a hidden design has no page', (await D.designByVersion(S, fork.versionId)) === null);
check('a hidden design can\'t be picked', (await D.setPick(S, 44, fork.versionId)) === null);
await D.setPick(S, 45, a.versionId);
const fork2 = await D.makeDesign(S, { fid: 201, mode: 'fork', kind: 'style', fromVersionId: a2.versionId, body: body('Kalimar paper, dawn', 'Flat paper-cut layers, pale pink dawn, no outlines', 11) });
await sql`update studio.elements set status = 'hidden' where id = ${a.elementId}`;
const f2 = await D.designByVersion(S, fork2.versionId);
check('a hidden source leaves its fork a credit with no name or link (decision 16)', JSON.stringify(f2?.remixedFrom) === '{"hidden":true}', JSON.stringify(f2?.remixedFrom));
const p45 = await D.myPicks(S, 45);
check('a pick of a hidden design is marked and not offered', p45[0].available === false && D.composerPicks(p45).styles.length === 0);
await sql`update studio.elements set status = 'published' where id = ${a.elementId}`;
const mod = read('src/app/api/moderate/route.ts');
// The images' Dismiss branch, found by its own text: since #225 the route also has a storyboard branch with its own
// `action === 'dismiss'` (dismissStoryboard), which comes first, so the first match is not the images' one.
const IMAGES_DISMISS = "} else if (action === 'dismiss') {";
const dismissAt = mod.indexOf(IMAGES_DISMISS);
// The branch ends where the images' Unhide begins (the follow-up to #255, 2026-11-27).
const dismissEnd = mod.indexOf("} else if (action === 'unhide') {", dismissAt);
const dismiss = dismissAt >= 0 && dismissEnd > dismissAt ? mod.slice(dismissAt, dismissEnd) : '';
check('the images\' Dismiss branch is found by name, once', dismissAt >= 0 && dismissEnd > dismissAt && mod.indexOf(IMAGES_DISMISS, dismissAt + 1) === -1);
check('Dismiss only logs; it never changes a status', /insert into studio\.removal_log/.test(dismiss) && /step: 'dismissed'/.test(dismiss) && !/update studio\.elements/.test(dismiss));
check('... and a storyboard\'s Dismiss goes to its own function, not the images\' log', /action === 'dismiss'\) return \(await dismissStoryboard\(/.test(mod));
check('the moderator route can\'t publish or order', !/status\s*=\s*'published'|order by|\.sort\(/i.test(mod));

// Decision 12: a style may not take a book character's name.
check('a style named like a book character is refused', D.characterNameClash('zei leimin')?.slug === 'zei' && D.characterNameClash('GLADIAS')?.slug === 'gladias' && D.characterNameClash('Lektor')?.slug === 'lektor');
check('other names are fine', D.characterNameClash('Kalimar paper') === null && D.characterNameClash('General') === null);
{
  const r = await expectRefusal(sql, () => D.makeDesign(S, { fid: 500, mode: 'create', kind: 'style', styleName: 'Zei', body: body('Zei', 'x') }));
  refused = !r.refused ? '' : r.error instanceof D.MakeRefused ? `${r.error.status} ${r.error.message}` : 'other';
}
check('making it is refused with the draft message', refused === `409 ${IMAGE_WORDING.designs.form.characterName}`, refused);
// Decision 1: a design's name goes through the checks too (here: blocked names, and the spend caps, with no paid call).
const { checkWords } = await import('../src/lib/images/paid');
const w1 = await checkWords(S, new Request('http://x'), 'Vitalik paper');
check('a name with a blocked name is refused before any model', !w1.ok && w1.status === 422);
await sql`insert into studio.image_costs (kind, model, provider, verdict, calls, cost_usd) values ('image', 'test2', 'fal.ai', 'ok', 1, 5)`;
const w2 = await checkWords(S, new Request('http://x'), 'Kalimar paper');
check('a name check is refused once the spend caps are reached', !w2.ok && w2.status === 429);
const route = read('src/app/api/designs/route.ts');
check('the publish route checks the name with the model check', /checkWords\(sql, request, title\)/.test(route) && /characterNameClash\(title\)/.test(route));

// Decision 13: the starting style as a design, by the maintainer, model-drafted; the file option retires.
check('before the seed, the file option is offered', !(await D.startingStyleRetired(S)));
const tvFile = JSON.parse(read(D.STARTING_STYLE_FILE)) as { name: string; prompt: string };
const seeded = await D.seedStartingStyle(S, { fid: 6786, byName: null, text: tvFile.prompt, title: tvFile.name });
const tvPage = 'versionId' in seeded ? await D.designByVersion(S, seeded.versionId) : null;
check('the seed publishes Techno vistas under FID 6786 as the maintainer', tvPage?.byFid === 6786 && tvPage.byRole === 'maintainer' && tvPage.title === 'Techno vistas');
check('its text is declared model-drafted', tvPage?.assist?.model === 'claude-coding-agent' && tvPage.shown.body.text === tvFile.prompt);
check('once seeded, the file option retires', await D.startingStyleRetired(S));
check('seeding twice writes nothing', 'exists' in (await D.seedStartingStyle(S, { fid: 6786, byName: null, text: 'x', title: 'Techno vistas' })));
const { designByline } = await import('../src/lib/images/byline');
check('the maintainer\'s byline says so', designByline(null, 6786, 'maintainer') === 'FID 6786 · maintainer' && designByline('naaate', 6786, 'maintainer') === '@naaate · maintainer');
check('it sorts like any other style (newest first, not pinned first by rule)', (await D.listDesigns(S, 'style', 'new'))[0].versionId === (seeded as { versionId: string }).versionId);
check('the seed script is a dry run unless --apply', /if \(!apply\)/.test(read('scripts/seed-designs.ts')) && /MAINTAINER_FID = 6786/.test(read('scripts/seed-designs.ts')));

// Decision 5: built-on numbers only on a design's own page.
check('index rows carry no built-on number', !/built/.test(IMAGE_WORDING.designs.index.rowMeta('@a', 1)));
check('My picks and the composer show no built-on number', !/builtOn|built on/i.test(read('src/components/my-picks.tsx') + read('src/components/image-composer.tsx') + read('src/components/design-picks.tsx')));

// --- Sheets as text (owner, 2026-10-10): who is in a passage, where, and what Generate adds ------------
{
  const SH = await import('../src/lib/images/sheets');
  const { buildScenes } = await import('./designs-scenes');
  check('scenes.json is what npm run designs:scenes derives', read('content/snowmoon/designs/scenes.json') === JSON.stringify(buildScenes(), null, 1) + '\n');
  const names = (c: number, a: number, b: number) => SH.inPassage(c, a, b).characters.map((x) => x.slug);
  check('in this passage: a character by their name', names(1, 2, 5).includes('gladias'));
  // Most named in the book first, like every character list (owner, 2026-11-04); it was the order first named.
  check('in this passage: by a word of the name (Zei Leimin as "Zei"), most named in the book first', names(5, 1, 8).join(',') === 'zei,bai,min', names(5, 1, 8).join(','));
  check('in this passage: titles left out, the rest a call name (General Lektor as "Lektor")', SH.namesFor({ name: 'General Lektor' }).includes('Lektor') && !SH.namesFor({ name: 'General Lektor' }).includes('General'));
  check('in this passage: an alias counts', SH.namedAs('Then Gem waved.', SH.namesFor({ name: 'Gemma Ro', aliases: ['Gem'] })) === 'Gem');
  check('in this passage: name_exclusions are not them ("Hun Min street" is not Min)', SH.namedAs('They walked down Hun Min street.', ['Min'], ['Hun Min']) === null && SH.namedAs('Min laughed.', ['Min'], ['Hun Min']) === 'Min');
  check('in this passage: whole words only', SH.namedAs('the minute', ['Min']) === null);
  check('in this passage: the scene\'s place, with its evidence block', JSON.stringify(SH.inPassage(1, 2, 5).place) === JSON.stringify({ slug: 'kalimar-footpaths', name: 'the footpaths of the Kalimar district', evidence: 'c1-b2' }));
// Sheet summaries describe; they don't say where or when in the book (2026-10-10: no chapter numbers or later events,
// which "Where it appears" shows).
{
  for (const dir of ['characters', 'locations']) {
    for (const f of readdirSync(path.join(ROOT, 'content/snowmoon/designs', dir)).filter((x) => x.endsWith('.json'))) {
      const about = (JSON.parse(readFileSync(path.join(ROOT, 'content/snowmoon/designs', dir, f), 'utf8')) as { about?: string }).about ?? '';
      check(`sheet summary ${dir}/${f} names no chapter and nothing later`, !/\bchapters?\b|\blater\b|\bfinally\b|\beventually\b/i.test(about), about.slice(0, 80));
    }
  }
}
  check('in this passage: a scene with no place sheet has none', SH.inPassage(1, 45, 50).place === null && SH.inPassage(5, 1, 8).place === null);
  const found = SH.inPassage(1, 130, 134);
  check('Generate refuses a character the passage does not name', SH.askedSheets(found, { characters: ['lektor'] }, 3).ok === false);
  check('Generate refuses an arbitrary id', SH.askedSheets(found, { characters: ['../../etc'] }, 3).ok === false && SH.askedSheets(found, { characters: [], place: 'autobus' }, 3).ok === false);
  check('Generate refuses more characters than the limit', SH.askedSheets(found, { characters: found.characters.slice(0, 4).map((c) => c.slug) }, 3).ok === false);
  const asked = SH.askedSheets(found, { characters: ['seila', 'gladias'], place: 'family-home' }, 3);
  check('Generate accepts the passage\'s own characters and place', asked.ok && asked.characters.join(',') === 'seila,gladias' && asked.place === 'family-home');
  check('nothing asked, nothing added', SH.askedSheets(found, undefined, 3).ok && SH.sheetsForImage({ characters: [], place: null }, []) === null);
  const seila = JSON.parse(read('content/snowmoon/designs/characters/seila.json')) as { descriptor: string };
  const home = JSON.parse(read('content/snowmoon/designs/locations/family-home.json')) as { descriptor: string };
  const image = SH.sheetsForImage(asked as { characters: string[]; place: string | null }, []);
  check('the shorthand added is the project\'s descriptor, by name', image?.added.map((a) => a.text).join('|') === `Seila: ${seila.descriptor}.|Gladias: ${(JSON.parse(read('content/snowmoon/designs/characters/gladias.json')) as { descriptor: string }).descriptor}.|The place, Gladias and Seila's house: ${home.descriptor}.`);
  const withPick = SH.sheetsForImage(asked as { characters: string[]; place: string | null }, ['Seila']);
  check('a picked sheet replaces the project\'s shorthand for that character', withPick?.added.every((a) => a.slug !== 'seila') === true && withPick?.characters.includes('seila') === true);
  check('a picked sheet\'s character is recorded in the image', SH.sheetsForImage({ characters: [], place: null }, ['Zei Leimin'])?.characters.join() === 'zei');
  const prompt = finalPrompt('Dinner at home', 'STYLE', image!.added.map((a) => a.text));
  check('the shorthand goes in the prompt after the style, before the no-words line', prompt.startsWith('Dinner at home\n\nSTYLE\n\nSeila: ') && prompt.endsWith(`${home.descriptor}.\n\n${IMAGES.suffix}`));
  // The recipe: the signed record carries the sheets; publish writes them and says who drafted the text.
  const tk = signTicket({ v: 1, fid: 6786, chapter: 1, start: 130, end: 134, userPrompt: 'u', style: null, prompt, model: 'm', endpoint: 'e', host: 'h', settings: {}, seed: 1, requestId: null, sha256: 'c'.repeat(64), width: 1024, height: 576, costUsd: 0.003, guard: { model: 'g', verdict: 'ok' }, at, sheets: image! });
  check('the signed record keeps the characters, the place and the text added', JSON.stringify(readTicket(tk)?.sheets) === JSON.stringify(image));
  const { recipeAssist } = await import('../src/lib/images/ticket');
  const assist = recipeAssist({ style: null, designs: undefined, sheets: image! });
  check('the recipe marks the shorthand as the coding agent\'s draft', assist?.model === 'claude-coding-agent' && assist.drafted.includes('character and place shorthand') && /designs\/characters/.test(assist.source));
  check('with the file style too, both are declared', recipeAssist({ style: { id: 'techno-vistas', text: 't' }, sheets: image! })?.drafted.join(',') === 'style text,character and place shorthand');
  check('no sheets, no style: nothing drafted', recipeAssist({ style: null }) === null);
  const pub = read('src/app/api/images/publish/route.ts');
  check('publish records the sheets in the recipe and its assist', /\.\.\.\(t\.sheets \? \{ sheets: t\.sheets \} : \{\}\)/.test(pub) && /recipeAssist\(t\)/.test(pub));
  const gen = read('src/app/api/images/generate/route.ts');
  const g = (x: string) => gen.indexOf(x);
  check('Generate checks the ids against the passage before consent, the gate and any count', g('askedSheets(inPassage(chapter, start, end)') > 0 && g('askedSheets(') < g('hasConsented(fid)') && g('askedSheets(') < g('await mayGenerate(') && g('await mayGenerate(') < g('await paidPicture('));
  check('the prompt check reads the full prompt, as sent', /checkText: prompt,/.test(gen) && g('const prompt = finalPrompt(') < g('checkText: prompt'));
  check('the signed record carries the sheets', /\.\.\.\(imageSheets \? \{ sheets: imageSheets \} : \{\}\)/.test(gen));
  // Readers' images of a character or a place, from the recipe, newest first; hidden ones never.
  async function imageWith(params: unknown, status = 'published', when = '2026-10-10T10:00:00Z') {
    const [r] = await sql`insert into studio.recipes (source, provider, model, prompt, params, created_by_fid) values ('in_app', 'fal.ai', 'z-image-turbo', 'p', ${sql.json(params as never)}, 5) returning id`;
    const [el] = await sql`insert into studio.elements (work_id, element_type, created_by_fid, status, created_at) values ('snowmoon', 'image', 5, ${status}, ${when}) returning id`;
    const [v] = await sql`insert into studio.element_versions (element_id, version_no, body, asset_url, asset_sha256, recipe_id) values (${el.id}, 1, '{"lettering":[]}', 'https://x/y.jpg', ${String(Math.random()).slice(2).padEnd(64, '0')}, ${r.id}) returning id`;
    await sql`insert into studio.anchors (version_id, work_id, chapter, start_idx, end_idx) values (${v.id}, 'snowmoon', 1, 130, 134)`;
    return String(v.id);
  }
  const DATA = await import('../src/lib/images/data');
  const older = await imageWith({ user_prompt: 'a', sheets: image }, 'published', '2026-10-09T10:00:00Z');
  const newer = await imageWith({ user_prompt: 'b', sheets: { characters: ['seila'], place: null, added: [] } });
  await imageWith({ user_prompt: 'c', sheets: image }, 'hidden');
  const picked = await imageWith({ user_prompt: 'd', designs: [{ kind: 'character', entity: 'Seila', versionId: 'x' }] }, 'published', '2026-10-08T10:00:00Z');
  const ofSeila = await DATA.imagesWithSheet(S as never, 'character', 'seila', 'Seila');
  check('a character\'s images: from the recipe, newest first, and older ones with a picked sheet; never hidden', ofSeila.map((x) => x.versionId).join() === [newer, older, picked].join(), JSON.stringify(ofSeila.map((x) => x.userPrompt)));
  const ofHome = await DATA.imagesWithSheet(S as never, 'place', 'family-home', "Gladias and Seila's house");
  check('a place\'s images: those whose recipe names it', ofHome.map((x) => x.versionId).join() === older && ofHome[0].sheets?.place === 'family-home');
  check('the composer sends the chips and shows their text in full', /sheets: chosenSheets/.test(read('src/components/image-composer.tsx')) && /<p key=\{a\.slug\}>\{a\.text\}<\/p>/.test(read('src/components/image-composer.tsx')));
}

await sql.end();
await server.stop();
if (failures.length) {
  console.error(`\nDESIGN TESTS FAILED (${failures.length}, ${passed} passed):\n- ` + failures.join('\n- '));
  process.exit(1);
}
console.log(`design tests passed: ${passed} checks (styles, sheets, forks, versions, built on, orders, private picks, caps on edit calls, report and hide, sheets as text: in this passage, Generate's ids, the recipe)`);
