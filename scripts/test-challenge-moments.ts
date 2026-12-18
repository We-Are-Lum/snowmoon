/**
 * The remix challenge rethink: moments (branch challenge-moments, owner 2026-11-05; docs/proposals/challenge-moments.md).
 * Stand-ins only: no network, no paid call, no production database. Fails (exit 1) on any problem. Run by
 * `npm run test:challenge` after scripts/test-challenge.ts.
 *
 * R1, the hub:
 * - the six cards: every quote word for word at its block, one card per challenge character, about three first-layer
 *   facts from chapters 1-14 only, "Where they appear" in book order; the words are marked as this edition's;
 * - the fifteen moments (owner, answer 4): in the book's order, every quote word for word inside its passage;
 * - P8i (the cards' and moments' quotes; P9g until principle 9 was retired, 2026-11-17), P2m (cards and scene lines approved before public), P6ac (entries as
 *   pictures only once Terms and Privacy say so), each passing as committed and failing on its planted fault;
 * - the hub's data: the cards in CHALLENGE.characters' order, each with its moments ("Ch N"), the "Draft wording" mark
 *   while unapproved, no random block, first remixes only when they exist; and after the close, no deeper layer and no
 *   moments; "Where they appear" sent only by its own API, only for the six, only while the exception holds.
 */
import path from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import postgres from 'postgres';
import { CHALLENGE, IMAGES } from '../src/lib/config';
const IMAGES_IDS: string[] = [IMAGES.model.id, IMAGES.editModel.id];

const ROOT = path.resolve(import.meta.dirname, '..');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => (ok ? passed++ : failures.push(`${label}${detail ? `: ${detail}` : ''}`));
const proof = (label: string, caught: boolean) => check(`proof: ${label}`, caught, 'the planted violation was not caught');
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
function walk(dir: string): string[] {
  return readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(`${dir}/${d.name}`) : /\.tsx?$/.test(d.name) ? [`${dir}/${d.name}`] : []));
}
const clone = <T>(v: T): T => structuredClone(v);

const { CARDS, cardQuotes, cardShapeProblems, firstLayerFacts } = await import('../src/lib/challenge/cards');
const { MOMENTS, momentShapeProblems, inBookOrder, chapterChip, momentsWith } = await import('../src/lib/challenge/moments');
const { quoteProblems, quotedText, readerText } = await import('../src/lib/challenge/book-quotes');
const { loadBlocks } = await import('./lib/glossary');
const { p8iProblems, p2mProblems, p6acProblems } = await import('./lib/challenge-moments');
const { TERMS, PRIVACY } = await import('../src/lib/legal');
const blocks = loadBlocks(ROOT);
const momentQuotes = (ms: typeof MOMENTS) => ms.flatMap((m) => m.quotes.map((q) => ({ where: `moment ${m.id}`, block: q.block, text: q.text })));

// --- Screen blocks (owner, 2026-11-18): read as the screen shows them, cells and lines apart ---------------------------
{
  const q = (block: string, text: string) => quoteProblems([{ where: 'screen test', block, text }], blocks).length === 0;
  check('screens: a quote of two cells of c1-b55\'s table is word for word', q('c1-b55', 'civic duty Does not meet any Tier 4-5 criteria'));
  proof('the same cells run together ("civic dutyDoes") fail', !q('c1-b55', 'civic dutyDoes not meet any Tier 4-5 criteria'));
  check('screens: a line of c13-b64 is word for word', q('c13-b64', 'Embrace the competition'));
  proof('a changed word on a screen fails', !q('c13-b64', 'Embrace the struggle'));
  const others = [...blocks.values()].filter((b) => b.kind !== 'screen');
  check('screens: every other block is read exactly as before (quotedText = readerText)', others.length > 1000 && others.every((b) => quotedText(b) === readerText(b.content)), String(others.length));
}

// --- The cards (owner, 2026-11-05, answer 2) ------------------------------------------------------------------------
{
  const qs = cardQuotes();
  check('cards: every quote is word for word at its block', quoteProblems(qs, blocks).length === 0, quoteProblems(qs, blocks).join('; '));
  check('cards: one per challenge character, about three first-layer facts each, passages in book order', cardShapeProblems(CARDS, CHALLENGE.characters).length === 0, cardShapeProblems(CARDS, CHALLENGE.characters).join('; '));
  check('cards: every card has a fuller description, more facts and at least four passages', CARDS.every((c) => c.more.description.length > 80 && c.more.facts.length >= 2 && c.appears.length >= 4));
  check('cards: the look is never described as the book\'s', CARDS.every((c) => !/\b(canon|official)\b/i.test(c.line + c.more.description)));
  const changed = clone(CARDS) as typeof CARDS extends readonly (infer T)[] ? T[] : never;
  changed[0].facts[0].quote = changed[0].facts[0].quote.replace('programming', 'computer');
  proof('a card quote with one word changed fails', quoteProblems(cardQuotes(changed), blocks).length > 0);
  // Principle 9 retired (owner, 2026-11-17): a first-layer fact from a later chapter is allowed now.
  const deep = clone(CARDS) as typeof changed;
  deep[2].facts[0] = { text: 'Second place', block: 'c24-b48', quote: 'I got second place in the Pafogai Du Minpentai games' };
  check('a first-layer fact from chapter 24 is allowed (principle 9 retired, 2026-11-17)', cardShapeProblems(deep, CHALLENGE.characters).length === 0, cardShapeProblems(deep, CHALLENGE.characters).join('; '));
  const nothing = clone(CARDS) as typeof changed;
  nothing[1].facts[0].quote = '';
  proof('a fact that cites nothing fails', cardShapeProblems(nothing, CHALLENGE.characters).length > 0);
  const missing = clone(CARDS).slice(1) as typeof changed;
  proof('a challenge character without a card fails', cardShapeProblems(missing, CHALLENGE.characters).length > 0);
  const wrongBlock = clone(CARDS) as typeof changed;
  wrongBlock[0].appears[0].block = 'c2-b3';
  proof('a passage quoted at the wrong block fails', quoteProblems(cardQuotes(wrongBlock), blocks).length > 0);
}

check('config: a current default look per challenge character, each a design id or not set yet', CHALLENGE.characters.every((c) => c in CHALLENGE.defaultLooks && (CHALLENGE.defaultLooks[c] === null || /^[0-9a-f-]{36}$/i.test(CHALLENGE.defaultLooks[c]!))) && Object.keys(CHALLENGE.defaultLooks).every((k) => CHALLENGE.characters.includes(k)));
{
  const { REHEARSAL_DEFAULT_LOOKS, REHEARSAL_BASE_IDS } = await import('../src/lib/challenge/rehearsal-switch');
  check('rehearsal: Deluin\'s and Gladias\' default looks are their look b (the third stand-in base)', REHEARSAL_DEFAULT_LOOKS.deluin === REHEARSAL_BASE_IDS.deluin[2] && REHEARSAL_DEFAULT_LOOKS.gladias === REHEARSAL_BASE_IDS.gladias[2]);
}

