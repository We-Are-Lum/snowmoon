/**
 * Cards in a browser (Nate, 2026-12-15), on a LOCAL build served on the groups demo database (scripts/groups-demo-db.ts:
 * stand-in rows marked "(demo)"), signed in as Nate with a stand-in session secret. Real touch events (Chrome's DevTools
 * protocol) at 390 × 844 and 360 × 780, and a desktop at 1440 × 900. Screenshots (deviceScaleFactor 2) in the folder
 * given. Fails (exit 1) on any problem. It refuses any address but 127.0.0.1.
 *
 *   IMAGES_TICKET_SECRET=<the server's stand-in> npx tsx scripts/check-group-cards.ts http://127.0.0.1:3101 /abs/demo.json /abs/shots
 */
import { createHmac } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type CDPSession, type Page } from 'playwright-core';

const [BASE, DEMO, OUT] = process.argv.slice(2);
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(BASE ?? '')) { console.log('REFUSED: a local build only (http://127.0.0.1:<port>)'); process.exit(2); }
if (!DEMO || !OUT || !process.env.IMAGES_TICKET_SECRET) { console.log('Usage: <base> <demo.json> <shots folder>, with IMAGES_TICKET_SECRET set to the server\'s'); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const demo = JSON.parse(readFileSync(DEMO, 'utf8')) as { items: { pod: number; map: number }; studies: { arena: number }; cards: { podCard1: number; podCard2: number; mapCard: number }; review: string };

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
const shot = async (p: Page, name: string, full = false) => { n++; await p.screenshot({ path: path.join(OUT, `${String(n).padStart(2, '0')}-${name}.png`), fullPage: full }); };
const text = (p: Page, sel: string) => p.locator(sel).first().innerText().catch(() => '');
const place = (p: Page) => text(p, '.gr-viewer-place');
type CardV = { id: number; n: number; notes: { body: string; kind: string }[]; story: { text: string | null } | null; removed: unknown };
const podCard = async () => ((await api(`/api/groups/ep1/cards?design=${demo.items.pod}`)).body as { versions: CardV[] }).versions;
const bookWords = ((await api('/api/groups/ep1/passages?cite=c4-b113')).body as { blocks: { text: string }[] }).blocks[0].text;
const picNotes = async () => ((await api(`/api/groups/ep1/items/${demo.items.pod}`)).body as { versions: { notes: unknown[] }[] }).versions.reduce((k, v) => k + v.notes.length, 0);

const dialogs: string[] = [];
let acceptDialogs = true;
const browser: Browser = await chromium.launch();
async function phone(width: number, height: number) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript((s: string) => localStorage.setItem('snowmoon.signin', s), session);
  const page = await ctx.newPage();
  page.on('dialog', (d) => { dialogs.push(d.message()); void (acceptDialogs ? d.accept() : d.dismiss()); });
  const cdp: CDPSession = await ctx.newCDPSession(page);
  const touches = (type: string, pts: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: pts.map((p, id) => ({ ...p, id })) });
  const drag = async (x0: number, y0: number, x1: number, y1: number) => {
    await touches('touchStart', [{ x: x0, y: y0 }]);
    for (let i = 1; i <= 6; i++) await touches('touchMove', [{ x: x0 + ((x1 - x0) * i) / 6, y: y0 + ((y1 - y0) * i) / 6 }]);
    await touches('touchEnd', []);
    await page.waitForTimeout(300);
  };
  return { ctx, page, drag };
}
const floors = async (p: Page, width: number, where: string) => {
  const r = await p.evaluate(() => {
    const sw = document.documentElement.scrollWidth;
    const small = [...document.querySelectorAll('.gr-viewer button, .gr-viewer a')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.height < 44; }).map((e) => (e.textContent ?? '').trim().slice(0, 30));
    const bar = document.querySelector('.gr-viewer-bar')?.getBoundingClientRect();
    return { sw, small, barBottom: bar?.bottom ?? 0, vh: window.innerHeight };
  });
  ok(`${where}: no sideways scroll, every tap at least 44 px high (the card's too), the picture's note box at the bottom`, r.sw <= width && r.small.length === 0 && r.barBottom <= r.vh + 1 && r.barBottom > r.vh - 4,
    `width ${r.sw}; small: ${r.small.join(' | ')}; bar bottom ${r.barBottom} of ${r.vh}`);
};

