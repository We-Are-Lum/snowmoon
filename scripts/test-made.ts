/**
 * The audit's redesign (Nate, 2026-12-17): "Now open" on the home page, "Just made" with every kind of public work,
 * "Everything made" (/made) with a filter by kind, takes included, "Everything made" in the menu and "Quote cards" under
 * Book, and the Terms and Privacy lines that listing takes needs (DRAFT). Rules and source only; no server or database.
 * Fails (exit 1) on any problem.
 *
 *   npm run test:made
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

delete process.env.STUDIO_DATABASE_URL;
const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passed++;
  else failures.push(`${label}${detail ? `: ${detail}` : ''}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${!ok && detail ? ` (${detail})` : ''}`);
};

const { navItems } = await import('../src/lib/nav');
const { openNow } = await import('../src/lib/now-open');
const { MADE_KINDS, MADE_WORDS } = await import('../src/lib/made-words');
const { PART_B_BOUNTY } = await import('../src/lib/voice/part-b-words');
const { PART_B } = await import('../src/lib/voice/part-b');
const { TERMS, PRIVACY } = await import('../src/lib/legal');
const { listMade, listMadeMix } = await import('../src/lib/made');

// The menu.
const items = navItems(1, 1, new Date('2026-12-17T12:00:00Z'), { partB: true });
const keys = items.map((i) => i.key);
check('menu: "Everything made" to /made, right after the challenge item', keys[0] === 'challenge' && keys[1] === 'made' && items[1].href === '/made' && items[1].label === 'Everything made');
const book = items.find((i) => i.key === 'book');
check('menu: "Quote cards" under Book, to /cards, after Glossary', book?.children?.map((c) => c.key).join() === 'read,listen,glossary,cards' && book.children[3].href === '/cards' && book.children[3].label === 'Quote cards');

// "Now open".
const close = Date.parse(PART_B_BOUNTY.closesAt);
const before = openNow(new Date(close - 60_000)), after = openNow(new Date(close + 1000));
check('Now open: Part B while it is open and before its close, with "Make a storyboard" and the published storyboards', !PART_B.open || (before.length === 1 && before[0].key === 'part-b' && before[0].actions[0].href === '/storyboard/part-b' && before[0].actions[1].href === '/made?kind=storyboard'));
check('Now open: nothing after Part B closes (the card hides)', after.length === 0);
check('Now open: its picture carries an AI label opening its recipe (AI-generated, not by the author)', before.every((o) => /\bAI\b/.test(o.picture.label) && /AI-generated/.test(o.picture.view.whose) && /not by the author/.test(o.picture.view.whose) && Boolean(o.picture.view.full?.href)));

// /made.
check('made: five kinds, takes included', MADE_KINDS.join() === 'storyboard,take,picture,remix,adaptation');
check('made: every kind has a filter label, a tile label and an AI declaration', MADE_KINDS.every((k) => MADE_WORDS.kinds[k] && MADE_WORDS.kind[k] && /AI/.test(MADE_WORDS.ai[k])));
check('made: no database, no list (and no throw)', (await listMade(null)).items.length === 0 && (await listMadeMix(null)).length === 0);
const madeSrc = read('src/lib/made.ts');
check('home: Just made takes at most 2 of each kind (storyboards, takes, pictures, remixes, scenes), then newest first', /listMadeMix\(sql: Sql \| null, perKind = 2\)/.test(madeSrc) && /storyboards\(sql, n, null\),\s*takes\(sql, n, null\),\s*feed\(sql, 'new', n, \{ remix: false \}\)[^\n]*\n\s*feed\(sql, 'new', n, \{ remix: true \}\)[^\n]*\n\s*adaptations\(null\)/.test(madeSrc) && /ad\.slice\(0, n\)\]\.sort\(\(a, b\) => b\.at\.localeCompare\(a\.at\)\)/.test(madeSrc));
const made = read('src/lib/made.ts');
check('made: ordered by time only (no likes, no payment), newest first', /sort\(\(a, b\) => b\.at\.localeCompare\(a\.at\)\)/.test(made) && !/likes/.test(made.replace(/\/\*[\s\S]*?\*\//g, '')) && /feed\(sql, 'new'/.test(made));
check('made: takes are live and shown only (not taken down, not hidden), and only while takes are on', /taken_down_at is null and hidden_at is null/.test(made) && /if \(!takesOn\(\)\) return \[\]/.test(made));
check('made: storyboards come from the published list (live only)', /listPublishedPartB\(sql/.test(made));
const page = read('src/app/made/page.tsx');
check('made: the filter is links (each kind its own address), "All" first, the current one marked', /href=\{hrefFor\(null\)\}/.test(page) && /aria-current=\{kind === k \? 'page' : undefined\}/.test(page));
check('made: no counts on the page', !/\.length\} /.test(page) && !/count/i.test(page.replace(/\/\*[\s\S]*?\*\//g, '')));
check('made: its words were reread (2026-12-17): no "Draft wording" mark on /made, Now open or Just made', !/W\.draft|MW\.draft/.test(page + read('src/components/home-now-open.tsx') + read('src/app/page.tsx').replace('{r.draft && <span className="as-draft ic-draftline">{MW.draft}</span>}', '')));
const list = read('src/components/made-list.tsx');
check('made: every tile has its AI label (it opens the recipe sheet) and links its own page', /<AiLabel kind="image" text=\{m\.label\} view=\{m\.view\} \/>/.test(list) && /href=\{m\.href\}/.test(list));
check('made: every recipe sheet says AI-generated and not by the author', [MADE_WORDS.sheet.storyboardWhose('x'), MADE_WORDS.sheet.takeWhose('x'), MADE_WORDS.sheet.sceneWhose('T', 'x')].every((w) => /\bAI[- ]generated\b/i.test(w) && /not by the author/i.test(w)));

// Home.
const home = read('src/app/page.tsx');
check('home: "Now open" first, then "Just made" from everything made, with "Everything made →" to /made', /<HomeNowOpen open=\{open\} \/>\s*\{feedCard\}/.test(home) && /listMadeMix\(sql, 2\)/.test(home) && /<Link href="\/made" className="home-more"/.test(home));
check('home: the closed remix challenge row is gone; "Everything made" and "Challenges" rows are there', !/CW\.homeLine/.test(home) && /href: '\/made', name: MW\.title/.test(home) && /href: '\/challenges', name: 'Challenges'/.test(home));
check('home: no remix challenge poster any more', !/POSTER/.test(home));

// Legal (DRAFT for Nate's reread).
const t6f = TERMS.sections.find((x) => x.n === '6f')!.body.flat().join(' ');
const t6h = TERMS.sections.find((x) => x.n === '6h')!.body.flat().join(' ');
const p4 = PRIVACY.sections.find((x) => x.n === 4)!.body.flat().join(' ');
check('legal: Terms §6f says an entered take is listed with its name and picture among everything made', /An entered take is public and credited to you \(section 5\), with its picture, and listed with your name and its picture among everything made on the Service;/.test(t6f));
check('legal: Terms §6h says a published storyboard is listed among everything made too', /among the published storyboards and everything made on the Service\./.test(t6h));
check('legal: Privacy says the take is listed until it is taken down', /These are public, and the take is listed with your name and its picture among everything made on the Service, until you take the take down\./.test(p4));
check('legal: Privacy no longer says "Until entries close, the closed model by OpenAI is chosen", and says the open model is chosen', !/Until entries close, the closed model/.test(p4) && /The open model is chosen to start with; you can change it before you make the picture\./.test(p4));
check('legal: each changed line is recorded as reread by Nate (2026-12-17), none left DRAFT', (read('src/lib/legal.ts').match(/2026-12-17 \(branch home-made-redesign\), reread by Nate on 2026-12-17/g) ?? []).length === 5 && !/DRAFT \(2026-12-17, branch home-made-redesign\)/.test(read('src/lib/legal.ts')));

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
