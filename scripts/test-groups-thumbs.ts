/**
 * Working groups' pictures on a phone (Nate, 2026-12-08): thumbnails made once (when a Version is added, else on first
 * request, or by scripts/groups-thumbs.ts) and kept next to the original; a full WebP view for an original over 4 MB;
 * a year's private caching for members (keyed on the sign-in) and none for Review links; at most four pictures loading
 * at once; the group page's sections and the Shot page's "Show older". No network, no bucket: an in-memory Postgres
 * (PGlite) with every migration, read as studio_writer, and a temporary picture folder (GROUPS_TEST_STORE).
 *
 *   npm run test:groups-thumbs
 */
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import sharp from 'sharp';

process.env.IMAGES_TICKET_SECRET ||= 'test-secret-'.padEnd(48, 'x');
process.env.FARCASTER_API_URL = 'http://127.0.0.1:9';
delete process.env.VERCEL;
const STORE = mkdtempSync(path.join(os.tmpdir(), 'groups-thumbs-test-'));
process.env.GROUPS_TEST_STORE = STORE;
const ROOT = path.resolve(import.meta.dirname, '..');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passed++;
  else failures.push(`${label}${detail ? `: ${detail}` : ''}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${!ok && detail ? ` (${detail})` : ''}`);
};
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

// The queue: at most four at once, in order, even when tasks finish and arrive at the same moment.
{
  const { makeQueue, MAX_AT_ONCE } = await import('../src/components/groups/picture-queue');
  const run = makeQueue();
  let active = 0, most = 0;
  const started: number[] = [];
  const task = (i: number, ms: number) => run(async () => { started.push(i); active++; most = Math.max(most, active); await new Promise((r) => setTimeout(r, ms)); active--; return i; });
  const first = Array.from({ length: 12 }, (_, i) => task(i, 5 + (i % 3) * 7));
  // New ones asked for while the first are finishing.
  await new Promise((r) => setTimeout(r, 6));
  const more = Array.from({ length: 12 }, (_, i) => task(100 + i, 1 + (i % 4)));
  const done = await Promise.all([...first, ...more]);
  check('Q1 at most four pictures load at once', MAX_AT_ONCE === 4 && most === 4, `${most}`);
  check('Q2 every one finishes, and they start in the order asked', done.length === 24 && JSON.stringify(started.slice(0, 12)) === JSON.stringify([...Array(12).keys()]));
  const failing = makeQueue(2);
  const r = await Promise.allSettled([failing(async () => { throw new Error('x'); }), failing(async () => 1), failing(async () => 2), failing(async () => 3)]);
  check('Q3 a failed request gives its place back', r.filter((x) => x.status === 'fulfilled').length === 3);
}

// The database and the site, as studio_writer.
const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
const PORT = (server as unknown as { port: number }).port;
process.env.STUDIO_DATABASE_URL = `postgres://studio_writer@127.0.0.1:${PORT}/postgres`;
const { db } = await import('../src/lib/db');
const sql = db()!;
await sql`set role studio_writer`;
const F = await import('../src/lib/groups/files');
const S = await import('../src/lib/groups/store');
const { signFarcasterSession } = await import('../src/lib/farcaster-session');
const W = sql as unknown as Parameters<typeof S.overview>[0];
const NATE = 6786, GARANCE = 193912, STRANGER = 4242;
const file = (key: string) => path.join(STORE, 'private', key);

