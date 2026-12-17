/**
 * "Remix a character" and the menu (owner, 2026-12-04; branch menu-ephelion-remix). No database, no network: the menu's
 * items, the tool's addresses, and the source of the pages and APIs it reuses. Each rule is also proven to fail on a
 * planted violation ("proof: …").
 *
 *   npx tsx --conditions=react-server scripts/test-character-remix.ts
 */
import { readFileSync } from 'node:fs';
import { CHALLENGE, VOICE } from '../src/lib/config';
import { navItems, challengeItem } from '../src/lib/nav';
import { CHARACTER_REMIX, flowPaths } from '../src/lib/character-remix';
import { madeAfterClose } from '../src/lib/challenge/rules';

let pass = 0;
let fail = 0;
const check = (name: string, ok: boolean) => {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
};
const proof = (name: string, caught: boolean) => check(`proof: ${name}`, caught);
const read = (p: string) => readFileSync(p, 'utf8');

// 1. The menu.
const before = new Date(Date.parse(VOICE.closes) - 1000);
const after = new Date(Date.parse(VOICE.closes));
const menuOk = (items: ReturnType<typeof navItems>, at: Date) => {
  const c = items.find((i) => i.key === 'challenge');
  return at < new Date(VOICE.closes) ? c?.label === 'Voice Lord Ephelion' && c.href === '/ephelion' && c.meta === 'Until 11 Dec' : c?.label === 'Challenges' && c.href === '/challenges' && !c.meta;
};
check('menu: "Voice Lord Ephelion" → /ephelion, "Until 11 Dec" beside it, before Part A closes', menuOk(navItems(1, 0, before), before));
// First in the menu, above everything else, in both states (owner, 2026-12-06); the rest in the same order as before.
const keys = (at: Date) => navItems(1, 0, at).map((i) => i.key).join(',');
check('menu: the challenge item is first in both states, and the rest keep their order', [before, after].every((t) => keys(t) === ['challenge', ...navItems(1, 0, t).filter((i) => i.key !== 'challenge').map((i) => i.key)].join(',') && navItems(1, 0, t)[0].key === 'challenge') && /^made,(adaptations,)?book,pictures,minpentai,assistant$/.test(keys(before).split(',').slice(1).join(',')));
check('menu: "Challenges" → /challenges from the close, once Part B is closed too', menuOk(navItems(1, 0, after, { partB: false }), after));
// While Part B is open (Nate, 2026-12-13): a "Challenges" heading over "Storyboard Lord Ephelion" and "Past challenges".
const openB = navItems(1, 0, after, { partB: true }).find((i) => i.key === 'challenge');
check('menu: while Part B is open, a "Challenges" heading over Storyboard Lord Ephelion (/storyboard/part-b) and Past challenges (/challenges)', openB?.label === 'Challenges' && JSON.stringify(openB?.children?.map((c) => [c.label, c.href])) === JSON.stringify([['Storyboard Lord Ephelion', '/storyboard/part-b'], ['Past challenges', '/challenges']]));
proof('a menu with Part B open but no heading is caught', !(menuOk(navItems(1, 0, after, { partB: true }), after) && !openB?.children));
check('menu: the date beside it is written from VOICE.closes', challengeItem(new Date(Date.parse('2026-12-01T00:00:00Z'))).meta === 'Until 11 Dec');
proof('a menu still saying "Remix challenge" is caught', !menuOk([{ key: 'challenge', label: 'Remix challenge', href: '/challenge' }], before));
check('menu: no "Remix challenge" item, before or after', [before, after].every((t) => !navItems(1, 0, t).some((i) => i.label === 'Remix challenge' || i.href === '/challenge')));
const refs = navItems(1, 0).find((i) => i.key === 'pictures');
const remixItem = refs?.children?.find((c) => c.key === 'remix-a-character');
check('menu: "Remix a character" under References, at an address under /references', remixItem?.label === 'Remix a character' && remixItem.href === CHARACTER_REMIX.base && CHARACTER_REMIX.base.startsWith('/references/'));
check('menu: References keeps its own page (Browse, no "Trial" since the audit, 2026-12-17) as its first item', refs?.children?.[0]?.href === '/references' && !refs.children[0].meta);
const plain = (items: ReturnType<typeof navItems>) => items.flatMap((i) => [i, ...(i.children ?? [])]).some((i) => i.label === 'Remix' || i.href === '/remix' || i.href.startsWith('/remix/'));
check('menu: never plain "Remix", never /remix (the storyboard remix)', !plain(navItems(1, 0)));
proof('a plain "Remix" item is caught', plain([{ key: 'x', label: 'Remix', href: CHARACTER_REMIX.base }]));
check('menu: the challenge item comes first (owner, 2026-12-06; it was last before)', navItems(1, 0)[0]?.key === 'challenge');