// --- The moments (owner, 2026-11-05, answer 4: all fifteen, no reserves) --------------------------------------------
{
  check('moments: fifteen at launch', MOMENTS.length === 15, String(MOMENTS.length));
  check('moments: in the book\'s order, each quote inside its passage, each with a challenge character, a title and a scene line', momentShapeProblems(MOMENTS, CHALLENGE.characters).length === 0, momentShapeProblems(MOMENTS, CHALLENGE.characters).join('; '));
  check('moments: every quote is word for word at its block', quoteProblems(momentQuotes(MOMENTS), blocks).length === 0, quoteProblems(momentQuotes(MOMENTS), blocks).join('; '));
  // Lord Ephelion joined after the moments were turned off (CHALLENGE.moments, 2026-11-08), so he has none.
  const AFTER_MOMENTS = new Set(['ephelion']);
  check('moments: every challenge character is in at least two (one who joined after the moments were turned off is in none)', CHALLENGE.characters.every((c) => (AFTER_MOMENTS.has(c) ? momentsWith(c).length === 0 && !CHALLENGE.moments : momentsWith(c).length >= 2)), CHALLENGE.characters.map((c) => `${c} ${momentsWith(c).length}`).join(', '));
  check('moments: every chip says its chapter ("Ch N")', MOMENTS.every((m) => chapterChip(m) === `Ch ${m.chapter}`));
  check('moments: titles name no major turn of the book (spot list)', !MOMENTS.some((m) => /\b(dies|dead|alive|traitor|Delwart|Lily|rescued|freed|wins|lost)\b/i.test(m.title)));
  const swapped = clone(MOMENTS) as typeof MOMENTS extends readonly (infer T)[] ? T[] : never;
  [swapped[3], swapped[4]] = [swapped[4], swapped[3]];
  proof('moments out of the book\'s order fail', !inBookOrder(swapped) && momentShapeProblems(swapped).length > 0);
  const word = clone(MOMENTS) as typeof swapped;
  word[2].quotes[0].text = word[2].quotes[0].text.replace('shine', 'win');
  proof('a moment quote with one word changed fails', quoteProblems(momentQuotes(word), blocks).length > 0);
  const outside = clone(MOMENTS) as typeof swapped;
  outside[0].quotes[0].block = 'c1-b4';
  proof('a quote outside its passage fails', momentShapeProblems(outside).length > 0);
  check('moments: never sorted anywhere in the challenge code (their order is the book\'s)', !walk('src').some((f) => /MOMENTS[^;\n]*\.sort\(|momentsWith\([^)]*\)\.sort\(/.test(read(f))));
}

// --- P8i, P2m, P6ac -------------------------------------------------------------------------------------------------
{
  const files = walk('src').map((f) => ({ file: f, text: read(f) }));
  const LM = await import('../src/lib/challenge/learn-more');
  // P8i (owner, 2026-11-17): what the retired P9g held that wasn't about spoilers: quotes word for word at real blocks.
  const base = { cards: CARDS, moments: MOMENTS, characters: CHALLENGE.characters, blocks };
  const p8 = p8iProblems(base);
  check('P8i passes as committed', p8.length === 0, p8.join('; '));
  const plant = (f: string, g: (x: string) => string) => files.map((x) => (x.file === f ? { ...x, text: g(x.text) } : x));
  const moved = clone(MOMENTS) as typeof MOMENTS extends readonly (infer T)[] ? T[] : never;
  moved[2].quotes[0].text = moved[2].quotes[0].text.replace('shine', 'win');
  proof('P8i: one word changed in a moment\'s quote fails', p8iProblems({ ...base, moments: moved }).length > 0);
  const wrong = clone(CARDS) as typeof CARDS extends readonly (infer T)[] ? T[] : never;
  wrong[2].facts[0] = { ...wrong[2].facts[0], quote: 'Words that are nowhere in the book' };
  proof('P8i: a card\'s fact quoting words its block doesn\'t hold fails', p8iProblems({ ...base, cards: wrong }).length > 0);
  check('no challenge wording or component carries a spoiler mark', !files.filter((x) => /^src\/(lib\/challenge|app\/challenge|components\/challenge-)/.test(x.file)).some((x) => /May spoil later chapters/.test(x.text)));
  // Principle 9 retired (owner, 2026-11-17): nothing on the site is hidden because of spoilers.
  const code = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const left = files.filter((x) => /Later in the book \(spoilers\)|className="chc-later"|className="gl-cover"|spoilerExceptionOn|FIRST_LAYER_MAX_CHAPTER|OPEN_MAX_CHAPTER/.test(code(x.text))).map((x) => x.file);
  check('retired P9: no spoiler fold, cover or chapter limit left in the challenge, the glossary, References or a sheet', left.length === 0 && !/openedChapters/.test(read('src/components/design-book.tsx') + read('src/components/design-sheets.tsx') + read('src/components/glossary.tsx') + read('src/components/reference-cards.tsx')), left.join(', '));
  proof('retired P9: the scan finds a planted fold', plant('src/components/challenge-character.tsx', (x) => x + '<details className="chc-later">').some((x) => /className="chc-later"/.test(x.text)));
  // "Learn more about {name}" (owner, 2026-11-12): its fallback is the first-layer facts, through firstLayerFacts.
  check('"Learn more"\'s fallback carries each card\'s first-layer facts, each word for word', CARDS.every((c) => {
    const f = firstLayerFacts(c.slug);
    return f.length === c.facts.length && f.every((x) => x.chapter >= 1 && !!x.quote);
  }));
  // "Later in the book." (owner, 2026-11-17): a plain part like the others, shown in full, after "At the start." and
  // before "What drives"; it was a nested fold, "Later in the book (spoilers)", closed by default.
  // Since #219 (2026-11-23) the parts are drawn by LearnMoreParts (src/components/challenge-learn-more.tsx), which the
  // character page and /storyboard/record share; the character page renders it with its own view.
  const page = read('src/components/challenge-character.tsx');
  const comp = read('src/components/challenge-learn-more.tsx');
  check('Learn more: the character page draws its parts with the shared LearnMoreParts', /<LearnMoreParts learn=\{P\.learn\} \/>/.test(page) && !/data-part="later"|chc-looks/.test(page));
  check('Learn more: "Later in the book." is a plain part, in full, between "At the start." and "What drives"', LM.LATER_LABEL === 'Later in the book.' && !/<details className="chc-later"/.test(comp) && /<p className="chc-learn-part" data-part="later">\s*<strong>\{learn\.text\.later\.head\}<\/strong>/.test(comp) && comp.indexOf('data-part="start"') < comp.indexOf('data-part="later"') && comp.indexOf('data-part="later"') < comp.indexOf('data-part="drives"'));
  // The looks line once (owner, 2026-11-16): "Room to invent." ends with its own looks line, so the page's looks line is
  // drawn only in the fallback (a character with no Learn more text).
  check('Learn more: the looks line once: every text\'s "Room to invent." ends with its looks line, and the page draws its own only in the fallback', Object.values(LM.LEARN_MORE).every((x) => /\blooks\b/.test(x.invent.at(-1)?.map((s) => ('text' in s ? s.text : '')).join('') ?? '')) && (comp.match(/\{learn\.looks\}/g) ?? []).length === 1 && comp.indexOf('{learn.looks}') > comp.indexOf('learn.facts.length') && !/<li className="chc-looks">/.test(comp));
  check('Learn more: Zei\'s texts are the owner\'s (approved), and are shown', LM.LEARN_MORE.zei.approved && LM.learnMoreProblems('zei').length === 0);
  check('Learn more: every citation is a block that exists in the book', Object.entries(LM.LEARN_MORE).every(([, x]) => [x.who, x.start, x.later, x.drives, ...x.invent].flat().every((s) => !('cite' in s) || blocks.has(/^(c\d+-b\d+)/.exec(s.cite)![1]))));

  const c = { public: CHALLENGE.public, cardsApproved: CHALLENGE.cardsApproved, sceneLinesApproved: CHALLENGE.sceneLinesApproved };
  check('P2m: as committed, the cards and scene lines are approved (owner, 2026-11-06) and /challenge is public (the owner\'s flip)', c.public && c.cardsApproved && c.sceneLinesApproved && p2mProblems(c, files).length === 0, p2mProblems(c, files).join('; '));
  proof('P2m: public with the cards unapproved fails', p2mProblems({ public: true, cardsApproved: false, sceneLinesApproved: true }, files).length > 0);
  proof('P2m: public with the scene lines unapproved fails', p2mProblems({ public: true, cardsApproved: true, sceneLinesApproved: false }, files).length > 0);
  check('P2m: public once both are approved passes', p2mProblems({ public: true, cardsApproved: true, sceneLinesApproved: true }, files).length === 0);
  proof('P2m: an unapproved card without the Draft mark fails', p2mProblems(c, plant('src/lib/challenge/view.ts', (x) => x.replace('draft: CHALLENGE.cardsApproved ? null : W.draftShort', 'draft: null'))).length > 0);

  check('P6ac: entries as pictures are on as committed, and Terms §6e and Privacy §4 say so', CHALLENGE.pictureEntries === true && p6acProblems(CHALLENGE.pictureEntries, TERMS.sections, PRIVACY.sections).length === 0, p6acProblems(true, TERMS.sections, PRIVACY.sections).join('; '));
  const oldTerms = TERMS.sections.map((s) => (s.n === '6e' ? { ...s, body: ['… may remix its characters\' sheets …'] } : s));
  const oldPrivacy = PRIVACY.sections.map((s) => (s.n === 4 ? { ...s, body: ['… for each version of a challenge character you publish …'] } : s));
  proof('P6ac: turned on with the words before the reread (sheets) fails', p6acProblems(true, oldTerms, oldPrivacy).length > 0);
  const terms = TERMS.sections;
  proof('P6ac: Terms saying it but not Privacy fails', p6acProblems(true, terms, oldPrivacy).length > 0);
  // Terms §6e, the simpler challenge (owner's after-text, 2026-11-08; needs his reread): no moment, any of the
  // character's pictures on the challenge pages, a base or any remix, including your own.
  const e6 = (TERMS.sections.find((s) => String(s.n) === '6e')?.body ?? []).flat().join(' ');
  check('Terms §6e: the owner\'s after-text, word for word, and no moment', e6.includes('and only if it is a picture of a challenge character, remixed from one of that character\'s pictures on the challenge pages (a base or any remix, including your own; not made from scratch), made on the Service during the challenge') && !/moment/i.test(e6));
}

// --- The citations as book icons (Nate, 2026-11-24): no visible block code in any Learn more panel -------------------
{
  const { learnMoreView } = await import('../src/lib/challenge/learn-more-view');
  const LM = await import('../src/lib/challenge/learn-more');
  const { citeProblems, learnMoreCiteProblems } = await import('./lib/book-cites');
  type View = ReturnType<typeof learnMoreView>;
  const views: Record<string, View> = {};
  for (const slug of Object.keys(LM.LEARN_MORE)) views[slug] = learnMoreView(slug, LM.LEARN_MORE[slug].name);
  // The fallback (no texts): the first layer's facts, each with its block.
  for (const c of CARDS) views[`facts:${c.slug}`] = learnMoreView(c.slug, LM.LEARN_MORE[c.slug]?.name ?? c.slug, null as never);
  // Planted: the citation after Zei's first quotation dropped from the data (a quote with no citation link).
  const plantNoCite = clone(views.zei) as View;
  {
    const parts = [plantNoCite.text!.who, plantNoCite.text!.start, plantNoCite.text!.later, plantNoCite.text!.drives];
    const part = parts.find((p) => p.segs.some((x, i) => x.kind === 'text' && /"[^"]+"/.test(x.text) && p.segs[i + 1]?.kind === 'cite'))!;
    const at = part.segs.findIndex((x, i) => x.kind === 'text' && /"[^"]+"/.test(x.text) && part.segs[i + 1]?.kind === 'cite');
    let n = 0;
    while (part.segs[at + 1 + n]?.kind === 'cite') n++;
    part.segs.splice(at + 1, n);
  }
  views['plant:no-cite'] = plantNoCite;
  const out = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'node_modules/tsx/dist/cli.mjs'), path.join(ROOT, 'scripts/lib/render-learn-more.tsx')], { input: JSON.stringify({ views }), encoding: 'utf8', cwd: ROOT, maxBuffer: 64 << 20 })) as { views: Record<string, string> };
  const H = out.views;
  for (const slug of Object.keys(LM.LEARN_MORE)) {
    const p = learnMoreCiteProblems(views[slug], H[slug], `Learn more about ${slug}`);
    check(`citations: ${slug}'s Learn more shows no block code; each citation is one book icon linking to its block ("In the book: chapter N"); every quote cites its block; the words are the texts' own`, p.length === 0 && views[slug].text !== null, p.slice(0, 4).join('; '));
  }
  const fb = CARDS.flatMap((c) => learnMoreCiteProblems(views[`facts:${c.slug}`], H[`facts:${c.slug}`], `facts:${c.slug}`));
  check('citations: the fallback (first-layer facts) shows each fact\'s block as its book icon, with no code', fb.length === 0 && CARDS.every((c) => views[`facts:${c.slug}`].facts.length > 0), fb.slice(0, 4).join('; '));
  check('citations: Zei\'s first "who" citations are adjacent icons, one each (c14-b31, c7-b61, c5-b69–b70)', /data-block="c14-b31"[^]*?<\/a><a[^>]*data-block="c7-b61"[^]*?<\/a><a[^>]*data-block="c5-b69–b70"/.test(H.zei) && H.zei.includes('href="/chapter/5#c5-b69"') && H.zei.includes('aria-label="In the book: chapter 5"'));
  check('citations: the icon is not the glossary\'s ⓘ', (H.zei.match(/class="book-cite"[^>]*>(?:(?!<\/a>)[^])*<\/a>/g) ?? []).every((a) => !a.includes('ⓘ')) && /chc-term-i/.test(H.zei));
  const z = (f: (h: string) => string) => learnMoreCiteProblems(views.zei, f(H.zei), 'zei (planted)');
  proof('citations: a quote whose own citation is dropped fails (the data\'s citation after Zei\'s first quotation removed)', citeProblems(H['plant:no-cite'], 'planted').problems.some((x) => /a quote with no citation link|a quote whose words aren't in the block it cites/.test(x)));
  proof('citations: a glossary note\'s quote with no citation link fails', z((h) => h.replace(/(<\/q> )<a class="book-cite"[^]*?<\/a>/, '$1')).some((x) => /a quote with no citation link/.test(x)));
  proof('citations: a block code shown as text fails (the old link)', z((h) => h.replace(/<a class="book-cite" data-block="([^"]+)"[^>]*href="([^"]+)"[^>]*>[^]*?<\/a>/, '<a class="chc-cite" href="$2">$1</a>')).some((x) => /block code is shown as text/.test(x)));
  proof('citations: adjacent citations drawn as one icon fails', z((h) => h.replace(/<a class="book-cite"[^>]*data-block="c7-b61"[^]*?<\/a>/, '')).some((x) => /not one per citation/.test(x)));
  proof('citations: an icon whose link lacks its block fails', z((h) => h.replace('href="/chapter/14#c14-b31"', 'href="/chapter/14"')).some((x) => /links to/.test(x)));
  proof('citations: an icon named otherwise fails', z((h) => h.replace('aria-label="In the book: chapter 14"', 'aria-label="c14-b31"')).some((x) => /is named/.test(x)));
  proof('citations: one word changed fails', z((h) => h.replace('young ', 'old ')).some((x) => /the words changed/.test(x)));
}

// --- The hub's data (R1) --------------------------------------------------------------------------------------------
{
  const V = await import('../src/lib/challenge/view');
  const { cardOf } = await import('../src/lib/challenge/cards');
  const v = await V.challengeView(null);
  check('hub: the characters in CHALLENGE.characters\' order', v.cards.map((x) => x.c.slug).join() === CHALLENGE.characters.join(), v.cards.map((x) => x.c.slug).join());
  check('hub: no random-remixes block (owner, answer 9)', !('remixes' in v) && !('pick' in v));
  check('hub: the cards are approved, so no row carries the "Draft wording" mark, nor the hub\'s line', v.cards.every((x) => x.c.draft === null) && v.draftShort === null);
  // The plain list (owner, 2026-11-08): name, the approved one line verbatim, the bases; nothing else.
  check('hub: each row is the name (a link to its page), the approved one line word for word, and the bases; nothing else', v.cards.every((x) => Object.keys(x.c).sort().join() === 'bases,draft,href,line,name,note,slug' && x.c.line === cardOf(x.c.slug)!.line && x.c.line.length > 0 && x.c.href === `/challenge/${x.c.slug}`));
  const rows = JSON.stringify(v.cards.map((x) => x.c));
  check('hub: no facts, second layer, moments or remixes in its data', !/"(facts|moments|more|remixes|firsts|appears)"/.test(rows) && !JSON.stringify(v).includes('picked by @naaate') && !JSON.stringify(v).includes('May spoil'));
  check('hub: the look is marked as this edition\'s, and the line as its summary', v.cards.every((x) => x.w.look === 'Look invented by this edition: the book doesn’t describe it.' && x.w.summary === 'This edition’s summary'));
  // Since the close (2026-11-30) the line says it closed; before, what to do.
  check('hub: the one line says what to do, or that entries closed', (await import('../src/lib/challenge/rules')).phase() === 'closed' ? /^Entries closed /.test(v.line) : /^Pick a character\. Tap a picture to remix it\. Entries /.test(v.line), v.line);
  const card = read('src/components/challenge-card.tsx');
  check('hub: tapping the name (or the row outside a picture) opens the character\'s page; the bases sit above that link', /<Link href=\{c\.href\} className="cc-name-link" prefetch=\{false\}>/.test(card) && /\.cc-card-row \.cc-name-link \{ position: static; \}/.test(read('src/styles/designs.css')) && /\.cc-card-row \.cc-name-link::after \{ content: ''; position: absolute; inset: 0;[^}]*z-index: 1; \}/.test(read('src/styles/designs.css')) && /\.cc-card-row \.cc-bases \{ position: relative; z-index: 2; \}/.test(read('src/styles/designs.css')));
  check('hub and character page: picture links aren\'t prefetched', /<Link className="cc-tile" href=\{t\.href\} data-version=\{t\.versionId\} prefetch=\{false\}>/.test(card));
  // A character's page: only the six; no database here, so empty lists.
  const zei = await V.characterView(null, 'zei');
  check('character page: the name, the one line, the bases and the remixes (none without a database), its back link', zei !== null && zei.c.name === 'Zei' && zei.c.line === cardOf('zei')!.line && Array.isArray(zei.c.bases) && zei.c.remixes.length === 0 && zei.w.none === 'No remixes of Zei yet.' && zei.back === '← The remix challenge');
  // "Learn more about {Name}" (owner, 2026-11-12): one expander on each of the six pages, in place of "Read where {Name}
  // first appears" and "Read more"; Zei's with the owner's texts, the others with the first layer's facts until theirs
  // keep the rule.
  {
    const rows = await Promise.all(CHALLENGE.characters.map(async (slug) => ({ slug, v: await V.characterView(null, slug) })));
    const LM = await import('../src/lib/challenge/learn-more');
    check('Learn more: each challenge character\'s page has "Learn more about {Name}" (the call name; "Lord Ephelion" with his title) and no "Read where … first appears"', rows.every(({ v }) => v?.page.learn.title === `Learn more about ${/^(Lord|Lady) /.test(v!.c.name) ? v!.c.name : v!.c.name.split(' ')[0]}` && !('firstAppears' in v!)));
    // The design pass (owner, 2026-11-16): "Make your own {name}" and its two choices, in the owner's words; no "Remix
    // {name}" and no count of bases; Zei's one line says "A young", not an age the book doesn't clearly give.
    const RUL = await import('../src/lib/challenge/rules');
    check('closed: the closed pages say the last day, "closed on 29 November" (the close is stored as midnight ending it)', (await import('../src/lib/challenge/wording')).CHALLENGE_WORDING.closedOn() === 'The remix challenge closed on 29 November.');
    const CWD = (await import('../src/lib/challenge/wording')).CHALLENGE_WORDING;
    check('design pass: every character page has "Make your own {name}", its line, the link to the remix choice (owner, 2026-11-16) and the two choices\' heads and lines', rows.every(({ v }) => { const p = v!.page; return p.makeHead === `Make your own ${v!.c.name}` && p.makeLine === (RUL.phase() === 'closed' ? CWD.makeLineClosed() : 'Start from a picture, describe what to change, then publish and post it.') && p.fromBaseHead === 'Start from a base' && p.fromBaseLine === `${v!.c.name}’s starting looks.` && p.fromRemixHead === 'Start from someone’s remix' && p.fromRemixLine === 'Build on what others made. They’re credited.' && p.toRemix === 'or start from someone’s remix ↓' && !('remix' in p) && !('basesCount' in p); }));
    check('design pass: Zei\'s one line starts "A young Minpentai player" (no age)', rows.find((r) => r.slug === 'zei')!.v!.c.line.startsWith('A young Minpentai player') && !/eighteen/i.test(rows.find((r) => r.slug === 'zei')!.v!.c.line));
    const z = rows.find((r) => r.slug === 'zei')!.v!.page.learn;
    check('Learn more: Zei\'s shows the owner\'s texts, no Draft mark, its "Later in the book." part, citations linking to the reader\'s first block', z.text !== null && z.draft === null && z.text.later.head === 'Later in the book.' && z.text.start.segs.some((s) => s.kind === 'cite' && s.block === 'c2-b98–b104') && z.facts.length === 0);
    check('Learn more: a term with a glossary entry opens it (a note from the book)', z.text!.who.segs.some((s) => s.kind === 'term' && s.term === 'Minpentai' && s.note !== null && s.href === '/glossary/minpentai'));
    // The four terms added to the glossary on 2026-11-16: the rule's pick for two, the owner's hand-pick for two (NOTE_PICKS).
    const terms = rows.flatMap(({ v }) => { const t = v!.page.learn.text; return t ? [t.who, t.start, t.later, t.drives].flatMap((p) => p.segs).concat(t.invent.items.flat()) : []; }).filter((s) => s.kind === 'term');
    const noteOf = (slug: string) => terms.find((s) => s.kind === 'term' && s.href === `/glossary/${slug}`);
    const want: Record<string, [string, string]> = {
      'co-family': ['c1-b125', 'Febric and Hreda were from their co-family'],
      'compute-box': ['c1-b111', 'attached by a cable to a larger compute box'],
      'hand-device': ['c1-b137', "At that moment, Gladias's hand device buzzed. He took it out. A single notification popped up."],
      'intervention-turn': ['c4-b110', 'At the same time, the first intervention turn came. Here, all players were able to put down more squares near any copy of their symbols.'],
    };
    for (const [slug, [cite, text]] of Object.entries(want)) {
      const s = noteOf(slug);
      check(`Learn more: "${slug}" opens its glossary entry, its note ${cite}`, !!s && s.kind === 'term' && s.note?.cite === cite && s.note.text.includes(text) && s.note.href === `/glossary/${slug}`);
    }
    check('Learn more: every term in the texts has a glossary entry now (no plain-words term left)', terms.every((s) => s.kind === 'term' && s.href !== null && s.note !== null) && Object.keys(LM.NOTE_PICKS).sort().join() === 'hand-device,intervention-turn');
    const others = rows.filter((r) => r.slug !== 'zei');
    check('Learn more: a character whose texts don\'t keep the rule yet shows the first layer\'s facts instead', others.every(({ slug, v }) => (LM.learnMoreProblems(slug).length > 0 ? v!.page.learn.text === null && v!.page.learn.facts.length > 0 : v!.page.learn.text !== null)));
    // Since learn-more-texts fa114237 (owner, 2026-11-12) every text keeps the rule and is approved: all the pages show
    // their texts, none marked "Draft wording".
    check('Learn more: every challenge character\'s texts keep the rule, are approved and show, with no "Draft wording" mark', CHALLENGE.characters.every((s) => LM.learnMoreProblems(s).length === 0 && LM.LEARN_MORE[s]?.approved === true) && rows.every(({ v }) => v!.page.learn.text !== null && v!.page.learn.facts.length === 0 && v!.page.learn.draft === null));
    // Lord Ephelion's page exists only while he is a challenge character (CHALLENGE.characters, #159); his texts show there.
    check('Learn more: Lord Ephelion\'s texts keep the rule and show on his page, which exists only while he is a challenge character', LM.learnMoreProblems('ephelion').length === 0 && (CHALLENGE.characters.includes('ephelion') ? (await V.characterView(null, 'ephelion'))?.page.learn.title === 'Learn more about Lord Ephelion' && (await V.characterView(null, 'ephelion'))?.page.learn.text !== null : (await V.characterView(null, 'ephelion')) === null));
  }
  check('character page: null (404) for anything but the six', (await V.characterView(null, 'lektor')) === null && (await V.characterView(null, 'entries')) === null && (await V.characterView(null, '')) === null);
  const page = read('src/app/challenge/[slug]/page.tsx');
  check('character page: gated and cached as /challenge (public switch, revalidate 60), only the six as pages', /if \(!CHALLENGE\.public\) notFound\(\);/.test(page) && /export const revalidate = 60;/.test(page) && /export const dynamicParams = false;/.test(page) && /CHALLENGE\.characters\.map\(\(slug\) => \(\{ slug \}\)\)/.test(page) && /page="character"/.test(read('src/app/challenge/[slug]/not-found.tsx')));
  check('character page: no route clash (entries, remixes, rules, make and p are their own folders, not characters)', ['entries', 'remixes', 'rules', 'make', 'p'].every((d) => readdirSync(path.join(ROOT, 'src/app/challenge')).includes(d) && !CHALLENGE.characters.includes(d)));

  // "Where they appear": its own API, the six only, the book's words (no page calls it now). Since principle 9 was
  // retired (owner, 2026-11-17) it also answers after the close.
  const keep = { ...CHALLENGE.dates };
  const route = await import('../src/app/api/challenge/appears/route');
  const pub = CHALLENGE.public;
  CHALLENGE.public = true;
  const get = (q: string) => route.GET(new Request(`http://localhost/api/challenge/appears?${q}`));
  const bai = await get('character=bai');
  const j = (await bai.json()) as { passages: { block: string; quote: string; chapter: number; href: string }[] };
  check('appears: Bai\'s passages, in book order, word for word', bai.status === 200 && j.passages.length === CARDS.find((c) => c.slug === 'bai')!.appears.length && quoteProblems(j.passages.map((p) => ({ where: 'api', block: p.block, text: p.quote })), blocks).length === 0);
  check('appears: not for a character outside the six', (await get('character=lektor')).status === 404 && (await get('character=')).status === 404);
  CHALLENGE.dates.opens = '2026-01-01T00:00:00Z';
  CHALLENGE.dates.closes = '2026-01-02T00:00:00Z';
  check('appears: still answers after the close (principle 9 retired, 2026-11-17)', (await get('character=bai')).status === 200);
  Object.assign(CHALLENGE.dates, keep);
  CHALLENGE.public = false;
  check('appears: admins only while the challenge is admin-only', (await get('character=bai')).status === 404);
  CHALLENGE.public = pub;
}

