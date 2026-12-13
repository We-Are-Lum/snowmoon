/**
 * X posts from Discord, after a deploy (branch x-posts; plan docs/proposals/x-posts.md, go-live checklist
 * docs/proposals/x-posts-go-live.md). Read-only: it sends no valid Discord request (it has no key that could sign one),
 * writes nothing, posts nothing and calls neither Discord nor X.
 *
 *   npm run check:x-posts-live -- --url=https://snowmoon.party   (the target is always named; none is assumed)
 *   add --cards=off when the deploy should have X_POSTS.cards off (then the route answers 404 instead of 401)
 *
 * - The Discord route refuses, with 401 and nothing else, a request with no signature, a forged signature, a signature
 *   in the wrong shape, and one signed more than 5 minutes ago (with cards on); answers 404 with cards off.
 * - It is never cached, and only answers POST.
 * - /admin/x-posts and GET /api/admin/x-posts answer 404 signed out, never cached; Register commands answers 401 signed
 *   out.
 * - The picture link (release 3) answers 404, with no picture, for a made-up card, a wrong signature or none.
 * - /api/version answers, so the report can name the commit it checked.
 */
import { requireTarget } from './lib/target';

const BASE = requireTarget('check:x-posts-live');
const arg = (name: string) => process.argv.slice(2).find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const cardsOn = arg('cards') !== 'off';

let failures = 0;
const ok = (pass: boolean, what: string, detail = '') => {
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${what}${!pass && detail ? ` (${detail})` : ''}`);
  if (!pass) failures++;
};

const version = await fetch(`${BASE}/api/version`, { cache: 'no-store' }).then(async (r) => (r.ok ? JSON.stringify(await r.json()) : `HTTP ${r.status}`), (e) => String(e));
console.log(`target ${BASE}, version ${version}`);

const route = `${BASE}/api/discord/interactions`;
const ping = JSON.stringify({ type: 1 });
const now = String(Math.floor(Date.now() / 1000));
const post = (headers: Record<string, string>) => fetch(route, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: ping, redirect: 'manual' });
const want = cardsOn ? 401 : 404;
const cases: [string, Record<string, string>][] = [
  ['no signature', {}],
  ['a forged signature (right shape, wrong key)', { 'x-signature-ed25519': 'ab'.repeat(64), 'x-signature-timestamp': now }],
  ['a signature in the wrong shape', { 'x-signature-ed25519': 'not-hex', 'x-signature-timestamp': now }],
  ['a timestamp an hour old', { 'x-signature-ed25519': 'ab'.repeat(64), 'x-signature-timestamp': String(Number(now) - 3600) }],
];
for (const [what, headers] of cases) {
  const r = await post(headers);
  const text = await r.text();
  ok(r.status === want, `Discord route, ${what}: ${want}`, `got ${r.status}`);
  if (cardsOn) ok(/invalid request signature/.test(text) && !/"type"\s*:\s*1/.test(text), `Discord route, ${what}: says only "invalid request signature", never answers the PING`, text.slice(0, 120));
  ok(/no-store/.test(r.headers.get('cache-control') ?? ''), `Discord route, ${what}: never cached`, r.headers.get('cache-control') ?? 'none');
}
const get = await fetch(route, { redirect: 'manual' });
ok(get.status === 405 || get.status === 404, 'Discord route: GET is not served (405 or 404)', `got ${get.status}`);

for (const path of ['/admin/x-posts', '/api/admin/x-posts']) {
  const r = await fetch(`${BASE}${path}`, { redirect: 'manual', cache: 'no-store' });
  const body = await r.text();
  ok(r.status === 404, `${path} signed out: 404`, `got ${r.status}`);
  ok(/no-store/.test(r.headers.get('cache-control') ?? ''), `${path}: never cached`, r.headers.get('cache-control') ?? 'none');
  ok(!/Register commands|this month \$|x_post_log/.test(body), `${path}: nothing of the admin page in the answer`);
}
// Release 3: a card's picture only through the signed link the card carries.
for (const [what, path] of [
  ['a card that does not exist', '/api/x-posts/picture/999999999?v=0000000000000000&s=' + 'A'.repeat(32)],
  ['a wrong signature', '/api/x-posts/picture/1?v=0000000000000000&s=' + 'A'.repeat(32)],
  ['no signature', '/api/x-posts/picture/1'],
] as const) {
  const r = await fetch(`${BASE}${path}`, { redirect: 'manual', cache: 'no-store' });
  ok(r.status === 404, `picture link, ${what}: 404`, `got ${r.status}`);
  ok(!/^image\//.test(r.headers.get('content-type') ?? ''), `picture link, ${what}: no picture in the answer`);
}
const reg = await fetch(`${BASE}/api/admin/x-posts/commands`, { method: 'POST', redirect: 'manual' });
ok(reg.status === 401, 'Register commands signed out: 401', `got ${reg.status}`);

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