// --- 390 × 844 -------------------------------------------------------------------------------------------------------
{
  const { ctx, page, drag } = await phone(390, 844);
  await page.goto(`${BASE}/groups/ep1`, { waitUntil: 'domcontentloaded' });
  await page.locator('main.gr h1').waitFor();
  const arena = page.locator('details.gr-board', { hasText: 'Arena and pods' });
  await arena.locator('summary').click();
  await arena.locator('.gr-cardp').waitFor();
  ok('the Study shows its own card at the top: its summary and its link', /\(demo\) The arena, its pods and the hologram sheets/.test(await arena.locator('.gr-cardp').innerText()) && await arena.locator('.gr-cardp a.gr-cardv-link').isVisible());
  const podTile = arena.locator('.gr-card', { hasText: 'Pod' }).first();
  ok('the Pod\'s tile says "Card v2" and that one ask on its card is open', /Card v2/i.test(await podTile.innerText()) && /1 open ask on the card/.test(await podTile.innerText()), await podTile.innerText());
  await shot(page, 'study-card');
  await podTile.click();
  await page.locator('.gr-viewer').waitFor();
  await page.waitForFunction(() => !!document.querySelector('.gr-viewer-pic img'));
  const card = page.locator('.gr-viewer-card');
  await card.locator('.gr-cardv').waitFor();
  const ct = await card.innerText();
  ok('under the picture: card v2, "Builds on the book", "This edition extends the book here"', /Card v2/.test(ct) && /Builds on the book/i.test(ct) && /This edition extends the book here/.test(ct), ct.slice(0, 200));
  ok('the passage\'s words are the book\'s, as the site reads them (c4-b113), with no "changed" warning', ct.includes(bookWords.slice(0, 120)) && !/changed since this was cited/i.test(ct));
  ok('the part Garance kept is credited to the agent, marked DRAFT; the story she wrote is hers', /Kept from card v1 · Claude, agent of @naaate/.test(ct) && /DRAFT/.test(ct) && /Zei, Bai and the crowd/.test(ct));
  ok('the card\'s notes are apart: "Notes on card v2 (the card, not the picture)", with the demo note; the picture\'s under "Notes on the picture"', /Notes on card v2 \(the card, not the picture\)/i.test(ct) && /Say how many pods/.test(ct)
    && /Notes on the picture/i.test(await text(page, '.gr-viewer-notes')) && !/Say how many pods/.test(await text(page, '.gr-viewer-notes')));
  await floors(page, 390, '390 × 844, Pod with its card');
  await shot(page, 'viewer-card');
  // Gestures: the picture still swipes; dragging on the card scrolls and never moves to another picture.
  const before = await place(page);
  const cb = (await card.boundingBox())!;
  await drag(cb.x + cb.width / 2, cb.y + 120, cb.x + cb.width / 2, cb.y + 20);
  await drag(cb.x + cb.width - 40, cb.y + 60, cb.x + 40, cb.y + 60);
  ok('dragging on the card (up, or sideways) leaves the viewer on the same picture', (await place(page)) === before, `${before} → ${await place(page)}`);
  // Back to the top of the viewer (the drag scrolled the card up), then swipe on the picture.
  await page.locator('.gr-viewer-body').evaluate((e) => { e.scrollTop = 0; });
  await page.waitForTimeout(150);
  const sb = (await page.locator('.gr-viewer-stage').boundingBox())!;
  await drag(300, sb.y + sb.height / 2, 80, sb.y + sb.height / 2);
  ok('a swipe on the picture still moves on ("2 of 5")', (await place(page)) === '2 of 5', await place(page));
  ok('the next Design shows its own card: the Arena map, "Invented", "Not in the book"', /Invented/i.test(await text(page, '.gr-viewer-card')) && /Not in the book/.test(await text(page, '.gr-viewer-card')));
  await drag(80, sb.y + sb.height / 2, 300, sb.y + sb.height / 2);
  await page.locator('.gr-viewer-card .gr-cardv').waitFor();
  // Show all: a long passage starts cut to a few lines.
  const showAll = page.locator('.gr-viewer-card').getByRole('button', { name: 'Show all' }).first();
  const clamped = await page.locator('.gr-viewer-card blockquote[data-clamped="true"]').count();
  await showAll.click();
  ok('a long passage starts cut to a few lines; Show all opens it', clamped >= 1 && (await page.locator('.gr-viewer-card').getByRole('button', { name: 'Show less' }).count()) >= 1);
  // A note on the card, from the card's own box: kept apart from the picture's notes.
  const pic0 = await picNotes();
  const cbox = page.locator(`#card-note-${demo.cards.podCard2}`);
  await cbox.scrollIntoViewIfNeeded();
  await cbox.fill('(demo) Is the pod the same for every player?');
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  ok('what is typed on the card stays in the page\'s memory, not the browser\'s storage', !stored.includes('same for every player'));
  await page.locator('.gr-viewer-card').getByRole('radio', { name: 'Question' }).click();
  await page.locator('.gr-viewer-card').getByRole('button', { name: 'Send note on the card' }).click();
  await page.locator('.gr-viewer-card [role="status"]', { hasText: 'Sent' }).waitFor();
  const after = await podCard();
  ok('the card\'s note is saved on card v2, as a Question; the picture\'s notes are unchanged', after.find((v) => v.n === 2)!.notes.some((x) => x.body === '(demo) Is the pod the same for every player?' && x.kind === 'question') && (await picNotes()) === pic0);
  ok('the viewer stayed on the Pod', (await place(page)) === '1 of 5' && (await text(page, '.gr-viewer-name')) === 'Pod');
  await shot(page, 'card-note-sent');
  // The Design with no Version: its slot, and "No card yet", with the way to its page.
  await page.goto(`${BASE}/groups/ep1?view=${demo.items.pod}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.gr-viewer').waitFor();
  for (let i = 0; i < 4; i++) { const b = (await page.locator('.gr-viewer-stage').boundingBox())!; await drag(300, b.y + b.height / 2, 80, b.y + b.height / 2); }
  ok('the Design with no Version and no card: "No card yet", and a link to write one on its page', (await place(page)) === '5 of 5' && /No card yet/.test(await text(page, '.gr-viewer-card')) && await page.locator('.gr-viewer-card').getByRole('link', { name: 'Write one on its page' }).isVisible(), await place(page));
  await floors(page, 390, '390 × 844, a Design with no card');
  await ctx.close();
}

// --- 360 × 780 ---------------------------------------------------------------------------------------------------------
{
  const { ctx, page } = await phone(360, 780);
  await page.goto(`${BASE}/groups/ep1?view=${demo.items.pod}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.gr-viewer-card .gr-cardv').waitFor();
  await page.waitForFunction(() => !!document.querySelector('.gr-viewer-pic img'));
  await floors(page, 360, '360 × 780, Pod with its card');
  await shot(page, 'viewer-card-360');
  await page.locator('.gr-viewer-card').scrollIntoViewIfNeeded();
  await shot(page, 'viewer-card-360-scrolled');
  // The Design's page: write card v3 from v2, then remove it.
  await page.goto(`${BASE}/groups/ep1/item/${demo.items.pod}`, { waitUntil: 'domcontentloaded' });
  await page.locator('main.gr .gr-cardp').waitFor();
  await page.getByRole('button', { name: 'Write card v3' }).click();
  ok('the form starts from v2: its choice, passages and words filled in', (await page.locator('#card-passages').inputValue()).includes('c4-b113') && (await page.locator('#card-story').inputValue()).includes('Zei, Bai and the crowd') && await page.getByRole('radio', { name: /Builds on the book/ }).isChecked());
  await page.locator('#card-passages').fill('c4-b113\nc4-b999');
  await page.locator('.gr-quote-preview .gr-error').first().waitFor();
  ok('the form shows the book\'s words for each block id typed, and says when one doesn\'t exist', /no block 999/.test(await text(page, '.gr-quote-preview .gr-error')) && (await text(page, '.gr-quote-preview blockquote')).includes(bookWords.slice(0, 60)));
  await page.locator('#card-passages').fill('c4-b113');
  await page.locator('#card-plausible').fill(bookWords.split(/\s+/).slice(0, 12).join(' '));
  await page.getByRole('button', { name: 'Save as card v3' }).click();
  await page.locator('.gr-card-form [role="alert"]').waitFor();
  ok('typing the book\'s words is refused, naming the block to cite', /book's words \(c4-b113\)\. Cite the block instead/.test(await text(page, '.gr-card-form [role="alert"]')), await text(page, '.gr-card-form [role="alert"]'));
  await shot(page, 'form-refused', true);
  await page.locator('#card-plausible').fill('(demo) In my words: the pods are the players\' seats.');
  await page.locator('#card-story').fill('(demo) Nate\'s story line for the pods.');
  await page.getByRole('button', { name: 'Save as card v3' }).click();
  await page.locator('.gr-cardv', { hasText: 'Card v3' }).waitFor();
  const v3 = (await podCard()).find((v) => v.n === 3)!;
  ok('card v3 is saved as Nate\'s; v1 and v2 are unchanged and listed under "Other card Versions"', !!v3 && /Nate's story line/.test(v3.story?.text ?? '') && /Other card Versions \(2\)/.test(await text(page, '.gr-cardp details summary')));
  await shot(page, 'design-page-v3', true);
  dialogs.length = 0;
  await page.getByRole('button', { name: 'Remove card v3' }).click();
  await page.waitForFunction(() => /^Card v2/.test(document.querySelector('.gr-cardp > .gr-cardv .gr-cardv-title')?.textContent ?? ''));
  const removed = (await podCard()).find((v) => v.n === 3)!;
  ok('Remove (after the confirm): v3 keeps only its number, who wrote it and when; the card shows v2 again', !!removed.removed && removed.story === null && /^Card v2/.test(await text(page, '.gr-cardp > .gr-cardv .gr-cardv-title')));
  ok('the confirm before removing v3 said nothing later loses a part, what is deleted, and that it can\'t be undone', dialogs.length === 1 && /^Remove card v3\?/.test(dialogs[0]) && /No later Version kept any of them/.test(dialogs[0]) && /can’t be undone/.test(dialogs[0]), dialogs.join(' | '));
  await page.locator('.gr-cardp details summary').click();
  // Removing v1 (the agent's): the confirm names card v2 and the two parts it kept from v1. Cancelled here: nothing goes.
  dialogs.length = 0; acceptDialogs = false;
  await page.getByRole('button', { name: 'Remove card v1' }).click();
  await page.waitForTimeout(300);
  acceptDialogs = true;
  const v1after = (await podCard()).find((v) => v.n === 1)!;
  ok('the confirm before removing v1 names card v2 and the parts it would lose (Where it comes from, Why it’s plausible); Cancel removes nothing', dialogs.length === 1 && dialogs[0].includes('card v2 (Where it comes from, Why it’s plausible)') && !v1after.removed, dialogs.join(' | '));
  ok('the removed Version says who removed it, and nothing of its words', /Removed by @naaate/.test(await text(page, '.gr-cardp details')) && !/Nate's story line/.test(await text(page, '.gr-cardp details')));
  await shot(page, 'design-page-removed', true);
  await ctx.close();
}

// --- Desktop, and a Review link --------------------------------------------------------------------------------------------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((s: string) => localStorage.setItem('snowmoon.signin', s), session);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/groups/ep1/item/${demo.items.pod}`, { waitUntil: 'domcontentloaded' });
  await page.locator('main.gr .gr-cardp').waitFor();
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('desktop: the Design\'s page with its card, no sideways scroll', sw <= 1440);
  await shot(page, 'design-page-desktop', true);
  await page.goto(`${BASE}/review/${demo.review}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const rv = await page.locator('body').innerText();
  ok('a Review link of the Study shows the pictures and no card (no summary, passages, card words or card notes)', /Pod/.test(rv) && !/\(demo\) The arena, its pods|Builds on the book|Zei, Bai and the crowd|Say how many pods|Card v/i.test(rv), rv.slice(0, 200));
  await shot(page, 'review-link-no-card', true);
  await ctx.close();
}

await browser.close();
console.log(`\n${bad ? `${bad} FAILED` : 'all passed'} (${n} screenshots in ${OUT})`);
process.exit(bad ? 1 : 0);