// === R2: the moments remix flow, and entries as pictures =============================================================

// --- "Surprise me" draws only from the curated list, unweighted (P5g's fourth exception) ---------------------------
{
  const { p5gProblems, CHALLENGE_FILES } = await import('./lib/p5g');
  const files = walk('src').filter((f) => CHALLENGE_FILES.test(f)).map((f) => ({ file: f, text: read(f) }));
  const plantIn = (file: string, f: (x: string) => string) => files.map((x) => (x.file === file ? { ...x, text: f(x.text) } : x));
  check('P5g passes with "Surprise me" (all fifteen but the one chosen, unweighted), the bases\' shuffle and the Style row\'s Random', p5gProblems(files).length === 0, p5gProblems(files).join('; '));
  proof('P5g: Random drawing from only some of the published styles fails', p5gProblems(plantIn('src/lib/challenge/make.ts', (x) => x.replace('shuffleFresh(published)[0]', 'shuffleFresh(published.slice(1))[0]'))).length > 0);
  proof('P5g: Random weighted toward the newest style fails', p5gProblems(plantIn('src/lib/challenge/make.ts', (x) => x.replace('shuffleFresh(published)[0]', 'shuffleFresh([...published, published[0]])[0]'))).length > 0);
  proof('P5g: a character\'s remixes shuffled again (they are newest first now) fails', p5gProblems(plantIn('src/components/challenge-card.tsx', (x) => x.replace('shuffleFresh(c.bases)', 'shuffleFresh(c.bases);\n    shuffleFresh(remixes)'))).length > 0);
  const make = read('src/components/challenge-make.tsx');
  check('"Surprise me" is the P5g shuffle over the list the server sent, minus the moment chosen', /const next = shuffleFresh\(MOMENTS\.filter\(\(m\) => m\.id !== moment\)\)\[0\];/.test(make) && /const MOMENTS = view && view !== 'missing' \? view\.moments : \[\];/.test(make));
  proof('P5g: "Surprise me" weighted toward early chapters fails', p5gProblems(plantIn('src/components/challenge-make.tsx', (x) => x.replace('const next = shuffleFresh(MOMENTS.filter((m) => m.id !== moment))', 'const next = shuffleFresh(MOMENTS.filter((m) => m.id !== moment && m.chip < "Ch 15"))'))).length > 0);
  proof('P5g: "Surprise me" drawing from outside the list fails', p5gProblems(plantIn('src/components/challenge-make.tsx', (x) => x.replace('const next = shuffleFresh(MOMENTS.filter((m) => m.id !== moment))', 'const next = shuffleFresh(everyBlock)'))).length > 0);
  proof('P5g: the moments sorted by popularity fail', p5gProblems(plantIn('src/lib/challenge/moments.ts', (x) => x.replace('export const momentById', 'export const byUse = (l: Moment[]) => [...l].sort((a, b) => a.chapter - b.chapter);\nexport const momentById'))).length > 0);
  // The draw itself: over many draws, each of the other fourteen comes up about equally (the same shuffle, seeded).
  const { shuffleFresh } = await import('../src/lib/challenge/shuffle');
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed / 2 ** 31);
  const counts = new Map<string, number>();
  const chosen = MOMENTS[0].id;
  for (let i = 0; i < 28_000; i++) {
    const next = shuffleFresh(MOMENTS.filter((m) => m.id !== chosen), rnd)[0];
    counts.set(next.id, (counts.get(next.id) ?? 0) + 1);
  }
  const worst = Math.max(...[...counts.values()].map((c) => Math.abs(c / 28_000 - 1 / 14)));
  check('"Surprise me": each of the other fourteen about equally often, never the one chosen, never outside the list', counts.size === 14 && !counts.has(chosen) && worst < 0.01, `worst ${worst.toFixed(4)}`);
  check('the remix screen\'s data sends all fifteen, in the book\'s order', (await import('../src/lib/challenge/make')).momentChips().map((m) => m.id).join() === MOMENTS.map((m) => m.id).join());
}

// --- The prompt and the request ---------------------------------------------------------------------------------------
{
  const M = await import('../src/lib/challenge/make');
  const m = MOMENTS.find((x) => x.id === 'c7-b49-toast')!;
  const others = M.othersIn(m, 'bai');
  const prompt = M.momentPrompt({ words: 'make her grin', name: 'Bai', scene: m.scene, others: ['Zei', 'Mu'] });
  check('the prompt: the person\'s words first, Bai as reference image 1 in front, the others as images 2 and 3 behind, the scene line, no lettering', prompt.startsWith('make her grin\n\nBai is the person in reference image 1, the main figure') && prompt.includes('Zei is the person in reference image 2, behind Bai') && prompt.includes('Mu is the person in reference image 3') && prompt.includes(m.scene) && others.join() === 'zei,mu' && prompt.endsWith('No text, no lettering, no signs with words.'));
  check('the prompt never carries the moment\'s quote (shown, not sent)', !m.quotes.some((q) => prompt.includes(q.text)));
  check('multi-character: it counts for the character remixed; at most two others, each by their current default look (answer 10)', MOMENTS.every((x) => M.othersIn(x, x.characters[0]).length <= 2) && /defaultLook\(sql, slug\)/.test(read('src/app/api/challenge/make/route.ts')));
  // With the moments on (the switch kept for later): a request needs a version, one of the fifteen and words.
  check('moments on: a request needs a version, one of the fifteen moments and words', !M.readMake({}, true).ok && !M.readMake({ from: randomUUID(), moment: 'c99-b1-x', words: 'a' }, true).ok && !M.readMake({ from: randomUUID(), moment: m.id, words: '  ' }, true).ok && M.readMake({ from: randomUUID(), moment: m.id, words: 'a' }, true).ok);
  proof('moments on: a moment outside the list is refused', !M.readMake({ from: randomUUID(), moment: 'c30-b47-dog', words: 'x' }, true).ok);
}