// Pictures: a small one, and one whose original is over 4 MB (noise doesn't compress), like the largest imported.
const small = await sharp({ create: { width: 1536, height: 1024, channels: 3, background: '#357' } }).png().toBuffer();
const noise = await sharp(randomBytes(1536 * 1024 * 3), { raw: { width: 1536, height: 1024, channels: 3 } }).png().toBuffer();
const board = await S.createBoard(W, 'ep1', 'scene', 'Cold open', NATE);
const item = await S.createItem(W, 'ep1', board, 'F06', NATE);
const run = await S.startRun(W, 'ep1', { changes: [{ change: 'test', notes: [] }], capUsd: 1, approvedBy: NATE, approvedWords: 'go', agentId: null, agentName: null });
const recipe = { model: 'openai/gpt-image-2.5-sunburst', model_version: 'x', prompt: 'p', rerun: S.CLOSE_MATCH };
const add = async (bytes: Buffer) => { const image = await F.saveVersionImage('ep1', bytes); const r = await S.addVersion(W, 'ep1', { itemId: item, runId: run, parentId: null, source: 'model', image, recipe, costUsd: 0.01, directedBy: NATE, agentId: null, agentName: null, refs: [], answers: [] }); return { id: r.id, image }; };
const a = await add(small), b = await add(noise);
const thumbA = F.viewKey(a.image.key, 'thumb')!, fullB = F.viewKey(b.image.key, 'full')!;

const tm = await sharp(readFileSync(file(thumbA))).metadata();
check('T1 adding a Version makes its thumbnail once, next to the original: a WebP 480 px wide', existsSync(file(thumbA)) && tm.format === 'webp' && tm.width === 480 && tm.height === 320 && path.dirname(thumbA) === path.dirname(a.image.key));
check('T2 the view keys come from the original\'s, and nothing else has one', thumbA === a.image.key.replace(/\.png$/, '.thumb.webp') && F.viewKey('groups/uploads/ep1/0123456789abcdef0123456789abcdef.png', 'thumb') === null && F.viewKey('../x.png', 'full') === null);
const origB = readFileSync(file(b.image.key));
const fullA = F.viewKey(a.image.key, 'full')!;
const fa = await sharp(readFileSync(file(fullA))).metadata(), fm = await sharp(readFileSync(file(fullB))).metadata();
check('T3 every Version gets its full view when added: a WebP at full resolution, next to the original (Nate, 2026-12-08)', fa.format === 'webp' && fa.width === 1536 && fa.height === 1024 && fm.format === 'webp' && fm.width === 1536 && fm.height === 1024);
check('T4 an original near Vercel\'s 4.5 MB limit has a full view well under it', origB.length > 4_000_000 && readFileSync(file(fullB)).length < 4_500_000, `original ${origB.length}, WebP ${readFileSync(file(fullB)).length}`);
check('T5 the original\'s bytes and their sha256 stay the Version\'s (the recipe\'s); the full view is never the original', sha(origB) === b.image.sha256 && (await sql<{ sha256: string }[]>`select sha256 from studio.group_versions where id = ${b.id}`)[0].sha256 === sha(origB)
  && sha((await F.readVersionView(a.image.key, 'full'))!.bytes) !== a.image.sha256 && (await F.readVersionView(a.image.key, 'full'))!.type === 'image/webp');
unlinkSync(file(thumbA));
const made = await F.readVersionView(a.image.key, 'thumb');
check('T6 a Version stored before thumbnails: its first request makes the thumbnail and keeps it', !!made && made.type === 'image/webp' && existsSync(file(thumbA)) && sha(readFileSync(file(thumbA))) === sha(made.bytes));

