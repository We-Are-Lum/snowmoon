/**
 * The picture viewer in a browser (Nate, 2026-12-15), on a LOCAL build served on the groups demo database
 * (scripts/groups-demo-db.ts: stand-in rows, the project's own design pictures), signed in as Nate with a stand-in
 * session secret. Real touch events (Chrome's DevTools protocol), at 390 × 844 (an iPhone's width) and 360 × 780, and a
 * desktop at 1440 × 900 with the keyboard. Screenshots (deviceScaleFactor 2) in the folder given. Fails (exit 1) on any
 * problem. It refuses any address but 127.0.0.1.
 *
 *   IMAGES_TICKET_SECRET=<the server's stand-in> npx tsx scripts/check-group-viewer.ts http://127.0.0.1:3101 /abs/demo.json /abs/shots
 */
import { createHmac } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type BrowserContext, type CDPSession, type Page } from 'playwright-core';

const [BASE, DEMO, OUT] = process.argv.slice(2);
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(BASE ?? '')) { console.log('REFUSED: a local build only (http://127.0.0.1:<port>)'); process.exit(2); }
if (!DEMO || !OUT || !process.env.IMAGES_TICKET_SECRET) { console.log('Usage: <base> <demo.json> <shots folder>, with IMAGES_TICKET_SECRET set to the server\'s'); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const demo = JSON.parse(readFileSync(DEMO, 'utf8')) as { items: { pod: number; map: number; evening: number }; versions: { pod3: number } };

// A signed-in session for Nate (FID 6786), as the site's own sign-in stores it, signed with the server's stand-in secret.
const key = createHmac('sha256', process.env.IMAGES_TICKET_SECRET).update('farcaster:session').digest();
const exp = Math.floor(Date.now() / 1000 + 3600);
const body = Buffer.from(JSON.stringify({ sub: 6786, at: Date.now(), exp })).toString('base64url');
const token = `f1.${body}.${createHmac('sha256', key).update(body).digest('base64url')}`;
const session = JSON.stringify({ token, fid: 6786, username: null, nameProof: null, exp });
const api = async (p: string, init: RequestInit = {}) => {
  const r = await fetch(`${BASE}${p}`, { ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer ${token}`, 'content-type': 'application/json' } });
  return { status: r.status, body: await r.json().catch(() => null) };
};

let bad = 0, n = 0;
const ok = (label: string, good: boolean, detail = '') => { if (!good) bad++; console.log(`${good ? 'ok  ' : 'FAIL'} ${label}${detail && !good ? ` (${detail})` : ''}`); };
const shot = async (p: Page, name: string) => { n++; await p.screenshot({ path: path.join(OUT, `${String(n).padStart(2, '0')}-${name}.png`) }); };

// The set: "Arena and pods" (Pod, Arena map, Hologram sheet, 3D blocking) and a Design with no Version, added here.
const g = await api('/api/groups/ep1');
const arena = (g.body as { boards: { id: number; title: string; items: { id: number; label: string }[] }[] }).boards.find((b) => b.title === 'Arena and pods')!;
if (!arena.items.some((i) => i.label === 'Lens in use (demo, empty)')) await api('/api/groups/ep1/items', { method: 'POST', body: JSON.stringify({ board: arena.id, label: 'Lens in use (demo, empty)' }) });
const podItem = (await api(`/api/groups/ep1/items/${demo.items.pod}`)).body as { pick: number; versions: { id: number; n: number }[] };
const podV = (k: number) => podItem.versions.find((v) => v.n === k)!.id;
// Pod's pick set to v2 (as the lead), so its newest Version (v3) isn't its pick: the viewer opens on v3 and marks v2.
await api('/api/groups/ep1/picks', { method: 'POST', body: JSON.stringify({ version: podV(2) }) });

const browser: Browser = await chromium.launch();
async function phone(width: number, height: number) {
  const ctx: BrowserContext = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript((s: string) => localStorage.setItem('snowmoon.signin', s), session);
  const page = await ctx.newPage();
  const cdp: CDPSession = await ctx.newCDPSession(page);
  const touches = (type: string, pts: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: pts.map((p, id) => ({ ...p, id })) });
  const swipe = async (x0: number, x1: number, y?: number) => {
    const b = (await page.locator('.gr-viewer-stage').boundingBox())!;
    const yy = y ?? b.y + b.height / 2;
    await touches('touchStart', [{ x: x0, y: yy }]);
    for (let i = 1; i <= 6; i++) await touches('touchMove', [{ x: x0 + ((x1 - x0) * i) / 6, y: yy }]);
    await touches('touchEnd', []);
    await page.waitForTimeout(250);
  };
  const pinch = async () => {
    const b = (await page.locator('.gr-viewer-stage').boundingBox())!;
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    await touches('touchStart', [{ x: cx - 30, y: cy }, { x: cx + 30, y: cy }]);
    for (let i = 1; i <= 6; i++) await touches('touchMove', [{ x: cx - 30 - i * 20, y: cy }, { x: cx + 30 + i * 20, y: cy }]);
    await touches('touchEnd', []);
    await page.waitForTimeout(200);
  };
  const tap = async (x: number, y: number) => { await touches('touchStart', [{ x, y }]); await touches('touchEnd', []); };
  return { ctx, page, swipe, pinch, tap };
}
const text = (p: Page, sel: string) => p.locator(sel).first().innerText().catch(() => '');
const place = (p: Page) => text(p, '.gr-viewer-place');
const scale = (p: Page) => p.locator('.gr-viewer-pic').first().evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a).catch(() => 1);
const floors = async (p: Page, width: number, where: string) => {
  const r = await p.evaluate(() => {
    const sw = document.documentElement.scrollWidth;
    const small = [...document.querySelectorAll('.gr-viewer button, .gr-viewer a')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.height < 44; }).map((e) => (e.textContent || e.getAttribute('aria-label') || '').trim());
    const bar = document.querySelector('.gr-viewer-bar')?.getBoundingClientRect();
    return { sw, small, barBottom: bar?.bottom ?? 0, vh: window.innerHeight };
  });
  ok(`${where}: no sideways scroll, every tap at least 44 px high, the note box in view at the bottom`, r.sw <= width && r.small.length === 0 && r.barBottom <= r.vh + 1 && r.barBottom > r.vh - 4,
    `width ${r.sw}; small: ${r.small.join(' | ')}; bar bottom ${r.barBottom} of ${r.vh}`);
};

// --- 390 × 844 -------------------------------------------------------------------------------------------------------
{
  const { ctx, page, swipe, pinch, tap } = await phone(390, 844);
  await page.goto(`${BASE}/groups/ep1`, { waitUntil: 'domcontentloaded' });
  await page.locator('main.gr h1').waitFor();
  await page.locator('details.gr-board', { hasText: 'Arena and pods' }).locator('summary').click();
  const cards = page.locator('details.gr-board', { hasText: 'Arena and pods' }).locator('.gr-card');
  ok('the Study\'s cards: 5, the one with no Version among them', (await cards.count()) === 5);
  await shot(page, 'study-cards');
  await cards.nth(1).click();
  await page.locator('.gr-viewer').waitFor();
  await page.waitForFunction(() => !!document.querySelector('.gr-viewer-pic img'));
  ok('a card opens the viewer full screen on that Design: its name, "2 of 5", the Draft tag, Picked (its pick is its newest), Recipe and Its page', (await text(page, '.gr-viewer-name')) === 'Arena map' && (await place(page)) === '2 of 5'
    && await page.locator('.gr-viewer .gr-tag[data-kind="draft"]').isVisible() && await page.locator('.gr-viewer .gr-tag[data-kind="pick"]').isVisible()
    && await page.getByRole('button', { name: 'Recipe' }).isVisible() && await page.getByRole('link', { name: 'Its page', exact: true }).isVisible(), await place(page));
  ok('the place is in the address (?view=)', new URL(page.url()).searchParams.get('view')?.startsWith(String(demo.items.map)) === true, page.url());
  await floors(page, 390, '390 × 844');
  await shot(page, 'viewer-open');
  await swipe(300, 80);
  ok('swipe left: the next Design ("3 of 5")', (await place(page)) === '3 of 5', await place(page));
  const sb = (await page.locator('.gr-viewer-stage').boundingBox())!;
  await swipe(8, 260, sb.y + 20);
  ok('a swipe from the screen\'s left edge is left to the system (iPhone\'s Back): the viewer doesn\'t move', (await place(page)) === '3 of 5', await place(page));
  await swipe(80, 300); await swipe(80, 300);
  ok('swipe right twice: the first Design ("1 of 5")', (await place(page)) === '1 of 5', await place(page));
  await swipe(80, 300);
  ok('at the first, a swipe right stops there', (await place(page)) === '1 of 5', await place(page));
  // Which Version opens first, and the Version buttons (Nate, 2026-12-17): the pick, else the newest; ‹ older, › newer.
  const label = () => text(page, '.gr-viewer-versions > span');
  const older = page.getByRole('button', { name: 'Older Version' }), newer = page.getByRole('button', { name: 'Newer Version' });
  ok('Pod opens on its pick (v2 of 3), tagged Picked (not on its newest, v3)', (await label()) === 'v2 of 3' && await page.locator('.gr-viewer .gr-tag[data-kind="pick"]').isVisible() && !(await page.getByRole('button', { name: 'Picked: v2' }).isVisible()), await label());
  const lb = (await older.boundingBox())!, rb = (await newer.boundingBox())!;
  ok('the left arrow is Older, the right arrow Newer, either side of "v2 of 3"', lb.x < rb.x && !(await older.isDisabled()) && !(await newer.isDisabled()));
  await older.click();
  ok('‹ goes to the older v1 ("v1 of 3"); there the left arrow is greyed and the right is not; a jump back to the pick shows', (await label()) === 'v1 of 3' && await older.isDisabled() && !(await newer.isDisabled()) && await page.getByRole('button', { name: 'Picked: v2' }).isVisible(), await label());
  await newer.click(); await newer.click();
  ok('› twice goes to the newest ("v3 of 3"); there the right arrow is greyed and the left is not', (await label()) === 'v3 of 3' && await newer.isDisabled() && !(await older.isDisabled()), await label());
  await page.getByRole('button', { name: 'Picked: v2' }).click();
  ok('… the jump returns to the pick, v2, tagged Picked', (await label()) === 'v2 of 3' && await page.locator('.gr-viewer .gr-tag[data-kind="pick"]').isVisible());
  await shot(page, 'pod-pick');
  await pinch();
  const zoomed = await scale(page);
  await swipe(300, 80);
  const afterPan = await place(page);
  await shot(page, 'pinch-zoom');
  const b = (await page.locator('.gr-viewer-stage').boundingBox())!;
  await tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(80); await tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(250);
  ok('pinch zooms (over 1.5×); while zoomed a swipe pans instead of moving on; a double-tap zooms back out', zoomed > 1.5 && afterPan === '1 of 5' && (await scale(page)) === 1, `zoom ${zoomed}, place ${afterPan}, after ${await scale(page)}`);
  // A note, from the box at the bottom.
  const box = page.locator('#viewer-note');
  await box.click();
  await box.fill('(demo) The light from the viewer.');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.locator('.gr-viewer [role="status"]', { hasText: 'Sent' }).waitFor();
  const first = await text(page, '.gr-viewer-notes li p');
  const onServer = ((await api(`/api/groups/ep1/items/${demo.items.pod}`)).body as { versions: { id: number; notes: { body: string; kind: string }[] }[] }).versions.find((v) => v.id === podV(2))!.notes;
  ok('Send keeps the viewer open, on the same picture and place; the note is first under it; the box is empty', (await place(page)) === '1 of 5' && /^v2 of 3/.test(await text(page, '.gr-viewer-versions > span')) && first === '(demo) The light from the viewer.' && (await box.inputValue()) === '', `${await place(page)} ${first}`);
  ok('… and it is saved against that exact Version (Pod v2), as a Note', onServer.some((x) => x.body === '(demo) The light from the viewer.' && x.kind === 'note'));
  await shot(page, 'note-sent');
  await box.fill('(demo) draft for v2');
  await page.getByRole('button', { name: 'Older Version' }).click();
  const onV1 = await box.inputValue();
  await page.getByRole('button', { name: 'Newer Version' }).click();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  ok('a draft belongs to its Version (empty on v1, back on v2) and is kept only in the page\'s memory, not in the browser\'s storage', onV1 === '' && (await box.inputValue()) === '(demo) draft for v2' && !stored.includes('draft for v2'));
  await box.fill('');
  await page.locator('.gr-viewer-bar').getByRole('radio', { name: 'Question' }).click();
  ok('the chips: Note by default; Ask for a change and Question one tap each', (await page.locator('.gr-viewer-bar').getByRole('radio', { name: 'Question' }).getAttribute('aria-checked')) === 'true');
  for (let i = 0; i < 4; i++) await swipe(300, 80);
  ok('the last: the Design with no Version shows as an empty slot with its name ("5 of 5"), and no note box', (await place(page)) === '5 of 5' && (await text(page, '.gr-viewer-name')) === 'Lens in use (demo, empty)'
    && await page.locator('.gr-viewer-empty').isVisible() && await page.getByText('No Version to leave a note on yet.').isVisible(), await place(page));
  await shot(page, 'empty-slot');
  await swipe(300, 80);
  ok('at the last, a swipe left stops there', (await place(page)) === '5 of 5');
  await swipe(80, 300);
  await page.getByRole('button', { name: 'Recipe' }).click();
  ok('the Recipe opens over the picture with one tap (3D blocking, drawn in code)', await page.getByRole('region', { name: 'Recipe' }).isVisible() && /Code/.test(await text(page, '.gr-viewer-recipe')));
  await shot(page, 'recipe');
  await page.getByRole('button', { name: 'Close the recipe' }).click();
  await page.getByRole('link', { name: 'Its page', exact: true }).click();
  await page.waitForURL(/\/groups\/ep1\/item\/\d+$/);
  await page.locator('main.gr h1').waitFor();
  ok('Its page: the Design\'s own page, the viewer closed', (await page.locator('.gr-viewer').count()) === 0 && (await text(page, 'main.gr h1')) === '3D blocking');
  await page.getByRole('button', { name: /in the picture viewer/ }).first().click();
  await page.locator('.gr-viewer').waitFor();
  ok('a Design\'s page: its picture opens the viewer there ("4 of 5")', (await place(page)) === '4 of 5', await place(page));
  await page.goBack();
  await page.waitForTimeout(300);
  ok('Back (the iPhone\'s edge swipe) closes the viewer and stays on the page', (await page.locator('.gr-viewer').count()) === 0 && /\/item\/\d+$/.test(page.url()), page.url());
  await page.goto(`${BASE}/groups/ep1?view=${demo.items.pod}.${podV(1)}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.gr-viewer').waitFor();
  ok('a reload keeps the place: Pod v1', (await text(page, '.gr-viewer-name')) === 'Pod' && /^v1 of 3/.test(await text(page, '.gr-viewer-versions > span')));
  await ctx.close();
}

// --- 390 × 844: a Design with a pick, and one without (for Nate, 2026-12-17) ------------------------------------------
{
  const { ctx, page } = await phone(390, 844);
  const label = () => text(page, '.gr-viewer-versions > span');
  await page.goto(`${BASE}/groups/ep1?view=${demo.items.pod}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.gr-viewer').waitFor();
  await page.waitForFunction(() => !!document.querySelector('.gr-viewer-pic img'));
  await page.locator('.gr-viewer-versions > span', { hasText: 'of 3' }).waitFor();
  ok('with a pick: the Pod opens on its pick, "v2 of 3", tagged Picked; both arrows active', (await label()) === 'v2 of 3' && await page.locator('.gr-viewer .gr-tag[data-kind="pick"]').isVisible()
    && !(await page.getByRole('button', { name: 'Older Version' }).isDisabled()) && !(await page.getByRole('button', { name: 'Newer Version' }).isDisabled()), await label());
  await shot(page, 'with-a-pick');
  await page.goto(`${BASE}/groups/ep1?view=${demo.items.evening}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.gr-viewer').waitFor();
  await page.waitForFunction(() => !!document.querySelector('.gr-viewer-pic img'));
  await page.locator('.gr-viewer-versions > span', { hasText: 'of 2' }).waitFor();
  ok('without a pick: a Design opens on its newest, "v2 of 2", no Picked tag; the right arrow greyed, the left active', (await label()) === 'v2 of 2' && (await page.locator('.gr-viewer .gr-tag[data-kind="pick"]').count()) === 0
    && await page.getByRole('button', { name: 'Newer Version' }).isDisabled() && !(await page.getByRole('button', { name: 'Older Version' }).isDisabled()), await label());
  await shot(page, 'without-a-pick');
  await ctx.close();
}

// --- 360 × 780 -------------------------------------------------------------------------------------------------------
{
  const { ctx, page } = await phone(360, 780);
  await page.goto(`${BASE}/groups/ep1?view=${demo.items.map}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.gr-viewer').waitFor();
  await page.waitForFunction(() => !!document.querySelector('.gr-viewer-pic img'));
  await floors(page, 360, '360 × 780');
  await shot(page, 'viewer-360');
  await ctx.close();
}

// --- Desktop, with the keyboard ------------------------------------------------------------------------------------------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((s: string) => localStorage.setItem('snowmoon.signin', s), session);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/groups/ep1`, { waitUntil: 'domcontentloaded' });
  await page.locator('details.gr-board', { hasText: 'Arena and pods' }).locator('summary').click();
  const card = page.locator('details.gr-board', { hasText: 'Arena and pods' }).locator('.gr-card').first();
  await card.click();
  await page.locator('.gr-viewer').waitFor();
  await page.keyboard.press('ArrowRight');
  const right = await place(page);
  await page.keyboard.press('ArrowLeft');
  // ↓ steps once Pod's Versions are on screen (before they load there is nothing older to step to).
  await page.locator('.gr-viewer-versions > span', { hasText: 'of 3' }).waitFor();
  await page.keyboard.press('ArrowDown');
  const down = await text(page, '.gr-viewer-versions > span');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  ok('desktop: → next, ← back, ↓ an older Version (from the pick, v2, to v1), Esc closes', right === '2 of 5' && /^v1 of 3/.test(down) && (await page.locator('.gr-viewer').count()) === 0, `${right} ${down}`);
  await ctx.close();
}

await browser.close();
console.log(`\n${bad === 0 ? 'viewer check passed' : `viewer check FAILED (${bad})`}: ${n} screenshots in ${OUT}`);
process.exit(bad === 0 ? 0 : 1);