// 2. The tool's addresses.
const S = flowPaths('standing');
const C = flowPaths('challenge');
check('addresses: the tool lives under /references/remix-a-character', [S.make('v'), S.preview('d'), S.picture('p'), S.hub('zei')].every((x) => x.startsWith('/references/remix-a-character')));
check('addresses: the challenge\'s stay as they were', C.make('v') === '/challenge/make?from=v' && C.preview('d') === '/challenge/make/d' && C.picture('p') === '/challenge/p/p' && C.hub('zei') === '/challenge#zei');
check('after the close: a picture made then is the tool\'s; one made before, the challenge\'s', madeAfterClose(CHALLENGE.dates.closes) && !madeAfterClose(new Date(Date.parse(CHALLENGE.dates.closes) - 1)));

// 3. The reused screen: same API, same limits and checks; its own addresses; no entry or submit step.
const route = read('src/app/api/challenge/make/route.ts');
check('API: open after the close only through the tool\'s switch', /const makingOpen = \(now: Date = new Date\(\)\) => phase\(now\) !== 'closed' \|\| CHARACTER_REMIX\.open;/.test(route));
check('API: the checks stay (consent, the Generate gate, paidPicture with the prompt check, one character per picture)', /hasConsented\(fid\)/.test(route) && /mayGenerate\(sql, fid\)/.test(route) && /paidPicture\(sql, fid, request,/.test(route) && /checkText: prompt/.test(route) && /oneCharacterProblem\(r\.words, src\.character\)/.test(route));
const make = read('src/components/challenge-make.tsx');
const preview = read('src/components/challenge-preview.tsx');
const picture = read('src/components/challenge-picture.tsx');
const noHardPaths = (src: string) => !/[`'"]\/challenge\/(make|p)\//.test(src.replace(/^\s*(\*|\/\/).*$/gm, ''));
check('screen, preview and picture page: every address comes from flowPaths, none written in', noHardPaths(make) && noHardPaths(preview) && /flowPaths\(flow\)/.test(make) && /flowPaths\(flow\)/.test(preview) && /flowPaths\(flow\)/.test(picture));
proof('a written-in /challenge/make/ address is caught', !noHardPaths(make.replace('router.push(P.preview(draft.id));', 'router.push(`/challenge/make/${draft.id}`);')));
const pv = read('src/lib/challenge/picture-view.ts');
check('picture page data: no Submit, posts, notes or "before open" for the tool', /const open = challengeOpenNow\(now\) && !standing;/.test(pv) && /CHALLENGE\.posts && !standing/.test(pv) && /note: standing \? null/.test(pv) && /notYet: !standing &&/.test(pv) && /beforeOpen: !standing &&/.test(pv));
check('picture page: no rules, sign-in-to-enter or "every entry" for the tool', /\{!signedIn && !standing && \(/.test(picture) && /\{!standing && \(\s*<>\s*<Link href="\/challenge\/entries">/.test(picture));
const PW = (await import('../src/lib/challenge/picture-wording')).PICTURE_WORDING;
const noChallenge = (t: string) => !/challenge|contest|entry|submit/i.test(t);
check('share texts for the tool say nothing of the challenge', noChallenge(PW.standingPostText('Zei')) && noChallenge(PW.standingOthersText('Zei', '@a')));
proof('a share text naming the challenge is caught', !noChallenge(PW.postText('Zei', null)));
const sv = await import('../src/lib/challenge/standing-view');
check('the tool\'s page words say nothing of the challenge', Object.values(sv.STANDING_WORDING).every((x) => noChallenge(typeof x === 'function' ? (x as (n: string) => string)('Zei') : String(x))));

// 4. The challenge's pages keep the challenge's pictures; each picture page sends to the other.
check('the challenge\'s character page and feed list pictures made before the close only', /challengePictures\(sql, \{ until: CHALLENGE\.dates\.closes \}\)/.test(read('src/lib/challenge/view.ts')) && /challengePictures\(sql, \{ until: CHALLENGE\.dates\.closes \}\)/.test(read('src/lib/challenge/remixes-view.ts')));
check('/challenge/p/<id> sends a picture made after the close to the tool\'s page', /if \(p && madeAfterClose\(p\.createdAt\)\) redirect\(flowPaths\('standing'\)\.picture\(p\.versionId\)\);/.test(read('src/app/challenge/p/[id]/page.tsx')));
check('the tool\'s page sends a picture made before the close to its challenge page', /if \(v && !v\.after\) redirect\(flowPaths\('challenge'\)\.picture\(v\.versionId\)\);/.test(read('src/app/references/remix-a-character/p/[id]/page.tsx')));
check('/challenge/make and its preview send to the tool after the close', /phase\(\) === 'closed' && CHARACTER_REMIX\.open/.test(read('src/app/challenge/make/page.tsx')) && /phase\(\) === 'closed' && CHARACTER_REMIX\.open/.test(read('src/app/challenge/make/[draft]/page.tsx')));
check('/challenge after the close: no ways to take part, and the closed line', /ways: \(ph === 'closed' \? \[\] : H\.ways\)/.test(read('src/lib/challenge/view.ts')) && /data-slot="closed"/.test(read('src/components/challenge-body.tsx')));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
