/**
 * Reader UI floors, checked in a real browser at phone width (390px), light and dark.
 * Fails (exit 1) on any problem. Uses the locally installed Chrome (playwright-core).
 *
 *   npm run check:ui -- --url=http://localhost:3000
 *   npm run check:ui -- --url=… --inject-css='…'   plant an error; must fail
 *
 * - Text is at least 12px everywhere, including SVG text at its rendered scale.
 * - Touch targets are at least 44×44 on touch screens (pointer: coarse), counting the invisible
 *   hit area each control gets there (src/styles/shell.css); controls keep the prototype's visual
 *   size (owner, 2026-10-08). With a mouse there is no floor. Phone pages and the 1024 tablet run
 *   as touch screens. Exempt: links inside running text (WCAG 2.5.8's inline exception) and
 *   disabled controls drawn inside source screens.
 * - App chrome uses Crimson Pro or DM Mono only; source screens, lyric cards, SVGs,
 *   and in-world templates may use their own faces.
 * - Paper is #F4F2ED in light mode in every chapter. Datelines take the accent of
 *   their setting: #2E5A3A Veridia, #B3306E Dzego, ink otherwise.
 * - The first screen says: independent adaptation, not affiliated with the author; on the home
 *   page it says so in the dark hero (checkHome, with the home's other checks: How this works, Read from
 *   here, Just made, the Minpentai board).
 * - The live voting screens (c1-b18, c1-b31, c7-b6) start where the book shows them, move by
 *   keyboard, and Reset returns them, with no request made and no storage changed.
 * - The assistant (/assistant) meets the same floors signed out (9d), the reader's "Ask about this" (1a), its home (1d),
 *   the first-time notice (2), a thread with an answer and quote cards (3), an answer resting
 *   on a chapter summary with its notes line, "where was I" asking which chapter (2026-11-17,
 *   replacing the held-back screen 9b) and the daily limit (9c). The API is replayed from results recorded
 *   live (scripts/fixtures/chat-live-2026-10-07.json); quotes are checked against the
 *   stored text by test:chat. --shots=DIR also saves a screenshot of each.
 * - Make an image (/references/new; owner, 2026-10-10), light and dark: browse chapter 1, tap the first and last paragraph,
 *   the count and the 8-block cap's message, "Write the prompt" opens the composer (signed out: its sign-in prompt);
 *   search "kalimar" (chapter 1 ¶ 2, marked; tapping it chooses it); the deep link opens the prompt (invited, status
 *   mocked), bad ones fall back to browsing; no chapter or hit is marked by where you've read (owner, 2026-11-17). Its
 *   links: the Pictures page's button, "Make one from this passage" in the feed and "Make an image of this passage"
 *   on an image's page (fixture images) and on the assistant's quote cards, each with the same range, shown only
 *   where "Add an image" shows.
 * - Learn Minpentai's screens are full screen at 390 and in the 424 × 695 Farcaster frame (the frame
 *   fills the viewport, no site top bar, a × back to the site), and beside the rail at 1024 and up the desktop layout
 *   (2026-10-20): the stage large and 3:2, the text and footer in a column to its right (watch 2, lesson 5, practice). ?s= opens /minpentai/rule, the book's rule, tagged FROM THE BOOK, citing c4-b5 and c4-b7, with its
 *   GitHub write-up.
 * - Minpentai Play (Design's "Minpentai Play", owner 2026-10-09): ?mode=play opens the hub with Learn, Play and
 *   Free play; ?mode=free opens free play; a practice match starts, takes a glider and ends its turn; ⤢ makes it
 *   full screen (the site's top bar hidden, the board upright) at 390 and in the Farcaster frame; every Play screen is
 *   labelled RULES INVENTED FOR THIS EDITION; /minpentai/rules is Design's rules page. No sideways scroll.
 * - The Minpentai kit (/minpentai/build, 2026-10-20): linked from the hub, labelled Book, Invented and Draft, not
 *   affiliated; 152 passages, chapters 2–14 shown, chapters 15 on under Spoilers, closed until opened.
 * - AI labels as rendered (owner, 2026-10-09): on the chapter (seeded images, the readers' strip,
 *   the narration credit), the listen view's player, the feed, an image's page, the composer's draft
 *   and preview, and the moderators' queue, every AI image and the narration control carry the label
 *   button (button.ai-label, aria-haspopup="dialog", shown) whose visible text says "AI" and names who
 *   made it (" · by …"). An AI image is any rendered <img> at least 64×64 CSS px: every picture on
 *   these screens is generated, and UI marks are SVG or smaller. Its label is looked for in its own
 *   figure, list item or section. Readers' images come from local data: check:ui starts this
 *   checkout's production build a second time (.next, so build first) on a free port against an
 *   in-memory database with two published readers' images (scripts/fixtures/reader-images-db.ts);
 *   sign-in, the composer's status and the queue are mocked in the browser.
 * - The account at the foot of the rail and the menu sheet (owner, 2026-10-18): signed out it offers "Sign in with
 *   Farcaster", then "Sign in with a wallet", as equals (owner, 2026-10-30: the same size and look, a line under each;
 *   also on /you and in the composer's sign-in step; no Lens or Bluesky while they are off); a wallet session (planted in
 *   storage, nothing signed; the assistant's status answers it 403, as for a wallet not linked to Farcaster) stays
 *   signed in on load, and shows its shortened address and a Sign out that ends it; a Farcaster session shows
 *   the Farcaster name and no wallet option. The name is a link to the You page (/you), and the top bar shows an
 *   avatar linking there, between ? and the menu, only when signed in; /you signed out meets the floors and shows
 *   only the sign-in offer (owner, 2026-10-18).
 * - The You page signed in (2026-11-05), at 390, light and dark, for a Lens, a Bluesky, a Farcaster and a wallet account
 *   (planted in storage; /api/you from fixtures here): the account's own network beside its name, no row without a
 *   value, a Lens or Bluesky account's public-page and Wallet lines about that account, one button style; "Link a
 *   Bluesky account" starts at bsky.social, its error shows once, and "Use another server or handle" opens the handle
 *   box filled in with the last handle; the assistant says "Asking questions needs a Farcaster account." Signed out,
 *   /you's rail and menu don't repeat the page's sign-in buttons.
 * - The assistant's panel for each kind of sign-in (step 1 of "the assistant for any account", 2026-11-05), at 390,
 *   light and dark, with /api/chat/status answered here as the server answers (src/lib/chat/gate.ts, following
 *   ASSISTANT.anyAccount): signed out, the "Sign in to ask questions" heading and the line on who can ask; signed in
 *   with Farcaster (and, switch on, Lens or Bluesky with no decision yet), the assistant's home and no "Sign in" heading;
 *   refused (a wallet; switch off, Lens or Bluesky; switch on, a Lens account with a kept fail), no "Sign in" heading,
 *   the gate's refusal (src/lib/chat/who-can-ask.ts) once, a link to the You page for Lens and Bluesky, and for a
 *   wallet only the ways that can ask.
 * - The owner's image review (/you/illustrations, owner 2026-10-23) at 390, light and dark: signed out, the floors and
 *   the sign-in offer only; as the owner (API replayed from scripts/fixtures/illustration-review.json), worst first,
 *   in the owner's order (wrong, partly with a double, partly, matches, not checked), each item with its passage, its
 *   image's AI label, the check labelled AI with its model, Keep / Regenerate with my note / Drop, a saved decision
 *   shown, the finding with its fix line, the note box with the publication line, pre-filled with the fix line labelled
 *   "Drafted by the image check (Argon finding, gpt-oss-120b fix line)" and marked when edited; anyone else sees only the owner line.
 * - The remix challenge (/challenge, 2026-10-31): the floors, light and dark, the "Draft wording" line, its six characters in order, the
 *   deadline (in its one line), the "Rules" link, no sideways scroll; /challenge/rules (the short page's rules, owner
 *   2026-11-04): the floors, the deadline in Pacific time, who can enter, the rules, admins not eligible for rewards. As a landing page (owner,
 *   2026-11-04), on local data (scripts/fixtures/challenge-db.ts) at 390 light and dark, in the 424 × 695 Farcaster
 *   frame and at 1440: the cards in CHALLENGE.characters' order (branch challenge-moments, 2026-11-05): Zei's big
 *   picture with its AI label saying the look is this edition's, the line marked as this edition's summary (and
 *   "Draft wording" until approved), facts opening the book's words with their block, "Moments picked by @naaate" with
 *   "Ch N" on every chip, every picture opening its remix screen, a random three of Zei's remixes and "Show more", no
 *   count, "More about Zei" opening with "May spoil later chapters." and "Where Zei appears" loading its passages; no
 *   random block; the feed, every remix newest first, the filter showing Bai's only, and Gladias' empty state.
 *   While it is admin-only (CHALLENGE.public off; owner, 2026-11-04): signed out, status 404 with nothing of the
 *   challenge in the HTML or on screen; the landing checks on local data then wait for CHALLENGE.public.
 * - A remix page as a landing page (owner, 2026-11-04), on this checkout's build and the fixture database, at 390 (light,
 *   dark) and 1440: at the top, the front view big, the maker, the AI label, a big Remix button to that version's remix
 *   form (or, outside the entry window, the line in its place), signed out the line on the challenge and its dates
 *   linking /challenge (gone signed in), the like slot empty while likes are off, no sideways scroll; a hidden remix
 *   and a draft answer 404 with no picture. While the challenge is admin-only (CHALLENGE.public off): no landing, no
 *   Remix button and no challenge words on the page at all, signed out.
 * - The footer line (owner's legal starter, 2026-10-09) reads exactly as written, with Terms, Privacy
 *   and Source linked, at the foot of About, in the menu sheet and at the bottom of the rail; not on a
 *   phone's reading screen. /terms and /privacy meet the floors.
 */
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import { chromium, devices, webkit, type Browser, type Page, type Route } from 'playwright-core';
import QRCode from 'qrcode';
import { BOOK_MENTIONS } from '../src/lib/character-order';
import { ASSISTANT, CHALLENGE, REHEARSAL, SIGN_IN_METHODS, SUPPORT } from '../src/lib/config';
import { CHARACTER_REMIX } from '../src/lib/character-remix';
import { REHEARSAL_BASE_IDS } from '../src/lib/challenge/rehearsal-switch';
import { SIGN_IN_CHOICES } from '../src/lib/sign-in-text';
import { CHALLENGE_LINKS } from '../src/lib/challenge/landing-wording';
import { ASK_WORDING, type AccountKind } from '../src/lib/chat/who-can-ask';
import { NOTE_WORDING } from '../src/lib/chat/notes';

/** The ways to sign in that are on (SIGN_IN_METHODS, in order; the sign-in release of 2026-11-05 turns Lens and Bluesky on). */
const SIGN_IN_ON = SIGN_IN_METHODS.filter((m) => m.on).map((m) => m.id);
const SIGN_IN_OFF = SIGN_IN_METHODS.filter((m) => !m.on).map((m) => m.id);
const SIGN_IN_LABELS = SIGN_IN_ON.map((id) => SIGN_IN_CHOICES[id].label).join(' | ');
/** A selector for a sign-in that is off, under `scope` (null when every way is on). */
const offSelector = (scope = '') => (SIGN_IN_OFF.length ? SIGN_IN_OFF.map((id) => `${scope} [data-method="${id}"]`.trim()).join(', ') : null);
import { requireTarget } from './lib/target';
import { phase } from '../src/lib/challenge/rules';

/**
 * Whether the remix screen is open now (owner, 2026-12-02): the challenge's own dates (CHALLENGE.dates, through phase()),
 * as /api/challenge/make decides it. After the close, /challenge/make answers "not found" (its data request 404s), so
 * the checks below look for that instead of the remix screen.
 */
const makingOpenNow = () => CHALLENGE.public && phase(new Date()) !== 'closed';

/**
 * After the close: the challenge's remix screen is gone. Before "Remix a character" (owner, 2026-12-04) it showed the
 * site's not-found and its data request answered 404; with it, /challenge/make sends to the tool's screen under
 * /references, which draws the remix screen and names no challenge. A production that doesn't serve the tool yet (no
 * redirect) is held to the old rule.
 */
async function checkMakeClosed(page: Page, origin: string, from: string, tag: string) {
  await page.goto(`${origin}/challenge/make?from=${from}`, { waitUntil: 'load' });
  if (new URL(page.url()).pathname === `${CHARACTER_REMIX.base}/make`) {
    if (!(await page.locator('#mk-words').first().waitFor({ timeout: 30000 }).then(() => true, () => false))) fail(`/challenge/make ${tag} (closed): sent to "${CHARACTER_REMIX.label}", but its remix screen isn't drawn`);
    const text = (await page.locator('.mk-page').first().innerText().catch(() => '')) ?? '';
    if (/challenge|entry|entries|submit/i.test(text)) fail(`${CHARACTER_REMIX.base}/make ${tag}: names the challenge or entries ("${text.match(/challenge|entry|entries|submit/i)?.[0]}")`);
    return;
  }
  const shown = await page.getByText('This page could not be found').first().waitFor({ timeout: 30000 }).then(() => true, () => false);
  if (!shown) fail(`/challenge/make ${tag} (closed): doesn't show "This page could not be found" after the challenge closed`);
  if (await page.locator('.mk-styles, .mk-make, #mk-words').count()) fail(`/challenge/make ${tag} (closed): still draws the remix screen after the challenge closed`);
  const api = await page.evaluate(async (f) => (await fetch(`/api/challenge/make?from=${encodeURIComponent(f)}`)).status, from);
  if (api !== 404) fail(`/challenge/make ${tag} (closed): its data request answers ${api}, not 404`);
}

const arg = (name: string) => process.argv.slice(2).find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const BASE = requireTarget('check:ui');
const INJECT = arg('inject-css');
const SHOTS = arg('shots');
/** A published style or sheet to check too (its version id), when the database has one. */
const DESIGN = arg('design');
const MIN_TEXT = 12;
const MIN_TAP = 44;
const PAPER = 'rgb(244, 242, 237)';
const ACCENT: Record<string, string> = { veridia: 'rgb(46, 90, 58)', dzego: 'rgb(179, 48, 110)' };
const INK = 'rgb(29, 29, 27)';
const IN_WORLD = '.device-view, .dz-card, svg, [data-template]';
/** Learn screens at /minpentai (src/app/minpentai/learn.tsx: 8 watch, 7 lessons, under the hood, practice). */
const MINPENTAI_LESSONS = 17;
/** Their addresses (owner, 2026-10-20: ?lesson=1 is lesson 1): ?watch=1…8, ?lesson=1…8 (8 is Under the hood), ?mode=practice. */
const MINPENTAI_ADDRESSES = [...Array.from({ length: 8 }, (_, i) => `watch=${i + 1}`), ...Array.from({ length: 8 }, (_, i) => `lesson=${i + 1}`), 'mode=practice'];
/** Under the hood runs the book's rule (c4-b5); every other Learn screen is the game invented for this edition. */
const MINPENTAI_HOOD = 'lesson=8';
/** Lesson 1's title (src/lib/minpentai/learn-text.ts, lessons.goal). */
const MINPENTAI_LESSON_1 = 'Keep your towers. Destroy theirs.';
/** The owner's exact sentences (2026-10-20, before posting the tutorial link), and where each must appear. */
/** Removed from every Learn screen (owner, 2026-11-03); checked to appear nowhere. */
const REMOVED_BROADCAST = 'as the book describes it, has four players';
const OWNER_TEACH = "A ring marks each tower lost, square broken and crash, even in the dark. Shown here to teach. In a real match, you'll only see the hits your towers light.";
const OWNER_AMBER = "Shown here to teach. In a real match, you'll only see outlines where they start.";
const OWNER_CELLS = 'In the book, pieces are made of cells. Here you play with whole squares.';

const failures: string[] = [];
const fail = (msg: string) => failures.push(msg);

/** The last page open() went to, so a step that breaks after it is named (see the catch at the end). */
let lastOpened = '(none yet)';

async function open(page: Page, path: string) {
  lastOpened = path;
  // On a timeout, say which requests were still open (owner, 2026-10-29: root-cause the /minpentai?watch=1 timeouts,
  // don't rerun them away).
  const pending = new Map<object, string>();
  const started = (r: { url: () => string; resourceType: () => string }) => pending.set(r, `${r.resourceType()} ${r.url().replace(BASE, '')}`);
  const ended = (r: object) => pending.delete(r);
  page.on('request', started);
  page.on('requestfinished', ended);
  page.on('requestfailed', ended);
  try {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
  } catch (e) {
    throw new Error(`${path} didn't go quiet: ${pending.size} request(s) still open: ${[...pending.values()].slice(0, 20).join(' | ')}`, { cause: e });
  } finally {
    page.off('request', started);
    page.off('requestfinished', ended);
    page.off('requestfailed', ended);
  }
  if (INJECT) await page.addStyleTag({ content: INJECT });
  await page.evaluate(() => document.fonts.ready);
}

const LIVE = JSON.parse(readFileSync(new URL('./fixtures/chat-live-2026-10-07.json', import.meta.url), 'utf8')) as {
  results: { question: string; limit: number; result: { state: string; left?: number } }[];
};

async function shot(page: Page, name: string, scheme: string) {
  if (!SHOTS) return;
  // Let opening animations finish (not endless ones, like the "reading" pulse).
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
  await page.screenshot({ path: `${SHOTS}/${name}-${scheme}.png`, fullPage: false });
}

/** Learn's lessons and practice on a phone or in the Farcaster frame: full screen, with a way back to the site. */
async function checkLearnFullScreen(page: Page, where: string) {
  const box = await page.locator('.ml-learn').boundingBox();
  const vp = page.viewportSize()!;
  if (!box || Math.abs(box.x) > 1 || Math.abs(box.y) > 1 || Math.abs(box.width - vp.width) > 1 || Math.abs(box.height - vp.height) > 1) {
    fail(`${where}: Learn is not full screen (${box ? `${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}×${Math.round(box.height)}` : 'no frame'} in ${vp.width}×${vp.height})`);
  }
  if (await page.locator('.topbar').isVisible()) fail(`${where}: the site's top bar shows above Learn`);
  const exit = page.locator('.ml-exit');
  if (!(await exit.isVisible()) || (await exit.getAttribute('href')) !== '/') fail(`${where}: no visible × back to the site`);
}

/** The selection's options are all inside the viewport (owner, 2026-10-10: they went off the side on a phone). */
async function checkSelectionFits(page: Page, where: string) {
  const out = await page.$$eval('.selection-actions > *', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent ?? '').trim(), l: r.left, r: r.right, w: innerWidth }; }));
  if (!out.length) fail(`${where}: no selection options shown`);
  for (const o of out) if (o.l < 0 || o.r > o.w + 0.5) fail(`${where}: "${o.t}" is off the side of the screen (${Math.round(o.l)}–${Math.round(o.r)} of ${o.w}px)`);
  return out.length;
}

/** Screens 1a, 1b, 9d, 1d, 2, 3, the notes line, "which chapter" and 9c, with the chat API replayed from the live run. */
async function checkAssistant(page: Page, scheme: string) {
  // 1a: select a passage in the reader; "Ask about this" appears beside "Share quote".
  await open(page, '/chapter/1');
  await page.evaluate(() => {
    const p = document.querySelector('#c1-b19')!;
    p.scrollIntoView({ block: 'center' });
    const r = document.createRange();
    r.selectNodeContents(p);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(r);
  });
  const ask = await page.waitForSelector('.selection-actions a');
  if ((await ask.getAttribute('href')) !== '/assistant?block=c1-b19') fail(`/chapter/1: "Ask about this" points to ${await ask.getAttribute('href')}`);
  await checkFloors(page, '/chapter/1 (1a selection)', scheme);
  await checkSelectionFits(page, `/chapter/1 (${scheme}, selection, signed out)`);
  await shot(page, '1a-selection', scheme);
  await page.evaluate(() => getSelection()!.removeAllRanges());
  // 1b: the chapter's own link.
  await page.evaluate(() => document.querySelector('.ask-chapter')!.scrollIntoView({ block: 'center' }));
  await shot(page, '1b-chapter-link', scheme);
  // The chapter sheet: opens on the current chapter, closes on Escape, gives focus back.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('.chapter-bar-button');
  await page.waitForSelector('.chapter-sheet');
  const focused = await page.evaluate(() => Boolean(document.activeElement?.closest('.chapter-sheet')));
  if (!focused) fail('/chapter/1: opening the chapter sheet does not move focus into it');
  if (!(await page.locator('.cs-current-name').textContent())?.includes('Chapter 1')) fail('/chapter/1: the chapter sheet does not lead with the current chapter');
  await checkFloors(page, '/chapter/1 (chapter sheet)', scheme);
  await shot(page, '1b-chapter-sheet', scheme);
  await page.keyboard.press('Escape');
  if (await page.locator('.chapter-sheet').count()) fail('/chapter/1: Escape does not close the chapter sheet');
  if (!(await page.evaluate(() => document.activeElement?.classList.contains('chapter-bar-button')))) fail('/chapter/1: focus does not return to the chapter button');

  await page.evaluate(() => localStorage.clear());
  await open(page, '/assistant');
  await page.waitForSelector('.as-signed-out');
  await checkFloors(page, '/assistant (9d signed out)', scheme);
  await shot(page, '9d-signed-out', scheme);

  // The book's own words for the cited note's passage, as the app renders them (stored text, never the model's).
  const NOTE_BLOCK = (JSON.parse(readFileSync(path.join(process.cwd(), 'content/snowmoon/text/chapter-1.json'), 'utf8')) as { blocks: { idx: number; content: string }[] }).blocks.find((b) => b.idx === 19)!;
  const NOTE_QUOTE = { id: 'c1-b19', chapter: 1, label: 7, html: NOTE_BLOCK.content };
  let left = 30;
  const replies: { state: string; left?: number; [k: string]: unknown }[] = [
    LIVE.results[0].result,
    // Refused, with links to what the question names (owner, 2026-11-18).
    { state: 'unsupported', left: 2, see: [{ href: '/challenge/gladias', label: 'Learn more about Gladias' }, { href: '/chapter/1', label: 'Chapter 1 in brief' }] },
    // A claim cited to a chapter summary by its label (branch chat-cites): the note's name, its passages folded under it.
    { state: 'answer', left: 1, parts: [{ type: 'text', text: 'Gladias is asked to rate a building ' }, { type: 'note', label: 'summary c1 §1' }, { type: 'text', text: '.' }], quotes: [NOTE_QUOTE], notes: [NOTE_WORDING.summary], noteCites: [{ label: 'summary c1 §1', title: 'Chapter 1 summary, part 1', sources: [NOTE_QUOTE.id] }], guard: 'ok', dropped: 0, regenerated: false },
    // No answer passed the check, even after the retry (owner, 2026-11-18): the routed notes as written, no model text.
    { state: 'notes', left: 1, notes: [{ label: 'summary c1 §1', title: 'Chapter 1 summary, part 1', text: 'Gladias is chosen at random to rate the look of a building.', sources: [NOTE_QUOTE.id] }], lines: [NOTE_WORDING.summary], quotes: [NOTE_QUOTE] },
    { state: 'which' },
    { state: 'limit', left: 0 },
  ];
  const sentBodies: { position?: unknown; limit?: unknown }[] = [];
  await page.route('**/api/chat/status', (r) =>
    r.fulfill({ json: { available: true, model: 'gpt-oss-120b', host: 'Vercel AI Gateway', provider: 'Groq', perDay: 30, left } }),
  );
  await page.route('**/api/chat/ask', (r) => {
    const next = replies.shift()!;
    sentBodies.push(JSON.parse(r.request().postData() ?? '{}'));
    left = typeof next.left === 'number' ? next.left : left;
    return r.fulfill({ json: next });
  });
  await page.evaluate(() => localStorage.setItem('snowmoon.read-to', '3'));
  await open(page, '/assistant');
  await page.waitForSelector('.as-start');
  await checkFloors(page, '/assistant (1d home)', scheme);
  await shot(page, '1d-home', scheme);

  // 1a, in the assistant: the passage card (the stored text) and starter questions.
  await open(page, '/assistant?block=c1-b19');
  await page.waitForSelector('.as-passage blockquote');
  const card = await page.textContent('.as-passage blockquote');
  if (!card?.includes('cryptographic sortition')) fail(`/assistant?block=c1-b19: the passage card is not the stored text (${card?.slice(0, 60)})`);
  if ((await page.locator('.as-starter').count()) !== 3) fail('/assistant?block=: no starter questions in an empty thread');
  await checkFloors(page, '/assistant (1a thread)', scheme);
  await shot(page, '1a-thread', scheme);
  await page.evaluate(() => localStorage.removeItem('snowmoon.ask.threads.v1'));
  await open(page, '/assistant');
  await page.waitForSelector('.as-start');

  await page.click('.as-start');
  await page.fill('#as-q', LIVE.results[0].question);
  await page.click('.as-send');
  await page.waitForSelector('.as-sheet');
  await checkFloors(page, '/assistant (2 notice)', scheme);
  await shot(page, '2-notice', scheme);
  await page.click('.as-check input');
  await page.click('.as-primary');
  await page.waitForSelector('.as-quote');
  const host = await page.textContent('.as-foot');
  if (!host?.includes('Vercel AI Gateway')) fail(`/assistant: the footer does not name the host (${host})`);
  await checkFloors(page, '/assistant (3 thread)', scheme);
  await shot(page, '3-thread', scheme);
  // "Make an image of this passage" on each quote card, where "Add an image" shows (an invited FID; session mocked):
  // the cited block only goes in the link, nothing from the conversation.
  {
    const signIn = (on: boolean) =>
      page.evaluate((on) => {
        const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
        if (on) localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `x.${b64({ sub: 6786, exp: 4102444800 })}.y`, fid: 6786, username: 'check', exp: 4102444800 }));
        else localStorage.removeItem('snowmoon.signin');
        window.dispatchEvent(new Event('snowmoon:signin'));
      }, on);
    if (await page.locator('.as-make').count()) fail(`/assistant (${scheme}): "Make an image" shows on quote cards signed out`);
    await signIn(true);
    await page.waitForSelector('.as-make', { timeout: 5000 }).catch(() => fail(`/assistant (${scheme}): no "Make an image of this passage" on the quote cards`));
    const cards = await page.locator('.as-quote:not(.as-passage)').evaluateAll((els) =>
      els.map((e) => ({ reader: e.querySelector('figcaption a')?.getAttribute('href') ?? '', make: e.querySelector('.as-make')?.getAttribute('href') ?? '' })),
    );
    for (const c of cards) {
      const m = c.reader.match(/^\/chapter\/(\d+)#c\d+-b(\d+)$/);
      const want = m ? `/references/new?chapter=${m[1]}&start=${m[2]}&end=${m[2]}` : '?';
      if (c.make !== want) fail(`/assistant (${scheme}): a quote card's "Make an image" points to ${c.make || 'nothing'}, not ${want}`);
    }
    if (!cards.length) fail(`/assistant (${scheme}): no quote cards to check "Make an image" on`);
    await checkFloors(page, '/assistant (3 thread, Make an image links)', scheme);
    await signIn(false);
  }

  if (!(await page.locator('.as-testing').isVisible())) fail('/assistant: no "Testing" label');
  await page.fill('#as-q', LIVE.results[1].question);
  await page.click('.as-send');
  await page.waitForSelector('text=the passages don’t say');
  const see = await page.locator('.as-see a').evaluateAll((as) => as.map((a) => `${a.textContent}=${a.getAttribute('href')}`));
  if (see.join(' | ') !== 'Learn more about Gladias=/challenge/gladias | Chapter 1 in brief=/chapter/1') fail(`/assistant (${scheme}): "the passages don't say" links read ${see.join(' | ') || 'nothing'}`);
  await checkFloors(page, '/assistant (unsupported)', scheme);
  await shot(page, '3b-unsupported', scheme);

  // The whole book (owner, 2026-11-17): no chapter picker or "Answering from ch 1–n"; the request carries no limit, only
  // the reader's chapter as a hint (snowmoon.read-to is 3 here).
  if (await page.locator('.as-limit, .as-picker').count()) fail(`/assistant (${scheme}): a chapter limit or picker still shows in the thread`);
  if (sentBodies.some((b) => 'limit' in b)) fail(`/assistant (${scheme}): a question was sent with a chapter limit`);
  if (sentBodies[0]?.position !== 3) fail(`/assistant (${scheme}): the reader's chapter isn't sent as the hint (${JSON.stringify(sentBodies[0])})`);
  await page.fill('#as-q', 'What happens in chapter 1?');
  await page.click('.as-send');
  await page.waitForSelector('.as-notes .as-note');
  const noteLine = (await page.locator('.as-notes .as-note').first().textContent())?.trim();
  if (noteLine !== NOTE_WORDING.summary) fail(`/assistant (${scheme}): the notes line reads "${noteLine}", not the summaries' AI label`);
  // The note citation: its name, with the passage it rests on folded under it until opened.
  const noteCite = (await page.locator('.as-note-cite > summary').first().textContent())?.trim() ?? '';
  if (!noteCite.startsWith('Chapter 1 summary, part 1')) fail(`/assistant (${scheme}): a note citation reads "${noteCite}", not the note's name`);
  if (await page.locator('.as-note-cite .as-quote').first().isVisible()) fail(`/assistant (${scheme}): a note citation's passages aren't folded`);
  await page.click('.as-note-cite > summary');
  if (!(await page.locator('.as-note-cite .as-quote').first().isVisible())) fail(`/assistant (${scheme}): a note citation doesn't open to its passages`);
  await page.evaluate(() => document.querySelector('.as-notes')?.scrollIntoView({ block: 'center' }));
  await checkFloors(page, '/assistant (notes line)', scheme);
  await shot(page, '3c-notes-line', scheme);
  await page.fill('#as-q', 'Who is Gladias?');
  await page.click('.as-send');
  await page.waitForSelector('.as-notes-written');
  const written = page.locator('.as-notes-written');
  if (!(await written.locator('.as-label').textContent())?.includes('From the reviewed notes')) fail(`/assistant (${scheme}): the notes reply has no "From the reviewed notes" label`);
  if (!(await written.locator('h3').first().textContent())?.includes('Chapter 1 summary, part 1')) fail(`/assistant (${scheme}): the notes reply doesn't name its note`);
  if ((await written.locator('.as-notes .as-note').first().textContent())?.trim() !== NOTE_WORDING.summary) fail(`/assistant (${scheme}): the notes reply doesn't say who wrote the note`);
  if (await written.locator('.as-quote').first().isVisible()) fail(`/assistant (${scheme}): the notes reply's passages aren't folded`);
  await written.locator('.as-book-words > summary').first().click();
  if (!(await written.locator('.as-quote').first().isVisible())) fail(`/assistant (${scheme}): the notes reply's passages don't open`);
  await page.evaluate(() => document.querySelector('.as-notes-written')?.scrollIntoView({ block: 'center' }));
  await checkFloors(page, '/assistant (notes as written)', scheme);
  await shot(page, '3d-notes-as-written', scheme);
  await page.fill('#as-q', 'where was I?');
  await page.click('.as-send');
  await page.waitForSelector('.as-which select');
  await page.evaluate(() => document.querySelector('.as-which')?.scrollIntoView({ block: 'center' }));
  await checkFloors(page, '/assistant (which chapter)', scheme);
  await shot(page, '9b-which-chapter', scheme);
  await page.fill('#as-q', LIVE.results[3].question);
  await page.click('.as-send');
  await page.waitForSelector('.as-stop');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await checkFloors(page, '/assistant (9c limit)', scheme);
  const zeroLeft = await page.locator('.as-label', { hasText: /left today/ }).count();
  if (zeroLeft !== 1) fail(`/assistant (9c): "left today" shown ${zeroLeft} times, not once`);
  await shot(page, '9c-limit', scheme);

  await page.unroute('**/api/chat/status');
  await page.unroute('**/api/chat/ask');
  await page.evaluate(() => localStorage.clear());
}

const LEGAL_LINE = 'Snowmoon Party · operated by Lum LLC · independent, not affiliated with the author · book and adaptations GPL v3 · Terms · Privacy · Source' + (SUPPORT.linked ? ' · Support the We Are Lum team' : '');
const WALLET_ADDRESS = '0x1234567890abcdef1234567890abcdef12345678';
/** A wallet session in storage, as saveWalletSession keeps it (src/lib/client-auth.ts); never sent anywhere here. */
const plantWallet = (address: string) => {
  const body = btoa(JSON.stringify({ sub: 'w', exp: 4102444800 })).replace(/=+$/, '');
  localStorage.setItem('snowmoon.wallet', JSON.stringify({ token: `x.${body}.y`, address, short: `${address.slice(0, 6)}…${address.slice(-4)}`, exp: 4102444800 }));
};
/**
 * Plant the wallet session, and answer the assistant's status as the server answers a wallet that isn't linked to a
 * Farcaster account: 403, which keeps the session (owner, 2026-10-22, src/app/api/chat/status/route.ts). The planted
 * token isn't a real one, so the server itself would answer 401, and a 401 ends a wallet session (client-auth.ts).
 * Only requests carrying the planted token are answered here; the rest go on to the server.
 */
async function plantWalletSession(page: Page) {
  const planted = `Bearer x.${btoa(JSON.stringify({ sub: 'w', exp: 4102444800 })).replace(/=+$/, '')}.y`;
  await page.route('**/api/chat/status', (r) =>
    r.request().headers().authorization === planted ? r.fulfill(chatStatusFor('wallet')) : r.fallback(),
  );
  await page.evaluate(plantWallet, WALLET_ADDRESS);
}
/** The account inside `within` (src/components/app-shell.tsx: Account in the rail, MenuAccount at the top of the
 *  phone menu): signed out, Farcaster then a wallet, as equals (owner, 2026-10-30). */
const accountIn = (within: string) => `${within} .menu-account`;
async function checkAccountSignedOut(page: Page, within: string, where: string) {
  const acct = page.locator(accountIn(within));
  // Signed out on the website (2026-11-06, Garance): one "Sign in" button, closed, and no way to sign in shown until it
  // is pressed; pressed, every way that is on (the checks below).
  const opener = acct.locator('button.signin-open');
  await opener.waitFor({ timeout: 10000 }).catch(() => {});
  const first = await acct.locator('button').evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => e.textContent?.trim()));
  if (first.join(' | ') !== 'Sign in') fail(`${where}: signed out, the account shows "${first.join(' | ')}" (want one "Sign in" button)`);
  if ((await opener.getAttribute('aria-expanded').catch(() => null)) !== 'false') fail(`${where}: the "Sign in" button doesn't say it is closed (aria-expanded)`);
  if (await acct.locator('.signin-choice').count()) fail(`${where}: the ways to sign in show before "Sign in" is pressed`);
  await opener.click().catch(() => fail(`${where}: no "Sign in" button to press`));
  await acct.locator('button', { hasText: 'Sign in with a wallet' }).waitFor({ timeout: 10000 }).catch(() => {});
  // The small "Use another server or handle" link under "Sign in with Bluesky" (2026-11-05) is not a way to sign in.
  const names = await acct.locator('button:not(.social-other)').evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => e.textContent?.trim()));
  if (names.join(' | ') !== SIGN_IN_LABELS) fail(`${where}: signed out, the account offers "${names.join(' | ')}" (want ${SIGN_IN_LABELS})`);
  if (SIGN_IN_ON.includes('bluesky')) {
    const other = (await acct.locator('[data-method="bluesky"] button.social-other').innerText().catch(() => '')).trim();
    if (other !== 'Use another server or handle') fail(`${where}: no "Use another server or handle" link under "Sign in with Bluesky" (${other || 'none'})`);
  }
  // The phone menu and the wide-screen rail (owner, 2026-10-19): in the menu first in the sheet; in both, two full-width buttons at least 48px tall in the menu's
  // main font, and the owner's line under them.
  const firstInSheet = await page.evaluate(() => {
    const a = document.querySelector('.menu-sheet .menu-account');
    const n = document.querySelector('.menu-sheet .nav-list');
    return !!a && !!n && !!(a.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  if (within === '.menu-sheet' && !firstInSheet) fail(`${where}: the account is not above the menu's items`);
  // Farcaster and a wallet as equals (owner, 2026-10-30; src/components/sign-in-choices.tsx): the same box, the same
  // fill, border, font and weight, each with one line under it; only the ways that are on (no Lens or Bluesky yet).
  const boxes = await acct.locator('button.menu-signin').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      const st = getComputedStyle(e);
      const box = e.closest('.menu-account') as HTMLElement;
      const bs = getComputedStyle(box);
      const inner = box.clientWidth - parseFloat(bs.paddingLeft) - parseFloat(bs.paddingRight);
      const line = e.closest('.signin-choice')?.querySelector('.signin-choice-line')?.textContent?.trim() ?? '';
      return { w: r.width, h: r.height, full: r.width >= inner - 1, font: st.fontFamily, size: st.fontSize, weight: st.fontWeight, bg: st.backgroundColor, border: st.border, line };
    }),
  );
  const label = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-label').trim());
  for (const [i, b] of boxes.entries()) {
    if (b.h < 48) fail(`${where}: sign-in button ${i + 1} is ${b.h}px tall (want at least 48)`);
    if (!b.full) fail(`${where}: sign-in button ${i + 1} is not full width`);
    if (/mono/i.test(b.font) || (label && b.font.includes(label))) fail(`${where}: sign-in button ${i + 1} is in the label (mono) font`);
    if (!b.line) fail(`${where}: sign-in button ${i + 1} has no line under it saying what it is`);
  }
  if (boxes.length !== SIGN_IN_ON.length) fail(`${where}: ${boxes.length} sign-in buttons (want ${SIGN_IN_ON.length})`);
  else {
    const [a, ...others] = boxes;
    for (const c of others) {
      if (Math.abs(a.w - c.w) > 0.5 || Math.abs(a.h - c.h) > 0.5) fail(`${where}: the sign-in buttons are not the same size (${a.w}x${a.h} and ${c.w}x${c.h})`);
      if (a.bg !== c.bg || a.border !== c.border || a.font !== c.font || a.size !== c.size || a.weight !== c.weight) fail(`${where}: the sign-in buttons are not styled alike (${JSON.stringify([a, c])})`);
    }
  }
  const off = offSelector();
  if (off && (await acct.locator(off).count())) fail(`${where}: a sign-in that is switched off (${SIGN_IN_OFF.join(', ')}) is shown`);
  const note = (await acct.locator('.menu-signin-note').textContent())?.trim();
  if (note !== 'Signing in is free. It’s a signature, not a payment.') fail(`${where}: the line under the buttons reads "${note}"`);
  if (await acct.locator('.wallet-sign-in .ic-note:not([role=alert])').count()) fail(`${where}: the wallet's own note still shows in the menu`);
}
/**
 * A Bluesky sign-in that comes back with an error (2026-11-06, branch signin-error-visible): the return page shows it at
 * once, in an alert (Bluesky's own wording, not Lens's "signature was declined"), with every way to sign in that is on
 * right under it; the rail and the menu don't repeat them there. Only while Bluesky sign-in is on (the page is 404 off).
 */
async function checkSignInFailedShows(page: Page, where: string, scheme: string) {
  if (!SIGN_IN_ON.includes('bluesky')) return;
  await open(page, '/about');
  await page.evaluate(() => {
    ['snowmoon.signin', 'snowmoon.wallet', 'snowmoon.social'].forEach((k) => localStorage.removeItem(k));
    sessionStorage.setItem('snowmoon.bluesky.pending', 'sealed-by-the-check');
  });
  await page.goto(`${BASE}/sign-in/bluesky?error=access_denied&state=x`, { waitUntil: 'networkidle' });
  const alert = page.locator('main [role="alert"]').first();
  await alert.waitFor({ timeout: 10000 }).catch(() => fail(`/sign-in/bluesky ${where} (${scheme}): a failed sign-in shows no error`));
  const text = ((await alert.textContent().catch(() => '')) ?? '').trim();
  if (!/You’re not signed in\./.test(text) || !/Bluesky didn’t sign you in/.test(text)) fail(`/sign-in/bluesky ${where} (${scheme}): the error reads "${text}"`);
  if (!(await alert.isVisible())) fail(`/sign-in/bluesky ${where} (${scheme}): the error is not visible`);
  const ways = await page.locator('main .signin-failed .signin-choice').evaluateAll((els) => els.map((e) => e.getAttribute('data-method')).join(','));
  if (ways !== SIGN_IN_ON.join(',')) fail(`/sign-in/bluesky ${where} (${scheme}): under the error, the ways to sign in are "${ways}" (want ${SIGN_IN_ON.join(',')})`);
  if (await page.locator('.rail .signin-choice, .rail .signin-open, .menu-sheet .signin-choice').count()) fail(`/sign-in/bluesky ${where} (${scheme}): the rail or menu repeats the ways to sign in`);
  await checkFloors(page, `/sign-in/bluesky ${where} (failed)`, scheme);
  await shot(page, `signin-failed-${where.replace(/\W/g, '')}`, scheme);
}
/** Wherever more than one way to sign in is offered (src/components/sign-in-choices.tsx, owner 2026-10-30): the buttons
 *  are equals (the same box, fill, border, font and weight), each has a line under it, and only built ways show. */
async function checkSignInEquals(page: Page, scope: string, where: string, want?: number) {
  const bs = await page.locator(`${scope} .signin-choice-btn`).evaluateAll((els) =>
    els
      .filter((e) => (e as HTMLElement).offsetParent !== null)
      .map((e) => {
        const r = e.getBoundingClientRect();
        const st = getComputedStyle(e);
        const line = e.closest('.signin-choice')?.querySelector('.signin-choice-line')?.textContent?.trim() ?? '';
        return { name: e.textContent?.trim(), w: Math.round(r.width * 2) / 2, h: Math.round(r.height * 2) / 2, look: [st.backgroundColor, st.border, st.fontFamily, st.fontSize, st.fontWeight].join(' / '), line };
      }),
  );
  if (want !== undefined && bs.length !== want) fail(`${where}: ${bs.length} sign-in buttons (want ${want}: ${JSON.stringify(bs.map((b) => b.name))})`);
  if (!bs.length) return fail(`${where}: no sign-in offered`);
  for (const b of bs) if (!b.line) fail(`${where}: "${b.name}" has no line under it saying what it is`);
  const [a, ...rest] = bs;
  for (const b of rest) {
    if (Math.abs(a.w - b.w) > 0.5 || Math.abs(a.h - b.h) > 0.5) fail(`${where}: "${a.name}" is ${a.w}x${a.h}, "${b.name}" ${b.w}x${b.h} (want the same size)`);
    if (a.look !== b.look) fail(`${where}: "${a.name}" and "${b.name}" are styled differently (${a.look} | ${b.look})`);
  }
  const off = offSelector(scope);
  if (off && (await page.locator(off).count())) fail(`${where}: a sign-in that is switched off (${SIGN_IN_OFF.join(', ')}) is shown`);
}
/**
 * The You page signed in (2026-11-05, after the owner's Lens and Bluesky sign-ins on localhost), at 390: a Lens, a
 * Bluesky, a Farcaster and a wallet account, each planted in storage (nothing signed) with /api/you answered from a
 * fixture here, like the other signed-in cases. For each: the label beside the name is the account's own network; no
 * row is shown without a value (a Lens or Bluesky account has no FID or address row); a Lens or Bluesky account's
 * public-page row and Wallet section speak of that account (not "needs a Farcaster name", not "A Farcaster account
 * has no balance"); every button on the page is the page's one style (ic-secondary, or ic-primary for a chosen
 * option), apart from the "Use another server or handle" link. Lens's page offers "Link a Bluesky account": it starts
 * at bsky.social ({ entryway: true }, answered here with a refusal, shown once), and "Use another server or handle"
 * opens the handle box filled in with the handle last signed in with on this device. The assistant, signed in with
 * Lens, says plainly why it needs Farcaster.
 */
/**
 * /api/chat/status as the server answers each kind of sign-in today (src/app/api/chat/status/route.ts and
 * src/lib/chat/gate.ts, ASSISTANT.anyAccount off): Farcaster ready; a wallet, and a Lens or Bluesky account not linked
 * to a FID, 403 with the gate's words and the account's kind.
 */
function chatStatusFor(kind: AccountKind | 'lens-below') {
  const ready = { json: { available: true, model: 'gpt-oss-120b', host: 'Vercel AI Gateway', provider: 'Groq', route: 'Groq', perDay: 30, left: 30 } };
  if (kind === 'farcaster') return ready;
  if (kind === 'wallet') return { status: 403, json: { error: ASK_WORDING.wallet(), reason: 'wallet', account: 'wallet' } };
  // A Lens account whose kept decision is a fail (switch on): refused by the status route.
  if (kind === 'lens-below') return { status: 403, json: { error: ASK_WORDING.lensBelow(), reason: 'lens-score', account: 'lens' } };
  // Switch on: with no decision yet the status says it can ask (the question decides). Off: refused.
  return ASSISTANT.anyAccount ? ready : { status: 403, json: { error: ASK_WORDING.socialOff, reason: 'social-off', account: kind } };
}

/** The assistant's panel for each kind of sign-in (2026-11-05): see the header. */
async function checkAssistantPanels(page: Page, scheme: string) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '');
  const token = `x.${b64({ sub: 'fixture', exp: 4102444800 })}.y`;
  const planted = `Bearer ${token}`;
  let kind: AccountKind | 'lens-below' = 'farcaster';
  const answer = async (r: Route) => {
    const req = r.request();
    if (req.headers().authorization !== planted) return r.fallback();
    const u = new URL(req.url());
    if (u.pathname === '/api/chat/status') return r.fulfill(chatStatusFor(kind));
    if (u.pathname === '/api/you') return r.fulfill({ json: { work: YOU_EMPTY_WORK, maintainer: false, prices: null, wallet: null, link: null, linkedWallets: [], ...YOU_FIXTURES[kind === 'lens-below' ? 'lens' : kind] } });
    return r.fulfill({ status: 404, json: { error: 'Not found' } });
  };
  const signInHeading = async () =>
    page.locator('.as').first().evaluate((el) => [...el.querySelectorAll('h1, h2, .as-label')].some((e) => /^\s*Sign in\b/i.test(e.textContent ?? '')));
  // Signed out: the heading and who can ask.
  await page.evaluate(() => {
    for (const key of ['snowmoon.signin', 'snowmoon.wallet', 'snowmoon.social']) localStorage.removeItem(key);
  });
  await open(page, '/assistant');
  await page.waitForSelector('.as-signed-out', { timeout: 10000 }).catch(() => fail(`/assistant @390 (${scheme}, signed out): no signed-out screen`));
  if (!(await signInHeading())) fail(`/assistant @390 (${scheme}, signed out): no "Sign in to ask questions" heading`);
  if (!(await page.getByText(ASK_WORDING.who(), { exact: true }).count())) fail(`/assistant @390 (${scheme}, signed out): doesn't say "${ASK_WORDING.who()}"`);
  await page.route('**/api/**', answer);
  for (const k of ['farcaster', 'lens', 'bluesky', 'wallet', ...(ASSISTANT.anyAccount ? (['lens-below'] as const) : [])] as const) {
    kind = k;
    const asks = k === 'farcaster' || (ASSISTANT.anyAccount && (k === 'lens' || k === 'bluesky'));
    const where = `/assistant @390 (${scheme}, ${k})`;
    await page.evaluate(
      ({ k, token, wallet }) => {
        for (const key of ['snowmoon.signin', 'snowmoon.wallet', 'snowmoon.social', 'snowmoon.social.link']) localStorage.removeItem(key);
        const exp = 4102444800;
        if (k === 'farcaster') localStorage.setItem('snowmoon.signin', JSON.stringify({ token, fid: 4242, username: 'fixture', exp }));
        else if (k === 'wallet') localStorage.setItem('snowmoon.wallet', JSON.stringify({ token, address: wallet, short: `${wallet.slice(0, 6)}…${wallet.slice(-4)}`, exp }));
        else localStorage.setItem('snowmoon.social', JSON.stringify({ token, kind: k === 'bluesky' ? 'bluesky' : 'lens', name: k === 'bluesky' ? 'fixture.bsky.social' : 'lens/fixture', exp }));
      },
      { k, token, wallet: WALLET_ADDRESS },
    );
    await open(page, '/assistant');
    const ready = await page.waitForSelector(asks ? '.as-start' : '.as-refused', { timeout: 10000 }).then(() => true, () => false);
    if (!ready) {
      fail(`${where}: ${asks ? "the assistant's home" : 'the refusal'} didn't show`);
      continue;
    }
    if (await page.locator('.as-signed-out').count()) fail(`${where}: shows the signed-out screen to someone signed in`);
    if (await signInHeading()) fail(`${where}: shows a "Sign in" heading to someone signed in`);
    if (!asks) {
      const want = (chatStatusFor(k).json as { error: string }).error;
      const n = await page.getByText(want, { exact: true }).count();
      if (n !== 1) fail(`${where}: the refusal "${want}" shows ${n} times (want once)`);
      if (k === 'wallet') {
        const ways = await page.locator('.as-refused .signin-choice').evaluateAll((els) => els.map((e) => e.getAttribute('data-method')));
        const can = ASSISTANT.anyAccount ? SIGN_IN_ON.filter((m) => m === 'farcaster' || m === 'lens' || m === 'bluesky').join(',') : 'farcaster';
        if (ways.join(',') !== can) fail(`${where}: offers ${ways.join(', ') || 'no'} sign-in (want only the ways that can ask: ${can})`);
      } else if (!(await page.locator('.as-refused a[href="/you"]').count())) fail(`${where}: no link to the You page to link accounts`);
    }
    await checkFloors(page, where, scheme);
    await shot(page, `phone-390-assistant-${k}`, scheme);
  }
  await page.unroute('**/api/**', answer);
  await page.evaluate(() => {
    for (const key of ['snowmoon.signin', 'snowmoon.wallet', 'snowmoon.social', 'snowmoon.social.link']) localStorage.removeItem(key);
  });
}

const YOU_EMPTY_WORK = { stored: true, scenes: [], frames: [], boards: [], pictures: [] };
const YOU_FIXTURES = {
  lens: {
    who: { kind: 'lens', name: 'lens/fixture', handle: null },
    social: { here: { account: 1, kind: 'lens', name: 'lens/fixture', linked: null, offer: null, waitUntil: null }, linked: [], canAddBluesky: true },
  },
  bluesky: {
    who: { kind: 'bluesky', name: 'fixture.bsky.social', handle: null },
    social: { here: { account: 2, kind: 'bluesky', name: 'fixture.bsky.social', linked: null, offer: null, waitUntil: null }, linked: [], canAddBluesky: false },
  },
  farcaster: {
    who: { kind: 'farcaster', name: '@fixture', handle: 'fixture', fid: 4242, username: 'fixture' },
    social: { here: null, linked: [], canAddBluesky: false },
  },
  wallet: {
    who: { kind: 'wallet', name: '0x1234…5678', handle: WALLET_ADDRESS, address: WALLET_ADDRESS, basename: null, short: '0x1234…5678' },
    social: { here: null, linked: [], canAddBluesky: false },
    prices: { imageUsd: 0.05, frameUsd: 0.2 },
    link: { wallet: { address: WALLET_ADDRESS, short: '0x1234…5678' }, linked: null, canUnlink: false, offer: false, found: 0, to: null },
  },
} as const;
const YOU_KIND = { lens: 'Lens', bluesky: 'Bluesky', farcaster: 'Farcaster', wallet: 'Wallet' } as const;
const LAST_HANDLE = 'fixture-last.example.com';

async function checkYouSignedIn(page: Page, scheme: string) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '');
  const token = `x.${b64({ sub: 'fixture', exp: 4102444800 })}.y`;
  const planted = `Bearer ${token}`;
  let kind: keyof typeof YOU_FIXTURES = 'lens';
  const starts: string[] = [];
  // Only requests carrying the planted token are answered here (the rest go on to the server): /api/you from the
  // fixture, the wallet's balance, and 404 for the rest (agents off), so no 401 ends the planted session.
  const answer = async (r: Route) => {
    const req = r.request();
    const u = new URL(req.url());
    if (u.pathname === '/api/auth/bluesky/start') {
      starts.push(req.postData() ?? '');
      return r.fulfill({ status: 400, json: { error: 'Fixture: the Bluesky start was refused here.', reason: 'fixture' } });
    }
    if (req.headers().authorization !== planted) return r.fallback();
    if (u.pathname === '/api/you') return r.fulfill({ json: { work: YOU_EMPTY_WORK, maintainer: false, prices: null, wallet: null, link: null, linkedWallets: [], ...YOU_FIXTURES[kind] } });
    if (u.pathname === '/api/wallet/balance')
      return r.fulfill({ json: { address: WALLET_ADDRESS, balanceUsd: 1.5, priceUsd: 0.05, generations: 30, markup: 0.3, open: true, payTo: WALLET_ADDRESS, usdc: WALLET_ADDRESS, packsUsd: [5, 10], linkOffer: false } });
    if (u.pathname === '/api/chat/status') return r.fulfill(chatStatusFor(kind));
    return r.fulfill({ status: 404, json: { error: 'Not found' } });
  };
  await page.route('**/api/**', answer);
  for (const k of Object.keys(YOU_FIXTURES) as (keyof typeof YOU_FIXTURES)[]) {
    kind = k;
    const where = `/you @390 (${scheme}, ${k})`;
    await page.evaluate(
      ({ k, token, wallet, last }) => {
        for (const key of ['snowmoon.signin', 'snowmoon.wallet', 'snowmoon.social', 'snowmoon.social.link']) localStorage.removeItem(key);
        const exp = 4102444800;
        if (k === 'farcaster') localStorage.setItem('snowmoon.signin', JSON.stringify({ token, fid: 4242, username: 'fixture', exp }));
        else if (k === 'wallet') localStorage.setItem('snowmoon.wallet', JSON.stringify({ token, address: wallet, short: `${wallet.slice(0, 6)}…${wallet.slice(-4)}`, exp }));
        else localStorage.setItem('snowmoon.social', JSON.stringify({ token, kind: k, name: k === 'lens' ? 'lens/fixture' : 'fixture.bsky.social', exp }));
        localStorage.setItem('snowmoon.bluesky.last-handle', last);
      },
      { k, token, wallet: WALLET_ADDRESS, last: LAST_HANDLE },
    );
    await open(page, '/you');
    const ok = await page.locator('.you-account .you-kind').first().waitFor({ timeout: 10000 }).then(() => true, () => false);
    if (!ok) {
      fail(`${where}: the account didn't show`);
      continue;
    }
    const label = (await page.locator('.you-account .you-kind').first().innerText()).trim();
    if (label.toLowerCase() !== YOU_KIND[k].toLowerCase()) fail(`${where}: the account is labelled "${label}", not ${YOU_KIND[k]}`);
    const rows = await page.locator('.you-account').first().locator('.you-facts > div').evaluateAll((els) => els.map((e) => [e.querySelector('dt')?.textContent?.trim() ?? '', e.querySelector('dd')?.textContent?.trim() ?? '']));
    for (const [dt, dd] of rows) if (!dd) fail(`${where}: the row "${dt}" has no value`);
    const dts = rows.map(([dt]) => dt.toLowerCase());
    if ((k === 'lens' || k === 'bluesky') && dts.some((d) => /wallet address|farcaster id|basename/.test(d))) fail(`${where}: shows a row that doesn't apply: ${dts.join(', ')}`);
    if (k === 'farcaster' && !dts.includes('farcaster id')) fail(`${where}: no Farcaster ID row`);
    if (k === 'wallet' && !dts.includes('wallet address')) fail(`${where}: no wallet address row`);
    const text = await page.locator('main.you').innerText();
    if (k === 'lens' || k === 'bluesky') {
      if (/needs a Farcaster name/.test(text)) fail(`${where}: says the public page needs a Farcaster name`);
      if (!text.includes('Public pages for Lens and Bluesky accounts aren’t ready yet.')) fail(`${where}: the public-page row doesn't say public pages for Lens and Bluesky accounts aren't ready yet`);
      if (/A Farcaster account has no balance/.test(text)) fail(`${where}: the Wallet section speaks of a Farcaster account`);
      if (!text.includes(`A ${YOU_KIND[k]} account has no balance here`)) fail(`${where}: the Wallet section doesn't speak of the ${YOU_KIND[k]} account`);
      if (!(await page.locator('#you-wallet ~ .wallet-sign-in button, section[aria-labelledby="you-wallet"] .wallet-sign-in button').count())) fail(`${where}: the Wallet section offers no wallet sign-in`);
    }
    // One button style on the page: ic-secondary (ic-primary only for a chosen option), apart from the small link
    // under "Sign in with Bluesky" and the AI labels.
    const buttons = await page.locator('main.you button').evaluateAll((els) =>
      els
        .filter((e) => (e as HTMLElement).offsetParent !== null && !e.classList.contains('social-other') && !e.classList.contains('ai-label') && !e.closest('.wallet-balance'))
        .map((e) => {
          const st = getComputedStyle(e);
          return { name: e.textContent?.trim() ?? '', cls: e.className, look: [st.borderTopStyle, st.borderTopWidth, st.fontFamily, st.fontSize, st.textTransform, st.borderRadius].join(' / ') };
        }),
    );
    for (const b of buttons) if (!/\bic-(secondary|primary)\b/.test(b.cls)) fail(`${where}: the button "${b.name}" isn't the page's style (class "${b.cls}")`);
    const looks = [...new Set(buttons.map((b) => b.look))];
    if (looks.length > 1) fail(`${where}: the buttons are styled ${looks.length} ways: ${looks.join(' | ')}`);
    if (!buttons.length) fail(`${where}: no buttons found`);
    await checkFloors(page, where, scheme);
    await shot(page, `phone-390-you-${k}`, scheme);
    if (k === 'lens') {
      // Link a Bluesky account: the main button starts at bsky.social; its refusal shows once.
      const blue = page.locator('main.you .social-sign-in').filter({ hasText: 'Link a Bluesky account' }).first();
      await blue.locator('button.ic-secondary').first().click();
      await page.locator('main.you [role=alert]', { hasText: 'Fixture: the Bluesky start was refused here.' }).first().waitFor({ timeout: 10000 }).catch(() => {});
      const last = starts.at(-1) ?? '';
      if (last !== JSON.stringify({ entryway: true })) fail(`${where}: "Link a Bluesky account" sent ${last || 'nothing'} (want {"entryway":true}: start at bsky.social)`);
      const shown = await page.getByText('Fixture: the Bluesky start was refused here.').count();
      if (shown !== 1) fail(`${where}: the sign-in error shows ${shown} times (want once)`);
      const other = blue.locator('button.social-other');
      if ((await other.innerText().catch(() => '')).trim() !== 'Use another server or handle') fail(`${where}: no "Use another server or handle" link under the Bluesky button`);
      else {
        await other.click();
        const box = blue.locator('input[type=text]');
        const value = await box.inputValue({ timeout: 5000 }).catch(() => null);
        if (value !== LAST_HANDLE) fail(`${where}: the handle box isn't filled in with the last handle (${value})`);
        await checkFloors(page, `${where} (handle box)`, scheme);
        await shot(page, 'phone-390-you-lens-handle', scheme);
      }
      // The assistant, signed in with Lens: with ASSISTANT.anyAccount on it opens (the question decides the Lens check);
      // off, it says plainly why it needs Farcaster.
      await open(page, '/assistant');
      if (ASSISTANT.anyAccount) {
        const opened = await page.locator('.as-start').first().waitFor({ timeout: 10000 }).then(() => true, () => false);
        if (!opened) fail(`/assistant @390 (${scheme}, lens): the assistant doesn't open for a Lens account`);
      } else {
        const said = await page.getByText('Asking questions needs a Farcaster account.').first().waitFor({ timeout: 10000 }).then(() => true, () => false);
        if (!said) fail(`/assistant @390 (${scheme}, lens): doesn't say "Asking questions needs a Farcaster account."`);
      }
    }
  }
  await page.unroute('**/api/**', answer);
  await page.evaluate(() => {
    for (const key of ['snowmoon.signin', 'snowmoon.wallet', 'snowmoon.social', 'snowmoon.social.link', 'snowmoon.bluesky.last-handle']) localStorage.removeItem(key);
  });
}

/** With a wallet session: the shortened address and a Sign out that ends it (back to both options). */
async function checkAccountWallet(page: Page, within: string, where: string) {
  const acct = page.locator(accountIn(within));
  const short = `${WALLET_ADDRESS.slice(0, 6)}…${WALLET_ADDRESS.slice(-4)}`;
  if (!(await page.evaluate(() => localStorage.getItem('snowmoon.wallet')))) fail(`${where}: the wallet session ended on load (a route it was sent to answered 401)`);
  await acct.locator('.menu-account-name', { hasText: short }).waitFor({ timeout: 10000 }).catch(() => fail(`${where}: a wallet session does not show ${short}`));
  if (await acct.locator('button', { hasText: /Sign in/ }).count()) fail(`${where}: a wallet session still offers sign-in`);
  {
    const rows = await acct.locator('.menu-account-row').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    if (rows.length !== 2 || rows.some((h) => h < 44)) fail(`${where}: the name and Sign out are not two menu-size rows (${rows.join(', ')}px)`);
  }
  await acct.locator('button', { hasText: 'Sign out' }).click();
  const left = await page.evaluate(() => localStorage.getItem('snowmoon.wallet'));
  if (left) fail(`${where}: Sign out leaves the wallet session in storage`);
  await checkAccountSignedOut(page, within, `${where} (after Sign out)`);
}

/**
 * A wallet linked to a Farcaster account (2026-11-04): the menu shows the account's @name, not the address. A fixture:
 * the balance route is answered here for the planted token as the server answers a linked wallet. Then Sign out.
 */
async function checkAccountLinkedWallet(page: Page, within: string, where: string) {
  const planted = `Bearer x.${btoa(JSON.stringify({ sub: 'w', exp: 4102444800 })).replace(/=+$/, '')}.y`;
  const balance = (r: Route) =>
    r.request().headers().authorization === planted ? r.fulfill({ json: { address: WALLET_ADDRESS, linked: { fid: 6786, name: '@fixture-linked' } } }) : r.fallback();
  await page.route('**/api/wallet/balance', balance);
  await plantWalletSession(page);
  await open(page, '/chapter/1');
  const acct = page.locator(accountIn(within));
  await acct.locator('.menu-account-name', { hasText: '@fixture-linked' }).waitFor({ timeout: 10000 }).catch(() => fail(`${where}: a linked wallet does not show its Farcaster name`));
  if (!(await page.evaluate(() => localStorage.getItem('snowmoon.wallet')))) fail(`${where}: the linked wallet's session ended on load`);
  await page.unroute('**/api/wallet/balance', balance);
  await acct.locator('button', { hasText: 'Sign out' }).click();
}

/** The footer line inside `within`: the starter's words exactly, shown, with its three links. */
async function checkLegalLine(page: Page, within: string, where: string, scheme: string) {
  const line = page.locator(`${within} .legal-line`).first();
  if (!(await line.count())) return fail(`${where} (${scheme}): no footer line`);
  const text = (await line.textContent())?.replace(/\s+/g, ' ').trim();
  if (text !== LEGAL_LINE) fail(`${where} (${scheme}): the footer line reads "${text}"`);
  if (!(await line.isVisible())) fail(`${where} (${scheme}): the footer line is not shown`);
  const hrefs = await line.locator('a').evaluateAll((as) => as.map((a) => `${a.textContent}=${a.getAttribute('href')}`));
  const want = ['Terms=/terms', 'Privacy=/privacy', 'Source=https://github.com/We-Are-Lum/snowmoon', ...(SUPPORT.linked ? ['Support the We Are Lum team=/support'] : [])];
  if (hrefs.join(' ') !== want.join(' ')) fail(`${where} (${scheme}): the footer links are ${hrefs.join(', ')}`);
}

/**
 * "Make an image" (/references/new; owner, 2026-10-10): choose the text, then the prompt.
 * - Browse: the 32 chapters, none marked "past where you've read" (owner, 2026-11-17: principle 9 retired); chapter 1's
 *   paragraphs; tap the first and the last, the count, the 8-block cap refused with a message; "Write the
 *   prompt" opens the composer on that passage (signed out: its sign-in prompt; invited, status mocked: the prompt).
 * - Search: "Kalimar" finds chapter 1 ¶ 2 with the match marked; tapping it chooses that paragraph.
 * - The deep link opens the composer on its passage; a bad one falls back to browsing with a note.
 * - The Pictures page's button shows only where "Add an image" shows.
 */
async function checkMakeImage(page: Page, scheme: string) {
  const ctx = page.context();
  await page.evaluate(() => {
    localStorage.removeItem('snowmoon.signin');
    localStorage.setItem('snowmoon.read-to', '3');
  });
  await open(page, '/references');
  if (await page.locator('.mi-entry').count()) fail(`/references (${scheme}): "Make an image" shows to a signed-out reader`);
  await open(page, '/references/new');
  await checkFloors(page, '/references/new (chapters)', scheme);
  const rows = await page.locator('.mi-chapters li').count();
  if (rows !== 32) fail(`/references/new (${scheme}): ${rows} chapters listed, not 32`);
  // With a reader at chapter 3 (read-to above), no chapter is marked by where they've read.
  if (await page.locator('.mi-ahead').count() || /past where you/i.test((await page.locator('.mi-chapters').textContent()) ?? '')) fail(`/references/new (${scheme}): a chapter is still marked "past where you've read"`);
  await page.locator('.mi-chapters a[href="/references/new?chapter=1"]').click();
  await page.waitForURL('**/references/new?chapter=1');
  await page.waitForSelector('.mi-pick');
  await checkFloors(page, '/references/new?chapter=1 (browse)', scheme);
  const picks = await page.locator('.mi-pick').evaluateAll((els) => els.map((e) => Number(e.id.split('-b')[1])));
  const pick = (idx: number) => page.locator(`#c1-b${idx}`).click();
  const countText = async () => ((await page.locator('.mi-count').textContent().catch(() => '')) ?? '').trim();
  await pick(picks[0]);
  await pick(picks[2]);
  const n3 = picks[2] - picks[0] + 1;
  if (!(await countText()).includes(`${n3} of up to 8 blocks`)) fail(`/references/new (${scheme}): after tapping the first and third paragraphs the count reads "${await countText()}"`);
  const pressed = await page.locator('.mi-pick[aria-pressed="true"]').count();
  if (pressed !== 3) fail(`/references/new (${scheme}): ${pressed} paragraphs marked chosen, not 3`);
  // The cap: a new first paragraph, then one too far.
  await pick(picks[0]);
  await pick(picks[10]);
  const cap = ((await page.locator('.mi-cap').textContent().catch(() => '')) ?? '').trim();
  if (!/up to 8 blocks/.test(cap)) fail(`/references/new (${scheme}): no message when a passage would be over 8 blocks (${cap || 'nothing'})`);
  if (!(await countText()).includes('1 of up to 8')) fail(`/references/new (${scheme}): a passage over the cap was chosen anyway ("${await countText()}")`);
  await checkFloors(page, '/references/new?chapter=1 (cap message)', scheme);
  await pick(picks[7]);
  if (!(await countText()).includes('8 of up to 8')) fail(`/references/new (${scheme}): 8 blocks are not allowed ("${await countText()}")`);
  // Signed out, "Write the prompt" opens the composer with its sign-in prompt.
  await page.locator('.mi-write').click();
  await page.waitForSelector('.image-composer', { timeout: 5000 }).catch(() => fail(`/references/new (${scheme}): "Write the prompt" does not open the composer`));
  if (!/Sign in to make an image/.test((await page.locator('.image-composer').textContent().catch(() => '')) ?? '')) fail(`/references/new (${scheme}): signed out, the composer does not ask to sign in`);
  if (!/Chapter 1 · ¶ 1–8 · 8 blocks/.test((await page.locator('.image-composer .ic-label').first().textContent().catch(() => '')) ?? '')) fail(`/references/new (${scheme}): the composer is not on the chosen passage (${await page.locator('.image-composer .ic-label').first().textContent().catch(() => '')})`);
  await checkFloors(page, '/references/new (composer, signed out)', scheme);
  await checkSignInEquals(page, '.image-composer .ic-gate', `/references/new (${scheme}) composer signed out`);
  await page.keyboard.press('Escape');

  // Search.
  await open(page, '/references/new');
  await page.locator('.mi-switch button', { hasText: 'Search' }).click();
  // The search runs on the device: no request after the page has loaded carries what is typed (owner, 2026-10-10).
  const sent: string[] = [];
  const watch = (r: { url: () => string; postData: () => string | null }) => sent.push(`${r.url()} ${r.postData() ?? ''}`);
  page.on('request', watch);
  await page.fill('#mi-q', 'ka');
  await page.waitForTimeout(500);
  if (await page.locator('.mi-hit').count()) fail(`/references/new (${scheme}): a 2-letter search shows results`);
  await page.fill('#mi-q', 'kalimar');
  await page.waitForSelector('.mi-hit', { timeout: 5000 }).catch(() => fail(`/references/new (${scheme}): searching "kalimar" shows no hits`));
  page.off('request', watch);
  if (sent.some((u) => /kalimar/i.test(u))) fail(`/references/new (${scheme}): the search query left the device: ${sent.filter((u) => /kalimar/i.test(u)).slice(0, 2).join(' | ')}`);
  const first = page.locator('.mi-hit').first();
  if ((await first.getAttribute('href')) !== '/references/new?chapter=1&pick=3') fail(`/references/new (${scheme}): the first "kalimar" hit points to ${await first.getAttribute('href')}, not chapter 1 ¶ 2 (c1-b3)`);
  if ((await first.locator('mark').textContent()) !== 'Kalimar') fail(`/references/new (${scheme}): the hit does not mark "Kalimar"`);
  if (await page.locator('.mi-hit .mi-ahead').count()) fail(`/references/new (${scheme}): a hit is still marked "past where you've read"`);
  await checkFloors(page, '/references/new (search)', scheme);
  await first.click();
  await page.waitForURL('**/references/new?chapter=1&pick=3');
  await page.waitForSelector('#c1-b3[aria-pressed="true"]', { timeout: 5000 }).catch(() => fail(`/references/new (${scheme}): tapping a hit does not choose its paragraph`));
  if (!(await countText()).includes('¶ 2 · 1 of up to 8')) fail(`/references/new (${scheme}): after a hit the count reads "${await countText()}"`);
  await pick(5);
  if (!(await countText()).includes('¶ 2–4 · 3 of up to 8')) fail(`/references/new (${scheme}): a hit's passage does not widen by tapping ("${await countText()}")`);

  // The deep link, signed in as an invited FID (session and the composer's status mocked).
  await ctx.route('**/api/images/status**', (r) =>
    r.fulfill({ json: { label: 'Trial', ready: true, signedIn: true, invited: true, consented: true, left: 10, publishesLeft: 3, perDay: 10, maxBlocks: 8,
      rules: 'No real people.', model: { name: 'Z-Image Turbo', licence: 'Apache-2.0', host: 'fal.ai' }, styles: [{ id: 'techno-vistas', name: 'Techno vistas', text: 'Style text.' }] } }),
  );
  await ctx.route('**/api/chat/status', (r) => r.fulfill({ json: { available: false, model: 'm', host: null, provider: null, route: '', perDay: 30, left: 30 } }));
  await page.evaluate(() => {
    const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
    localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `x.${b64({ sub: 6786, exp: 4102444800 })}.y`, fid: 6786, username: 'check', exp: 4102444800 }));
  });
  await open(page, '/references/new?chapter=1&start=3&end=5');
  await page.waitForSelector('.image-composer textarea', { timeout: 5000 }).catch(() => fail(`/references/new?chapter=1&start=3&end=5 (${scheme}): the deep link does not open the prompt`));
  const label = ((await page.locator('.image-composer .ic-label').first().textContent().catch(() => '')) ?? '').trim();
  if (label !== 'Chapter 1 · ¶ 2–4 · 3 blocks') fail(`/references/new (${scheme}): the deep link's composer reads "${label}", not Chapter 1 · ¶ 2–4 · 3 blocks`);
  await checkFloors(page, '/references/new (deep link, composer invited)', scheme);
  await page.keyboard.press('Escape');
  if ((await page.locator('.mi-pick[aria-pressed="true"]').count()) !== 3) fail(`/references/new (${scheme}): after closing the composer the deep link's passage is not shown chosen`);
  for (const bad of ['/references/new?chapter=1&start=3&end=40', '/references/new?chapter=1&start=5&end=3', '/references/new?chapter=99&start=1&end=2']) {
    await open(page, bad);
    await page.waitForTimeout(200);
    if (await page.locator('.image-composer').count()) fail(`${bad} (${scheme}): a bad deep link opens the composer`);
    if (!(await page.locator('.mi-note', { hasText: 'can’t be opened' }).count())) fail(`${bad} (${scheme}): a bad deep link says nothing`);
    if (!(await page.locator('.mi-pick, .mi-chapters li').count())) fail(`${bad} (${scheme}): a bad deep link does not fall back to browsing`);
  }
  await open(page, '/references');
  const entry = page.locator('.mi-entry');
  if (!(await entry.count()) || (await entry.getAttribute('href')) !== '/references/new') fail(`/references (${scheme}): no "Make an image" button to /references/new for an invited reader`);
  await checkFloors(page, '/references (invited)', scheme);
  await page.evaluate(() => {
    localStorage.removeItem('snowmoon.signin');
    localStorage.removeItem('snowmoon.read-to');
  });
  await ctx.unroute('**/api/images/status**');
  await ctx.unroute('**/api/chat/status');
}

/**
 * The owner's image review (/you/illustrations, owner 2026-10-23), at 390. Signed out: the floors and the sign-in offer,
 * nothing about the check. Signed in as the owner, with the API replayed from scripts/fixtures/illustration-review.json
 * (real jobs, made-up answers, served out of order): worst first (wrong, partly, matches, not checked), each item has
 * the passage, its image with the AI label, the check labelled as AI with its model, and the three buttons; the
 * regenerate note box shows the publication line. Signed in as anyone else (404 since 2026-11-18, and 403 as before):
 * only the admins-only line ("owner" became "admins", owner 2026-11-18).
 */
async function checkIllustrationReview(page: Page, scheme: string) {
  const where = `/you/illustrations @390 (${scheme})`;
  const fixture = JSON.parse(readFileSync('scripts/fixtures/illustration-review.json', 'utf8')) as { items: unknown[]; canSave: boolean };
  let asked = 0;
  await page.route('**/api/you/illustrations', (r) => {
    asked++;
    return r.fulfill({ json: fixture });
  });
  await open(page, '/you/illustrations');
  await page.locator('.you-sign-in button').first().waitFor({ timeout: 10000 }).catch(() => fail(`${where}: signed out, no sign-in offered`));
  await checkFloors(page, '/you/illustrations @390 (signed out)', scheme);
  if (await page.locator('.illus-item').count()) fail(`${where}: signed out, the page shows review items`);
  if (asked) fail(`${where}: signed out, the page asked the review API`);
  const as = (fid: number) => {
    const body = Buffer.from(JSON.stringify({ sub: fid, exp: 4102444800 })).toString('base64').replace(/=+$/, '');
    const session = JSON.stringify({ token: `x.${body}.y`, fid, username: 'check', exp: 4102444800 });
    return page.evaluate((s) => localStorage.setItem('snowmoon.signin', s), session);
  };
  // The planted token isn't a real one: any other signed-in request the shell makes is answered here, so a 401 from the
  // real server doesn't sign the session out mid-check.
  await page.route('**/api/chat/status', (r) => r.fulfill({ json: { available: false, model: 'm', host: null, provider: null, route: '', perDay: 30, left: 30 } }));
  await as(6786);
  await open(page, '/you/illustrations');
  await page.locator('.illus-item').first().waitFor({ timeout: 10000 }).catch(() => fail(`${where}: signed in as the owner, no items`));
  const order = await page.locator('.illus-item').evaluateAll((els) => els.map((e) => e.getAttribute('data-group')));
  if (order.join(',') !== 'wrong,partly-double,partly,matches,unchecked') fail(`${where}: not in the owner's order (wrong, partly with a double, partly, matches, not checked): ${order.join(', ')}`);
  for (const [i, v] of order.entries()) {
    const item = page.locator('.illus-item').nth(i);
    if (!(await item.locator('.illus-passage p.is-target').count())) fail(`${where}: item ${i + 1} shows no passage`);
    const imgs = await item.locator('img').count();
    if (imgs && !(await item.locator('button.ai-label').count())) fail(`${where}: item ${i + 1}'s image has no AI label`);
    if (v !== 'unchecked' && !/^AI check · by /.test((await item.locator('.ai-check-label').innerText().catch(() => '')) ?? '')) fail(`${where}: item ${i + 1}'s check is not labelled as AI with its model`);
    const buttons = (await item.locator('.illus-actions button').allTextContents()).map((t) => t.trim()).join('|');
    if (buttons !== 'Keep|Regenerate with my note|Drop') fail(`${where}: item ${i + 1}'s buttons are "${buttons}"`);
    // Without the redo flow (the fixture has none), the three say they only record a decision (owner, 2026-11-18).
    if (!/These record your decision for the review only\. They change nothing on the site\./.test(await item.locator('.illus-record-only').innerText().catch(() => ''))) fail(`${where}: item ${i + 1}'s buttons don't say they only record a decision`);
  }
  if (!/Latest decision: regenerate/.test(await page.locator('.illus-item').nth(2).innerText())) fail(`${where}: a saved decision is not shown with its item`);
  await checkFloors(page, '/you/illustrations @390 (owner)', scheme);
  await shot(page, 'phone-390-you-illustrations', scheme);
  await page.locator('.illus-item').first().locator('.illus-actions button', { hasText: 'Regenerate with my note' }).click();
  const first = page.locator('.illus-item').first();
  if (!(await first.locator('.illus-note .publication-line').count())) fail(`${where}: the note box does not show the publication line`);
  // The note is pre-filled with the check's finding, labelled as drafted by the check (owner, 2026-10-24); editing it says so.
  const why = (fixture.items as { verdict: string | null; check: { answer: { fix_line: { text: string } } } | null }[]).find((x) => x.verdict === 'wrong')!.check!.answer.fix_line.text;
  if ((await first.locator('.illus-note textarea').inputValue()) !== why) fail(`${where}: the note is not pre-filled with the check's fix line`);
  if (!(await first.locator('.illus-fix').count())) fail(`${where}: the fix line is not shown beside the finding`);
  if (!/Drafted by the image check \(Argon finding, gpt-oss-120b fix line\)/.test(await first.locator('.illus-drafted').innerText().catch(() => ''))) fail(`${where}: the pre-filled note is not labelled as drafted by the image check (both steps)`);
  await first.locator('.illus-note textarea').fill(`${why} Draw him once.`);
  if (!/edited by you/i.test(await first.locator('.illus-drafted').innerText().catch(() => ''))) fail(`${where}: an edited note is not marked as edited`);
  await checkFloors(page, '/you/illustrations @390 (owner, note)', scheme);
  await page.unroute('**/api/you/illustrations');
  for (const status of [404, 403]) {
    await page.route('**/api/you/illustrations', (r) => r.fulfill({ status, json: { error: 'Not found' } }));
    await as(1234);
    await open(page, '/you/illustrations');
    await page.getByText('This page is for the project’s admins.').waitFor({ timeout: 10000 }).catch(() => fail(`${where}: someone else signed in (${status}) does not see the admins-only line`));
    if (await page.locator('.illus-item, .cp-panel, .cp-look').count()) fail(`${where}: someone else signed in (${status}) sees review items or the redo`);
    await page.unroute('**/api/you/illustrations');
  }
  await page.unroute('**/api/chat/status');
  await page.evaluate(() => localStorage.removeItem('snowmoon.signin'));
}

/**
 * Phase 2 admin tools (owner, 2026-10-29), at 390, with the APIs stood in (the admin_picks migration isn't applied
 * yet, and the session is planted as in the illustration review): the review page signed out (a sign-in, no items, the
 * API not asked), as an admin (each image with Pick or Clear, and Hide; the pick marked "Picked by @…"), and as anyone
 * else (the admins-only line); then a chapter moment with a pick: the picked image first, labelled, the seeded image it
 * stands in for set aside, the four-way switch, and the reader's choice kept on the device (principle 5, P5d).
 */
const REVIEW_API = (u: URL) => u.pathname === '/api/admin/picks/review';
const PICKS_API = (u: URL) => u.pathname === '/api/admin/picks' && u.searchParams.get('chapter') === '1';
/**
 * A voice claim's take on /admin/bounty (Nate, 2026-12-09: its picture overflowed the card and the page, because
 * TakePlayer's rules lived only in ephelion.css, which that page doesn't load). A fresh page (no /ephelion visited in it),
 * an admin sign-in stood in, the review's answers stood in with one claim whose take picture is 1200 px wide: at 390 and
 * 1440 px the picture fits its card and the page, the stage is 16:9, the "AI" badge sits on it, and the audio rule is
 * loaded.
 */
async function checkBountyTake(page: Page, scheme: string) {
  const ctx = await page.context().browser()!.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme === 'dark' ? 'dark' : 'light' });
  const p = await ctx.newPage();
  try {
    const body = Buffer.from(JSON.stringify({ sub: 6786, exp: 4102444800 })).toString('base64').replace(/=+$/, '');
    await p.addInitScript({ content: `localStorage.setItem('snowmoon.signin', ${JSON.stringify(JSON.stringify({ token: `x.${body}.y`, fid: 6786, username: 'check', exp: 4102444800 }))});` });
    await p.route('**/api/chat/status', (r) => r.fulfill({ json: { available: false, model: 'm', host: null, provider: null, route: '', perDay: 30, left: 30 } }));
    const take = { id: '00000000-0000-4000-8000-000000000002', href: '/ephelion/take/00000000-0000-4000-8000-000000000002', state: 'live', title: 'Doing fine', passage: null, performer: '@check', voice: 'Warm, measured (American)', label: null, publishedAt: '2026-12-08T10:00:00.000Z', picture: `${BASE}/ephelion/share-1200x800.jpg`, audio: [] };
    const marks = { labels: [], note: null, archived: null };
    const claim = { kind: 'bounty_claim', subject: '1582:1', id: 1, title: 'A take', description: 'https://snowmoon.party/ephelion/take/00000000-0000-4000-8000-000000000002', claimer: { address: '0x0000000000000000000000000000000000000001', name: null, profile: null, basescan: null, poidh: null }, createdAt: '2026-12-08T10:00:00.000Z', accepted: false, pictureHost: null, pictureHref: null, hasPicture: false, hints: [], linked: [], entries: [], voice: { takes: [take], socials: [], flags: [] }, marks };
    const view = { bountyKey: 'ephelion', bounties: [{ key: 'ephelion', name: 'Voice Lord Ephelion', archived: false }], bounty: null, bountyError: null, claims: [claim], entries: [], notEntered: [], published: [], labelsReady: true, archiveReady: true };
    await p.route('**/api/admin/bounty/inline**', (r) => r.fulfill({ json: { claims: {}, entries: {}, farcasterNote: null, readAt: '2026-12-09T00:00:00.000Z' } }));
    await p.route(/\/api\/admin\/bounty\?/, (r) => r.fulfill({ json: view }));
    for (const [w, h] of [[390, 844], [1440, 900]] as const) {
      const where = `/admin/bounty voice take @${w} (${scheme}, fresh load)`;
      await p.setViewportSize({ width: w, height: h });
      await open(p, '/admin/bounty');
      const img = p.locator('.ab-take .eph-take-stage img').first();
      if (!(await img.waitFor({ timeout: 15000 }).then(() => true, () => false))) { fail(`${where}: no take picture shown`); continue; }
      await img.evaluate((el) => (el as HTMLImageElement).decode?.().catch(() => {}));
      const m = await p.evaluate(() => {
        const im = document.querySelector('.ab-take .eph-take-stage img') as HTMLElement;
        const stage = im.closest('.eph-take-stage') as HTMLElement;
        const card = im.closest('.ab-take') as HTMLElement;
        const badge = stage.querySelector('.eph-ai') as HTMLElement | null;
        const probe = document.createElement('audio');
        probe.className = 'eph-take-audio';
        stage.appendChild(probe);
        const audio = getComputedStyle(probe);
        const out = {
          img: im.getBoundingClientRect().width, stage: stage.getBoundingClientRect(), card: card.getBoundingClientRect().width,
          page: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
          imgPos: getComputedStyle(im).position, fit: getComputedStyle(im).objectFit,
          badgePos: badge ? getComputedStyle(badge).position : null, audioPos: audio.position, audioMargin: audio.marginTop,
        };
        probe.remove();
        return { ...out, stage: { w: out.stage.width, h: out.stage.height } };
      });
      if (m.img > m.card + 1 || m.img > m.page + 1) fail(`${where}: the picture is ${Math.round(m.img)} px wide in a ${Math.round(m.card)} px card on a ${m.page} px page`);
      if (m.scroll > m.page + 1) fail(`${where}: the page scrolls sideways (${m.scroll} px wide on ${m.page})`);
      if (Math.abs(m.stage.w / m.stage.h - 16 / 9) > 0.02) fail(`${where}: the stage isn't 16:9 (${Math.round(m.stage.w)} × ${Math.round(m.stage.h)})`);
      if (m.imgPos !== 'absolute' || m.fit !== 'cover') fail(`${where}: the picture isn't laid out as the stage's cover (${m.imgPos}, ${m.fit})`);
      if (m.badgePos !== 'absolute') fail(`${where}: the "AI" badge isn't on the picture (${m.badgePos})`);
      if (m.audioPos !== 'relative' || m.audioMargin !== '12px') fail(`${where}: the audio player's rule isn't loaded (${m.audioPos}, ${m.audioMargin})`);
      await shot(p, `${w === 390 ? 'phone-390' : 'desktop-1440'}-admin-bounty-take`, scheme);
    }
  } finally {
    await ctx.close();
  }
}

async function checkAdmin(page: Page, scheme: string) {
  const where = `/admin/review/chapter/1 @390 (${scheme})`;
  // The moment the stand-in pick is for: the first project picture chapter 1 shows (an admin may hide or redo any of
  // them, so none is fixed here; 2026-12-08, after c1-b005 was hidden).
  await open(page, '/chapter/1');
  const target = await page.locator('figure.seed-image[data-for]').first().getAttribute('data-for', { timeout: 10000 }).catch(() => null);
  if (!target || !/^c1-b\d+$/.test(target)) return fail(`${where}: chapter 1 shows no project picture to stand a pick in for`);
  const idx = Number(target.slice('c1-b'.length));
  const seeded = { key: 'c1-b005-toy-drone', kind: 'seeded', url: 'https://media.snowmoon.party/images/seed/c1/c1-b005-toy-drone-ea7f59a8c05f.jpg', alt: 'AI-generated image: a toy drone', href: `/chapter/1#${target}`, by: null, likes: 0, createdAt: null, hidden: false };
  const reader = { ...seeded, key: '00000000-0000-4000-8000-000000000001', kind: 'reader', href: '/image/00000000-0000-4000-8000-000000000001', by: '@check', likes: 3, createdAt: '2026-10-29T10:00:00.000Z' };
  const pick = { targetKind: 'moment', target, imageKind: 'reader', imageRef: reader.key, byFid: 6786, by: 'naaate', at: '2026-10-29T11:00:00.000Z' };
  let asked = 0;
  await page.route(REVIEW_API, (r) => {
    asked++;
    return r.fulfill({ json: { chapter: 1, moments: [{ target, idx, images: [seeded, reader], pick }] } });
  });
  await open(page, '/admin/review/chapter/1');
  await page.locator('.you-sign-in button').first().waitFor({ timeout: 10000 }).catch(() => fail(`${where}: signed out, no sign-in offered`));
  if (await page.locator('.ar-images li').count()) fail(`${where}: signed out, the page shows images`);
  if (asked) fail(`${where}: signed out, the page asked the review API`);
  await checkFloors(page, '/admin/review @390 (signed out)', scheme);
  const as = (fid: number) => {
    const body = Buffer.from(JSON.stringify({ sub: fid, exp: 4102444800 })).toString('base64').replace(/=+$/, '');
    const session = JSON.stringify({ token: `x.${body}.y`, fid, username: 'check', exp: 4102444800 });
    return page.evaluate((s) => localStorage.setItem('snowmoon.signin', s), session);
  };
  await page.route('**/api/chat/status', (r) => r.fulfill({ json: { available: false, model: 'm', host: null, provider: null, route: '', perDay: 30, left: 30 } }));
  await as(6786);
  await open(page, '/admin/review/chapter/1');
  await page.locator('.ar-images li').first().waitFor({ timeout: 10000 }).catch(() => fail(`${where}: signed in as an admin, no images`));
  const rows = await page.locator('.ar-images li').evaluateAll((els) => els.map((e) => [...e.querySelectorAll('.ar-actions button')].map((b) => b.textContent?.trim()).join('|')));
  if (rows.join(' / ') !== 'Pick for this moment|Hide / Clear the pick|Hide') fail(`${where}: the buttons are "${rows.join(' / ')}"`);
  if (!/Picked by @naaate/.test(await page.locator('.ar-moment').first().innerText())) fail(`${where}: the pick isn't marked "Picked by @naaate"`);
  await checkFloors(page, '/admin/review @390 (admin)', scheme);
  await shot(page, 'phone-390-admin-review', scheme);
  await page.unroute(REVIEW_API);
  await page.route(REVIEW_API, (r) => r.fulfill({ status: 403, json: { error: 'Admins only' } }));
  await as(1234);
  await open(page, '/admin/review/chapter/1');
  await page.getByText('This page is for admins.').waitFor({ timeout: 10000 }).catch(() => fail(`${where}: someone else signed in does not see the admins-only line`));
  await page.unroute(REVIEW_API);
  await page.evaluate(() => localStorage.removeItem('snowmoon.signin'));
  // A moment with a pick, in the reader.
  const at = `/chapter/1 pick @390 (${scheme})`;
  await page.route(PICKS_API, (r) => r.fulfill({ json: { picks: [{ target, pick, options: [seeded, reader] }] } }));
  await page.evaluate(() => localStorage.removeItem('snowmoon.pick-view'));
  await open(page, '/chapter/1');
  const box = page.locator('.admin-pick');
  await box.waitFor({ timeout: 10000 }).catch(() => fail(`${at}: no pick shown`));
  const switchText = (await box.locator('.pick-switch button').allTextContents()).map((t) => t.trim()).join('|');
  if (switchText !== 'Picked by @naaate|Most liked|Newest|Liked by me') fail(`${at}: the switch reads "${switchText}"`);
  if ((await box.locator('.pick-image a').getAttribute('href')) !== reader.href) fail(`${at}: the picked image isn't shown first`);
  if (!/AI image · by @check/.test(await box.locator('figcaption').innerText())) fail(`${at}: the shown image has no AI label naming its maker`);
  if (!(await page.locator(`figure.seed-image[data-for="${target}"]`).evaluate((e) => (e as HTMLElement).hidden))) fail(`${at}: the seeded image the pick stands in for still shows beside it`);
  await box.locator('.pick-switch button', { hasText: 'Newest' }).click();
  if ((await page.evaluate(() => localStorage.getItem('snowmoon.pick-view'))) !== 'newest') fail(`${at}: the reader's choice isn't kept on the device`);
  await checkFloors(page, '/chapter/1 pick @390', scheme);
  await shot(page, 'phone-390-chapter-pick', scheme);
  await page.evaluate(() => localStorage.removeItem('snowmoon.pick-view'));
  await page.unroute(PICKS_API);
  await page.unroute('**/api/chat/status');
}

/**
 * "Support this site" (owner, 2026-10-30), at 390: every place on the page shows exactly SUPPORT.address (the text, the
 * copy button, the QR code, which must be the code of that address, and both Splits links); only Ethereum and Base are
 * named, with the warning; the presets and the own-amount box; with no wallet in this browser, Send says so and sends
 * nothing; the floors.
 */
async function checkSupport(page: Page, scheme: string) {
  const where = `/support @390 (${scheme})`;
  // What could record a sender: a write to our API, or any request that carries the address. The shell's own reads on
  // every page (who is signed in, the assistant's status) don't.
  const ours: string[] = [];
  const count = (r: { url: () => string; method: () => string; postData: () => string | null }) =>
    r.url().includes('/api/') && (r.method() !== 'GET' || r.url().includes(SUPPORT.address) || (r.postData() ?? '').includes(SUPPORT.address)) && ours.push(`${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`);
  page.on('request', count);
  await open(page, '/support');
  const text = (await page.locator('.support-address code').textContent())?.trim();
  if (text !== SUPPORT.address) fail(`${where}: the address reads "${text}", not ${SUPPORT.address}`);
  if ((await page.locator('.support-address [data-copies]').getAttribute('data-copies')) !== SUPPORT.address) fail(`${where}: the copy button doesn't copy ${SUPPORT.address}`);
  // The modules drawn (each path's d) and the size, compared with the code of SUPPORT.address: the browser rewrites
  // the markup itself (a path's "/>" becomes "></path>"), so the text can't be compared.
  const shown = await page.locator('.support-qr svg').evaluate((svg) => ({ box: svg.getAttribute('viewBox'), d: [...svg.querySelectorAll('path')].map((p) => p.getAttribute('d')) }));
  const svg = await QRCode.toString(SUPPORT.address, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  const want = { box: /viewBox="([^"]+)"/.exec(svg)?.[1] ?? null, d: [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]) };
  if (JSON.stringify(shown) !== JSON.stringify(want)) fail(`${where}: the QR code isn't the code of ${SUPPORT.address}`);
  const body = (await page.locator('main.support').innerText()).replace(/\s+/g, ' ');
  // The owner's words (2026-10-30, simplified page), and nothing else of the old page.
  // The links to it (owner, 2026-10-31): About shows just the link, with nothing around it.
  if (SUPPORT.linked) {
    await open(page, '/about');
    // About's own link, not the footer line's (checkLegalLine checks that one on every page).
    const about = page.locator('main p:not(.legal-line) > a[href="/support"]');
    if ((await about.count()) !== 1 || (await about.textContent())?.trim() !== 'Support the We Are Lum team') fail(`${where}: About doesn't link "Support the We Are Lum team" to /support`);
    else if ((await about.locator('xpath=..').innerText()).trim() !== 'Support the We Are Lum team') fail(`${where}: About's support link has words around it`);
    await open(page, '/support');
  }
  for (const words of ['Support the We Are Lum team', 'We make snowmoon.party. Send ETH or USDC on Ethereum mainnet or Base to this address, or send below.', 'Other networks: funds may be lost.'])
    if (!body.includes(words)) fail(`${where}: doesn't say "${words}"`);
  if (/\b(donat)|splits\.org|Fund the next scene|\$5\b/i.test(body + (await page.locator('main.support').innerHTML()))) fail(`${where}: still shows the old page's copy (donate, Splits, a title option or a preset)`);
  const choices = async (label: string) => (await page.locator(`.support-choice[aria-label="${label}"] button`).allTextContents()).map((t) => t.trim()).join('|');
  if ((await choices('Network')) !== 'Base|Ethereum') fail(`${where}: the networks read "${await choices('Network')}"`);
  if ((await choices('Token')) !== 'ETH|USDC') fail(`${where}: the tokens read "${await choices('Token')}"`);
  if (!(await page.locator('.support-send input[type="number"]').count())) fail(`${where}: no amount box`);
  if ((await page.locator('main.support a[href="/terms"]').textContent())?.trim() !== 'Terms') fail(`${where}: no small Terms link`);
  // The ETH estimate (owner, 2026-10-31): with ETH chosen, "≈ $" under the amount, live as it's typed, from the price
  // our server reads on Base (stood in here at $2,500), labelled as an estimate.
  await page.route('**/api/eth-usd', (r) => r.fulfill({ json: { usd: 2500, updatedAt: Math.floor(Date.now() / 1000) } }));
  await open(page, '/support');
  const amountBox = page.locator('.support-send input[type="number"]');
  // ETH is the default, with "0.01" greyed in the empty box (owner, 2026-10-31); a placeholder isn't an amount, so no estimate.
  if ((await page.locator('.support-choice[aria-label="Token"] button[aria-checked="true"]').textContent())?.trim() !== 'ETH') fail(`${where}: ETH isn't the default`);
  if ((await amountBox.getAttribute('placeholder')) !== '0.01' || (await amountBox.inputValue()) !== '') fail(`${where}: the empty amount box doesn't show "0.01" as its placeholder`);
  if (await page.locator('.support-estimate').count()) fail(`${where}: an estimate shows before an amount is typed`);
  await amountBox.fill('0.01');
  await page.getByText("≈ $25.00 (estimate, from Chainlink's ETH/USD)").waitFor({ timeout: 5000 }).catch(() => fail(`${where}: 0.01 ETH doesn't show "≈ $25.00 (estimate…)"`));
  await amountBox.fill('0.02');
  await page.getByText('≈ $50.00').waitFor({ timeout: 5000 }).catch(() => fail(`${where}: the estimate doesn't follow the amount as it's typed`));
  await page.locator('.support-choice[aria-label="Token"] button', { hasText: 'USDC' }).click();
  if (await page.locator('.support-estimate').count()) fail(`${where}: an ETH estimate shows with USDC chosen`);
  await page.locator('.support-choice[aria-label="Token"] button', { hasText: 'ETH' }).click();
  await page.unroute('**/api/eth-usd');
  await page.getByText('No wallet in this browser.').waitFor({ timeout: 5000 }).catch(() => fail(`${where}: with no wallet, it doesn't say so`));
  if (!(await page.locator('.support-send [data-send]').isDisabled())) fail(`${where}: Send is on with no wallet`);
  // A stand-in wallet in the browser (its own context, so no other page sees it): on Ethereum while Base is chosen, then
  // on Base with too little ETH, then with enough. Nothing is sent: Send is only checked, never pressed.
  {
    const ctx = await page.context().browser()!.newContext({ viewport: { width: 390, height: 844 } });
    // The transpiler's __name helper, as in the main context: without it the stand-in wallet's script doesn't run.
    await ctx.addInitScript('window.__name = (f) => f');
    await ctx.addInitScript(() => {
      const w = window as unknown as { __wallet: { chainId: number; eth: bigint }; ethereum: unknown };
      w.__wallet = { chainId: 1, eth: 0n };
      const hex = (n: bigint) => `0x${n.toString(16)}`;
      const subs: Record<string, ((x: unknown) => void)[]> = {};
      w.ethereum = {
        on: (e: string, f: (x: unknown) => void) => void (subs[e] ??= []).push(f),
        removeListener: () => {},
        request: async ({ method, params }: { method: string; params?: { chainId?: string }[] }) => {
          const s = w.__wallet;
          if (method === 'eth_accounts' || method === 'eth_requestAccounts') return ['0x1111111111111111111111111111111111111111'];
          if (method === 'eth_chainId') return hex(BigInt(s.chainId));
          if (method === 'wallet_switchEthereumChain') { s.chainId = Number(params![0].chainId); subs.chainChanged?.forEach((f) => f(hex(BigInt(s.chainId)))); return null; }
          if (method === 'eth_getBalance') return hex(s.eth);
          if (method === 'eth_estimateGas') return hex(21000n);
          if (method === 'eth_gasPrice') return hex(2n * 10n ** 9n);
          if (method === 'eth_maxPriorityFeePerGas') return hex(10n ** 9n);
          if (method === 'eth_getBlockByNumber') return { number: '0x1', hash: `0x${'0'.repeat(64)}`, baseFeePerGas: hex(10n ** 9n), timestamp: '0x1', transactions: [] };
          throw new Error(`stand-in wallet: ${method}`);
        },
      };
    });
    const p = await ctx.newPage();
    p.on('request', count);
    await p.goto(BASE + '/support', { waitUntil: 'networkidle' });
    await p.locator('.support-send input[type="number"]').fill('0.01');
    const sw = p.getByRole('button', { name: 'Switch to Base' });
    await sw.waitFor({ timeout: 5000 }).then(() => sw.click(), () => fail(`${where}: a wallet on Ethereum isn't asked to switch to Base`));
    await p.getByText('Not enough ETH on Base').waitFor({ timeout: 5000 }).catch(() => fail(`${where}: an empty wallet isn't told "Not enough ETH on Base"`));
    if (!(await p.locator('.support-send [data-send]').isDisabled())) fail(`${where}: Send is on with too little ETH`);
    await p.evaluate(() => ((window as unknown as { __wallet: { eth: bigint } }).__wallet.eth = 10n ** 18n));
    await p.locator('.support-send input[type="number"]').fill('0.02');
    await p.waitForFunction(() => !(document.querySelector('.support-send [data-send]') as HTMLButtonElement | null)?.disabled, null, { timeout: 5000 }).catch(() => fail(`${where}: Send stays off with enough ETH`));
    await ctx.close();
  }
  if (ours.length) fail(`${where}: the page sent our API something that could record a sender: ${ours.join(', ')}`);
  await checkFloors(page, '/support @390', scheme);
  await shot(page, 'phone-390-support', scheme);
  page.off('request', count);
}

/**
 * A picture larger on tap (@garance's agent's suggestion, 2026-10-24), at 390: a chapter's image opens full screen with
 * its AI label, the floors hold, and Escape and Back each close it, focus back on the picture.
 */
async function checkImageZoom(page: Page, scheme: string) {
  const where = `/chapter/1 zoom @390 (${scheme})`;
  await open(page, '/chapter/1');
  const img = page.locator('figure.seed-image img[data-zoom]').first();
  if (!(await img.count())) return fail(`${where}: no image to enlarge`);
  await img.scrollIntoViewIfNeeded();
  // Pictures load lazily: measure only once the picture, then its enlarged copy, have loaded (2026-12-08).
  const loaded = (sel: string) => page.waitForFunction((q) => { const i = document.querySelector(q) as HTMLImageElement | null; return !!i && i.complete && i.naturalWidth > 0; }, sel, { timeout: 15000 }).then(() => true, () => false);
  await img.evaluate((el) => el.setAttribute('data-zoom-under-check', ''));
  if (!(await loaded('img[data-zoom-under-check]'))) fail(`${where}: the picture to enlarge didn't load in 15 s`);
  await img.click();
  const layer = page.locator('.image-zoom');
  await layer.waitFor({ timeout: 5000 }).catch(() => fail(`${where}: tapping the image doesn't enlarge it`));
  if (!(await loaded('.image-zoom img'))) fail(`${where}: the enlarged picture didn't load in 15 s`);
  const box = await layer.locator('img').boundingBox();
  if (!box || box.width < 350) fail(`${where}: the enlarged image is ${box?.width ?? 0}px wide`);
  if (!/AI-generated image, not by the author/.test(await layer.innerText())) fail(`${where}: the enlarged image has no AI label`);
  await checkFloors(page, `/chapter/1 zoom @390`, scheme);
  await page.keyboard.press('Escape');
  if (await layer.count()) fail(`${where}: Escape doesn't close it`);
  if (!(await img.evaluate((el) => el === document.activeElement))) fail(`${where}: closing doesn't return focus to the image`);
  await img.click();
  await layer.waitFor({ timeout: 5000 });
  await page.goBack();
  await page.waitForTimeout(300);
  if (await layer.count()) fail(`${where}: Back doesn't close it`);
  if (!page.url().includes('/chapter/1')) fail(`${where}: Back left the chapter (${page.url()})`);
}

/**
 * References: the glossary (owner, 2026-10-29), at 390: one card per word with pictures, each picture with its AI label,
 * each card's first sentence cited by block; the page's explanation is behind its ⓘ; the floors hold.
 */
async function checkReferenceGlossary(page: Page, scheme: string) {
  const where = `/references/glossary @390 (${scheme})`;
  await page.evaluate(() => localStorage.setItem('snowmoon.opened', JSON.stringify(Array.from({ length: 32 }, (_, i) => i + 1))));
  await open(page, '/references/glossary');
  const cards = page.locator('.ref-card');
  await cards.first().waitFor({ timeout: 10000 }).catch(() => fail(`${where}: no cards`));
  const n = await cards.count();
  for (let i = 0; i < Math.min(n, 6); i++) {
    const c = cards.nth(i);
    const imgs = await c.locator('img').count();
    const labels = await c.locator('button.ai-label').count();
    if (!imgs || labels < imgs) fail(`${where}: card ${i + 1} has ${imgs} pictures and ${labels} AI labels`);
    if (!/^c\d+-b\d+$/.test(((await c.locator('.ref-first a').textContent()) ?? '').trim())) fail(`${where}: card ${i + 1}'s first sentence isn't cited by block`);
  }
  if (!(await page.locator('button.info-label[data-label="about"]').count())) fail(`${where}: no ⓘ for the page's explanation`);
  if (!/AI-generated, not by the author/.test(await page.locator('main').innerText())) fail(`${where}: the AI declaration isn't in view`);
  // The characters first, most named in the book first (owner, 2026-11-04), then the other words.
  {
    const terms = await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-term') ?? ''));
    const rank = new Map(BOOK_MENTIONS.map((c, i) => [c.slug, i]));
    const ranks = terms.map((t) => rank.get(t) ?? Infinity);
    if (ranks.some((r, i) => i > 0 && r < ranks[i - 1])) fail(`${where}: the characters aren't first, most named first: ${terms.join(', ')}`);
  }
  await checkFloors(page, '/references/glossary @390', scheme);
  await shot(page, 'phone-390-references-glossary', scheme);
  await page.evaluate(() => localStorage.removeItem('snowmoon.opened'));
}

async function checkFloors(page: Page, path: string, scheme: string) {
  const r = await page.evaluate(
    ({ MIN_TEXT, MIN_TAP, IN_WORLD }) => {
      const small: string[] = [];
      const taps: string[] = [];
      const fonts: string[] = [];
      const describe = (el: Element) => (el.id ? `#${el.id}` : '') || `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''}`;
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
      };
      for (const el of Array.from(document.querySelectorAll('body *'))) {
        const hasText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim());
        if (!hasText || !visible(el)) continue;
        const s = getComputedStyle(el);
        let px = parseFloat(s.fontSize);
        if (el instanceof SVGElement) {
          const ctm = (el as SVGGraphicsElement).getScreenCTM?.();
          if (ctm) px *= Math.hypot(ctm.a, ctm.b);
        }
        if (px < MIN_TEXT - 0.05) small.push(`${describe(el.closest('[id]') ?? el)} ${el.tagName.toLowerCase()} ${px.toFixed(1)}px "${el.textContent!.trim().slice(0, 24)}"`);
        if (!el.closest(IN_WORLD)) {
          const first = s.fontFamily.split(',')[0].replace(/["']/g, '').trim();
          if (!/^(__)?(Crimson[ _]Pro|DM[ _]Mono)/i.test(first)) fonts.push(`${describe(el)} uses ${first}`);
        }
      }
      const touch = matchMedia('(pointer: coarse)').matches;
      for (const el of Array.from(document.querySelectorAll('a, button, input, select, summary, [role="button"], [role="slider"]'))) {
        if (!touch || !visible(el)) continue;
        if ((el as HTMLButtonElement).disabled && el.closest('.device-view')) continue;
        if (el.tagName === 'A' && el.closest('p, li') && !el.closest('.chapter-list, nav, .gl-index')) continue; // inline in running text
        const r = el.getBoundingClientRect();
        // The hit area: the control, or the invisible ::after drawn around it on touch screens.
        const hit = getComputedStyle(el, '::after');
        const extra = hit.content !== 'none' && hit.content !== 'normal' && hit.position === 'absolute';
        const w = Math.max(r.width, extra ? parseFloat(hit.width) : 0);
        const h = Math.max(r.height, extra ? parseFloat(hit.height) : 0);
        if (w < MIN_TAP - 0.5 || h < MIN_TAP - 0.5) taps.push(`${describe(el)} "${(el.textContent ?? '').trim().slice(0, 20)}" ${Math.round(w)}×${Math.round(h)}`);
      }
      // One "Draft wording" line per screen or panel (owner, 2026-10-08), not a tag per sentence.
      const drafts = new Map<Element, number>();
      for (const el of Array.from(document.querySelectorAll('.as-draft'))) {
        if (!visible(el)) continue;
        const root = el.closest('[role="dialog"], .panel, .shell-main') ?? document.body;
        drafts.set(root, (drafts.get(root) ?? 0) + 1);
      }
      const draftDup = [...drafts.entries()].filter(([, n]) => n > 1).map(([root, n]) => `${describe(root)} has ${n}`);
      // No hyphenation in the book (owner, 2026-10-08).
      const hyph = Array.from(document.querySelectorAll('.chapter .block')).filter((el) => getComputedStyle(el).hyphens === 'auto').length;
      return { small, taps, fonts, draftDup, hyph, overflow: document.documentElement.scrollWidth - innerWidth };
    },
    { MIN_TEXT, MIN_TAP, IN_WORLD },
  );
  const where = `${path} (${scheme})`;
  if (r.small.length) fail(`${where}: ${r.small.length} text below ${MIN_TEXT}px, e.g. ${r.small.slice(0, 3).join('; ')}`);
  if (r.taps.length) fail(`${where}: ${r.taps.length} tap targets below ${MIN_TAP}px, e.g. ${r.taps.slice(0, 3).join('; ')}`);
  if (r.fonts.length) fail(`${where}: ${r.fonts.length} chrome elements in other fonts, e.g. ${r.fonts.slice(0, 3).join('; ')}`);
  if (r.overflow > 0) fail(`${where}: page scrolls sideways by ${r.overflow}px`);
  if (r.draftDup.length) fail(`${where}: more than one "Draft wording" line on a screen: ${r.draftDup.join('; ')}`);
  if (r.hyph) fail(`${where}: ${r.hyph} book blocks are hyphenated`);
}

/**
 * The home page (src/app/page.tsx, from Design's HomeWindow), at 390 × 844 with the intro seen:
 * - the first screen (elements in the viewport, their own text nodes) says independent adaptation,
 *   not affiliated with the author, and says it in the dark hero (principle 7; owner, 2026-10-10);
 * - "How this works" opens the intro; "Read from here" lands on the quoted block;
 * - "Just made" shows each image with its AI label, or the empty state;
 * - the Minpentai board steps on its own, and starts paused under reduced motion until Play;
 * - a reader who opened a chapter before (the reading record on the device) gets Continue · Chapter n.
 */
async function checkHome(page: Page, scheme: 'light' | 'dark') {
  const own = (sel: string) =>
    page.evaluate(
      (sel) =>
        Array.from(document.querySelectorAll(sel))
          .filter((e) => e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0)
          .map((e) => Array.from(e.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '))
          .join(' ')
          .replace(/\s+/g, ' ')
          .toLowerCase(),
      sel,
    );
  await page.evaluate(() => scrollTo(0, 0));
  const first = await own('body *');
  const hero = await own('.home-hero *');
  for (const phrase of ['independent adaptation', 'not affiliated with the author']) {
    if (!first.includes(phrase)) fail(`/ (${scheme}): first screen does not say "${phrase}"`);
    else if (!hero.includes(phrase)) fail(`/ (${scheme}): "${phrase}" is on the first screen but not in the hero`);
  }
  if (!(await page.locator('.home-hero .home-disclaimer a[href="/about"]').isVisible())) fail(`/ (${scheme}): the hero does not link About (licence and sources)`);
  if ((await page.locator('.home-chapters .chapter-list a').count()) !== 32) fail(`/ (${scheme}): the chapter list does not link all 32 chapters`);

  // How this works: the intro, opened again.
  await page.locator('.home-how').click();
  if (!(await page.locator('.intro-card').isVisible())) fail(`/ (${scheme}): "How this works" does not open the intro`);
  else await page.locator('.intro-skip').click();

  // Just made.
  const rows = await page.locator('.home-feed-list li').count();
  if (rows) {
    for (const li of await page.locator('.home-feed-list li').all()) {
      const label = li.locator('button.ai-label');
      // "AI ⓘ" (owner, 2026-10-15): who made it is in the label's hover and accessible name, not beside it.
      if (!(await label.count()) || !/\bAI\b.* · by \S/i.test((await label.textContent()) ?? '')) fail(`/ (${scheme}): a "Just made" image has no AI label naming who made it`);
    }
  } else if (!(await page.locator('.home-feed-empty').isVisible())) fail(`/ (${scheme}): "Just made" shows neither images nor its empty state`);

  // The board plays itself, once it is on screen.
  await page.locator('.home-board').scrollIntoViewIfNeeded();
  const turn = async () => Number(await page.locator('.home-turn').getAttribute('data-turn'));
  const t0 = await turn();
  await page.waitForTimeout(1600);
  if ((await turn()) === t0) fail(`/ (${scheme}): the Minpentai board does not step (turn ${t0})`);
  if (!(await page.locator('.home-game .info-label[data-label="invented"]').isVisible())) fail(`/ (${scheme}): the board has no ⓘ named "Invented"`);

  // A moment: the link lands on its block.
  await page.evaluate(() => scrollTo(0, 0));
  const block = await page.locator('.home-quote').getAttribute('data-block');
  await page.locator('.home-moment-read').click();
  await page.waitForURL(/\/chapter\/\d+#c\d+-b\d+$/, { timeout: 10000 }).catch(() => {});
  if (!page.url().endsWith(`#${block}`)) fail(`/ (${scheme}): "Read from here" goes to ${page.url()}, not #${block}`);
  else {
    await page.waitForTimeout(500);
    const at = await page.evaluate((id) => document.getElementById(id)?.getBoundingClientRect().top ?? null, block!);
    if (at === null || at < 0 || at > 844) fail(`/ (${scheme}): "Read from here" does not show block ${block} (top ${at})`);
  }

  // Reduced motion: still until Play. This reader has opened chapter 3 before: Continue · Chapter 3.
  const still = await newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme, hasTouch: true, reducedMotion: 'reduce' });
  await still.addInitScript(`try{localStorage.setItem('snowmoon.intro-seen',${JSON.stringify(JSON.parse(readFileSync('config/intro.json', 'utf8')).version)})}catch(e){}`);
  await still.addInitScript(`try{localStorage.setItem('snowmoon.last-chapter','3')}catch(e){}`);
  await still.goto(BASE + '/', { waitUntil: 'networkidle' });
  const cont = still.locator('.home-hero-actions a[href="/chapter/3"]');
  if (!(await cont.isVisible()) || !/Continue · Chapter 3/i.test((await cont.textContent()) ?? '')) fail(`/ (${scheme}): a returning reader (chapter 3 opened last) is not offered Continue · Chapter 3`);
  await still.locator('.home-board').scrollIntoViewIfNeeded();
  const r0 = await still.locator('.home-turn').getAttribute('data-turn');
  await still.waitForTimeout(1200);
  if ((await still.locator('.home-turn').getAttribute('data-turn')) !== r0) fail(`/ (${scheme}): the board moves under prefers-reduced-motion`);
  await still.locator('.home-board-toggle').click();
  await still.waitForTimeout(1200);
  if ((await still.locator('.home-turn').getAttribute('data-turn')) === r0) fail(`/ (${scheme}): Play does not start the board under reduced motion`);
  await still.close();
}
/**
 * The glossary (src/components/glossary.tsx): the index and a word's page meet the floors; every word and
 * every chapter shows, with no cover (owner, 2026-11-17: principle 9 retired); "Back" returns to the reading place, whether it came
 * in the URL or from the menu's Glossary link in the reader.
 */
/** Minpentai Play at phone width: the hub, free play, a practice match, full screen and the rules page. */
async function checkPlay(page: Page, scheme: string) {
  const where = (q: string) => `/minpentai?${q} (${scheme})`;
  const noSideways = async (w: string) => { if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail(`${w}: the page scrolls sideways at 390px`); };
  await open(page, '/minpentai?mode=play');
  await page.waitForSelector('.mp-play .mp-tabs', { timeout: 10000 }).catch(() => fail(`${where('mode=play')}: no Play hub`));
  await checkFloors(page, '/minpentai?mode=play', scheme);
  await noSideways(where('mode=play'));
  const tabs = (await page.locator('.mp-tabs button').allTextContents()).join(' | ');
  if (tabs !== 'LEARN | PLAY | FREE PLAY') fail(`${where('mode=play')}: tabs are ${tabs}`);
  for (const t of ['Practice match', 'The computer ladder', 'Play a person']) if (!(await page.locator('.mp-card-title', { hasText: t }).count())) fail(`${where('mode=play')}: no "${t}"`);
  if (!((await page.locator('.mp-hub').textContent()) ?? '').includes('RULES INVENTED FOR THIS EDITION')) fail(`${where('mode=play')}: not labelled as invented rules`);
  // Free play.
  await open(page, '/minpentai?mode=free');
  await page.waitForSelector('.mp-play [role="grid"]', { timeout: 10000 }).catch(() => fail(`${where('mode=free')}: no board`));
  await checkFloors(page, '/minpentai?mode=free', scheme);
  await noSideways(where('mode=free'));
  if (!((await page.locator('.mp-strip').textContent()) ?? '').startsWith('STEP 0')) fail(`${where('mode=free')}: the strip does not read STEP 0`);
  if ((await page.locator('.mp-tag', { hasText: "THE BOOK'S CELL RULE" }).getAttribute('href')) !== '/minpentai/rule') fail(`${where('mode=free')}: no link to the book's cell rule`);
  // A practice match: start, place a glider, end the turn; the turn's run plays.
  await open(page, '/minpentai?mode=play');
  await page.locator('.mp-card', { hasText: 'Practice match' }).click();
  await page.getByRole('button', { name: 'START MATCH' }).click();
  await checkFloors(page, '/minpentai practice match', scheme);
  await noSideways(`/minpentai practice match (${scheme})`);
  await page.locator('[role="gridcell"]').nth(2 * 15 + 3).click();
  // The match draws one new rule; under "Gliders cost 3 points." a glider spends 3 (as check:minpentai-live, 4fb3c16).
  const cost3 = (await page.getByText(/gliders cost 3 points/i).count()) > 0;
  const left = cost3 ? '5 OF 8' : '4 OF 8';
  if (!((await page.locator('.mp-pts').textContent()) ?? '').startsWith(left)) fail(`/minpentai practice match (${scheme}): placing a glider did not spend ${cost3 ? 3 : 4} points`);
  const foot = await page.locator('.mp-foot').boundingBox();
  if (!foot || foot.y + foot.height > (await page.evaluate(() => innerHeight)) + 1) fail(`/minpentai practice match (${scheme}): END TURN is cut off`);
  await page.getByRole('button', { name: 'END TURN' }).click();
  await page.waitForTimeout(600);
  if (!/^STEP [1-9]/.test((await page.locator('.mp-strip').textContent()) ?? '')) fail(`/minpentai practice match (${scheme}): the run does not play`);
  await checkPlayFullScreen(page, `(${scheme})`, await page.evaluate(() => innerHeight));
  // The rules page.
  await open(page, '/minpentai/rules');
  await checkFloors(page, '/minpentai/rules', scheme);
  await noSideways(`/minpentai/rules (${scheme})`);
  const words = (await page.locator('.mp-rules').textContent()) ?? '';
  if (!words.includes('RULES, DRAFT 1') || !words.includes('c4-b84')) fail(`/minpentai/rules (${scheme}): not Design's rules page`);
  // "Lessons vs Play" (owner, 2026-10-20): Learn's rules note links here; exactly the five differences.
  const diff = page.locator('#lessons-vs-play');
  const items = await diff.locator('li strong').allTextContents();
  if (JSON.stringify(items) !== JSON.stringify(['The broadcast.', 'Amber’s towers in setup.', 'Hits in the dark.', 'Cells.', 'Pause.'])) fail(`/minpentai/rules (${scheme}): "Lessons vs Play" lists ${JSON.stringify(items)}`);
  await open(page, '/minpentai/rules#lessons-vs-play');
  await page.waitForTimeout(300);
  const top = await diff.evaluate((e) => e.getBoundingClientRect().top).catch(() => -1);
  if (top < 0 || top > 200) fail(`/minpentai/rules#lessons-vs-play (${scheme}): the list is not at the top of the view (${Math.round(top)}px)`);
  // The build-on kit (owner's go, 2026-10-20): linked from the hub; Book, Invented and Draft labels; the
  // not-affiliated line; every passage of chapters 2–14 shown, chapters 15 on inside a closed Spoilers section (owner, 2026-10-20).
  await open(page, '/minpentai?mode=play');
  if ((await page.locator('.mp-hub a', { hasText: 'BUILD ON IT' }).getAttribute('href').catch(() => null)) !== '/minpentai/build') fail(`${where('mode=play')}: no link to /minpentai/build`);
  await open(page, '/minpentai/build');
  await checkFloors(page, '/minpentai/build', scheme);
  await noSideways(`/minpentai/build (${scheme})`);
  const kit = (await page.locator('.mp-kit').textContent()) ?? '';
  if (!kit.includes('NOT AFFILIATED WITH THE AUTHOR')) fail(`/minpentai/build (${scheme}): no "not affiliated with the author" line`);
  const labels = await page.locator('.mp-kit .mp-rules-note .info-label').evaluateAll((els) => els.map((e) => e.getAttribute('data-label')));
  if (labels.join(',') !== 'book,invented,draft') fail(`/minpentai/build (${scheme}): labels are ${labels.join(', ')}, not Book, Invented and Draft`);
  // Every passage shows, in one list (owner, 2026-11-17: principle 9 retired; chapters 15 on were under Spoilers).
  const all = await page.locator('.mp-kit-passage').count();
  if (all !== 152) fail(`/minpentai/build (${scheme}): ${all} passages, not 152`);
  if (await page.locator('.mp-kit details, .mp-kit-spoilers').count()) fail(`/minpentai/build (${scheme}): a passage is folded away`);
  const shownCh = await page.locator('.mp-kit-passage .mp-kit-meta a').evaluateAll((els) => els.map((e) => Number(/^c(\d+)-/.exec(e.textContent ?? '')?.[1])));
  if (shownCh.length !== 152 || shownCh.filter((c) => c >= 15).length !== 25) fail(`/minpentai/build (${scheme}): ${shownCh.length} passages shown (${shownCh.filter((c) => c >= 15).length} from chapter 15 on), want all 152 (25 from chapter 15 on)`);
  const lastPassage = page.locator('.mp-kit-passage').last();
  await lastPassage.scrollIntoViewIfNeeded();
  if (!(await lastPassage.isVisible())) fail(`/minpentai/build (${scheme}): the last passage doesn't show`);
}
/** ⤢ on a match: the frame covers the site (no top bar), the board upright, END TURN in view. */
async function checkPlayFullScreen(page: Page, where: string, tall: number) {
  if (!(await page.locator('.mp-play .mp-boardscr').count())) {
    await open(page, '/minpentai?mode=play');
    await page.locator('.mp-card', { hasText: 'Practice match' }).click();
    await page.getByRole('button', { name: 'START MATCH' }).click();
  }
  await page.waitForFunction(() => !!document.querySelector('.mp-fsgo'), null, { timeout: 15000 }).catch(() => {});
  await page.locator('.mp-fsgo').click().catch(() => fail(`/minpentai Play ${where}: no full screen button`));
  await page.waitForTimeout(200);
  if (await page.locator('.topbar').isVisible()) fail(`/minpentai Play full screen ${where}: the site's top bar shows`);
  const grid = await page.locator('.mp-port [role="grid"]').boundingBox();
  if (!grid || grid.height <= grid.width) fail(`/minpentai Play full screen ${where}: the board is not upright`);
  const ctl = await page.locator('.mp-port-ctl').boundingBox();
  if (!ctl || ctl.y + ctl.height > tall + 1) fail(`/minpentai Play full screen ${where}: the controls are cut off`);
  await page.getByRole('button', { name: 'Exit full screen' }).click();
}

async function checkGlossary(page: Page, scheme: string) {
  await open(page, '/glossary');
  await checkFloors(page, '/glossary', scheme);
  await shot(page, 'glossary-index', scheme);
  // Every word, with no cover, for a reader who has opened nothing (owner, 2026-11-17: principle 9 retired).
  const rows = await page.locator('.gl-index li').count();
  const total = Number(/All (\d+) words/.exec((await page.locator('.gl-meta').first().textContent()) ?? '')?.[1]);
  if (await page.locator('.gl-cover').count()) fail('/glossary: words are still covered');
  if (!total || rows !== total) fail(`/glossary: ${rows} words listed, the page says ${total}`);
  if (!(await page.locator('.gl-ch', { hasText: /Ch (1[5-9]|2\d|3[0-2])$/ }).count())) fail('/glossary: no word from chapter 15 on is listed');

  await open(page, '/glossary/zei?from=c1-b19');
  await checkFloors(page, '/glossary/zei', scheme);
  if ((await page.locator('.gl-back').getAttribute('href')) !== '/chapter/1#c1-b19') fail(`/glossary/zei?from=c1-b19: Back goes to ${await page.locator('.gl-back').getAttribute('href')}`);
  if ((await page.locator('a', { hasText: 'All words' }).getAttribute('href')) !== '/glossary?from=c1-b19') fail('/glossary/zei: "All words" drops the reading place');
  // Zei first appears in chapter 2: shown in full to a reader at chapter 1, every mention to the last chapter.
  if (await page.locator('.gl-cover').count()) fail('/glossary/zei: still covered for a reader at chapter 1');
  await page.waitForSelector('.gl-quote, .gl-none');
  const lastMention = Math.max(...(await page.locator('.gl-mentions .gl-ch').allTextContents()).map((t) => Number(/(\d+)/.exec(t)?.[1] ?? 0)));
  if (lastMention < 15) fail(`/glossary/zei: mentions stop at chapter ${lastMention}`);
  // "First appears": the sentence of the first block, linked to that block.
  if ((await page.locator('.gl-first .gl-cite').getAttribute('href').catch(() => null)) !== '/chapter/2#c2-b2') fail('/glossary/zei: "First appears" is missing or not linked to c2-b2');
  await checkFloors(page, '/glossary/zei (shown)', scheme);
  await shot(page, 'glossary-term', scheme);

  // From the reader: the menu's Glossary link carries the block at the top of the screen.
  await open(page, '/chapter/1');
  await page.evaluate(() => document.querySelector('#c1-b19')!.scrollIntoView({ block: 'start' }));
  await page.click('.topbar-icon[aria-label="Menu"]');
  await page.locator('.menu-sheet a', { hasText: 'Glossary' }).click();
  await page.waitForURL(/\/glossary\?from=c1-b\d+/, { timeout: 10000 }).catch(() => fail(`/chapter/1 menu → Glossary: no reading place in ${page.url()}`));
  await page.waitForSelector('.gl-back');
  const back = await page.locator('.gl-back').getAttribute('href');
  if (!/^\/chapter\/1#c1-b(1[89]|20)$/.test(back ?? '')) fail(`glossary from the reader: Back goes to ${back}, not near c1-b19`);
  await page.locator('.gl-back').focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/chapter\/1#c1-b/, { timeout: 10000 }).catch(() => fail('glossary: Enter on Back does not return to the chapter'));
}

/** A page in the given theme: Light is the default, so a dark run chooses Dark (src/lib/theme.ts). */
/**
 * Live voting screens (src/components/live-screen.tsx): each starts where the book shows it,
 * moves by keyboard, and Reset returns it; no request is made and no storage changes.
 */
async function checkLiveScreens(page: Page, scheme: string) {
  const cases = [
    { path: '/chapter/1', id: 'c1-b18', keys: ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight'], start: '0', moved: '+0.5' },
    { path: '/chapter/1', id: 'c1-b31', keys: ['Home'], start: '0', moved: '-5.0' },
    { path: '/chapter/7', id: 'c7-b6', keys: ['End'], start: '😐', moved: '😊2' },
  ];
  for (const c of cases) {
    const where = `${c.path} #${c.id} live (${scheme})`;
    if (!(await page.url()).endsWith(c.path)) await open(page, c.path);
    const range = page.locator(`#${c.id} .live-range`);
    await range.waitFor({ state: 'attached', timeout: 5000 }).catch(() => fail(`${where}: the slider never went live`));
    if (!(await range.count())) continue;
    const state = () =>
      page.evaluate((id) => {
        const root = document.getElementById(id)!;
        const thumb = root.querySelector('.vv-thumb, .dv-thumb')!.getBoundingClientRect();
        const input = root.querySelector<HTMLInputElement>('.live-range')!;
        return {
          value: input.value,
          text: input.getAttribute('aria-valuetext'),
          name: input.getAttribute('aria-label'),
          shown: root.querySelector('.live-value')!.textContent,
          thumb: Math.round(thumb.left),
          storage: JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie]),
        };
      }, c.id);
    const requests: string[] = [];
    // The page's own lazy images may load while the screen is in view: they are not the slider's.
    await range.scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    const lazy = new Set(await page.evaluate(() => Array.from(document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')).map((i) => i.src)));
    const onRequest = (r: { url(): string }) => {
      if (!lazy.has(r.url())) requests.push(r.url());
    };
    page.on('request', onRequest);
    const s0 = await state();
    if (s0.value !== '50' || s0.text !== c.start || s0.shown !== c.start) fail(`${where}: starts at ${s0.value} "${s0.shown}", not 50 "${c.start}"`);
    if (!s0.name) fail(`${where}: the slider has no name`);
    await range.focus();
    for (const k of c.keys) await page.keyboard.press(k);
    await page.waitForTimeout(150);
    const s1 = await state();
    if (s1.text !== c.moved || s1.shown !== c.moved) fail(`${where}: after ${c.keys.join(' ')} reads "${s1.shown}", not "${c.moved}"`);
    if (s1.thumb === s0.thumb) fail(`${where}: the drawn thumb did not move`);
    await page.locator(`#${c.id} .live-reset`).click();
    await page.waitForTimeout(150);
    const s2 = await state();
    if (s2.value !== '50' || s2.shown !== c.start || s2.thumb !== s0.thumb) fail(`${where}: Reset leaves it at ${s2.value} "${s2.shown}"`);
    if (s2.storage !== s0.storage) fail(`${where}: storage changed`);
    page.off('request', onRequest);
    if (requests.length) fail(`${where}: made requests: ${requests.slice(0, 3).join(', ')}`);
    await checkFloors(page, `${c.path} (live ${c.id})`, scheme);
  }
}

async function newPage(opts: Parameters<Browser['newPage']>[0] = {}) {
  const p = await browser.newPage(opts);
  // tsx keeps function names with a __name helper that the page does not have.
  await p.addInitScript('window.__name = (f) => f');
  await p.addInitScript(`try{localStorage.setItem('snowmoon.theme','${opts?.colorScheme === 'dark' ? 'dark' : 'light'}')}catch(e){}`);
  return p;
}
// ---------------------------------------------------------------------------
// AI labels as rendered (owner, 2026-10-09).
// ---------------------------------------------------------------------------
const PICTURE_MIN = 64;
const freePort = () =>
  new Promise<number>((resolve) => {
    const s = createServer();
    s.listen(0, () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
  });

/** Every rendered picture carries a label; at least `min` pictures are on the screen. */
async function checkPictureLabels(page: Page, where: string, min: number) {
  const r = await page.evaluate((MIN) => {
    const shown = (el: Element) => {
      const b = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0';
    };
    const problems: string[] = [];
    let pictures = 0;
    for (const img of Array.from(document.querySelectorAll('img'))) {
      const b = img.getBoundingClientRect();
      if (!shown(img) || b.width < MIN || b.height < MIN) continue; // not drawn, or a UI mark
      pictures++;
      const unit = img.closest('figure, li, section');
      const label = unit?.querySelector<HTMLElement>('.ai-label') ?? null;
      const name = (img.getAttribute('src') ?? '').split('/').pop()?.slice(0, 40);
      if (!unit) problems.push(`${name}: not inside a figure, list item or section`);
      else if (!label || !shown(label)) problems.push(`${name}: no AI label (button.ai-label) shown with it`);
      else {
        const copy = label.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('.sr-only').forEach((n) => n.remove());
        const visible = (copy.textContent ?? '').trim();
        if (label.tagName !== 'BUTTON' || label.getAttribute('aria-haspopup') !== 'dialog') problems.push(`${name}: its label is not a button that opens a dialog`);
        if (!/\bAI\b/.test(visible)) problems.push(`${name}: its label's visible text does not say AI: "${visible}"`);
        if (!/ · by \S/.test(visible)) problems.push(`${name}: its label does not name who made it: "${visible}"`);
      }
    }
    return { problems, pictures };
  }, PICTURE_MIN);
  if (r.pictures < min) fail(`${where}: ${r.pictures} AI images rendered, expected at least ${min}`);
  for (const p of r.problems) fail(`${where}: ${p}`);
}

/** The narration control: the voice label, shown, a dialog button, saying AI and who made it. */
async function checkVoiceLabel(page: Page, where: string, scope: string) {
  const label = page.locator(`${scope} button.ai-label[data-ai="voice"]`).first();
  if (!(await label.count()) || !(await label.isVisible())) return fail(`${where}: the narration control has no AI label shown`);
  const visible = await label.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.sr-only').forEach((n) => n.remove());
    return (copy.textContent ?? '').trim();
  });
  if ((await label.getAttribute('aria-haspopup')) !== 'dialog') fail(`${where}: the narration label is not a button that opens a dialog`);
  if (!/\bAI\b/.test(visible)) fail(`${where}: the narration label's visible text does not say AI: "${visible}"`);
  if (!/ · by \S/.test(visible)) fail(`${where}: the narration label does not name who made it: "${visible}"`);
}

async function checkAiLabels() {
  const { startReaderImagesDb, FIXTURE_IMAGES } = await import('./fixtures/reader-images-db');
  const data = await startReaderImagesDb(await freePort());
  const port = await freePort();
  // This checkout's production build, a second time, reading the local data.
  const server = spawn(process.execPath, [path.join('node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(port)], {
    env: { ...process.env, STUDIO_DATABASE_URL: data.url },
    stdio: 'ignore',
  });
  const LOCAL = `http://localhost:${port}`;
  try {
    for (let i = 0; ; i++) {
      if (await fetch(LOCAL).then((r) => r.ok, () => false)) break;
      if (i > 120) throw new Error('the local build did not start (run next build first)');
      await new Promise((r) => setTimeout(r, 500));
    }
    // The local build must be this checkout's commit, or the readers' screens would be checked on old code.
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    const built = ((await (await fetch(`${LOCAL}/api/version`)).json()) as { commit?: string }).commit ?? 'unknown';
    if (built !== head) {
      fail(`AI labels: the local build is from ${built.slice(0, 7)}, but this checkout is at ${head.slice(0, 7)}; run next build first`);
      return;
    }
    const IMG = FIXTURE_IMAGES[0].url;
    for (const [w, h, touch] of [
      [390, 844, true],
      [1440, 900, false],
    ] as const) {
      const page = await newPage({ viewport: { width: w, height: h }, colorScheme: 'light', hasTouch: touch });
      const exp = Math.floor(Date.now() / 1000) + 86400;
      const token = `a.${Buffer.from(JSON.stringify({ sub: 6786, exp })).toString('base64url')}.c`;
      // Signed in as an invited moderator, in the browser only (the token is not a real one), and read to the end.
      await page.addInitScript(
        `try{localStorage.setItem('snowmoon.read-to','32');localStorage.setItem('snowmoon.signin',${JSON.stringify(JSON.stringify({ token, fid: 6786, username: 'naaate', nameProof: null, exp }))})}catch(e){}`,
      );
      await page.route('**/api/chat/status**', (r) => r.abort());
      await page.route('**/api/images/status**', async (r) => {
        // The real answer, then the signed-in parts stood in. A request still in flight when its page closes has nowhere
        // to go: ignore it (2026-10-30: one closed mid-fetch and the uncaught error ended the whole run).
        try {
          const real = (await (await r.fetch()).json()) as Record<string, unknown>;
          await r.fulfill({ json: { ...real, ready: true, signedIn: true, fid: 6786, invited: true, eligible: true, consented: true, left: 9, publishesLeft: 3 } });
        } catch (e) {
          if (!/closed|disposed/i.test(String((e as Error)?.message))) throw e;
        }
      });
      await page.route('**/api/consent', (r) => r.fulfill({ json: { wording: { sha256: 'x', title: 'x', text: 'x' }, agreed: true } }));
      await page.route('**/api/moderate', (r) =>
        r.fulfill({
          json: {
            items: [
              { version_id: FIXTURE_IMAGES[0].version, element_id: 'e', asset_url: IMG, asset_sha256: 'a', status: 'published', created_by_fid: 6786, created_at: '2026-10-09T10:00:00Z', prompt: 'A footbridge. No text, no lettering, no signs with words.', model: 'z-image-turbo', params: {}, chapter: 1, start_idx: 3, end_idx: 5, last_step: 'reported', last_role: 'reader', reasons: [{ reason: 'spam', n: 1 }], notes: [] },
            ],
          },
        }),
      );
      const at = async (p: string) => {
        await page.goto(LOCAL + p, { waitUntil: 'networkidle' });
        if (INJECT) await page.addStyleTag({ content: INJECT });
      };
      const tag = `@${w}`;

      await at('/chapter/1');
      await page.waitForSelector('.ri-toggle');
      for (const t of await page.locator('.ri-toggle').all()) await t.click();
      await checkPictureLabels(page, `/chapter/1 ${tag} (seeded images and readers' strip)`, 3);
      if ((await page.locator('.ri-list img').count()) < FIXTURE_IMAGES.length) fail(`/chapter/1 ${tag}: the readers' strip shows fewer than ${FIXTURE_IMAGES.length} images`);
      await checkVoiceLabel(page, `/chapter/1 ${tag} (narration credit)`, '.narration-credit');

      await at('/chapter/1?view=listen');
      await page.waitForSelector('.listen-pane');
      await checkVoiceLabel(page, `/chapter/1?view=listen ${tag} (player)`, '.player-label');
      await checkPictureLabels(page, `/chapter/1?view=listen ${tag}`, 0);

      // The glossary's "Hear it" clip is the narration too (read to 32 here, so nothing is covered).
      await at('/glossary/heralds');
      await page.waitForSelector('.gl-clip', { timeout: 10000 }).catch(() => fail(`/glossary/heralds ${tag}: the clip did not show`));
      await checkVoiceLabel(page, `/glossary/heralds ${tag} (clip)`, '.gl-clip');
      if (!/no word timings/.test((await page.locator('.gl-clip-note').textContent().catch(() => '')) ?? '')) fail(`/glossary/heralds ${tag}: the clip note does not say there are no word timings`);

      await at('/references');
      await checkPictureLabels(page, `/references ${tag}`, FIXTURE_IMAGES.length);
      // Browsing (owner, 2026-10-10): each image shows the passage it is of, in the reading type.
      {
        const n = await page.locator('.pictures-list li .pictures-passage blockquote').evaluateAll((els) => els.filter((e) => (e as HTMLElement).innerText.trim().length > 20 && e.getBoundingClientRect().height > 20).length);
        if (n < FIXTURE_IMAGES.length) fail(`/references ${tag}: ${n} of ${FIXTURE_IMAGES.length} images show the passage they are of`);
        // "Make one from this passage" under each passage (an invited FID here), with the same range.
        const links = await page.locator('.pictures-list li .mi-from').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
        const want = FIXTURE_IMAGES.map((im) => `/references/new?chapter=1&start=${im.start}&end=${im.end}`);
        for (const w of want) if (!links.includes(w)) fail(`/references ${tag}: no "Make one from this passage" to ${w} (${links.join(', ') || 'none'})`);
        if (!(await page.locator('.mi-entry[href="/references/new"]').count())) fail(`/references ${tag}: no "Make an image" button`);
      }

      // Home's "Just made": the fixture's images, newest first, each labelled. With the intro seen: its
      // card images (a seeded image with its recipe written out, not the label button) are not this check's.
      await page.evaluate((v) => localStorage.setItem('snowmoon.intro-seen', v), JSON.parse(readFileSync('config/intro.json', 'utf8')).version as string);
      await at('/');
      await checkPictureLabels(page, `/ ${tag}`, FIXTURE_IMAGES.length);

      await at(`/image/${FIXTURE_IMAGES[0].version}`);
      await checkPictureLabels(page, `/image ${tag}`, 1);
      {
        const make = page.locator('.ip-make');
        const want = `/references/new?chapter=1&start=${FIXTURE_IMAGES[0].start}&end=${FIXTURE_IMAGES[0].end}`;
        if (!(await make.isVisible().catch(() => false)) || (await make.getAttribute('href')) !== want) fail(`/image ${tag}: no "Make an image of this passage" to ${want}`);
        if (w === 390) await checkFloors(page, `/image ${tag} (Make an image)`, 'light');
        if (w === 390 && SHOTS) {
          await make.scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(SHOTS, 'create-image-page.png') });
        }
      }
      // Sheets as text (2026-10-10): "In this image", from the recipe, each linking to its sheet.
      {
        const links = await page.locator('.ip-in-image a').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
        if (links.join() !== '/references/designs/character/gladias,/references/designs/place/kalimar-footpaths') fail(`/image ${tag}: "In this image" does not link Gladias and the Kalimar footpaths (${links.join()})`);
        if (!/In this image/.test((await page.locator('.ip-in-image').textContent().catch(() => '')) ?? '')) fail(`/image ${tag}: no "In this image"`);
        if (w === 390 && SHOTS) {
          await page.locator('.ip-in-image').scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(SHOTS, 'sheets-image-page.png') });
        }
      }
      // A sheet page lists the readers' images of it, newest first, each labelled, then the edition's.
      for (const sheet of ['/references/designs/place/kalimar-footpaths', '/references/designs/character/gladias']) {
        await at(sheet);
        await page.waitForSelector('.dz-image-list');
        await checkPictureLabels(page, `${sheet} ${tag}`, 2);
        const first = await page.locator('.dz-image-list li').first().locator('a').first().getAttribute('href');
        if (first !== `/image/${FIXTURE_IMAGES[0].version}`) fail(`${sheet} ${tag}: the reader's image of it is not listed first (${first})`);
        if (w === 390) await checkFloors(page, `${sheet} ${tag} (images)`, 'light');
        if (w === 390 && SHOTS) await page.screenshot({ path: path.join(SHOTS, `sheets-${sheet.includes('place') ? 'place' : 'character'}-page.png`), fullPage: true });
      }
      await at(`/image/${FIXTURE_IMAGES[0].version}`);
      // The passage first, at every width; the prompt and the model when "How this was made" is opened.
      {
        if (!(await page.locator('.ip-passage').isVisible())) fail(`/image ${tag}: the passage is not shown`);
        const how = page.locator('details.ip-how');
        if (!(await how.count())) fail(`/image ${tag}: no "How this was made" to open`);
        else {
          if (await how.evaluate((d) => (d as HTMLDetailsElement).open)) fail(`/image ${tag}: "How this was made" starts open`);
          if (await page.locator('.ip-recipe').isVisible()) fail(`/image ${tag}: the prompt and model show before "How this was made" is opened`);
          await how.locator('summary').click();
          if (!(await page.locator('.ip-recipe .recipe-prompt').isVisible())) fail(`/image ${tag}: opening "How this was made" does not show the exact prompt`);
          await checkFloors(page, `/image ${tag} (recipe open)`, 'light');
        }
      }

      await at('/moderate');
      await page.waitForSelector('.mq-media', { timeout: 10000 }).catch(() => fail(`/moderate ${tag}: the queue did not show`));
      await checkPictureLabels(page, `/moderate ${tag}`, 1);

      // The composer: a draft kept on this device, then the preview before publishing.
      await at('/chapter/1');
      await page.evaluate(
        async ({ IMG }) => {
          await new Promise<void>((resolve) => {
            const req = indexedDB.open('snowmoon', 1);
            req.onupgradeneeded = () => req.result.createObjectStore('image-drafts', { keyPath: 'key' });
            req.onsuccess = () => {
              const tx = req.result.transaction('image-drafts', 'readwrite');
              tx.objectStore('image-drafts').put({ key: 'c1-b3-b5', chapter: 1, start: 3, end: 5, prompt: 'A footbridge at dawn.', style: null, ticket: 't', image: IMG, savedAt: new Date().toISOString() });
              tx.oncomplete = () => resolve();
            };
          });
          window.dispatchEvent(new CustomEvent('snowmoon:add-image', { detail: { chapter: 1, start: 3, end: 5 } }));
        },
        { IMG },
      );
      await page.waitForSelector('.ic-draft', { timeout: 10000 }).catch(() => fail(`composer ${tag}: the draft did not show`));
      // Only the composer's own pictures: the chapter behind it is checked above.
      await page.evaluate(() => document.querySelectorAll('.chapter-read img').forEach((i) => ((i as HTMLElement).style.display = 'none')));
      await checkPictureLabels(page, `composer draft ${tag}`, 1);
      await page.locator('.publish-start').click();
      await page.waitForSelector('.ic-preview', { timeout: 10000 }).catch(() => fail(`composer ${tag}: the preview did not show`));
      await checkPictureLabels(page, `composer preview ${tag}`, 1);
      await page.close();
    }
  } finally {
    server.kill();
    await data.stop();
  }
}

/** /minpentai/agents.md and /minpentai/passages.md: plain text for agents, as text/markdown, the committed files word for word. */
async function checkMarkdownPages() {
  for (const [route, file] of [['/minpentai/agents.md', 'docs/minpentai/agents.md'], ['/minpentai/passages.md', 'docs/minpentai/passages.md']]) {
    const r = await fetch(BASE + route).catch(() => null);
    if (!r || !r.ok) { fail(`${route}: not served (${r?.status ?? 'no answer'})`); continue; }
    const type = r.headers.get('content-type');
    if (type !== 'text/markdown; charset=utf-8') fail(`${route}: Content-Type is ${type}, not text/markdown; charset=utf-8`);
    if ((await r.text()) !== readFileSync(file, 'utf8')) fail(`${route}: not ${file} word for word`);
  }
}

// ---------------------------------------------------------------------------
// /challenge as a landing page (owner, 2026-11-04): the triptych, the random selection and the feed's filter, on
// local data (scripts/fixtures/challenge-db.ts), at 390 light and dark, in the 424 × 695 Farcaster frame and at 1440.
// ---------------------------------------------------------------------------
/**
 * The challenge's pages on the target itself (production after the flip), with the strict "goes quiet" wait (open()),
 * owner 2026-11-08: the relaxed wait in checkChallengeLanding is for its one-connection fixture only. Each page must
 * load and settle, show its own elements, and not scroll sideways, at 390 light and 1440 dark.
 */
/**
 * The base /challenge/make opens (Nate, 2026-11-21): on a live run, production's first base; in rehearsal mode
 * (CHALLENGE_REHEARSAL=on for this run, against a server on this machine), the rehearsal database's own first base,
 * which the rehearsal seeds (scripts/rehearsal-db.ts) and production's ids aren't in. Rehearsal mode against anything
 * but this machine is refused, so a live run can never use the rehearsal's ids.
 */
function makeBase(): string | null {
  const local = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE);
  if (REHEARSAL.on && !local) throw new Error('check:ui: rehearsal mode (CHALLENGE_REHEARSAL=on) is for a server on this machine only, never a live run');
  const ids = REHEARSAL.on ? REHEARSAL_BASE_IDS : (CHALLENGE.bases as Record<string, readonly string[]>);
  const first = Object.values(ids).flat()[0] ?? null;
  console.log(`note /challenge/make opens ${REHEARSAL.on ? "the rehearsal's own" : "production's"} first base (${first})`);
  return first;
}

async function checkChallengeLive() {
  for (const [w, h, touch, scheme] of [[390, 844, true, 'light'], [1440, 900, false, 'dark']] as const) {
    const page = await newPage({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: touch });
    const before = failures.length;
    for (const [p, sel] of [['/challenge', '.cc-card'], ['/challenge/zei', '.ch-character-page'], ['/challenge/remixes', '.ch-feed-page'], ['/challenge/entries', 'h1']] as const) {
      await open(page, p);
      if (!(await page.locator(sel).count())) fail(`${p} @${w} (${scheme}, live): shows no ${sel}`);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`${p} @${w} (${scheme}, live): scrolls sideways`);
      // The assistant starts closed on the challenge's pages (owner, 2026-11-10): no panel at load; at 1440 one tap opens it.
      if (await page.locator('.panel').isVisible()) fail(`${p} @${w} (${scheme}, live): the assistant panel is open at load`);
      if (w >= 1200 && !(await page.locator('.panel-reopen').isVisible())) fail(`${p} @${w} (${scheme}, live): no control to open the assistant`);
      if (w < 1200 && (await page.locator('.panel-reopen').isVisible())) fail(`${p} @${w} (${scheme}, live): an assistant panel control at phone width (there is no panel there)`);
    }
    if (w >= 1200) {
      // One tap opens it; opened on a challenge page, it stays open there on this device; closed, it starts closed again.
      // (A missing control is reported above; the taps then fail softly, so the rest of check:ui still runs.)
      await page.locator('.panel-reopen').click({ timeout: 5000 }).catch(() => {});
      if (!(await page.locator('.panel').isVisible())) fail(`/challenge/entries @${w} (${scheme}, live): one tap doesn't open the assistant`);
      await open(page, '/challenge/zei');
      if (!(await page.locator('.panel').isVisible())) fail(`/challenge/zei @${w} (${scheme}, live): opened on a challenge page before, the assistant starts closed again`);
      await page.locator('.panel-close').click({ timeout: 5000 }).catch(() => {});
      await open(page, '/challenge');
      if (await page.locator('.panel').isVisible()) fail(`/challenge @${w} (${scheme}, live): closed on a challenge page, the assistant opens again`);
      // Elsewhere unchanged: open on a chapter unless closed there.
      await open(page, '/chapter/1');
      if (!(await page.locator('.panel').isVisible())) fail(`/chapter/1 @${w} (${scheme}, live): the assistant panel is no longer open by default outside the challenge`);
    }
    // One line when these pass, so a skipped check can't pass for a silent one (owner, 2026-11-10).
    // "Make it" in reach on phones (owner, 2026-11-11): under 768px it sticks to the bottom of the first screen, and goes
    // back to its place while a field has focus (the keyboard is up); at 1440 it never sticks. Redesign D (2026-11-12):
    // the button sits in the MakeBar (.mk-makebar, with the line under it), so the bar is what sticks; at 1440 the bar is
    // the foot of the right-hand panel, in its place.
    const base = makeBase();
    if (base && !makingOpenNow()) await checkMakeClosed(page, BASE, base, `@${w} (${scheme}, live)`);
    else if (base) {
      await open(page, `/challenge/make?from=${base}`);
      // Live reads production: until redesign D is deployed there, the button is still the page's own child (.mk-make);
      // after, it sits in the MakeBar. Either is the thing that sticks.
      await page.locator('.mk-page[data-step="remix"] > .mk-makebar .mk-make, .mk-page[data-step="remix"] > .mk-make').first().waitFor({ timeout: 15000 }).catch(() => fail(`/challenge/make @${w} (${scheme}, live): no "Make it" button`));
      const make = (await page.locator('.mk-page[data-step="remix"] > .mk-makebar').count()) ? page.locator('.mk-page[data-step="remix"] > .mk-makebar').first() : page.locator('.mk-page[data-step="remix"] > .mk-make').first();
      const at = async () => make.evaluate((e) => ({ pos: getComputedStyle(e).position, bottom: e.getBoundingClientRect().bottom, top: e.getBoundingClientRect().top, vh: window.innerHeight }));
      const s = await at().catch(() => null);
      if (s && w < 768) {
        if (s.pos !== 'sticky' || s.bottom > s.vh || s.top < 0) fail(`/challenge/make @${w} (${scheme}, live): "Make it" isn't on the first screen (${JSON.stringify(s)})`);
        await page.locator('#mk-words').focus().catch(() => {});
        const f = await at().catch(() => null);
        if (f?.pos !== 'static') fail(`/challenge/make @${w} (${scheme}, live): "Make it" stays stuck over the page while the change box has focus`);
        await page.locator('#mk-words').blur().catch(() => {});
      } else if (s && s.pos !== 'static') fail(`/challenge/make @${w} (${scheme}, live): "Make it" sticks on a wide screen`);
    }
    if (failures.length === before) console.log(`ok   challenge pages @${w} (${scheme}): ${!makingOpenNow() ? 'the remix screen gone after the close (sent to "Remix a character", or not found)' : `"Make it" ${w < 768 ? 'on the first screen, back in place while typing' : 'in its place'}`}; the assistant panel closed at load on 4 pages${w >= 1200 ? '; one tap opens it; opened there it starts open again; closed there it starts closed; /chapter/1 still opens by default' : '; no panel control at phone width'}`);
    await page.close();
  }
}

/**
 * "See examples" on a phone (owner, 2026-11-17: on iPhone the bottom sheet sat almost entirely below the screen). Opened
 * after scrolling down to the Style row: the panel's box inside the screen and filling it; Close visible and tappable
 * (nothing over its middle); the list scrolls to its last style, which is then on the screen and tappable; picking it
 * closes the panel and selects that style's chip in the row. `shot` (a path without extension) saves the open panel and
 * the panel at its last style.
 */
async function checkSeeExamplesPhone(page: Page, url: string, tag: string, shot: string | null) {
  await page.goto(url, { waitUntil: 'load' });
  if (!(await page.waitForSelector('.mk-styles .se-link', { timeout: 30000 }).then(() => true, () => false))) return fail(`/challenge/make ${tag}: no "See examples" to open on a phone`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.mk-styles').evaluate((e) => e.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(300);
  const scrolled = await page.evaluate(() => Math.round(scrollY));
  await page.locator('.mk-styles .se-link').click();
  const dlg = page.locator('dialog.se-panel');
  if (!(await dlg.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false))) return fail(`/challenge/make ${tag}: "See examples" doesn't open its panel`);
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => {
    const vw = window.visualViewport?.width ?? innerWidth, vh = window.visualViewport?.height ?? innerHeight;
    const r = document.querySelector('dialog.se-panel')!.getBoundingClientRect();
    const c = document.querySelector('dialog.se-panel .se-close')!.getBoundingClientRect();
    const hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
    return { vw, vh, box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, close: { y: Math.round(c.top), b: Math.round(c.bottom), h: Math.round(c.height) }, closeHit: !!hit?.closest('.se-close') };
  });
  if (m.box.x < -1 || m.box.y < -1 || m.box.x + m.box.w > m.vw + 1 || m.box.y + m.box.h > m.vh + 1 || m.box.h < m.vh - 2 || m.box.w < m.vw - 2) fail(`/challenge/make ${tag}: the examples panel isn't the screen (scrolled ${scrolled}px first; ${JSON.stringify(m)})`);
  if (m.close.y < 0 || m.close.b > m.vh || m.close.h < 44 || !m.closeHit) fail(`/challenge/make ${tag}: Close isn't visible and tappable in the examples panel (${JSON.stringify(m)})`);
  if (shot) await page.screenshot({ path: `${shot}-open.png` });
  // The list scrolls inside the panel to its last style.
  const last = dlg.locator('.se-style').last();
  const lastId = await last.getAttribute('data-style');
  // The fixture offers few styles, so the list may fit the screen: when it does, the last style is pushed a screen and
  // a half down for this check (padding on its row, removed before it is tapped), so the scrolling itself is tested.
  const padded = await last.evaluate((li) => { const inner = li.closest('.se-inner') as HTMLElement; if (inner.scrollHeight > inner.clientHeight + 1) return false; (li as HTMLElement).style.paddingTop = `${Math.round(inner.clientHeight * 1.5)}px`; return true; });
  await page.locator('dialog.se-panel .se-inner').evaluate((e) => e.scrollTo({ top: e.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const lp = await last.locator('.se-pick').evaluate((e) => { const r = e.getBoundingClientRect(); const vh = window.visualViewport?.height ?? innerHeight; const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const inner = e.closest('.se-inner') as HTMLElement; const panel = e.closest('dialog')!.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh, hit: !!hit && e.contains(hit), scrolled: Math.round(inner.scrollTop), innerH: inner.clientHeight, panelH: Math.round(panel.height), pageScrolled: Math.round(scrollY) }; });
  if (lp.top < 0 || lp.bottom > lp.vh || !lp.hit || lp.scrolled <= 0 || Math.abs(lp.innerH - lp.panelH) > 2) fail(`/challenge/make ${tag}: the examples list doesn't scroll inside the panel to its last style (${JSON.stringify({ ...lp, padded })})`);
  if (shot) await page.screenshot({ path: `${shot}-last.png` });
  if (padded) await last.evaluate((li) => { (li as HTMLElement).style.paddingTop = ''; });
  await last.locator('.se-pick').scrollIntoViewIfNeeded();
  await last.locator('.se-pick').click();
  if (await dlg.isVisible()) fail(`/challenge/make ${tag}: picking the last style doesn't close the examples panel`);
  const chosen = await page.locator('.mk-styles .cc-chip[aria-pressed="true"]').getAttribute('data-style').catch(() => null);
  if (chosen !== lastId) fail(`/challenge/make ${tag}: picking the last style (${lastId}) in the panel doesn't select its chip (${chosen})`);
}

async function checkChallengeLanding() {
  const { startChallengeDb, FIXTURE_CHALLENGE: FX } = await import('./fixtures/challenge-db');
  const data = await startChallengeDb(await freePort());
  const port = await freePort();
  const server = spawn(process.execPath, [path.join('node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(port)], {
    env: { ...process.env, STUDIO_DATABASE_URL: data.url },
    stdio: 'ignore',
  });
  const LOCAL = `http://localhost:${port}`;
  try {
    for (let i = 0; ; i++) {
      if (await fetch(LOCAL).then((r) => r.ok, () => false)) break;
      if (i > 120) throw new Error('the local build did not start (run next build first)');
      await new Promise((r) => setTimeout(r, 500));
    }
    const { CHALLENGE } = await import('../src/lib/config');
    // /challenge is cached (revalidate 60), built from whatever database the build saw: the first request serves that
    // copy and renders a fresh one from the local data in the background. Wait for the fresh one.
    // The same for a character's page (owner, 2026-11-08), which lists the fixture's own remixes (the hub lists only the
    // bases, whose ids are the configured ones, so the hub waits for its base and Zei's page for its remixes).
    // Gladias's page too: the build's copy lists the live database's remixes of Gladias (@naaate's), and the local data
    // has none, so wait until a fresh copy shows no remix tile (it failed three times on 11 Nov when read too early).
    for (let i = 0; i < 90; i++) {
      const html = await fetch(`${LOCAL}/challenge/gladias`).then((r) => r.text(), () => '');
      if (html.includes('ch-character-page') && !html.includes('chc-wide-img')) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    for (const [p, want] of [['/challenge/zei', [FX.remixes[0].versionId]], ['/challenge', [FX.sheets.zei[0], FX.sheets.bai[0]]]] as const) {
      for (let i = 0; ; i++) {
        const html = await fetch(`${LOCAL}${p}`).then((r) => r.text(), () => '');
        if (want.every((x) => html.includes(x))) break;
        if (i > 90) {
          fail(`${p} (local data): the page never showed the local data`);
          break;
        }
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    for (const [w, h, touch, scheme] of [
      [390, 844, true, 'light'],
      [390, 844, true, 'dark'],
      [424, 695, true, 'light'],
      [1440, 900, false, 'dark'],
    ] as const) {
      const tag = `@${w}×${h} (${scheme})`;
      const page = await newPage({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: touch });
      // On the fixture's one-connection database, the challenge pages' link prefetches queue and may never settle, so
      // here (only here) a page counts as ready once it has loaded and shown its own elements (owner, 2026-11-08,
      // option 1). Every other section, and the live run against production (checkChallengeLive), keep "goes quiet".
      const at = async (p: string, sel?: string) => {
        await page.goto(LOCAL + p, { waitUntil: 'load' });
        await page.waitForSelector(sel ?? (p.startsWith('/challenge/remixes') ? '.ch-feed-page' : '.cc-card'), { timeout: 30000 });
        if (INJECT) await page.addStyleTag({ content: INJECT });
        await page.evaluate(() => document.fonts.ready);
      };
      const name = (s: string) => `challenge-${s}-${w}x${h}-${scheme}`;
      const snap = async (s: string, full = false) => {
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name(s)}.png`), fullPage: full });
      };
      // The app's side menu on a challenge page, closed or open (owner, 2026-11-16: check both): at 1200px and up the rail
      // beside the page, remembered on the device (CHALLENGE_RAIL_KEY, read after hydration); under 1200px the rail over
      // the page, opened with its control (.rail-collapse) and closed with Escape. `before` runs first, for what has to be
      // tapped on the page before the rail covers it.
      const RAIL_KEY = 'snowmoon.rail.challenge';
      const loadWithMenu = async (p: string, sel: string, vw: number, menu: 'closed' | 'open') => {
        await page.evaluate(([k, v]) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* none */ } }, [RAIL_KEY, menu === 'open' && vw >= 1200 ? 'open' : ''] as const);
        await at(p, sel);
        if (vw >= 1200) await page.waitForSelector(menu === 'open' ? '.shell:not(.rail-collapsed) .rail-body' : '.shell.rail-collapsed', { timeout: 10000 }).catch(() => fail(`${p} @${vw}: the side menu isn't ${menu}`));
        else await page.waitForTimeout(500);
      };
      const openOverlayMenu = async (p: string, vw: number) => {
        if (vw >= 1200) return;
        await page.click('.rail-collapse');
        if (!(await page.waitForSelector('.rail.is-open', { timeout: 5000 }).then(() => true, () => false))) fail(`${p} @${vw}: the side menu doesn't open over the page`);
      };
      const closeMenu = async (vw: number) => {
        if (vw < 1200 && (await page.locator('.rail.is-open').count())) await page.keyboard.press('Escape');
        await page.evaluate((k) => { try { localStorage.removeItem(k); } catch { /* none */ } }, RAIL_KEY);
      };
      // Scrolls the page from the top to the bottom, a third of a screen at a time, and measures at every step.
      const scrollAndMeasure = (pinned: string, below: string, last: string | null) =>
        page.evaluate(async ([pinnedSel, belowSel, lastSel]) => {
          const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const max = document.documentElement.scrollHeight - innerHeight;
          const steps: number[] = [];
          for (let y = 0; y < max; y += Math.max(100, Math.round(innerHeight / 3))) steps.push(y);
          steps.push(max);
          const overlaps: string[] = [];
          let lastSeen = !lastSel;
          const pin = document.querySelector(pinnedSel)!;
          const lastEl = lastSel ? document.querySelector(lastSel) : null;
          for (const y of steps) {
            window.scrollTo({ top: y, behavior: 'instant' });
            await frame();
            const a = pin.getBoundingClientRect();
            for (const e of document.querySelectorAll(belowSel)) {
              const b = e.getBoundingClientRect();
              if (b.height > 0 && a.bottom > b.top + 1 && a.top < b.bottom - 1 && a.right > b.left + 1 && a.left < b.right - 1) overlaps.push(`at ${y}: ${Math.round(a.top)}–${Math.round(a.bottom)} over ${String((e as HTMLElement).className)} ${Math.round(b.top)}–${Math.round(b.bottom)}`);
            }
            if (lastEl) { const r = lastEl.getBoundingClientRect(); if (r.height > 0 && r.top >= 0 && r.bottom <= innerHeight) lastSeen = true; }
          }
          return { overlaps: overlaps.slice(0, 3), lastSeen, steps: steps.length, max, position: getComputedStyle(pin).position };
        }, [pinned, below, last] as const);
      // A character's page on a desktop (owner, 2026-11-16), at 1024 and 1440, the side menu closed and open. First load:
      // "Start from someone's remix" (its heading) on the first screen at 1440 (not at 1024), the bases as many across as fit; the small link under "Make
      // your own Zei" is a real in-page link to it, reached with the keyboard. Then Learn more opens (all of it, "Later in the book." included)
      // and the page scrolled from top to bottom: the left column, unpinned while Learn more is open, never overlaps the
      // footer; Learn more's last line is on the screen at some point; the looks line shows once. Closed again, the column
      // is pinned again.
      const checkCharacterDesktop = async () => {
        for (const [vw, vh] of [[1024, 768], [1440, 900]] as const) {
          for (const menu of ['closed', 'open'] as const) {
            const t = `@${vw}×${vh} (${scheme}, menu ${menu})`;
            await page.setViewportSize({ width: vw, height: vh });
            await loadWithMenu('/challenge/zei', '.ch-character-page', vw, menu);
            const head = await page.locator('[data-choice="remix"] h3').evaluate((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight }; });
            // The bases (owner, 2026-11-16): every one at least 200px wide, as many across as fit (auto-fill), never
            // stretched past their column: each base's width is one column's.
            const bases = await page.locator('.chc-bases').evaluate((ul) => { const cols = getComputedStyle(ul).gridTemplateColumns.split(' ').map(parseFloat); return { cols, widths: [...ul.querySelectorAll(':scope > li')].map((li) => Math.round(li.getBoundingClientRect().width)) }; }).catch(() => null);
            if (!bases || !bases.widths.length || bases.widths.some((x) => x < 200) || bases.cols.some((c) => c < 199.5) || bases.widths.some((x) => Math.abs(x - bases.cols[0]) > 1.5)) fail(`/challenge/zei ${t}: the bases aren't each at least 200px in an auto-filled grid (${JSON.stringify(bases)})`);
            // The remixes (owner's 18 Nov call, from Garance): as many across as fit at 240px or more (auto-fill), so every
            // remix at least 240px (the old page's were 235px), each one column wide. Measured: 261px two across at 1024;
            // at 1440, 264px three across with the menu closed and 338px two across with it open.
            const remixes = await page.locator('.ch-char-remixes > .chc-grid').evaluate((ul) => { const cols = getComputedStyle(ul).gridTemplateColumns.split(' ').map(parseFloat); return { cols, widths: [...ul.querySelectorAll(':scope > li')].map((li) => Math.round(li.getBoundingClientRect().width)) }; }).catch(() => null);
            if (!remixes || !remixes.widths.length || remixes.widths.some((x) => x < 240) || remixes.cols.some((c) => c < 239.5) || remixes.widths.some((x) => Math.abs(x - remixes.cols[0]) > 1.5)) fail(`/challenge/zei ${t}: the remixes aren't each at least 240px in an auto-filled grid (${JSON.stringify(remixes)})`);
            console.log(`note challenge/zei ${t}: bases ${bases?.cols.length ?? 0} across, ${bases?.widths.join(', ')}px; remixes ${remixes?.cols.length ?? 0} across, ${remixes?.cols.map((c) => Math.round(c)).join(', ')}px; remix heading ${head.top}–${head.bottom} of ${head.h}`);
            // On the first screen at 1440 only (owner, 2026-11-17): at 1024 it sits just below, and the link under "Make your own" points to it.
            if (vw === 1440 && !(head.top >= 0 && head.bottom <= head.h)) fail(`/challenge/zei ${t}: "Start from someone’s remix" isn't on the first screen (its heading at ${head.top}–${head.bottom} of ${head.h})`);
            if (menu === 'closed') {
              if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-character-first-${vw}-menu-${menu}-${scheme}.png`) });
              const link = page.locator('.chc-make-head a[data-slot="to-remix"]');
              const ok = (await link.count()) === 1 && (await link.isVisible()) && (await link.getAttribute('href')) === '#from-remix' && ((await link.textContent()) ?? '').trim() === 'or start from someone’s remix ↓' && (await page.locator('section#from-remix[data-choice="remix"] h3#ch-remixes').count()) === 1;
              if (!ok) fail(`/challenge/zei ${t}: no visible link "or start from someone’s remix ↓" to #from-remix under "Make your own Zei"`);
              else {
                // Reached with the keyboard: Tab from the heading before it lands on it; Enter goes to the remix choice.
                await page.locator('h2.chc-make-h2').evaluate((e) => { (e as HTMLElement).tabIndex = -1; (e as HTMLElement).focus(); });
                let focused = false;
                for (let i = 0; i < 4 && !focused; i++) { await page.keyboard.press('Tab'); focused = await link.evaluate((e) => document.activeElement === e); }
                if (!focused) fail(`/challenge/zei ${t}: the link to the remix choice isn't reached with Tab`);
                else {
                  await page.keyboard.press('Enter');
                  await page.waitForTimeout(800);
                  // At the top of the screen, or as near as the page can scroll (the fixture has few remixes, so the page
                  // may end before the section reaches the top); its heading on screen either way.
                  const at2 = await page.evaluate(() => { const r = document.querySelector('#from-remix h3')!.getBoundingClientRect(); return { hash: location.hash, top: Math.round(document.querySelector('#from-remix')!.getBoundingClientRect().top), headBottom: Math.round(r.bottom), atEnd: scrollY >= document.documentElement.scrollHeight - innerHeight - 2, scrolled: Math.round(scrollY), h: innerHeight }; });
                  if (at2.hash !== '#from-remix' || at2.scrolled < 1 || at2.top < -2 || at2.headBottom > at2.h || (at2.top > 80 && !at2.atEnd)) fail(`/challenge/zei ${t}: Enter on the link doesn't bring the remix choice to the top (${JSON.stringify(at2)})`);
                }
                await page.evaluate(() => { history.replaceState(null, '', location.pathname); window.scrollTo({ top: 0, behavior: 'instant' }); });
              }
            }
            const more = page.locator('.ch-character-page details.chc-learn');
            await more.locator(':scope > summary').click();
            if (!(await more.evaluate((d) => (d as HTMLDetailsElement).open)) || !(await more.locator('[data-part="later"]').isVisible())) fail(`/challenge/zei ${t}: Learn more doesn't open with "Later in the book." in full`);
            const looks = (((await more.textContent()) ?? '').match(/every look on this site is this edition|The book doesn’t describe Zei’s looks/g) ?? []).length;
            if (looks !== 1) fail(`/challenge/zei ${t}: the looks line shows ${looks} times, not once`);
            await openOverlayMenu('/challenge/zei', vw);
            const m = await scrollAndMeasure('.chc-side', '.chc-foot', '.chc-learn .chc-more-body > :last-child li:last-child, .chc-learn .chc-more-body > p:last-child');
            if (m.position !== 'static') fail(`/challenge/zei ${t}: the left column is still pinned (${m.position}) with Learn more open`);
            if (m.overlaps.length) fail(`/challenge/zei ${t}: the left column runs over the footer (${m.overlaps.join('; ')})`);
            if (!m.lastSeen) fail(`/challenge/zei ${t}: Learn more's last line is never on the screen while scrolling (${m.steps} steps to ${m.max}px)`);
            if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-character-learn-bottom-${vw}-menu-${menu}-${scheme}.png`) });
            await closeMenu(vw);
            await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
            await more.locator(':scope > summary').click();
            const closed = await page.locator('.chc-side').evaluate((e) => getComputedStyle(e).position);
            if (closed !== 'sticky') fail(`/challenge/zei ${t}: with Learn more closed again the left column isn't pinned (${closed})`);
            // Closed, pinned: still never over the footer.
            const c2 = await scrollAndMeasure('.chc-side', '.chc-foot', null);
            if (c2.overlaps.length) fail(`/challenge/zei ${t}: with Learn more closed the left column runs over the footer (${c2.overlaps.join('; ')})`);
          }
        }
        await page.setViewportSize({ width: w, height: h });
      };
      // A picture's page on a desktop (owner, 2026-11-16): the picture is pinned the way the character page's column is.
      // At 1024 and 1440, the side menu closed and open, "How it was made" open, the page scrolled from top to bottom: the
      // picture stays inside its grid and never runs over anything after it.
      const checkPictureDesktop = async (p: string) => {
        for (const [vw, vh] of [[1024, 768], [1440, 900]] as const) {
          for (const menu of ['closed', 'open'] as const) {
            const t = `@${vw}×${vh} (${scheme}, menu ${menu})`;
            await page.setViewportSize({ width: vw, height: vh });
            await loadWithMenu(p, 'h1.mk-title', vw, menu);
            await page.locator('details.chp-made > summary').click();
            await openOverlayMenu(p, vw);
            const m = await scrollAndMeasure('.chp-figure', '.chp-wrap ~ *, .chp-wrap + *, .ch-foot, footer', null);
            const inside = await page.evaluate(() => { const f = document.querySelector('.chp-figure')!.getBoundingClientRect(), g = document.querySelector('.chp-grid')!.getBoundingClientRect(); return f.bottom <= g.bottom + 1 && f.top >= g.top - 1; });
            if (m.position !== 'sticky') fail(`/challenge/p ${t}: the picture isn't pinned (${m.position})`);
            if (m.overlaps.length || !inside) fail(`/challenge/p ${t}: the picture runs past its grid or over what follows (${m.overlaps.join('; ') || 'outside .chp-grid at the bottom'})`);
            if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-picture-bottom-${vw}-menu-${menu}-${scheme}.png`) });
            await closeMenu(vw);
          }
        }
        await page.setViewportSize({ width: w, height: h });
      };
      await at('/challenge');
      await checkFloors(page, `/challenge ${tag} (local data)`, scheme);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge ${tag}: scrolls sideways`);
      // The characters in CHALLENGE.characters' order, whatever it is.
      const order = await page.locator('.cc-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-character')));
      if (order.join() !== CHALLENGE.characters.join()) fail(`/challenge ${tag}: the characters read ${order.join()}, not CHALLENGE.characters (${CHALLENGE.characters.join()})`);
      // The redesigned home (Claude Design's handoff, screen 1; owner-approved 2026-11-11): each character a tile (one of
      // its bases, drawn afresh per visit), its name a link to its page that covers the tile, and its home only where the
      // book states it (src/lib/challenge/homes.ts, with the block id); no remix links, facts, moments or counts.
      const { HOMES } = await import('../src/lib/challenge/homes');
      const { LANDING_WORDING: LW } = await import('../src/lib/challenge/landing-wording');
      for (const slug of CHALLENGE.characters) {
        const row = page.locator(`.cc-card[data-character="${slug}"]`);
        if ((await row.locator('h2 a.cc-name-link').getAttribute('href')) !== `/challenge/${slug}`) fail(`/challenge ${tag}: ${slug}'s name doesn't link its page`);
        const note = ((await row.locator('.chh-note').textContent().catch(() => null)) ?? '').replace(/\s+/g, ' ').trim();
        const h = HOMES[slug];
        if (h ? note !== `${h.place} · ${h.block}` : note !== '') fail(`/challenge ${tag}: ${slug}'s note reads "${note}", not ${h ? `"${h.place} · ${h.block}"` : 'nothing (the book doesn\'t state a home)'}`);
        if (await row.locator('.cc-facts, .cc-moments, .cc-toggle, .cc-more, .cc-appears, .cc-remixes, .cc-chip').count()) fail(`/challenge ${tag}: ${slug}'s tile shows more than its picture, name and home`);
        if (/\bCh \d+\b|Moments picked|More about|\d+\s*(likes?|remix(es)?|forks?|built on)\b/i.test((await row.textContent()) ?? '')) fail(`/challenge ${tag}: ${slug}'s tile shows a moment, a deeper layer or a count`);
      }
      if (await page.locator('.ch-home a[href^="/challenge/make"]').count()) fail(`/challenge ${tag}: the home links a remix screen directly (a tile opens its character's page)`);
      const zei = page.locator('.cc-card[data-character="zei"]');
      if (!(await zei.locator('.chh-ai [data-ai="tag"]').count())) fail(`/challenge ${tag}: Zei's picture has no AI label`);
      const heroTip = (await zei.locator('.chh-ai [data-ai="tag"] .sr-only').textContent()) ?? '';
      if (!/Look invented by this edition/.test(heroTip)) fail(`/challenge ${tag}: the picture's label doesn't say the look is this edition's (${heroTip})`);
      const drawn = await zei.locator('img.chh-img').getAttribute('data-version').catch(() => null);
      if (!drawn || !FX.sheets.zei.includes(drawn)) fail(`/challenge ${tag}: Zei's tile doesn't show one of Zei's bases (${drawn})`);
      // Who joins later (CHALLENGE.joining, not yet a character): a tile with no picture and the owner's words.
      for (const slug of Object.keys(CHALLENGE.joining).filter((x) => !CHALLENGE.characters.includes(x))) {
        const j = page.locator(`.chh-joining[data-character="${slug}"]`);
        if (!/joins mid-challenge\./.test((await j.textContent().catch(() => '')) ?? '') || (await j.locator('img, a').count())) fail(`/challenge ${tag}: ${slug} has no "joins mid-challenge" tile, or it has a picture or a link`);
      }
      // After the close (owner, 2026-12-04, #281): no ways to take part; the closed line, with "Remix a character" →.
      if (phase() === 'closed') {
        if (await page.locator('.chh-way').count()) fail(`/challenge ${tag} (closed): still shows the ways to take part`);
        const cl = page.locator('[data-slot="closed"]');
        const clText = ((await cl.textContent().catch(() => '')) ?? '').trim();
        if (!clText.startsWith('Entries closed ') || (await cl.locator(`a[href="${CHARACTER_REMIX.base}"]`).count()) !== 1) fail(`/challenge ${tag} (closed): no closed line with its "${CHARACTER_REMIX.label}" link ("${clText}")`);
      } else {
        // The ways: Remix a picture, Add a backstory, Join the collab (owner, 2026-11-11); then New to Snowmoon?, Rules, About the pictures.
        const ways = (await page.locator('.chh-way .chh-way-title').allTextContents()).map((t) => t.trim());
        if (ways.join('|') !== 'Remix a picture|Add a backstory|Join the collab') fail(`/challenge ${tag}: the ways read ${ways.join(', ')}, not "Remix a picture, Add a backstory, Join the collab"`);
        // Each outside link (owner, 2026-11-11): set, the card links to it (shown without "https://") and has no "coming soon"; not set, it says so.
        for (const [title, key, pending] of [['Add a backstory', 'bounty', '(bounty opens soon)'], ['Join the collab', 'collab', '(link coming soon)']] as const) {
          const card = page.locator('.chh-way', { has: page.locator('.chh-way-title', { hasText: title }) });
          const want = CHALLENGE_LINKS[key];
          const hrefs = await card.locator('a[href^="http"]').evaluateAll((els) => els.map((e) => `${e.getAttribute('href')}|${(e.textContent ?? '').trim()}`));
          const text = (await card.textContent()) ?? '';
          if (want ? hrefs.join() !== `${want}|${want.replace(/^https?:\/\//, '')}` || text.includes(pending) : hrefs.length > 0 || !text.includes(pending)) fail(`/challenge ${tag}: "${title}" doesn't show ${want ? `its link ${want}` : `"${pending}"`} (links: ${hrefs.join() || 'none'})`);
        }
      }
      const details = (await page.locator('.chh-detail summary > span:first-child').allTextContents()).map((t) => t.trim());
      if (details.join('|') !== [LW.home.newTitle, LW.home.rulesTitle, LW.home.aboutTitle].join('|')) fail(`/challenge ${tag}: the details read ${details.join(', ')}`);
      if (phase() !== 'closed') {
        // Owner, 2026-11-12: card 1 is a whole entry; card 2 "Extra credit", card 3 "Optional"; "New to Snowmoon?" is about
        // the book, with "Learn more" linking to /about.
        const tags = (await page.locator('.chh-way').evaluateAll((els) => els.map((e) => e.querySelector('.chh-tag')?.textContent?.trim() ?? ''))).join('|');
        if (tags !== LW.home.ways.map((x) => x.tag).join('|') || !/Extra credit\|Optional$/.test(tags)) fail(`/challenge ${tag}: the cards' tags read ${tags}`);
        const way1 = ((await page.locator('.chh-way').first().locator('p').textContent()) ?? '').trim();
        if (way1 !== LW.home.ways[0].body) fail(`/challenge ${tag}: card 1 reads "${way1}"`);
      }
      const newTo = page.locator('.chh-detail').first();
      if (!((await newTo.textContent()) ?? '').includes(LW.home.newBody) || (await newTo.locator('a[href="/about"]').count()) !== 1) fail(`/challenge ${tag}: "New to Snowmoon?" isn't the book line with a "Learn more" link to /about`);
      if (((await page.locator('.chh-pitch').textContent()) ?? '').trim() !== LW.home.pitch) fail(`/challenge ${tag}: the pitch isn't the owner's`);
      // "Rules" and "Every entry" (the design pass, owner 2026-11-16): outlined buttons, side by side, under the dates.
      {
        const btns = page.locator('.chh-links a.chh-btn');
        const got = await btns.evaluateAll((els) => els.map((e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return { t: (e.textContent ?? '').trim(), href: e.getAttribute('href'), border: parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none', h: r.height, y: r.top, x: r.left, w: r.width }; }));
        const dates = await page.locator('.chh-window').boundingBox();
        if (got.map((g) => `${g.t}|${g.href}`).join() !== `${LW.rulesLink}|/challenge/rules,${LW.entriesLink}|/challenge/entries`) fail(`/challenge ${tag}: the buttons read ${got.map((g) => `${g.t}|${g.href}`).join()}, not "Rules" and "Every entry"`);
        else if (!got.every((g) => g.border && g.h >= 44)) fail(`/challenge ${tag}: "Rules" and "Every entry" aren't outlined buttons at least 44px tall`);
        else if (Math.abs(got[0].y - got[1].y) > 2 || got[1].x < got[0].x + got[0].w) fail(`/challenge ${tag}: "Rules" and "Every entry" aren't side by side`);
        else if (!dates || got[0].y < dates.y + dates.height - 1) fail(`/challenge ${tag}: the buttons aren't under the dates`);
      }
      if (await page.locator('.ch-pick, .cc-hero').count()) fail(`/challenge ${tag}: the old random block or big picture is still on the hub`);
      await zei.scrollIntoViewIfNeeded();
      await snap('row');
      if (w === 390 && scheme === 'light') await snap('full', true);
      if (w === 1440) await snap('full', true);
      // Tapping Zei's picture opens his page: the name's link covers the tile. A real tap in the middle of the picture,
      // up to three times a second apart (a tap while the page is still hydrating can be lost).
      let opened = false;
      for (let i = 0; i < 3 && !opened; i++) {
        await page.waitForTimeout(1000);
        await zei.locator('.chh-pic').evaluate((e) => e.scrollIntoView({ block: 'center' }));
        const box = await zei.locator('.chh-pic').boundingBox();
        const under = box ? await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return { href: e?.getAttribute('href') ?? null, what: e ? `${e.tagName.toLowerCase()}.${String(e.className).replace(/\s+/g, '.')}` : 'nothing' }; }, [box.x + box.width / 2, box.y + box.height / 2]) : null;
        if (under?.href !== '/challenge/zei') {
          fail(`/challenge ${tag}: the middle of Zei's picture is covered by ${JSON.stringify(under)}, not the name's link`);
          await snap('row-tap-miss');
          break;
        }
        if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        opened = await page.waitForURL('**/challenge/zei', { timeout: 10000, waitUntil: 'commit' }).then(() => true, () => false);
      }
      if (!opened) fail(`/challenge ${tag}: tapping Zei's picture didn't open /challenge/zei`);

      // The rules page (owner, 2026-11-12): the short rules; on a desktop "Entries so far" in its own column beside them,
      // on a phone below them as before.
      await at('/challenge/rules', '.ch-rules-page');
      await checkFloors(page, `/challenge/rules ${tag} (local data)`, scheme);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/rules ${tag}: scrolls sideways`);
      {
        const { CHALLENGE_WORDING: CW } = await import('../src/lib/challenge/wording');
        const items = (await page.locator('.ch-rules li').allTextContents()).map((t) => t.trim());
        if (items.join('|') !== [...CW.rules(), CW.adminsLine].join('|')) fail(`/challenge/rules ${tag}: the rules read ${items.join(' | ')}`);
        if (/no prize for now/i.test((await page.locator('.ch-rules-page').textContent()) ?? '')) fail(`/challenge/rules ${tag}: it still says "no prize for now"`);
        const main = await page.locator('.ch-rules-main').boundingBox();
        const side = await page.locator('.ch-rules-side').boundingBox();
        if (!main || !side) fail(`/challenge/rules ${tag}: no rules column or entries column`);
        else if (w >= 1024 ? !(side.x >= main.x + main.width && Math.abs(side.y - main.y) < 40) : !(side.y >= main.y + main.height - 1 && Math.abs(side.x - main.x) < 2)) fail(`/challenge/rules ${tag}: "Entries so far" is ${w >= 1024 ? 'not in a column beside the rules' : 'not below the rules'} (${JSON.stringify({ main, side })})`);
        if (((await page.locator('.ch-rules-side h2').first().textContent()) ?? '').trim() === '') fail(`/challenge/rules ${tag}: the entries column has no heading`);
      }
      await snap('rules', true);

      // A character's page: the redesign's screen 2 (owner-approved 2026-11-11), after the design pass (owner, 2026-11-16).
      // Top to bottom: the name, the one line, "Learn more about Zei" (an outlined button, full width on a phone, that
      // opens the expander in place); "Make your own Zei" and its line; "Start from a base" (Zei's bases, each with
      // "Remix this"); "Start from someone's remix" (the first remixes, then every remix of Zei, newest first, whole at
      // 16:9: each picture opens its page, each tile's visible "Remix this" its remix screen). On a phone the bases are a
      // swipe row. No count. Gladias has no remixes yet.
      await at('/challenge/zei', '.ch-character-page');
      await checkFloors(page, `/challenge/zei ${tag}`, scheme);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/zei ${tag}: scrolls sideways`);
      const wide = w >= 1024;
      if (((await page.locator('.ch-character-page h1').textContent()) ?? '').trim() !== 'Zei') fail(`/challenge/zei ${tag}: the heading isn't "Zei"`);
      // "Learn more about Zei" (owner, 2026-11-12): one expander, closed; no "Read where Zei first appears", no second one.
      if (await page.locator('.ch-character-page a[data-slot="first-appears"]').count()) fail(`/challenge/zei ${tag}: "Read where Zei first appears" is still there`);
      const more = page.locator('.ch-character-page details.chc-learn');
      if ((await page.locator('.ch-character-page details.chc-more').count()) !== 1 || (await more.count()) !== 1 || (await more.evaluate((d) => (d as HTMLDetailsElement).open)) || ((await more.locator(':scope > summary').textContent()) ?? '').trim() !== 'Learn more about Zei') fail(`/challenge/zei ${tag}: not one closed "Learn more about Zei"`);
      {
        // The button: the summary drawn as an outlined button, full width on a phone, at least 44px tall.
        const btn = await more.locator(':scope > summary.chc-learn-btn').evaluate((e) => { const s = getComputedStyle(e); return { border: parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none', w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, side: (e.closest('.chc-side') as HTMLElement | null)?.getBoundingClientRect().width ?? 0 }; }).catch(() => null);
        if (!btn || !btn.border || btn.h < 44 || (!wide && Math.abs(btn.w - btn.side) > 2)) fail(`/challenge/zei ${tag}: "Learn more about Zei" isn't an outlined button${wide ? '' : ' across the width'} (${JSON.stringify(btn)})`);
        // Opens on one tap: the owner's texts in order, "Later in the book." in full as a plain part (owner, 2026-11-17: no
        // fold since principle 9 was retired), "Room to invent." ending with
        // the looks line, shown once (owner, 2026-11-16: the page's own looks line was a second one).
        await more.locator(':scope > summary').click();
        const parts = await more.locator('[data-part]').evaluateAll((els) => els.map((e) => e.getAttribute('data-part')));
        if (!(await more.evaluate((d) => (d as HTMLDetailsElement).open)) || parts.join() !== 'who,start,later,drives,invent') fail(`/challenge/zei ${tag}: "Learn more" doesn't open on a tap, or its parts read ${parts.join()}`);
        if (await more.locator('details details, details.chc-later').count()) fail(`/challenge/zei ${tag}: "Learn more" still has a fold inside it`);
        const laterHead = ((await more.locator('[data-part="later"] > strong').first().textContent()) ?? '').trim();
        if (!(await more.locator('[data-part="later"]').isVisible()) || laterHead !== 'Later in the book.') fail(`/challenge/zei ${tag}: "Later in the book." isn't shown in full (head "${laterHead}")`);
        {
          const lastInvent = ((await more.locator('[data-part="invent"] li').last().textContent()) ?? '').trim();
          const looksLines = ((await more.textContent()) ?? '').match(/every look on this site is this edition|The book doesn’t describe Zei’s looks/g) ?? [];
          if (!/^His looks: every look on this site is this edition's invention\.$/.test(lastInvent)) fail(`/challenge/zei ${tag}: "Room to invent." doesn't end with the looks line (it ends "${lastInvent}")`);
          if (looksLines.length !== 1 || (await more.locator('.chc-looks').count())) fail(`/challenge/zei ${tag}: "Learn more" says the look is this edition's ${looksLines.length} times, not once (${looksLines.join(' | ')})`);
        }
        // Citations (Nate, 2026-11-24): a book icon each, linking to its block, named and titled "In the book: chapter N",
        // the block in data-block; no block code shown as text anywhere in the panel; at least 24px to tap; not the ⓘ.
        const cite = more.locator('[data-part="start"] > a.book-cite').first();
        if ((await cite.getAttribute('href')) !== '/chapter/2#c2-b98' || (await cite.getAttribute('data-block')) !== 'c2-b98–b104') fail(`/challenge/zei ${tag}: a citation doesn't link to the reader's block (${await cite.getAttribute('href')}, ${await cite.getAttribute('data-block')})`);
        {
          const c = await more.locator('a.book-cite').evaluateAll((els) => els.map((e) => ({ block: e.getAttribute('data-block') ?? '', href: e.getAttribute('href') ?? '', label: e.getAttribute('aria-label') ?? '', title: e.getAttribute('title') ?? '', text: (e.textContent ?? '').trim(), svg: !!e.querySelector('svg'), w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, shown: e.getBoundingClientRect().width > 0 })));
          const bad = c.filter((x) => { const m = /^c(\d+)-b(\d+)/.exec(x.block); return !m || x.href !== `/chapter/${m[1]}#c${m[1]}-b${m[2]}` || x.label !== `In the book: chapter ${m[1]}` || x.title !== x.label || x.text !== '' || !x.svg || (x.shown && (x.w < 24 || x.h < 24)); });
          if (c.length < 5 || bad.length) fail(`/challenge/zei ${tag}: ${c.length} citation icons; not a 24px book icon linking to its block, named "In the book: chapter N": ${JSON.stringify(bad.slice(0, 3))}`);
          const shownText = (await more.textContent()) ?? '';
          const code = /c\d+-b\d+/.exec(shownText);
          if (code) fail(`/challenge/zei ${tag}: "Learn more" shows a block code as text (${code[0]})`);
        }
        if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/zei ${tag}: scrolls sideways with "Learn more" open`);
        await more.scrollIntoViewIfNeeded();
        await snap('character-learn-more');
        // The ⓘ of a glossary term opens its entry (a sentence from the book and the glossary page); every term has one.
        const i = more.locator('[data-part="who"] button.chc-term-i').first();
        await i.click();
        const note = more.locator('[data-part="who"] .chc-term-note').first();
        if (!(await note.isVisible()) || !(await note.locator('a[href^="/glossary/"]').count())) fail(`/challenge/zei ${tag}: the ⓘ doesn't open the glossary entry`);
        await page.keyboard.press('Escape');
        if (!(await more.locator('[data-part="start"] .chc-term').filter({ hasText: 'compute box' }).locator('a[href="/glossary/compute-box"]').count())) fail(`/challenge/zei ${tag}: "compute box" doesn't open its glossary entry`);
        await more.locator(':scope > summary').click();
      }
      // The order, top to bottom on a phone (name, line, button, "Make your own", the two choices); on a desktop the
      // first three in the sticky left column and "Make your own" beside it.
      {
        const order = await page.locator('.ch-character-page').evaluate((root) => {
          const at = (sel: string) => { const e = root.querySelector(sel); return e ? e.getBoundingClientRect() : null; };
          const r = { name: at('h1.chc-name'), line: at('.chc-line'), btn: at('.chc-learn-btn'), make: at('h2.chc-make-h2'), base: at('[data-choice="base"] h3'), remix: at('[data-choice="remix"] h3') };
          return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v && { x: v.left, y: v.top, b: v.bottom }]));
        });
        const o = order as Record<string, { x: number; y: number; b: number } | null>;
        const seq = ['name', 'line', 'btn', 'make', 'base', 'remix'];
        if (seq.some((k) => !o[k])) fail(`/challenge/zei ${tag}: a part is missing (${seq.filter((k) => !o[k]).join(', ')})`);
        else {
          const left = ['name', 'line', 'btn'];
          const right = ['make', 'base', 'remix'];
          const down = (ks: string[]) => ks.every((k, i) => i === 0 || o[k]!.y >= o[ks[i - 1]]!.b - 1);
          const ok = wide ? down(left) && down(right) && o.make!.x > o.btn!.x + 100 && (await page.locator('.chc-side').evaluate((e) => getComputedStyle(e).position)) === 'sticky' : down(seq);
          if (!ok) fail(`/challenge/zei ${tag}: the parts aren't in order (${JSON.stringify(o)})`);
        }
        const words = await page.locator('.chc-make').evaluate((e) => ({ h2: e.querySelector('h2')?.textContent?.trim(), line: e.querySelector('.chc-make-line')?.textContent?.trim(), h3: [...e.querySelectorAll('h3')].map((h) => h.textContent?.trim()).join('|'), lines: [...e.querySelectorAll('.chc-choice-line')].map((h) => h.textContent?.trim()).join('|') }));
        const want = { h2: 'Make your own Zei', line: 'Start from a picture, describe what to change, then publish and post it.', h3: 'Start from a base|Start from someone’s remix', lines: 'Zei’s starting looks.|Build on what others made. They’re credited.' };
        if (JSON.stringify(words) !== JSON.stringify(want)) fail(`/challenge/zei ${tag}: "Make your own" reads ${JSON.stringify(words)}`);
        if (await page.locator('a.chc-remix').count()) fail(`/challenge/zei ${tag}: the old "Remix Zei" button is still there`);
      }
      // The bases: every one of Zei's, each to its remix screen, with its visible "Remix this".
      await page.waitForSelector('.ch-char-bases a.chc-pic', { timeout: 10000 }).catch(() => null);
      const baseIds = await page.locator('.ch-char-bases a.chc-pic').evaluateAll((els) => els.map((e) => e.getAttribute('data-version') ?? ''));
      // As many as Zei's configured bases (R.baseCountOf), each one of Zei's sheets, none twice.
      if (!baseIds.length || new Set(baseIds).size !== baseIds.length || !baseIds.every((id) => FX.sheets.zei.includes(id))) fail(`/challenge/zei ${tag}: the starting pictures read ${baseIds.join()}, not Zei's bases (from ${FX.sheets.zei.join()})`);
      const baseThis = await page.locator('.ch-char-bases a[data-slot="remix-this"]').evaluateAll((els) => els.map((e) => `${e.getAttribute('href')}|${(e.textContent ?? '').trim()}`));
      if (baseThis.length !== baseIds.length || !baseThis.every((x) => FX.sheets.zei.some((id) => x === `/challenge/make?from=${id}|Remix this`))) fail(`/challenge/zei ${tag}: a base's "Remix this" doesn't open its remix screen (${baseThis.join()})`);
      if (await page.locator('.ch-char-bases .chc-meta').count()) fail(`/challenge/zei ${tag}: the bases still show a count`);
      if (!wide && (await page.locator('.chc-bases').evaluate((e) => getComputedStyle(e).scrollSnapType)) !== 'x mandatory') fail(`/challenge/zei ${tag}: the bases aren't a swipe row on a phone`);
      // Every tile, base or remix, shows its own "Remix this" (the first base on a phone; the rest are off to the side).
      {
        const tiles = await page.locator('.ch-char-remixes figure.chc-remix-card').evaluateAll((els) => els.map((f) => { const a = f.querySelector('a[data-slot="remix-this"]') as HTMLElement | null; const r = a?.getBoundingClientRect(); const s = a ? getComputedStyle(a) : null; return !!a && (a.textContent ?? '').trim() === 'Remix this' && !!r && r.width > 0 && r.height >= 24 && s!.visibility !== 'hidden' && s!.display !== 'none'; }));
        if (tiles.some((x) => !x)) fail(`/challenge/zei ${tag}: a remix tile has no visible "Remix this"`);
        if (!(await page.locator('.ch-char-bases a[data-slot="remix-this"]').first().isVisible())) fail(`/challenge/zei ${tag}: the first base's "Remix this" isn't visible`);
        // One button style for "Remix this" on bases and remix tiles (owner, 2026-11-16): outlined, the same look, ≥44px tall.
        const look = (sel: string) => page.locator(sel).first().evaluate((e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return { style: [s.borderTopWidth, s.borderTopStyle, s.borderTopColor, s.borderRadius, s.backgroundColor, s.color, s.fontSize, s.fontFamily, s.paddingLeft, s.textDecorationLine, s.position].join(' / '), h: r.height, outlined: parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none' }; }).catch(() => null);
        const baseBtn = await look('.ch-char-bases a[data-slot="remix-this"]');
        const tileBtn = await look('.ch-char-remixes > .chc-grid a[data-slot="remix-this"]');
        if (!baseBtn || !tileBtn || baseBtn.style !== tileBtn.style || !baseBtn.outlined || baseBtn.h < 44 || tileBtn.h < 44) fail(`/challenge/zei ${tag}: "Remix this" isn't the same outlined button (≥44px) on a base and a remix tile (${JSON.stringify({ baseBtn, tileBtn })})`);
      }
      // The pictures' size (picture-size, 2026-11-16: Garance saw them shrink to ~230px bases and four small remixes a
      // row). Desktop: "about 1280px usable at 1440" (the handoff), a 400px column, then the remixes three across (about
      // 264px) and the bases as many across as fit at 200px or more (owner, 2026-11-16: one floor, every base at least
      // 200px, at 1024 and 1440 with the side menu open and closed, checked in checkCharacterDesktop; it replaces #177's
      // 380px at 1440 and 240px at 1024, for two across). The remixes (owner's 18 Nov call): as many across as fit at
      // 240px, so 264px three across at 1440 and 261px two across at 1024 (they were 264 and 169 three across); floors
      // 260 and 255 (were 250 and 150). Phone: a 300px slide (80% at most); the remixes two across.
      {
        const widths = async (sel: string) => page.locator(sel).evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
        const B = '.ch-char-bases .chc-pic', R = '.ch-char-remixes .chc-pic';
        const bw = await widths(B), rw = await widths(R);
        if (!bw.length || bw.some((x) => x < (wide ? 200 : 270))) fail(`/challenge/zei ${tag}: the bases are ${bw.join(', ')}px wide, under ${wide ? 200 : 270}px`);
        if (!rw.length || rw.some((x) => x < (wide ? 260 : 150))) fail(`/challenge/zei ${tag}: the remixes are ${rw.join(', ')}px wide, under ${wide ? 260 : 150}px`);
        if (wide) {
          await page.setViewportSize({ width: 1024, height: 768 });
          const nb = await widths(B), nr = await widths(R);
          if (nb.some((x) => x < 200) || nr.some((x) => x < 255)) fail(`/challenge/zei @1024: the bases are ${nb.join(', ')}px and the remixes ${nr.join(', ')}px wide, under 200 and 255`);
          await page.setViewportSize({ width: w, height: h });
        }
      }
      // Every remix of Zei: newest first, whole at 16:9; the picture opens its page, "Remix this" its remix screen.
      const zeiRemixes = FX.remixes.filter((r) => r.character === 'zei').map((r) => r.versionId);
      const shown = await page.locator('.ch-char-remixes > .chc-grid a[data-slot="remix-page"]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-version')}|${e.getAttribute('href')}`));
      if (shown.join() !== zeiRemixes.map((id) => `${id}|/challenge/p/${id}`).join()) fail(`/challenge/zei ${tag}: the remixes read ${shown.join()}, not every one of Zei's, newest first, each to its page (${zeiRemixes.join()})`);
      const remixHrefs = await page.locator('.ch-char-remixes > .chc-grid a[data-slot="remix-this"]').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''));
      if (remixHrefs.join() !== zeiRemixes.map((id) => `/challenge/make?from=${id}`).join()) fail(`/challenge/zei ${tag}: a remix's "Remix this" doesn't open its remix screen (${remixHrefs.join()})`);
      const ratios = await page.locator('.ch-char-remixes > .chc-grid .chc-pic-wide').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return r.width / r.height; }));
      if (ratios.length !== zeiRemixes.length || ratios.some((r) => Math.abs(r - 16 / 9) > 0.05) || (await page.locator('.ch-char-remixes > .chc-grid img.chc-wide-img').count()) !== zeiRemixes.length) fail(`/challenge/zei ${tag}: the remixes aren't shown whole at 16:9 (${ratios.map((r) => r.toFixed(2)).join()})`);
      if (((await page.locator('.ch-char-remixes .chc-sub-head .chc-meta').textContent()) ?? '').trim() !== 'newest first') fail(`/challenge/zei ${tag}: no "newest first"`);
      if ((await page.locator('.ch-character-page .chc-ai .ai-tag').count()) !== baseIds.length + zeiRemixes.length + (await page.locator('.chc-picked .chc-remix-card').count())) fail(`/challenge/zei ${tag}: a picture has no AI label`);
      // Read with each element's text apart (a byline "#6852" next to "Remix this" isn't a count). "Read more"'s facts cite
      // their chapter ("Ch 4 · c4-b79"; owner, 2026-11-12: ADD), checked above; no moment chip or count anywhere else.
      const pageText = await page.locator('.ch-character-page').evaluate((root) => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const out: string[] = []; for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement?.closest('.chc-facts, .chc-learn')) out.push(n.textContent ?? ''); return out.join(' | '); });
      if (/\bCh \d+\b|\d+\s*(likes?|remix(es)?|forks?|built on)\b/i.test(pageText)) fail(`/challenge/zei ${tag}: shows a moment or a count (${/\bCh \d+\b|\d+\s*(likes?|remix(es)?|forks?|built on)\b/i.exec(pageText)?.[0]})`);
      await snap('character', true);
      if (wide) await checkCharacterDesktop();
      await at('/challenge/gladias', '.ch-character-page');
      // Waited for, not read at once (it failed three times on 11 Nov and passed on each re-run); a miss says what was there.
      const none = await page.waitForSelector('.ch-char-remixes .ch-feed-none', { timeout: 20000 }).then((e) => e.textContent(), () => null);
      if (!/No remixes of Gladias yet/.test(none ?? '')) fail(`/challenge/gladias ${tag}: no empty state (the remixes section reads "${((await page.locator('.ch-char-remixes').textContent().catch(() => '')) ?? '').trim().slice(0, 160)}"; the page: ${page.url()})`);
      const missing = await page.goto(`${LOCAL}/challenge/lektor`, { waitUntil: 'load' });
      if (missing?.status() !== 404) fail(`/challenge/lektor ${tag}: answers ${missing?.status()}, not 404`);

      // A picture's page: the redesign's screen 4 (owner-approved plan, 2026-11-11). The back link to its character, the
      // full AI line (the declaration and the model's name and terms), the credit chain (its base, then itself), "How it
      // was made" closed with the full recipe linked, two columns on a desktop, no sideways scroll.
      {
        const pic = FX.remixes.find((r) => r.character === 'zei')!;
        await at(`/challenge/p/${pic.versionId}`, 'h1.mk-title');
        if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/p ${tag}: scrolls sideways`);
        const back = page.locator('.chp-back');
        if ((await back.getAttribute('href')) !== '/challenge/zei' || !((await back.textContent()) ?? '').includes('Zei')) fail(`/challenge/p ${tag}: no back link to Zei's page`);
        const ai = ((await page.locator('[data-slot="ai-line"]').textContent()) ?? '').replace(/\s+/g, ' ').trim();
        // Owner, 2026-11-12: "AI-generated · {model}, a closed model by {maker}", with no "not by the author" in sight.
        if (!/^AI ?AI-generated · .+, (open weights|a closed model by )/.test(ai)) fail(`/challenge/p ${tag}: the AI line reads "${ai}", not "AI-generated" with the model and its terms`);
        if (/not by the author/i.test(await page.locator('[data-slot="ai-line"]').innerText())) fail(`/challenge/p ${tag}: the AI line still shows "not by the author"`);
        const steps = await page.locator('.chp-steps > li').evaluateAll((els) => els.map((e) => `${e.getAttribute('aria-current') ?? ''}|${(e.querySelector('.chp-step-by')?.textContent ?? '').trim()}`));
        if (steps.length !== 2 || !steps[0].startsWith('|Base · ') || steps[1] !== 'page|This one') fail(`/challenge/p ${tag}: the credit chain reads ${steps.join(', ')}, not its base then "This one"`);
        const made = page.locator('details.chp-made');
        if ((await made.count()) !== 1 || (await made.evaluate((d) => (d as HTMLDetailsElement).open)) || ((await made.locator('summary').textContent()) ?? '').trim() !== 'How it was made' || (await made.locator(`a[href="/image/${pic.versionId}"]`).count()) !== 1) fail(`/challenge/p ${tag}: no closed "How it was made" with the full recipe linked`);
        if (w >= 1024) {
          const [f, sd] = await Promise.all([page.locator('.chp-figure').boundingBox(), page.locator('.chp-side').boundingBox()]);
          if (!f || !sd || sd.x < f.x + f.width || Math.abs(sd.width - 440) > 2) fail(`/challenge/p ${tag}: not two columns (the picture, then a 440px column)`);
          const over = await page.locator('.chp-side').evaluate((side) => { const r = side.getBoundingClientRect().right; return [...side.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > r + 1).map((e) => e.className || e.tagName).slice(0, 3); });
          if (over.length) fail(`/challenge/p ${tag}: the column's contents run past its edge (${over.join(', ')})`);
          // The picture at the column's full width (picture-size, 2026-11-16): at 1440 about 1272 - 48 - 440 = 784px.
          const pw = await page.locator('.chp-img').evaluate((e) => Math.round(e.getBoundingClientRect().width));
          if (w >= 1440 && pw < 760) fail(`/challenge/p ${tag}: the picture is ${pw}px wide, under 760px`);
          await page.setViewportSize({ width: 1024, height: 768 });
          const pn = await page.locator('.chp-img').evaluate((e) => Math.round(e.getBoundingClientRect().width));
          const over1024 = await page.locator('.chp-side').evaluate((side) => { const r = side.getBoundingClientRect().right; return [...side.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > r + 1).map((e) => e.className || e.tagName).slice(0, 3); });
          if (pn < 480) fail(`/challenge/p @1024: the picture is ${pn}px wide, under 480px`);
          if (over1024.length) fail(`/challenge/p @1024: the column's contents run past its edge (${over1024.join(', ')})`);
          await page.setViewportSize({ width: w, height: h });
        }
        // On a phone the picture runs full-bleed (the handoff), the screen's whole width.
        if (w < 1024) {
          const pw = await page.locator('.chp-img').evaluate((e) => Math.round(e.getBoundingClientRect().width));
          if (Math.abs(pw - w) > 1) fail(`/challenge/p ${tag}: the picture is ${pw}px wide, not the screen's ${w}px`);
        }
        await snap('picture', true);
        if (w >= 1024) await checkPictureDesktop(`/challenge/p/${pic.versionId}`);
      }

      // After the close (CHALLENGE.dates), the remix screen is "not found"; its checks below run only while it is open.
      if (!makingOpenNow()) await checkMakeClosed(page, LOCAL, FX.sheets.zei[0], tag);
      else {
      // The remix screen (owner, 2026-11-08): the picture small, one box, the Style row (the published styles, Random,
      // Write your own; Zei's base starts on its own style), the Model row (one chip, the model and its maker), Make it;
      // no moments.
      await at(`/challenge/make?from=${FX.sheets.zei[0]}`, '.mk-styles');
      await checkFloors(page, `/challenge/make ${tag}`, scheme);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/make ${tag}: scrolls sideways`);
      if (((await page.locator('label[for="mk-words"]').textContent()) ?? '').trim() !== 'Change Zei: clothes, colours, age, pose…') fail(`/challenge/make ${tag}: the box's label isn't "Change Zei: clothes, colours, age, pose…"`);
      const styleChips = (await page.locator('.mk-styles .cc-chip').allTextContents()).map((t) => t.replace('⟳', '').trim());
      // "Same as this picture" first and chosen (owner, 2026-11-09), then the published styles, Random, Write your own.
      // Only the offered styles (CHALLENGE.offeredStyles, "Animated series"; owner, 2026-11-09); Random only with one to draw.
      // Each by its display label (STYLE_LABELS: the fixture's "Mood" reads "Moody graphic novel"; owner, 2026-11-12).
      const { styleLabel } = await import('../src/lib/challenge/make-wording');
      const offeredFx = CHALLENGE.offeredStyles.filter((n) => FX.styles.some((x) => x.name === n)).map(styleLabel);
      const wantChips = ['Same as this picture', ...offeredFx, ...(offeredFx.length ? ['Random'] : []), 'Write your own'];
      if (!offeredFx.includes('Moody graphic novel') || styleChips.includes('Mood')) fail(`/challenge/make ${tag}: the fixture's "Mood" isn't shown as "Moody graphic novel" (${styleChips.join(', ')})`);
      if (styleChips.join('|') !== wantChips.join('|')) fail(`/challenge/make ${tag}: the Style row reads ${styleChips.join(', ')}, not ${wantChips.join(', ')}`);
      if ((await page.locator('.mk-styles .cc-chip[aria-pressed="true"]').getAttribute('data-style')) !== 'same') fail(`/challenge/make ${tag}: the Style row doesn't start on "Same as this picture"`);
      const models = (await page.locator('.mk-model .cc-chip').allTextContents()).map((t) => t.trim());
      // Branch challenge-models: a local server has no country header, so the open model only (the
      // closed ones, offered by country, are proven by test:model-choice C2–C4 and the screenshots).
      if (models.join('|') !== 'FLUX.2 [klein] 4B · Black Forest Labs · open') fail(`/challenge/make ${tag}: the Model row reads ${models.join(', ')}`);
      if (await page.locator('.mk-moments, .mk-strip, .mk-surprise, .mk-quotes').count()) fail(`/challenge/make ${tag}: shows the moments while they are off`);
      await snap('make', true);
      // "See examples" under the Style row (owner, 2026-11-12): a dialog with each offered published style (its label,
      // words and up to three samples, each with the AI label), none of the three special chips; tapping a style picks
      // it in the row and closes the panel. Under 768px a full-screen sheet pinned to the top (owner, 2026-11-17: the
      // bottom sheet sat below the screen on iPhone; it was checked as "at the bottom, full width"), a side panel wider.
      {
        const link = page.locator('.mk-styles .se-link');
        if ((await link.count()) !== 1 || ((await link.textContent()) ?? '').trim() !== 'See examples') fail(`/challenge/make ${tag}: no "See examples" link under the Style row`);
        else {
          await link.click();
          const dlg = page.getByRole('dialog', { name: 'Styles' });
          await dlg.waitFor({ timeout: 5000 }).catch(() => fail(`/challenge/make ${tag}: "See examples" doesn't open a dialog named "Styles"`));
          if ((await dlg.getAttribute('aria-modal')) !== 'true') fail(`/challenge/make ${tag}: the examples panel isn't aria-modal`);
          const names = (await dlg.locator('.se-name').allTextContents()).map((t) => t.trim());
          if (names.join('|') !== offeredFx.join('|')) fail(`/challenge/make ${tag}: the examples panel lists ${names.join(', ')}, not ${offeredFx.join(', ')}`);
          if (names.some((n) => ['Same as this picture', 'Random', 'Write your own'].includes(n)) || (await dlg.locator('[data-style="same"], [data-style="random"], [data-style="own"]').count())) fail(`/challenge/make ${tag}: the examples panel shows a special chip`);
          const moodRow = dlg.locator('.se-style').filter({ has: page.locator('.se-name', { hasText: 'Moody graphic novel' }) });
          const samples = moodRow.locator('.se-sample');
          if ((await samples.count()) !== 3) fail(`/challenge/make ${tag}: "Moody graphic novel" shows ${await samples.count()} samples, not three (its newest version has four)`);
          if (((await moodRow.locator('.se-words').textContent()) ?? '').trim() !== FX.styles.find((x) => x.name === 'Mood')?.text) fail(`/challenge/make ${tag}: "Moody graphic novel" doesn't show its words`);
          for (const sm of await samples.all()) {
            if ((await sm.locator('img').getAttribute('alt')) !== 'AI-generated sample of the Moody graphic novel style') fail(`/challenge/make ${tag}: a sample's alt is ${await sm.locator('img').getAttribute('alt')}`);
            if ((await sm.locator('img').getAttribute('loading')) !== 'lazy') fail(`/challenge/make ${tag}: a sample doesn't load lazily`);
            if ((await sm.locator('[data-ai="tag"]').count()) !== 1) fail(`/challenge/make ${tag}: a sample has no AI label`);
          }
          // Its visible words only: each sample's AiTag keeps the hidden declaration (screen readers, and the tip on hover or
          // focus), as the /challenge tiles do (kept on purpose, owner 2026-11-12).
          if (/not by the author/i.test((await dlg.evaluate((d) => { const c = d.cloneNode(true) as HTMLElement; c.querySelectorAll('.sr-only, .ai-tag-tip').forEach((n) => n.remove()); return c.textContent ?? ''; })) ?? '')) fail(`/challenge/make ${tag}: the examples panel shows "not by the author" (owner, 2026-11-12: only beside the book's text)`);
          for (const b of await dlg.locator('.se-close, .se-pick, .se-sample-pick').all()) {
            const bb = await b.boundingBox();
            if (bb && bb.height < 44) fail(`/challenge/make ${tag}: a tap target in the examples panel is ${Math.round(bb.height)}px tall`);
          }
          const box = await dlg.boundingBox();
          const vp = page.viewportSize()!;
          const sheet = Boolean(box && Math.abs(box.y) <= 1 && Math.abs(box.height - vp.height) <= 1 && box.x <= 1 && Math.abs(box.width - vp.width) <= 1);
          if (w < 768 && !sheet) fail(`/challenge/make ${tag}: the examples panel isn't a full-screen sheet (${JSON.stringify(box)})`);
          if (w >= 768 && (!box || box.width >= vp.width - 1)) fail(`/challenge/make ${tag}: the examples panel fills the width on a wide screen (${JSON.stringify(box)})`);
          if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/make ${tag} (See examples): scrolls sideways`);
          await checkFloors(page, `/challenge/make ${tag} (See examples)`, scheme);
          await snap('style-examples');
          // Escape closes it, and focus goes back to the link.
          await page.keyboard.press('Escape');
          if (await dlg.isVisible()) fail(`/challenge/make ${tag}: Escape doesn't close the examples panel`);
          else if (!(await link.evaluate((e) => e === document.activeElement))) fail(`/challenge/make ${tag}: focus doesn't go back to "See examples"`);
          // Tapping a style's sample picks it in the row and closes the panel.
          await link.click();
          await dlg.waitFor({ timeout: 5000 }).catch(() => {});
          const moodId = await moodRow.getAttribute('data-style');
          await moodRow.locator('.se-sample-pick').first().click();
          if (await dlg.isVisible()) fail(`/challenge/make ${tag}: tapping a sample doesn't close the examples panel`);
          if ((await page.locator('.mk-styles .cc-chip[aria-pressed="true"]').getAttribute('data-style')) !== moodId) fail(`/challenge/make ${tag}: tapping a sample doesn't pick "Moody graphic novel" in the Style row`);
          await snap('style-examples-picked');
          await page.locator('.mk-styles .cc-chip[data-style="same"]').click();
        }
      }
      // On a phone (owner, 2026-11-17), opened after scrolling down to the Style row: the panel inside the screen, Close
      // visible and tappable, the list scrolling to its last style, and picking it closes the panel and selects its chip.
      // In Chromium here; in WebKit with an iPhone profile too, once, when WebKit is installed.
      if (w < 768) {
        const p2 = await newPage({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: touch, isMobile: true });
        await checkSeeExamplesPhone(p2, `${LOCAL}/challenge/make?from=${FX.sheets.zei[0]}`, `${tag} (Chromium)`, SHOTS ? path.join(SHOTS, `challenge-style-examples-phone-${w}x${h}-${scheme}`) : null);
        await p2.context().close();
        if (w === 390 && scheme === 'light') {
          const wk = await webkit.launch(process.env.CHECK_UI_WEBKIT ? { executablePath: process.env.CHECK_UI_WEBKIT } : {}).catch((e: unknown) => {
            console.log(`check:ui: "See examples" in WebKit (iPhone profile): NOT RUN, WebKit isn't installed (${String(e).split('\n')[0].slice(0, 160)})`);
            return null;
          });
          if (wk) {
            const ctx = await wk.newContext({ ...devices['iPhone 13'], colorScheme: 'light' });
            // Nothing leaves the machine: only the local server answers.
            await ctx.route((u) => !/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(u.href) && !u.href.startsWith('data:') && !u.href.startsWith('blob:'), (r) => r.abort());
            await checkSeeExamplesPhone(await ctx.newPage(), `${LOCAL}/challenge/make?from=${FX.sheets.zei[0]}`, '@iPhone 13 (WebKit)', SHOTS ? path.join(SHOTS, 'challenge-style-examples-phone-webkit-iphone13') : null);
            console.log(`check:ui: "See examples" in WebKit ${wk.version()} (iPhone 13 profile): run`);
            await wk.close();
          }
        }
      }
      await page.locator('.mk-styles .cc-chip[data-style="own"]').click();
      if (!(await page.locator('#mk-own-style').count()) || (await page.locator('#mk-own-style').getAttribute('maxlength')) !== '120') fail(`/challenge/make ${tag}: "Write your own" doesn't open a box of at most 120 characters`);
      if (!(await page.locator('#mk-own-style-line').count())) fail(`/challenge/make ${tag}: "Write your own" has no publication line (P1f)`);
      await checkFloors(page, `/challenge/make ${tag} (Write your own)`, scheme);
      await snap('make-own', true);
      // After Make it, before it's published (owner, 2026-11-16): under the new picture, "To remix your remix, publish it
      // first.", visible; the new picture large and the start picture as the small "Started from" thumbnail, at every width;
      // each frame the picture's own shape (no bands), for a landscape and a portrait picture. Then, with none of today's
      // pictures left, the remix screen says so and offers no Make it. Signed in in this browser only (a stand-in session);
      // Make it is answered here, so no model is called and nothing is spent.
      {
        const { MAKE_WORDING: MKW } = await import('../src/lib/challenge/make-wording');
        const { REFUSAL_WORDING: RW } = await import('../src/lib/images/refusal-wording');
        // A refusal the stand-in answers for Make it (branch refusal-reasons), as the route answers a prompt check's.
        let refusal: { error: string; category: string } | null = null;
        const sharp = (await import('sharp')).default;
        const madeUrl = 'https://media.snowmoon.party/fixture/check-ui-made.jpg';
        let left = 3;
        let notFree: string | null = null;
        let shape: [number, number] = [1200, 800];
        await page.evaluate(() => localStorage.setItem('snowmoon.signin', JSON.stringify({ token: 'stand-in', fid: 4242, username: 'fixture4242', nameProof: null, exp: Math.floor(Date.now() / 1000) + 3600 })));
        await page.route(madeUrl, async (r) => r.fulfill({ contentType: 'image/jpeg', body: await sharp({ create: { width: shape[0], height: shape[1], channels: 3, background: { r: 120, g: 90, b: 160 } } }).jpeg().toBuffer() }));
        await page.route('**/api/**', async (r) => {
          const req = r.request();
          const u = new URL(req.url());
          if (u.pathname === '/api/you') return r.fulfill({ json: { work: { images: [], scenes: [], designs: [] }, maintainer: false, prices: null, wallet: null, link: null, linkedWallets: [], who: { kind: 'farcaster', name: '@fixture4242', handle: 'fixture4242', fid: 4242, username: 'fixture4242' } } });
          if (u.pathname === '/api/consent') return r.fulfill({ json: { wording: { sha256: 'x', title: 'x', text: ['x'] }, signedIn: true, agreed: true } });
          if (u.pathname === '/api/challenge/make' && req.method() === 'POST' && refusal) return r.fulfill({ status: 422, json: { error: refusal.error, reason: 'blocked', category: refusal.category, left } });
          if (u.pathname === '/api/challenge/make' && req.method() === 'POST') return r.fulfill({ json: { ticket: 'stand-in-ticket', image: madeUrl, prompt: '(stand-in: no model was called)', style: null, setting: null } });
          if (u.pathname === '/api/challenge/make') {
            const res = await r.fetch({ headers: { ...req.headers(), authorization: '' } });
            return r.fulfill({ json: { ...(await res.json()), picturesLeft: left, modelsNote: null, notFree } });
          }
          return r.fallback();
        });
        // A frame and its picture: the same box (±2px), so no bands; the picture loaded.
        const fits = async (frame: string) => {
          const img = page.locator(`${frame} .mk-picture`).first();
          await img.evaluate((e) => (e as HTMLImageElement).decode().catch(() => {}));
          const [f, i] = await Promise.all([page.locator(frame).first().boundingBox(), img.boundingBox()]);
          return !!f && !!i && i.width > 40 && Math.abs(f.width - i.width) <= 2 && Math.abs(f.height - i.height) <= 2;
        };
        for (const [kind, size] of [['landscape', [1200, 800]], ['portrait', [800, 1200]]] as const) {
          shape = [size[0], size[1]];
          await at(`/challenge/make?from=${FX.sheets.zei[0]}`, '.mk-styles');
          if (kind === 'landscape' && !(await fits('.mk-page[data-step="remix"] figure.mk-figure .mk-frame'))) fail(`/challenge/make ${tag}: the start picture's frame isn't the picture's own shape (bands)`);
          await page.locator('.mk-page textarea').first().fill('Zei in a winter coat');
          await page.locator('.mk-make').first().click();
          const ok = await page.waitForURL(/\/challenge\/make\/[0-9a-f-]{36}/, { timeout: 20000 }).then(() => true, () => false);
          const line = page.locator('figure.mk-new [data-slot="publish-first"]');
          if (!ok) { fail(`/challenge/make ${tag}: Make it (answered here) didn't open the preview`); break; }
          if (!(await line.waitFor({ timeout: 10000 }).then(() => true, () => false)) || !(await line.isVisible())) fail(`/challenge/make ${tag}: the preview doesn't show "${MKW.publishFirst}" under the new picture`);
          else {
            const [pic, b] = await Promise.all([page.locator('figure.mk-new .mk-picture').boundingBox(), line.boundingBox()]);
            if (((await line.textContent()) ?? '').trim() !== MKW.publishFirst) fail(`/challenge/make ${tag}: the preview's line isn't exactly "${MKW.publishFirst}"`);
            if (!pic || !b || b.y < pic.y + pic.height - 1) fail(`/challenge/make ${tag}: "${MKW.publishFirst}" isn't under the new picture`);
          }
          if (await page.locator('figure.mk-orig').isVisible()) fail(`/challenge/make ${tag} (${kind}): after Make it the start picture is still shown large beside the new one`);
          if (!(await page.locator('figure.mk-new .mk-from .mk-thumb').isVisible())) fail(`/challenge/make ${tag} (${kind}): no "Started from" thumbnail under the new picture`);
          if (!(await fits('figure.mk-new .mk-frame'))) fail(`/challenge/make ${tag} (${kind}): the new picture's frame isn't the picture's own shape (bands)`);
          if (w >= 1024) {
            const [pic, panel] = await Promise.all([page.locator('figure.mk-new .mk-picture').boundingBox(), page.locator('.mk-panel').boundingBox()]);
            if (!pic || !panel || pic.x + pic.width > panel.x || pic.height < h * 0.5) fail(`/challenge/make ${tag} (${kind}): the new picture isn't large in the left column (${JSON.stringify(pic)})`);
          }
          if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/make ${tag} (${kind}): the preview scrolls sideways`);
          if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-preview-${kind}-${w}x${h}-${scheme}.png`) });
        }
        // A prompt the check refused for "words" (owner, 2026-11-18): the screen shows the words line, exactly, as an alert,
        // stays on the remix screen, and doesn't scroll sideways. The route's answer is the stand-in's (no model is called).
        refusal = { error: RW.words, category: 'words' };
        await at(`/challenge/make?from=${FX.sheets.zei[0]}`, '.mk-styles');
        await page.locator('.mk-page textarea').first().fill('Zei holding a sign that says hello');
        await page.locator('.mk-make').first().click();
        const refusedLine = page.locator('.mk-page[data-step="remix"] .mk-error[role="alert"]');
        await refusedLine.waitFor({ timeout: 10000 }).catch(() => {});
        const refusedText = ((await refusedLine.textContent().catch(() => '')) ?? '').trim();
        if (refusedText !== RW.words) fail(`/challenge/make ${tag}: a "words" refusal shows "${refusedText}", not "${RW.words}"`);
        else if (!(await refusedLine.isVisible())) fail(`/challenge/make ${tag}: the "words" refusal isn't visible`);
        if (/\/challenge\/make\/[0-9a-f-]{36}/.test(page.url())) fail(`/challenge/make ${tag}: a refused prompt opened the preview`);
        if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/make ${tag}: the "words" refusal scrolls sideways`);
        if (SHOTS) {
          await refusedLine.scrollIntoViewIfNeeded().catch(() => {});
          await page.screenshot({ path: path.join(SHOTS, `challenge-make-refused-words-${w}x${h}-${scheme}.png`) });
        }
        refusal = null;
        // None of today's pictures left: said plainly, and no Make it.
        left = 0;
        await at(`/challenge/make?from=${FX.sheets.zei[0]}`, '.mk-styles');
        const none = page.locator('.mk-makebar [data-slot="none-left"]');
        await none.waitFor({ timeout: 10000 }).catch(() => {});
        const noneText = ((await none.textContent().catch(() => '')) ?? '').trim();
        if (!(await none.isVisible().catch(() => false)) || !noneText.startsWith(MKW.noneLeft.split('{reset}')[0]) || noneText.includes('{reset}')) fail(`/challenge/make ${tag}: with no pictures left it doesn't say so ("${noneText}")`);
        if (await page.locator('.mk-makebar .mk-make').count()) fail(`/challenge/make ${tag}: with no pictures left it still offers Make it`);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-make-none-left-${w}x${h}-${scheme}.png`) });
        // A 0 that comes from freeFor (owner, 2026-11-16): a Bluesky account with no Farcaster or Lens linked, a Lens account
        // while Lens isn't open. Its own FREE_WORDING line, not "More pictures at …" (waiting won't help); no Make it. The
        // lines are read from src/lib/social/free.ts (server-only, so not imported here).
        const freeSrc = readFileSync('src/lib/social/free.ts', 'utf8');
        for (const key of ['linkNeeded', 'lensNotOpen'] as const) {
          const want = new RegExp(`${key}:\\s*'([^']+)'`).exec(freeSrc)?.[1] ?? '';
          notFree = want;
          await at(`/challenge/make?from=${FX.sheets.zei[0]}`, '.mk-styles');
          const nf = page.locator('.mk-makebar [data-slot="not-free"]');
          await nf.waitFor({ timeout: 10000 }).catch(() => {});
          const got = ((await nf.textContent().catch(() => '')) ?? '').trim();
          if (!want || got !== want) fail(`/challenge/make ${tag}: an account without the free count (${key}) doesn't get its own line ("${got}")`);
          if (await page.locator('.mk-makebar [data-slot="none-left"], .mk-makebar .mk-make, [data-slot="model-too-few"]').count()) fail(`/challenge/make ${tag}: an account without the free count (${key}) is told to wait, or offered Make it`);
          if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-make-not-free-${key}-${w}x${h}-${scheme}.png`) });
        }
        notFree = null;
        await page.unroute(madeUrl);
        await page.unroute('**/api/**');
        await page.evaluate(() => localStorage.removeItem('snowmoon.signin'));
      }
      } // the remix screen, while it is open
      await at('/challenge/remixes');
      // The feed: newest first; the filter shows one character's remixes only.
      await checkFloors(page, `/challenge/remixes ${tag}`, scheme);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/remixes ${tag}: scrolls sideways`);
      const newest = FX.remixes.map((r) => r.versionId);
      const feed = await page.locator('.ch-feed .ch-card, .ch-entries-list .ch-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-version')));
      if (feed.join() !== newest.join()) fail(`/challenge/remixes ${tag}: not every remix newest first (${feed.join()})`);
      if ((await page.locator('.ch-chip[aria-current="page"]').textContent())?.trim() !== 'All') fail(`/challenge/remixes ${tag}: "All" isn't the current filter`);
      const chips = await page.locator('.ch-chip[data-character]').evaluateAll((els) => els.map((e) => e.getAttribute('data-character')));
      if (chips.join() !== CHALLENGE.characters.join()) fail(`/challenge/remixes ${tag}: the filter's characters read ${chips.join()}`);
      if (/most remixed|most liked/i.test((await page.locator('.ch-feed-page').textContent()) ?? '')) fail(`/challenge/remixes ${tag}: offers a "most" sort`);
      await snap('feed');
      await page.locator('.ch-chip[data-character="bai"]').click();
      await page.waitForURL('**/challenge/remixes?character=bai');
      await page.waitForLoadState('load');
      await page.waitForSelector('.ch-chip[aria-current="page"][data-character="bai"]', { timeout: 30000 });
      const bai = await page.locator('.ch-feed .ch-card, .ch-entries-list .ch-card').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-character')}:${e.getAttribute('data-version')}`));
      const want = FX.remixes.filter((r) => r.character === 'bai').map((r) => `bai:${r.versionId}`);
      if (bai.join() !== want.join()) fail(`/challenge/remixes?character=bai ${tag}: shows ${bai.join()}`);
      if ((await page.locator('.ch-chip[aria-current="page"]').getAttribute('data-character')) !== 'bai') fail(`/challenge/remixes ${tag}: Bai isn't marked as the current filter`);
      await checkFloors(page, `/challenge/remixes?character=bai ${tag}`, scheme);
      await snap('feed-bai');
      await at('/challenge/remixes?character=gladias');
      if (!/No remixes of Gladias yet/.test((await page.locator('.ch-feed-none').textContent().catch(() => '')) ?? '')) fail(`/challenge/remixes?character=gladias ${tag}: no empty state`);

      // Home (owner, 2026-11-12): while entries are open, the poster heads the "Just made" card, which sits second (the
      // right-hand column on a wide screen): "Remix challenge", the 1200×800 linking to /challenge with its AI label and
      // recipe, then "Just made" as a subheading. Challenge pictures in the feed read "Zei · by @name" and link to their page.
      {
        const { phase } = await import('../src/lib/challenge/rules');
        const { POSTER } = await import('../src/lib/challenge/poster');
        await page.evaluate((v) => localStorage.setItem('snowmoon.intro-seen', v), JSON.parse(readFileSync('config/intro.json', 'utf8')).version as string);
        await at('/', '.home-feed');
        const open = CHALLENGE.public && phase() === 'open';
        const card = page.locator('.home-feed');
        const poster = card.locator('.home-poster');
        if (open) {
          if ((await card.locator('#home-challenge-head').textContent())?.trim() !== 'Remix challenge') fail(`/ ${tag}: the "Just made" card isn't headed "Remix challenge" while entries are open`);
          if (!(await poster.locator('a[href="/challenge"] img').getAttribute('src').catch(() => ''))?.endsWith(POSTER.embed)) fail(`/ ${tag}: no poster (${POSTER.embed}) linking to /challenge`);
          if ((await poster.locator('img').getAttribute('alt')) !== POSTER.alt) fail(`/ ${tag}: the poster's alt isn't the poster's`);
          if (!(await poster.locator('button.ai-label[aria-haspopup="dialog"]').count())) fail(`/ ${tag}: the poster has no AI label`);
          if ((await card.locator('#home-feed-head').evaluate((e) => e.tagName)) !== 'H3' || !/Just made/.test((await card.locator('#home-feed-head').textContent()) ?? '')) fail(`/ ${tag}: "Just made" isn't a subheading under the poster`);
          if ((await page.locator('.home-cards > *').nth(1).getAttribute('class'))?.includes('home-feed') !== true) fail(`/ ${tag}: the "Just made" card isn't second`);
          if (w >= 1024) {
            const [a, b] = await Promise.all([page.locator('.home-cards > *').first().boundingBox(), card.boundingBox()]);
            if (!a || !b || b.x <= a.x || Math.abs(b.y - a.y) > 2) fail(`/ ${tag}: the poster card isn't in the right-hand column beside the first card`);
          }
          // The recipe behind the ⓘ: the sheet opens with the model and its maker.
          await poster.locator('button.ai-label').click();
          const sheet = page.locator('[role="dialog"]');
          await sheet.waitFor({ timeout: 5000 }).catch(() => {});
          if (!/GPT Image 2\.5 \(OpenAI, a closed model\)/.test((await sheet.textContent().catch(() => '')) ?? '')) fail(`/ ${tag}: the poster's recipe sheet doesn't name the model and its maker`);
          await page.keyboard.press('Escape');
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        } else if (await poster.count()) fail(`/ ${tag}: the poster shows outside the entry window`);
        const rows = await card.locator('.home-feed-list li').evaluateAll((els) => els.map((li) => ({ href: li.querySelector('a')?.getAttribute('href') ?? '', what: li.querySelector('.home-feed-what')?.textContent?.trim() ?? '' })));
        const ch = rows.filter((r) => r.href.startsWith('/challenge/p/'));
        if (!ch.length) fail(`/ ${tag}: no challenge picture in "Just made" links to its own page (${rows.map((r) => r.href).join(', ')})`);
        for (const r of ch) if (!/^(Zei|Bai) · by \S/.test(r.what)) fail(`/ ${tag}: a challenge picture reads "${r.what}", not "{name} · by @name"`);
        if (rows.some((r) => r.what === 'Remix challenge')) fail(`/ ${tag}: a feed item still reads "Remix challenge"`);
        await checkFloors(page, `/ ${tag} (home)`, scheme);
        if (SHOTS) {
          await card.scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(SHOTS, `${name('home')}.png`), fullPage: false });
          await page.locator('.home-cards').screenshot({ path: path.join(SHOTS, `${name('home-cards')}.png`) });
        }
      }
      await page.close();
    }
    // The entries page and admin examples (owner, 2026-11-12), after the feed's checks: two entries of Zei and, made
    // between them, an admin's picture submitted with its post (FX.entries). /challenge/entries lists all three newest
    // first, only the admin's marked "Admin example" with its ⓘ; on a desktop a grid of tiles (four across), on a phone
    // the list as before (two across). A picture's page lists its posts under "Posts"; the example's is marked too.
    if (CHALLENGE.pictureEntries) {
      await data.addEntries();
      const { CHALLENGE_WORDING: CWX } = await import('../src/lib/challenge/wording');
      const exampleFx = FX.entries.find((x) => x.example)!;
      // The entries list only: "Published, not entered yet" (2026-11-27) is a second list with the same card classes.
      const ENTRIES = '.ch-entries-list:not(.ch-not-entered-list)';
      const { entriesOpen } = await import('../src/lib/challenge/rules');
      for (const [w, h, touch, scheme, cols] of [
        [390, 844, true, 'light', 2],
        [1440, 900, false, 'dark', 4],
      ] as const) {
        const tag = `@${w}×${h} (${scheme})`;
        const page = await newPage({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: touch });
        try {
          await page.goto(`${LOCAL}/challenge/entries`, { waitUntil: 'load' });
          await page.waitForSelector(`${ENTRIES} .ch-card`, { timeout: 30000 });
          await checkFloors(page, `/challenge/entries ${tag}`, scheme);
          if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/entries ${tag}: scrolls sideways`);
          // Both lists render while entries are open: the entries, and under them "Published, not entered yet" with the
          // fixtures' published pictures that aren't entries; no picture on both. Closed, the second list isn't shown.
          const lists = await page.evaluate((sel) => {
            const ids = (root: Element | null) => (root ? Array.from(root.querySelectorAll('.ch-card')).map((e) => e.getAttribute('data-version')) : []);
            const entries = document.querySelectorAll(sel);
            const later = document.querySelectorAll('section.ch-not-entered[data-slot="not-entered"] ul.ch-not-entered-list');
            const after = entries.length === 1 && later.length === 1 ? !!(entries[0].compareDocumentPosition(later[0]) & Node.DOCUMENT_POSITION_FOLLOWING) : false;
            return { entries: entries.length, later: later.length, entryIds: ids(entries[0] ?? null), laterIds: ids(later[0] ?? null), after };
          }, ENTRIES);
          if (lists.entries !== 1 || !lists.entryIds.length) fail(`/challenge/entries ${tag}: the entries list doesn't render (${lists.entries} lists, ${lists.entryIds.length} cards)`);
          if (entriesOpen()) {
            if (lists.later !== 1 || !lists.laterIds.length) fail(`/challenge/entries ${tag}: "Published, not entered yet" doesn't render with the published pictures that aren't entries (${lists.later} lists, ${lists.laterIds.length} cards)`);
            else if (!lists.after) fail(`/challenge/entries ${tag}: "Published, not entered yet" isn't under the entries list`);
            const both = lists.laterIds.filter((id) => lists.entryIds.includes(id));
            if (both.length) fail(`/challenge/entries ${tag}: a picture is on both lists (${both.join()})`);
          } else if (lists.later) fail(`/challenge/entries ${tag}: "Published, not entered yet" shows while entries are closed`);
          const cards = await page.locator(`${ENTRIES} .ch-card`).evaluateAll((els) => els.map((e) => `${e.getAttribute('data-version')}:${e.getAttribute('data-example') ?? ''}`));
          const want = FX.entries.map((x) => `${x.versionId}:${x.example ? 'admin' : ''}`);
          if (cards.join() !== want.join()) fail(`/challenge/entries ${tag}: the entries and the admin example aren't listed newest first, the example marked (${cards.join()})`);
          const ex = page.locator(`.ch-card[data-version="${exampleFx.versionId}"] .ch-example`);
          const exName = ((await ex.locator('button.info-label[data-label="admin-example"]').textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ');
          if (((await ex.locator('.ch-badge').textContent().catch(() => '')) ?? '').trim() !== CWX.exampleLabel || !exName.includes(CWX.exampleLabel) || !exName.includes(CWX.exampleInfo)) fail(`/challenge/entries ${tag}: the admin example isn't labelled "${CWX.exampleLabel}" with its ⓘ ("${CWX.exampleInfo}")`);
          if ((await page.locator(`${ENTRIES} .ch-example`).count()) !== 1) fail(`/challenge/entries ${tag}: an entry is marked as an admin example`);
          const shown = await page.locator(ENTRIES).evaluate((l) => getComputedStyle(l).gridTemplateColumns.split(' ').filter(Boolean).length);
          if (shown !== cols) fail(`/challenge/entries ${tag}: ${shown} across, not ${cols}${w >= 1024 ? ' (the desktop grid)' : ' (the phone layout, unchanged)'}`);
          if (w >= 1024) {
            const tops = await page.locator(`${ENTRIES} .ch-card`).evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
            if (new Set(tops).size !== 1) fail(`/challenge/entries ${tag}: the three tiles aren't side by side in one row (tops ${tops.join()})`);
          }
          if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-entries-${w}x${h}-${scheme}.png`), fullPage: true });
          for (const x of [exampleFx, FX.entries.find((y) => !y.example)!]) {
            await page.goto(`${LOCAL}/challenge/p/${x.versionId}`, { waitUntil: 'load' });
            await page.waitForSelector('h1.mk-title', { timeout: 30000 });
            const posted = page.locator('.ch-posted');
            const head = ((await posted.locator('.dz-label').textContent().catch(() => '')) ?? '').trim();
            const row = ((await posted.locator('.ch-posted-list li').first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ');
            if (head !== 'Posts' || !row.includes(`@${x.post.handle}`) || (await posted.locator(`a[href="${x.post.url}"]`).count()) !== 1) fail(`/challenge/p ${tag}: the picture's post isn't listed under "Posts" (network, @handle, date, link): "${head}" / "${row}"`);
            const marked = await page.locator('.chp-cap .ch-example').count();
            if (marked !== (x.example ? 1 : 0)) fail(`/challenge/p ${tag}: ${x.example ? 'the admin example isn\'t marked "Admin example"' : 'an entry is marked as an admin example'}`);
            if (x.example && !(((await page.locator('.chp-cap button.info-label[data-label="admin-example"]').textContent().catch(() => '')) ?? '').includes(CWX.exampleInfo))) fail(`/challenge/p ${tag}: the admin example's ⓘ doesn't say "${CWX.exampleInfo}"`);
            if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/p ${tag}: scrolls sideways`);
          }
          // Item 2 (owner, 2026-11-12, admin examples): a non-admin who passed the check and made the picture (fixture FID 900,
          // its entry) sees the submit box on #162's layout: in the right-hand column on a desktop, below the picture on a phone.
          // Signed in in this browser only (a stand-in session; the submit API's GET answered for FID 900).
          {
            const ent = FX.entries.find((x) => !x.example)!;
            await page.evaluate((fid) => localStorage.setItem('snowmoon.signin', JSON.stringify({ token: 'stand-in', fid, username: `fixture${fid}`, nameProof: null, exp: Math.floor(Date.now() / 1000) + 3600 })), ent.fid);
            await page.route('**/api/challenge/submit', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: { left: 1, versions: [], person: ent.fid } }) : r.continue()));
            await page.goto(`${LOCAL}/challenge/p/${ent.versionId}`, { waitUntil: 'load' });
            await page.waitForSelector('h1.mk-title', { timeout: 30000 });
            const box = page.locator('.sf-submit .ch-submit');
            await box.waitFor({ timeout: 10000 }).catch(() => {});
            // After the close (CHALLENGE.dates), nothing can be submitted: no submit box (owner, 2026-12-02).
            if (!makingOpenNow()) { if (await box.isVisible().catch(() => false)) fail(`/challenge/p ${tag} (closed): a maker still sees the submit box after the close`); }
            else if (!(await box.isVisible().catch(() => false))) fail(`/challenge/p ${tag}: a non-admin maker who passed the check doesn't see the submit box`);
            else {
              if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/p ${tag}: scrolls sideways with the submit box`);
              const [fig, side, b] = await Promise.all([page.locator('.chp-figure').boundingBox(), page.locator('.chp-side').boundingBox(), box.boundingBox()]);
              if (!fig || !side || !b) fail(`/challenge/p ${tag}: no picture, column or box to measure`);
              else if (w >= 1024 ? !(b.x >= side.x - 1 && b.x + b.width <= side.x + side.width + 1 && side.x >= fig.x + fig.width) : !(b.y >= fig.y + fig.height - 1)) fail(`/challenge/p ${tag}: the submit box isn't ${w >= 1024 ? 'in the right-hand column' : 'below the picture'}`);
              if (await page.locator('.chp-cap .ch-example').count()) fail(`/challenge/p ${tag}: a non-admin's entry is marked "Admin example"`);
              await box.scrollIntoViewIfNeeded();
              if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-picture-submit-box-${w}x${h}-${scheme}.png`) });
            }
            await page.unroute('**/api/challenge/submit');
            await page.evaluate(() => localStorage.removeItem('snowmoon.signin'));
          }
          // "Share" and "Remix" (owner, 2026-11-16): two outlined buttons under the picture for everyone, its maker
          // included; Share's list ("Post on Farcaster", "Post on Bluesky", "Post on Lens", "Copy link") starts open right
          // after publishing (the publish redirect's one-time ?published=1, stripped from the address) and closed on any
          // later visit; for its maker, "Submit your post" below them until it is submitted.
          {
            const PP = CWX.picturePage;
            const LIST = [PP.postOn.farcaster, PP.postOn.bluesky, PP.postOn.lens, PP.copy];
            const cand = FX.candidate;
            const actions = page.locator('[data-slot="picture-actions"]');
            const list = page.locator('[data-slot="share-list"]');
            const shareBtn = actions.locator('button[data-slot="share"]');
            const remixBtn = actions.locator('a[data-slot="remix"]');
            const open = async () => (await list.isVisible().catch(() => false)) && (await shareBtn.getAttribute('aria-expanded')) === 'true';
            const actionsShow = async (where: string, versionId: string) => {
              await actions.waitFor({ timeout: 10000 }).catch(() => {});
              if (((await shareBtn.textContent().catch(() => '')) ?? '').trim() !== PP.share) fail(`/challenge/p ${tag} (${where}): no "${PP.share}" button`);
              // After the close the remix screen is "not found": Share only, no Remix (owner, 2026-12-02).
              if (!makingOpenNow()) {
                if (await remixBtn.count()) fail(`/challenge/p ${tag} (${where}, closed): still offers "Remix" after the close`);
                const hs = await actions.locator('.chp-btn').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
                if (hs.length !== 1 || hs[0] < 44) fail(`/challenge/p ${tag} (${where}, closed): Share isn't one button at least 44px tall (${hs.join()})`);
                if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/p ${tag} (${where}): scrolls sideways`);
                return;
              }
              if (((await remixBtn.textContent().catch(() => '')) ?? '').trim() !== PP.remix || (await remixBtn.getAttribute('href').catch(() => null)) !== `/challenge/make?from=${versionId}`) fail(`/challenge/p ${tag} (${where}): no "${PP.remix}" button to its remix screen`);
              const boxes = await actions.locator('.chp-btn').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return { h: r.height, top: Math.round(r.top), border: s.borderTopStyle, bw: parseFloat(s.borderTopWidth), bg: s.backgroundColor }; }));
              if (boxes.length !== 2 || boxes.some((b) => b.h < 44)) fail(`/challenge/p ${tag} (${where}): Share and Remix aren't two buttons at least 44px tall (${JSON.stringify(boxes)})`);
              if (boxes.some((b) => b.border !== 'solid' || b.bw < 1)) fail(`/challenge/p ${tag} (${where}): Share and Remix aren't outlined buttons (${JSON.stringify(boxes)})`);
              if (new Set(boxes.map((b) => b.top)).size !== 1) fail(`/challenge/p ${tag} (${where}): Share and Remix aren't side by side`);
              if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/p ${tag} (${where}): scrolls sideways`);
            };
            const listReads = async (where: string) => {
              const items = (await list.locator('.sf-button').allTextContents()).map((x) => x.trim());
              if (items.join('|') !== LIST.join('|')) fail(`/challenge/p ${tag} (${where}): the share list reads ${items.join(', ')} (want ${LIST.join(', ')})`);
              const hs = await list.locator('.sf-button').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
              if (hs.some((x) => x < 44)) fail(`/challenge/p ${tag} (${where}): a share button is under 44px tall (${hs.join()})`);
              if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/p ${tag} (${where}): scrolls sideways with the list open`);
            };
            const submitHead = page.locator('[data-slot="submit-head"]');
            const submitBelow = async (where: string) => {
              if (!makingOpenNow()) {
                if (await submitHead.count()) fail(`/challenge/p ${tag} (${where}, closed): its maker still sees "${PP.submitHead}" after the close`);
                return;
              }
              await submitHead.waitFor({ timeout: 10000 }).catch(() => {});
              if (!(await submitHead.isVisible().catch(() => false)) || !((await submitHead.textContent()) ?? '').startsWith(PP.submitHead)) return fail(`/challenge/p ${tag} (${where}): its maker doesn't see "${PP.submitHead}"`);
              const [a, sh] = await Promise.all([actions.boundingBox(), submitHead.boundingBox()]);
              const lb = (await list.isVisible()) ? await list.boundingBox() : null;
              if (!a || !sh || sh.y < a.y + a.height || (lb && sh.y < lb.y + lb.height)) fail(`/challenge/p ${tag} (${where}): "${PP.submitHead}" isn't below Share and Remix${lb ? ' and the list' : ''}`);
              if (!(await page.locator('.sf-submit .ch-submit button.ic-primary').isVisible().catch(() => false))) fail(`/challenge/p ${tag} (${where}): no Submit button under "${PP.submitHead}"`);
            };
            const signInAs = async (fid: number, left: number) => {
              await page.evaluate((f) => localStorage.setItem('snowmoon.signin', JSON.stringify({ token: 'stand-in', fid: f, username: `fixture${f}`, nameProof: null, exp: Math.floor(Date.now() / 1000) + 3600 })), fid);
              await page.route('**/api/challenge/submit', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: { left, versions: [], person: fid } }) : r.continue()));
            };
            // Another person (signed out): Share and Remix, the list closed; Share opens it with the others' words.
            await page.goto(`${LOCAL}/challenge/p/${cand.versionId}`, { waitUntil: 'load' });
            await page.waitForSelector('h1.mk-title', { timeout: 30000 });
            await actionsShow('another person', cand.versionId);
            if (await open()) fail(`/challenge/p ${tag} (another person): the share list starts open`);
            if (await submitHead.count()) fail(`/challenge/p ${tag} (another person): sees "${PP.submitHead}"`);
            if (await page.locator('.chp-side .sf-submit').evaluateAll((els) => els.some((e) => e.getBoundingClientRect().height > 0))) fail(`/challenge/p ${tag} (another person): an empty Submit section takes room (its rule shows)`);
            if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-picture-others-${w}x${h}-${scheme}.png`) });
            await shareBtn.click();
            if (!(await open())) fail(`/challenge/p ${tag} (another person): Share doesn't open the list`);
            await listReads('another person');
            if (/my remix/i.test(((await list.locator('.sf-ready').textContent().catch(() => '')) ?? ''))) fail(`/challenge/p ${tag} (another person): the ready post says "My remix"`);
            await shareBtn.click();
            if (await open()) fail(`/challenge/p ${tag} (another person): Share doesn't close the list again`);
            // Its maker (a stand-in session for FID 902; the submit API's GET answered for it), right after publishing.
            await signInAs(cand.fid, 1);
            const { justPublishedHref } = await import('../src/lib/challenge/just-published');
            await page.goto(`${LOCAL}${justPublishedHref(cand.versionId)}`, { waitUntil: 'load' });
            await page.waitForSelector('h1.mk-title', { timeout: 30000 });
            await list.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
            await actionsShow('just published', cand.versionId);
            if (!(await open())) fail(`/challenge/p ${tag} (just published): the share list doesn't start open`);
            await listReads('just published');
            if (!/^My remix of Zei/.test(((await list.locator('.sf-ready').textContent().catch(() => '')) ?? '').trim())) fail(`/challenge/p ${tag} (just published): the ready post isn't its maker's own ("My remix of Zei…")`);
            const after = new URL(page.url());
            if (after.search !== '' || after.pathname !== `/challenge/p/${cand.versionId}`) fail(`/challenge/p ${tag} (just published): the one-time mark stays in the address (${after.pathname}${after.search})`);
            await submitBelow('just published');
            if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-picture-just-published-${w}x${h}-${scheme}.png`) });
            // A later visit (a reload of the same address): closed, Submit still there.
            await page.reload({ waitUntil: 'load' });
            await page.waitForSelector('h1.mk-title', { timeout: 30000 });
            await actionsShow('later visit', cand.versionId);
            if (await open()) fail(`/challenge/p ${tag} (later visit): the share list starts open`);
            await submitBelow('later visit');
            if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `challenge-picture-later-visit-${w}x${h}-${scheme}.png`) });
            await page.unroute('**/api/challenge/submit');
            // Its maker once it is submitted (FID 900's entry): Share and Remix, no "Submit your post"; Withdraw instead.
            const ent = FX.entries.find((x) => !x.example)!;
            await signInAs(ent.fid, 0);
            await page.goto(`${LOCAL}/challenge/p/${ent.versionId}`, { waitUntil: 'load' });
            await page.waitForSelector('h1.mk-title', { timeout: 30000 });
            await actionsShow('submitted', ent.versionId);
            await page.locator('.sf-submit .ch-submit').waitFor({ timeout: 10000 }).catch(() => {});
            if (await submitHead.count()) fail(`/challenge/p ${tag} (submitted): still shows "${PP.submitHead}" once submitted`);
            if (!makingOpenNow()) { if (await page.locator('.sf-submit .ch-submit').count()) fail(`/challenge/p ${tag} (submitted, closed): still offers Withdraw after the close`); }
            else if (!(await page.locator('.sf-submit .ch-submit[data-submitted]').isVisible().catch(() => false))) fail(`/challenge/p ${tag} (submitted): its maker doesn't see the submitted entry's Withdraw`);
            await page.unroute('**/api/challenge/submit');
            await page.evaluate(() => localStorage.removeItem('snowmoon.signin'));
          }
        } finally {
          await page.close();
        }
      }
    }
  } finally {
    server.kill();
    await data.stop();
  }
}

// A local server must be serving this checkout's commit; otherwise the check would pass old code.
if (/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE)) {
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const served = await fetch(`${BASE}/api/version`).then((r) => r.json() as Promise<{ commit?: string }>, () => ({ commit: undefined }));
  if (served.commit !== head) {
    console.error(`UI CHECK FAILED (1):\n- ${BASE} serves a build of ${(served.commit ?? 'unknown').slice(0, 7)}, but this checkout is at ${head.slice(0, 7)}; run next build, then next start`);
    process.exit(1);
  }
}
// ---------------------------------------------------------------------------
// A remix page as a landing page (owner, 2026-11-04), on this checkout's build and the fixture database.
// ---------------------------------------------------------------------------
async function checkRemixLanding() {
  const { startReaderImagesDb, FIXTURE_DESIGNS: D } = await import('./fixtures/reader-images-db');
  const data = await startReaderImagesDb(await freePort(), { designs: true });
  const port = await freePort();
  const server = spawn(process.execPath, [path.join('node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(port)], { env: { ...process.env, STUDIO_DATABASE_URL: data.url }, stdio: 'ignore' });
  const LOCAL = `http://localhost:${port}`;
  const remix = `/references/designs/${D.remix.version}`;
  try {
    for (let i = 0; !(await fetch(LOCAL).then((r) => r.ok, () => false)); i++) {
      if (i > 120) throw new Error('the local build did not start (run next build first)');
      await new Promise((r) => setTimeout(r, 500));
    }
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    const built = ((await (await fetch(`${LOCAL}/api/version`)).json()) as { commit?: string }).commit ?? 'unknown';
    if (built !== head) return fail(`remix landing: the local build is from ${built.slice(0, 7)}, but this checkout is at ${head.slice(0, 7)}; run next build first`);
    for (const [w, h, touch, scheme] of [[390, 844, true, 'light'], [390, 844, true, 'dark'], [1440, 900, false, 'light']] as const) {
      const tag = `${remix} @${w} ${scheme}`;
      const page = await newPage({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: touch });
      await page.goto(LOCAL + remix, { waitUntil: 'networkidle' });
      if (INJECT) await page.addStyleTag({ content: INJECT });
      await page.evaluate(() => document.fonts.ready);
      await checkFloors(page, `${tag} (signed out)`, scheme);
      // While the challenge is admin-only (CHALLENGE.public off; owner, 2026-11-04): no landing, no Remix button and no
      // challenge line, in the page as served or on screen ("Remixing opens …" would name a date that isn't set).
      if (!CHALLENGE.public) {
        const html = await page.content();
        if (await page.locator('.rl-landing, a.rl-remix, .rl-arrival').count()) fail(`${tag}: the landing shows while the challenge is admin-only`);
        for (const words of ['Remixing opens', 'Entries closed', 'remix challenge', 'How the challenge works', 'REMIX CHALLENGE', 'REMIX THE CAST']) if (html.includes(words)) fail(`${tag}: the page says "${words}" while the challenge is admin-only`);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `remix-landing-${w}-${scheme}-admin-only.png`), fullPage: w === 390 });
        await page.close();
        continue;
      }
      const r = await page.evaluate(() => {
        const q = (s: string) => document.querySelector(s) as HTMLElement | null;
        const pic = q('.rl-landing .rl-picture')?.getBoundingClientRect();
        const btn = q('.rl-landing a.rl-remix');
        return {
          landing: !!q('.rl-landing'),
          first: !!q('.dz-main > .rl-landing:first-child'),
          pic: pic ? { w: pic.width, h: pic.height, top: pic.top } : null,
          maker: q('.rl-landing .rl-maker')?.innerText ?? '',
          ai: !!q('.rl-landing .rl-caption .ai-tag'),
          remix: btn ? { href: btn.getAttribute('href'), h: btn.getBoundingClientRect().height, w: btn.getBoundingClientRect().width } : null,
          line: q('.rl-landing .rl-closed')?.innerText ?? '',
          arrival: q('.rl-landing .rl-arrival')?.innerText ?? '',
          arrivalLink: q('.rl-landing .rl-arrival a')?.getAttribute('href') ?? null,
          like: document.querySelectorAll('.rl-landing [class*="like"]').length,
          wide: document.documentElement.scrollWidth > innerWidth + 1,
        };
      });
      if (!r.landing || !r.first) fail(`${tag}: the landing is not at the top of the page`);
      if (!r.pic || r.pic.w < Math.min(w - 60, 320)) fail(`${tag}: the picture is not big (${r.pic ? Math.round(r.pic.w) : 0}px wide)`);
      if (r.maker !== 'A remix by @remixer'.toUpperCase() && r.maker !== 'A remix by @remixer') fail(`${tag}: the maker reads "${r.maker}"`);
      if (!r.ai) fail(`${tag}: the picture has no AI label`);
      // The big button while entries are open; before and after, the line in its place (the window comes from CHALLENGE.dates).
      if (r.remix) {
        // While pictures are the entries (sheets invitation-only), a sheet that isn't a base opens its character's card on
        // /challenge (a base, its remix screen); otherwise the version's sheet remix form.
        const wantRemix = CHALLENGE.pictureEntries ? '/challenge#zei' : `/references/designs/new?from=${D.remix.version}`;
        if (r.remix.href !== wantRemix) fail(`${tag}: Remix opens ${r.remix.href}, not ${wantRemix}`);
        if (r.remix.h < 52 || r.remix.w < Math.min(w - 60, 280)) fail(`${tag}: the Remix button is not big (${Math.round(r.remix.w)}×${Math.round(r.remix.h)})`);
      } else if (!/^(Remixing opens|Entries closed) .+Pacific/.test(r.line)) fail(`${tag}: neither a Remix button nor the line in its place ("${r.line}")`);
      if (!/remix challenge/.test(r.arrival) || !/\d{1,2} (to \d{1,2} )?[A-Z][a-z]+/.test(r.arrival) || r.arrivalLink !== '/challenge') fail(`${tag}: signed out, no line on what this is, its dates and how to remix, linking /challenge ("${r.arrival}")`);
      if (r.like) fail(`${tag}: the like slot renders something while likes are off`);
      if (r.wide) fail(`${tag}: scrolls sideways`);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `remix-landing-${w}-${scheme}.png`), fullPage: w === 390 });
      // Signed in (a planted session, nothing signed): the arrival line goes.
      if (w === 390 && scheme === 'light') {
        const exp = Math.floor(Date.now() / 1000) + 86400;
        const token = `a.${Buffer.from(JSON.stringify({ sub: 4242, exp })).toString('base64url')}.c`;
        await page.evaluate((v) => localStorage.setItem('snowmoon.signin', v), JSON.stringify({ token, fid: 4242, username: 'remixer', nameProof: null, exp }));
        await page.route('**/api/**', (rt) => rt.fulfill({ json: {} }));
        await page.goto(LOCAL + remix, { waitUntil: 'networkidle' });
        await page.waitForTimeout(500);
        if (await page.locator('.rl-arrival').count()) fail(`${remix}: the arrival line still shows when signed in`);
        await checkFloors(page, `${remix} @390 (signed in)`, 'light');
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'remix-landing-390-signed-in.png') });
      }
      await page.close();
    }
    // A hidden remix and a draft: 404, no landing, no picture of theirs.
    for (const v of [D.hidden.version, D.draft.version]) {
      const page = await newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
      const res = await page.goto(`${LOCAL}/references/designs/${v}`, { waitUntil: 'networkidle' });
      if (res?.status() !== 404) fail(`/references/designs/${v}: a hidden or unpublished version answers ${res?.status()}`);
      if (await page.locator('.rl-landing, img[src*="toy-drone"]').count()) fail(`/references/designs/${v}: a hidden or unpublished version shows its picture`);
      await page.close();
    }
  } finally {
    server.kill();
    await data.stop();
  }
}

const browser = await chromium.launch({ channel: 'chrome' });
// A protected Vercel preview: under VERCEL_OIDC_TOKEN, every request to the preview's own origin carries it (never to
// any other origin a page loads), in every browser context and in this script's own fetches. Never printed. Only this
// project's preview hosts get it (owner, 2026-11-03), never any other vercel.app address.
const PREVIEW_HOST = /^snowmoon-[a-z0-9-]+-nates-projects-d1780cff\.vercel\.app$/;
{
  const token = process.env.VERCEL_OIDC_TOKEN, url = new URL(BASE), origin = url.origin;
  if (token && url.protocol === 'https:' && PREVIEW_HOST.test(url.hostname)) {
    const header = { 'x-vercel-trusted-oidc-idp-token': token };
    const guard = async (ctx: Awaited<ReturnType<Browser['newContext']>>) => {
      await ctx.route((u) => u.origin === origin, (route) => route.continue({ headers: { ...route.request().headers(), ...header } }));
      return ctx;
    };
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (o) => guard(await newContext(o));
    browser.newPage = async (o) => (await browser.newContext(o)).newPage();
    const plain = globalThis.fetch;
    globalThis.fetch = (u, init = {}) => (new URL(String(u instanceof Request ? u.url : u)).origin === origin ? plain(u, { ...init, headers: { ...(init.headers as Record<string, string> | undefined), ...header } }) : plain(u, init));
  }
}
try {
  await checkAiLabels();
  await checkRemixLanding();
  // The landing on local data needs /challenge readable signed out: while it is admin-only (CHALLENGE.public off), the
  // signed-out 404 is checked below instead.
  if (CHALLENGE.public) await checkChallengeLanding();
  if (CHALLENGE.public) await checkChallengeLive();
  else console.log('check:ui: the /challenge landing on local data, the challenge pages and their assistant panel checks wait for CHALLENGE.public (admin-only now): NOT RUN');
  await checkMarkdownPages();
  // First-visit intro (config/intro.json): once, home page only, Skip on every
  // card, remembered on the device without cookies; deep links go straight in.
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    // checkFloors' page code needs the transpiler's __name helper, as in the main context.
    await ctx.addInitScript('window.__name = (f) => f');
    const page = await ctx.newPage();
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    if (INJECT) await page.addStyleTag({ content: INJECT });
    const cards = (JSON.parse(readFileSync('config/intro.json', 'utf8')).cards as { id: string }[]).map((c) => c.id);
    for (let i = 0; i < cards.length; i++) {
      const card = page.locator('.intro-card');
      if (!(await card.isVisible())) { fail(`intro: card ${i + 1} is not showing on a first visit to /`); break; }
      if ((await card.getAttribute('data-card')) !== cards[i]) fail(`intro: card ${i + 1} is ${await card.getAttribute('data-card')}, not ${cards[i]}`);
      if (!(await page.locator('.intro-skip').isVisible())) fail(`intro: card ${i + 1} has no Skip`);
      // A card showing an AI image carries the AI label, which opens the recipe sheet (owner, 2026-10-10).
      // The slide showing (the others sit off screen in the track, inert).
      const slide = card.locator(`.intro-slide[data-slide="${cards[i]}"]`);
      if ((await slide.locator('img').count()) > 0) {
        const label = slide.locator('.ai-label[data-ai="image"]');
        if (!(await label.count()) || !(await label.first().isVisible())) fail(`intro: card ${i + 1} (${cards[i]}) shows an AI image without the AI label`);
        else {
          if (!/\bAI\b/.test((await label.first().innerText()) ?? '')) fail(`intro: card ${i + 1}: the label does not say "AI"`);
          // Wait for the card to settle: the track slides it in after Next, and a click during the slide can miss.
          let last = '';
          for (let t = 0; t < 30; t++) {
            const box = await label.first().boundingBox();
            const now = box ? `${Math.round(box.x)},${Math.round(box.y)}` : '';
            if (box && now === last && box.x >= 0 && box.x + box.width <= 390) break;
            last = now;
            await page.waitForTimeout(100);
          }
          await label.first().click();
          const sheet = page.locator('.recipe-sheet');
          const opened = await sheet.waitFor({ timeout: 5000 }).then(() => true, () => false);
          if (!opened) fail(`intro: card ${i + 1}: the AI label does not open the recipe sheet`);
          else {
            // The sheet fetches its recipe after it opens; "Who made it" arrives with it.
            await sheet.getByText(/not by the author/i).first().waitFor({ timeout: 10000 }).catch(() => fail(`intro: card ${i + 1}: the recipe sheet does not say "not by the author"`));
            await checkFloors(page, `intro card ${i + 1} (recipe sheet)`, 'light');
            // Escape only when a sheet opened: with none open, Escape closes the intro itself.
            await page.keyboard.press('Escape');
            if ((await page.locator('.intro-card').getAttribute('data-card')) !== cards[i]) fail(`intro: card ${i + 1}: closing the recipe sheet moved the intro on`);
          }
        }
      }
      if (i < cards.length - 1) await page.getByRole('button', { name: 'Next' }).click();
    }
    await page.locator('.intro-skip').click();
    await page.reload({ waitUntil: 'networkidle' });
    if (await page.locator('.intro-card').isVisible()) fail('intro: shown again after it was skipped');
    const cookies = await ctx.cookies(BASE);
    if (cookies.length) fail(`intro: the site set cookies: ${cookies.map((c) => c.name).join(', ')}`);
    await page.goto(BASE + '/chapter/1', { waitUntil: 'networkidle' });
    if (await page.locator('.what-is-this').isVisible()) fail('intro: "What is this?" still shown after the intro was seen');
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(BASE + '/chapter/1', { waitUntil: 'networkidle' });
    if (await page.locator('.intro-card').count()) fail('intro: shown on a deep link (/chapter/1)');
    const link = page.locator('.what-is-this');
    if (!(await link.isVisible())) fail('intro: a first visit to /chapter/1 has no "What is this?" link');
    else {
      await link.click();
      if (!(await page.locator('.intro-card').isVisible())) fail('intro: "What is this?" does not open the intro screens');
      else await page.locator('.intro-skip').click();
    }
    await page.goto(BASE + '/about', { waitUntil: 'networkidle' });
    if (await page.locator('.intro-card').count()) fail('intro: shown on /about without asking');
    const replay = page.locator('.replay-intro');
    const top = await replay.evaluate((e) => {
      const first = document.querySelector('main')?.querySelector('*');
      return first === e || !!first?.contains(e);
    }).catch(() => false);
    if (!(await replay.isVisible())) fail('intro: /about has no "Replay intro screens" link');
    else {
      if (!top) fail('intro: "Replay intro screens" is not at the top of /about');
      await replay.click();
      let n = 0;
      while (await page.locator('.intro-card').isVisible()) {
        n++;
        const next = page.getByRole('button', { name: 'Next' });
        if (await next.count()) await next.click();
        else break;
      }
      if (n !== 5) fail(`intro: replay on /about showed ${n} cards, not 5`);
    }
    await ctx.close();
  }

  for (const scheme of ['light', 'dark'] as const) {
    const page = await newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme, hasTouch: true });
    // tsx keeps function names with a __name helper that the page does not have.
    await page.addInitScript('window.__name = (f) => f');

    // Home (src/app/page.tsx): first as a first visit (the intro over it), then with the intro seen.
    await open(page, '/');
    await checkFloors(page, '/ (first visit, intro)', scheme);
    await page.evaluate((v) => localStorage.setItem('snowmoon.intro-seen', v), JSON.parse(readFileSync('config/intro.json', 'utf8')).version as string);
    await open(page, '/');
    if (await page.locator('.intro-card').count()) fail(`/ (${scheme}): the intro shows after it was seen`);
    await checkFloors(page, '/', scheme);
    await checkHome(page, scheme);
    await open(page, '/about');
    if (!(await page.locator('a[href="https://open.spotify.com/show/0J9O3tKC3BI4buQ8Hry3YN"]').count())) fail(`/about (${scheme}): no link to the podcast on Spotify`);
    await checkFloors(page, '/about', scheme);
    await checkLegalLine(page, '.shell-main', '/about', scheme);
    for (const p of ['/terms', '/privacy']) {
      await open(page, p);
      await checkFloors(page, p, scheme);
      await checkLegalLine(page, '.shell-main', p, scheme);
      if (!(await page.locator('.shell-main a[href="/about"]').count())) fail(`${p} (${scheme}): no link back to About`);
    }
    // The remix challenge (2026-10-31): the floors, the draft line, both characters, the deadline built from the config,
    // the rules, and no sideways scroll at phone width. While it is admin-only (CHALLENGE.public off; owner, 2026-11-04),
    // signed out it is the usual "not found": status 404, nothing of the challenge on screen or in the HTML, no menu item.
    if (!CHALLENGE.public) {
      const res = await page.goto(BASE + '/challenge', { waitUntil: 'networkidle' });
      lastOpened = '/challenge';
      if (res?.status() !== 404) fail(`/challenge (${scheme}): answers ${res?.status()} signed out, not 404 (CHALLENGE.public is off)`);
      const html = (await res?.text()) ?? '';
      const shown = (await page.locator('body').textContent()) ?? '';
      for (const [what, t] of [['HTML', html], ['screen', shown]] as const) {
        const m = /Remix the cast|Remix challenge|remix challenge/i.exec(t);
        if (m) fail(`/challenge (${scheme}): its ${what} names the challenge ("${m[0]}") signed out`);
      }
      if (await page.locator('.ch-page').count()) fail(`/challenge (${scheme}): the challenge page is shown signed out`);
      if (await page.locator('a[href="/challenge"]').count()) fail(`/challenge (${scheme}): a link to /challenge is on the page signed out`);
    } else {
    await open(page, '/challenge');
    await checkFloors(page, '/challenge', scheme);
    {
      const text = (await page.locator('.ch-page').textContent()) ?? '';
      // The hub's words were approved (owner, 2026-11-06): no "Draft wording" mark until something on it is a draft again.
      if (CHALLENGE.cardsApproved === /Draft wording/.test(text)) fail(`/challenge (${scheme}): the "Draft wording" mark doesn't follow the approval`);
      // The characters, most named in the book first (owner, 2026-11-04; content/snowmoon/characters-by-mentions.json).
      // Every challenge character by its call name, in CHALLENGE.characters' order (Lord Ephelion joined on 2026-11-12).
      const { callNameOf, callNameOfSlug } = await import('../src/lib/challenge/names');
      const heads = (await page.locator('.cc-card h2').allTextContents()).map((h) => callNameOf(h.trim()));
      if (heads.join() !== CHALLENGE.characters.map(callNameOfSlug).join()) fail(`/challenge (${scheme}): the characters read ${heads.join(', ')}, not ${CHALLENGE.characters.map(callNameOfSlug).join(', ')}`);
      // The short page (owner, 2026-11-04): the deadline in its one line, the rules behind "Rules".
      if (!/Entries (open|close|closed) .*PT/.test(text)) fail(`/challenge (${scheme}): no deadline in its one line`);
      if ((await page.locator('a.ch-rules-link').getAttribute('href').catch(() => null)) !== '/challenge/rules') fail(`/challenge (${scheme}): no "Rules" link`);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (wide) fail(`/challenge (${scheme}): scrolls sideways`);
    }
    await open(page, '/challenge/rules');
    await checkFloors(page, '/challenge/rules', scheme);
    {
      const text = (await page.locator('.ch-page').textContent()) ?? '';
      // The rules and their intro were approved (owner, 2026-11-06): no "Draft wording" mark on the rules page.
      if (/Draft wording/.test(text)) fail(`/challenge/rules (${scheme}): a "Draft wording" mark is still on the rules page`);
      if (!/(A new sheet|A picture) made from scratch isn’t an entry/.test(text)) fail(`/challenge/rules (${scheme}): it doesn't say only remixes count`);
      if (!/Entries (open|close|closed) .*Pacific/.test(text)) fail(`/challenge/rules (${scheme}): no deadline in Pacific time`);
      if (!/submit one (remix|picture) a day/.test(text)) fail(`/challenge/rules (${scheme}): the rules are missing`);
      if (!/theirs aren’t entries/.test(text)) fail(`/challenge/rules (${scheme}): it doesn't say admins' pictures aren't entries`);
      // "There is no prize for now" left the rules (owner, 2026-11-12); the local run checks the new rules word for word.
      // After the close the rules no longer say who can enter (rules-view: who is null once closed; owner, 2026-12-02).
      if (makingOpenNow() && !/Farcaster, Lens or Bluesky account that passes the site’s check/.test(text)) fail(`/challenge/rules (${scheme}): it doesn't say who can enter`);
      if (!makingOpenNow() && /Farcaster, Lens or Bluesky account that passes the site’s check/.test(text)) fail(`/challenge/rules (${scheme}, closed): it still says who can enter after the close`);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`/challenge/rules (${scheme}): scrolls sideways`);
      await shot(page, 'challenge-rules', scheme);
    }
    }
    await checkAssistant(page, scheme);
    await checkLiveScreens(page, scheme);
    await open(page, '/cards');
    await checkFloors(page, '/cards', scheme);
    // Readers' images (slice 1): the feed for everyone; "Add an image" only for a signed-in, invited FID.
    // Pictures' front page (owner, 2026-10-14): the four choices, then the newest of all of them; "Most liked" is on Moments.
    await open(page, '/references');
    await checkFloors(page, '/references', scheme);
    const choices = (await page.locator('.pictures-menu .pictures-menu-label').allTextContents()).join(' | ');
    if (choices !== 'Glossary | Moments | Characters | Settings | Styles') fail(`/references: the menu reads ${choices}`);
    if (await page.locator('.pictures-cover').count()) fail('/images: an image is covered');
    await open(page, '/references?show=moments');
    await checkFloors(page, '/references?show=moments', scheme);
    if (!(await page.getByText('Most liked').isVisible())) fail('/references?show=moments: no "Most liked" order');
    if ((await page.locator('.pictures-menu a[aria-current="page"] .pictures-menu-label').textContent()) !== 'Moments') fail('/references?show=moments: Moments is not marked in the menu');
    await checkMakeImage(page, scheme);
    await checkGlossary(page, scheme);
    // Styles and character sheets (step 4): readable signed out; making and picking only for invited FIDs.
    for (const p of ['/references/designs', '/references/designs?sort=built', '/references/designs?tab=characters', '/references/designs?tab=places', '/references/designs/character/gladias', '/references/designs/place/autobus', ...(DESIGN ? [`/references/designs/${DESIGN}`] : [])]) {
      await open(page, p);
      await checkFloors(page, p, scheme);
      if (await page.locator('.dz-new, .dz-fork, .dz-pick-button').count()) fail(`${p}: making or picking shows to a signed-out reader`);
      if (p.startsWith('/references/designs?') && !(await page.getByText('Nothing here is official.', { exact: false }).count())) fail(`${p}: no "Nothing here is official"`);
      // Sheets as text (2026-10-10): the places tab is live; a sheet's book words say Book ⓘ, its shorthand Invented ⓘ.
      if (p === '/references/designs?tab=places' && (await page.locator('.dz-rows a[href^="/references/designs/place/"]').count()) < 1) fail(`${p} (${scheme}): no places listed`);
      // The Characters tab: every character, most named in the book first (owner, 2026-11-04).
      if (p === '/references/designs?tab=characters') {
        const rows = await page.locator('.dz-rows a[href^="/references/designs/character/"]').evaluateAll((els) => els.map((e) => (e.getAttribute('href') ?? '').split('/').pop()));
        if (rows.join() !== BOOK_MENTIONS.map((c) => c.slug).join()) fail(`${p} (${scheme}): the characters aren't most named first: ${rows.join(', ')}`);
      }
      if (p.includes('/character/') || p.includes('/place/')) {
        await page.waitForSelector('.dz-book');
        for (const [scope, kind, word] of [['.dz-book', 'book', 'Book'], ['.dz-shorthand', 'invented', 'Invented']] as const) {
          const l = page.locator(`${scope} .info-label[data-label="${kind}"]`);
          if ((await l.count()) !== 1) fail(`${p} (${scheme}): ${scope} has no "${word} ⓘ" label`);
          else {
            if ((await l.locator('.info-word').textContent())?.trim() !== word) fail(`${p} (${scheme}): the ${scope} label's word is not "${word}"`);
            if (!(await l.locator('svg.info-i').isVisible())) fail(`${p} (${scheme}): the ${scope} label has no visible ⓘ`);
          }
        }
        if (!/coding agent/.test((await page.locator('.dz-shorthand').textContent()) ?? '')) fail(`${p} (${scheme}): the shorthand does not say the coding agent drafted it`);
        if (!(await page.locator('.dz-images').count())) fail(`${p} (${scheme}): no images list`);
        if (p.includes('/place/') && !(await page.locator('.dz-appears a.dz-ref').count())) fail(`${p} (${scheme}): no "Where it appears"`);
        if ((await page.locator('.dz-book a.dz-ref').count()) < 1) fail(`${p} (${scheme}): no book quote linked to its block`);
        await page.locator('.dz-shorthand .info-label').click();
        if (!/invented a look/.test((await page.locator('.info-sheet').textContent().catch(() => '')) ?? '')) fail(`${p} (${scheme}): "Invented" does not open its details`);
        await checkFloors(page, `${p} (Invented details)`, scheme);
        await page.keyboard.press('Escape');
      }
    }
    await open(page, '/chapter/1');
    if (await page.locator('.add-image').count()) fail('/chapter/1: "Add an image" shows to a signed-out reader');
    {
      // Labels (owner ruling, 2026-10-09). Scene lines are hidden: nothing of them shows but the add-image button.
      const scene = await page.locator('.scene-label').evaluateAll((els) => els.map((e) => (e as HTMLElement).innerText.trim()).filter(Boolean));
      if (scene.length) fail(`/chapter/1 (${scheme}): scene lines still show: ${scene.slice(0, 2).join(' | ')}`);
      // A screen redrawn from a template says "Redrawn ⓘ", which opens its details; the book's own drawings carry no marker.
      const redrawn = page.locator('figure[data-source="template"] .info-label[data-label="redrawn"]');
      if (!(await redrawn.count())) fail(`/chapter/1 (${scheme}): no "Redrawn" label on a screen redrawn from a template`);
      else {
        // The ⓘ alone (owner ruling 2026-10-10), named "Redrawn" for screen readers.
        if (!(await redrawn.first().locator('svg.info-i').isVisible()) || ((await redrawn.first().locator('.info-word').textContent()) ?? '').trim() !== 'Redrawn') fail(`/chapter/1 (${scheme}): the redrawn label is not the ⓘ named "Redrawn"`);
        await redrawn.first().click();
        const sheet = page.locator('.info-sheet');
        if (!/Every word on it is the book/.test((await sheet.textContent().catch(() => '')) ?? '')) fail(`/chapter/1 (${scheme}): "Redrawn" does not open its details`);
        await checkFloors(page, '/chapter/1 (Redrawn details)', scheme);
        await page.keyboard.press('Escape');
        if (await sheet.count()) fail(`/chapter/1 (${scheme}): Escape does not close the Redrawn details`);
      }
      if (await page.locator('figure:not([data-source="template"]) .info-label[data-label="redrawn"]').count()) fail(`/chapter/1 (${scheme}): a screen drawn as in the book is marked "Redrawn"`);
    }
    // Citation links (the assistant's, quote cards', the glossary's) land on the paragraph and highlight it.
    for (const target of ['/chapter/1#c1-b19', '/chapter/2#c2-b2']) {
      await open(page, target);
      await page.waitForTimeout(300);
      const id = target.split('#')[1];
      const landed = await page.evaluate((id) => {
        const el = document.getElementById(id);
        if (!el) return 'missing';
        const r = el.getBoundingClientRect();
        if (!el.matches(':target')) return 'not the target';
        if (getComputedStyle(el).boxShadow === 'none') return 'not highlighted';
        if (r.top < 0 || r.top > innerHeight * 0.6) return `not in view (top ${Math.round(r.top)})`;
        return 'ok';
      }, id);
      if (landed !== 'ok') fail(`${target} (${scheme}): the cited paragraph is ${landed}`);
    }
    await open(page, '/chapter/1');
    {
      // Signed in as an invited FID (session mocked), with the composer's status mocked as ready.
      const ctx = page.context();
      // The assistant's status would answer 401 to the mocked session and sign it out.
      await ctx.route('**/api/chat/status', (r) => r.fulfill({ json: { available: false, model: 'm', host: null, provider: null, route: '', perDay: 30, left: 30 } }));
      await ctx.route('**/api/images/status**', (r) =>
        r.fulfill({ json: { label: 'Trial', ready: true, signedIn: true, invited: true, eligible: true, consented: true, left: 10, publishesLeft: 3, perDay: 10, maxBlocks: 8,
          rules: 'No real people.', model: { name: 'Z-Image Turbo', licence: 'Apache-2.0', host: 'fal.ai' }, styles: [{ id: 'techno-vistas', name: 'Techno vistas', text: 'Style text.' }],
          // "In this passage" for whatever passage is asked (the real one is the server's; test:designs checks it).
          inPassage: { passage: Object.fromEntries(['chapter', 'start', 'end'].map((k) => [k, Number(new URL(r.request().url()).searchParams.get(k))])), maxCharacters: 3,
            characters: [{ slug: 'gladias', name: 'Gladias', text: 'Gladias: a man in his early forties (shorthand).' }],
            place: { slug: 'kalimar-footpaths', name: 'the footpaths of the Kalimar district', text: 'The place, the footpaths of the Kalimar district: tall trees (shorthand).' } } } }),
      );
      let sentSheets: unknown = null;
      await ctx.route('**/api/images/generate', (r) => {
        sentSheets = (r.request().postDataJSON() as { sheets?: unknown }).sheets ?? null;
        return r.fulfill({ status: 400, json: { error: 'check:ui stops here' } });
      });
      // An invited reader who isn't an admin (6852): an admin's "add an image" opens the edition's sheet instead (owner,
      // 2026-11-20; checked below), so the readers' composer is checked as a reader sees it.
      await page.evaluate(() => {
        const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
        localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `x.${b64({ sub: 6852, exp: 4102444800 })}.y`, fid: 6852, username: 'check', exp: 4102444800 }));
      });
      await open(page, '/chapter/1');
      // Signed in, all three options: still inside the screen at 390px.
      await page.evaluate(() => {
        const p = document.querySelector('#c1-b19')!;
        p.scrollIntoView({ block: 'center' });
        const r = document.createRange();
        r.selectNodeContents(p);
        getSelection()!.removeAllRanges();
        getSelection()!.addRange(r);
      });
      await page.waitForSelector('.selection-actions button:has-text("Add an image")');
      if ((await checkSelectionFits(page, `/chapter/1 (${scheme}, selection, signed in)`)) !== 3) fail(`/chapter/1 (${scheme}): signed in, the selection does not offer Share quote, Add an image and Ask about this`);
      await page.evaluate(() => getSelection()!.removeAllRanges());
      await page.locator('.scene-label .add-image').first().click();
      await page.waitForSelector('.image-composer textarea');
      // The project's starting style is chosen by default (owner, 2026-10-10); there is no None: every image is made in a style (owner, 2026-10-14).
      const styleChecked = await page.locator('.ic-style input[type="radio"]').evaluateAll((els) => els.map((e) => ({ on: (e as HTMLInputElement).checked, label: (e.parentElement?.textContent ?? '').trim() })));
      if (!styleChecked.find((x) => x.on)?.label.startsWith('Techno vistas')) fail(`/chapter/1 (${scheme}): the composer does not start with the project's style chosen (${JSON.stringify(styleChecked)})`);
      if (styleChecked.some((x) => x.label.startsWith('None'))) fail(`/chapter/1 (${scheme}): the composer offers "None" for the style`);
      if (!(await page.locator('.ic-style-text').count())) fail(`/chapter/1 (${scheme}): the chosen style's text is not shown`);
      // "In this passage" (2026-10-10): the character and the place, chosen to start, their text in full; one removed.
      {
        const chips = page.locator('.ic-in-passage label');
        await page.waitForSelector('.ic-in-passage');
        const on = await chips.evaluateAll((els) => els.map((e) => `${e.getAttribute('data-sheet')}:${(e.querySelector('input') as HTMLInputElement).checked}`));
        if (on.join() !== 'character:gladias:true,place:kalimar-footpaths:true') fail(`/chapter/1 (${scheme}): "In this passage" does not start with Gladias and the place chosen (${on.join()})`);
        const added = (await page.locator('.ic-sheet-text').textContent()) ?? '';
        if (!added.includes('Gladias: a man in his early forties (shorthand).') || !added.includes('The place, the footpaths')) fail(`/chapter/1 (${scheme}): the shorthand added is not shown in full`);
        if (SHOTS && scheme === 'light') {
          await page.locator('.ic-in-passage').scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(SHOTS, 'sheets-composer-chips.png') });
        }
        await checkFloors(page, '/chapter/1 (add an image, In this passage)', scheme);
        await page.locator('.ic-in-passage label[data-sheet="character:gladias"]').click();
        if ((await page.locator('.ic-sheet-text').textContent())?.includes('Gladias:')) fail(`/chapter/1 (${scheme}): removing Gladias leaves the shorthand in the prompt`);
        await page.fill('.image-composer textarea', 'A walk under the trees');
        await page.locator('.ic-generate').click();
        await page.waitForSelector('.ic-error');
        if (JSON.stringify(sentSheets) !== JSON.stringify({ characters: [], place: 'kalimar-footpaths' })) fail(`/chapter/1 (${scheme}): Generate was not sent the chips as left (${JSON.stringify(sentSheets)})`);
      }
      await checkFloors(page, '/chapter/1 (add an image, invited)', scheme);
      const text = (await page.textContent('.image-composer')) ?? '';
      if (!/never sent to a model/.test(text)) fail('/chapter/1: the composer does not say the book text is never sent to a model');
      if (!/sent to Groq to be checked \(through Vercel AI Gateway when Groq is busy\) and to fal\.ai/.test(text)) fail('/chapter/1: the composer does not name the hosts that receive the prompt');
      await page.keyboard.press('Escape');
      if (await page.locator('.image-composer').count()) fail('/chapter/1: Escape does not close the composer');
      // An admin (owner, 2026-11-20): the same selection's button says "Add a picture here" and opens the edition's
      // "Add a picture here" sheet on the selected blocks, never the readers' composer.
      await ctx.route('**/api/you/illustrations/picture**', (r) => r.fulfill({ json: { item: null, pictures: { ready: true, adding: false, storage: true, models: [], styles: [], looks: { all: null, chapters: {} }, cap: { spentUsd: 0, capUsd: 20, resetAt: new Date().toISOString() } } } }));
      await page.evaluate(() => {
        const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
        localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `x.${b64({ sub: 6786, exp: 4102444800 })}.y`, fid: 6786, username: 'check', exp: 4102444800 }));
      });
      await open(page, '/chapter/1');
      await page.evaluate(() => {
        const p = document.querySelector('#c1-b19')!;
        p.scrollIntoView({ block: 'center' });
        const r = document.createRange();
        r.selectNodeContents(p);
        getSelection()!.removeAllRanges();
        getSelection()!.addRange(r);
      });
      await page.waitForSelector('.selection-actions button:has-text("Add a picture here")', { timeout: 10000 }).catch(() => fail(`/chapter/1 (${scheme}): an admin's selection doesn't offer "Add a picture here"`));
      await page.locator('.selection-actions button:has-text("Add a picture here")').click().catch(() => {});
      await page.waitForSelector('.rpa-sheet', { timeout: 10000 }).catch(() => fail(`/chapter/1 (${scheme}): an admin's "Add a picture here" doesn't open the edition's sheet`));
      if (await page.locator('.image-composer').count()) fail(`/chapter/1 (${scheme}): an admin's "Add a picture here" opens the readers' composer`);
      await page.locator('.rpa-sheet .sheet-x').click().catch(() => {});
      await ctx.unroute('**/api/you/illustrations/picture**');
      await page.evaluate(() => {
        const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
        localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `x.${b64({ sub: 6852, exp: 4102444800 })}.y`, fid: 6852, username: 'check', exp: 4102444800 }));
      });
      // Step 4, signed in and invited (mocked): My picks (private) and the new-style form.
      await ctx.route('**/api/designs/picks', (r) => r.fulfill({ json: { picks: [] } }));
      await ctx.route('**/api/consent', (r) => r.fulfill({ json: { wording: { version: 'v', line: 'l', title: 't', text: ['a'], sha256: 'x' }, signedIn: true, agreed: true } }));
      await open(page, '/references/picks');
      await page.waitForSelector('.dz-private');
      await checkFloors(page, '/references/picks (invited)', scheme);
      if (!/only you see your picks/i.test((await page.textContent('.dz-private')) ?? '')) fail('/references/picks: the private strip is missing');
      await open(page, '/references/designs/new?kind=style');
      await page.waitForSelector('#dz-text');
      await checkFloors(page, '/references/designs/new (invited)', scheme);
      const form = (await page.textContent('.dz-form')) ?? '';
      if ((form.match(/Public, permanent, GPL-3\.0/g) ?? []).length < 2) fail('/references/designs/new: a published box lacks the publication line');
      if (!/sent to Groq to be checked \(through Vercel AI Gateway when Groq is busy\) and to fal\.ai/.test(form)) fail('/references/designs/new: the form does not name the hosts that receive the prompt');
      await ctx.unroute('**/api/designs/picks');
      await ctx.unroute('**/api/consent');
      await ctx.unroute('**/api/images/generate');
      // A reader below the Neynar score (kept from an earlier Generate): the composer says why, plainly, and offers no Generate.
      const why = 'Image making is open to Farcaster accounts with a Neynar score of 0.7 or more, to keep out spam accounts. Yours is 0.42.';
      await ctx.unroute('**/api/images/status**');
      await ctx.route('**/api/images/status**', (r) =>
        r.fulfill({ json: { label: 'Trial', ready: true, signedIn: true, invited: false, eligible: false, refusal: why, consented: true, left: 10, publishesLeft: 3, perDay: 10, maxBlocks: 8,
          rules: 'No real people.', model: { name: 'Z-Image Turbo', licence: 'Apache-2.0', host: 'fal.ai' }, styles: [] } }),
      );
      await open(page, '/chapter/1');
      await page.locator('.scene-label .add-image').first().click();
      await page.waitForSelector('.image-composer .ic-gate');
      if (!(await page.getByText(why).isVisible())) fail(`/chapter/1 (${scheme}): the composer does not show the score refusal`);
      if (await page.locator('.image-composer .ic-generate').count()) fail(`/chapter/1 (${scheme}): Generate shows below the score`);
      await checkFloors(page, '/chapter/1 (add an image, below the score)', scheme);
      await page.keyboard.press('Escape');
      // Step 4, signed in but not invited (owner, 2026-10-10: "Invited only, for now"): browsing yes; making and
      // picking no, until the Privacy Policy names picks.
      await page.evaluate(() => {
        const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
        localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `x.${b64({ sub: 2, exp: 4102444800 })}.y`, fid: 2, username: 'check', exp: 4102444800 }));
      });
      await ctx.route('**/api/designs/picks', (r) => r.fulfill({ json: { picks: [] } }));
      await ctx.route('**/api/consent', (r) => r.fulfill({ json: { wording: { version: 'v', line: 'l', title: 't', text: ['a'], sha256: 'x' }, signedIn: true, agreed: true } }));
      await open(page, '/references/picks');
      await page.waitForSelector('.dz-private');
      await checkFloors(page, '/references/picks (not invited)', scheme);
      await open(page, '/references/designs');
      await page.waitForTimeout(200);
      if (await page.locator('.dz-new').count()) fail(`/references/designs (${scheme}): "New style" shows to a reader who is not invited`);
      if (await page.locator('a[href="/references/picks"]').count()) fail(`/references/designs (${scheme}): "My picks" shows to a reader who is not invited`);
      await open(page, '/references/designs/new?kind=style');
      await page.waitForSelector('.dz-form .ic-gate');
      if (!(await page.getByText('Making styles and character sheets is open to invited readers only, for now.', { exact: false }).isVisible())) fail(`/references/designs/new (${scheme}): no invited-only refusal for a reader who is not invited`);
      if (await page.locator('#dz-text').count()) fail(`/references/designs/new (${scheme}): the form shows to a reader who is not invited`);
      await checkFloors(page, '/references/designs/new (not invited)', scheme);
      await ctx.unroute('**/api/designs/picks');
      await ctx.unroute('**/api/consent');
      await page.evaluate(() => localStorage.removeItem('snowmoon.signin'));
      await ctx.unroute('**/api/images/status**');
      await ctx.unroute('**/api/chat/status');
    }

    // Minpentai: every Learn screen and Free play (and the sandbox's and "Play the computer"'s old links, which open Free play), at phone width.
    for (const q of MINPENTAI_ADDRESSES) {
      await open(page, `/minpentai?${q}`);
      await page.waitForTimeout(150);
      await checkFloors(page, `/minpentai?${q}`, scheme);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      if (wide) fail(`/minpentai?${q} (${scheme}): the page scrolls sideways at 390px`);
      {
        // Learn and Free play: the game is labelled as invented for this edition (P8d), except Under the hood, which is the book's rule.
        // Short labels (owner ruling, 2026-10-10): the ⓘ named "Invented", "Draft" or "Book", each opening its explanation.
        const tags = await page.locator('.ml-tag.info-label').evaluateAll((els) => els.filter((e) => { const i = e.querySelector('svg.info-i') as SVGElement | null; return !!i && i.getBoundingClientRect().width > 0; }).map((e) => (e.querySelector('.info-word')?.textContent ?? '').trim()));
        const labelled = tags.includes('Invented');
        if (q === MINPENTAI_HOOD ? labelled : !labelled) fail(`/minpentai?${q} (${scheme}): the "Invented" label is ${labelled ? 'on the book\'s rule' : 'missing'}`);
        if (q === 'lesson=1') {
          await page.locator('.ml-tag[data-label="invented"]').click();
          if (!/invented for this edition/i.test((await page.locator('.info-sheet').textContent().catch(() => '')) ?? '')) fail(`/minpentai?${q} (${scheme}): "Invented" does not open its explanation`);
          await checkFloors(page, `/minpentai?${q} (Invented details)`, scheme);
          await page.keyboard.press('Escape');
        }
        // The footer (progress, BACK, the main button) stays in view.
        const foot = await page.locator('.ml-foot').boundingBox();
        const tall = await page.evaluate(() => innerHeight);
        if (!foot || foot.y + foot.height > tall + 1) fail(`/minpentai?${q} (${scheme}): the footer is cut off`);
        // Full screen (owner, 2026-10-09): the frame fills the viewport, the site's top bar is hidden, and × goes back to the site.
        await checkLearnFullScreen(page, `/minpentai?${q} (${scheme})`);
        // The rules note links to the book's rule on its own page.
        // …and links to the rules page's "Lessons vs Play" list (owner, 2026-10-20: in place of "first version of the rules").
        const note = page.locator('.ml-rulesnote a');
        if ((await note.count()) && JSON.stringify(await note.evaluateAll((els) => els.map((e) => e.getAttribute('href')))) !== JSON.stringify(['/minpentai/rule', '/minpentai/rules#lessons-vs-play'])) fail(`/minpentai?${q} (${scheme}): the rules note does not link to /minpentai/rule and /minpentai/rules#lessons-vs-play`);
        if (q === 'lesson=1') {
          const noteText = (await page.locator('.ml-rulesnote').textContent().catch(() => '')) ?? '';
          if (!noteText.includes('LESSONS VS PLAY') || /first version of the rules/.test(noteText)) fail(`/minpentai?${q} (${scheme}): lesson 1's note does not link to "Lessons vs Play" (or still says "first version of the rules")`);
        }
        // The owner's sentences (2026-10-20): the broadcast's caption on every watch screen, the cells line on Under
        // the hood (CELLS stays on the lessons' boards), "Shown here to teach…" on the practice match's setup text.
        const shown = async (sel: string) => (await page.locator(sel).isVisible().catch(() => false)) ? ((await page.locator(sel).textContent()) ?? '').trim() : '';
        // The broadcast's caption was removed from every Learn screen (owner, 2026-11-03): its sentence appears nowhere.
        if (((await page.locator('body').textContent()) ?? '').includes(REMOVED_BROADCAST)) fail(`/minpentai?${q} (${scheme}): the removed broadcast sentence ("…${REMOVED_BROADCAST}…") still shows`);
        if (q === MINPENTAI_HOOD && !(await shown('.ml-text')).startsWith(OWNER_CELLS)) fail(`/minpentai?${q} (${scheme}): Under the hood does not open with the owner's cells sentence`);
        if (q === 'lesson=2' && !(await page.locator('.ml-cells').isVisible())) fail(`/minpentai?${q} (${scheme}): the CELLS button is missing`);
        if (q === 'mode=practice') {
          if (!(await shown('.ml-text')).includes('Amber’s towers mirror yours') || !(await shown('.ml-text')).includes(OWNER_AMBER)) fail(`/minpentai?${q} (${scheme}): the setup text does not say "${OWNER_AMBER}" after Amber's towers`);
          // While it runs: hits in the dark, the owner's sentence, and the pause the big button really gives.
          await page.locator('.ml-main').click();
          await page.waitForTimeout(300);
          const run = await shown('.ml-text');
          if (run.includes('every hit') || !run.includes(OWNER_TEACH) || !run.includes('Pause any time.')) fail(`/minpentai?${q} (${scheme}): the running text is "${run}"`);
          if (((await page.locator('.ml-main').textContent()) ?? '').trim() !== 'PAUSE') fail(`/minpentai?${q} (${scheme}): the running match's button is not PAUSE`);
          await page.locator('.ml-main').click();
          if (((await page.locator('.ml-main').textContent()) ?? '').trim() !== 'RESUME') fail(`/minpentai?${q} (${scheme}): PAUSE does not pause the practice match`);
        }
      }
    }
    // ?lesson=1 opens lesson 1 itself, the old ?lesson=9 too, ?watch=1 the broadcast; Play's LEARN tab opens lesson 1 (owner, 2026-10-20).
    for (const [q, lesson1] of [['lesson=1', true], ['lesson=9', true], ['watch=1', false]] as const) {
      await open(page, `/minpentai?${q}`);
      const title = ((await page.locator('.ml-title').textContent().catch(() => '')) ?? '').trim();
      if ((title === MINPENTAI_LESSON_1) !== lesson1) fail(`/minpentai?${q} (${scheme}): opens "${title}"${lesson1 ? ', not lesson 1' : ''}`);
    }
    await open(page, '/minpentai?mode=play');
    await page.getByRole('tab', { name: 'LEARN' }).click();
    await page.waitForSelector('.ml-title');
    if (((await page.locator('.ml-title').textContent()) ?? '').trim() !== MINPENTAI_LESSON_1 || !page.url().endsWith('/minpentai?lesson=1')) fail(`Play's LEARN tab (${scheme}): does not open lesson 1 (${page.url()})`);
    await checkPlay(page, scheme);
    // The rule recovered from the book's figure (c4-b5, c4-b7), on its own page; the sandbox's board links (?s=) land on it.
    await open(page, '/minpentai/rule');
    await checkFloors(page, '/minpentai/rule', scheme);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail(`/minpentai/rule (${scheme}): the page scrolls sideways at 390px`);
    {
      const tags = await page.locator('.mr .ml-tag.info-label').evaluateAll((els) => els.filter((e) => { const i = e.querySelector('svg.info-i') as SVGElement | null; return !!i && i.getBoundingClientRect().width > 0; }).map((e) => (e.querySelector('.info-word')?.textContent ?? '').trim()));
      if (!tags.includes('Book') || tags.includes('Invented')) fail(`/minpentai/rule (${scheme}): tagged ${tags.join(', ')}, not as the book's rule`);
      const words = (await page.locator('.mr').textContent()) ?? '';
      if (!words.includes('c4-b5') || !words.includes('c4-b7')) fail(`/minpentai/rule (${scheme}): does not cite c4-b5 and c4-b7`);
      if (!(await page.locator('.mr-link[href$="/blob/main/docs/minpentai-rules.md"]').count())) fail(`/minpentai/rule (${scheme}): no link to docs/minpentai-rules.md on GitHub`);
      await page.getByRole('button', { name: 'Step forward one turn' }).click();
      if (!/TURN 1 /.test((await page.locator('.mr .ml-strip').textContent()) ?? '')) fail(`/minpentai/rule (${scheme}): stepping does not run the board`);
      if (await page.locator('.topbar').isVisible() === false) fail(`/minpentai/rule (${scheme}): the site's top bar is hidden on the rule page`);
    }
    await open(page, '/minpentai?s=AAAA');
    await page.waitForURL('**/minpentai/rule', { timeout: 5000 }).catch(() => fail(`/minpentai?s= (${scheme}): an old sandbox board link does not open /minpentai/rule`));

    for (let n = 1; n <= 32; n++) {
      await open(page, `/chapter/${n}`);
      await checkFloors(page, `/chapter/${n}`, scheme);
      if (scheme !== 'light') continue;
      const c = await page.evaluate(() => ({
        paper: getComputedStyle(document.body).backgroundColor,
        datelines: Array.from(document.querySelectorAll('.block.dateline')).map((d) => ({
          id: d.id,
          setting: d.getAttribute('data-setting'),
          color: getComputedStyle(d).color,
        })),
      }));
      if (c.paper !== PAPER) fail(`/chapter/${n}: paper is ${c.paper}, not ${PAPER}`);
      for (const d of c.datelines) {
        const want = (d.setting && ACCENT[d.setting]) || INK;
        if (d.color !== want) fail(`/chapter/${n} ${d.id}: dateline (${d.setting}) is ${d.color}, not ${want}`);
      }
    }
    await page.close();
  }

  // ---- Tablet and desktop (src/components/app-shell.tsx, src/styles/shell.css) ----
  // 390 and the Farcaster frame: top bar, no rail; 1024: the rail collapsed; 1440: rail open and the assistant beside the page.
  for (const width of [1024, 1440, 2000]) {
    for (const scheme of ['light', 'dark'] as const) {
      const page = await newPage({ viewport: { width, height: 900 }, colorScheme: scheme, hasTouch: width === 1024 });
      await page.addInitScript('window.__name = (f) => f');
      for (const path of ['/', '/chapter/1', '/about', '/cards', '/adaptations', '/minpentai', '/minpentai/rule', '/assistant', '/glossary', '/glossary/zei', '/terms', '/privacy']) {
        await open(page, path);
        await checkFloors(page, `${path} @${width}`, scheme);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (wide > 1) fail(`${path} @${width} (${scheme}): scrolls sideways by ${wide}px`);
        // Learn's desktop layout (2026-10-20) and Play's widen /minpentai's page; its reading column is the lesson text beside the stage, or Play's panel.
        const measure = await page.evaluate((game) => {
          const el = ((game ? document.querySelector('main .ml-learn .ml-body, main .mp-panel') : null) ?? document.querySelector('main .page.chapter, main .page')) as HTMLElement | null;
          return el ? el.getBoundingClientRect().width : 0;
        }, path === '/minpentai');
        if (measure > 700) fail(`${path} @${width}: the reading column is ${Math.round(measure)}px wide`);
        // Home is Design's wide page (no .page column): its hero text keeps Design's 780px measure.
        if (path === '/') {
          const hero = await page.evaluate(() => document.querySelector('.home-hero-text')?.getBoundingClientRect().width ?? 0);
          if (!hero || hero > 781) fail(`/ @${width}: the hero text is ${Math.round(hero)}px wide (Design: at most 780)`);
        }
        if (await page.locator('.topbar').isVisible()) fail(`${path} @${width}: the phone top bar shows`);
        // Learn is Design's phone, centred beside the rail, on tablet and desktop (full screen is for phones and the Farcaster app).
        if (path === '/minpentai' && ((await page.locator('.ml-exit').isVisible()) || !(await page.locator('.rail').isVisible()))) fail(`/minpentai @${width}: Learn is full screen outside a phone`);
        if (path.startsWith('/glossary')) await shot(page, `desktop-${width}${path.replace(/\//g, '-')}`, scheme);
      }
      // Learn on desktop (owner, 2026-10-20: "the broadcast large, lesson text beside it"): a watch screen, a lesson with a
      // board and the practice match. The stage is larger than Design's 390 phone and 3:2, the text column sits to its
      // right, the footer is in view, and nothing scrolls sideways; light and dark.
      for (const [q, name] of [['lesson=2', 'watch'], ['lesson=13', 'lesson'], ['mode=practice', 'practice']] as const) {
        await open(page, `/minpentai?${q}`);
        await page.waitForTimeout(400);
        await checkFloors(page, `/minpentai?${q} @${width}`, scheme);
        const at = `/minpentai?${q} @${width} (${scheme})`;
        const stage = await page.locator('.ml-stage').boundingBox();
        const body = await page.locator('.ml-body').boundingBox();
        const foot = await page.locator('.ml-foot').boundingBox();
        if (!stage || stage.width <= 400 || Math.abs(stage.width / stage.height - 1.5) > 0.02) fail(`${at}: the stage is not large and 3:2 (${stage ? `${Math.round(stage.width)}×${Math.round(stage.height)}` : 'none'})`);
        if (!stage || !body || body.x < stage.x + stage.width - 1) fail(`${at}: the lesson text is not beside the stage`);
        if (!foot || !body || foot.x !== body.x || foot.y + foot.height > 900 + 1) fail(`${at}: the footer is not in view under the text`);
        if ((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) > 1) fail(`${at}: scrolls sideways`);
        await shot(page, `learn-desktop-${width}-${name}`, scheme);
      }
      // Watch 1's text is in view in the desktop layout's text column (it held the broadcast's caption, removed 2026-11-03).
      {
        await open(page, '/minpentai?watch=1');
        const text = await page.locator('.ml-text').boundingBox();
        if (!text || text.y + text.height > 900 + 1) fail(`/minpentai?watch=1 @${width} (${scheme}): the watch text is not in view`);
      }
      await open(page, '/chapter/1');
      const bodyShown = await page.locator('.rail-body').isVisible();
      if (width === 1024) {
        if (bodyShown) fail('@1024: the rail is not collapsed');
        if (await page.locator('.panel').isVisible()) fail('@1024: the assistant panel shows on a tablet');
        await shot(page, `desktop-${width}-chapter`, scheme);
        await page.click('.rail-collapse');
        await page.waitForSelector('.rail.is-open .rail-body a');
        if (!(await page.evaluate(() => Boolean(document.activeElement?.closest('.rail'))))) fail('@1024: opening the rail does not move focus into it');
        await checkFloors(page, '/chapter/1 @1024 (rail open)', scheme);
        await shot(page, `desktop-${width}-rail-open`, scheme);
        await page.keyboard.press('Escape');
        if (await page.locator('.rail.is-open').count()) fail('@1024: Escape does not close the rail');
        if (!(await page.evaluate(() => document.activeElement?.classList.contains('rail-collapse')))) fail('@1024: focus does not return to the rail control');
      } else {
        if (!bodyShown) fail(`@${width}: the rail is not open`);
        await checkLegalLine(page, '.rail', `/chapter/1 @${width} rail`, scheme);
        const current = await page.locator('.rail-chapters a[aria-current="page"]').textContent();
        if (!current?.includes('Chapter 1')) fail(`@${width}: the rail does not mark the current chapter`);
        // Signed out: the assistant panel is there, with what it does and a sign-in button.
        await page.waitForSelector('.panel .as-signed-out button');
        // The panel's sign-in is the menu's button (owner, 2026-10-19; the same list since 2026-10-30): full width, at least 48px,
        // the main font; only the ways that can ask: Farcaster, and Lens and Bluesky once ASSISTANT.anyAccount is on (2026-11-05).
        const pb = await page.locator('.panel .as-signed-out .as-signin button.menu-signin').first().evaluate((e) => {
          const r = e.getBoundingClientRect();
          const st = getComputedStyle(e);
          return { h: r.height, w: r.width, pw: (e.closest('.as-signin') as HTMLElement).clientWidth, font: st.fontFamily, upper: st.textTransform };
        });
        const panelWays = await page.locator('.panel .as-signed-out .as-signin .signin-choice').evaluateAll((els) => els.map((e) => e.getAttribute('data-method')).join(','));
        const askWays = ASSISTANT.anyAccount ? SIGN_IN_ON.filter((m) => m === 'farcaster' || m === 'lens' || m === 'bluesky').join(',') : 'farcaster';
        if (panelWays !== askWays) fail(`@${width}: the assistant panel offers ${panelWays || 'no'} sign-in (want the ways that can ask: ${askWays})`);
        if (pb.h < 47.5 || pb.w < pb.pw - 1 || /mono/i.test(pb.font) || pb.upper === 'uppercase') fail(`@${width}: the assistant panel's sign-in is not the menu's button (${JSON.stringify(pb)})`);
        await shot(page, `desktop-${width}-chapter`, scheme);
        // Minpentai's pages start with the assistant closed (owner, 2026-10-20); opening it there isn't remembered.
        for (const mp of ['/minpentai', '/minpentai/rules']) {
          await open(page, mp);
          if (await page.locator('.panel').isVisible()) fail(`${mp} @${width} (${scheme}): the assistant panel opens by default`);
          if (!(await page.locator('.panel-reopen').isVisible())) fail(`${mp} @${width} (${scheme}): no control to open the assistant`);
        }
        await page.locator('.panel-reopen').click();
        if (!(await page.locator('.panel').isVisible())) fail(`/minpentai/rules @${width} (${scheme}): the assistant does not open`);
        await open(page, '/chapter/1');
        await page.waitForSelector('.panel .as-signed-out button');
        await checkAccountSignedOut(page, '.rail', `@${width} rail`);
        await shot(page, `desktop-${width}-account-signed-out`, scheme);
        await plantWalletSession(page);
        await open(page, '/chapter/1');
        await shot(page, `desktop-${width}-account-wallet`, scheme);
        await checkAccountWallet(page, '.rail', `@${width} rail`);
        await checkAccountLinkedWallet(page, '.rail', `@${width} rail (linked wallet)`);
        await checkSignInFailedShows(page, `@${width}`, scheme);
        // Signed out on /you, the rail doesn't repeat the page's sign-in buttons (2026-11-05).
        await page.evaluate(() => ['snowmoon.signin', 'snowmoon.wallet', 'snowmoon.social'].forEach((k) => localStorage.removeItem(k)));
        await open(page, '/you');
        await page.locator('.you-sign-in button').first().waitFor({ timeout: 10000 }).catch(() => fail(`/you @${width} (${scheme}): signed out, no sign-in offered`));
        if (await page.locator('.rail .signin-choice').count()) fail(`/you @${width} (${scheme}): signed out, the rail repeats the page's sign-in buttons`);
        // Listen view.
        await open(page, '/chapter/1?view=listen');
        await page.waitForSelector('.listen-pane .listen-progress');
        await checkFloors(page, `/chapter/1?view=listen @${width}`, scheme);
        await page.focus('.listen-progress');
        const before = await page.getAttribute('.listen-progress', 'aria-valuenow');
        await page.keyboard.press('ArrowRight');
        const after = await page.getAttribute('.listen-progress', 'aria-valuenow');
        if (before === after) fail(`@${width}: the progress bar does not move with the keyboard`);
        await shot(page, `desktop-${width}-listen`, scheme);
        // Signed in (session and status mocked): the assistant home in the panel.
        await page.route('**/api/chat/status', (r) =>
          r.fulfill({ json: { available: true, model: 'gpt-oss-120b', host: 'Vercel AI Gateway', provider: 'Groq', perDay: 30, left: 30 } }),
        );
        await page.addInitScript(() => {
          const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
          localStorage.setItem('snowmoon.signin', JSON.stringify({ token: `x.${b64({ sub: 1, exp: 4102444800 })}.y`, fid: 1, username: 'check', exp: 4102444800 }));
        });
        await open(page, '/chapter/1');
        await page.waitForSelector('.panel .as-start');
        await checkFloors(page, `/chapter/1 @${width} (signed in)`, scheme);
        if ((await page.locator('.rail .menu-account-name').textContent()) !== '@check' || (await page.locator('.rail .menu-account button', { hasText: 'wallet' }).count())) fail(`@${width}: signed in with Farcaster, the rail does not show @check alone`);
        await shot(page, `desktop-${width}-signed-in`, scheme);
        await page.unroute('**/api/chat/status');
      }
      await page.close();
    }
  }
  // Phone width: no rail at all.
  for (const scheme of ['light', 'dark'] as const) {
    {
      // A failed Bluesky sign-in on a phone (2026-11-06): its own page, so the menu checks below start fresh.
      const p = await newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme, hasTouch: true });
      await checkSignInFailedShows(p, '@390', scheme);
      await p.close();
    }
    const page = await newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme, hasTouch: true });
    await open(page, '/chapter/1');
    if (await page.locator('.rail').isVisible()) fail('@390: the rail shows on a phone');
    if (await page.locator('.legal-line:visible').count()) fail('@390: the footer line shows on the reading screen (it belongs at the foot of About and in the menu)');
    await shot(page, 'phone-390-chapter', scheme);
    await page.click('.topbar-icon[aria-label="Menu"]');
    await page.waitForSelector('.menu-sheet');
    await checkFloors(page, '/chapter/1 @390 (menu)', scheme);
    await checkLegalLine(page, '.menu-sheet', '@390 menu', scheme);
    await checkAccountSignedOut(page, '.menu-sheet', '@390 menu');
    if (await page.locator('.topbar-avatar').count()) fail('@390: signed out, the top bar shows an avatar');
    await page.locator('.menu-sheet .menu-account').scrollIntoViewIfNeeded();
    await shot(page, 'phone-390-menu', scheme);
    await page.keyboard.press('Escape');
    // A wallet session in the menu, then Sign out (nothing signed: the session is planted in storage).
    await plantWalletSession(page);
    await open(page, '/chapter/1');
    await page.click('.topbar-icon[aria-label="Menu"]');
    await page.waitForSelector('.menu-sheet');
    await page.locator('.menu-sheet .menu-account').scrollIntoViewIfNeeded();
    await checkFloors(page, '/chapter/1 @390 (menu, wallet)', scheme);
    await shot(page, 'phone-390-menu-wallet', scheme);
    // The You page's entry points (owner, 2026-10-18): the name in the menu, and the avatar between ? and the menu.
    if ((await page.locator('.menu-sheet a.menu-account-name').getAttribute('href').catch(() => null)) !== '/you') fail('@390 menu: a wallet session\'s name is not a link to /you');
    if ((await page.locator('.topbar-end .topbar-avatar').getAttribute('href').catch(() => null)) !== '/you') fail('@390: a wallet session shows no avatar linking to /you in the top bar');
    else if (!/^You: /.test((await page.locator('.topbar-avatar').getAttribute('aria-label')) ?? '')) fail('@390: the top bar\'s avatar has no accessible name');
    await checkAccountWallet(page, '.menu-sheet', '@390 menu');
    await page.keyboard.press('Escape');
    if (await page.locator('.menu-sheet').count()) fail('@390: Escape does not close the menu');
    // A link to another site opens in a new tab and leaves this one where it was (owner, 2026-10-08).
    if (scheme === 'light') {
      const [popup] = await Promise.all([page.waitForEvent('popup', { timeout: 10000 }).catch(() => null), page.locator('a.provenance').first().click()]);
      if (!popup) fail('@390: the source-edition link (another site) does not open in a new tab');
      else await popup.close();
      if (!page.url().includes('/chapter/1')) {
        fail('@390: following a link to another site left the chapter');
        await open(page, '/chapter/1');
      }
    }
    // The AI label under an image (owner, 2026-10-09): a button that says AI, reached by keyboard, opening the sheet.
    const label = page.locator('.seed-image button.ai-label').first();
    if ((await label.getAttribute('aria-haspopup')) !== 'dialog') fail('@390: the AI label is not a button that opens a dialog');
    if (!/\bAI\b/.test((await label.innerText()) ?? '')) fail('@390: the AI label does not say AI');
    if (!(await label.isVisible())) fail('@390: the AI label under a seeded image is not shown, so its recipe sheet cannot be opened');
    else {
      await label.focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector('.recipe-sheet dt');
      const model = await page.textContent('.recipe-sheet');
      if (!/FLUX|Model/.test(model ?? '')) fail('@390: the recipe sheet does not show the model');
      if (!/not by the author/i.test(model ?? '')) fail('@390: the recipe sheet does not say "not by the author"');
      if (!(await page.locator('.recipe-sheet a.recipe-github').count())) fail('@390: the recipe sheet does not link the full recipe');
      await checkFloors(page, '/chapter/1 @390 (recipe)', scheme);
      await shot(page, 'phone-390-recipe', scheme);
      await page.keyboard.press('Escape');
      if (await page.locator('.recipe-sheet').count()) fail('@390: Escape does not close the recipe sheet');
      if (!(await label.evaluate((el) => el === document.activeElement))) fail('@390: closing the recipe sheet does not return focus to the AI label');
    }
    // The You page signed out (owner, 2026-10-18): the floors, the sign-in offer, and no account, wallet or work.
    await open(page, '/you');
    await page.locator('.you-sign-in button').first().waitFor({ timeout: 10000 }).catch(() => fail(`/you @390 (${scheme}): signed out, no sign-in offered`));
    await checkFloors(page, '/you @390 (signed out)', scheme);
    await checkSignInEquals(page, '.you-sign-in', `/you @390 (${scheme}) signed out`, SIGN_IN_ON.length);
    if (/Your account|Your work|Balance \$/.test(await page.locator('main.you').innerText().catch(() => ''))) fail(`/you @390 (${scheme}): signed out, the page shows an account, wallet or work`);
    await shot(page, 'phone-390-you-signed-out', scheme);
    // Signed out on /you, the menu doesn't repeat the page's sign-in buttons (2026-11-05).
    await page.click('.topbar-icon[aria-label="Menu"]');
    await page.waitForSelector('.menu-sheet');
    if (await page.locator('.menu-sheet .signin-choice').count()) fail(`/you @390 (${scheme}): signed out, the menu repeats the page's sign-in buttons`);
    await page.keyboard.press('Escape');
    await checkYouSignedIn(page, scheme);
    await checkAssistantPanels(page, scheme);
    await checkIllustrationReview(page, scheme);
    await checkAdmin(page, scheme);
    await checkBountyTake(page, scheme);
    await checkImageZoom(page, scheme);
    await checkReferenceGlossary(page, scheme);
    await checkSupport(page, scheme);
    await open(page, '/chapter/1?view=listen');
    await page.waitForSelector('.listen-pane');
    await checkFloors(page, '/chapter/1?view=listen @390', scheme);
    await shot(page, 'phone-390-listen', scheme);
    // Learn at phone width, beside the desktop layout's shots (it stays full screen: checkLearnFullScreen above).
    if (SHOTS) {
      for (const [q, name] of [['lesson=2', 'watch'], ['lesson=13', 'lesson'], ['mode=practice', 'practice']] as const) {
        await open(page, `/minpentai?${q}`);
        await page.waitForTimeout(400);
        await shot(page, `learn-phone-390-${name}`, scheme);
      }
    }
    await page.close();
  }
  {
    const frame = await newPage({ viewport: { width: 424, height: 695 }, hasTouch: true });
    await open(frame, '/chapter/1');
    if (await frame.locator('.rail').isVisible()) fail('@424×695: the rail shows in the Farcaster frame');
    // Learn fills the Farcaster frame: a watch screen, a lesson, Under the hood and the practice match.
    for (const q of ['watch=1', 'lesson=5', MINPENTAI_HOOD, 'mode=practice']) {
      await open(frame, `/minpentai?${q}`);
      await checkLearnFullScreen(frame, `/minpentai?${q} @424×695`);
      const foot = await frame.locator('.ml-foot').boundingBox();
      if (!foot || foot.y + foot.height > 695 + 1) fail(`/minpentai?${q} @424×695: the footer is cut off`);
    }
    await checkPlayFullScreen(frame, '@424×695', 695);
    await frame.close();
  }
  // The live match page's layout (owner, 2026-11-03): at 390 × 844 and on a desktop, the board, Take turn and the
  // replay's controls in view without scrolling, before and after taking a turn. It needs a match, a signed-in player and
  // an AI, so it runs on its own local stage from this checkout's build (scripts/lib/live-layout.ts).
  {
    const { existsSync } = await import('node:fs');
    if (!existsSync('.next/BUILD_ID')) fail('live page layout: no local build of this checkout; run next build first');
    else {
      lastOpened = '/minpentai/m/… (local stage)';
      // Its own process, in server mode: the stage runs the agent-play code, which only loads there.
      const { spawnSync } = await import('node:child_process');
      const run = spawnSync('npx', ['tsx', '--conditions=react-server', 'scripts/check-live-layout.ts'], { encoding: 'utf8', timeout: 900_000 });
      const line = (run.stdout ?? '').split('\n').find((l) => l.startsWith('LIVE_LAYOUT '));
      if (!line) fail(`live page layout: the check didn't finish (${(run.stderr ?? '').split('\n').filter(Boolean).slice(-1)[0] ?? run.status})`);
      else for (const f of JSON.parse(line.slice('LIVE_LAYOUT '.length)) as string[]) fail(f);
    }
  }
} catch (e) {
  // A step that throws (a timeout, a missing element) ends the check: say it on one last line, naming the last page
  // opened and the first line of the error, so a short log still shows what broke (2026-10-29: a bare TimeoutError
  // lost its message to a truncated log, and couldn't be root-caused).
  console.error(e);
  console.error(`\nUI CHECK BROKE (last page opened: ${lastOpened}): ${String((e as Error)?.message ?? e).split('\n')[0]}`);
  // What was checked before the break still counts (2026-10-30): say the problems found so far, or that there were none.
  console.error(failures.length ? `Before the break, ${failures.length} problem(s):\n- ${failures.join('\n- ')}` : 'Before the break: no problems found.');
  process.exitCode = 1;
} finally {
  await browser.close();
}
if (process.exitCode === 1) process.exit(1);

if (failures.length) {
  console.error(`\nUI CHECK FAILED (${failures.length}):\n- ` + failures.join('\n- '));
  process.exit(1);
}
console.log(`ui check passed: ${BASE}, ${38 + MINPENTAI_LESSONS + 4} pages, Make an image (browse, the 8-block cap, search, deep links, its links from the feed, an image's page and the assistant), the chapter sheet, the glossary's covers and back link, and 8 assistant states × light and dark; 10 pages and Learn's desktop layout (watch, lesson, practice) at 1024, 1440 and 2000; AI labels on 9 screens at 390 and 1440; the live match page's layout at 390 × 844 and 1440 × 900, before and after taking a turn (local stage)`);
