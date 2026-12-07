/**
 * The menu's "Working groups" item (Nate, 2026-12-06): last, shown only to a person signed in on the website who is a
 * member of a group; signed-out visitors and non-members see nothing and nothing hints it exists; never inside the
 * Farcaster mini app; the server keeps refusing everyone who isn't a member. Fails (exit 1) on any problem.
 *
 *   npm run test:menu-groups                                    the rules and the server's answers (no server needed)
 *   npm run test:menu-groups -- --url=http://127.0.0.1:3089     also in a real browser, against a LOCAL build started
 *                                                               with this IMAGES_TICKET_SECRET (refuses any other URL)
 */
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

process.env.IMAGES_TICKET_SECRET ||= 'local-test-only-not-a-real-secret-0123456789';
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
const { groupsAskable } = await import('../src/lib/groups/menu-rule');
const { WORKING_GROUPS } = await import('../src/lib/config');
const MEMBER = WORKING_GROUPS.groups[0].members.find((m) => m !== WORKING_GROUPS.groups[0].lead)!, STRANGER = 4242;

// The rules.
const keys = (o?: { groups?: boolean }) => navItems(1, 0, undefined, o).map((i) => i.key);
check('N1 without membership there is no "Working groups" item at all', !keys().includes('groups') && !keys({ groups: false }).includes('groups'));
const withIt = navItems(1, 0, undefined, { groups: true });
check('N2 for a member it is last, "Working groups" → /groups', withIt[withIt.length - 1]?.key === 'groups' && withIt[withIt.length - 1]?.label === 'Working groups' && withIt[withIt.length - 1]?.href === '/groups');
check('N3 everything else keeps its order', JSON.stringify(keys()) === JSON.stringify(keys({ groups: true }).slice(0, -1)));
check('N4 asked only when signed in on the website: not while loading, signed out, or inside the Farcaster mini app',
  groupsAskable({ kind: 'loading' }) === null && groupsAskable({ kind: 'signed-out', inApp: false }) === null && groupsAskable({ kind: 'signed-out', inApp: true }) === null
  && groupsAskable({ kind: 'signed-in', fid: MEMBER, username: null, via: 'farcaster-app' }) === null && groupsAskable({ kind: 'signed-in', fid: MEMBER, username: null, via: 'website' }) === MEMBER);
const menuSrc = read('src/lib/groups/menu.ts') + read('src/lib/groups/menu-rule.ts'), shell = read('src/components/app-shell.tsx');
check('N5 the member list never ships to a browser for this: the menu asks the server, and imports no config', /fetch\('\/api\/groups'/.test(menuSrc) && !/config/.test(menuSrc.replace(/\/\*[\s\S]*?\*\//g, '')));
check('N8 every answer\'s body is read, a 401\'s too (an unread body keeps the request open and the page never settles)', /await r\.json\(\)\.catch/.test(menuSrc));
check('N7 asking never signs anyone out: a plain fetch with the website token, not authFetch (which signs out on a 401)', !/authFetch/.test(menuSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')) && /webSessionToken\(\)/.test(menuSrc));
check('N6 the shell passes the answer to both the phone menu and the desktop rail (one item list)', /const showGroups = useGroupsItem\(auth\)/.test(shell) && /navItems\(last, adaptations, undefined, \{ groups: showGroups \}\)/.test(shell));

// The server's answers (unchanged): signed out 401, a non-member no groups, a member theirs.
const sign = (fid: number) => {
  const k = createHmac('sha256', process.env.IMAGES_TICKET_SECRET!).update('farcaster:session').digest();
  const b = Buffer.from(JSON.stringify({ sub: fid, at: Date.now(), exp: Math.floor(Date.now() / 1000 + 3600) })).toString('base64url');
  return `f1.${b}.${createHmac('sha256', k).update(b).digest('base64url')}`;
};
const route = await import('../src/app/api/groups/route');
const ask = async (fid: number | null) => {
  const r = await route.GET(new Request('http://localhost/api/groups', { headers: fid ? { authorization: `Bearer ${sign(fid)}` } : {} }));
  return { status: r.status, groups: r.status === 200 ? ((await r.json()) as { groups: { key: string }[] }).groups : null };
};
const out = await ask(null), stranger = await ask(STRANGER), member = await ask(MEMBER);
check('S1 signed out: 401, as before', out.status === 401);
check('S2 signed in, in no group: an empty list (so no item)', stranger.status === 200 && stranger.groups?.length === 0);
check('S3 a member: their group', member.status === 200 && member.groups?.[0]?.key === 'ep1');

// In a real browser, against a local build.
const url = process.argv.find((a) => a.startsWith('--url='))?.split('=')[1];
if (url) {
  const host = new URL(url).hostname;
  if (host !== '127.0.0.1' && host !== 'localhost') { console.log('REFUSED: --url must be a local build (it signs people in with a test secret)'); process.exit(2); }
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch();
  const session = (fid: number) => JSON.stringify({ token: sign(fid), fid, username: null, nameProof: null, exp: Math.floor(Date.now() / 1000 + 3600) });
  // A made-up sign-in (as check:ui's stage uses): the server answers 401; no item, and the page stays signed in.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const fake = `a.${Buffer.from(JSON.stringify({ sub: MEMBER, exp })).toString('base64url')}.c`;
    await ctx.addInitScript((s) => localStorage.setItem('snowmoon.signin', s), JSON.stringify({ token: fake, fid: MEMBER, username: null, nameProof: null, exp }));
    const page = await ctx.newPage();
    const settled = await page.goto(`${url}/glossary`, { waitUntil: 'networkidle', timeout: 30000 }).then(() => true, () => false);
    await page.waitForTimeout(800);
    // (Other parts of the site, such as the assistant's status, sign a made-up session out on their own 401; the menu
    // never does: N7.)
    check('B a made-up sign-in: the page settles (the menu\'s request closes) and shows no item', settled && !(await page.content()).includes('Working groups'));
    await ctx.close();
  }
  for (const [who, fid] of [['signed out', null], ['a non-member', STRANGER], ['a member', MEMBER]] as const) {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      if (fid) await ctx.addInitScript((s) => localStorage.setItem('snowmoon.signin', s), session(fid));
      const page = await ctx.newPage();
      const asked: string[] = [];
      page.on('request', (r) => { if (new URL(r.url()).pathname === '/api/groups') asked.push(r.url()); });
      await page.goto(`${url}/glossary`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      if (w === 390) { await page.getByRole('button', { name: 'Menu' }).click(); await page.waitForTimeout(400); }
      const nav = w === 390 ? page.getByRole('dialog') : page.locator('aside.rail');
      const labels = (await nav.locator('ul.nav-list > li').allInnerTexts()).map((t) => t.trim().split('\n')[0]).filter(Boolean);
      const has = labels.includes('Working groups');
      const body = (await page.content()).includes('Working groups');
      if (who === 'a member') check(`B ${who} @${w}: "Working groups" is in the menu, last, and opens /groups`, has && labels[labels.length - 1] === 'Working groups' && (await nav.getByRole('link', { name: 'Working groups' }).getAttribute('href')) === '/groups', labels.slice(-3).join(' | '));
      else check(`B ${who} @${w}: no "Working groups" anywhere on the page`, !has && !body);
      if (who === 'signed out') check(`B ${who} @${w}: no membership question is sent`, asked.length === 0, asked.join(', '));
      await ctx.close();
    }
  }
  await browser.close();
} else console.log('note: no --url, so the browser part was not run');

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
process.exit(0);