// The route: what each person gets, and what their browser may keep.
const image = await import('../src/app/api/groups/image/[version]/route');
const req = (url: string, who: number | null) => new Request(`http://localhost${url}`, { headers: who ? { authorization: `Bearer ${signFarcasterSession(who)}` } : {} });
const P = (id: number) => ({ params: Promise.resolve({ version: String(id) }) });
const th = await image.GET(req(`/api/groups/image/${a.id}?size=thumb`, GARANCE), P(a.id));
const fu = await image.GET(req(`/api/groups/image/${b.id}`, GARANCE), P(b.id));
const orig = await image.GET(req(`/api/groups/image/${a.id}`, GARANCE), P(a.id));
check('R1 a member gets the thumbnail with ?size=thumb (WebP), kept a year by their browser only, keyed on the sign-in', th.status === 200 && th.headers.get('content-type') === 'image/webp' && th.headers.get('cache-control') === 'private, max-age=31536000, immutable' && th.headers.get('vary') === 'Authorization');
const fuBytes = Buffer.from(await fu.arrayBuffer());
check('R2 every full view is its WebP at full resolution (never the original PNG), under 4.5 MB', fu.status === 200 && fu.headers.get('content-type') === 'image/webp' && fuBytes.length < 4_500_000 && orig.headers.get('content-type') === 'image/webp' && sha(Buffer.from(await orig.arrayBuffer())) !== a.image.sha256);
check('R3 signed out or not a member: 404, never kept', [await image.GET(req(`/api/groups/image/${a.id}?size=thumb`, null), P(a.id)), await image.GET(req(`/api/groups/image/${a.id}?size=thumb`, STRANGER), P(a.id))].every((r) => r.status === 404 && r.headers.get('cache-control') === 'private, no-store'));
const link = await S.createReviewLink(W, 'ep1', { kind: 'board', id: board }, NATE);
const token = (link as { token: string }).token;
const rv = await image.GET(req(`/api/groups/image/${a.id}?size=thumb&review=${token}`, null), P(a.id));
check('R4 through a Review link: the thumbnail too, never kept (no-store), so a revoked link stops at once', rv.status === 200 && rv.headers.get('cache-control') === 'private, no-store');

// The backfill: Versions stored before views existed. (The test database takes one connection at a time: the site's is
// closed first, and the backfill opens its own.)
for (const k of [thumbA, F.viewKey(b.image.key, 'thumb')!, fullB]) unlinkSync(file(k));
await sql.end({ timeout: 2 }).catch(() => {});
const backfill = (go: boolean) => new Promise<{ code: number | null; out: string }>((resolve) => {
  const c = spawn(path.join(ROOT, 'node_modules/.bin/tsx'), ['--conditions=react-server', path.join(ROOT, 'scripts/groups-thumbs.ts'), '--group=ep1', ...(go ? ['--go'] : [])], { env: { ...process.env }, cwd: ROOT });
  let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d));
  c.on('close', (code) => resolve({ code, out }));
});
const dry = await backfill(false);
check('B1 the backfill\'s dry run says what it would make and makes nothing', dry.code === 0 && /DRY RUN/.test(dry.out) && /"thumbs_made":2/.test(dry.out) && /"full_made":1/.test(dry.out) && !existsSync(file(thumbA)), dry.out.slice(-300));
const go = await backfill(true);
check('B2 with --go it makes the two thumbnails and the one missing full view', go.code === 0 && /"thumbs_made":2/.test(go.out) && /"full_made":1/.test(go.out) && existsSync(file(thumbA)) && existsSync(file(fullB)), go.out.slice(-300));
const again = await backfill(true);
check('B3 run again: nothing new', again.code === 0 && /"thumbs_made":0/.test(again.out) && /"full_made":0/.test(again.out) && /"thumbs_kept":2/.test(again.out), again.out.slice(-300));

// The pages (source checks; the browser checks run against a local build).
const app = read('src/components/groups/groups-app.tsx');
check('P1 a picture loads only near the screen (IntersectionObserver), through the queue, reading every answer', /new IntersectionObserver\(/.test(app) && /queuePicture\(/.test(app) && /await r\.arrayBuffer\(\)\.catch/.test(app));
check('P2 lists and grids ask for thumbnails; the full picture only where it is opened', /size = 'thumb'/.test(app) && /\?size=thumb/.test(app) && /size="full"/.test(app) && (app.match(/size="full"/g) ?? []).length === 1);
check('P3 each Scene and Study is a section; only the first starts open', /<details className="gr-board" open=\{open\}>/.test(app) && /open=\{b\.id === firstBoard\}/.test(app));
check('P4 a Shot\'s page shows its Version large, and the rest behind "Show older (n)"', /Show older \(\$\{others\.length\}\)/.test(app) && /<details className="gr-older">/.test(app));

await sql.end({ timeout: 2 }).catch(() => {});
await server.stop();
await pg.close();
if (STORE.startsWith(os.tmpdir()) && path.basename(STORE).startsWith('groups-thumbs-test-')) rmSync(STORE, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.log(`  - ${f}`); process.exit(1); }
process.exit(0);
