/**
 * Screenshots of the Ephelion challenge pages (/ephelion, later /ephelion/record) for a review page: phone (390 px) and
 * desktop (1440 px), against this checkout's production build started here with the voice test switch, the stub
 * ElevenLabs and a throwaway in-memory database (no production anything). One ready-made reading is made through the
 * stub first, so a card has an AI reading to play.
 *   npx next build && tsx scripts/ephelion-screens.ts --url=http://127.0.0.1:3079 --out=/path
 * Run it with the worktree's .env.local moved aside (the server must not read production settings).
 */
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startStub } from './lib/elevenlabs-stub';

const ROOT = path.resolve(import.meta.dirname, '..');
const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const url = arg('url');
const out = arg('out');
// --only=passage: only the passage flow (2026-11-27), so its two conversions fit the day's limit.
// --only=paid: only the paid flow (Nate, 2026-12-04), with paying switched on for this local copy (VOICE_TEST_PAID).
// --only=topup: the top-up's states at phone width (2026-12-06), paying on for this local copy too.
// --only=phase2: a take recorded and entered, then the storyboard over it (Phase 2, 2026-12-10).
// --only=partb: a take of The natural way of things recorded and entered, then Part B on it at 390 px by touch (2026-12-11).
const only = arg('only');
const SIZES = [[390, 844], [1440, 900]] as const;
if (!url || !out || !/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw new Error('--url=http://127.0.0.1:<port> and --out are required');
if (existsSync(path.join(ROOT, '.env.local'))) throw new Error('move .env.local aside first: the server must not read production settings');
mkdirSync(out, { recursive: true });
const PORT = Number(new URL(url).port);
// A page's link preview as Farcaster and X read it (2026-12-16): its status, and the Open Graph, X and Farcaster tags.
async function previewOf(pathname: string) {
  const r = await fetch(`${url}${pathname}`, { headers: { 'user-agent': 'facebookexternalhit/1.1' } });
  const html = await r.text();
  const meta = (attr: string, v: string) => new RegExp(`<meta[^>]*${attr}="${v.replace(/[:]/g, '\\$&')}"[^>]*content="([^"]*)"`).exec(html)?.[1] ?? null;
  const fc = meta('name', 'fc:miniapp');
  const parsed = fc ? (JSON.parse(fc.replace(/&quot;/g, '"').replace(/&amp;/g, '&')) as { imageUrl?: string; button?: { title?: string; action?: { url?: string } } }) : null;
  return { status: r.status, title: /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? null, ogImage: meta('property', 'og:image'), ogW: meta('property', 'og:image:width'), ogH: meta('property', 'og:image:height'), xCard: meta('name', 'twitter:card'), xImage: meta('name', 'twitter:image'), fcImage: parsed?.imageUrl ?? null, fcButton: parsed?.button?.title ?? null, fcUrl: parsed?.button?.action?.url ?? null };
}
// A published take's or storyboard's video (2026-12-15): wait until its Download button shows, then tap it as a phone
// does and read the file back with the bundled ffmpeg: its streams, size and length.
async function videoCheck(page: import('playwright-core').Page, scope: string, log: Record<string, unknown>, tag: string) {
  const box = page.locator(`${scope} [data-slot="video-download"]`);
  await box.waitFor({ timeout: 30_000 }).catch(() => (log[`${tag}Box`] = 'no download box'));
  log[`${tag}First`] = await box.getAttribute('data-state').catch(() => null);
  const t0 = Date.now();
  await box.locator('a[download]').waitFor({ timeout: 240_000 }).catch(() => (log[`${tag}Ready`] = 'not ready in 4 minutes'));
  log[`${tag}ReadyAfter`] = `${Math.round((Date.now() - t0) / 1000)} s`;
  log[`${tag}Text`] = await box.innerText().catch(() => '');
  await box.scrollIntoViewIfNeeded().catch(() => {});
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }).catch(() => null), box.locator('a[download]').tap().catch(() => null)]);
  if (!dl) return void (log[`${tag}Download`] = 'no download');
  const file = path.join(os.tmpdir(), `screens-${tag}-${Date.now()}.mp4`);
  await dl.saveAs(file);
  const { execFileSync } = await import('node:child_process');
  let info = '';
  try { execFileSync(path.join(ROOT, 'node_modules/ffmpeg-static/ffmpeg'), ['-hide_banner', '-i', file], { stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { info = String((e as { stderr?: Buffer }).stderr ?? ''); }
  log[`${tag}Download`] = { name: dl.suggestedFilename(), bytes: statSync(file).size, streams: info.split('\n').filter((l) => /Duration|Stream/.test(l)).map((l) => l.trim().slice(0, 110)) };
  // A frame from the middle, to look at: the picture, a subtitle, the label.
  const still = path.join(path.dirname(file), `screens-${tag}-frame.png`);
  try { execFileSync(path.join(ROOT, 'node_modules/ffmpeg-static/ffmpeg'), ['-v', 'error', '-y', '-ss', '1.5', '-i', file, '-frames:v', '1', still]); log[`${tag}Frame`] = still; } catch { /* none */ }
  try { execFileSync(path.join(ROOT, 'node_modules/ffmpeg-static/ffmpeg'), ['-v', 'error', '-y', '-sseof', '-1.5', '-i', file, '-frames:v', '1', still.replace('frame', 'credit')]); log[`${tag}Credit`] = still.replace('frame', 'credit'); } catch { /* none */ }
}
const NATE = 6786;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^(\d{4}|NEXT)_.*\.sql$/.test(f)).sort()) await pg.exec(readFileSync(path.join(ROOT, 'supabase/migrations', f), 'utf8'));
// The ready pictures (Nate, 2026-12-02): every version id in take-pictures.ts, as published pictures of Lord Ephelion
// here, their bytes the real published files (read once from the public picture host, served to the route from a
// folder: VOICE_TEST_PICTURE_DIR), each linked 'uses' to a stand-in sheet of him whose front is the clean-shaven face.
const PIC_DIR = mkdtempSync(path.join(os.tmpdir(), 'ephelion-screens-pics-'));
{
  const { createHash } = await import('node:crypto');
  const { writeFileSync } = await import('node:fs');
  const ids = [...readFileSync(path.join(ROOT, 'src/lib/voice/take-pictures.ts'), 'utf8').matchAll(/'([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})'/g)].map((m) => m[1]);
  const FILES: Record<string, string> = {
    '6e971900-b014-4a3b-9d3b-91a4609f4935': '3bd1688e62cf6433c763e84955e0d791', 'ede704e0-9d1e-44bc-b51b-fbb78740cae7': 'e88a11cd3b74084e39c9825c095c930c',
    '4c6ef8cf-4322-4447-9edf-e8e557d0f33c': 'b2a641ab16acd023b13b6a575903ec86', '0c840caa-c9ae-488d-aebd-f8b31624e027': '9b6aedcafaf9fbc8cd3a24c2e2864c83',
    '7e62ff23-f601-42a4-a3c6-fd0ccae18761': '6560767b1c5c3735558d80902b8b3425', '4fb6bf5d-ee5a-45d2-b3b3-aee6113e2a0f': '90b626857d6842fd72b7541d86d9d310',
    'b403ac5f-9572-4bb7-abc0-136cf2e5735f': '9a62a37330b1b5ed3942d1a570d4a564', '2e1d067d-58bc-4858-9988-da0c9b407bd4': '486e1b761d9e06815727de0783766e7a',
  };
  const get = async (name: string) => {
    const u = `https://pictures.snowmoon.party/images/readers/${name}.jpg`;
    const b = Buffer.from(await (await fetch(u)).arrayBuffer());
    writeFileSync(path.join(PIC_DIR, `${name}.jpg`), b);
    return { url: u, sha256: createHash('sha256').update(b).digest('hex') };
  };
  await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
  const front = await get('7711f664ea3e06c07bdbec2d5b30f225');
  const eph = (await pg.query<{ id: string }>(`insert into studio.entities (work_id, kind, name) values ('snowmoon', 'character', 'Lord Ephelion') returning id`)).rows[0].id;
  const sheet = (await pg.query<{ id: string }>(`insert into studio.elements (work_id, element_type, created_by_fid, entity_id, status) values ('snowmoon', 'design', ${NATE}, $1, 'published') returning id`, [eph])).rows[0].id;
  // The sheet "Describe your own" is pinned to (FREE_SCENE_SHEET in take-pictures.ts), by its id.
  const pinned = readFileSync(path.join(ROOT, 'src/lib/voice/take-pictures.ts'), 'utf8').match(/FREE_SCENE_SHEET = '([0-9a-f-]{36})'/)![1];
  const sheetV = (await pg.query<{ id: string }>(`insert into studio.element_versions (id, element_id, version_no, body) values ($3, $1, 1, $2) returning id`, [sheet, JSON.stringify({ title: 'Lord Ephelion, on camera', text: 'Lord Ephelion.', samples: [], views: { front }, by_name: 'naaate', by_name_source: 'farcaster' }), pinned])).rows[0].id;
  for (const id of ids.filter((x) => FILES[x])) {
    const f = await get(FILES[id]);
    const e = (await pg.query<{ id: string }>(`insert into studio.elements (work_id, element_type, created_by_fid, status) values ('snowmoon', 'image', ${NATE}, 'published') returning id`)).rows[0].id;
    await pg.query(`insert into studio.element_versions (id, element_id, version_no, body, asset_url, asset_sha256) values ($1, $2, 1, '{}', $3, $4)`, [id, e, f.url, f.sha256]);
    await pg.query(`insert into studio.links (from_version_id, to_version_id, kind) values ($1, $2, 'uses')`, [id, sheetV]);
  }
}
// The free try up front (Nate, 2026-12-04): a Bluesky person whose check failed (kept, as production kept wearelum's),
// a Farcaster account that passed, and one that passed and has used its free try.
const PASSING = 4242, USED = 4244;
const BSKY_DID = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa';
await pg.exec(`insert into studio.check_decisions (network, account, threshold, passed) values ('farcaster', '${PASSING}', 'neynar-score>=0.7', true), ('farcaster', '${USED}', 'neynar-score>=0.7', true), ('bluesky', '${BSKY_DID}', 'age30d+5posts30d', false)`);
const bskyId = (await pg.query<{ id: number }>(`insert into studio.social_accounts (kind, subject, handle) values ('bluesky', '${BSKY_DID}', 'failing.bsky.social') returning id::int as id`)).rows[0].id;
const FAILING = -(1_000_000_000 + bskyId);
await pg.exec(`select studio.use_voice_free_try(${USED}, 'whole')`);
// The paid flow (--only=paid): a Farcaster account below the check with a linked wallet holding $2.00, and a Bluesky
// person below the check whose own wallet holds $0.50 (short of a generation), signed in alongside later.
const PAYERS = [4246, 4247] as const; // one per size, so each starts from $2.00 with nothing bought
// --only=gate (2026-12-06): one account with a paid generation (PAYERS[0]'s linked wallet), one the check can't answer for.
const GATE_PAID = PAYERS[0];
const GATE_UNKNOWN = 4250;
const BSKY2_DID = 'did:plc:cccccccccccccccccccccccc';
await pg.exec(`insert into studio.check_decisions (network, account, threshold, passed) values ('farcaster', '${PAYERS[0]}', 'neynar-score>=0.7', false), ('farcaster', '${PAYERS[1]}', 'neynar-score>=0.7', false), ('bluesky', '${BSKY2_DID}', 'age30d+5posts30d', false)`);
const bsky2Id = (await pg.query<{ id: number }>(`insert into studio.social_accounts (kind, subject, handle) values ('bluesky', '${BSKY2_DID}', 'payer.bsky.social') returning id::int as id`)).rows[0].id;
const BSKY2 = -(1_000_000_000 + bsky2Id);
const walletWith = async (address: string, usd: number) => {
  const id = (await pg.query<{ id: number }>(`insert into studio.wallet_accounts (address) values ($1) returning id::int as id`, [address])).rows[0].id;
  await pg.query(`insert into studio.wallet_payments (tx_hash, account_id, chain_id, token, amount, usd, block_number) values ($1, $2, 8453, 'USDC', $3, $4, 1)`, [`0x${id.toString(16).padStart(64, '0')}`, id, Math.round(usd * 1e6), usd]);
  return id;
};
const BSKY2_WALLET = '0x00000000000000000000000000000000000000e2';
for (const [i, fid] of PAYERS.entries()) {
  const acct = await walletWith(`0x00000000000000000000000000000000000000e${i + 3}`, 2);
  await pg.query(`insert into studio.wallet_links (account_id, fid, how) values ($1, $2, 'signed')`, [acct, fid]);
}
const bsky2Acct = await walletWith(BSKY2_WALLET, 0.5);
const TICKET_SECRET = 'ephelion-screens-wallet-secret-0123456789';
const pgServer = new PGLiteSocketServer({ db: pg, port: 54387, host: '127.0.0.1' });
await pgServer.start();
const stub = await startStub(54397, { bytesPerSecond: 16500 });
const STORE = mkdtempSync(path.join(os.tmpdir(), 'ephelion-screens-'));
if (only === 'partb') {
  const { cpSync, mkdirSync: mk } = await import('node:fs');
  const lib = path.join(ROOT, 'images-out/part-b-libraries/library');
  mk(path.join(STORE, 'voice-library/part-b'), { recursive: true });
  for (const f of readdirSync(lib)) cpSync(path.join(lib, f), path.join(STORE, 'voice-library/part-b', f));
}
const env = {
  PATH: process.env.PATH ?? '',
  HOME: process.env.HOME ?? '',
  NODE_ENV: 'production',
  STUDIO_DATABASE_URL: 'postgres://studio_writer@127.0.0.1:54387/postgres',
  VOICE_TEST_ON: '1',
  VOICE_TEST_PICTURE_DIR: PIC_DIR,
  // GPT Image for the free picture (a stand-in card here): a country OpenAI serves, as the local runs set it.
  CLOSED_MODELS_TEST_COUNTRY: 'FR',
  VOICE_TEST_FID: `${NATE},${PASSING},${USED},${FAILING},${PAYERS.join(',')},${BSKY2},${GATE_UNKNOWN}`,
  ...(only === 'paid' || only === 'topup' || only === 'gate' ? { VOICE_TEST_PAID: '1', IMAGES_TICKET_SECRET: TICKET_SECRET } : {}),
  ...(only === 'partb' ? { VOICE_TEST_PART_B_LATEST: '1' } : {}),
  VOICE_TEST_STORE: STORE,
  // Videos (2026-12-15): the server fetches the take's local public files from itself.
  VOICE_TEST_BASE_URL: url,
  ELEVENLABS_BASE_URL: 'http://127.0.0.1:54397',
  VOICE_TICKET_SECRET: 'ephelion-screens-secret-0123456789',
} as NodeJS.ProcessEnv;
const server = spawn(path.join(ROOT, 'node_modules/.bin/next'), ['start', '-p', String(PORT), '-H', '127.0.0.1'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
const log: string[] = [];
server.stdout.on('data', (d: Buffer) => log.push(String(d)));
server.stderr.on('data', (d: Buffer) => log.push(String(d)));
try {
  for (let i = 0; ; i++) {
    if (await fetch(`${url}/api/version`).then((r) => r.ok, () => false)) break;
    if (i > 120) throw new Error(`the server didn't start: ${log.join('').slice(-800)}`);
    await sleep(500);
  }
  const api = (p: string, init: RequestInit = {}) => fetch(`${url}/api/voice/${p}`, { ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer voice-test-${NATE}` } });
  const st = (await (await api('status')).json()) as { consent: { sha256: string }; speeches: { id: string }[]; choices: { presetId: string; candidate: number }[] };
  await api('consent', { method: 'POST', body: JSON.stringify({ sha256: st.consent.sha256 }) });
  const made = await api('reading', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ speechId: st.speeches[0].id, presetId: st.choices[0].presetId, candidate: st.choices[0].candidate }) });
  console.log('reading for the first speech:', made.status);
  const sm = await api('samples', { method: 'POST' });
  console.log('voice samples made:', sm.status, JSON.stringify(((await sm.json()) as { made?: number }).made));

  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const shots: string[] = [];
  for (const [w, h] of (only ? [] : SIZES)) {
    const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h } });
    await ctx.addInitScript((fid) => {
      localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `voice-test-${fid}`, fid, username: 'naaate', exp: Math.floor(Date.now() / 1000) + 86400 }));
      localStorage.setItem('snowmoon.intro-seen', 'v2');
    }, NATE);
    await ctx.route('**/api/chat/status', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${url}/ephelion`);
    await page.locator('.eph-card').first().waitFor({ timeout: 30_000 });
    await page.waitForTimeout(800);
    // The top picture fully loaded first (it's about 1 MB), so the crop is what's shot.
    await page.waitForFunction(() => { const i = document.querySelector('.eph-image img') as HTMLImageElement | null; return !!i && i.complete && i.naturalWidth > 0; }, null, { timeout: 30_000 }).catch(() => console.log(w, 'the top picture did NOT load'));
    const name = (s: string) => path.join(out, `${s}-${w}.png`);
    await page.screenshot({ path: name('01-landing'), fullPage: w === 390 });
    if (w === 390) { await page.screenshot({ path: name('00-landing-first-screen') }); shots.push(name('00-landing-first-screen')); }
    shots.push(name('01-landing'));
    await page.locator('.eph-link').first().click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: name('02-learn-more'), fullPage: w === 390 });
    shots.push(name('02-learn-more'));
    // The buttons: equal, on one line each.
    const sizes = await page.locator('.eph-two > *').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }));
    console.log(w, 'buttons', JSON.stringify(sizes), errors.length ? `page errors: ${errors.join(' | ')}` : 'no page errors');
    const panes = await page.evaluate(() => { const l = document.querySelector('.eph-left')!.getBoundingClientRect(); const r = document.querySelector('.eph-right')!.getBoundingClientRect(); return { page: Math.round(document.querySelector('.eph-wrap')!.getBoundingClientRect().width), twoPanes: Math.abs(l.top - r.top) < 2 && r.left > l.right - 1 }; });
    console.log(w, 'panes', JSON.stringify(panes));
    const top = await page.evaluate(() => { const i = document.querySelector('.eph-image')!.getBoundingClientRect(); const k = document.querySelector('.eph-hero-text > .eph-up')!.getBoundingClientRect(); const h = document.querySelector('.eph-hero-text > h1')!.getBoundingClientRect(); return { imageTop: Math.round(i.top), labelTop: Math.round(k.top), titleBottom: Math.round(h.bottom), imageBottom: Math.round(i.bottom) }; });
    console.log(w, 'hero', JSON.stringify(top));
    // The first card's AI reading plays (the drafts route serves a shared reading). Learn more shut first.
    await page.locator('.eph-link').first().click();
    await page.waitForTimeout(300);
    // The cards open with the words (Garance, 2026-11-29): the first lines, then "Read the whole speech"; the AI reading
    // is the small link under them.
    const card = page.locator('.eph-card').first();
    const words = await page.locator('.eph-card').evaluateAll((els) => els.map((e) => ({ lines: Math.round((e.querySelector('.eph-words') as HTMLElement).getBoundingClientRect().height / parseFloat(getComputedStyle(e.querySelector('.eph-words')!).lineHeight)), more: !!e.querySelector('.eph-read'), hear: e.querySelector('.eph-hear-link')?.textContent ?? e.querySelector('.eph-hear')?.textContent ?? null })));
    console.log(w, 'cards', JSON.stringify(words));
    await card.scrollIntoViewIfNeeded();
    await card.screenshot({ path: name('05-card') });
    shots.push(name('05-card'));
    if (await card.locator('.eph-read').count()) {
      await card.locator('.eph-read').click();
      await page.waitForTimeout(300);
      await card.screenshot({ path: name('06-card-whole-speech') });
      shots.push(name('06-card-whole-speech'));
      await card.locator('.eph-read').click();
    }
    const hear = card.locator('.eph-hear-link');
    if (await hear.count()) {
      await hear.click();
      await card.locator('audio').waitFor({ timeout: 15_000 }).then(() => console.log(w, 'reading plays: audio element shown'), () => console.log(w, 'reading did NOT load'));
      await page.waitForTimeout(300);
      await card.screenshot({ path: name('07-card-hearing') });
      shots.push(name('07-card-hearing'));
    }
    // Desktop with the assistant panel closed: the page gets the room for two panes.
    const close = page.locator('button[aria-label="Close the assistant"]');
    if (w === 1440 && (await close.count())) {
      await close.first().click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: name('03-landing-panel-closed') });
      shots.push(name('03-landing-panel-closed'));
      await page.locator('.eph-link').first().click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: name('04-learn-more-panel-closed') });
      shots.push(name('04-learn-more-panel-closed'));
      const two = await page.locator('.eph-two > *').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
      const img = await page.locator('.eph-image').evaluate((e) => Math.round(e.getBoundingClientRect().bottom));
      const btn = await page.locator('.eph-two').evaluate((e) => Math.round(e.getBoundingClientRect().bottom));
      console.log('panel closed: buttons', JSON.stringify(two), 'image bottom', img, 'buttons bottom', btn);
    }
    await ctx.close();
  }

  // Full screen (Nate, 2026-11-26): desktop only. At 1440, off and on; at 390, absent.
  for (const [w, h] of (only ? [] : SIZES)) {
    const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h } });
    await ctx.addInitScript((fid) => {
      localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `voice-test-${fid}`, fid, username: 'naaate', exp: Math.floor(Date.now() / 1000) + 86400 }));
      localStorage.setItem('snowmoon.intro-seen', 'v2');
    }, NATE);
    await ctx.route('**/api/chat/status', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
    const page = await ctx.newPage();
    const name = (s: string) => path.join(out, `${s}-${w}.png`);
    await page.goto(`${url}/ephelion`);
    await page.locator('.eph-card').first().waitFor({ timeout: 30_000 });
    await page.waitForTimeout(500);
    const visible = await page.locator('.focus-toggle').isVisible();
    if (w === 390) {
      console.log('390 full-screen icon visible:', visible);
      await page.screenshot({ path: name('30-no-fullscreen-icon-on-phone') });
      shots.push(name('30-no-fullscreen-icon-on-phone'));
    } else {
      await page.screenshot({ path: name('30-fullscreen-off') });
      shots.push(name('30-fullscreen-off'));
      await page.locator('.focus-toggle').click();
      await page.waitForTimeout(600);
      const st = await page.evaluate(() => ({ rail: document.querySelector('.shell')!.classList.contains('rail-collapsed'), panel: !!document.querySelector('.panel'), stored: localStorage.getItem('snowmoon.focus') }));
      await page.screenshot({ path: name('31-fullscreen-on') });
      shots.push(name('31-fullscreen-on'));
      await page.reload();
      await page.locator('.eph-card').first().waitFor({ timeout: 30_000 });
      const after = await page.evaluate(() => ({ rail: document.querySelector('.shell')!.classList.contains('rail-collapsed'), panel: !!document.querySelector('.panel') }));
      await page.locator('.focus-toggle').click();
      await page.waitForTimeout(400);
      const back = await page.evaluate(() => ({ rail: document.querySelector('.shell')!.classList.contains('rail-collapsed'), panel: !!document.querySelector('.panel'), stored: localStorage.getItem('snowmoon.focus') }));
      console.log('1440 full screen: on', JSON.stringify(st), 'after reload', JSON.stringify(after), 'off again', JSON.stringify(back));
    }
    await ctx.close();
  }

  // The four-step recorder (PR 2): every step, phone and desktop (the site's menus and the assistant are hidden there).
  // Also the way to Phase 2's storyboard (--only=phase2): a take entered here, then its board.
  for (const [w, h] of (only && only !== 'phase2' && only !== 'partb' ? [] : only === 'partb' ? [[390, 844] as const] : SIZES)) {
    const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h }, permissions: ['microphone'], hasTouch: only === 'partb' });
    await ctx.addInitScript((fid) => {
      localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `voice-test-${fid}`, fid, username: 'naaate', exp: Math.floor(Date.now() / 1000) + 86400 }));
      localStorage.setItem('snowmoon.intro-seen', 'v2');
    }, NATE);
    await ctx.route('**/api/chat/status', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const name = (s: string) => path.join(out, `${s}-${w}.png`);
    const shot = async (s: string, full = false) => {
      await page.waitForTimeout(400);
      await page.screenshot({ path: name(s), fullPage: full });
      shots.push(name(s));
    };
    await page.goto(`${url}/ephelion/record`);
    await page.locator('button[data-step="1"]').waitFor({ timeout: 30_000 });
    await shot('10-rec-speech-list');
    await (only === 'partb' ? page.locator('button[data-speech="last-five-years-v3"]').first() : page.locator('button[data-speech]').nth(1)).click();
    await shot('11-rec-speech-detail');
    await page.getByRole('button', { name: 'Use this speech' }).click();
    await page.locator('[data-voice]').first().click();
    await shot('12-rec-voice');
    await page.getByRole('button', { name: 'Next: record' }).click();
    const agree = page.getByRole('button', { name: 'I agree' });
    if (await agree.count()) {
      await shot('13-rec-consent', w === 390);
      await agree.click();
    }
    await page.getByRole('button', { name: 'Start recording' }).waitFor({ timeout: 30_000 });
    await shot('14-rec-record-ready');
    await page.getByRole('button', { name: 'Start recording' }).click();
    await page.locator('.er-badge-count').waitFor({ timeout: 5_000 });
    await shot('15-rec-countdown');
    await page.locator('.er-badge-rec').waitFor({ timeout: 10_000 });
    await page.waitForTimeout(2600);
    await shot('16-rec-recording');
    await page.locator('.er-script').dispatchEvent('wheel');
    await shot('17-rec-paused');
    await page.getByRole('button', { name: 'Resume' }).click();
    await page.getByRole('button', { name: 'Stop' }).first().click();
    await page.getByRole('button', { name: 'Next: listen' }).waitFor({ timeout: 30_000 });
    await page.getByText(/saved on this|Saved on this/).first().waitFor({ timeout: 10_000 }).catch(() => {});
    await shot('18-rec-stopped');
    await page.getByRole('button', { name: 'Next: listen' }).click();
    await page.locator('.er-take').waitFor({ timeout: 15_000 });
    await shot('19-rec-listen', w === 390);
    await page.locator('.er-tick input[type="checkbox"]').check();
    await page.getByRole('button', { name: /^Make it his voice/ }).click();
    await page.locator('.er-converted').waitFor({ timeout: 60_000 });
    await page.locator('[data-slot="take-label"]').first().waitFor({ timeout: 30_000 }).catch(() => {});
    await shot('20-rec-converted', w === 390);
    // Entering the take (PR 6): choose a ready picture, make the free one, enter, the take's page and its Share card.
    await page.locator('.er-entry').scrollIntoViewIfNeeded();
    await shot('22-entry-choose', w === 390);
    await page.locator('.er-pic', { hasText: 'In his study' }).first().click();
    await page.locator('[data-slot="framing"]').waitFor({ timeout: 10_000 }).catch(() => console.log(w, 'no framing row'));
    await shot('23-entry-chosen', w === 390);
    // "How close?" (Nate, 2026-12-02): the wide study shot.
    await page.locator('[data-slot="framing"] .er-pic', { hasText: 'Wide' }).first().click().catch(() => console.log(w, 'no Wide framing'));
    await page.waitForTimeout(300);
    await shot('23b-entry-framing-wide', w === 390);
    await page.getByRole('tab', { name: 'Describe your own' }).click();
    if (await page.locator('#er-scene').count()) {
      await page.locator('#er-scene').fill('A grey overcoat, on a windy rooftop at night');
      await page.getByRole('button', { name: /^Make the picture/ }).click();
      await page.getByText(/^Made\. It’s in the preview/).waitFor({ timeout: 30_000 }).catch(() => {});
    }
    await shot('24-entry-describe-own', w === 390);
    await page.getByRole('tab', { name: 'Choose a ready picture' }).click();
    await page.locator('.er-pic', { hasText: 'Giving a speech' }).first().click();
    await page.getByRole('button', { name: /^(Enter the challenge|Publish your take)$/ }).click();
    const askOrDone = await Promise.race([
      page.getByRole('button', { name: 'Enter this one instead' }).waitFor({ timeout: 20_000 }).then(() => 'ask'),
      page.locator('.er-entered').waitFor({ timeout: 20_000 }).then(() => 'done'),
    ]).catch(() => 'none');
    if (askOrDone === 'ask') {
      await shot('25-entry-ask-replace', w === 390);
      await page.getByRole('button', { name: 'Enter this one instead' }).click();
    }
    await page.locator('.er-entered').waitFor({ timeout: 20_000 });
    await shot('26-entered', w === 390);
    // Takes have no video (Nate, 2026-12-16): only a published Part B storyboard's is checked, below.
    const href = await page.getByRole('link', { name: 'Share it' }).getAttribute('href');
    await page.goto(`${url}${href}`);
    await page.locator('.eph-take').waitFor({ timeout: 20_000 });
    await shot('27-take-page', w === 390);
    // Part B (2026-12-11, --only=partb): the take above stands in for the team's chosen one (VOICE_TEST_PART_B_LATEST).
    // The three steps at 390 px by touch (CDP touch events, as a phone's finger).
    if (only === 'partb') {
      const cdp = await ctx.newCDPSession(page);
      const finger = async (from: [number, number], to: [number, number], hold?: () => Promise<void>) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1] }] });
        for (let k = 1; k <= 12; k++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from[0] + ((to[0] - from[0]) * k) / 12, y: from[1] + ((to[1] - from[1]) * k) / 12 }] });
          await page.waitForTimeout(25);
        }
        if (hold) await hold();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(300);
      };
      const log: Record<string, unknown> = {};
      const marks = async () => (await page.locator('.pb-shotmark:not(.pb-shotmark-first)').allInnerTexts()).map((x) => x.trim());
      // Part A's winning take as a fourth choice (Nate, 2026-12-15): it only exists in production, so a copy of the take
      // above stands in for it (VOICE_TEST_PART_B_LATEST picks the newest take of its speech, the book's c13-b64), with
      // the winner's title, its first two transcript sentences and its performer's name.
      {
        const [src] = (await pg.query<{ id: string; draft_id: string }>(`select id, draft_id from studio.voice_publications where kind = 'take' and speech_id = 'last-five-years-v3' and taken_down_at is null order by published_at desc limit 1`)).rows;
        const nd = (await pg.query<{ id: string }>(`insert into studio.voice_drafts select (jsonb_populate_record(null::studio.voice_drafts, to_jsonb(d) || jsonb_build_object('id', gen_random_uuid(), 'fid', 755466, 'speech_id', 'ephelion-c13-b64'))).* from studio.voice_drafts d where id = $1 returning id`, [src.draft_id])).rows[0].id;
        await pg.query(`insert into studio.voice_publications select (jsonb_populate_record(null::studio.voice_publications, to_jsonb(p) || jsonb_build_object('id', gen_random_uuid(), 'draft_id', $2::uuid, 'fid', 755466, 'speech_id', 'ephelion-c13-b64',
          'recipe', p.recipe || jsonb_build_object('speech', (p.recipe->'speech') || '{"id":"ephelion-c13-b64","title":"The Dead Hand of Egalitarianism, and the Path of Strength"}'::jsonb,
            'performer', '{"name":"andryaoe.eth"}'::jsonb, 'spoken', (p.recipe->'spoken') || '{"kind":"improvised","sentences":[{"n":0,"text":"The dead hand of egalitarianism and the path of strength."},{"n":1,"text":"All humans are equal, the schools, the posters, the songs, and everything else in Veridia is telling you."}]}'::jsonb)))).* from studio.voice_publications p where id = $1`, [src.id, nd]);
      }
      // The Speech and Setting steps (2026-12-12): listen, choose a speech, then a setting.
      await page.goto(`${url}/storyboard/part-b`);
      await page.locator('[data-speech-card]').first().waitFor({ timeout: 60_000 });
      // Part B's bounty (2026-12-16): its box on the Speech step.
      log.bountyBox = await page.locator('[data-slot="part-b-bounty"]').first().innerText().catch(() => 'no box');
      log.bountyLink = await page.locator('[data-slot="part-b-bounty"] a').first().getAttribute('href').catch(() => null);
      await page.locator('[data-slot="part-b-bounty"]').first().scrollIntoViewIfNeeded().catch(() => {});
      await shot('pb-07-bounty-speech-step');
      await page.evaluate(() => window.scrollTo(0, 0));
      log.speeches = await page.locator('[data-speech-card]').evaluateAll((els) => els.map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()));
      log.stepsBefore = await page.locator('.pb-step').evaluateAll((els) => els.map((e) => `${e.textContent?.trim()}${(e as HTMLButtonElement).disabled ? ' (off)' : ''}`));
      await page.locator('[data-speech-card="last-five-years-v3"] .pb-listen').tap();
      await page.waitForTimeout(800);
      log.listening = await page.evaluate(`(() => { const a = document.querySelector('audio[hidden]'); return { playing: !a.paused, t: Math.round(a.currentTime * 10) / 10 }; })()`);
      await shot('pb-08-speech');
      await page.locator('[data-speech-card="last-five-years-v3"] .pb-pickcard-main').tap();
      await page.locator('[data-scene-card]').first().waitFor({ timeout: 30_000 });
      await page.waitForTimeout(800);
      log.settings = await page.locator('[data-scene-card]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-scene-card')}:${(e.querySelector('img') as HTMLImageElement | null)?.naturalWidth ?? 0}`));
      await page.locator('[data-scene-card="crowd"]').scrollIntoViewIfNeeded();
      await shot('pb-09b-setting-crowd');
      await page.locator('[data-scene-card="study"]').scrollIntoViewIfNeeded();
      await shot('pb-09-setting');
      await page.locator('[data-scene-card="crowd"]').tap();
      await page.locator('.pb-script').waitFor({ timeout: 30_000 });
      await shot('pb-10-step1-start');
      // Step 1: tap three words, then tap the middle cut to take it out, then "Cut" while the take plays.
      const words = page.locator('.pb-script-word');
      log.words = await words.count();
      for (const k of [4, 11, 18]) await words.nth(k).tap();
      log.afterThreeWords = await marks();
      await page.locator('.pb-shotmark:not(.pb-shotmark-first)').nth(1).tap();
      log.afterRemovingOne = await marks();
      await page.evaluate(`(() => { const a = document.querySelector('audio.pb-audio'); a.currentTime = 1.2; return a.play(); })()`).catch(() => {});
      await page.waitForTimeout(400);
      await page.getByRole('button', { name: 'Cut', exact: true }).tap();
      await page.evaluate(`document.querySelector('audio.pb-audio').pause()`);
      log.afterCutButton = await marks();
      await shot('pb-11-step1-cuts');
      // Step 2: fill the slots by tapping pictures (each tap moves on to the next empty slot), leave the last one empty.
      await page.getByRole('button', { name: /^Next: Pictures/ }).tap();
      await page.locator('.pb-slots').waitFor();
      const slots = await page.locator('.pb-slot').count();
      log.slots = slots;
      const tiles = page.locator('.pb-tile');
      for (const k of [0, 3, 13].slice(0, Math.max(0, slots - 1))) {
        await tiles.nth(k).scrollIntoViewIfNeeded();
        await tiles.nth(k).tap();
        await page.waitForTimeout(200);
      }
      await page.locator('.pb-slots').scrollIntoViewIfNeeded();
      log.emptyLine = await page.locator('[role="status"].pb-small').first().innerText();
      log.emptyMarked = await page.locator('.pb-slot-empty').count();
      await shot('pb-12-step2-one-empty');
      // The picture bar scrolled right over the bottom bar: the bottom bar's buttons stay on top and tappable.
      await page.evaluate(`(() => { const bar = document.querySelector('.pb-pickbar'); const save = document.querySelector('.pb-save'); window.scrollBy(0, bar.getBoundingClientRect().top - save.getBoundingClientRect().top + 10); })()`);
      await page.waitForTimeout(400);
      log.bottomBarOnTop = await page.evaluate(`(() => { const out = []; for (const b of document.querySelectorAll('.pb-save button')) { const r = b.getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); out.push((b.textContent || '').trim() + ': ' + (el && (el === b || b.contains(el)) ? 'on top' : 'covered by ' + (el ? el.className : 'nothing'))); } return out; })()`);
      await shot('pb-12c-step2-pickbar-under-bottom-bar');
      await page.evaluate('window.scrollTo(0, 0)');
      // Reorder: drag slot 1's picture onto slot 3 (the cuts stay).
      const picks = async () => (await page.locator('.pb-slot').evaluateAll((els) => els.map((e) => e.querySelector('img')?.getAttribute('alt') ?? '(empty)')));
      log.beforeReorder = await picks();
      // Swipe the row of slots back to the start first, as a person would (it had moved to the empty slot).
      await page.locator('.pb-slot').nth(0).tap();
      await page.waitForTimeout(900);
      console.log('partb: slot boxes', JSON.stringify(await page.locator('.pb-slot').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().x)))));
      const s1 = (await page.locator('.pb-slot img').nth(0).boundingBox())!;
      const s3 = (await page.locator('.pb-slot').nth(2).boundingBox())!;
      await finger([s1.x + s1.width / 2, s1.y + s1.height / 2], [Math.min(s3.x + s3.width / 2, 380), s3.y + 40], async () => { await shot('pb-12b-step2-dragging'); log.underFinger = await page.evaluate(`(() => { const r = document.querySelectorAll('.pb-slot img')[0].getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return el ? el.className : null; })()`); });
      log.afterReorder = await picks();
      // Fill the empty one.
      await page.locator('.pb-slot-empty').first().tap();
      await tiles.nth(6).scrollIntoViewIfNeeded();
      await tiles.nth(6).tap();
      log.emptyAfterFill = await page.locator('.pb-slot-empty').count();
      await page.locator('.pb-slots').scrollIntoViewIfNeeded();
      await shot('pb-13-step2-filled');
      // Step 3: stretch the first cut by finger, play this shot, save, enter, withdraw, enter again.
      await page.getByRole('button', { name: /^Next: Fine-tune/ }).tap();
      await page.locator('.pb-strip').waitFor();
      // The strip follows the audio while it plays.
      const scrollAt = async () => (await page.locator('.pb-strip-wrap').evaluate((el) => Math.round(el.scrollLeft))) as number;
      const before0 = await scrollAt();
      await page.evaluate(`(() => { const a = document.querySelector('audio.pb-audio'); a.currentTime = 0; return a.play(); })()`).catch(() => {});
      await page.waitForTimeout(2200);
      const during = await scrollAt();
      await page.evaluate(`document.querySelector('audio.pb-audio').pause()`);
      log.followsAudio = { before: before0, whilePlaying: during, playhead: await page.evaluate(`Math.round(document.querySelector('audio.pb-audio').currentTime * 100) / 100`) };
      await page.locator('.pb-mini').scrollIntoViewIfNeeded();
      await shot('pb-13b-step3-following');
      // The overview bar: a finger dragged along it moves the strip.
      await page.locator('.pb-mini').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(400);
      const mini = (await page.locator('.pb-mini').boundingBox())!;
      log.underMini = await page.evaluate(`(() => { const r = document.querySelector('.pb-mini').getBoundingClientRect(); const el = document.elementFromPoint(r.x + 20, r.y + r.height / 2); return el ? el.className : null; })()`);
      await finger([mini.x + 20, mini.y + mini.height / 2], [mini.x + mini.width - 20, mini.y + mini.height / 2]);
      log.overviewDrag = { after: await scrollAt() };
      await finger([mini.x + mini.width - 20, mini.y + mini.height / 2], [mini.x + 10, mini.y + mini.height / 2]);
      log.overviewBack = { after: await scrollAt() };
      await page.locator('.pb-cut').first().evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
      await page.waitForTimeout(300);
      const cut = (await page.locator('.pb-cut').first().boundingBox())!;
      log.cutBefore = await page.locator('.pb-cut').first().getAttribute('aria-label');
      await finger([cut.x + cut.width / 2, cut.y + 30], [cut.x + cut.width / 2 + 70, cut.y + 30], async () => { await shot('pb-14-step3-stretch'); });
      log.cutAfter = await page.locator('.pb-cut').first().getAttribute('aria-label');
      await page.locator('.pb-band').nth(1).evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
      await page.locator('.pb-band').nth(1).tap();
      const start = Number(((await page.locator('.pb-band').nth(1).getAttribute('aria-label')) ?? '').match(/(\d+):(\d+\.\d) to/)?.slice(1).reduce((m, x, k) => (k === 0 ? Number(x) * 60 : m + Number(x)), 0));
      await page.getByRole('button', { name: 'Play this shot' }).tap();
      await page.waitForTimeout(400);
      log.playThisShot = { ...(await page.evaluate(`(() => { const a = document.querySelector('audio.pb-audio'); return { t: Math.round(a.currentTime * 100) / 100, paused: a.paused }; })()`)) as object, shotStart: start };
      await page.evaluate(`document.querySelector('audio.pb-audio').pause()`);
      await page.getByRole('button', { name: 'Save', exact: true }).tap();
      await page.getByRole('button', { name: /^Saved \(v/ }).waitFor({ timeout: 15_000 }).catch(() => (log.saved = 'not saved'));
      // Publish (Nate, 2026-12-15; Enter before): the card, the page's link, Share; then the page itself, signed out, by
      // touch: it plays, the pictures change with the take, each picture's recipe; then Unpublish takes it down.
      page.on('dialog', (dl) => void dl.accept());
      const pubBtn = page.getByRole('button', { name: /^Publish version/ });
      await pubBtn.scrollIntoViewIfNeeded();
      log.publishIntro = await page.locator('[data-slot="part-b-publish"] p.pb-small').first().innerText().catch(() => '');
      await shot('pb-15-publish-card');
      await pubBtn.tap();
      await page.getByText(/is published\./).waitFor({ timeout: 15_000 }).catch(() => (log.published = 'not published'));
      log.publishedLine = await page.locator('[data-slot="part-b-publish"] .pb-note').innerText().catch(() => '');
      const href = (await page.locator('[data-slot="part-b-publish"] .pb-note a').getAttribute('href').catch(() => null)) ?? '';
      log.href = href;
      log.share = await page.locator('[data-slot="share-take"] a, [data-slot="share-take"] button').allInnerTexts().catch(() => []);
      await page.locator('[data-slot="part-b-publish"]').scrollIntoViewIfNeeded();
      await shot('pb-16-published-card');
      log.publishCardBounty = await page.locator('[data-slot="part-b-publish"] [data-slot="part-b-bounty"]').innerText().catch(() => 'no box');
      await page.locator('[data-slot="part-b-publish"] [data-slot="part-b-bounty"]').scrollIntoViewIfNeeded().catch(() => {});
      await shot('pb-16c-publish-bounty');
      // The previews (2026-12-16): Part B and /ephelion carry Part B's share; a published storyboard and a take keep their own.
      log.previewPartB = await previewOf('/storyboard/part-b');
      log.previewEphelion = await previewOf('/ephelion');
      log.previewStoryboard = await previewOf(href);
      // "Published storyboards" (2026-12-17): the new one on the Speech step (signed in), filtered by speech; signed out
      // on /storyboard/part-b; and on /ephelion.
      {
        const sid = href.split('/').pop()!;
        await page.goto(`${url}/storyboard/part-b`);
        const pl = page.locator('[data-slot="published-storyboards"]');
        await pl.locator(`[data-storyboard="${sid}"]`).waitFor({ timeout: 30_000 }).catch(() => (log.listSignedIn = 'not listed'));
        log.listHead = await pl.locator('h2').innerText().catch(() => '');
        log.listFilters = await pl.locator('.pbl-filter button').allInnerTexts().catch(() => []);
        log.listFirst = await pl.locator('.pbl-card').first().innerText().catch(() => '');
        await pl.scrollIntoViewIfNeeded().catch(() => {});
        await shot('pb-16g-published-list');
        const other = pl.locator('.pbl-filter button').nth(2);
        if (await other.count()) {
          await other.tap();
          await page.waitForTimeout(1500);
          log.listFiltered = { pressed: await other.innerText(), hasNew: await pl.locator(`[data-storyboard="${sid}"]`).count(), note: await pl.locator('.pbl-note').innerText().catch(() => '') };
        }
        const so2 = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h }, hasTouch: true });
        await so2.addInitScript(() => localStorage.setItem('snowmoon.intro-seen', 'v2'));
        const sp2 = await so2.newPage();
        await sp2.goto(`${url}/storyboard/part-b`);
        await sp2.locator(`[data-slot="published-storyboards"] [data-storyboard="${sid}"]`).waitFor({ timeout: 30_000 }).catch(() => (log.listSignedOut = 'not listed signed out'));
        log.listSignedOutCount = await sp2.locator('[data-slot="published-storyboards"] .pbl-card').count();
        await sp2.locator('[data-slot="published-storyboards"]').scrollIntoViewIfNeeded().catch(() => {});
        await sp2.screenshot({ path: name('pb-16h-published-list-signed-out') });
        shots.push(name('pb-16h-published-list-signed-out'));
        await so2.close();
        await page.goto(`${url}/ephelion`);
        await page.locator(`[data-slot="published-storyboards"] [data-storyboard="${sid}"]`).waitFor({ timeout: 30_000 }).catch(() => (log.listEphelion = 'not listed on /ephelion'));
        await page.locator('[data-slot="published-storyboards"]').scrollIntoViewIfNeeded().catch(() => {});
        await shot('pb-16i-published-list-ephelion');
        await page.goto(`${url}/storyboard/part-b`);
        await page.locator('[data-speech-card]').first().waitFor({ timeout: 30_000 });
        await page.locator('[data-speech-card="last-five-years-v3"] .pb-pickcard-main').tap();
        await page.locator('[data-scene-card]').first().waitFor({ timeout: 30_000 });
        await page.locator('.pb-step', { hasText: 'Fine-tune' }).first().tap();
        await page.locator('[data-slot="part-b-publish"]').waitFor({ timeout: 30_000 }).catch(() => (log.backToPublish = 'no publish card'));
      }
      // The audit's redesign (2026-12-17, branch home-made-redesign): signed out, by touch at 390, then at 1440 with the
      // rail: the home page's "Now open" and "Just made", "Everything made" (/made) and its filter, the menu; and the small
      // fixes' pages (/ephelion signed out, /challenges, /references?show=moments).
      {
        const sid = href.split('/').pop()!;
        for (const [mw, mh, touch] of [[390, 844, true], [1440, 900, false]] as const) {
          const mc = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: mw, height: mh }, hasTouch: touch });
          await mc.addInitScript(() => localStorage.setItem('snowmoon.intro-seen', 'v2'));
          const mp = await mc.newPage();
          const mname = (x: string) => path.join(out, `${x}-${mw}.png`);
          const snap = async (x: string, full = false) => { await mp.screenshot({ path: mname(x), fullPage: full }); shots.push(mname(x)); };
          const tap = (l: import('playwright-core').Locator) => (touch ? l.tap() : l.click());
          await mp.goto(`${url}/`);
          const r: Record<string, unknown> = {};
          r.nowOpen = await mp.locator('[data-slot="now-open"]').innerText().catch(() => 'none');
          r.justMade = await mp.locator('[data-slot="just-made"] .made-item').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-kind')}: ${(e.querySelector('.made-title') as HTMLElement | null)?.innerText ?? ''}`));
          r.panelOpenAtLoad = await mp.locator('.panel').isVisible().catch(() => false);
          r.doRows = await mp.locator('.home-do-list .home-do-name').allInnerTexts().catch(() => []);
          await snap('md-01-home', true);
          await mp.locator('[data-slot="now-open"]').scrollIntoViewIfNeeded().catch(() => {});
          await snap('md-02-home-now-open');
          await tap(mp.locator('[data-slot="everything-made"]'));
          await mp.waitForURL(/\/made$/, { timeout: 30_000 }).catch(() => (r.toMade = 'Everything made did not open /made'));
          r.chips = await mp.locator('.made-chip').allInnerTexts();
          r.madeAll = await mp.locator('.made-grid .made-item').evaluateAll((els) => els.map((e) => e.getAttribute('data-kind')));
          await snap('md-03-made', true);
          await tap(mp.locator('.made-chip[data-kind="take"]'));
          await mp.waitForURL(/kind=take/, { timeout: 30_000 }).catch(() => (r.takes = 'the Takes chip did not filter'));
          r.madeTakes = await mp.locator('.made-grid .made-item').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-kind')}: ${(e.querySelector('.made-title') as HTMLElement | null)?.innerText ?? ''} · ${(e.querySelector('.made-meta') as HTMLElement | null)?.innerText ?? ''}`));
          await snap('md-04-made-takes');
          await tap(mp.locator('.made-chip[data-kind="storyboard"]'));
          await mp.waitForURL(/kind=storyboard/, { timeout: 30_000 }).catch(() => {});
          r.madeStoryboards = await mp.locator(`.made-grid a[href="/ephelion/storyboard/${sid}"]`).count();
          await snap('md-05-made-storyboards');
          // The AI label's ⓘ, by focus (its tip), on the first tile.
          await mp.locator('.made-item .ai-tag').first().focus().catch(() => {});
          r.aiTip = await mp.locator('.made-item .ai-tag .sr-only').first().innerText().catch(() => '');
          await snap('md-06-made-ai-tip');
          if (touch) {
            await tap(mp.locator('button.topbar-icon[aria-label="Menu"]'));
            await mp.locator('.menu-sheet').waitFor({ timeout: 10_000 }).catch(() => (r.menu = 'no menu'));
            r.menuItems = await mp.locator('.menu-sheet a').allInnerTexts().catch(() => []);
            await snap('md-07-menu', false);
            await mp.keyboard.press('Escape').catch(() => {});
          } else {
            r.railItems = await mp.locator('.rail a').allInnerTexts().catch(() => []);
            await mp.goto(`${url}/made`);
            await snap('md-07-rail-made');
          }
          for (const [x, pth] of [['md-08-ephelion-signed-out', '/ephelion'], ['md-09-challenges', '/challenges'], ['md-10-moments', '/references?show=moments'], ['md-11-challenge-rules', '/challenge/rules']] as const) {
            await mp.goto(`${url}${pth}`);
            await mp.waitForTimeout(1500);
            await snap(x, true);
          }
          r.ephelionSignedOut = await (async () => { await mp.goto(`${url}/ephelion`); await mp.waitForTimeout(2000); return mp.locator('main').innerText().catch(() => ''); })();
          r.challenges = await (async () => { await mp.goto(`${url}/challenges`); return mp.locator('.challenges-list').innerText().catch(() => ''); })();
          log[`made${mw}`] = r;
          await mc.close();
        }
      }
      // Its video (2026-12-15): made after publishing, downloaded on the phone.
      await videoCheck(page, '[data-slot="part-b-publish"]', log, 'partb');
      await shot('pb-16b-video-ready');
      // The big button (2026-12-16): its first state was "making" (log.partbFirst); on the earlier steps too.
      await page.locator('.pb-step', { hasText: 'Pictures' }).first().tap();
      await page.locator('[data-slot="board-video"] [data-slot="video-download"][data-state="ready"]').waitFor({ timeout: 30_000 }).catch(() => (log.boardVideo = 'no button on the Pictures step'));
      log.boardVideoText = await page.locator('[data-slot="board-video"]').innerText().catch(() => '');
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot('pb-16d-video-on-step4');
      await page.locator('.pb-step', { hasText: 'Fine-tune' }).first().tap();
      // A phone whose share sheet takes a file: "Save or share the video" hands the sheet an MP4 (the sheet itself is
      // the phone's; here navigator.share is stood in and records what it was given). Its maker on its public page.
      {
        const ph = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
        // The bundler names functions with a __name helper the page doesn't have (as check:miniapp notes): define it first.
        await ph.addInitScript('window.__name = (f) => f');
        await ph.addInitScript((fid) => {
          localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `voice-test-${fid}`, fid, username: 'naaate', exp: Math.floor(Date.now() / 1000) + 86400 }));
          localStorage.setItem('snowmoon.intro-seen', 'v2');
          // A phone: its pointer is coarse (headless Chromium says fine), its share sheet takes files.
          const mm = window.matchMedia.bind(window);
          window.matchMedia = (q: string) => (q === '(pointer: coarse)' ? ({ matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false } as MediaQueryList) : mm(q));
          try {
            Object.defineProperty(Navigator.prototype, 'canShare', { value: () => true, configurable: true, writable: true });
            Object.defineProperty(Navigator.prototype, 'share', { value: async (d: { files: File[] }) => { (window as unknown as { __shared: unknown }).__shared = d.files.map((f) => ({ name: f.name, type: f.type, size: f.size })); }, configurable: true, writable: true });
          } catch (e) {
            (window as unknown as { __initErr: string }).__initErr = String(e);
          }
        }, NATE);
        await ph.route('**/api/chat/status', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
        const pp = await ph.newPage();
        await pp.goto(`${url}${href}`);
        const box = pp.locator('[data-slot="video-download"][data-state="ready"]');
        await box.waitFor({ timeout: 60_000 }).catch(() => (log.shareBox = 'no button for its maker'));
        log.shareWay = await box.getAttribute('data-way').catch(() => null);
        log.shareSeen = await pp.evaluate(() => ({ coarse: window.matchMedia('(pointer: coarse)').matches, canShare: typeof navigator.canShare, err: (window as unknown as { __initErr?: string }).__initErr ?? null }));
        log.shareText = await box.innerText().catch(() => '');
        await box.scrollIntoViewIfNeeded().catch(() => {});
        await pp.screenshot({ path: name('pb-16e-share-sheet-button') });
        shots.push(name('pb-16e-share-sheet-button'));
        await box.locator('button').tap({ timeout: 10_000 }).catch(() => (log.shareTap = 'no share button to tap'));
        await pp.waitForFunction(() => !!(window as unknown as { __shared?: unknown }).__shared, null, { timeout: 30_000 }).catch(() => (log.shared = 'the share sheet was not given a file'));
        log.sharedFiles = await pp.evaluate(() => (window as unknown as { __shared?: unknown }).__shared ?? null);
        await ph.close();
        // Signed out, the same page shows no video button (it is its maker's).
        const so = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true });
        const sp = await so.newPage();
        await sp.goto(`${url}${href}`);
        await sp.waitForTimeout(3000);
        log.signedOutVideoButton = await sp.locator('[data-slot="video-download"]').count();
        await so.close();
      }
      // Inside the Farcaster app (the stand-in client, as check:miniapp frames the site): "Open the video" asks the app
      // to open the video's address in the phone's browser.
      {
        const { build } = await import('esbuild');
        const bundle = (await build({ entryPoints: [path.join(ROOT, 'scripts/miniapp-host/host.ts')], bundle: true, format: 'iife', write: false, logLevel: 'error' })).outputFiles[0].text;
        const HOST = 'http://localhost:3199/';
        // Chrome blocks a page framing localhost unless allowed (as check:miniapp launches it): a browser of its own.
        const fb = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessForNavigations'] });
        const fc = await fb.newContext({ viewport: { width: 480, height: 760 }, hasTouch: true });
        const fp = await fc.newPage();
        await fp.addInitScript('window.__name = (f) => f');
        await fp.route(HOST + '**', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><body style="margin:0"><script>${bundle.replace(/<\/script>/g, '<\\/script>')}</script></body>` }));
        // A Quick Auth token shaped as Farcaster's (the SDK reads its expiry), as check:miniapp makes it.
        const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
        const TOKEN = `${b64({ alg: 'EdDSA', typ: 'JWT' })}.${b64({ sub: NATE, exp: 4102444800, iss: 'https://auth.farcaster.xyz', aud: new URL(url).hostname })}.c2ln`;
        await fp.route('https://auth.farcaster.xyz/**', (r) => r.fulfill({ json: new URL(r.request().url()).pathname.includes('nonce') ? { nonce: 'checknonce1' } : { token: TOKEN } }));
        // Inside the app the site signs in with Quick Auth, which this stand-in can't give the local server: the video
        // route's answer for its maker is stood in (its real address, "mine").
        const real = (await (await fetch(`${url}/api/voice/video?kind=part-b&id=${href.split('/').pop()}`)).json()) as { url: string };
        await fp.route(/\/api\/voice\/video\?/, (r) => r.fulfill({ json: { url: real.url, mine: true } }));
        await fp.goto(`${HOST}?url=${encodeURIComponent(`${url}${href}`)}`);
        let frame: import('playwright-core').Frame | undefined;
        for (let k = 0; k < 100 && !frame; k++) { frame = fp.frames().find((x) => x !== fp.mainFrame() && x.url().startsWith(url)); if (!frame) await fp.waitForTimeout(100); }
        if (!frame) log.appFrame = 'the site never loaded in the stand-in client';
        const fbox = (frame ?? fp.mainFrame()).locator('[data-slot="video-download"][data-state="ready"]');
        await fbox.waitFor({ timeout: 60_000 }).catch(() => (log.appBox = 'no button in the app'));
        log.appWay = await fbox.getAttribute('data-way').catch(() => null);
        log.appInMiniApp = await (frame ?? fp.mainFrame()).evaluate(() => document.querySelector('[data-slot="video-download"]')?.getAttribute('data-state') ?? 'no panel').catch((e) => String(e).slice(0, 80));
        log.appText = await fbox.innerText().catch(() => '');
        await fbox.scrollIntoViewIfNeeded().catch(() => {});
        await fp.screenshot({ path: name('pb-16f-farcaster-app') });
        shots.push(name('pb-16f-farcaster-app'));
        await fbox.locator('button').tap({ timeout: 10_000 }).catch(() => (log.appTap = 'no button to tap in the app'));
        await fp.waitForTimeout(800);
        log.appOpened = (await fp.evaluate(() => (window as unknown as { __host: { other: string[] } }).__host.other)).filter((x) => x.startsWith('openUrl:'));
        log.appRealUrl = real.url;
        await fc.close();
        await fb.close();
      }
      {
        const so = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h }, hasTouch: true });
        await so.addInitScript(() => localStorage.setItem('snowmoon.intro-seen', 'v2'));
        await so.route('**/api/chat/status', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
        const sp = await so.newPage();
        const soErrors: string[] = [];
        sp.on('pageerror', (e) => soErrors.push(String(e)));
        await sp.goto(`${url}${href}`);
        await sp.locator('[data-slot="part-b-published"]').waitFor({ timeout: 30_000 }).catch(() => (log.page = 'no published page'));
        log.pageHead = await sp.locator('[data-slot="part-b-published"] .pb-kicker, [data-slot="part-b-published"] h1, [data-slot="part-b-published"] .pb-meta').allInnerTexts();
        log.pageMeta = await sp.evaluate(() => ({ og: document.querySelector('meta[property="og:image"]')?.getAttribute('content'), title: document.title, fc: !!document.querySelector('meta[name="fc:miniapp"]'), x: document.querySelector('meta[name="twitter:image"]')?.getAttribute('content') }));
        await sp.waitForTimeout(800);
        await sp.screenshot({ path: name('pb-17-public-page') });
        shots.push(name('pb-17-public-page'));
        const before = await sp.locator('.pbp-stage img.pbp-on').getAttribute('src');
        await sp.locator('[data-slot="part-b-play"]').tap();
        await sp.waitForTimeout(1500);
        // Tap the bar near the end: the picture there shows.
        const bar = await sp.locator('.pbp-bar').boundingBox();
        if (bar) await sp.touchscreen.tap(bar.x + bar.width * 0.95, bar.y + bar.height / 2);
        await sp.waitForTimeout(600);
        log.playing = await sp.evaluate(() => { const a = document.querySelector('[data-slot="part-b-player"] audio') as HTMLAudioElement; return { t: Math.round(a.currentTime * 10) / 10, paused: a.paused }; });
        log.pictureChanged = before !== (await sp.locator('.pbp-stage img.pbp-on').getAttribute('src'));
        log.said = await sp.locator('.pbp-said').innerText();
        await sp.screenshot({ path: name('pb-18-public-playing') });
        shots.push(name('pb-18-public-playing'));
        await sp.locator('[data-slot="part-b-play"]').tap();
        log.lines = await sp.locator('[data-slot="part-b-published"] > p.pb-small').allInnerTexts();
        log.pictures = await sp.locator('[data-slot="part-b-pictures"] li').count();
        log.recipes = await sp.locator('[data-slot="part-b-pictures"] a', { hasText: 'Recipe' }).count();
        await sp.locator('[data-slot="part-b-pictures"]').scrollIntoViewIfNeeded();
        await sp.screenshot({ path: name('pb-19-public-pictures') });
        shots.push(name('pb-19-public-pictures'));
        // Unpublished from the board: the page is gone for everyone.
        await page.getByRole('button', { name: 'Unpublish' }).tap();
        await page.getByText(/^It is unpublished\./).waitFor({ timeout: 15_000 }).catch(() => (log.unpublished = 'not unpublished'));
        await shot('pb-20-unpublished');
        const gone = await sp.goto(`${url}${href}`);
        log.afterUnpublish = { status: gone?.status(), page: await sp.locator('[data-slot="part-b-published"]').count() };
        log.videoAfterUnpublish = (await fetch(`${url}/api/voice/video?kind=part-b&id=${href.split('/').pop()}`)).status;
        log.publicErrors = soErrors.length ? soErrors.join(' | ') : 'none';
        await so.close();
      }
      // Part A's winning take (2026-12-15): its card on the Speech step, then its board on the study: the study's shots of
      // him only, no cutaways.
      await page.goto(`${url}/storyboard/part-b`);
      await page.locator('[data-speech-card="dead-hand-winner"]').waitFor({ timeout: 30_000 }).catch(() => (log.winnerCard = 'no card'));
      log.cards = await page.locator('[data-speech-card]').evaluateAll((els) => els.map((e) => e.getAttribute('data-speech-card')));
      log.winnerCardText = await page.locator('[data-speech-card="dead-hand-winner"]').innerText().catch(() => '');
      await page.locator('[data-speech-card="dead-hand-winner"]').scrollIntoViewIfNeeded();
      await shot('pb-25-winner-card');
      await page.locator('[data-speech-card="dead-hand-winner"] .pb-pickcard-main').tap();
      await page.locator('[data-scene-card="study"]').waitFor({ timeout: 30_000 });
      await page.locator('[data-scene-card="study"]').tap();
      await page.locator('.pb-script').waitFor({ timeout: 30_000 }).catch(() => (log.winnerBoard = 'no board'));
      await page.getByRole('button', { name: /^Next: Pictures/ }).tap();
      await page.waitForTimeout(800);
      log.winnerTiles = await page.locator('.pb-tile').count();
      log.winnerLibrary = await page.evaluate(async (fid) => {
        const out: Record<string, unknown> = {};
        for (const sc of ['study', 'commercial', 'crowd']) {
          const r = await fetch(`/api/voice/part-b?speech=dead-hand-winner&scene=${sc}`, { headers: { authorization: `Bearer voice-test-${fid}` } });
          const j = (await r.json()) as { library?: { kind: string }[]; take?: { title: string } };
          out[sc] = { status: r.status, pictures: j.library?.length, cutaways: j.library?.filter((x) => x.kind === 'cutaway').length, title: j.take?.title };
        }
        return out;
      }, NATE);
      await shot('pb-26-winner-pictures');
      // The link from /ephelion (Nate, 2026-12-13), tapped: it opens Part B on the Speech step.
      await page.goto(`${url}/ephelion`);
      const pbLink = page.locator('[data-slot="part-b-link"]');
      await pbLink.waitFor({ timeout: 30_000 });
      await pbLink.scrollIntoViewIfNeeded();
      log.ephelionLink = await pbLink.innerText();
      log.ephelionBounty = await page.locator('[data-slot="part-b-bounty"]').innerText().catch(() => 'no box');
      await page.locator('[data-slot="part-b-bounty"]').scrollIntoViewIfNeeded().catch(() => {});
      await shot('pb-21b-ephelion-bounty');
      await pbLink.scrollIntoViewIfNeeded();
      await shot('pb-21-ephelion-link');
      await pbLink.locator('a').tap();
      await page.locator('[data-speech-card]').first().waitFor({ timeout: 30_000 }).catch(() => (log.linkOpened = 'Part B did not open'));
      log.linkLanded = new URL(page.url()).pathname;
      await shot('pb-22-from-link');
      for (const [k, v] of Object.entries(log)) console.log(`partb: ${k}`, JSON.stringify(v));
      console.log('partb', errors.length ? `page errors: ${errors.join(' | ')}` : 'no page errors');
      await ctx.close();
      // Signed out (Nate, 2026-12-13): the sign-in prompt, not "not found"; signing in, in the page, leaves them on Part B.
      // A person who is neither admin nor tester (PASSING) signs in, as the Farcaster sign-in does (saveWebSession).
      {
        const so = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h }, hasTouch: true });
        await so.addInitScript(() => localStorage.setItem('snowmoon.intro-seen', 'v2'));
        await so.route('**/api/chat/status', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
        const sp = await so.newPage();
        const soErrors: string[] = [];
        sp.on('pageerror', (e) => soErrors.push(String(e)));
        const soLog: Record<string, unknown> = {};
        const soShot = async (s: string) => { await sp.waitForTimeout(400); await sp.screenshot({ path: name(s) }); shots.push(name(s)); };
        await sp.goto(`${url}/storyboard/part-b`);
        const prompt = sp.locator('[data-slot="part-b-signin"]');
        await prompt.waitFor({ timeout: 30_000 }).catch(() => (soLog.prompt = 'no sign-in prompt'));
        soLog.promptText = await prompt.locator('h1, p.pb-kicker, p.pb-small').allInnerTexts().catch(() => []);
        soLog.buttons = await prompt.locator('.signin-choice-btn').allInnerTexts().catch(() => []);
        soLog.notFound = await sp.getByText(/could not be found|404/i).count();
        await soShot('pb-23-signed-out');
        await sp.goto(`${url}/ephelion`);
        await sp.locator('.vr-signin').waitFor({ timeout: 30_000 }).catch(() => (soLog.ephelion = 'no sign-in'));
        soLog.ephelionSignedOutHasLink = await sp.locator('[data-slot="part-b-link"]').count();
        await sp.goto(`${url}/storyboard/part-b`);
        await prompt.waitFor({ timeout: 30_000 });
        await sp.evaluate((fid) => {
          localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `voice-test-${fid}`, fid, username: 'tester', exp: Math.floor(Date.now() / 1000) + 86400 }));
          window.dispatchEvent(new Event('snowmoon:signin'));
        }, PASSING);
        await sp.locator('[data-speech-card]').first().waitFor({ timeout: 30_000 }).catch(() => (soLog.afterSignIn = 'Part B did not open'));
        soLog.afterSignInPath = new URL(sp.url()).pathname;
        soLog.afterSignInCards = await sp.locator('[data-speech-card]').count();
        await soShot('pb-24-signed-in-in-place');
        for (const [k, v] of Object.entries(soLog)) console.log(`partb signed out: ${k}`, JSON.stringify(v));
        console.log('partb signed out', soErrors.length ? `page errors: ${soErrors.join(' | ')}` : 'no page errors');
        await so.close();
      }
      continue;
    }
    // Phase 2 (2026-12-10, --only=phase2): the take's maker storyboards it: the link, the board, move, retime, play.
    if (only === 'phase2') {
      const sb = page.getByRole('link', { name: 'Storyboard this take' });
      await sb.waitFor({ timeout: 15_000 });
      await sb.scrollIntoViewIfNeeded();
      await shot('p2-01-take-storyboard-link');
      await sb.click();
      await page.locator('.vb-move').waitFor({ timeout: 60_000 });
      // The stub's take is one short sentence (one shot): two cuts at word ends, saved as the person would, so there
      // are shots to move and a cut to retime.
      {
        const draftId = new URL(page.url()).pathname.split('/').pop()!;
        const auth = { authorization: `Bearer voice-test-${NATE}` };
        const g = (await (await fetch(`${url}/api/voice/boards?draft=${draftId}`, { headers: auth })).json()) as { draft: { timeline: { seconds: number; words: { end: number }[] } }; board: { shots: unknown[] } };
        const ends = g.draft.timeline.words.map((x) => x.end).filter((e) => e > 0.4 && e < g.draft.timeline.seconds - 0.4);
        const cuts = [ends[Math.floor(ends.length / 3)], ends[Math.floor((2 * ends.length) / 3)]].filter((c, i, a) => c !== undefined && a.indexOf(c) === i);
        const r = await fetch(`${url}/api/voice/boards`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ draftId, cuts, shots: g.board.shots }) });
        console.log(w, 'phase2: cuts', JSON.stringify(cuts), 'saved', r.status, 'words', g.draft.timeline.words.length);
        await page.reload();
        await page.locator('.vb-move').waitFor({ timeout: 60_000 });
      }
      await shot('p2-02-board-top');
      await page.locator('#vb-strip-h').scrollIntoViewIfNeeded();
      await shot('p2-03-cuts');
      const head = async () => (await page.locator('.vb-shot-head').innerText()).replace(/\s+/g, ' ');
      await page.locator('.vb-move').scrollIntoViewIfNeeded();
      const before = await head();
      await shot('p2-04-shot-1');
      await page.getByRole('button', { name: 'Move later' }).click();
      const moved = await head();
      await shot('p2-05-moved-later');
      await page.getByRole('button', { name: 'End a word later' }).click();
      const later = await head();
      await shot('p2-06-ended-a-word-later');
      console.log(w, 'phase2:', JSON.stringify({ before, moved, later }));
      if (w === 390) {
        await page.locator('.vb-cutlist-mid').first().scrollIntoViewIfNeeded().catch(() => console.log(w, 'phase2: no mid-sentence cut shown'));
        await shot('p2-07-phone-mid-cut');
      }
      await page.getByRole('button', { name: /^Save/ }).first().click();
      await page.getByRole('button', { name: /Saved \(version 1\)/ }).first().waitFor({ timeout: 15_000 }).catch(() => console.log(w, 'phase2: no "Saved (version 1)"'));
      await page.locator('#vb-play-h').scrollIntoViewIfNeeded();
      await page.locator('audio.vr-audio').waitFor({ timeout: 30_000 });
      await page.evaluate(`(async () => { const a = document.querySelector('audio.vr-audio'); a.muted = true; a.currentTime = Math.min(5, a.duration || 5); await a.play().catch(() => {}); })()`);
      await page.waitForTimeout(1200);
      await shot('p2-08-play-through');
      console.log(w, 'phase2 playing:', await page.locator('.vb-playing').innerText());
      console.log(w, 'phase2', errors.length ? `page errors: ${errors.join(' | ')}` : 'no page errors');
      await ctx.close();
      continue;
    }
    console.log(w, 'take page Record your own:', await page.getByRole('link', { name: 'Record your own' }).first().getAttribute('href').catch(() => null));
    const embed = await page.locator('meta[name="fc:miniapp"]').getAttribute('content');
    if (w === 1440 && embed) {
      const e = JSON.parse(embed) as { imageUrl: string; button: { title: string } };
      const card = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
      await card.setContent(`<body style="margin:0;background:#F4F2ED;display:flex;justify-content:center;padding:40px;font-family:Georgia,serif"><div style="width:600px;border:1px solid #DAD6CC;border-radius:8px;overflow:hidden;background:#FBFAF6"><img src="${e.imageUrl.startsWith('/') ? url + e.imageUrl : e.imageUrl}" style="width:100%;aspect-ratio:3/2;object-fit:cover;display:block"><div style="padding:10px 14px;display:flex;justify-content:space-between;align-items:center"><span style="font:12px monospace;color:#6A675F">A cast of this take, as Farcaster shows its embed</span><span style="background:#1D1D1B;color:#F4F2ED;padding:8px 14px;border-radius:3px">${e.button.title}</span></div></div></body>`);
      await card.waitForTimeout(800);
      await card.screenshot({ path: name('28-share-card') });
      shots.push(name('28-share-card'));
      await card.close();
    }
    await page.goto(`${url}/ephelion`);
    await page.locator('.eph-take-row').first().waitFor({ timeout: 20_000 }).catch(() => {});
    await shot('29-landing-with-take', w === 390);
    await page.goto(`${url}/ephelion/record`);
    await page.locator('button[data-step="1"]').waitFor({ timeout: 30_000 });
    console.log(w, 'entry', errors.length ? `page errors: ${errors.join(' | ')}` : 'no page errors');
    console.log(w, 'recorder', errors.length ? `page errors: ${errors.join(' | ')}` : 'no page errors');
    await ctx.close();
  }
  // Recording a passage (Nate, 2026-11-27): choosing one, recording it with the highlight, the take's page and its card.
  for (const [w, h] of (only === 'passage' ? SIZES : [])) {
    const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h }, permissions: ['microphone'] });
    await ctx.addInitScript((fid) => {
      localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `voice-test-${fid}`, fid, username: 'naaate', exp: Math.floor(Date.now() / 1000) + 86400 }));
      localStorage.setItem('snowmoon.intro-seen', 'v2');
    }, NATE);
    await ctx.route('**/api/chat/status', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const name = (s: string) => path.join(out, `${s}-${w}.png`);
    const shot = async (s: string, full = false) => {
      await page.waitForTimeout(400);
      await page.screenshot({ path: name(s), fullPage: full });
      shots.push(name(s));
    };
    await page.goto(`${url}/ephelion/record`);
    await page.locator('button[data-step="1"]').waitFor({ timeout: 30_000 });
    await (only === 'partb' ? page.locator('button[data-speech="last-five-years-v3"]').first() : page.locator('button[data-speech]').nth(1)).click();
    await page.getByRole('button', { name: 'Use this speech' }).click();
    await page.locator('[data-voice]').first().click();
    await page.getByRole('button', { name: 'Next: record' }).click();
    const agree = page.getByRole('button', { name: 'I agree' });
    if (await agree.count()) await agree.click();
    await page.getByRole('button', { name: 'Start recording' }).waitFor({ timeout: 30_000 });
    await page.getByLabel('A passage').check();
    await page.locator('.er-passage-range select').nth(0).selectOption({ value: '1' });
    await page.locator('.er-passage-range select').nth(1).selectOption({ value: '4' });
    await shot('40-passage-choose', w === 390);
    const shown = await page.locator('.er-sent').count();
    await page.getByRole('button', { name: 'Start recording' }).click();
    await page.locator('.er-badge-rec').waitFor({ timeout: 10_000 });
    await page.waitForTimeout(2600);
    await shot('41-passage-recording');
    await page.getByRole('button', { name: 'Stop' }).first().click();
    await page.getByRole('button', { name: 'Next: listen' }).waitFor({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Next: listen' }).click();
    await page.locator('.er-take').waitFor({ timeout: 15_000 });
    await page.locator('.er-tick input[type="checkbox"]').check();
    await page.getByRole('button', { name: /^Make it his voice/ }).click();
    await page.locator('.er-converted').waitFor({ timeout: 60_000 });
    await page.locator('[data-slot="take-label"]').first().waitFor({ timeout: 30_000 }).catch(() => {});
    await shot('42-passage-converted', w === 390);
    await page.locator('.er-entry').scrollIntoViewIfNeeded();
    await page.locator('.er-pic', { hasText: 'Giving a speech' }).first().click();
    await page.getByRole('button', { name: /^(Enter the challenge|Publish your take)$/ }).click();
    const ask = await page.getByRole('button', { name: 'Enter this one instead' }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
    if (ask) await page.getByRole('button', { name: 'Enter this one instead' }).click();
    await page.locator('.er-entered').waitFor({ timeout: 20_000 });
    await shot('43-passage-entered', w === 390);
    const href = await page.getByRole('link', { name: 'Share it' }).getAttribute('href');
    await page.goto(`${url}${href}`);
    await page.locator('.eph-take').waitFor({ timeout: 20_000 });
    await shot('44-passage-take-page', w === 390);
    const title = await page.title();
    await page.goto(`${url}/ephelion`);
    const row = page.locator('.eph-take-row', { hasText: 'Passage: sentences' }).first();
    await row.waitFor({ timeout: 20_000 }).catch(() => {});
    const card = page.locator('.eph-card', { has: row });
    if (await card.count()) {
      await card.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await card.screenshot({ path: name('45-passage-card') });
      shots.push(name('45-passage-card'));
    }
    console.log(w, 'passage: sentences shown', shown, '| page title', JSON.stringify(title), '| card row', await row.textContent().catch(() => null), errors.length ? `| page errors: ${errors.join(' | ')}` : '| no page errors');
    await ctx.close();
  }
  // The three cases, phone and desktop: whether the account has a free try, up front, before a speech is chosen.
  for (const [w, h] of (only ? [] : SIZES)) {
    for (const [who, label] of [[FAILING, 'failing-bluesky'], [PASSING, 'passing'], [USED, 'used']] as const) {
      const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h } });
      await ctx.addInitScript((fid) => {
        if (!sessionStorage.getItem('switched')) localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `voice-test-${fid}`, fid, username: 'tester', exp: Math.floor(Date.now() / 1000) + 86400 }));
        localStorage.setItem('snowmoon.intro-seen', 'v2');
      }, who);
      await ctx.route('**/api/chat/status', (rt) => rt.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(`${url}/ephelion/record`);
      const card = page.locator('[data-slot="eligibility"]');
      await card.waitFor({ timeout: 30_000 }).catch(() => console.log(w, label, 'NO eligibility card'));
      console.log(w, label, 'eligibility:', await card.getAttribute('data-eligible').catch(() => null), '|', ((await card.textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').slice(0, 300), errors.length ? `page errors: ${errors.join(' | ')}` : '');
      await page.screenshot({ path: path.join(out, `50-eligibility-${label}-${w}.png`), fullPage: w === 390 });
      shots.push(path.join(out, `50-eligibility-${label}-${w}.png`));
      if (label === 'failing-bluesky') {
        // Never lose a recording: a take of the first speech on this device under the failing account, then "Use
        // another account", then the passing account signs in: the take is there for it.
        const sid = await page.evaluate(async () => (await (await fetch('/api/voice/status', { headers: { authorization: `Bearer ${JSON.parse(localStorage.getItem('snowmoon.signin')!).token}` } })).json()).speeches[0].id);
        await page.evaluate(async ([fid, speechId]) => {
          const db: IDBDatabase = await new Promise((res, rej) => { const r = indexedDB.open('snowmoon-voice-takes', 1); r.onupgradeneeded = () => r.result.createObjectStore('takes', { keyPath: 'key' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
          const blob = new Blob([new Uint8Array(40_000)], { type: 'audio/webm' });
          await new Promise((res, rej) => { const t = db.transaction('takes', 'readwrite'); t.objectStore('takes').put({ key: `${fid}:${speechId}`, fid, speechId, blob, seconds: 10, type: blob.type, savedAt: Date.now(), sha256: 'a'.repeat(64), passage: null }); t.oncomplete = () => res(null); t.onerror = () => rej(t.error); });
          db.close();
        }, [FAILING, sid] as const);
        await page.reload();
        await card.waitFor({ timeout: 30_000 });
        await page.locator('[data-slot="eligibility"] button', { hasText: 'Use another account' }).click();
        await page.waitForTimeout(800);
        await page.screenshot({ path: path.join(out, `51-switched-signin-${w}.png`), fullPage: w === 390 });
        shots.push(path.join(out, `51-switched-signin-${w}.png`));
        // Signing in as the passing account (the test sign-in stands in for the sign-in buttons).
        await page.evaluate((fid) => { sessionStorage.setItem('switched', '1'); localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `voice-test-${fid}`, fid, username: 'tester', exp: Math.floor(Date.now() / 1000) + 86400 })); }, PASSING);
        await page.reload();
        const carried = await page.locator('[data-slot="carried"]').waitFor({ timeout: 30_000 }).then(() => true, () => false);
        const takeThere = await page.evaluate(async ([fid, speechId]) => {
          const db: IDBDatabase = await new Promise((res, rej) => { const r = indexedDB.open('snowmoon-voice-takes', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
          const got = await new Promise((res) => { const q = db.transaction('takes').objectStore('takes').get(`${fid}:${speechId}`); q.onsuccess = () => res(Boolean(q.result)); q.onerror = () => res(false); });
          db.close();
          return got;
        }, [PASSING, sid] as const);
        console.log(w, 'carried to the passing account:', carried, 'take under it:', takeThere);
        await page.screenshot({ path: path.join(out, `52-carried-${w}.png`), fullPage: w === 390 });
        shots.push(path.join(out, `52-carried-${w}.png`));
      }
      await ctx.close();
    }
  }
  // The paid flow (Nate, 2026-12-04), phone and desktop, each size on its own copy of the accounts' state: a Farcaster
  // account below the check sees Pay with "Use another account" beside it, buys an extra generation ($1.00 from its
  // linked wallet), records, converts, and is offered "Convert it again" ($0.50); a Bluesky person is asked for a wallet
  // first, then, with a wallet signed in alongside that holds $0.50, is offered the top-up.
  if (only === 'paid') {
    process.env.IMAGES_TICKET_SECRET = TICKET_SECRET;
    const { signSession } = await import('../src/lib/wallet/session');
    const walletToken = signSession(bsky2Acct, BSKY2_WALLET)!;
    for (const fid of [...PAYERS, BSKY2]) {
      const r = await fetch(`${url}/api/voice/status`, { headers: { authorization: `Bearer voice-test-${fid}` } });
      const c = ((await r.json()) as { consent: { sha256: string } }).consent;
      await fetch(`${url}/api/voice/consent`, { method: 'POST', headers: { authorization: `Bearer voice-test-${fid}` }, body: JSON.stringify({ sha256: c.sha256 }) });
    }
    for (const [k, [w, h]] of SIZES.entries()) {
      const PAYER = PAYERS[k];
      const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h }, permissions: ['microphone'] });
      await ctx.addInitScript((fid) => {
        localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `voice-test-${fid}`, fid, username: 'payer', exp: Math.floor(Date.now() / 1000) + 86400 }));
        localStorage.setItem('snowmoon.intro-seen', 'v2');
      }, PAYER);
      await ctx.route('**/api/chat/status', (rt) => rt.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      const name = (s: string) => path.join(out, `${s}-${w}.png`);
      const shot = async (s: string, full = w === 390) => {
        await page.waitForTimeout(500);
        await page.screenshot({ path: name(s), fullPage: full });
        shots.push(name(s));
      };
      await page.goto(`${url}/ephelion/record`);
      const card = page.locator('[data-slot="eligibility"]');
      await card.waitFor({ timeout: 30_000 });
      await card.scrollIntoViewIfNeeded();
      console.log(w, 'payer card:', await card.getAttribute('data-eligible'), '|', ((await card.textContent()) ?? '').replace(/\s+/g, ' ').slice(0, 400));
      await shot('60-pay-offered');
      await page.getByRole('button', { name: /^Buy an extra generation/ }).first().click();
      await page.locator('[data-slot="eligibility"][data-eligible="paid"]').waitFor({ timeout: 20_000 }).catch(() => console.log(w, 'NO paid-ready card'));
      await shot('61-paid-ready');
      await page.locator('button[data-speech]').first().click();
      await page.getByRole('button', { name: 'Use this speech' }).click();
      await page.locator('[data-voice]').first().click();
      await page.getByRole('button', { name: 'Next: record' }).click();
      const agree = page.getByRole('button', { name: 'I agree' });
      if (await agree.count()) await agree.click();
      await page.getByRole('button', { name: 'Start recording' }).waitFor({ timeout: 30_000 });
      await page.getByRole('button', { name: 'Start recording' }).click();
      await page.locator('.er-badge-rec').waitFor({ timeout: 10_000 });
      await page.waitForTimeout(2600);
      await page.getByRole('button', { name: 'Stop' }).first().click();
      await page.getByRole('button', { name: 'Next: listen' }).waitFor({ timeout: 30_000 });
      await page.getByRole('button', { name: 'Next: listen' }).click();
      await page.locator('.er-take').waitFor({ timeout: 15_000 });
      await shot('62-paid-before-convert');
      await page.locator('.er-tick input[type="checkbox"]').check();
      await page.getByRole('button', { name: /^Make it his voice/ }).click();
      await page.locator('.er-converted').waitFor({ timeout: 60_000 });
      await shot('63a-paid-converted');
      // "Convert it again" is offered on coming back to a take already converted (as for everyone).
      await page.reload();
      // The page comes back at Record with the take kept on this device: on to Listen.
      await page.locator('button[data-step="4"]:visible').first().click({ timeout: 30_000 }).catch((e) => console.log(w, 'coming back:', String(e).split('\n')[0]));
      const again = page.locator('[data-slot="convert-again"] [data-slot="pay"]');
      await again.waitFor({ timeout: 15_000 }).catch(() => console.log(w, 'NO Convert it again pay panel'));
      await again.scrollIntoViewIfNeeded().catch(() => {});
      await shot('63-convert-again-offered', false);
      if (w === 390) await shot('63b-convert-again-full', true);
      const againBuy = page.getByRole('button', { name: /^Convert it again ·/ });
      if (await againBuy.count()) {
        await againBuy.click();
        await page.waitForTimeout(1500);
        await shot('63c-convert-again-paid');
      } else console.log(w, 'NO paid Convert it again button');
      const debits = (await pg.query<{ item: string; usd: string }>(`select item, usd::text from studio.wallet_debits where person = ${PAYER} order by id`)).rows;
      console.log(w, 'payer charges:', JSON.stringify(debits), errors.length ? `page errors: ${errors.join(' | ')}` : 'no page errors');
      await ctx.close();

      // The Bluesky person: wallet first, then with a wallet alongside that holds $0.50, the top-up.
      const b = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: w, height: h } });
      await b.addInitScript((fid) => {
        localStorage.setItem('snowmoon.social', JSON.stringify({ token: `voice-test-${fid}`, kind: 'bluesky', name: 'payer.bsky.social', exp: Math.floor(Date.now() / 1000) + 86400 }));
        localStorage.setItem('snowmoon.intro-seen', 'v2');
      }, BSKY2);
      await b.route('**/api/chat/status', (rt) => rt.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
      const bp = await b.newPage();
      const berr: string[] = [];
      bp.on('pageerror', (e) => berr.push(String(e)));
      await bp.goto(`${url}/ephelion/record`);
      const bcard = bp.locator('[data-slot="eligibility"]');
      await bcard.waitFor({ timeout: 30_000 }).catch(() => console.log(w, 'bluesky: NO eligibility card'));
      await bcard.scrollIntoViewIfNeeded().catch(() => {});
      console.log(w, 'bluesky card:', await bcard.getAttribute('data-eligible').catch(() => null), '|', ((await bcard.textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').slice(0, 400));
      await bp.waitForTimeout(500);
      await bp.screenshot({ path: name('64-bluesky-wallet-first'), fullPage: w === 390 });
      shots.push(name('64-bluesky-wallet-first'));
      await bp.evaluate(([token, address]) => localStorage.setItem('snowmoon.wallet', JSON.stringify({ token, address, short: `${address.slice(0, 6)}…${address.slice(-4)}`, exp: Math.floor(Date.now() / 1000) + 86400 })), [walletToken, BSKY2_WALLET] as const);
      await bp.reload();
      await bcard.waitFor({ timeout: 30_000 }).catch(() => {});
      await bcard.scrollIntoViewIfNeeded().catch(() => {});
      const buy = bp.getByRole('button', { name: /^Buy an extra generation/ }).first();
      if (await buy.count()) {
        await buy.click();
        await bp.waitForTimeout(1500);
      } else console.log(w, 'bluesky: NO Buy button with the wallet alongside');
      console.log(w, 'bluesky with wallet:', ((await bcard.textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').slice(0, 400), berr.length ? `page errors: ${berr.join(' | ')}` : 'no page errors');
      await bp.screenshot({ path: name('65-bluesky-wallet-alongside-short'), fullPage: w === 390 });
      shots.push(name('65-bluesky-wallet-alongside-short'));
      await b.close();
    }
  }
  // The top-up is never blank (2026-12-06, Nate's phone in MetaMask's browser: a wallet-only sign-in's quote went out
  // without its token, and the panel showed nothing). At phone width, a wallet-only sign-in with $0, a stand-in wallet
  // that can hang, the clock moved past the wallet's time limit, and the quote answered by the server or replaced:
  // every state says something, directly under the button.
  if (only === 'topup') {
    process.env.IMAGES_TICKET_SECRET = TICKET_SECRET;
    const { signSession } = await import('../src/lib/wallet/session');
    const results: string[] = [];
    const verdict = (name: string, ok: boolean, detail = '') => { results.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); };
    const run = async (label: string, opts: { hang?: boolean; quote?: 'real' | 'fail-message' | 'fail-bare' | 'no-payto' | 'slow'; funds?: 'enough' | 'short-usdc' | 'no-usdc' | 'short-gas' | 'check-fails' | 'estimate-fails' }) => {
      const address = `0x${(0xe00 + results.length + Math.floor(Math.random() * 1000)).toString(16).padStart(40, '0')}`;
      const acct = (await pg.query<{ id: number }>(`insert into studio.wallet_accounts (address) values ($1) returning id::int as id`, [address])).rows[0].id;
      const token = signSession(acct, address)!;
      const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 390, height: 844 } });
      // As plain script text: a function would be compiled here with helpers (__name) the page doesn't have.
      await ctx.addInitScript({ content: `
        localStorage.setItem('snowmoon.wallet', JSON.stringify({ token: ${JSON.stringify('TOK')}, address: ${JSON.stringify('ADDR')}, short: ${JSON.stringify('SHORT')}, exp: Math.floor(Date.now() / 1000) + 86400 }));
        localStorage.setItem('snowmoon.intro-seen', 'v2');
        window.__hang = HANG;
        window.ethereum = {
          request: async function (a) {
            var m = a && a.method;
            if (m === 'eth_requestAccounts' || m === 'eth_accounts') return window.__hang ? new Promise(function () {}) : [${JSON.stringify('ADDR')}];
            if (m === 'eth_chainId') return '0x2105';
            if (m === 'wallet_switchEthereumChain') return null;
            // The balance check (2026-12-06): USDC and ETH balances, gas and fees, by window.__funds.
            var f = window.__funds || { usdc: '0x4c4b40', eth: '0x38d7ea4c68000', fail: false };
            if (m === 'eth_call') {
              if (f.fail) throw new Error('rpc down');
              var c = a.params && a.params[0] || {};
              var to = String(c.to || '').toLowerCase();
              if (to === '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913') return '0x' + f.usdc.slice(2).padStart(64, '0');
              if (to === '0x420000000000000000000000000000000000000f') return '0x' + '3b9aca00'.padStart(64, '0');
              throw new Error('eth_call not in this test');
            }
            if (m === 'eth_getBalance') { if (f.fail) throw new Error('rpc down'); return f.eth; }
            if (m === 'eth_estimateGas') {
              // Like Base: estimating a USDC transfer above the wallet's balance reverts (Nate, 2026-12-06).
              var tx = a.params && a.params[0] || {};
              var d = String(tx.data || '');
              if (f.estimateFails) throw new Error('estimate unavailable');
              if (d.slice(0, 10) === '0xa9059cbb' && BigInt('0x' + d.slice(74)) > BigInt(f.usdc)) { var rv = new Error('execution reverted: transfer amount exceeds balance'); rv.code = 3; throw rv; }
              return '0xc350';
            }
            if (m === 'eth_maxPriorityFeePerGas') return '0xf4240';
            if (m === 'eth_gasPrice') return '0x5f5e100';
            if (m === 'eth_blockNumber') return '0x1';
            if (m === 'eth_getBlockByNumber') return { number: '0x1', hash: '0x' + '1'.repeat(64), parentHash: '0x' + '0'.repeat(64), timestamp: '0x0', baseFeePerGas: '0x5f5e100', gasLimit: '0x1c9c380', gasUsed: '0x0', transactions: [] };
            if (m === 'eth_sendTransaction') { window.__asked = true; var err = new Error('User rejected the request.'); err.code = 4001; throw err; }
            throw new Error('not in this test: ' + m);
          },
          on: function () {},
          removeListener: function () {},
        };
      `.replaceAll('"TOK"', JSON.stringify(token)).replaceAll('"ADDR"', JSON.stringify(address)).replaceAll('"SHORT"', JSON.stringify(`${address.slice(0, 6)}…${address.slice(-4)}`)).replace('HANG', String(Boolean(opts.hang))) });
      await ctx.route('**/api/chat/status', (rt) => rt.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
      let release: (() => void) | null = null;
      if (opts.quote === 'fail-message') await ctx.route('**/api/paid/quote**', (rt) => rt.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'A refusal from the server, in words.' }) }));
      if (opts.quote === 'fail-bare') await ctx.route('**/api/paid/quote**', (rt) => rt.fulfill({ status: 502, contentType: 'text/html', body: '<html>Bad gateway</html>' }));
      if (opts.quote === 'no-payto') await ctx.route('**/api/paid/quote**', async (rt) => { const r = await rt.fetch(); const j = await r.json(); await rt.fulfill({ response: r, json: { ...j, payTo: null } }); });
      if (opts.quote === 'slow') await ctx.route('**/api/paid/quote**', async (rt) => { await new Promise<void>((r) => { release = r; }); await rt.continue(); });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.clock.install();
      await page.goto(`${url}/ephelion/record`);
      const buy = page.getByRole('button', { name: /^Buy an extra generation/ }).first();
      await buy.waitFor({ timeout: 30_000 });
      await buy.click();
      const panel = page.locator('[data-slot="top-up"]').first();
      await panel.waitFor({ timeout: 15_000 });
      const status = async () => ((await panel.textContent()) ?? '').replace(/\s+/g, ' ').trim();
      const under = async () => {
        const b = await buy.boundingBox();
        const t = await panel.boundingBox();
        return Boolean(b && t && t.y >= b.y + b.height - 1 && t.y - (b.y + b.height) < 140);
      };
      const shot = async (name: string) => { await page.waitForTimeout(300); await page.screenshot({ path: path.join(out, `${name}-390.png`), fullPage: false }); shots.push(path.join(out, `${name}-390.png`)); };
      await buy.scrollIntoViewIfNeeded();
      if (opts.hang) {
        await page.waitForTimeout(500);
        verdict(`${label}: waiting on the wallet, it says so, under the button`, (await status()).includes('Waiting for your wallet…') && (await under()), await status());
        await shot('70-topup-waiting-wallet');
        await page.clock.fastForward(46_000);
        await page.locator('[data-slot="top-up"][data-phase="stopped"]').waitFor({ timeout: 10_000 }).catch(() => {});
        verdict(`${label}: after 45 seconds, the wallet didn't answer, with Try again`, (await status()).includes('Your wallet didn’t answer. Open it, then try again.') && (await page.locator('[data-slot="top-up-retry"]').count()) === 1, await status());
        await shot('71-topup-wallet-timeout');
        await page.evaluate('window.__hang = false');
        await page.locator('[data-slot="top-up-retry"]').click();
        await page.locator('[data-slot="top-up"][data-phase="ready"]').waitFor({ timeout: 15_000 }).catch(() => {});
        verdict(`${label}: Try again asks the wallet again, and the price comes`, (await status()).includes('This costs $1.00'), await status());
      } else if (opts.quote === 'slow') {
        await page.locator('[data-slot="top-up"][data-phase="quote"]').waitFor({ timeout: 10_000 }).catch(() => {});
        verdict(`${label}: waiting on the price, it says so`, (await status()).includes('Getting the price…') && (await under()), await status());
        await shot('72-topup-getting-price');
        (release as (() => void) | null)?.();
        await page.locator('[data-slot="top-up"][data-phase="ready"]').waitFor({ timeout: 15_000 }).catch(() => {});
      } else {
        await page.locator('[data-slot="top-up"][data-phase="ready"], [data-slot="top-up"][data-phase="stopped"]').first().waitFor({ timeout: 15_000 }).catch(() => {});
        const want = opts.quote === 'fail-message' ? 'A refusal from the server, in words.' : opts.quote === 'fail-bare' || opts.quote === 'no-payto' ? 'Paying isn’t available right now. Try again in a moment.' : 'This costs $1.00. Your balance: $0.00.';
        verdict(`${label}`, (await status()).includes(want) && (await under()), await status());
        await shot({ 'fail-message': '73-topup-quote-failed', 'fail-bare': '74-topup-quote-no-answer', 'no-payto': '75-topup-no-payto', real: '76-topup-ready', slow: '' }[opts.quote ?? 'real']);
      }
      // The price in: the first pay button on screen at 390 px, focus on the panel (2026-12-06).
      if (opts.quote === 'real' && !opts.funds) {
        const pay = page.getByRole('button', { name: /^Pay \$1\.00, what's missing/ });
        const box = await pay.boundingBox();
        const focused = await page.evaluate('document.activeElement && document.activeElement.getAttribute("data-slot")');
        verdict(`${label}: the first pay button is on screen at 390 px, and focus is on the panel`, Boolean(box && box.y >= 0 && box.y + box.height <= 844) && focused === 'top-up', `${box ? Math.round(box.y) : 'none'} / ${focused}`);
        await shot('76b-topup-pay-on-screen');
      }
      // Before the wallet is asked to send: its balances on Base (2026-12-06).
      if (opts.funds) {
        const funds = { enough: { usdc: '0x4c4b40', eth: '0x38d7ea4c68000', fail: false }, 'short-usdc': { usdc: '0x61a80', eth: '0x38d7ea4c68000', fail: false }, 'no-usdc': { usdc: '0x0', eth: '0x38d7ea4c68000', fail: false }, 'short-gas': { usdc: '0x4c4b40', eth: '0xe8d4a51000', fail: false }, 'check-fails': { usdc: '0x0', eth: '0x0', fail: true }, 'estimate-fails': { usdc: '0x4c4b40', eth: '0x38d7ea4c68000', fail: false, estimateFails: true } }[opts.funds];
        await page.evaluate(`window.__funds = ${JSON.stringify(funds)}; window.__asked = false;`);
        await page.getByRole('button', { name: /^Pay \$1\.00, what's missing/ }).click();
        const statusLine = page.locator('[data-slot="top-up-status"]').first();
        await statusLine.waitFor({ timeout: 15_000 }).catch(() => {});
        // Wait for the answer, not the first "Waiting for your wallet…": a refusal line, or the wallet being asked.
        await page.waitForFunction(`(() => { const t = (document.querySelector('[data-slot="top-up-status"]') || {}).textContent || ''; return window.__asked || /Nothing was sent|couldn’t check/.test(t); })()`, undefined, { timeout: 15_000 }).catch(() => {});
        await page.waitForTimeout(300);
        const said = ((await statusLine.textContent().catch(() => '')) ?? '').trim();
        const asked = await page.evaluate('Boolean(window.__asked)');
        if (opts.funds === 'enough') verdict(`${label}: enough on Base: the wallet is asked to send`, asked === true, `${said} / asked ${asked}`);
        if (opts.funds === 'no-usdc') verdict(`${label}: no USDC at all: its balance said, not "couldn't check" (the estimate would revert on Base)`, asked === false && said === 'This wallet has 0.00 USDC on Base; this payment needs 1.00 USDC. Nothing was sent.', said);
        if (opts.funds === 'estimate-fails') verdict(`${label}: the fee estimate fails with enough USDC: a fixed gas limit is used, and the wallet is asked`, asked === true, `${said} / asked ${asked}`);
        if (opts.funds === 'short-usdc') verdict(`${label}: short on USDC: the wallet isn't opened; its balance and the need, in words`, asked === false && said === 'This wallet has 0.40 USDC on Base; this payment needs 1.00 USDC. Nothing was sent.', said);
        if (opts.funds === 'short-gas') verdict(`${label}: short on ETH for the fee: the wallet isn't opened; its ETH and the fee, in words`, asked === false && /^This wallet has 0\.000001 ETH on Base for the network fee; it needs about 0\.0000\d+ ETH\. Nothing was sent\.$/.test(said), said);
        if (opts.funds === 'check-fails') {
          verdict(`${label}: the check fails: it says so, with Try anyway, and the wallet isn't opened yet`, asked === false && said === 'We couldn’t check this wallet’s balance on Base. You can try anyway.' && (await page.locator('[data-slot="top-up-try-anyway"]').count()) === 1, said);
          await shot('79-topup-check-failed');
          await page.locator('[data-slot="top-up-try-anyway"]').click();
          await page.waitForTimeout(1200);
          verdict(`${label}: Try anyway asks the wallet`, Boolean(await page.evaluate('Boolean(window.__asked)')));
        } else await shot({ enough: '77-topup-enough-wallet-asked', 'short-usdc': '78-topup-short-usdc', 'no-usdc': '78a-topup-no-usdc', 'short-gas': '78b-topup-short-gas', 'estimate-fails': '77b-topup-estimate-fails' }[opts.funds]);
      }
      // A second tap shows something straight away too (later taps showed nothing).
      if (opts.quote === 'real' && !opts.funds) {
        await buy.click();
        await page.waitForTimeout(200);
        const text = ((await page.locator('[data-slot="pay"]').first().textContent()) ?? '').replace(/\s+/g, ' ');
        verdict(`${label}: a second tap shows something at once`, /Paying…|Waiting for your wallet…|Getting the price…|This costs/.test(text), text.slice(0, 120));
      }
      if (errors.length) verdict(`${label}: no page errors`, false, errors.join(' | '));
      await ctx.close();
    };
    await run('a wallet-only sign-in: the quote is answered (it went out without its token before)', { quote: 'real' });
    await run('the wallet never answers', { hang: true });
    await run('the price takes a while', { quote: 'slow' });
    await run('a refused quote shows the server\'s sentence', { quote: 'fail-message' });
    await run('a quote with no answer in words: paying isn\'t available right now', { quote: 'fail-bare' });
    await run('no payTo: paying isn\'t available right now', { quote: 'no-payto' });
    await run('enough USDC and ETH', { quote: 'real', funds: 'enough' });
    await run('short on USDC', { quote: 'real', funds: 'short-usdc' });
    await run('no USDC at all', { quote: 'real', funds: 'no-usdc' });
    await run('the fee estimate fails', { quote: 'real', funds: 'estimate-fails' });
    await run('short on ETH for the fee', { quote: 'real', funds: 'short-gas' });
    await run('the balance check fails', { quote: 'real', funds: 'check-fails' });
    console.log(results.join('\n'));
    console.log(`topup: ${results.filter((r) => r.startsWith('ok')).length} ok, ${results.filter((r) => r.startsWith('FAIL')).length} failed`);
  }
  // Recording needs a way to convert it (Nate, 2026-12-06): the Record step and the Listen line at 390 px, for an
  // account with its free try, with a paid generation, with neither, with the check not answering, and an admin.
  if (only === 'gate') {
    const results: string[] = [];
    const verdict = (name: string, ok: boolean, detail = '') => { results.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); };
    // A paid generation in GATE_PAID's balance: its linked wallet charged $1.00 and the charge recorded as a generation.
    const acct = (await pg.query<{ id: number }>(`select account_id::int as id from studio.wallet_links where fid = $1 limit 1`, [GATE_PAID])).rows[0].id;
    const debit = (await pg.query<{ id: number }>(`insert into studio.wallet_debits (account_id, usd, person, item, ref) values ($1, 1.00, $2, 'ephelion-entry', 'gate') returning id::int as id`, [acct, GATE_PAID])).rows[0].id;
    await pg.query(`select studio.record_paid_voice($1::bigint, $2::bigint)`, [debit, GATE_PAID]);
    for (const fid of [PASSING, GATE_PAID, USED, GATE_UNKNOWN, NATE]) {
      const r = await fetch(`${url}/api/voice/status`, { headers: { authorization: `Bearer voice-test-${fid}` } });
      const c = ((await r.json()) as { consent: { sha256: string } }).consent;
      await fetch(`${url}/api/voice/consent`, { method: 'POST', headers: { authorization: `Bearer voice-test-${fid}` }, body: JSON.stringify({ sha256: c.sha256 }) });
    }
    const cases = [
      { fid: PASSING, label: 'free try (qualifies, unused)', record: true, listen: 'free' },
      { fid: GATE_PAID, label: 'a paid generation waiting', record: true, listen: 'paid' },
      { fid: USED, label: 'neither (free try used, nothing paid)', record: false, listen: 'none' },
      { fid: GATE_UNKNOWN, label: 'the check can\'t answer (unknown)', record: true, listen: null },
      { fid: NATE, label: 'an admin', record: true, listen: 'insider' },
    ] as const;
    for (const c of cases) {
      let step = 'start';
      const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
      try {
      await ctx.addInitScript({ content: `localStorage.setItem('snowmoon.signin', JSON.stringify({ token: 'voice-test-${c.fid}', fid: ${c.fid}, username: 'gate', exp: Math.floor(Date.now() / 1000) + 86400 })); localStorage.setItem('snowmoon.intro-seen', 'v2');` });
      await ctx.route('**/api/chat/status', (rt) => rt.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      const name = (s: string) => path.join(out, `${s}-390.png`);
      await page.goto(`${url}/ephelion/record`);
      await page.locator('button[data-speech]').first().waitFor({ timeout: 30_000 });
      // "Neither": a recording already on this device is kept (the Listen step then shows its line).
      if (c.listen === 'none') {
        const sid = (await (await fetch(`${url}/api/voice/status`, { headers: { authorization: `Bearer voice-test-${c.fid}` } })).json() as { speeches: { id: string }[] }).speeches[0].id;
        await page.evaluate(`(async () => {
          const db = await new Promise((res, rej) => { const r = indexedDB.open('snowmoon-voice-takes', 1); r.onupgradeneeded = () => r.result.createObjectStore('takes', { keyPath: 'key' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
          const blob = new Blob([new Uint8Array(40000)], { type: 'audio/webm' });
          await new Promise((res, rej) => { const t = db.transaction('takes', 'readwrite'); t.objectStore('takes').put({ key: '${c.fid}:${sid}', fid: ${c.fid}, speechId: '${sid}', blob, seconds: 10, type: blob.type, savedAt: Date.now(), sha256: '${'b'.repeat(64)}', passage: null }); t.oncomplete = () => res(null); t.onerror = () => rej(t.error); });
          db.close();
        })()`);
        // The page reads this device's recordings when it loads.
        await page.reload();
        await page.locator('button[data-speech]').first().waitFor({ timeout: 30_000 });
      }
      // Steps 1 and 2 stay open to everyone.
      await page.locator('button[data-speech]').first().click();
      await page.getByRole('button', { name: 'Use this speech' }).click();
      await page.locator('[data-voice]').first().click();
      await page.getByRole('button', { name: 'Next: record' }).click();
      await page.waitForTimeout(800);
      const pay = page.locator('[data-slot="record-pay"]');
      const recBtn = page.getByRole('button', { name: 'Start recording' });
      if (c.listen === 'none') {
        // A recording kept on the device stays reachable: step 4 (Listen) is open (a restored recording is reached
        // through the steps, as on main; "Next: listen" shows only right after stopping a new one).
        const four = page.locator('button[data-step="4"]:visible').first();
        verdict(`${c.label}, with a recording already on this device: it's kept, and Listen is open`, (await four.count()) > 0 && !(await four.isDisabled()), '');
      } else if (c.record) {
        verdict(`${c.label}: the Record step has the record button`, (await recBtn.count()) > 0 && (await pay.count()) === 0);
      }
      await page.screenshot({ path: name(`80-gate-record-${c.fid}`), fullPage: false });
      shots.push(name(`80-gate-record-${c.fid}`));
      step = 'recording';
      if (c.listen && c.listen !== 'none') {
        await recBtn.click();
        await page.locator('.er-badge-rec').waitFor({ timeout: 10_000 });
        await page.waitForTimeout(2600);
        await page.getByRole('button', { name: 'Stop' }).first().click();
      }
      step = 'to Listen';
      if (c.listen === 'none') await page.locator('button[data-step="4"]:visible').first().click();
      else if (c.listen) {
        await page.getByRole('button', { name: 'Next: listen' }).waitFor({ timeout: 30_000 });
        await page.getByRole('button', { name: 'Next: listen' }).click();
      }
      if (c.listen) {
        await page.locator('.er-take').waitFor({ timeout: 15_000 });
        const line = page.locator('[data-way]').first();
        await line.waitFor({ timeout: 10_000 }).catch(() => {});
        await line.scrollIntoViewIfNeeded().catch(() => {});
        const way = await line.getAttribute('data-way').catch(() => null);
        const text = ((await line.textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim();
        const want = { free: 'Your free try: one recording turned into his voice, and up to 3 redone sentences.', paid: 'Paid: one generation is ready. Turn your recording into his voice.', none: 'Turning this recording into his voice needs an extra generation.', insider: '' }[c.listen];
        const convert = page.getByRole('button', { name: /^Make it his voice/ });
        if (c.listen === 'none') verdict(`${c.label}: Listen says it needs an extra generation, with Buy right there, and "Make it his voice" waits`, way === 'none' && text.startsWith(want) && /Buy an extra generation · \$1\.00/.test(text) && (await convert.isDisabled()), text.slice(0, 160));
        else if (c.listen === 'insider') verdict(`${c.label}: Listen shows the day's allowance, not a free try`, way === 'insider', `${way}: ${text.slice(0, 100)}`);
        else verdict(`${c.label}: Listen says what's true`, way === c.listen && text === want, `${way}: ${text}`);
        await page.screenshot({ path: name(`81-gate-listen-${c.fid}`), fullPage: false });
        shots.push(name(`81-gate-listen-${c.fid}`));
      }
      if (errors.length) verdict(`${c.label}: no page errors`, false, errors.join(' | '));
      } catch (e) {
        verdict(`${c.label}: ran to the end`, false, `stopped at ${step}: ${String(e).split('\n')[0]}`);
        const pages = ctx.pages();
        if (pages[0]) await pages[0].screenshot({ path: path.join(out, `89-gate-stopped-${c.fid}-390.png`) }).catch(() => {});
      }
      await ctx.close();
    }
    // Neither, with nothing on the device: the pay step stands where the record button would be.
    {
      const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
      await ctx.addInitScript({ content: `localStorage.setItem('snowmoon.signin', JSON.stringify({ token: 'voice-test-${USED}', fid: ${USED}, username: 'gate', exp: Math.floor(Date.now() / 1000) + 86400 })); localStorage.setItem('snowmoon.intro-seen', 'v2');` });
      await ctx.route('**/api/chat/status', (rt) => rt.fulfill({ status: 200, contentType: 'application/json', body: '{"ready":false}' }));
      const page = await ctx.newPage();
      const name = (s: string) => path.join(out, `${s}-390.png`);
      await page.goto(`${url}/ephelion/record`);
      await page.locator('button[data-speech]').nth(1).waitFor({ timeout: 30_000 });
      await page.locator('button[data-speech]').nth(1).click();
      await page.getByRole('button', { name: 'Use this speech' }).click();
      await page.locator('[data-voice]').first().click();
      await page.getByRole('button', { name: 'Next: record' }).click();
      const pay = page.locator('[data-slot="record-pay"]');
      await pay.waitFor({ timeout: 15_000 }).catch(() => {});
      await pay.scrollIntoViewIfNeeded().catch(() => {});
      const text = ((await pay.textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim();
      verdict('neither: one Buy on the Record step (the top card gives way to the pay step)', (await page.getByRole('button', { name: /^Buy an extra generation/ }).count()) === 1);
      verdict('neither, nothing on this device: the pay step in place of the record button, with why, Buy and "Use another account"', (await page.getByRole('button', { name: 'Start recording' }).count()) === 0 && text.startsWith('This account has no free try and no paid generation') && /Buy an extra generation · \$1\.00/.test(text) && /Use another account/.test(text), text.slice(0, 200));
      await page.screenshot({ path: name('82-gate-record-pay'), fullPage: false });
      shots.push(name('82-gate-record-pay'));
      await ctx.close();
    }
    console.log(results.join('\n'));
    console.log(`gate: ${results.filter((r) => r.startsWith('ok')).length} ok, ${results.filter((r) => r.startsWith('FAIL')).length} failed`);
  }
  await browser.close();
  console.log(shots.join('\n'));
} finally {
  server.kill('SIGTERM');
  await stub.close?.();
  await pgServer.stop();
}