// --- The simpler challenge (owner, 2026-11-08): no moments, a Style row and a Model row --------------------------------
{
  const M = await import('../src/lib/challenge/make');
  const S = await import('../src/lib/challenge/styles');
  const MD = await import('../src/lib/challenge/models');
  const { blockedName } = await import('../src/lib/images/rules');
  check('the switch: CHALLENGE.moments is off as committed', CHALLENGE.moments === false);
  // The request: no moment needed (and one sent is ignored), words, a style (listed, Random or the person's own) and a model.
  const from = randomUUID();
  const ok = M.readMake({ from, words: 'a red coat', style: { kind: 'random' }, model: 'flux2-klein-4b-edit' });
  check('moments off: a request needs a version and words, not a moment (one sent is ignored)', ok.ok && ok.moment === null && M.readMake({ from, moment: 'c4-b129-symbol', words: 'x', style: { kind: 'random' } }).ok && (M.readMake({ from, moment: 'c4-b129-symbol', words: 'x' }) as { moment?: unknown }).moment === null && !M.readMake({ from, words: ' ', style: { kind: 'random' } }).ok);
  check('moments off: the style is one listed (by id), Random, or the person\'s own words (at most 120 characters)', M.readMake({ from, words: 'x', style: { kind: 'style', id: 'style:0000-ab' } }).ok && M.readMake({ from, words: 'x', style: { kind: 'own', text: 'soft pencil, pale paper' } }).ok && !M.readMake({ from, words: 'x', style: { kind: 'own', text: '  ' } }).ok && !M.readMake({ from, words: 'x', style: { kind: 'own', text: 'x'.repeat(S.OWN_STYLE_MAX + 1) } }).ok && !M.readMake({ from, words: 'x', style: { kind: 'paint' } }).ok);
  // The prompt: the words, reference image 1, the style's text, then the owner's keep line exactly, then no lettering.
  const prompt = M.remixPrompt({ words: 'give her a red coat', name: 'Bai', style: 'soft pencil on pale paper' });
  check('moments off: the prompt is the words, reference image 1, the scene line (always, owner 2026-11-09), the style, then exactly "Keep the face recognisable; …", then no lettering; no moment\'s setting and no other character', prompt === `give her a red coat\n\nBai is the person in reference image 1, the main figure.\n\nUnless the change says otherwise: one figure, in a scene that suits the change, not a character sheet.\n\nsoft pencil on pale paper\n\nKeep the face recognisable; change anything else the words describe.\n\n${IMAGES.suffix}` && !/setting:|reference image 2/.test(prompt), prompt);
  check('the keep line is the owner\'s, exactly', S.KEEP_LINE === 'Keep the face recognisable; change anything else the words describe.');
  // Resolving a style: a listed one, Random (a draw from the published ones, recorded with the one drawn), or own words.
  const pub = [1, 2, 3].map((n) => ({ id: `style:e${n}`, label: `Style ${n}`, text: `text ${n}`, elementId: `e${n}`, versionId: `v${n}`, versionNo: 1, entity: `Style ${n}`, title: '', byName: 'x', byFid: 1, assist: null }));
  const picked = M.resolveStyle({ kind: 'style', id: 'style:e2' }, pub);
  const random = M.resolveStyle({ kind: 'random' }, pub, [], (l) => l[2]);
  const own = M.resolveStyle({ kind: 'own', text: 'chalk on a blackboard' }, pub);
  check('a listed style gives its own text; Random records "random" and the style drawn; own words are used as written', picked?.choice === 'published' && picked.text === 'text 2' && random?.choice === 'random' && random.label === 'Style 3' && random.text === 'text 3' && random.design?.elementId === 'e3' && own?.choice === 'own' && own.text === 'chalk on a blackboard' && own.design === null);
  check('a style id that isn\'t listed, and Random with no published style, are refused', M.resolveStyle({ kind: 'style', id: 'style:nope' }, pub) === null && M.resolveStyle({ kind: 'random' }, []) === null);
  check('no style chosen: the first listed', M.resolveStyle({ kind: 'style', id: '' }, pub)?.id === 'style:e1');
  // Random, drawn on the server: uniform over every published style (the P5g shuffle on the whole list).
  {
    const counts = new Map<string, number>();
    for (let i = 0; i < 9000; i++) {
      const d = M.drawStyle(pub)!;
      counts.set(d.id, (counts.get(d.id) ?? 0) + 1);
    }
    const worst = Math.max(...[...counts.values()].map((c) => Math.abs(c / 9000 - 1 / 3)));
    check('Random: each published style about equally often, never anything else', counts.size === 3 && worst < 0.03, `worst ${worst.toFixed(3)}`);
  }
  // The presets: EMPTY until the owner picks them (2026-11-08). Every preset's label and prompt, and any own style, go
  // through the same checks as the prompt: the blocked names, then the prompt check (a stand-in here, as no test calls
  // the model): no named artists, studios, films or real people.
  check('presets: empty until the owner picks them', S.STYLE_PRESETS.length === 0);
  const NAMED = /\b(ghibli|miyazaki|pixar|disney|spirited away|akira|rembrandt|van gogh|warhol|wes anderson|taylor swift|vitalik|buterin)\b/i;
  const guardStandIn = (text: string) => !blockedName(text) && !NAMED.test(text);
  const presetProblems = (presets: readonly { id: string; label: string; prompt: string }[]) => presets.filter((p) => !guardStandIn(p.label) || !guardStandIn(p.prompt)).map((p) => p.id);
  check('presets: no label or prompt names an artist, studio, film or real person', presetProblems(S.STYLE_PRESETS).length === 0);
  proof('presets: a preset naming a studio is caught', presetProblems([{ id: 'x', label: 'Soft', prompt: 'in the style of Studio Ghibli' }]).length === 1);
  proof('presets: a preset label naming a real person is caught', presetProblems([{ id: 'x', label: 'Vitalik portrait', prompt: 'soft light' }]).length === 1);
  // "Write your own" is checked as part of the prompt, even when the change words are tiny, and the route sends the
  // whole prompt (with the style's words) to the prompt check.
  for (const [what, text] of [['an artist', 'like Rembrandt'], ['a studio', 'Studio Ghibli look'], ['a film', 'as in Spirited Away'], ['a real person', 'drawn by Vitalik Buterin']] as const) {
    const r = M.readMake({ from, words: 'x', style: { kind: 'own', text } });
    const st = r.ok ? M.resolveStyle(r.style, pub) : null;
    const checked = st ? M.remixPrompt({ words: r.ok ? r.words : '', name: 'Zei', style: st.text }) : '';
    proof(`own style naming ${what} is refused by the prompt check`, checked.includes(text) && !guardStandIn(checked));
  }
  check('own style: a real person on the blocked list is refused before any model is asked (blockedName)', blockedName(M.remixPrompt({ words: 'x', name: 'Zei', style: 'portrait of Vitalik' })) === 'Vitalik');
  const route = read('src/app/api/challenge/make/route.ts');
  check('the route checks the whole prompt (the words and the style\'s words) with the prompt check', /remixPrompt\(\{ words: r\.words, name, (look: lookForBase\(src\.character, await baseFrontOf\(sql, src\)\), )?style: style!\.text(, \.\.\.\(setting \? \{ setting: settingLine\(setting\) \} : \{\}\))?(, closing)? \}\)/.test(route) && /checkText: prompt,/.test(route) && /blockedName\(job\.checkText\)/.test(read('src/lib/images/paid.ts')) && /checkPrompt\(job\.checkText/.test(read('src/lib/images/paid.ts')));
  // The Model row: a list from the server; the route refuses anything not in it.
  const models = MD.challengeModels();
  // Branch challenge-models: with no country (no closed model offered), the edit model alone (Qwen dropped, owner, 2026-11-09).
  check('models: a list, the edit model first (open, by Black Forest Labs, its chip as today\'s line); no closed model without a country', models.length === 1 && models[0].id === IMAGES.editModel.id && models[0].open && MD.modelChipText(models[0]) === 'FLUX.2 [klein] 4B · Black Forest Labs · open' && MD.modelChipText(models[0]) === (await import('../src/lib/challenge/make-wording')).MAKE_WORDING.modelChip);
  check('models: the request\'s model must be in the list (a missing or other id is refused)', MD.modelFromRequest(IMAGES.editModel.id)?.id === IMAGES.editModel.id && MD.modelFromRequest('gpt-image-2.5') === null && MD.modelFromRequest(undefined) === null && MD.modelFromRequest('x', [...models, { id: 'x', label: 'X', maker: 'Y', open: false }] as unknown as typeof models)?.open === false);
  // Branch challenge-models: the route checks the model with this request's country (challengeModel), before consent and the count.
  check('models: the route refuses a model not in the list before anything is spent', /const where = whereFrom\(request\.headers\);\s*const chosen = challengeModel\(r\.model, where\);\s*if \(!chosen\) return no\(MAKE_WORDING\.noModel, 400/.test(route) && route.indexOf('challengeModel(') < route.indexOf('paidPicture('));
  check('a closed model\'s chip says "closed" and names its maker', MD.modelChipText({ id: 'g', label: 'Gemini 3.1 Flash Image', maker: 'Google', open: false }) === 'Gemini 3.1 Flash Image · Google · closed');
  // The screen's data with the moments off: no moments, the styles (the picture's own first when listed), the models.
  const src = { kind: 'sheet' as const, versionId: from, character: 'zei', url: 'u', sha256: 's', width: 1, height: 1, text: '', title: '', by: null, byFid: 1, versionNo: 1, moment: null, styleElement: 'e2' };
  const mv = M.makeView(src, { styles: pub });
  check('moments off: the screen gets no moments, the styles in order, "Same as this picture" chosen first (owner, 2026-11-09), the models, and the box\'s label', mv.moments.length === 0 && mv.source.moment === null && mv.styles.map((x) => x.id).join() === 'style:e1,style:e2,style:e3' && mv.defaultStyle === 'same' && mv.models.length === 1 && mv.models[0].id === IMAGES.editModel.id && /* branch challenge-models: no country, the open model alone */  mv.w.wordsLabel === 'Change Zei: clothes, colours, age, pose…' && mv.w.style === 'Style' && mv.w.random === 'Random' && mv.w.ownStyle === 'Write your own');
  check('moments off: every picture starts on "Same as this picture" (owner, 2026-11-09), with or without a style of its own', M.makeView({ ...src, styleElement: null }, { styles: pub }).defaultStyle === 'same');
  check('moments on (kept): the screen gets all fifteen', M.makeView(src, { styles: pub, momentsOn: true }).moments.length === 15);
  check('moments off: a picture is anchored to its character\'s first passage', JSON.stringify(M.characterAnchor('zei')) === JSON.stringify({ chapter: 2, start: 2, end: 2 }));

  // "Mood" shown as "Moody graphic novel", and "See examples" (owner, 2026-11-12). A display label only: the published
  // style keeps its title, so the allowlist, Random's draw and the recipe still name it "Mood".
  const MW = await import('../src/lib/challenge/make-wording');
  const mood = { id: 'style:em', label: 'Mood', text: 'Moody words.', elementId: 'em', versionId: 'vm', versionNo: 1, entity: 'Mood', title: 'Mood', byName: 'naaate', byFid: 6786, assist: null, samples: ['u1', 'u2', 'u3', 'u4'] };
  const withMood = [...pub, mood];
  const mvm = M.makeView(src, { styles: withMood, presets: [{ id: 'p1', label: 'Preset 1', prompt: 'p' }] });
  check('labels: "Mood" shows as "Moody graphic novel"; any other style keeps its name', MW.styleLabel('Mood') === 'Moody graphic novel' && MW.styleLabel('Comic book') === 'Comic book' && MW.STYLE_LABELS.Mood === 'Moody graphic novel');
  check('labels: the Style row shows the label, under the published style\'s own id', mvm.styles.find((x) => x.id === 'style:em')?.label === 'Moody graphic novel' && !mvm.styles.some((x) => x.label === 'Mood'));
  const moodPick = M.resolveStyle({ kind: 'style', id: 'style:em' }, withMood);
  const moodDraw = M.resolveStyle({ kind: 'random' }, withMood, [], (l) => l[3]);
  check('labels: the recipe still records the stored name ("Mood"), picked or drawn, and its text', moodPick?.label === 'Mood' && moodPick.text === 'Moody words.' && moodPick.design?.title === 'Mood' && moodDraw?.label === 'Mood');
  check('labels: the allowlist still matches the stored title "Mood"', M.offeredOnly(withMood, ['Mood']).map((x) => x.id).join() === 'style:em');
  const route2 = read('src/app/api/challenge/make/route.ts');
  check('labels: the route records style.label (the stored name) in the recipe, and shows the label only in its answer', /style: \{ choice: style\.choice, id: style\.id, elementId: style\.design\?\.elementId \?\? null, label: style\.label, text: style\.text \}/.test(route2) && /randomDrew\(styleLabel\(style\.label \?\? ''\)\)/.test(route2));
  const recordsStored = (r: string) => /style: \{ choice: style\.choice, id: style\.id, elementId: style\.design\?\.elementId \?\? null, label: style\.label, text: style\.text \}/.test(r);
  proof('labels: a recipe that records the display label is caught', !recordsStored(route2.replace('label: style.label, text: style.text', 'label: styleLabel(style.label ?? \'\'), text: style.text')));
  const ex = mvm.examples;
  check('examples: the published styles only, in the row\'s order (no preset, "Same as this picture", Random or Write your own)', ex.map((x) => x.id).join() === mvm.styles.filter((x) => x.kind === 'published').map((x) => x.id).join() && !ex.some((x) => ['same', 'random', 'own', 'preset:p1'].includes(x.id) || [MW.MAKE_WORDING.sameStyle, MW.MAKE_WORDING.random, MW.MAKE_WORDING.ownStyle].includes(x.label)));
  const moodEx = ex.find((x) => x.id === 'style:em');
  check('examples: each shows its label, its words, and at most three samples (the first three of its newest version)', moodEx?.label === 'Moody graphic novel' && moodEx.name === 'Mood' && moodEx.words === 'Moody words.' && moodEx.samples.map((x) => x.url).join() === 'u1,u2,u3' && ex.filter((x) => x.id !== 'style:em').every((x) => x.samples.length === 0));
  check('examples: each sample\'s alt says it is an AI-generated sample of that style, never "not by the author"', moodEx!.samples.every((x) => x.alt === 'AI-generated sample of the Moody graphic novel style') && !JSON.stringify(ex).includes('not by the author'));
  check('examples: the words are DRAFT (owner, 2026-11-12)', mvm.w.seeExamples === 'See examples' && mvm.w.examplesTitle === 'Styles' && mvm.w.examplesClose === 'Close' && /\/\/ DRAFT \(owner, 2026-11-12\)[^\n]*\n[^\n]*\n\s*seeExamples: 'See examples'/.test(read('src/lib/challenge/make-wording.ts')) && /Mood: 'Moody graphic novel', \/\/ DRAFT \(owner, 2026-11-12\)/.test(read('src/lib/challenge/make-wording.ts')));
  const panel = read('src/components/style-examples.tsx');
  const makeSrc = read('src/components/challenge-make.tsx');
  check('panel: a modal dialog (aria-modal, labelled), a visible Close, Escape closes, focus back to the link', /<dialog\b/.test(panel) && /showModal\(\)/.test(panel) && /aria-modal="true"/.test(panel) && /aria-labelledby=\{titleId\}/.test(panel) && /onCancel=/.test(panel) && /className="se-close"[^>]*>\s*\{w\.examplesClose\}/.test(panel) && /opener\.current\?\.focus\(\)/.test(panel));
  check('panel: every sample carries the AI label, loads lazily, and its alt is the server\'s; no "not by the author" in sight', /<img src=\{p\.url\} alt=\{p\.alt\} loading="lazy"/.test(panel) && /<figcaption className="se-sample-cap">\s*<AiTag \/>/.test(panel) && !/not by the author/i.test(panel));
  check('panel: tapping a style\'s row or a sample picks it and closes; it knows nothing of the remix screen', (panel.match(/onClick=\{\(\) => pick\(s\.id\)\}/g) ?? []).length === 2 && /onPick\(id\);\s*close\(\);/.test(panel) && !/challenge-make|MakeView|mk-/.test(panel));
  check('panel: mounted under the Style row with the server\'s examples, picking into the row', /<StyleExamples styles=\{view\.examples\} w=\{w\} selected=\{styleSel\} onPick=\{setStyleSel\} \/>/.test(makeSrc) && makeSrc.indexOf('<StyleExamples') > makeSrc.indexOf('className="mk-styles"') && makeSrc.indexOf('<StyleExamples') < makeSrc.indexOf('className="mk-model"'));
  // Under 768px a full-screen sheet pinned to the top (owner, 2026-11-17: the bottom sheet sat below the screen on iPhone).
  check('panel: a full-screen sheet pinned to the top under 768px (inset 0, 100% by 100%, no dvh, the list scrolling inside), a side panel from 768px', /@media \(max-width: 767px\) \{\s*\.se-panel \{ position: fixed; inset: 0; margin: 0; width: 100%; height: 100%; max-width: none; max-height: none;[^}]*\}\s*\.se-panel \.se-inner \{ height: 100%; max-height: none; \}\s*\.se-panel \.se-head \{ padding-top: calc\(6px \+ env\(safe-area-inset-top\)\); \}/.test(read('src/styles/designs.css')) && !/@media \(max-width: 767px\) \{\s*\.se-panel[^}]*dvh/.test(read('src/styles/designs.css')) && /@media \(min-width: 768px\) \{\s*\.se-panel \{ position: fixed; inset: 0 0 0 auto;/.test(read('src/styles/designs.css')));
}

// --- Navigation (owner, 2026-11-05: one URL per step, back one step, ✕ to the card, words kept, publish replaces) -------
{
  const make = read('src/components/challenge-make.tsx');
  const prev = read('src/components/challenge-preview.tsx');
  const pic = read('src/components/challenge-picture.tsx');
  const card = read('src/components/challenge-card.tsx');
  check('nav: a picture on the hub opens its remix screen (/challenge/make?from=…), a remix keeps its moment', /: `\/challenge\/make\?from=\$\{versionId\}\$\{CHALLENGE\.moments && moment/.test(read('src/lib/challenge/view.ts')) && /phase\(\) === 'closed'\s*\?\s*CHARACTER_REMIX\.open\s*\?\s*`\$\{CHARACTER_REMIX\.base\}\/make\?from=\$\{versionId\}`/.test(read('src/lib/challenge/view.ts')) && /href=\{t\.href\}/.test(card));
  check('nav: choosing a moment replaces the URL (no history per tap)', /router\.replace\(`\$\{P\.make\(from\)\}&moment=/.test(make) && !/router\.push\(`\$\{P\.make/.test(make));
  check('nav: Make it pushes the preview, its own URL', /router\.push\(P\.preview\(draft\.id\)\)/.test(make));
  check('nav: ‹ Back is one step (the browser\'s back) on the remix screen and the preview', /onClick=\{\(\) => router\.back\(\)\}/.test(make) && /onClick=\{\(\) => router\.back\(\)\}/.test(prev));
  check('nav: ✕ goes to the hub at the character\'s card, asking once on the preview when unpublished', /const hub = P\.hub\(view\.source\.character\);/.test(make) && /window\.confirm\(w\.leave\)/.test(prev) && /const hub = P\.hub\(v\.character\);/.test(pic) && (await import('../src/lib/character-remix')).flowPaths('challenge').hub('zei') === '/challenge#zei' && /id=\{c\.slug\}/.test(card));
  check('nav: the words are kept for the picture in this tab, and found again going back', /sessionStorage\.setItem\(flowKeys\(from\)\.words, words\)/.test(make) && /setWords\(sessionStorage\.getItem\(k\.words\) \?\? ''\)/.test(make));
  check('nav: Publish replaces the preview with the published picture\'s page, and the remix screen then goes to the hub', /router\.replace\(justPublishedHref\(out\.versionId, P\.picture\)\)/.test(prev) && /markPublished\(d, out\.versionId\)/.test(prev) && /sessionStorage\.getItem\(k\.published\)/.test(make));
  check('nav: no crumb into References on the flow', ![make, prev, pic].some((x) => /\/references\/designs/.test(x)));
  check('the remix screen\'s box is empty and carries the publication line (P1f); "Write your own" is a published box too', /<PublishedTextField id="mk-words" label=\{w\.wordsLabel\} value=\{words\}/.test(make) && /<PublishedTextField id="mk-own-style" label=\{w\.ownStyleLabel\} value=\{ownStyle\}/.test(make) && /maxLength=\{view\.ownStyleMax\}/.test(make) && /wordsPlaceholder: 'Describe what to change'/.test(read('src/lib/challenge/make-wording.ts')));
  check('the remix screen shows the moments only when the server sends them (with the switch on)', /\{momentsOn && \(\s*<section className="mk-moments"/.test(make) && /const momentsOn = view\.moments\.length > 0;/.test(make));
  {
    // Owner, 2026-11-16: under the new picture, before it's published, one line (his words) saying it must be published to be remixed.
    const prev = read('src/components/challenge-preview.tsx');
    const mw = read('src/lib/challenge/make-wording.ts');
    const fig = prev.slice(prev.indexOf('<figure className="mk-figure mk-new">'), prev.indexOf('<div className="mk-panel">'));
    check('the preview: "To remix your remix, publish it first." (the owner\'s words) under the new picture', (await import('../src/lib/challenge/make-wording')).MAKE_WORDING.publishFirst === 'To remix your remix, publish it first.' && /publishFirst: 'To remix your remix, publish it first\.', \/\/ the owner's words/.test(mw) && fig.indexOf('</figcaption>') > 0 && fig.indexOf('{w.publishFirst}') > fig.indexOf('</figcaption>') && /data-slot="publish-first"/.test(fig));
  }
  {
    // Owner, 2026-11-16: the 0-left line only when the day's pictures are used up. A 0 from freeFor (an account without the
    // free count) sends that account's own FREE_WORDING line instead, and the screen shows it in place of Make it.
    const route = read('src/app/api/challenge/make/route.ts');
    const mk = read('src/components/challenge-make.tsx');
    const FR = await import('../src/lib/social/free');
    const MW2 = (await import('../src/lib/challenge/make-wording')).MAKE_WORDING;
    const unlinked = await FR.freeFor(null, -(await import('../src/lib/people')).SOCIAL_PERSON_BASE - 7, { lookUp: false });
    check('0 left: the route sends freeFor\'s own line (notFree) for an account without the free count, never asking Lens or Bluesky', /const free = sql && person !== null && isSocialPerson\(person\) \? await freeFor\(sql, person, \{ lookUp: false \}\)/.test(route) && /const notFree = free && free\.free === false \? free\.error : null;/.test(route) && /capLine, notFree \}/.test(route));
    check('0 left: an unlinked Bluesky or Lens account\'s line is FREE_WORDING.linkNeeded; Lens-not-open has its own', unlinked?.free === false && unlinked.error === FR.FREE_WORDING.linkNeeded && FR.FREE_WORDING.lensNotOpen.length > 0);
    check('0 left: the screen shows notFree first, else "More pictures at {reset}" only for a used-up day, and no Make it either way', /const noneLeft = left === 0 && !notFree;/.test(mk) && /data-slot="not-free"/.test(mk) && /data-slot="none-left"/.test(mk) && /(\{| : )blocked \? \(/.test(mk) && MW2.noneLeft === 'You’ve used all of today’s pictures. More pictures at {reset}.');
  }
  check('the remix screen names the model and its maker, one chip per model the server lists', /data-slot="model-choice"/.test(make) && /\{view\.models\.map\(\(m\) =>/.test(make) && /FLUX\.2 \[klein\] 4B · Black Forest Labs · open/.test((await import('../src/lib/challenge/make-wording')).MAKE_WORDING.modelChip));
  check('no script served to everyone imports the flow\'s words', ![make, prev, pic, read('src/components/challenge-flow-gate.tsx')].some((x) => /challenge\/(make-|picture-|landing-)?wording'/.test(x)));
}

// --- Entries as pictures, in the database (PGlite; no migration: the challenge tables take any element version) -------
{
  const db = new PGlite();
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
  for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort()) await db.exec(read(`supabase/migrations/${f}`));
  await db.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
  const PORT = 54378;
  const server = new PGLiteSocketServer({ db, port: PORT, host: '127.0.0.1' });
  await server.start();
  const url = `postgres://postgres@127.0.0.1:${PORT}/postgres`;
  const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  type Sql = postgres.Sql;
  const S = sql as unknown as Sql;
  const DS = await import('../src/lib/images/designs');
  const pic = (n: number) => ({ url: `https://pictures.example/${n}.jpg`, sha256: String(n).repeat(64).slice(0, 64), recipe: { prompt: 'p', model: 'flux2-klein-4b-edit', endpoint: 'e', host: 'fal.ai', settings: {}, seed: 1, request_id: 'r', cost_usd: 0.003, made_at: new Date().toISOString(), width: 576, height: 768, checks: { prompt: { model: 'g', verdict: 'ok' as const }, host_safety_checker: 'passed' as const }, assist: null } });
  const sheet = (text: string, n: number) => ({ title: '', text, samples: [], views: { front: pic(n) }, by_name: 'x', by_name_source: 'relay' as const, assist: null, role: null, style: null });
  const base = await DS.makeDesign(S as never, { fid: 6786, mode: 'create', kind: 'character', character: DS.bookCharacter('bai')!, body: sheet('Bai base', 1) });
  const otherSheet = await DS.makeDesign(S as never, { fid: 6786, mode: 'create', kind: 'character', character: DS.bookCharacter('bai')!, body: sheet('Bai, not a base', 2) });
  const zeiBase = await DS.makeDesign(S as never, { fid: 6786, mode: 'create', kind: 'character', character: DS.bookCharacter('zei')!, body: sheet('Zei base', 3) });
  const keep = { bases: CHALLENGE.bases, dates: { ...CHALLENGE.dates }, pub: CHALLENGE.public, pictures: CHALLENGE.pictureEntries, entries: CHALLENGE.entries, moments: CHALLENGE.moments };
  // The moments flow, as it was (the switch on, for this part only); the switch-off part follows below.
  CHALLENGE.moments = true;
  CHALLENGE.bases = { ...CHALLENGE.bases, bai: [base.versionId], zei: [zeiBase.versionId] };
  CHALLENGE.dates.opens = new Date(Date.now() - 60_000).toISOString();
  CHALLENGE.dates.closes = new Date(Date.now() + 3_600_000).toISOString();
  CHALLENGE.public = true;
  CHALLENGE.entries = true;
  CHALLENGE.pictureEntries = true;
  await sql`insert into studio.check_decisions (network, account, threshold, passed) values ('farcaster', '500', 'neynar-score>=0.7', true), ('farcaster', '501', 'neynar-score>=0.7', true)`;
  // A picture published as /api/images/publish writes one: recipe (params.challenge), element, version, anchor, links.
  let n = 100;
  async function picture(p: { fid: number; character: string; moment: string; from: string; uses?: string; remixedFrom?: string }) {
    const m = MOMENTS.find((x) => x.id === p.moment);
    const recipeId = randomUUID(), elementId = randomUUID(), versionId = randomUUID();
    const sha = String(++n).padStart(64, '0');
    await sql.begin(async (tx) => {
      await tx`insert into studio.recipes ${tx({ id: recipeId, source: 'in_app', provider: 'fal.ai', model: 'flux2-klein-4b-edit', model_version: 'e', prompt: 'p', params: tx.json({ user_prompt: 'make it', by_name: `p${p.fid}`, anchor: { chapter: m?.chapter ?? 1, start: m?.start ?? 1, end: m?.end ?? 1 }, challenge: { character: p.character, moment: p.moment, scene: m?.scene ?? '', from: p.from, fromKind: p.uses ? 'sheet' : 'picture' } } as never), seed: 1, assist: null, cost_usd: 0.009, created_by_fid: p.fid })}`;
      await tx`insert into studio.elements ${tx({ id: elementId, work_id: 'snowmoon', element_type: 'image', created_by_fid: p.fid })}`;
      await tx`insert into studio.element_versions ${tx({ id: versionId, element_id: elementId, version_no: 1, body: tx.json({ lettering: [] } as never), asset_url: `https://media.example/${sha}.jpg`, asset_sha256: sha, recipe_id: recipeId })}`;
      await tx`insert into studio.anchors ${tx({ version_id: versionId, work_id: 'snowmoon', chapter: m?.chapter ?? 1, start_idx: m?.start ?? 1, end_idx: m?.end ?? 1 })}`;
      if (p.uses) await tx`insert into studio.links ${tx({ from_version_id: versionId, to_version_id: p.uses, kind: 'uses' })}`;
      if (p.remixedFrom) await tx`insert into studio.links ${tx({ from_version_id: versionId, to_version_id: p.remixedFrom, kind: 'remixed_from' })}`;
    });
    const Rec = await import('../src/lib/challenge/record');
    const r = await Rec.recordEligibility(sql, versionId, p.fid);
    return { versionId, elementId, recorded: r };
  }
  const fromBase = await picture({ fid: 500, character: 'bai', moment: 'c4-b129-symbol', from: base.versionId, uses: base.versionId });
  const fromRemix = await picture({ fid: 501, character: 'bai', moment: 'c31-b9-summit', from: fromBase.versionId, remixedFrom: fromBase.versionId });
  const fromNotBase = await picture({ fid: 501, character: 'bai', moment: 'c5-b58-lunch', from: otherSheet.versionId, uses: otherSheet.versionId });
  const scratch = await picture({ fid: 500, character: 'bai', moment: 'c4-b129-symbol', from: base.versionId });
  const badMoment = await picture({ fid: 500, character: 'bai', moment: 'c30-b47-dog', from: base.versionId, uses: base.versionId });
  const wrongBase = await picture({ fid: 500, character: 'bai', moment: 'c7-b49-toast', from: zeiBase.versionId, uses: zeiBase.versionId });
  const P = await import('../src/lib/challenge/pictures');
  const listed = await P.challengePictures(S);
  check('pictures: only valid moments and characters are challenge pictures, newest first', listed.length === 5 && !listed.some((p) => p.versionId === badMoment.versionId) && listed[0].versionId === wrongBase.versionId, listed.map((p) => p.moment).join());
  const counts = await P.picturesCount(S, listed);
  check('a picture from a base counts', counts.get(fromBase.versionId) === true);
  check('a picture remixed from a picture that counts, at another moment, counts', counts.get(fromRemix.versionId) === true);
  check('a picture from a sheet that isn\'t a base doesn\'t count', counts.get(fromNotBase.versionId) === false);
  check('a picture with no line (made from scratch) doesn\'t count', counts.get(scratch.versionId) === false);
  proof('a picture of Bai from Zei\'s base doesn\'t count for Bai', counts.get(wrongBase.versionId) === false);
  check('eligibility is decided once at publish, for counting pictures only', fromBase.recorded === 'stored' && fromRemix.recorded === 'stored' && fromNotBase.recorded === 'not-a-candidate' && scratch.recorded === 'not-a-candidate' && badMoment.recorded === 'not-a-candidate');
  // A sheet remix doesn't count while pictures are the entries (a planted sheet fork must not count).
  const fork = await DS.makeDesign(S as never, { fid: 500, mode: 'fork', kind: 'character', fromVersionId: base.versionId, body: sheet('Bai, a sheet remix', 9) });
  const E = await import('../src/lib/challenge/entries');
  const Rec = await import('../src/lib/challenge/record');
  check('a sheet remix gets no decision and isn\'t a candidate while pictures are the entries', (await Rec.recordEligibility(sql, fork.versionId, 500)) === 'not-a-candidate' && !(await E.windowVersions(S)).some((v) => v.versionId === fork.versionId));
  check('sheets go back to invitation only while pictures are the entries', !(await import('../src/lib/challenge/open-sheets')).challengeSheetsOpen());
  const wv = await E.windowVersions(S);
  check('the window\'s candidates are the pictures, with their moment as title', wv.length === 5 && wv.find((v) => v.versionId === fromBase.versionId)?.title === 'The quarterfinal' && wv.find((v) => v.versionId === fromBase.versionId)?.forked === true);
  check('a candidate picture\'s standing is "candidate" before Submit', (await E.versionStanding(S, fromBase.versionId))?.kind === 'candidate');
  // Submit, option B (the post's address pasted; the route reads it from its network and checks it links here).
  const L = await import('../src/lib/challenge/post-links');
  const post = (id: string, links: string[]) => ({ network: 'farcaster' as const, id: `0x${id.padEnd(40, '0')}`, handle: 'p500', at: new Date().toISOString(), url: `https://farcaster.xyz/p500/0x${id.padEnd(8, '0')}`, links, writer: { fid: 500 } });
  check('Submit B: a post linking to the picture\'s page (/challenge/p/<id>) is accepted as linking to it', L.linksToVersion({ links: [`https://snowmoon.party/challenge/p/${fromBase.versionId}`] }, fromBase.versionId));
  proof('Submit B: a post linking to another picture is refused', !L.linksToVersion({ links: [`https://snowmoon.party/challenge/p/${fromRemix.versionId}`] }, fromBase.versionId));
  const ok = await E.submitEntry(S, 500, fromBase.versionId, post('a1', [`https://snowmoon.party/challenge/p/${fromBase.versionId}`]) as never);
  check('Submit: the picture becomes an entry', ok.ok === true && (await E.versionStanding(S, fromBase.versionId))?.kind === 'entry', JSON.stringify(ok));
  const second = await picture({ fid: 500, character: 'bai', moment: 'c7-b104-final', from: base.versionId, uses: base.versionId });
  const again = await E.submitEntry(S, 500, second.versionId, post('a2', [`https://snowmoon.party/challenge/p/${second.versionId}`]) as never);
  check('one a day, unchanged: a second picture the same Pacific day is refused', again.ok === false && /today/.test((again as { why: string }).why));
  const notMine = await E.submitEntry(S, 501, second.versionId, post('a3', []) as never);
  check('only its maker may submit a picture', notMine.ok === false);
  const st = await E.standing(S);
  check('the entries: Bai has one entrant, the picture by 500', st.entries.length === 1 && st.entries[0].versionId === fromBase.versionId && st.entrants.get('bai') === 1);
  check('entries link to the picture\'s page', E.entryHref(fromBase.versionId) === `/challenge/p/${fromBase.versionId}`);
  // Admin examples (owner, 2026-11-12): an admin's picture, submitted with its post, is shown as an example on its page
  // and on /challenge/entries (newest first among the entries, by when each was made), and is in no count or reward.
  {
    const R = await import('../src/lib/challenge/rules');
    const PVX = await import('../src/lib/challenge/picture-view');
    const marks = async () => Number((await sql<{ n: number }[]>`select count(*)::int as n from studio.challenge_marks`)[0].n);
    const adminPic = await picture({ fid: 6786, character: 'bai', moment: 'c4-b129-symbol', from: base.versionId, uses: base.versionId });
    const s0 = await E.standing(S);
    const before = await PVX.pictureView(S, adminPic.versionId);
    check('admin example: before Submit, its maker is offered Submit as an example (no day count), and it isn\'t marked yet', before?.submit?.example === true && before.submit.done === 'Submitted as an example. It isn’t an entry.' && before.w.thenSubmit === 'Then submit it as an example' && before.w.oneADay === null && before.example === null && before.note !== null);
    const xpost = (id: string, fid: number, v: string) => ({ network: 'farcaster' as const, id: `0x${id.padEnd(40, '0')}`, handle: `p${fid}`, at: new Date().toISOString(), url: `https://farcaster.xyz/p${fid}/0x${id.padEnd(8, '0')}`, links: [`https://snowmoon.party/challenge/p/${v}`], writer: { fid } });
    const m0 = await marks();
    const r = await E.submitEntry(S, 6786, adminPic.versionId, xpost('ad1', 6786, adminPic.versionId) as never);
    check('admin example: an admin\'s Submit goes through and writes no entry row', r.ok === true && (await marks()) === m0, JSON.stringify(r));
    check('admin example: needs its post, like anyone\'s', ((x) => !x.ok && x.why === E.SUBMIT_WORDING.needsPost)(await E.submitEntry(S, 6786, adminPic.versionId, null)));
    check('admin example: each version once', ((x) => !x.ok && x.why === E.SUBMIT_WORDING.already)(await E.submitEntry(S, 6786, adminPic.versionId, xpost('ad2', 6786, adminPic.versionId) as never)));
    const s1 = await E.standing(S);
    check('admin example: listed as an example, never an entry; counts and the equal share unchanged', s1.examples.map((v) => v.versionId).join() === adminPic.versionId && s1.entries.map((v) => v.versionId).join() === s0.entries.map((v) => v.versionId).join() && [...s1.entrants].join() === [...s0.entrants].join() && !R.equalSharePeople(s1.entries).includes(6786));
    const after = await PVX.pictureView(S, adminPic.versionId);
    check('admin example: its page marks it "Admin example" with the ⓘ words, offers no Submit, and lists its post under "Posts"', after?.example?.label === 'Admin example' && after.example.info === 'Not an entry in the challenge.' && after.submit === null && after.badge === null && after.posts.length === 1 && after.posts[0].handle === 'p6786' && after.w.postsHead === 'Posts');
    // A newer entry by someone else: the example sits between the two entries by time, and the counts don't change.
    await sql`insert into studio.check_decisions (network, account, threshold, passed) values ('farcaster', '502', 'neynar-score>=0.7', true)`;
    const newer = await picture({ fid: 502, character: 'bai', moment: 'c4-b129-symbol', from: base.versionId, uses: base.versionId });
    const m1 = await marks();
    const r2 = await E.submitEntry(S, 502, newer.versionId, xpost('b1', 502, newer.versionId) as never);
    check('a non-admin\'s Submit, unchanged: one entry row written', r2.ok === true && (await marks()) === m1 + 1, JSON.stringify(r2));
    const s2 = await E.standing(S);
    const listed = E.entriesWithExamples(s2);
    check('/challenge/entries: the example between the two entries, newest first, marked', listed.map((v) => `${v.versionId}:${v.example}`).join() === [`${newer.versionId}:false`, `${adminPic.versionId}:true`, `${fromBase.versionId}:false`].join(), listed.map((v) => v.versionId).join());
    check('/challenge/entries: the counts are the entries\' alone (Bai: 2 entrants, not 3)', s2.entrants.get('bai') === 2 && s2.entries.length === 2 && R.equalSharePeople(s2.entries).sort().join() === '500,502');
    proof('an example counted (the shown list as the entries) is caught', R.entrantCounts(listed).get('bai') !== s2.entrants.get('bai'));
    proof('an example ordered out of time (appended after the entries) is caught', [...s2.entries, ...s2.examples].map((v) => v.versionId).join() !== listed.map((v) => v.versionId).join());
  }
  // The remix screen's sources: a base, or a challenge picture; nothing else.
  check('sources: a base and a challenge picture can be remixed; a sheet that isn\'t a base, an unknown id and a hidden thing can\'t', (await P.sourceOf(S, base.versionId))?.kind === 'sheet' && (await P.sourceOf(S, fromRemix.versionId))?.kind === 'picture' && (await P.sourceOf(S, otherSheet.versionId)) === null && (await P.sourceOf(S, randomUUID())) === null);
  // The picture's page data.
  const V = await import('../src/lib/challenge/picture-view');
  const pv = await V.pictureView(S, second.versionId);
  check('a picture\'s page: its character and moment with its chapter, and Submit for its maker with the owner\'s post text', pv?.title === 'Bai · The championship final (Ch 7)' && pv.submit?.postText === 'My remix of Bai in “The championship final”, for the Snowmoon Party remix challenge' && pv.w.postTexts.plain === pv.submit?.postText && pv.w.signInLine === 'Sign in with Farcaster, Lens or Bluesky to enter.' && pv.w.thenSubmit === 'Submit your post' && pv.w.oneADay === 'one a day' && pv.submit?.example === undefined && pv.example === null);
  // Share and Remix (owner, 2026-11-16): the page's words, and "Remix" for everyone, its maker included, to its remix screen.
  check('a picture\'s page: "Share", "Remix", the list\'s words and "Submit your post" come with its data', pv?.w.share === 'Share' && pv.w.remix === 'Remix' && pv.w.copy === 'Copy link' && pv.w.copied === 'Link copied.' && JSON.stringify(pv.w.on) === JSON.stringify({ farcaster: 'Post on Farcaster', bluesky: 'Post on Bluesky', lens: 'Post on Lens' }) && pv.w.thenSubmit === 'Submit your post' && !('remixThis' in pv.w) && !('published' in pv.w));
  check('a picture\'s page: "Remix" goes to its remix screen, for everyone (no maker test in the data)', pv?.remixHref === `/challenge/make?from=${second.versionId}` && !/remixHref:[^\n]*byFid/.test(read('src/lib/challenge/picture-view.ts')));
  // The feed (/challenge/remixes) with pictures as the entries: the challenge pictures, newest first, by character,
  // each linking to its page, with the viewer's own Newest / Shuffled order and no count.
  const RV = await import('../src/lib/challenge/remixes-view');
  const feed = await RV.remixesView(S, { character: null, before: null });
  const pics = await P.challengePictures(S);
  check('feed: every challenge picture, newest first, each linking to its page, with the moment as its title', feed.cards.map((c) => c.versionId).join() === pics.map((p) => p.versionId).join() && feed.cards.every((c) => c.href === `/challenge/p/${c.versionId}`) && feed.cards.some((c) => c.title === 'The quarterfinal') && feed.order !== null);
  const zeiFeed = await RV.remixesView(S, { character: 'zei', before: null });
  check('feed: the character filter shows that character\'s pictures only', zeiFeed.cards.length === 0 && (await RV.remixesView(S, { character: 'bai', before: null })).cards.every((c) => c.character === 'bai'));
  check('feed: no sheet remix in it while pictures are the entries', !feed.cards.some((c) => c.versionId === fork.versionId));
  // Current default looks (owner, answer 10): the config's sheet for the other characters in a moment; else the first base.
  const zeiB = await DS.makeDesign(S as never, { fid: 6786, mode: 'create', kind: 'character', character: DS.bookCharacter('zei')!, body: sheet('Zei, look b', 30) });
  CHALLENGE.bases = { ...CHALLENGE.bases, zei: [zeiBase.versionId, zeiB.versionId] };
  check('default look: without a setting, the first base', (await P.defaultLook(S, 'zei', { zei: null }))?.versionId === zeiBase.versionId);
  check('default look: the sheet the config names (look b), not the first base', (await P.defaultLook(S, 'zei', { zei: zeiB.versionId }))?.versionId === zeiB.versionId);
  const zeiFront = await DS.makeDesign(S as never, { fid: 6786, mode: 'create', kind: 'character', character: DS.bookCharacter('zei')!, body: sheet('Zei, current front (not a base)', 31) });
  check('default look: a current front that isn\'t one of the bases can be named (Bai\'s Garance front)', (await P.defaultLook(S, 'zei', { zei: zeiFront.versionId }))?.versionId === zeiFront.versionId);
  proof('default look: an id that is another character\'s sheet is not used', (await P.defaultLook(S, 'zei', { zei: base.versionId }))?.versionId !== base.versionId);
  check('the hub still shuffles every base: the default look sets no order there', /setBases\(c\.bases\.length > 1 \? shuffleFresh\(c\.bases\) : c\.bases\)/.test(read('src/components/challenge-card.tsx')) && !/defaultLook/.test(read('src/lib/challenge/view.ts')));
  // Before the open date (owner, 2026-11-07): on 18 Nov, submitting a picture published on 8 Nov is refused with the
  // owner's line, and its page shows it to its maker; on 8 Nov, Submit says "Entries open …" for every picture.
  {
    Object.assign(CHALLENGE.dates, keep.dates);
    const m = MOMENTS.find((x) => x.characters.includes('bai'))!;
    const recipeId = randomUUID(), elementId = randomUUID(), early = randomUUID();
    const at8 = '2026-11-08T18:00:00Z', d8 = new Date('2026-11-08T20:00:00Z'), d11 = new Date('2026-11-18T20:00:00Z');
    await sql`insert into studio.recipes ${sql({ id: recipeId, source: 'in_app', provider: 'fal.ai', model: 'flux2-klein-4b-edit', model_version: 'e', prompt: 'p', params: sql.json({ user_prompt: 'early', by_name: 'p500', anchor: { chapter: m.chapter, start: m.start, end: m.end }, challenge: { character: 'bai', moment: m.id, scene: m.scene, from: base.versionId, fromKind: 'sheet' } } as never), seed: 1, assist: null, cost_usd: 0.009, created_by_fid: 500, created_at: at8 })}`;
    await sql`insert into studio.elements ${sql({ id: elementId, work_id: 'snowmoon', element_type: 'image', created_by_fid: 500, created_at: at8 })}`;
    await sql`insert into studio.element_versions ${sql({ id: early, element_id: elementId, version_no: 1, body: sql.json({ lettering: [] } as never), asset_url: 'https://media.example/early.jpg', asset_sha256: 'e'.repeat(64), recipe_id: recipeId, created_at: at8 })}`;
    await sql`insert into studio.anchors ${sql({ version_id: early, work_id: 'snowmoon', chapter: m.chapter, start_idx: m.start, end_idx: m.end })}`;
    await sql`insert into studio.links ${sql({ from_version_id: early, to_version_id: base.versionId, kind: 'uses' })}`;
    const E2 = await import('../src/lib/challenge/entries');
    const PV = await import('../src/lib/challenge/picture-view');
    const post = { network: 'farcaster' as const, id: '0x' + 'e'.repeat(40), handle: 'p500', at: d11.toISOString(), url: 'https://farcaster.xyz/p500/0xeeeeeeee', links: [`https://snowmoon.party/challenge/p/${early}`], writer: { fid: 500 } };
    const r11 = await E2.submitEntry(S, 500, early, post, d11);
    const r8 = await E2.submitEntry(S, 500, early, post, d8);
    const v11 = await PV.pictureView(S, early, d11), v8 = await PV.pictureView(S, early, d8);
    const LINE = 'This picture was made before entries opened, so it can’t be entered. Remix it to make a new one.';
    const ok = (a: typeof v11, b: typeof v8) => Boolean(a && b && a.beforeOpen && `${a.beforeOpen.text}${a.beforeOpen.link}${a.beforeOpen.after}` === LINE && a.notYet === null && b.beforeOpen === null && b.notYet === 'Entries open Thu 12 Nov, 00:00 PT.');
    check('before the open date: on 18 Nov, submitting a picture published on 8 Nov is refused with the owner\'s line', !r11.ok && r11.why === LINE, JSON.stringify(r11));
    check('before the open date: on 8 Nov, Submit says "Entries open Thu 12 Nov, 00:00 PT." for a pre-open picture', !r8.ok && r8.why === 'Entries open Thu 12 Nov, 00:00 PT.', JSON.stringify(r8));
    check('before the open date: its page shows its maker the line from the 17th, and "Entries open …" before', ok(v11, v8));
    proof('before the open date: the line missing on the 18th is caught', !ok(v11 && { ...v11, beforeOpen: null }, v8));
    proof('before the open date: the line shown before the 17th is caught', !ok(v11, v8 && { ...v8, beforeOpen: v11!.beforeOpen }));
    CHALLENGE.dates.opens = new Date(Date.now() - 60_000).toISOString();
  }
  // --- The same database with the moments off (owner, 2026-11-08; CHALLENGE.moments as committed) ---------------------
  CHALLENGE.moments = false;
  // Entries open for this section, as during the challenge (written while it was open; since the close, 2026-11-30, the
  // clock alone made its pictures non-entries, and "Remix a character"'s close filter, 2026-12-04, leaves them off its pages).
  CHALLENGE.dates.closes = new Date(Date.now() + 3_600_000).toISOString();
  {
    const styleD = await DS.makeDesign(S as never, { fid: 6786, mode: 'create', kind: 'style', styleName: 'Quiet, warm light', body: { title: 'Quiet, warm light', text: 'Quiet, warm light; soft shadows.', samples: [], views: {}, by_name: 'naaate', by_name_source: 'relay', assist: null, role: null, style: null } as never });
    const styled = await DS.makeDesign(S as never, { fid: 6786, mode: 'create', kind: 'character', character: DS.bookCharacter('bai')!, body: { ...sheet('Bai base, styled', 40), style: { version_id: styleD.versionId, title: 'Quiet, warm light' } } as never });
    CHALLENGE.bases = { ...CHALLENGE.bases, bai: [base.versionId, styled.versionId] };
    const keepCount = CHALLENGE.baseCount;
    CHALLENGE.baseCount = { ...CHALLENGE.baseCount, bai: 2 };
    const plain = await picture({ fid: 501, character: 'bai', moment: '', from: base.versionId, uses: base.versionId });
    const ownRemix = await picture({ fid: 501, character: 'bai', moment: '', from: plain.versionId, remixedFrom: plain.versionId });
    const noLine = await picture({ fid: 501, character: 'bai', moment: '', from: base.versionId });
    const all = await P.challengePictures(S);
    check('moments off: a picture needs no moment to be a challenge picture; one made with a moment (even an old one) still is', all.some((p) => p.versionId === plain.versionId) && all.some((p) => p.versionId === badMoment.versionId) && all.some((p) => p.versionId === second.versionId));
    const cnt = await P.picturesCount(S, all);
    check('moments off: a picture from a base counts, and one remixed from your own picture counts', cnt.get(plain.versionId) === true && cnt.get(ownRemix.versionId) === true && plain.recorded === 'stored' && ownRemix.recorded === 'stored');
    check('moments off: a picture with no line (made from scratch) still doesn\'t count', cnt.get(noLine.versionId) === false && noLine.recorded === 'not-a-candidate');
    proof('moments off: a picture of Bai from Zei\'s base still doesn\'t count for Bai', cnt.get(wrongBase.versionId) === false);
    const pvPlain = await V.pictureView(S, plain.versionId);
    check('moments off: a picture\'s page has no moment: its title is the name, the ready post is the owner\'s "My remix of Bai, for the Snowmoon Party remix challenge"', pvPlain?.title === 'Bai' && pvPlain.w.postTexts.plain === 'My remix of Bai, for the Snowmoon Party remix challenge');
    check('moments off: a visitor\'s share text is "A remix of Bai by @p501, for the Snowmoon Party remix challenge" in Farcaster, without the @ elsewhere', pvPlain?.w.othersTexts.farcaster === 'A remix of Bai by @p501, for the Snowmoon Party remix challenge' && pvPlain.w.othersTexts.plain === 'A remix of Bai by p501, for the Snowmoon Party remix challenge' && pvPlain.w.othersTexts.bluesky === 'A remix of Bai by p501, for the Snowmoon Party remix challenge');
    const pvOld = await V.pictureView(S, second.versionId);
    check('moments off: a picture made with a moment shows no moment (title, ready post, share texts)', pvOld?.title === 'Bai' && !/championship|“/.test(JSON.stringify(pvOld.w.postTexts) + JSON.stringify(pvOld.w.othersTexts) + (pvOld.submit?.postText ?? '')));
    const feedOff = await RV.remixesView(S, { character: null, before: null });
    check('moments off: the feed shows no moment titles', feedOff.cards.every((c) => c.title === ''));
    check('moments off: the entries list shows no moment titles', (await E.windowVersions(S)).every((v) => v.title === ''));
    const VW = await import('../src/lib/challenge/view');
    const cv = await VW.characterView(S, 'bai');
    const baiPics = all.filter((p) => p.character === 'bai').map((p) => p.versionId);
    check('character page: every published picture of Bai, the maker\'s own remix of their own included, newest first, each opening its remix screen', cv !== null && cv.c.remixes.map((r) => r.versionId).join() === baiPics.join() && cv.c.remixes.some((r) => r.versionId === ownRemix.versionId) && cv.c.remixes.every((r) => r.href === `/challenge/make?from=${r.versionId}`));
    check('character page: Bai\'s bases (both, by their tiles)', cv!.c.bases.map((b) => b.versionId).sort().join() === [base.versionId, styled.versionId].sort().join());
    const hub = await VW.challengeView(S);
    check('hub: Bai\'s row has its bases and no remixes', hub.cards.find((x) => x.c.slug === 'bai')!.c.bases.length === 2 && !('remixes' in hub.cards.find((x) => x.c.slug === 'bai')!.c));
    // The reader (owner, 2026-11-08): a challenge picture keeps its anchor in the record, but the reader never lists it;
    // an ordinary picture at the same passage still shows. Both ways, at the moments-off anchor and a moment's passage.
    {
      const D = await import('../src/lib/images/data');
      const ordinary = async (chapter: number, start: number) => {
        const recipeId = randomUUID(), elementId = randomUUID(), versionId = randomUUID();
        const sha = String(++n).padStart(64, '0');
        await sql.begin(async (tx) => {
          await tx`insert into studio.recipes ${tx({ id: recipeId, source: 'in_app', provider: 'fal.ai', model: 'flux2-klein-4b-edit', model_version: 'e', prompt: 'p', params: tx.json({ user_prompt: 'a picture of the passage', by_name: 'p502' } as never), seed: 1, cost_usd: 0.003, created_by_fid: 502 })}`;
          await tx`insert into studio.elements ${tx({ id: elementId, work_id: 'snowmoon', element_type: 'image', created_by_fid: 502 })}`;
          await tx`insert into studio.element_versions ${tx({ id: versionId, element_id: elementId, version_no: 1, body: tx.json({ lettering: [] } as never), asset_url: `https://media.example/${sha}.jpg`, asset_sha256: sha, recipe_id: recipeId })}`;
          await tx`insert into studio.anchors ${tx({ version_id: versionId, work_id: 'snowmoon', chapter, start_idx: start, end_idx: start })}`;
        });
        return versionId;
      };
      const [anc] = await sql<{ chapter: number; start_idx: number }[]>`select chapter, start_idx from studio.anchors where version_id = ${plain.versionId}`;
      const [ancM] = await sql<{ chapter: number; start_idx: number }[]>`select chapter, start_idx from studio.anchors where version_id = ${fromBase.versionId}`;
      const o1 = await ordinary(anc.chapter, anc.start_idx);
      const o2 = await ordinary(ancM.chapter, ancM.start_idx);
      const ch1 = (await D.chapterImages(S, anc.chapter)).map((x) => x.versionId);
      const ch2 = (await D.chapterImages(S, ancM.chapter)).map((x) => x.versionId);
      const challengeIds = (await P.challengePictures(S, { momentsOn: false })).map((x) => x.versionId);
      check('reader: a challenge picture keeps its anchor in the record', Boolean(anc) && Boolean(ancM));
      check('reader: no challenge picture is listed at its passage (the moments-off anchor or a moment\'s); an ordinary picture at the same passage is', ch1.includes(o1) && ch2.includes(o2) && !ch1.some((v) => challengeIds.includes(v)) && !ch2.some((v) => challengeIds.includes(v)), `${ch1.join()} | ${ch2.join()}`);
      check('reader: a challenge picture\'s own page ("How it was made") still finds it', (await D.imageByVersion(S, plain.versionId))?.versionId === plain.versionId);
      proof('reader: a chapter list that keeps challenge pictures is caught', ((await sql`select v.id::text from studio.element_versions v join studio.anchors a on a.version_id = v.id where a.chapter = ${anc.chapter}`).map((r) => String(r.id))).some((v) => challengeIds.includes(v)));
      check('reader: the chapter list leaves challenge pictures out in its query', /not \(x\.params \? 'challenge'\)/.test(read('src/lib/images/data.ts')));
    }
    const srcStyled = await P.sourceOf(S, styled.versionId);
    check('a base made in a published style: the remix screen starts on that style', srcStyled?.styleElement === styleD.elementId);
    const styles = await (await import('../src/lib/challenge/make')).publishedStyles(sql as never);
    check('the published styles: listed with their names and texts', styles.some((x) => x.id === `style:${styleD.elementId}` && x.label === 'Quiet, warm light' && x.text === 'Quiet, warm light; soft shadows.'));
    // The credit chain with a picture hidden mid-line (owner, 2026-11-12): base → plain (501) → mid (502, hidden) → top.
    // The hidden step reads "A hidden picture", with no picture, name or link, and "Started from" says the same.
    {
      await sql`insert into studio.check_decisions (network, account, threshold, passed) values ('farcaster', '502', 'neynar-score>=0.7', true) on conflict do nothing`;
      const mid = await picture({ fid: 502, character: 'bai', moment: '', from: plain.versionId, remixedFrom: plain.versionId });
      const top = await picture({ fid: 501, character: 'bai', moment: '', from: mid.versionId, remixedFrom: mid.versionId });
      const before = await V.pictureView(S, top.versionId);
      const midBefore = before?.chain.find((c) => c.versionId === mid.versionId);
      proof('chain: before it is hidden, the middle picture shows its maker, its picture and its link', midBefore?.label === '@p502' && !!midBefore.thumb && midBefore.href === `/challenge/p/${mid.versionId}` && before?.made.startedFrom === '@p502');
      await sql`update studio.elements set status = 'hidden' where id = ${mid.elementId}`;
      const after = await V.pictureView(S, top.versionId);
      const labels = after?.chain.map((c) => c.label) ?? [];
      const hidden = after?.chain.find((c) => c.versionId === mid.versionId);
      check(
        'chain: a picture hidden mid-line reads "A hidden picture", with no picture, name or link; the rest of the line is unchanged, and "Started from" says "A hidden picture"',
        labels.length === 4 && labels[0].startsWith('Base · ') && labels[1] === '@p501' && labels[2] === 'A hidden picture' && labels[3] === 'This one' &&
          hidden?.thumb === null && hidden?.href === null && hidden?.hidden === true && !JSON.stringify(hidden).includes('p502') &&
          !!after?.chain[1].href && after?.made.startedFrom === 'A hidden picture',
        labels.join(' → '),
      );
      await sql`update studio.elements set status = 'published' where id = ${mid.elementId}`;
    }
    // "See examples" (owner, 2026-11-12): a style's samples are its NEWEST version's, as published.
    const sample = (n: number) => ({ url: `https://media.snowmoon.party/test/sample-${n}.jpg`, sha256: String(n).repeat(64).slice(0, 64), recipe: null });
    const sv1 = await DS.makeDesign(S as never, { fid: 6786, mode: 'create', kind: 'style', styleName: 'Sampled', body: { title: 'Sampled', text: 'Sampled words.', samples: [sample(1)], views: {}, by_name: 'naaate', by_name_source: 'relay', assist: null, role: null, style: null } as never });
    await DS.makeDesign(S as never, { fid: 6786, mode: 'version', kind: 'style', fromVersionId: sv1.versionId, body: { title: 'Sampled', text: 'Sampled words.', samples: [2, 3, 4, 5].map(sample), views: {}, by_name: 'naaate', by_name_source: 'relay', assist: null, role: null, style: null } as never });
    const sampled = (await (await import('../src/lib/challenge/make')).publishedStyles(sql as never)).find((x) => x.elementId === sv1.elementId);
    const sampledEx = (await import('../src/lib/challenge/make')).styleExamples(sampled ? [sampled] : []);
    check('examples (database): a style\'s samples are its newest version\'s, three shown', sampled?.versionNo === 2 && sampled.samples?.length === 4 && sampledEx[0]?.samples.map((x) => x.url.slice(-12)).join() === 'sample-2.jpg,sample-3.jpg,sample-4.jpg', JSON.stringify(sampled?.samples));
    (globalThis as { __styledBase?: string; __styleEl?: string }).__styledBase = styled.versionId;
    (globalThis as { __styledBase?: string; __styleEl?: string }).__styleEl = styleD.elementId;
    (globalThis as { __keepCount?: unknown }).__keepCount = keepCount;
  }
  // The make API (GET): the screen's data for a base; 404 for anything else. POST without a sign-in: 401 (P4a). The app's
  // own connection (db()) is a second one, and PGlite's socket server takes one at a time: this test's closes first.
  await sql.end();
  process.env.STUDIO_DATABASE_URL = url;
  const route = await import('../src/app/api/challenge/make/route');
  const g = await route.GET(new Request(`http://localhost/api/challenge/make?from=${base.versionId}`));
  const gj = (await g.json()) as { moments: unknown[]; source: { kind: string; character: string } };
  // The challenge's styles are an allowlist (CHALLENGE.offeredStyles, "Animated series"; owner, 2026-11-09): "Quiet, warm
  // light" is published on this database but not offered; with "Animated series" unpublished here, the row lists none.
  check('make API, moments off: the screen\'s data for a base (no moments, Bai, a sheet, only the offered styles, and the model)', g.status === 200 && gj.moments.length === 0 && gj.source.character === 'bai' && gj.source.kind === 'sheet' && !(gj as unknown as { styles: { label: string }[] }).styles.some((x) => x.label === 'Quiet, warm light') && (gj as unknown as { styles: unknown[] }).styles.length === 0 && (gj as unknown as { models: { chip: string }[] }).models[0].chip === 'FLUX.2 [klein] 4B · Black Forest Labs · open');
  const gs = (await (await route.GET(new Request(`http://localhost/api/challenge/make?from=${(globalThis as { __styledBase?: string }).__styledBase}`))).json()) as { defaultStyle: string };
  check('make API, moments off: a base in a published style starts on "Same as this picture" (owner, 2026-11-09)', gs.defaultStyle === 'same');
  CHALLENGE.moments = true;
  const gOn = (await (await route.GET(new Request(`http://localhost/api/challenge/make?from=${base.versionId}`))).json()) as { moments: unknown[] };
  check('make API, moments on (kept): fifteen moments', gOn.moments.length === 15);
  CHALLENGE.moments = false;
  check('make API: 404 for a sheet that isn\'t a base', (await route.GET(new Request(`http://localhost/api/challenge/make?from=${otherSheet.versionId}`))).status === 404);
  check('make API: Make it without signing in is refused (401)', (await route.POST(new Request('http://localhost/api/challenge/make', { method: 'POST', body: '{}' }))).status === 401);
  delete process.env.STUDIO_DATABASE_URL;
  // Back as committed.
  CHALLENGE.bases = keep.bases;
  Object.assign(CHALLENGE.dates, keep.dates);
  CHALLENGE.public = keep.pub;
  CHALLENGE.entries = keep.entries;
  CHALLENGE.pictureEntries = keep.pictures;
  CHALLENGE.moments = keep.moments;
  CHALLENGE.baseCount = (globalThis as { __keepCount?: typeof CHALLENGE.baseCount }).__keepCount ?? CHALLENGE.baseCount;
  await (await import('../src/lib/db')).db()?.end();
  await server.stop();
}

// === R3: share first on the published picture's page ==================================================================
{
  const pic = read('src/components/challenge-picture.tsx');
  const sf = read('src/components/challenge-share-first.tsx');
  const at = (x: string) => pic.indexOf(x);
  check('share first: the post buttons come right after the picture, before Submit and before the picture\'s title', at('<ChallengeShareFirst') > at('</figure>') && at('<ChallengeShareFirst') < at('<ChallengeSubmit') && at('<ChallengeShareFirst') < at('<h1 className="mk-title">'));
  // Owner, 2026-11-07: anyone but its maker sees "Remix this", not "Post it", and shares it with words that aren't "My remix".
  // Owner, 2026-11-16: "Share" and "Remix" for everyone, its maker included; the share list under them, with its maker's
  // own words for its maker and the others' words for anyone else; open right after publishing, closed later.
  check('share and remix: one row of "Share" and "Remix" for everyone (no maker-only or visitor-only branch)', /\{known && \(\s*<div className="chp-actions"/.test(pic) && /data-slot="share" aria-expanded=\{shareOpen\} aria-controls="chp-share-list"/.test(pic) && /\{v\.remixHref && \(\s*<Link className="chp-btn" data-slot="remix" href=\{v\.remixHref\}>\s*\{v\.w\.remix\}/.test(pic) && !/known && !mine/.test(pic) && !/v\.w\.published/.test(pic));
  check('share and remix: the list is the post buttons with its maker\'s words for its maker, the others\' for anyone else', /<ChallengeShareFirst path=\{path\} w=\{\{ head: null, texts: mine \? v\.w\.postTexts : v\.w\.othersTexts/.test(pic) && /hidden=\{!shareOpen\}/.test(pic) && /onCast=\{mine \? setCastHash : undefined\}/.test(pic));
  check('share and remix: the list starts closed, and open only when the address carries the one-time mark, which is then removed', /const \[shareOpen, setShareOpen\] = useState\(false\);/.test(pic) && /readJustPublished\(window\.location\.search\)/.test(pic) && /window\.history\.replaceState\(null, '', `\$\{window\.location\.pathname\}\$\{rest\}\$\{window\.location\.hash\}`\)/.test(pic) && !/localStorage|sessionStorage|document\.cookie/.test(pic));
  {
    const JP = await import('../src/lib/challenge/just-published');
    const id = '00000010-0000-4000-8000-000000000004';
    check('just published: publishing goes to the picture\'s page with ?published=1', JP.justPublishedHref(id) === `/challenge/p/${id}?published=1`);
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    const jpOk = (read: typeof JP.readJustPublished) => same(read('?published=1'), { just: true, rest: '' }) && same(read('?a=b&published=1'), { just: true, rest: '?a=b' }) && same(read(''), { just: false, rest: '' }) && same(read('?a=b'), { just: false, rest: '?a=b' });
    check('just published: the mark is read and removed, other parameters kept', jpOk(JP.readJustPublished));
    // The bad versions: every visit read as just published (the list always open), or the mark kept in the address.
    proof('just published: a reader that opens the list on every visit is caught', !jpOk((q) => ({ ...JP.readJustPublished(q), just: true })));
    proof('just published: a reader that keeps the mark in the address is caught', !jpOk((q) => ({ just: JP.readJustPublished(q).just, rest: q })));
  }
  check('Submit: its head only until it is submitted, then Withdraw alone (owner, 2026-11-16)', /before=\{\(submitted\) =>[\s\S]*?!submitted && \(/.test(pic) && /typeof before === 'function' \? before\(done\) : before/.test(read('src/components/challenge-submit.tsx')));
  check('share and remix: Share and Remix come before Submit, and Submit before the picture\'s title', pic.indexOf('data-slot="picture-actions"') < pic.indexOf('<ChallengeSubmit') && pic.indexOf('data-slot="share-list"') < pic.indexOf('<ChallengeSubmit') && pic.indexOf('<ChallengeSubmit') < pic.indexOf('<h1 className="mk-title">'));
  check('share and remix: outlined buttons at least 44px (the design pass), the list\'s buttons outlined too', /\.chp-btn \{[^}]*min-height: var\(--tap\);[^}]*border: 1\.5px solid var\(--ink\);[^}]*background: transparent;/.test(read('src/styles/designs.css')) && /\.chp-share-list \.sf-button \{ border: 1\.5px solid var\(--ink\); background: transparent;/.test(read('src/styles/designs.css')) && /--tap: 44px/.test(read('src/styles/tokens.css')));
  check('share first: Farcaster (composeCast in the app), Bluesky, Lens and Copy link, each its network\'s own compose page', /sdk\.actions\.composeCast\(\{ text: w\.texts\.farcaster, embeds: \[link\] \}\)/.test(sf) && /https:\/\/farcaster\.xyz\/~\/compose/.test(sf) && /https:\/\/bsky\.app\/intent\/compose/.test(sf) && /https:\/\/hey\.xyz\/\?/.test(sf) && /navigator\.clipboard\.writeText\(link\)/.test(sf));
  check('share first: the ready post is shown as it will be filled in (the text and this page\'s link)', /\{w\.texts\.plain\} <span className="sf-link">\{link\}<\/span>/.test(sf) && !/“\{w\.texts\.plain\}”/.test(sf) && /const link = `\$\{origin\}\$\{path\}`/.test(sf));
  check('share first: no script or request of the networks on our page (plain links; P6a)', !/<script|fetch\(/.test(sf));
  check('Submit B on the page: only the address and Submit (the buttons are above), with a cast just made handed to it', /<ChallengeSubmit\s+versionId=\{v\.versionId\}\s+byFid=\{v\.byFid\}\s+words=\{v\.submit\}\s+path=\{path\}\s+compact\s+castHash=\{castHash\}/.test(pic) && /\{!compact && \(/.test(read('src/components/challenge-submit.tsx')));
  check('"Submit your post · one a day", and the owner\'s one line with "Rules" (no other rules text)', /\{v\.w\.thenSubmit\} \{v\.w\.oneADay && <span className="dz-muted">· \{v\.w\.oneADay\}<\/span>\}/.test(pic) && /\{v\.w\.signInLine\} <Link href="\/challenge\/rules">\{v\.w\.rules\}<\/Link>/.test(pic));
  const W = (await import('../src/lib/challenge/picture-wording')).PICTURE_WORDING;
  check('the words: "one a day", the sign-in line as the owner wrote it', W.oneADay === 'one a day' && W.signInLine === 'Sign in with Farcaster, Lens or Bluesky to enter.');
  {
    // The owner's words (2026-11-16), exactly, marked DRAFT, the comment naming him and the coding agent.
    const PP = (await import('../src/lib/challenge/wording')).CHALLENGE_WORDING.picturePage;
    const src = read('src/lib/challenge/wording.ts');
    const note = src.slice(src.lastIndexOf('/**', src.indexOf('picturePage: {')), src.indexOf('picturePage: {'));
    check('share and remix: the owner\'s words exactly ("Remix", "Share", "Post on Farcaster", "Post on Bluesky", "Post on Lens", "Copy link", "Submit your post")', JSON.stringify(PP) === JSON.stringify({ remix: 'Remix', share: 'Share', postOn: { farcaster: 'Post on Farcaster', bluesky: 'Post on Bluesky', lens: 'Post on Lens' }, copy: 'Copy link', submitHead: 'Submit your post' }));
    check('share and remix: the words are marked DRAFT, with the owner (2026-11-16) and the coding agent (Claude, a closed model by Anthropic) named', /DRAFT/.test(note) && /owner, 2026-11-16/.test(note) && /coding agent \(Claude, a closed model by Anthropic\)/.test(note.replace(/\s*\n\s*\*\s*/g, ' ')));
    check('share and remix: the page gets the words from the server (no wording import in its script)', !/challenge\/wording'/.test(pic));
  }
  check('the ready post is the owner\'s text exactly (2026-11-07: with the moment; with none, the line of 2026-11-06)', W.postText('Bai', 'The quarterfinal') === 'My remix of Bai in “The quarterfinal”, for the Snowmoon Party remix challenge' && W.postText('Bai', null) === 'My remix of Bai, for the Snowmoon Party remix challenge');
  check('no script served to everyone imports the share words', !/challenge\/(picture-)?wording'/.test(sf + pic));
}

// === Launch: Midjourney on the model list, the label on the page, the unpublished style ===============================
{
  const models = (JSON.parse(read('config/models.json')) as { models: { id: string; open_weights?: boolean; maker?: string; offered?: boolean; license_line?: string }[] }).models;
  const mj = models.find((m) => m.id === 'midjourney');
  check('models: Midjourney is listed as a closed model by Midjourney, with its licence line', mj?.open_weights === false && mj.maker === 'Midjourney' && Boolean(mj.license_line));
  check('models: Midjourney is never offered (offered: false; not the site\'s image or edit model)', mj?.offered === false && IMAGES_IDS.every((id) => id !== 'midjourney'));
  const named = walk('src').filter((f) => /['"`]midjourney['"`]/i.test(read(f)));
  check('models: no page, API or picker on the site names Midjourney as a model to use', named.length === 0, named.join());
  const { howMade, recipeLabel, unpublishedStyle } = await import('../src/lib/images/recipe-lines');
  const LABEL = "Made with Midjourney, a closed model by Midjourney, outside the site · recipe reported by its maker; it can't be re-run exactly";
  const r = { model: 'midjourney', endpoint: 'Midjourney v7, outside the site', host: 'Midjourney (outside the site)', settings: { label: LABEL }, seed: null, request_id: null, cost_usd: 0, made_at: '2026-11-05T00:00:00Z', checks: null };
  const line = howMade(r, 'a'.repeat(64), null, true).map((x) => x.text).join('');
  check('the recipe line shows the approved Midjourney label word for word, after the model line, with "a closed model by Midjourney"', line.includes(`${LABEL}.`) && line.indexOf(LABEL) > line.indexOf('a closed model by Midjourney') && recipeLabel(r) === LABEL);
  proof('a recipe without the label shows none', !howMade({ ...r, settings: {} }, 'a'.repeat(64), null, true).map((x) => x.text).join('').includes('Made with Midjourney'));
  check('a style that isn\'t published: the recipe line says so, and links nowhere', /isn’t published as a style on the site/.test(howMade({ ...r, style: { title: 'Animated series', version_id: 'not published as a style on the site (…)' } }, 'a'.repeat(64), null, true).map((x) => x.text).join('')) && unpublishedStyle({ style: { title: 'Mood', version_id: '712ca63f-de6e-46bf-b3ad-7007b1120e16' } }) === null);
  check('the sheet page shows the recipe line (howMade) and links a style only from body.style', /howMade\(p\.recipe,/.test(read('src/app/references/designs/[id]/page.tsx')) && /\{!style && body\.style && \(/.test(read('src/app/references/designs/[id]/page.tsx')));
}

// --- The rules intro (owner, 2026-11-08, the simpler challenge), exactly, tied to CHALLENGE.dates ---------------------
{
  const W = (await import('../src/lib/challenge/wording')).CHALLENGE_WORDING;
  const R = await import('../src/lib/challenge/rules');
  // The owner's words, exactly; "12 to 29 November" is his literal (2026-11-09), and the page builds it from CHALLENGE.dates, so the
  // two can't drift: if the dates move, this check fails until the owner's line is moved with them.
  // Lord Ephelion joined on 2026-11-11 (owner): the list of names comes from CHALLENGE.characters, so he is named last.
  const INTRO = 'From 12 to 29 November, make your own picture of Zei, Gladias, Bai, Seila, Deluin, Mu or Lord Ephelion: start from one of their pictures, change what you like, pick a style and a model, and publish it. To enter, post it on Farcaster, Lens or Bluesky and submit the post. Your picture gets its own page, credited back to what you built on.';
  check('rules intro: the owner\'s words, exactly (moments off)', CHALLENGE.pictureEntries && !CHALLENGE.moments && W.intro() === INTRO, W.intro());
  check('rules intro: its "12 to 29 November" is CHALLENGE.dates (opens 12 Nov 00:00 PT, the last minute 29 Nov 23:59 PT)', R.windowText() === '12 to 29 November' && R.pacificWallTime(CHALLENGE.dates.opens) === '2026-11-12 00:00' && R.pacificWallTime(new Date(Date.parse(CHALLENGE.dates.closes) - 60_000).toISOString()) === '2026-11-29 23:59' && INTRO.includes(`From ${R.windowText()},`));
  {
    const keep = { ...CHALLENGE.dates };
    CHALLENGE.dates.closes = '2026-12-01T08:00:00Z';
    proof('rules intro: dates that move away from the owner\'s "12 to 29 November" are caught', W.intro() !== INTRO);
    Object.assign(CHALLENGE.dates, keep);
  }
  check('rules: no moment in the intro or the rules', !/moment/i.test(W.intro() + W.rules().join(' ')));
  {
    // The home's notes (owner, 2026-11-11): each character's home only where the book states it, its quote word for word
    // in its block (content/snowmoon/text), the place part of the quote; Deluin's is Redshire; none for Bai, Seila or Mu.
    const { HOMES } = await import('../src/lib/challenge/homes');
    const block = (id: string) => {
      const [c, b] = id.slice(1).split('-b').map(Number);
      const ch = JSON.parse(read(`content/snowmoon/text/chapter-${c}.json`)) as { blocks: { idx: number; content: string }[] };
      return (ch.blocks.find((x) => x.idx === b)?.content ?? '').replace(/<[^>]+>/g, '');
    };
    const homesOk = (H: typeof HOMES) => Object.values(H).every((h) => block(h.block).includes(h.quote) && h.quote.includes(h.place));
    check('home notes: each quote is the book\'s words in its block, and the place is part of it; Deluin is Redshire (c14-b31); Bai, Seila and Mu have none', homesOk(HOMES) && HOMES.deluin?.place === 'Redshire' && HOMES.deluin.block === 'c14-b31' && !HOMES.bai && !HOMES.seila && !HOMES.mu);
    check('home notes: planted, a note not in its block (Deluin from the United Cities) fails', !homesOk({ ...HOMES, deluin: { place: 'United Cities', block: 'c14-b31', quote: 'Deluin from the United Cities' } }));
  }
  check('rules: says new starting pictures and characters may be added during the challenge (owner, 2026-11-11), right after which pictures count', W.rules()[1] === 'New starting pictures and characters may be added during the challenge.' && /Only remixes count/.test(W.rules()[0]));
  // Owner, 2026-11-12: much shorter rules; posts anywhere, including X, but the one you submit is on Farcaster, Lens or Bluesky.
  check('rules: six lines (withdrawing and the score figure kept), then the admins line with no names (owner, 2026-11-12; examples wording, admin examples)', W.rules().length === 6 && W.rules().some((r) => r.includes('withdraw a submission')) && W.rules().some((r) => r.includes('Neynar score of at least')) && W.adminsLine === 'Admins can share examples too, but theirs aren’t entries.' && !/@garance|owner/.test(W.adminsLine));
  check('rules: share anywhere, including X; the submitted post on Farcaster, Lens or Bluesky (owner, 2026-11-12)', W.rules().includes('Share your picture anywhere, including X. The post you submit must be on Farcaster, Lens or Bluesky, because that’s where the site can check it’s yours.'));
  {
    const LWm = (await import('../src/lib/challenge/landing-wording')).LANDING_WORDING;
    check('home: card 1 is the owner\'s whole-entry line, with no prize claim until the rewards are in the rules (owner, 2026-11-12)', LWm.home.ways[0].body === 'Remix a character: pick one, describe your change, publish, then post it and submit your post. That’s a full entry. You can stop here.' && !/prize/i.test(LWm.home.ways.map((x) => x.body).join(' ')));
  }
  check('rules: no "no prize for now" (owner, 2026-11-12: the prize line waits for his rewards decision)', !/no prize/i.test([W.next(), ...W.rules()].join(' ')));
  const RV = await import('../src/lib/challenge/rules-view');
  const rv = await RV.rulesView(null);
  {
    // The poster as /challenge's link preview while entries are open (owner, 2026-11-12): served files, recipe beside them.
    const { createHash } = await import('node:crypto');
    const fs = await import('node:fs');
    const { POSTER } = await import('../src/lib/challenge/poster');
    const rec = JSON.parse(fs.readFileSync('public/challenge/poster-recipe.json', 'utf8')) as { model: { id: string; maker: string; closed: boolean }; prompt: string; references: { version_id: string; url: string }[]; cost_usd: number; files: Record<string, { sha256: string }> };
    const sha = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
    check('poster: both files are served from public/challenge/ and match their recipe\'s sha256', [POSTER.embed, POSTER.og].every((u) => rec.files[u.split('/').pop()!]?.sha256 === sha(`public${u}`)));
    check('poster: its recipe names the model and maker, the prompt, the seven default bases and the cost', rec.model.id === 'openai/gpt-image-2.5-sunburst' && rec.model.maker === 'OpenAI' && rec.model.closed && rec.prompt.length > 100 && rec.references.length === 7 && rec.references.map((r) => r.version_id).join() === CHALLENGE.characters.map((c) => CHALLENGE.defaultLooks[c]).join() && rec.cost_usd > 0);
    const page = fs.readFileSync('src/app/challenge/page.tsx', 'utf8');
    check('poster: /challenge uses it only while entries are open (phase() === \'open\'), the site card otherwise', /const open = phase\(\) === 'open'/.test(page) && /open \? `\$\{appUrl\(\)\}\$\{POSTER\.embed\}` : `\$\{appUrl\(\)\}\/embed\.png`/.test(page) && /summary_large_image/.test(page));
    check('poster: its alt says AI-generated, without "not by the author"', /AI-generated/.test(POSTER.alt) && !/not by the author/i.test(POSTER.alt));
  }
  check('rules page: no "Draft wording" mark on the page or the intro', rv.draft === null && rv.introDraft === null);
}

if (failures.length) {
  console.error(`CHALLENGE MOMENTS TESTS FAILED (${failures.length}):\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`challenge moments: ${passed} checks pass`);
