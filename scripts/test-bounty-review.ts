/**
 * /admin/bounty (owner, 2026-11-23; branch bounty-review): the admins' private review of the poidh backstory bounty's
 * claims and the challenge's entries. No network, no production database: Base is a stub answering as PoidhV3 does, the
 * database an in-memory Postgres (PGlite) with every numbered migration before 0050, then 0050_bounty_review.sql part by part, read as
 * studio_writer. Fails (exit 1) on any problem; each rule is proven on a planted fault ("proof: …").
 *
 *   npm run test:bounty-review
 *
 * - 0050_bounty_review.sql: who runs it; A is B word for word; A leaves everything as it was; B applies twice; C's
 *   read-back passes and keeps nothing; D undoes it; studio_writer's rights are exactly the site's, anon and
 *   authenticated have none; planted faults make C fail.
 * - The gate: signed out and a non-admin get 404 from every answer before anything is read on Base or in the database.
 * - The claims: every claim on the bounty, newest first, with its name, description, claimer (and name when the site
 *   links that wallet), time; only this bounty's; read-only calls only (no write function in the ABI or the code).
 * - Labels: on, off, note set and cleared, each in the log with who; unknown claims and entries refused; labels without
 *   the tables say so.
 * - Hints: the rules read from the bounty's own words (the real text, 2026-11-23); paragraphs, the link and its
 *   character, before the close, the address's count; text without a rule gives "unknown", never a value of ours.
 * - Pictures from a stranger's URL: https to a public host only, redirects re-checked, size capped.
 * - P5: nothing but the admin review's own files reads the review tables or the review code; P5b passes by the 404 gate.
 */
import path from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import postgres from 'postgres';
import { ADMINS, BOUNTY_REVIEW } from '../src/lib/config';
import { p5bProblems } from './lib/p5b';
import { gatePglite } from './lib/pglite-gate';
import type { EntriesOf } from '../src/lib/review/review';

process.env.FARCASTER_API_URL = 'http://127.0.0.1:9';
delete process.env.BASE_RPC_URL;
process.env.IMAGES_TICKET_SECRET ||= 'test-secret-'.padEnd(48, 'x');
const ROOT = path.resolve(import.meta.dirname, '..');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passed++;
  else failures.push(`${label}${detail ? `: ${detail}` : ''}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${!ok && detail ? ` (${detail})` : ''}`);
};
const proof = (label: string, caught: boolean) => check(`proof: ${label}`, caught);
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const walk = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(`${dir}/${d.name}`) : /\.(tsx?|css|sql|json)$/.test(d.name) ? [`${dir}/${d.name}`] : []));

// --- The migration file -------------------------------------------------------------------------------------------
const FILE = 'supabase/migrations/0050_bounty_review.sql';
const text = read(FILE);
const at = (h: string) => text.indexOf(`\n-- ${h}`);
const between = (a: string, b: string | null) => text.slice(text.indexOf('\n', at(a) + 1) + 1, b ? at(b) : text.length);
const strip = (s: string) => s.replace(/--[^\n]*/g, '').trim();
const dry = strip(between('A. DRY RUN', 'B. MIGRATION'));
const mig = strip(between('B. MIGRATION', 'C. READ-BACK'));
/** The pasted part of a commented section: its lines from "-- begin;" through its last "-- rollback;" or "-- commit;", without "-- ". */
const uncomment = (s: string) => {
  const lines = s.split('\n');
  const i = lines.findIndex((l) => l === '-- begin;');
  const j = lines.map((l, k) => (/^-- (rollback|commit);$/.test(l) ? k : -1)).filter((k) => k > i).pop() ?? -1;
  return i < 0 || j < 0 ? '' : lines.slice(i, j + 1).map((l) => l.replace(/^-- ?/, '')).join('\n');
};
const readBack = uncomment(between('C. READ-BACK', 'D. UNDO'));
const undo = uncomment(between('D. UNDO', null));
check('the file says who runs it (postgres, in the Supabase SQL Editor)', /MUST RUN AS postgres/.test(text) && /Supabase SQL Editor/.test(text));
check('numbered 0050, and says it was applied and by whom', path.basename(FILE) === '0050_bounty_review.sql' && /APPLIED by the owner/.test(text));
check('A ends in rollback, B in commit, C in a rolled-back read-back ending READ-BACK PASSED, then D', dry.startsWith('begin;') && dry.endsWith('rollback;') && mig.startsWith('begin;') && mig.endsWith('commit;') && readBack.startsWith('begin;') && readBack.trim().endsWith('rollback;') && /READ-BACK PASSED/.test(readBack) && /drop table/.test(undo));
check('the dry run is the migration word for word', dry.slice(0, -'rollback;'.length) === mig.slice(0, -'commit;'.length));
check('the read-back inserts and deletes realistic rows in every table', ['review_labels', 'review_notes', 'review_log'].every((t) => new RegExp(`insert into studio\\.${t}`).test(readBack) && new RegExp(`delete from studio\\.${t}`).test(readBack)));
check('the read-back sets no role (the SQL Editor cannot)', !/set role/i.test(readBack));

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f < path.basename(FILE)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
const snapshot = async () => {
  const q = async (s: string) => JSON.stringify((await pg.query(s)).rows);
  return [
    await q(`select table_name, column_name, data_type from information_schema.columns where table_schema = 'studio' and table_name like 'review\\_%' order by 1, 2`),
    await q(`select tablename, policyname from pg_policies where schemaname = 'studio' and tablename like 'review\\_%' order by 1, 2`),
    await q(`select count(*) from information_schema.tables where table_schema = 'studio'`),
  ].join('\n');
};
const before = await snapshot();
await pg.exec(dry);
check('the dry run leaves everything as it was', (await snapshot()) === before);
check('before B, there are no review tables', !/review_labels/.test(before));
await pg.exec(mig);
let twice = true;
try {
  await pg.exec(mig);
} catch {
  twice = false;
}
check('the migration applies, and applies again (safe to run twice)', twice);
const runReadBack = async (sqlText: string) => {
  const notices: string[] = [];
  try {
    await pg.exec(sqlText);
  } catch (e) {
    await pg.exec('rollback;').catch(() => {});
    return { ok: false, why: String((e as Error).message) };
  }
  return { ok: true, why: notices.join(' ') };
};
const rb = await runReadBack(readBack);
check('the read-back passes', rb.ok, rb.why);
check('the read-back keeps nothing', Number((await pg.query<{ n: number }>(`select (select count(*) from studio.review_labels) + (select count(*) from studio.review_notes) + (select count(*) from studio.review_log) as n`)).rows[0].n) === 0);
const priv = async (role: string, t: string, p: string) => (await pg.query<{ v: boolean }>(`select has_table_privilege('${role}', 'studio.${t}', '${p}') as v`)).rows[0].v;
const rights = async (role: string, t: string) => (await Promise.all(['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger'].map(async (p) => ((await priv(role, t, p)) ? p : '')))).filter(Boolean).join(',');
check("studio_writer on review_labels: select, insert, delete (no update)", (await rights('studio_writer', 'review_labels')) === 'select,insert,delete');
check("studio_writer on review_notes: select, insert, update, delete", (await rights('studio_writer', 'review_notes')) === 'select,insert,update,delete');
check("studio_writer on review_log: select, insert only", (await rights('studio_writer', 'review_log')) === 'select,insert');
for (const r of ['anon', 'authenticated']) for (const t of ['review_labels', 'review_notes', 'review_log']) check(`${r} has no rights on ${t}`, (await rights(r, t)) === '');
// Planted faults: each must make the read-back fail.
for (const [name, plant] of [
  ['an update grant on the labels', 'grant update on studio.review_labels to studio_writer;'],
  ['a read grant to anon', 'grant select on studio.review_notes to anon;'],
  ['row level security off', 'alter table studio.review_log disable row level security;'],
  ['a dropped label check', 'alter table studio.review_labels drop constraint review_labels_label_check;'],
  ['a note check that refuses every note', "alter table studio.review_notes add constraint plant check (note = '');"],
] as const) {
  await pg.exec(`begin; ${plant}`);
  const r = await runReadBack(readBack.replace(/^begin;/, 'savepoint s;').replace(/rollback;\s*$/, 'rollback to savepoint s;'));
  await pg.exec('rollback;').catch(() => {});
  proof(`the read-back fails on ${name}`, !r.ok && /READ-BACK FAILED|violates/.test(r.why));
}
// D, then B again.
await pg.exec(undo);
check('D removes the three tables', !/review_labels/.test(await snapshot()));
await pg.exec(mig);
check('B applies again after D', /review_labels/.test(await snapshot()));

// --- 0058_review_archive.sql (owner, 2026-12-04): Archive, with a reason ---------------------------------------
{
  const AFILE = 'supabase/migrations/0058_review_archive.sql';
  const atext = read(AFILE);
  const aat = (h: string) => atext.indexOf(`\n-- ${h}`);
  const abetween = (a: string, b: string | null) => atext.slice(atext.indexOf('\n', aat(a) + 1) + 1, b ? aat(b) : atext.length);
  const adry = strip(abetween('A. DRY RUN', 'B. MIGRATION'));
  const amig = strip(abetween('B. MIGRATION', 'C. READ-BACK'));
  const aread = uncomment(abetween('C. READ-BACK', 'D. UNDO'));
  const aundo = uncomment(abetween('D. UNDO', null));
  check('archive SQL: who runs it, applied by the owner, A is B word for word, C ends READ-BACK PASSED in a rolled-back transaction', /MUST RUN AS postgres/.test(atext) && /APPLIED by the owner/.test(atext) && adry.slice(0, -'rollback;'.length) === amig.slice(0, -'commit;'.length) && aread.startsWith('begin;') && aread.trim().endsWith('rollback;') && /READ-BACK PASSED/.test(aread));
  check('archive SQL: the read-back inserts and deletes realistic rows, and sets no role', /insert into studio\.review_labels/.test(aread) && /delete from studio\.review_labels/.test(aread) && !/set role/i.test(aread));
  const shape = async () => JSON.stringify((await pg.query(`select conrelid::regclass::text as t, conname, pg_get_constraintdef(oid) as d from pg_constraint where conrelid in ('studio.review_labels'::regclass, 'studio.review_log'::regclass) order by 1, 2`)).rows) + JSON.stringify((await pg.query(`select column_name from information_schema.columns where table_schema = 'studio' and table_name = 'review_labels' order by 1`)).rows);
  const before = await shape();
  await pg.exec(adry);
  check('archive SQL: the dry run changes nothing', (await shape()) === before);
  await pg.exec(amig);
  let again = true;
  try { await pg.exec(amig); } catch { again = false; }
  check('archive SQL: applies, and applies again', again && /reason/.test(await shape()));
  const r = await runReadBack(aread);
  check('archive SQL: the read-back passes and keeps nothing', r.ok && Number((await pg.query<{ n: number }>(`select (select count(*) from studio.review_labels) + (select count(*) from studio.review_log) as n`)).rows[0].n) === 0, r.why);
  for (const [name, plant] of [
    ['an archive allowed without a reason', 'alter table studio.review_labels drop constraint review_labels_reason;'],
    ['the reason column gone', 'alter table studio.review_labels drop constraint review_labels_reason; alter table studio.review_labels drop column reason;'],
    ['the log refusing an archive’s reason', "alter table studio.review_log drop constraint review_log_shape; alter table studio.review_log add constraint review_log_shape check (note is null or label is null);"],
  ] as const) {
    await pg.exec(`begin; ${plant}`);
    const rr = await runReadBack(aread.replace(/^begin;/, 'savepoint s;').replace(/rollback;\s*$/, 'rollback to savepoint s;'));
    await pg.exec('rollback;').catch(() => {});
    proof(`archive SQL: the read-back fails on ${name}`, !rr.ok && /READ-BACK FAILED|violates|does not exist/.test(rr.why));
  }
  await pg.exec(aundo);
  check('archive SQL: the undo puts back the exact shape from before', (await shape()) === before);
  await pg.exec(amig);
  check('archive SQL: applies again after the undo', /reason/.test(await shape()));
  check('main’s three labels with no reason still insert after it (today’s live code keeps working)', await pg.exec(`insert into studio.review_labels (kind, subject, label, set_by) values ('bounty_claim', '560:1', 'good', 6786); delete from studio.review_labels where subject = '560:1';`).then(() => true, () => false));
  // Main's later migrations (0051 on, all applied in production), so the tables later features read are here too (the
  // voice bounty's takes, 0054). 0058 is applied above, part by part.
  for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f > path.basename(FILE) && f !== path.basename(AFILE)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
}

// --- The site, as studio_writer -----------------------------------------------------------------------------------
const gate = gatePglite(pg);
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
const PORT = (server as unknown as { port: number }).port;
const sql = postgres(`postgres://postgres@127.0.0.1:${PORT}/postgres`, { prepare: false, max: 1, onnotice: () => {} });
await sql`set role studio_writer`;
const R = await import('../src/lib/review/review');
const C = await import('../src/lib/review/chain');
type Sql = Parameters<typeof R.reviewView>[0];
const S = sql as unknown as NonNullable<Sql>;
const admin = ADMINS[0];

// A linked wallet: its claims show under @zeimaker.
const LINKED = '0x' + 'ab'.repeat(20);
const STRANGER = '0x' + 'cd'.repeat(20);
await pg.exec(`
  insert into studio.wallet_accounts (address) values ('${LINKED}');
  insert into studio.wallet_links (account_id, fid, how) select id, 900001, 'signed' from studio.wallet_accounts where address = '${LINKED}';
  insert into studio.entities (id, work_id, kind, name) values ('70000000-0000-4000-8000-000000000001','snowmoon','character','Bai Jahen') on conflict do nothing;
  insert into studio.recipes (id, source, provider, model, prompt, params, created_by_fid) values
    ('73333333-3333-4333-8333-333333333333','in_app','fal','m','p','{"by_name":"zeimaker","challenge":{"character":"bai","moment":""},"user_prompt":"Bai at the board"}', 900001);
  insert into studio.elements (id, work_id, element_type, created_by_fid, status) values ('71111111-1111-4111-8111-111111111111','snowmoon','image',900001,'published');
  insert into studio.element_versions (id, element_id, version_no, body, asset_url, recipe_id) values
    ('72222222-2222-4222-8222-222222222222','71111111-1111-4111-8111-111111111111', 1, '{}', 'https://pictures.snowmoon.party/images/readers/abc.jpg', '73333333-3333-4333-8333-333333333333');`);

// The bounty's real text (read on Base, 2026-11-23), and claims shaped like the real ones.
const BOUNTY_TEXT = `Give a Snowmoon character a backstory people will remember.

1. Make a picture of one of the challenge's characters at [snowmoon.party/challenge](https://snowmoon.party/challenge): pick a character, remix a picture, publish.
2. Write its backstory: one to three paragraphs, in your own words.
3. Submit a claim here with your picture, your backstory, and the link to your picture's page.

What makes a good backstory:
- It fits in one breath. Someone could retell it in a sentence.
- Keep it mostly true to the book. Where the book speaks, follow it, though stretching and creative license are allowed; where it's silent, please invent!

The winner: the backstory that makes a character someone you'd love, hate, or can't stop thinking about, while staying mostly true to the book. One winner, picked by Friday 4 December. Additional prizes may also be given out.

The rules:
- Entries close Sunday 29 November, 11:59pm PT.
- The picture must be made on snowmoon.party.
- Up to three entries per person.
- By entering, you share your backstory under GPL-3.0, like everything on snowmoon.party.

Snowmoon is a novel by Vitalik Buterin, published under GPL-3.0. snowmoon.party is an independent adaptation, not affiliated with him.
`;
const CREATED = 1794509919;
const t = (iso: string) => Math.floor(Date.parse(iso) / 1000);
type StubClaim = { id: number; issuer: string; bounty: number; name: string; description: string; createdAt: number; uri: string | null };
const CLAIMS: StubClaim[] = [
  { id: 4255, issuer: LINKED, bounty: 560, name: 'Bai — the board', description: 'link: https://snowmoon.party/challenge/p/72222222-2222-4222-8222-222222222222\n\nFirst paragraph.\n\nSecond paragraph.', createdAt: t('2026-11-12T19:24:59Z'), uri: 'https://pictures.snowmoon.party/images/readers/abc.jpg' },
  { id: 4258, issuer: STRANGER, bounty: 560, name: 'Mu — four paragraphs', description: 'One.\n\nTwo.\n\nThree.\n\nFour.', createdAt: t('2026-11-13T07:57:54Z'), uri: 'ipfs://QmX' },
  { id: 4300, issuer: STRANGER, bounty: 560, name: 'Late', description: 'Just one paragraph, after the close.', createdAt: t('2026-11-30T08:00:30Z'), uri: null },
  { id: 4299, issuer: STRANGER, bounty: 560, name: 'Last minute', description: 'Made at 23:59:30 Pacific.', createdAt: t('2026-11-30T07:59:30Z'), uri: null },
  { id: 4301, issuer: STRANGER, bounty: 560, name: 'Fourth from one address', description: 'https://snowmoon.party/challenge/p/99999999-9999-4999-8999-999999999999\n\nA page that has no picture.', createdAt: t('2026-11-20T10:00:00Z'), uri: null },
  { id: 9999, issuer: STRANGER, bounty: 561, name: 'Another bounty', description: 'x', createdAt: t('2026-11-20T10:00:00Z'), uri: null },
];
const LIST = [4255, 4258, 4299, 4300, 4301, 9999];
let calls = 0;
const writes: string[] = [];
const stub = {
  readContract: async (a: { functionName: string; args: readonly bigint[] }) => {
    calls++;
    if (a.functionName !== 'bounties') throw new Error('unexpected');
    return [BigInt(a.args[0]), '0x5bE8bDC96c423f265FC589ff8611e4C72eE94dCA', 'Snowmoon Character Backstory', BOUNTY_TEXT, 33000000000000000n, '0x0000000000000000000000000000000000000000', BigInt(CREATED), 0n];
  },
  multicall: async (a: { contracts: { functionName: string; args: readonly bigint[] }[] }) => {
    calls++;
    return a.contracts.map((c) => {
      if (!['bountyClaims', 'claims', 'tokenURI'].includes(c.functionName)) writes.push(c.functionName);
      if (c.functionName === 'bountyClaims') {
        const i = Number(c.args[1]);
        return i < LIST.length ? { status: 'success', result: BigInt(LIST[i]) } : { status: 'failure', error: new Error('revert') };
      }
      const cl = CLAIMS.find((x) => x.id === Number(c.args[0]));
      if (!cl) return { status: 'failure', error: new Error('revert') };
      if (c.functionName === 'claims') return { status: 'success', result: [BigInt(cl.id), cl.issuer, BigInt(cl.bounty), '0x5bE8bDC96c423f265FC589ff8611e4C72eE94dCA', cl.name, cl.description, BigInt(cl.createdAt), false] };
      return cl.uri ? { status: 'success', result: cl.uri } : { status: 'failure', error: new Error('no uri') };
    });
  },
} as unknown as Parameters<typeof C.readOnChain>[0];
const noEntries: EntriesOf = async () => ({ entries: [] });
const ENTRY = '72222222-2222-4222-8222-222222222222';
const oneEntry: EntriesOf = async () => ({ entries: [{ versionId: ENTRY, elementId: '71111111-1111-4111-8111-111111111111', character: 'bai', person: 900001, createdAt: '2026-11-12T19:00:00.000Z', forked: true, maker: 900001, versionNo: 1, title: 'Bai at the board', byName: 'zeimaker', thumb: 'https://pictures.snowmoon.party/images/readers/abc.jpg' }] });

// The gate.
{
  let reads = 0;
  const spy = new Proxy(S as object, { get: (tt, k) => ((reads++, Reflect.get(tt, k))) }) as NonNullable<Sql>;
  calls = 0;
  for (const who of [null, 501]) {
    check(`${who === null ? 'signed out' : 'a non-admin'}: the view is 404`, (await R.reviewView(spy, who, { reader: stub, entriesOf: noEntries })).status === 404);
    check(`${who === null ? 'signed out' : 'a non-admin'}: a label change is 404`, (await R.changeMarks(spy, who, { kind: 'bounty_claim', subject: '560:4255', label: 'good', on: true }, { reader: stub, entriesOf: noEntries })).status === 404);
    check(`${who === null ? 'signed out' : 'a non-admin'}: a picture is 404`, (await R.claimPictureFor(who, '4255', { reader: stub, picture: async () => ({ jpeg: Buffer.from('x') }) })).status === 404);
  }
  check('… and nothing was read on Base or in the database for them', reads === 0 && calls === 0, `db ${reads}, chain ${calls}`);
  check('an admin without a database: 503', (await R.reviewView(null, admin, { reader: stub })).status === 503);
}

// The view.
const v1 = await R.reviewView(S, admin, { reader: stub, entriesOf: noEntries });
check('an admin: 200', v1.status === 200);
const view = (v1 as { body: import('../src/lib/review/types').ReviewView }).body;
check('every claim on this bounty, and none from another', view.claims.length === 5 && !view.claims.some((c) => c.id === 9999), view.claims.map((c) => c.id).join(','));
check('newest first', view.claims.map((c) => c.id).join(',') === '4300,4299,4301,4258,4255', view.claims.map((c) => c.id).join(','));
const c4255 = view.claims.find((c) => c.id === 4255)!;
check('a claim has its name, description, address and time', c4255.title === 'Bai — the board' && c4255.description.startsWith('link:') && c4255.claimer.address === LINKED && c4255.createdAt === '2026-11-12T19:24:59.000Z');
check("a linked wallet's claim shows its site name", c4255.claimer.name === '@zeimaker', String(c4255.claimer.name));
check("a stranger's claim shows no name", view.claims.find((c) => c.id === 4258)!.claimer.name === null);
check('the bounty is quoted from its own text', view.bounty?.name === 'Snowmoon Character Backstory' && view.bounty.rules.includes('Entries close Sunday 29 November, 11:59pm PT.') && view.bounty.steps.length === 3 && view.bounty.amountEth === '0.033');
check('the page says which Base reader it used (Base’s public endpoint here)', view.bounty?.rpc === 'https://mainnet.base.org');
check('labels are ready once the tables are there', view.labelsReady);
const hint = (id: number, key: string) => view.claims.find((c) => c.id === id)!.hints.find((h) => h.key === key)!;
check('hint: a link to a published remix, with its character', hint(4255, 'link').state === 'yes' && /Bai/.test(hint(4255, 'link').text) && c4255.linked[0]?.characterName === 'Bai');
check('hint: a link to a page with no published picture is a "no", said so', hint(4301, 'link').state === 'no' && /no published picture/.test(hint(4301, 'link').text));
check('hint: no link at all is a "no"', hint(4258, 'link').state === 'no');
check('hint: two paragraphs, the link line left out, is within one to three', hint(4255, 'paragraphs').state === 'yes' && /^2 paragraphs/.test(hint(4255, 'paragraphs').text) && hint(4255, 'paragraphs').rule === "2. Write its backstory: one to three paragraphs, in your own words.");
check('hint: four paragraphs is a "no"', hint(4258, 'paragraphs').state === 'no');
check('hint: 23:59:30 Pacific on 29 Nov is before the close', hint(4299, 'onTime').state === 'yes');
check('hint: 00:00:30 Pacific on 30 Nov is after the close', hint(4300, 'onTime').state === 'no' && hint(4300, 'onTime').rule === 'Entries close Sunday 29 November, 11:59pm PT.');
check("hint: an address's fourth claim is over the three per person", hint(4300, 'perPerson').state === 'no' && /4th claim of 4/.test(hint(4300, 'perPerson').text) && hint(4258, 'perPerson').state === 'yes');
check('every hint quotes the bounty’s own words when the bounty says it', view.claims.every((c) => c.hints.every((h) => h.rule === null || BOUNTY_TEXT.includes(h.rule))));

// Links (owner, 2026-11-26): every http(s) URL in a description or backstory is a link showing the URL in full; nothing
// else becomes a link; profiles, Basescan, poidh and the original picture.
{
  const L = await import('../src/lib/review/links');
  const hrefs = (s: string) => L.linkParts(s).filter((p): p is { href: string; text: string } => 'href' in p);
  const one = hrefs('Picture made on snowmoon.party: https://snowmoon.party/challenge/p/4c2d8ac1-207b-4704-bc68-9811ea8cbfb9\n\nMu was…');
  check('a URL in a description becomes a link, its text the full URL', one.length === 1 && one[0].text === 'https://snowmoon.party/challenge/p/4c2d8ac1-207b-4704-bc68-9811ea8cbfb9' && one[0].href === one[0].text);
  check('the text around it stays as written', L.linkParts('See https://a.example/x now.').map((p) => p.text).join('') === 'See https://a.example/x now.');
  check('a sentence’s full stop, a closing bracket and markdown bold are not part of the URL', hrefs('(see https://a.example/x).')[0]?.text === 'https://a.example/x' && hrefs('**https://a.example/y**')[0]?.text === 'https://a.example/y' && hrefs('[here](https://a.example/z)')[0]?.text === 'https://a.example/z');
  check('a URL with brackets of its own keeps them', hrefs('https://en.wikipedia.org/wiki/Go_(game) is old')[0]?.text === 'https://en.wikipedia.org/wiki/Go_(game)');
  check('http and https both link; two URLs make two links', hrefs('http://a.example/1 and https://b.example/2').length === 2);
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(document.cookie)', 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==', 'data:image/svg+xml,<svg onload=alert(1)>', 'vbscript:msgbox', 'ipfs://QmX', 'mailto:a@b.c', 'file:///etc/passwd', '//evil.example/x']) {
    const parts = L.linkParts(`click ${bad} here`);
    check(`stays plain text: ${bad.slice(0, 40)}`, parts.every((p) => !('href' in p)) && parts.map((p) => p.text).join('') === `click ${bad} here`);
  }
  proof('a javascript: link hidden after an http-looking prefix stays text', hrefs('xhttps:javascript:alert(1)').length === 0 && hrefs('https:javascript:alert(1)').length === 0);
  check('safeHttp refuses every scheme but http and https', L.safeHttp('javascript:alert(1)') === null && L.safeHttp('data:,x') === null && L.safeHttp('https://a.example/') === 'https://a.example/');
  check('Farcaster profile: by username, or by FID (~/profiles/<FID>) with none', L.farcasterProfile(6786, 'naaate') === 'https://farcaster.xyz/naaate' && L.farcasterProfile(6786, null) === 'https://farcaster.xyz/~/profiles/6786' && L.farcasterProfile(6786, 'bad name/../x') === 'https://farcaster.xyz/~/profiles/6786');
  check('Basescan and poidh account links for an address; none for anything else', L.basescanAddress('0x' + 'Ab'.repeat(20)) === `https://basescan.org/address/0x${'ab'.repeat(20)}` && L.poidhAccount('0x' + 'ab'.repeat(20)) === `https://poidh.xyz/account/0x${'ab'.repeat(20)}` && L.basescanAddress('javascript:x') === null);
  check('Lens (hey.xyz/u/<name>) and Bluesky (bsky.app/profile/<handle or DID>)', L.lensProfile('lens/stani') === 'https://hey.xyz/u/stani' && L.lensProfile(null) === null && L.blueskyProfile('a.bsky.social', 'did:plc:' + 'a'.repeat(24)) === 'https://bsky.app/profile/a.bsky.social' && L.blueskyProfile(null, 'did:plc:' + 'a'.repeat(24)) === `https://bsky.app/profile/did:plc:${'a'.repeat(24)}`);
  check('the original picture: https as it is, ipfs:// through the gateway, anything else no link', L.tokenUriHref('https://x.example/p.jpg', BOUNTY_REVIEW.ipfsGateway) === 'https://x.example/p.jpg' && L.tokenUriHref('ipfs://QmA', BOUNTY_REVIEW.ipfsGateway) === `${BOUNTY_REVIEW.ipfsGateway}QmA` && L.tokenUriHref('javascript:alert(1)', BOUNTY_REVIEW.ipfsGateway) === null && L.tokenUriHref('data:image/png;base64,AA', BOUNTY_REVIEW.ipfsGateway) === null);
  const comp = read('src/components/admin-bounty-review.tsx');
  const anchors = [...comp.matchAll(/<a\s[^>]*>/g)].map((m) => m[0]);
  check('every link on the page opens in a new tab with rel="noopener noreferrer nofollow" (one Out component)', anchors.length === 1 && /target="_blank"/.test(anchors[0]) && /rel=\{LINK_REL\}/.test(anchors[0]) && L.LINK_REL === 'noopener noreferrer nofollow', anchors.join(' | '));
  check('descriptions and backstories go through LinkedText (never raw text with a link of its own)', (comp.match(/<LinkedText text=\{c\.(description|backstory)\} \/>/g) ?? []).length === 2 && !/dangerouslySetInnerHTML/.test(comp));
  const c = view.claims.find((x) => x.id === 4255)!;
  check('a claimer the site links: their name links to Farcaster, the address to Basescan, and their poidh page', c.claimer.profile === 'https://farcaster.xyz/zeimaker' && c.claimer.basescan === `https://basescan.org/address/${LINKED}` && c.claimer.poidh === `https://poidh.xyz/account/${LINKED}`);
  const s = view.claims.find((x) => x.id === 4258)!;
  check('a stranger: no profile, but Basescan and poidh; the ipfs:// picture links through the gateway', s.claimer.profile === null && s.claimer.basescan !== null && s.pictureHref === `${BOUNTY_REVIEW.ipfsGateway}QmX`);
}

// Rules read from the text; a text without them gives "unknown".
{
  const Ru = await import('../src/lib/review/rules');
  const r = Ru.readRules(BOUNTY_TEXT, CREATED);
  check('the close is read: the first instant after 23:59 Pacific on Sun 29 Nov 2026', r.close?.endsAt === '2026-11-30T08:00:00.000Z', r.close?.endsAt);
  check('paragraphs one to three, three per person, made on snowmoon.party', r.paragraphs?.min === 1 && r.paragraphs.max === 3 && r.perPerson?.max === 3 && r.madeHere === 'The picture must be made on snowmoon.party.');
  const bare = Ru.readRules('Write anything.', CREATED);
  const hs = Ru.hintsFor(bare, { description: 'A.\n\nB.', createdAt: '2026-11-20T00:00:00Z' }, { pages: [], pictures: [] }, { n: 1, of: 1 });
  check('without the rules in the text, the hints say "unknown" (no value of ours)', ['paragraphs', 'onTime', 'perPerson'].every((k) => hs.find((h) => h.key === k)!.state === 'unknown' && hs.find((h) => h.key === k)!.rule === null));
  proof('a close in summer time is read in Pacific daylight time', Ru.readRules('The rules:\n- Entries close Sunday 5 July, 11:59pm PT.', t('2026-06-01T00:00:00Z')).close?.endsAt === '2026-07-06T07:00:00.000Z');
  check('paragraphs: a "Picture made on snowmoon.party: <link>" line and an "Image: <link>" line are not paragraphs', Ru.paragraphsOf('Picture made on snowmoon.party: https://snowmoon.party/challenge/p/x\nImage: https://pictures.snowmoon.party/a.jpg\n\nOne.\n\nTwo.').length === 2);
  check('paragraphs: a sentence with a link in it is still a paragraph', Ru.paragraphsOf('Read about how Zei found the shard at https://snowmoon.party/challenge/p/x and what he did with it after.').length === 1);
}

// Labels.
const ch = (fid: number, c: Parameters<typeof R.changeMarks>[2], entriesOf = noEntries) => R.changeMarks(S, fid, c, { reader: stub, entriesOf });
check('a label on', (await ch(admin, { kind: 'bounty_claim', subject: '560:4255', label: 'followed_directions', on: true })).status === 200);
check('the same label on again changes nothing', (await ch(admin, { kind: 'bounty_claim', subject: '560:4255', label: 'followed_directions', on: true })).status === 200);
check('a second admin sets "Top"', (await ch(ADMINS[1], { kind: 'bounty_claim', subject: '560:4255', label: 'top', on: true })).status === 200);
check('a note', (await ch(admin, { kind: 'bounty_claim', subject: '560:4255', note: '  Strong hook; check the Su line.  ' })).status === 200);
check('a label off', (await ch(admin, { kind: 'bounty_claim', subject: '560:4255', label: 'top', on: false })).status === 200);
check('a label on a claim of another bounty: 404', (await ch(admin, { kind: 'bounty_claim', subject: '561:9999', label: 'good', on: true })).status === 404);
check('a label on a claim not on the bounty: 404', (await ch(admin, { kind: 'bounty_claim', subject: '560:1', label: 'good', on: true })).status === 404);
check('a fourth label: 400', (await ch(admin, { kind: 'bounty_claim', subject: '560:4255', label: 'winner', on: true })).status === 400);
check('a note over 280 characters: 400', (await ch(admin, { kind: 'bounty_claim', subject: '560:4255', note: 'x'.repeat(281) })).status === 400);
check('an entry that is not an entry: 404', (await ch(admin, { kind: 'challenge_entry', subject: ENTRY, label: 'good', on: true })).status === 404);
check('a challenge entry: "Good"', (await ch(admin, { kind: 'challenge_entry', subject: ENTRY, label: 'good', on: true }, oneEntry)).status === 200);
const v2 = ((await R.reviewView(S, admin, { reader: stub, entriesOf: oneEntry })) as { body: import('../src/lib/review/types').ReviewView }).body;
const m = v2.claims.find((c) => c.id === 4255)!.marks;
check('the claim reads back: "Followed directions" by the admin, "Top" gone, the note trimmed with who', m.labels.length === 1 && m.labels[0].label === 'followed_directions' && /^(@|FID )/.test(m.labels[0].by) && m.note?.text === 'Strong hook; check the Su line.', JSON.stringify(m));
check('the entry’s maker links to their Farcaster profile (owner, 2026-11-26)', v2.entries[0]?.byHref === 'https://farcaster.xyz/zeimaker');
{
  // Entries by a wallet account, a Lens account and a Bluesky account: Basescan, Hey and Bluesky (owner, 2026-11-26).
  await pg.exec(`reset role;
    insert into studio.wallet_accounts (address) values ('0x${'9a'.repeat(20)}');
    insert into studio.social_accounts (kind, subject, handle) values ('lens', '0x${'7b'.repeat(20)}', 'lens/zei-fan'), ('bluesky', 'did:plc:${'b'.repeat(24)}', null);
    set role studio_writer;`);
  const w = Number((await pg.query<{ id: number }>(`select id::int as id from studio.wallet_accounts where address = '0x${'9a'.repeat(20)}'`)).rows[0].id);
  const ids = (await pg.query<{ id: number; kind: string }>(`select id::int as id, kind from studio.social_accounts order by id`)).rows;
  const P = await import('../src/lib/people');
  const base = (await oneEntry(S)).entries[0];
  const makers = [-w, P.socialPerson(ids.find((r) => r.kind === 'lens')!.id), P.socialPerson(ids.find((r) => r.kind === 'bluesky')!.id)];
  const three: EntriesOf = async () => ({ entries: makers.map((m, i) => ({ ...base, versionId: `7222222${i}-2222-4222-8222-222222222222`, maker: m, person: m, byName: null })) });
  const v = ((await R.reviewView(S, admin, { reader: stub, entriesOf: three })) as { body: import('../src/lib/review/types').ReviewView }).body;
  const by = v.entries.map((e) => e.byHref);
  check('an entry by a wallet account links to Basescan; by Lens to Hey; by Bluesky (no handle) to its DID on Bluesky', by[0] === `https://basescan.org/address/0x${'9a'.repeat(20)}` && by[1] === 'https://hey.xyz/u/zei-fan' && by[2] === `https://bsky.app/profile/did:plc:${'b'.repeat(24)}`, by.join(' | '));
}
check('an entry lists the bounty claim made from it (claim 4255 links its page), and only that one', v2.entries[0]?.claims.map((x) => x.id).join() === '4255' && v2.entries[0].claims[0].subject === '560:4255' && v2.entries[0].claims[0].claimer === '@zeimaker', JSON.stringify(v2.entries[0]?.claims));
check('the claim names the entry it belongs to; a claim linking no entry names none', JSON.stringify(v2.claims.find((c) => c.id === 4255)!.entries) === JSON.stringify([{ subject: ENTRY, title: 'Bai at the board', characterName: 'Bai', entered: true }]) && v2.claims.filter((c) => c.id !== 4255).every((c) => c.entries.length === 0));
{
  const X = R.crossLink(
    [{ subject: '560:1', id: 1, title: 'A', createdAt: '2026-11-20T00:00:00Z', claimer: { address: '0x' + 'ab'.repeat(20), name: null }, linked: [{ versionId: 'v1' }, { versionId: 'v1' }, { versionId: 'v9' }] }, { subject: '560:2', id: 2, title: '', createdAt: '2026-11-21T00:00:00Z', claimer: { address: '0x' + 'cd'.repeat(20), name: '@b' }, linked: [{ versionId: 'v1' }] }] as never,
    [{ subject: 'v1', title: 'One', characterName: 'Mu', claims: [] }, { subject: 'v2', title: 'Two', characterName: 'Zei', claims: [] }] as never,
  );
  check('cross-links: two claims of one entry both listed, a repeated link counted once, a picture that is not an entry (v9) ignored, the shortened address when no name', X.entries[0].claims.map((c) => c.id).join() === '1,2' && X.entries[0].claims[0].claimer === '0xabab…abab' && X.entries[1].claims.length === 0 && X.claims[0].entries.map((e) => e.subject).join() === 'v1');
}
{
  // Published, not entered, taken to poidh (owner, 2026-12-04): kept only when a claim links them; claims say which.
  const pub = (subject: string) => ({ subject, title: subject, characterName: 'Mu', claims: [], published: true, eligible: true, eligibility: 'Eligible: passed the check at publish', tags: [] });
  const X = R.crossLink(
    [{ subject: '560:7', id: 7, title: 'Seven', createdAt: '2026-11-25T00:00:00Z', claimer: { address: '0x' + 'ef'.repeat(20), name: null }, linked: [{ versionId: 'p1' }, { versionId: 'e1' }] }] as never,
    [{ subject: 'e1', title: 'E', characterName: 'Zei', claims: [] }] as never,
    [pub('p1'), pub('p2')] as never,
  );
  check('published + poidh: a published picture a claim links is kept, with the claim; one no claim links is left out', X.published.length === 1 && X.published[0].subject === 'p1' && X.published[0].claims[0].id === 7);
  check('the claim names both: the entry (entered) and the published picture (not entered)', JSON.stringify(X.claims[0].entries.map((e) => [e.subject, e.entered])) === JSON.stringify([['p1', false], ['e1', true]]));
  const c = read('src/components/admin-bounty-review.tsx');
  check('the page: a third tab, "Published + poidh", whose cards show "Not entered" with the eligibility; a claim opens the right tab', /Published \+ poidh <span>/.test(c) && /jump\(e\.entered \? 'challenge_entry' : 'published', e\.subject\)/.test(c) && /Not entered · \{c\.eligibility\}/.test(c));
  const r = read('src/lib/review/review.ts');
  check('published pictures: never an admin’s or a first remix; labels and archive save on them (known)', /const reviewable = \(r: NotEntered\) => !r\.firstRemix && r\.eligibility\.why !== 'admin';/.test(r) && /\.some\(\(r\) => r\.versionId === subject && reviewable\(r\)\)/.test(r));
}
const compX = read('src/components/admin-bounty-review.tsx');
check('the page opens the other tab at the linked claim or entry (under Archived if it is archived)', /jump\('bounty_claim', x\.subject\)/.test(compX) && /jump\(e\.entered \? 'challenge_entry' : 'published', e\.subject\)/.test(compX) && /setFilter\(target\?\.marks\.archived \? 'archived' : 'all'\)/.test(compX));
check('the entry tab lists the entry with its label', v2.entries.length === 1 && v2.entries[0].marks.labels[0]?.label === 'good' && v2.entries[0].characterName === 'Bai');
check('clearing the note', (await ch(admin, { kind: 'bounty_claim', subject: '560:4255', note: '' })).status === 200 && Number((await pg.query<{ n: number }>(`select count(*)::int as n from studio.review_notes`)).rows[0].n) === 0);
const log = (await pg.query<{ change: string; label: string | null; by_fid: string }>(`select change, label, by_fid::text from studio.review_log order by id`)).rows;
check('every change is in the log, with who (and the repeat "on" is not)', log.map((l) => `${l.change}:${l.label ?? ''}:${l.by_fid}`).join(' ') === `label_on:followed_directions:${admin} label_on:top:${ADMINS[1]} note_set::${admin} label_off:top:${admin} label_on:good:${admin} note_cleared::${admin}`, log.map((l) => l.change).join(' '));
check('nothing was asked of Base but reads', writes.length === 0);

// Archive (owner, 2026-12-04): put away with a short reason; shown only under "Archived"; unarchive brings it back.
{
  const T = await import('../src/lib/review/types');
  check('archive: a reason is required', (await ch(admin, { kind: 'bounty_claim', subject: '560:4258', archive: true })).status === 400 && (await ch(admin, { kind: 'bounty_claim', subject: '560:4258', archive: true, reason: '   ' })).status === 400);
  check('archive: a reason over 140 characters is refused', (await ch(admin, { kind: 'bounty_claim', subject: '560:4258', archive: true, reason: 'x'.repeat(141) })).status === 400);
  check('archive: a claim not on the bounty is 404', (await ch(admin, { kind: 'bounty_claim', subject: '560:1', archive: true, reason: 'Written by AI' })).status === 404);
  check('archive: a non-admin gets 404', (await ch(501, { kind: 'bounty_claim', subject: '560:4258', archive: true, reason: 'Written by AI' })).status === 404);
  check('archive: a claim, with a quick-pick reason', (await ch(admin, { kind: 'bounty_claim', subject: '560:4258', archive: true, reason: '  Several addresses, likely one person ' })).status === 200);
  const va = ((await R.reviewView(S, admin, { reader: stub, entriesOf: noEntries })) as { body: import('../src/lib/review/types').ReviewView }).body;
  const ac = va.claims.find((c) => c.id === 4258)!;
  check('archive: it reads back with its reason (trimmed), who and when; labels are untouched', ac.marks.archived?.reason === 'Several addresses, likely one person' && /^(@|FID )/.test(ac.marks.archived.by) && ac.marks.labels.length === 0 && va.archiveReady, JSON.stringify(ac.marks));
  check('archive: shown only under "Archived", not under All, Unlabelled or a label', T.matchesFilter(ac, 'archived') && !T.matchesFilter(ac, 'all') && !T.matchesFilter(ac, 'unlabelled') && !T.matchesFilter(ac, 'good'));
  check('archive: a card not archived is not under "Archived"', !T.matchesFilter(va.claims.find((c) => c.id === 4255)!, 'archived') && T.matchesFilter(va.claims.find((c) => c.id === 4255)!, 'all'));
  check('archive: archiving twice changes nothing', (await ch(admin, { kind: 'bounty_claim', subject: '560:4258', archive: true, reason: 'Written by AI' })).status === 200 && Number((await pg.query<{ n: number }>(`select count(*)::int as n from studio.review_labels where label = 'archived'`)).rows[0].n) === 1);
  check('archive: an entry too', (await ch(admin, { kind: 'challenge_entry', subject: ENTRY, archive: true, reason: 'Off-topic or spam' }, oneEntry)).status === 200);
  check('unarchive: brings it back', (await ch(admin, { kind: 'bounty_claim', subject: '560:4258', archive: false })).status === 200 && (await ch(admin, { kind: 'challenge_entry', subject: ENTRY, archive: false }, oneEntry)).status === 200);
  const vb = ((await R.reviewView(S, admin, { reader: stub, entriesOf: noEntries })) as { body: import('../src/lib/review/types').ReviewView }).body;
  check('unarchive: back under All, no longer under Archived', T.matchesFilter(vb.claims.find((c) => c.id === 4258)!, 'all') && !T.matchesFilter(vb.claims.find((c) => c.id === 4258)!, 'archived'));
  const alog = (await pg.query<{ change: string; label: string; note: string | null }>(`select change, label, note from studio.review_log where label = 'archived' order by id`)).rows;
  check('archive: every change in the log, the reason with the archive', alog.map((l) => `${l.change}:${l.note ?? ''}`).join(' | ') === 'label_on:Several addresses, likely one person | label_on:Off-topic or spam | label_off: | label_off:', alog.map((l) => `${l.change}:${l.note ?? ''}`).join(' | '));
  check('archive: the quick picks are the four agreed (owner, 2026-12-04)', JSON.stringify(T.ARCHIVE_REASONS) === JSON.stringify(['Several addresses, likely one person', 'Written by AI', 'Off-topic or spam', 'Didn’t follow directions']));
  const comp = read('src/components/admin-bounty-review.tsx');
  check('archive: the reason box is AdminNoteField (P1f: private, never published), and archived cards show Unarchive', /<AdminNoteField id="ab-archive-why"/.test(comp) && /change\(\{ archive: false \}\)/.test(comp) && !/<textarea/.test(comp));
  // Before 0058_review_archive.sql: the reason column isn't there; labels still read, archiving says it isn't available.
  const noCol = new Proxy(S as unknown as (...a: unknown[]) => unknown, {
    apply: (fn, self, args) => (Array.isArray(args[0]) && (args[0] as string[]).join('').includes("column_name = 'reason'") ? Promise.resolve([{ here: false }]) : Reflect.apply(fn, self, args)),
    get: (o, k) => (k === 'begin' ? async () => { throw Object.assign(new Error('column does not exist'), { code: '42703' }); } : Reflect.get(o, k)),
  }) as unknown as NonNullable<Sql>;
  const vc = ((await R.reviewView(noCol, admin, { reader: stub, entriesOf: noEntries })) as { body: import('../src/lib/review/types').ReviewView }).body;
  check('before the archive migration: labels still read, archiveReady false', vc.labelsReady && !vc.archiveReady && vc.claims.length === 5);
  check('the labels are read without naming the new column (to_jsonb), so a database without it gives no error, even in a transaction', /to_jsonb\(l\) ->> 'reason'/.test(read('src/lib/review/review.ts')) && !/select subject, label, reason/.test(read('src/lib/review/review.ts')));
  check('before the archive migration: archiving answers 503 "isn’t available yet"', (await R.changeMarks(noCol, admin, { kind: 'bounty_claim', subject: '560:4258', archive: true, reason: 'Written by AI' }, { reader: stub, entriesOf: noEntries })).status === 503);
}

// Without the tables (as on a database where 0050_bounty_review.sql isn't applied): every query that names them fails
// as Postgres fails it (42P01); the page still lists the claims and says labels can't be saved.
{
  const noTable = () => Object.assign(new Error('relation does not exist'), { code: '42P01' });
  const names = (q: unknown) => Array.isArray(q) && (q as string[]).join('').includes('review_');
  const away = new Proxy(S as unknown as (...a: unknown[]) => unknown, {
    apply: (fn, self, args) => (names(args[0]) ? Promise.reject(noTable()) : Reflect.apply(fn, self, args)),
    get: (o, k) => (k === 'begin' ? async () => { throw noTable(); } : Reflect.get(o, k)),
  }) as unknown as NonNullable<Sql>;
  const v3 = ((await R.reviewView(away, admin, { reader: stub, entriesOf: noEntries })) as { body: import('../src/lib/review/types').ReviewView }).body;
  check('without the tables: claims listed, labelsReady false', v3.claims.length === 5 && v3.labelsReady === false);
  check('without the tables: a label change answers 503', (await R.changeMarks(away, admin, { kind: 'bounty_claim', subject: '560:4255', label: 'good', on: true }, { reader: stub, entriesOf: noEntries })).status === 503);
}

// Pictures.
{
  const I = await import('../src/lib/review/remote-image');
  check('a picture: the tokenURI comes from Base, not the request', (await R.claimPictureFor(admin, '4255', { reader: stub, picture: async (u) => (u === 'https://pictures.snowmoon.party/images/readers/abc.jpg' ? { jpeg: Buffer.from('ok') } : null) })).status === 200);
  check('a picture for a claim not on the bounty: 404', (await R.claimPictureFor(admin, '9999', { reader: stub, picture: async () => ({ jpeg: Buffer.from('x') }) })).status === 404);
  check('a picture that cannot be read: 502, the claim still listed', (await R.claimPictureFor(admin, '4258', { reader: stub, picture: async () => null })).status === 502);
  for (const u of ['http://example.com/a.jpg', 'https://127.0.0.1/a.jpg', 'https://localhost/a.jpg', 'https://[::1]/a.jpg', 'https://intranet/a.jpg', 'https://a.internal/x', 'https://u:p@example.com/a', 'https://example.com:8443/a']) check(`not fetched: ${u}`, I.allowedUrl(u) === null);
  check('fetched: https to a public host name', I.allowedUrl('https://beige-impossible-dragon-883.mypinata.cloud/ipfs/Qm') !== null);
  for (const ip of ['10.0.0.1', '127.0.0.1', '169.254.169.254', '172.16.0.1', '192.168.1.1', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '::ffff:127.0.0.1', 'not-an-ip']) check(`a private address is refused: ${ip}`, I.privateAddress(ip));
  check('a public address is allowed', !I.privateAddress('104.16.1.1') && !I.privateAddress('2606:4700::1'));

  // DNS rebinding (owner, 2026-11-23): the check is the connection's own lookup. A host whose first answer is public and
  // whose second is 127.0.0.1 is refused at the connection, through the real node:https path (no request is sent: the
  // lookup refuses before any socket connects).
  {
    const asked: string[] = [];
    const rebinding: import('../src/lib/review/remote-image').Resolve = async (h) => (asked.push(h), asked.length === 1 ? ['104.16.1.1'] : ['127.0.0.1']);
    await rebinding('rebind.example'); // the answer a separate check before the fetch would have seen: public
    let threw = '';
    try {
      await I.cappedFetch('https://rebind.example/x.png', { resolve: rebinding });
    } catch (e) {
      threw = (e as Error).message;
    }
    check('DNS rebinding: a second lookup of 127.0.0.1 is refused by the connection itself', threw === 'host not allowed' && asked.length === 2, `${threw}; lookups ${asked.length}`);
    const lk = I.guardedLookup(async () => ['93.184.216.34', '10.0.0.7']);
    const out = await new Promise<string>((done) => (lk as unknown as (h: string, o: object, cb: (e: Error | null) => void) => void)('mixed.example', { all: true }, (e) => done(e ? e.message : 'connected')));
    check('a host with one public and one private address is refused (every address the socket might use)', out === 'host not allowed');
    const one = I.guardedLookup(async () => ['93.184.216.34']);
    const got = await new Promise<string>((done) => (one as unknown as (h: string, o: object, cb: (e: Error | null, a?: unknown, f?: number) => void) => void)('public.example', {}, (e, a, f) => done(e ? e.message : `${a}/${f}`)));
    check('a public address is handed to the connection (one-address form)', got === '93.184.216.34/4');
    const src = read('src/lib/review/remote-image.ts');
    check('every hop goes through the guarded lookup (node:https with lookup, no global fetch)', /httpsGet\(url, \{ lookup: lookupFn/.test(src) && !/\bawait fetch\(|fetcher\(/.test(src));
  }

  // The logic of hops and the byte cap, with a stand-in for the connection.
  type G = import('../src/lib/review/remote-image').Getter;
  const getter = (routes: Record<string, () => { status: number; type?: string; location?: string; body?: Buffer }>): G => async (u) => {
    const r = (routes[u.href] ?? (() => ({ status: 404 })))();
    return { status: r.status, location: r.location ?? null, contentType: r.type ?? '', body: (async function* () { if (r.body) yield new Uint8Array(r.body); })(), cancel: () => {} };
  };
  let threw = '';
  try {
    await I.cappedFetch('https://a.example/x', { getter: getter({ 'https://a.example/x': () => ({ status: 302, location: 'http://169.254.169.254/latest' }) }) });
  } catch (e) {
    threw = (e as Error).message;
  }
  check('a redirect to a private address is not followed', threw === 'url not allowed');
  threw = '';
  try {
    await I.cappedFetch('https://a.example/big', { getter: getter({ 'https://a.example/big': () => ({ status: 200, body: Buffer.alloc(I.MAX_BYTES + 1) }) }) });
  } catch (e) {
    threw = (e as Error).message;
  }
  check('a body over the cap is dropped', threw === 'too large');

  // Raster only (owner, 2026-11-23): JPEG, PNG, WebP, GIF and AVIF, by their bytes and sharp's reading; never SVG.
  const sharp = (await import('sharp')).default;
  const base = () => sharp({ create: { width: 40, height: 30, channels: 3, background: '#88a' } });
  const rasters: Record<string, Buffer> = {
    jpeg: await base().jpeg().toBuffer(), png: await base().png().toBuffer(), webp: await base().webp().toBuffer(), gif: await base().gif().toBuffer(), avif: await base().avif().toBuffer(),
  };
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="red"/></svg>');
  const one = (body: Buffer, type: string) => getter({ 'https://img.example/p': () => ({ status: 200, type, body }) });
  for (const [k, b] of Object.entries(rasters)) {
    const pic = await I.claimPicture('https://img.example/p', 1200, { getter: one(b, `image/${k}`) });
    check(`${k.toUpperCase()}: accepted, known by its bytes, drawn again as a JPEG`, I.rasterKind(b) === k && pic?.kind === k && pic.jpeg[0] === 0xff && pic.jpeg[1] === 0xd8, `${I.rasterKind(b)} ${pic?.kind}`);
  }
  check('SVG sent as image/svg+xml: refused', (await I.claimPicture('https://img.example/p', 1200, { getter: one(svg, 'image/svg+xml') })) === null);
  check('SVG sent as image/png (a lying type): refused, the bytes decide', (await I.claimPicture('https://img.example/p', 1200, { getter: one(svg, 'image/png') })) === null);
  check('SVG named by JSON metadata: refused', (await I.claimPicture('https://meta.example/m.json', 1200, { getter: getter({ 'https://meta.example/m.json': () => ({ status: 200, type: 'application/json', body: Buffer.from(JSON.stringify({ image: 'https://img.example/s.svg' })) }), 'https://img.example/s.svg': () => ({ status: 200, type: 'image/png', body: svg }) }) })) === null);
  check('HTML: refused', (await I.claimPicture('https://img.example/p', 1200, { getter: one(Buffer.from('<!doctype html><img src=x>'), 'text/html') })) === null);
  const heic = await base().heif({ compression: 'hevc' }).toBuffer().catch(() => null);
  if (heic) check('HEIC (not one of the five): refused', I.rasterKind(heic) === null && (await I.claimPicture('https://img.example/p', 1200, { getter: one(heic, 'image/heic') })) === null);
  proof('a JPEG header on SVG bytes is refused by sharp’s reading', (await I.claimPicture('https://img.example/p', 1200, { getter: one(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), svg]), 'image/jpeg') })) === null);
  const pic = await I.claimPicture('https://meta.example/m.json', 1200, { getter: getter({ 'https://meta.example/m.json': () => ({ status: 200, type: 'application/json', body: Buffer.from(JSON.stringify({ image: 'https://img.example/p.png' })) }), 'https://img.example/p.png': () => ({ status: 200, type: 'image/png', body: rasters.png }) }) });
  check('JSON naming a PNG: the picture, drawn again as a JPEG', pic !== null && pic.kind === 'png' && pic.from === 'https://img.example/p.png');
  check('ipfs:// goes through the configured gateway', I.toHttps('ipfs://QmA') === `${BOUNTY_REVIEW.ipfsGateway}QmA`);
}

// --- The Ephelion voice bounty (owner, 2026-12-05): poidh.xyz's 1582, bounty 596 on the contract ------------------
{
  const V = await import('../src/lib/review/voice');
  const Ru = await import('../src/lib/review/rules');
  const VOICE_TEXT = `Looking for voice acting talent!\n\n\nHow to enter\n1. Create and publish a voice performance of a Lord Ephelion speech at https://snowmoon.party/ephelion. It has to be made on the site.\n2. Share it on Farcaster, Bluesky, Lens or X.\n\n\nWhat to submit: just 2 links, your performance on snowmoon.party and your post.\n\nRules\n- Up to 3 submissions per person.\n- Closes Friday 11 December, 11:59 pm Pacific.\n\nWhat we're exploring\nWe're experimenting.\n`;
  const VCREATED = t('2026-12-05T00:32:28Z');
  const vr = Ru.readRules(VOICE_TEXT, VCREATED);
  check('voice rules read from the bounty: the close (Fri 11 Dec, 11:59 pm Pacific) and three per person', vr.close?.endsAt === '2026-12-12T08:00:00.000Z' && vr.close.text === 'Closes Friday 11 December, 11:59 pm Pacific.' && vr.perPerson?.max === 3 && vr.steps.length === 2, JSON.stringify(vr));
  const T1 = '7a000000-0000-4000-8000-000000000001', T2 = '7a000000-0000-4000-8000-000000000002', T3 = '7a000000-0000-4000-8000-000000000003', TX = '7a000000-0000-4000-8000-0000000000ff';
  check('take links: snowmoon.party/ephelion/take/<id>, with or without www or a trailing part; nothing else', JSON.stringify(V.takeIdsIn(`https://snowmoon.party/ephelion/take/${T1} and https://www.snowmoon.party/ephelion/take/${T2}?ref=x and https://snowmoon.party/ephelion/take/${T1} https://evil.example/ephelion/take/${T3} https://snowmoon.party/ephelion`)) === JSON.stringify([T1, T2]));
  check('post links: Farcaster, Bluesky, Lens as Submit reads them, and X; nothing else', JSON.stringify(V.socialLinksIn('https://farcaster.xyz/zeimaker/0xabcdef12 https://bsky.app/profile/a.bsky.social/post/3kabc https://hey.xyz/posts/abc123 https://x.com/someone/status/1234567890 https://youtube.com/watch?v=1').map((s) => s.network)) === JSON.stringify(['farcaster', 'bluesky', 'lens', 'x']));
  // Takes in the site's records: live, hidden after a report, taken down by its maker; TX is no take here.
  const pic = (id: string) => JSON.stringify({ source: 'preset', scene: 'study', key: `takes/${id}/pic-${'a'.repeat(64)}.png`, sha256: 'a'.repeat(64) });
  const files = (id: string) => JSON.stringify([{ role: 'audio', key: `takes/${id}/take-${'b'.repeat(64)}.mp3`, sha256: 'b'.repeat(64), part: 'take' }, { role: 'picture', key: `takes/${id}/pic-${'a'.repeat(64)}.png`, sha256: 'a'.repeat(64) }]);
  const recipe = JSON.stringify({ voice: { preset: { name: 'Ember' } }, speech: { title: 'The Sermon on Winners' }, spoken: {}, performer: { name: 'zeimaker' }, take: { label: 'word for word' } });
  await pg.exec(`reset role; set session_replication_role = replica;
    insert into studio.voice_publications (id, draft_id, fid, named, recipe, files, kind, speech_id, picture, published_at) values
      ('${T1}', gen_random_uuid(), 900001, true, '${recipe}', '${files(T1)}', 'take', 'sermon-winners', '${pic(T1)}', '2026-12-06T10:00:00Z'),
      ('${T2}', gen_random_uuid(), 900001, true, '${recipe}', '${files(T2)}', 'take', 'sermon-losers', '${pic(T2)}', '2026-12-06T11:00:00Z'),
      ('${T3}', gen_random_uuid(), 900002, true, '${recipe}', '${files(T3)}', 'take', 'sermon-winners', '${pic(T3)}', '2026-12-06T12:00:00Z');
    update studio.voice_publications set hidden_at = now(), hidden_by = 6786, hidden_role = 'moderator' where id = '${T2}';
    update studio.voice_publications set taken_down_at = now() where id = '${T3}';
    set session_replication_role = origin; set role studio_writer;`);
  const takes = await V.takesById(S, [T1, T2, T3, TX]);
  check('a live take: its title, performer, voice, label, publish time, picture and audio (the site’s own media)', takes.get(T1)?.state === 'live' && takes.get(T1)!.title === 'The Sermon on Winners' && takes.get(T1)!.performer === 'zeimaker' && takes.get(T1)!.voice === 'Ember' && takes.get(T1)!.audio.length === 1 && /takes\/7a000000-0000-4000-8000-000000000001\/take-/.test(takes.get(T1)!.audio[0].url) && Boolean(takes.get(T1)!.picture), JSON.stringify(takes.get(T1)));
  check('takes not live: hidden after a report, taken down, not a take here; none plays (no files given out)', takes.get(T2)?.state === 'hidden' && takes.get(T3)?.state === 'taken-down' && takes.get(TX)?.state === 'not-found' && [T2, T3, TX].every((id) => takes.get(id)!.audio.length === 0 && takes.get(id)!.picture === null));
  // Claims on bounty 596: a good one, one missing the post, one missing the take, one whose take is gone, and a fourth
  // from one address.
  const VA = '0x' + 'a1'.repeat(20), VB = '0x' + 'b2'.repeat(20);
  const VCLAIMS: StubClaim[] = [
    { id: 9001, issuer: VA, bounty: 596, name: 'Sermon, word for word', description: `https://snowmoon.party/ephelion/take/${T1}\nhttps://farcaster.xyz/zeimaker/0xabcdef12`, createdAt: t('2026-12-06T10:05:00Z'), uri: null },
    { id: 9002, issuer: VA, bounty: 596, name: 'No post', description: `https://snowmoon.party/ephelion/take/${T1}`, createdAt: t('2026-12-06T10:06:00Z'), uri: null },
    { id: 9003, issuer: VA, bounty: 596, name: 'No take', description: 'https://x.com/someone/status/1234567890', createdAt: t('2026-12-06T10:07:00Z'), uri: null },
    { id: 9004, issuer: VA, bounty: 596, name: 'Fourth, hidden take', description: `https://snowmoon.party/ephelion/take/${T2} https://bsky.app/profile/a.bsky.social/post/3kabc`, createdAt: t('2026-12-06T10:08:00Z'), uri: null },
    { id: 9005, issuer: VB, bounty: 596, name: 'Not a take, late', description: `https://snowmoon.party/ephelion/take/${TX} https://hey.xyz/posts/abc123`, createdAt: t('2026-12-12T08:00:30Z'), uri: null },
  ];
  const VLIST = VCLAIMS.map((c) => c.id);
  const vstub = {
    readContract: async (a: { args: readonly bigint[] }) => [BigInt(a.args[0]), '0x5bE8bDC96c423f265FC589ff8611e4C72eE94dCA', 'Snowmoon: Lord Ephelion (Part A)', VOICE_TEXT, 30000000000000000n, '0x0000000000000000000000000000000000000000', BigInt(VCREATED), 0n],
    multicall: async (a: { contracts: { functionName: string; args: readonly bigint[] }[] }) => a.contracts.map((c) => {
      if (c.functionName === 'bountyClaims') { const i = Number(c.args[1]); return i < VLIST.length ? { status: 'success', result: BigInt(VLIST[i]) } : { status: 'failure', error: new Error('revert') }; }
      const cl = VCLAIMS.find((x) => x.id === Number(c.args[0]));
      if (!cl) return { status: 'failure', error: new Error('revert') };
      if (c.functionName === 'claims') return { status: 'success', result: [BigInt(cl.id), cl.issuer, BigInt(cl.bounty), '0x5bE8bDC96c423f265FC589ff8611e4C72eE94dCA', cl.name, cl.description, BigInt(cl.createdAt), false] };
      return { status: 'failure', error: new Error('no uri') };
    }),
  } as unknown as Parameters<typeof C.readOnChain>[0];
  const vv = await R.reviewView(S, admin, { reader: vstub, bounty: 'ephelion' });
  check('the voice bounty: 404 to a non-admin, nothing read', (await R.reviewView(S, 501, { reader: vstub, bounty: 'ephelion' })).status === 404);
  const vb = (vv as { body: import('../src/lib/review/types').ReviewView }).body;
  check('the voice bounty: its claims, newest first, its name and poidh page; no challenge tabs', vv.status === 200 && vb.bountyKey === 'ephelion' && vb.claims.map((c) => c.id).join() === '9005,9004,9003,9002,9001' && vb.bounty?.poidhUrl === 'https://poidh.xyz/base/bounty/1582' && vb.entries.length === 0 && vb.notEntered.length === 0, JSON.stringify(vb.claims.map((c) => c.id)));
  check('the switch lists the bounties, Part B\'s first (2026-12-16), the backstory one archived', JSON.stringify(vb.bounties) === JSON.stringify([{ key: 'partb', name: 'Ephelion storyboards (Part B)', archived: false }, { key: 'ephelion', name: 'Ephelion voice (Part A)', archived: false }, { key: 'backstory', name: 'Backstory and the remix challenge', archived: true }]), JSON.stringify(vb.bounties));
  const vc = (id: number) => vb.claims.find((c) => c.id === id)!;
  check('a good claim: its live take and its post, no flags', vc(9001).voice?.takes[0]?.state === 'live' && vc(9001).voice!.socials[0].network === 'farcaster' && vc(9001).voice!.flags.length === 0 && vc(9001).hints.find((h) => h.key === 'take')?.state === 'yes', JSON.stringify(vc(9001).voice));
  check('flag: missing the post link', JSON.stringify(vc(9002).voice?.flags) === JSON.stringify(['Missing the post link']));
  check('flag: missing the take link (an X post is still a post, shown as a link)', JSON.stringify(vc(9003).voice?.flags) === JSON.stringify(['Missing the take link']) && vc(9003).voice!.socials[0].network === 'x');
  check('flag: a take that isn’t on the site (hidden), and the fourth claim from one address', JSON.stringify(vc(9004).voice?.flags) === JSON.stringify(['The take isn’t on the site', 'Over 3 submissions from this address']), JSON.stringify(vc(9004).voice?.flags));
  check('flag: a link that is not a take here; and a claim after the close is a ✗ hint', JSON.stringify(vc(9005).voice?.flags) === JSON.stringify(['The take isn’t on the site']) && vc(9005).hints.find((h) => h.key === 'onTime')?.state === 'no');
  check('every voice hint quotes the bounty’s own words when it says them', vb.claims.every((c) => c.hints.every((h) => h.rule === null || VOICE_TEXT.includes(h.rule))));
  check('labels and archive save on a voice claim (596:<id>)', (await R.changeMarks(S, admin, { kind: 'bounty_claim', subject: '596:9001', label: 'good', on: true }, { reader: vstub })).status === 200 && (await R.changeMarks(S, admin, { kind: 'bounty_claim', subject: '596:1', label: 'good', on: true }, { reader: vstub })).status === 404 && (await R.changeMarks(S, admin, { kind: 'bounty_claim', subject: '597:9001', label: 'good', on: true }, { reader: vstub })).status === 404);
  const bk = ((await R.reviewView(S, admin, { reader: stub, entriesOf: noEntries, bounty: 'backstory' })) as { body: import('../src/lib/review/types').ReviewView }).body;
  check('the backstory bounty still shows as before, archived, with its own claims', bk.bountyKey === 'backstory' && bk.claims.length === 5 && bk.claims.every((c) => !c.voice) && bk.bounty?.poidhUrl === 'https://poidh.xyz/base/bounty/1546');
  const comp = read('src/components/admin-bounty-review.tsx');
  check('the page: a bounty switch (the voice bounty first), flags shown, the take with the site’s own player, X as a link', /view\.bounties\.map/.test(comp) && /useState<'partb' \| 'ephelion' \| 'backstory'>\('partb'\)/.test(comp) && /className="ab-flags"/.test(comp) && /<TakePlayer picture=\{t\.picture\} audio=\{t\.audio\}/.test(comp) && /Post on X \(not read here\)/.test(comp));
  check('the routes default to the voice bounty and pass ?bounty= on', ['route.ts', 'inline/route.ts', 'image/route.ts'].every((f) => /isReviewBounty\(b\) \? b : 'ephelion'/.test(read(`src/app/api/admin/bounty/${f}`))));
}

// --- Part B's bounty (Nate, 2026-12-16): poidh.xyz's 1606, bounty 620 on the contract: the parts that need no table --
{
  const PB = await import('../src/lib/review/part-b');
  const Ru = await import('../src/lib/review/rules');
  // The bounty's own text, as read on Base on 2026-12-16.
  const PB_TEXT = "Storyboard one of Lord Ephelion's speeches. On snowmoon.party, pick one of four speeches and a setting, then set ready-made pictures to the take: where each cut goes, which picture, and when each starts and ends. Then publish your storyboard.\n\nTo enter, submit up to 4 claims here, one per speech. Each claim is 2 links:\n1. your published storyboard on snowmoon.party\n2. a post sharing it on Farcaster, Bluesky, Lens or X\n\nFor the claim's picture, use a still from your storyboard. If you republish a storyboard, it gets a new link: submit the new one.\n\nCloses Wednesday 23 December, 11:59 pm Pacific. The winner is chosen and paid through poidh.\n\nStart here: https://snowmoon.party/storyboard/part-b";
  const pr = Ru.readRules(PB_TEXT, t('2026-12-16T18:28:20Z'));
  check('Part B rules read from the bounty: the close (Wed 23 Dec, 11:59 pm Pacific), four per person, the two link steps', pr.close?.endsAt === '2026-12-24T08:00:00.000Z' && pr.close.text === 'Closes Wednesday 23 December, 11:59 pm Pacific.' && pr.perPerson?.max === 4 && pr.steps.some((x) => /published storyboard/.test(x)) && pr.steps.some((x) => /sharing it/.test(x)), JSON.stringify({ close: pr.close, pp: pr.perPerson, steps: pr.steps }));
  const S1 = '5b000000-0000-4000-8000-000000000001', S2 = '5b000000-0000-4000-8000-000000000002';
  check('storyboard links: snowmoon.party/ephelion/storyboard/<id>, with or without www or a trailing part; a take or other page is not one', JSON.stringify(PB.storyboardIdsIn(`https://snowmoon.party/ephelion/storyboard/${S1} https://www.snowmoon.party/ephelion/storyboard/${S2}?x=1 https://snowmoon.party/ephelion/take/${S1} https://snowmoon.party/storyboard/part-b https://evil.example/ephelion/storyboard/${S1}`)) === JSON.stringify([S1, S2]));
  const live = { id: S1, href: `/ephelion/storyboard/${S1}`, state: 'live' as const, speechId: 'doing-fine-v2', title: 'Doing fine', maker: 'zeimaker', publishedAt: '2026-12-17T10:00:00.000Z', picture: 'https://media.snowmoon.party/x.jpg', shots: 6 };
  const post = [{ network: 'farcaster' as const, url: 'https://farcaster.xyz/zeimaker/0xabcdef12' }];
  const good = PB.partBHints(pr, { createdAt: '2026-12-17T10:05:00.000Z' }, [live], post, { n: 1, of: 1 }, 0);
  check('a good Part B claim: a published storyboard, a post, on time, within four; no flags; each hint quotes the bounty', good.flags.length === 0 && good.hints.every((h) => h.state === 'yes') && good.hints.every((h) => h.rule === null || PB_TEXT.includes(h.rule)), JSON.stringify(good));
  const bad = PB.partBHints(pr, { createdAt: '2026-12-24T08:00:30.000Z' }, [{ ...live, state: 'unpublished', picture: null }], [], { n: 5, of: 5 }, 1);
  check('flags: an unpublished storyboard, a missing post, a fifth claim, two claims on one speech; after the close is a ✗', JSON.stringify(bad.flags) === JSON.stringify(['The storyboard isn’t published on the site', 'Missing the post link', 'Over 4 claims from this address', 'Another claim from this address is on the same speech']) && bad.hints.find((h) => h.key === 'onTime')?.state === 'no', JSON.stringify(bad.flags));
  const none = PB.partBHints(pr, { createdAt: '2026-12-17T10:05:00.000Z' }, [], post, { n: 1, of: 1 }, 0);
  check('flag: missing the storyboard link', JSON.stringify(none.flags) === JSON.stringify(['Missing the storyboard link']));
  const voiceStill = Ru.readRules('Submit up to 3 submissions per person. Closes Friday 11 December, 11:59 pm Pacific.', t('2026-12-05T00:00:00Z'));
  check('... and the older wording still reads as before ("up to 3 submissions per person")', voiceStill.perPerson?.max === 3);
}

// --- The live part (owner, 2026-11-27): posts and profiles read from their networks when an admin opens the page --
{
  const IN = await import('../src/lib/review/inline');
  const MD = await import('../src/lib/review/media');
  const CAST = '0x' + 'c'.repeat(40);
  const DID = 'did:plc:' + 'q'.repeat(24);
  const asked: string[] = [];
  const counts = { follower_count: 9999, following_count: 1, reactions: { likes_count: 77, recasts_count: 5 }, replies: { count: 3 }, followersCount: 55, likeCount: 4, repostCount: 2, replyCount: 1 };
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
  const stubFetch = (async (u: string | URL) => {
    const url = String(u);
    asked.push(url);
    const h = new URL(url);
    if (h.hostname === 'api.neynar.com' && h.pathname.endsWith('/user/bulk-by-address')) {
      return json({ [LINKED]: [{ fid: 900001, username: 'zeimaker', display_name: 'Zei Maker', pfp_url: 'https://img.example/zei.png', profile: { bio: { text: 'I draw Zei. https://snowmoon.party' } }, ...counts }] });
    }
    if (h.hostname === 'api.neynar.com') {
      return json({ cast: { hash: CAST, text: 'My Bai entry https://snowmoon.party/challenge/p/72222222-2222-4222-8222-222222222222', timestamp: '2026-11-20T10:00:00Z', author: { fid: 900001, username: 'zeimaker', display_name: 'Zei Maker', pfp_url: 'https://img.example/zei.png', profile: { bio: { text: 'I draw Zei.' } }, ...counts }, embeds: [{ url: 'https://img.example/post.jpg', metadata: { content_type: 'image/jpeg' } }, { url: 'https://snowmoon.party/challenge/p/x' }], ...counts } });
    }
    if (h.hostname === 'public.api.bsky.app' && h.pathname.endsWith('getPosts')) {
      return json({ posts: [{ uri: `at://${DID}/app.bsky.feed.post/3kabc`, author: { did: DID, handle: 'seila.bsky.social', labels: [] }, record: { text: 'Seila, as I see her', createdAt: '2026-11-21T09:00:00Z' }, indexedAt: '2026-11-21T09:00:01Z', labels: [], embed: { $type: 'app.bsky.embed.images#view', images: [{ fullsize: 'https://cdn.bsky.example/img/a.jpg' }] }, ...counts }] });
    }
    if (h.hostname === 'public.api.bsky.app' && h.pathname.endsWith('getProfiles')) {
      return json({ profiles: [{ did: DID, handle: 'seila.bsky.social', displayName: 'Seila fan', description: 'Bluesky bio', avatar: 'https://cdn.bsky.example/av.jpg', labels: [], ...counts }] });
    }
    if (h.hostname === 'public.api.bsky.app' && h.pathname.endsWith('resolveHandle')) return json({ did: DID });
    return new Response('not stubbed', { status: 599 });
  }) as typeof fetch;
  const N = process.env.NEYNAR_API_KEY;
  process.env.NEYNAR_API_KEY = 'test-key-not-real';
  IN.forgetInline();
  // A claim whose description links a Bluesky post (and some non-post addresses); an entry with a stored cast.
  CLAIMS.find((c) => c.id === 4258)!.description = 'One.\n\nhttps://bsky.app/profile/seila.bsky.social/post/3kabc and https://evil.example/x';
  await pg.exec(`reset role; insert into studio.version_posts (version_id, network, post_id, handle, posted_at, url, fid) values ('${ENTRY}', 'farcaster', '${CAST}', 'zeimaker', '2026-11-20T10:00:00Z', 'https://farcaster.xyz/zeimaker/${CAST.slice(0, 10)}', 900001); set role studio_writer;`);
  const { onChain } = await import('../src/lib/review/chain');
  await onChain({ fresh: true, reader: stub }).catch(() => null);
  let reads = 0;
  const spy = new Proxy(S as object, { get: (tt, k) => ((reads++, Reflect.get(tt, k))) }) as NonNullable<Sql>;
  asked.length = 0;
  check('the live part: 404 to signed out and a non-admin, and nothing asked of any network', (await R.inlineView(spy, null, { reader: stub, entriesOf: oneEntry, fetcher: stubFetch })).status === 404 && (await R.inlineView(spy, 501, { reader: stub, entriesOf: oneEntry, fetcher: stubFetch })).status === 404 && asked.length === 0 && reads === 0);
  const a = await R.inlineView(S, admin, { reader: stub, entriesOf: oneEntry, fetcher: stubFetch });
  const live = (a as { body: import('../src/lib/review/types').InlineView }).body;
  check('the live part: 200 for an admin', a.status === 200);
  const prof = live.claims['560:4255']?.profile;
  check('a claimer’s Farcaster profile, found by their address: name, handle, bio, picture, link', prof?.name === 'Zei Maker' && prof.handle === 'zeimaker' && prof.bio === 'I draw Zei. https://snowmoon.party' && prof.url === 'https://farcaster.xyz/zeimaker' && /^\/api\/admin\/bounty\/media\?m=m1\./.test(prof.picture ?? ''), JSON.stringify(prof));
  check('one Neynar call for every claimer’s address (23 addresses would be one call too)', asked.filter((u) => u.includes('bulk-by-address')).length === 1);
  const bpost = live.claims['560:4258']?.posts?.[0];
  check('a Bluesky post linked in a claim: its words, picture, date and writer (name, handle, bio, picture)', bpost?.ok === true && bpost.post.text === 'Seila, as I see her' && bpost.post.pictures.length === 1 && bpost.post.at === '2026-11-21T09:00:00.000Z' && bpost.post.author?.name === 'Seila fan' && bpost.post.author.bio === 'Bluesky bio' && bpost.post.author.handle === 'seila.bsky.social', JSON.stringify(bpost));
  check('the claim’s other addresses are not posts and are not read', live.claims['560:4258'].posts.length === 1 && !asked.some((u) => u.includes('evil.example')));
  const epost = live.entries[ENTRY]?.posts?.[0];
  check('an entry’s stored cast: words, its one picture (not the link), date, and the writer', epost?.ok === true && epost.post.network === 'farcaster' && epost.post.text.startsWith('My Bai entry') && epost.post.pictures.length === 1 && epost.post.author?.handle === 'zeimaker' && epost.post.url === `https://farcaster.xyz/zeimaker/${CAST.slice(0, 10)}`, JSON.stringify(epost));
  const all = JSON.stringify(live);
  check('no like, recast, reply or follower count anywhere in the answer', !/follower|following|likes?_?count|recast|repost|repl(y|ies)_?count|"count"|9999|\b77\b/i.test(all), all.slice(0, 200));
  check('every request went to Neynar, Bluesky’s public API or Lens’s API, and the pasted address was never fetched', asked.every((u) => ['api.neynar.com', 'public.api.bsky.app', 'api.lens.xyz'].includes(new URL(u).hostname)) && !asked.some((u) => u.startsWith('https://bsky.app/')));
  check('pictures are signed addresses of the admin media route, never the network’s own', !/img\.example|cdn\.bsky\.example/.test(all) && /\/api\/admin\/bounty\/media\?m=m1\./.test(all));
  const before = asked.length;
  await R.inlineView(S, admin, { reader: stub, entriesOf: oneEntry, fetcher: stubFetch });
  check('opened again within 5 minutes: nothing asked again (kept in memory, never stored)', asked.length === before);
  check('nothing stored: no table holds posts’ words or profiles', !/\btext\b|bio|pfp|avatar/i.test(JSON.stringify((await pg.query(`select column_name from information_schema.columns where table_schema = 'studio' and table_name = 'version_posts'`)).rows)));
  // Without a Neynar key: Farcaster says so; Bluesky still reads.
  IN.forgetInline();
  delete process.env.NEYNAR_API_KEY;
  const nk = ((await R.inlineView(S, admin, { reader: stub, entriesOf: oneEntry, fetcher: stubFetch })) as { body: import('../src/lib/review/types').InlineView }).body;
  check('without a Neynar key: Farcaster posts and profiles say why, Bluesky still reads', /Neynar key/.test(nk.farcasterNote ?? '') && nk.entries[ENTRY].posts[0]?.ok === false && nk.claims['560:4258'].posts[0]?.ok === true);
  process.env.NEYNAR_API_KEY = N ?? '';
  if (!N) delete process.env.NEYNAR_API_KEY;
  // The media route: admins only; it fetches only an address our server signed, within 30 minutes.
  const media = await import('../src/app/api/admin/bounty/media/route');
  const m = MD.signMedia('https://img.example/zei.png')!;
  const tok = new URL(`http://x${m}`).searchParams.get('m')!;
  check('a media token reads back to the address it signed', MD.readMedia(tok) === 'https://img.example/zei.png');
  check('a forged or changed media token is refused', MD.readMedia(tok.replace(/\.[^.]+$/, '.AAAA')) === null && MD.readMedia(`m1.${Buffer.from(JSON.stringify({ u: 'https://169.254.169.254/', exp: 9999999999 })).toString('base64url')}.x`) === null);
  check('only https addresses are ever signed (no javascript:, data:, http:)', MD.signMedia('javascript:alert(1)') === null && MD.signMedia('data:image/png;base64,AA') === null && MD.signMedia('http://img.example/a.png') === null);
  const mreq = (t: string | null) => new Request(`http://localhost/api/admin/bounty/media?m=${encodeURIComponent(tok)}`, { headers: t ? { authorization: `Bearer ${t}` } : {} });
  check('the media route answers 404 when signed out', (await media.GET(mreq(null))).status === 404);
  check('the inline and media routes answer private, never shared-cached', /private, no-store/.test(read('src/app/api/admin/bounty/inline/route.ts')) && /if \(!isAdmin\(fid\)\) return NextResponse\.json\(\{ error: 'Not found' \}, \{ status: 404/.test(read('src/app/api/admin/bounty/media/route.ts')) && /readMedia\(/.test(read('src/app/api/admin/bounty/media/route.ts')) && /claimPicture\(url/.test(read('src/app/api/admin/bounty/media/route.ts')));
  {
    const { PRIVACY, LEGAL, legalKey } = await import('../src/lib/legal');
    const privacy = PRIVACY.sections.flatMap((x) => x.body.flat()).join('\n');
    check('Privacy §7 carries the owner’s reread line (2026-11-27), with the address lookup, word for word; the reread key matches', privacy.includes('When an admin reviews the challenge\'s entries, the site reads each entry\'s or claim\'s linked post and its writer\'s public profile again from the post\'s network (through Neynar for a Farcaster post), and the Farcaster profile of the address that made each claim, through Neynar, to show them to the admin, and doesn\'t keep them.') && LEGAL.ownerReread.privacy?.words === legalKey(PRIVACY));
    check('principles.md carries the principle 6 exception, with the address lookup, word for word', read('docs/principles.md').replace(/\n/g, ' ').includes('server reads each challenge entry\'s or poidh claim\'s linked post and its writer\'s public profile, and the Farcaster profile of the address that made each claim, from the post\'s own network (Neynar for Farcaster, Bluesky\'s public API, Lens\'s API), and the pictures they name, to show them to the admin.'));
  }
  const comp = read('src/components/admin-bounty-review.tsx');
  check('the page never loads a network’s picture itself: every live picture goes through AuthImage (the media route)', !/<img[^>]+src=\{(p|x|slot)\./.test(comp) && /<AuthImage key=\{m\} src=\{m\}/.test(comp) && /<AuthImage src=\{p\.picture\}/.test(comp));
}

// --- P5: the labels are private --------------------------------------------------------------------------------
{
  const OWN = new Set(['src/lib/review/voice.ts', 'src/lib/review/part-b.ts', 'src/lib/review/inline.ts', 'src/lib/review/media.ts', 'src/app/api/admin/bounty/inline/route.ts', 'src/app/api/admin/bounty/media/route.ts', 'src/lib/review/review.ts', 'src/lib/review/types.ts', 'src/lib/review/rules.ts', 'src/lib/review/chain.ts', 'src/lib/review/remote-image.ts', 'src/app/api/admin/bounty/route.ts', 'src/app/api/admin/bounty/marks/route.ts', 'src/app/api/admin/bounty/image/route.ts', 'src/app/admin/bounty/page.tsx', 'src/app/admin/bounty/not-found.tsx', 'src/components/admin-bounty-review.tsx', 'src/styles/admin-bounty.css']);
  const files = walk('src').map((f) => ({ file: f, text: read(f) }));
  const TABLES = /\breview_(labels|notes|log)\b/;
  const CODE = /from ['"](~\/lib\/review\/|\.\.?\/(\.\.\/)*review\/|\.\/review\/)|lib\/review\//;
  const problems = (fs: { file: string; text: string }[]) => fs.filter((f) => !OWN.has(f.file) && (TABLES.test(f.text) || CODE.test(f.text))).map((f) => f.file);
  check('P5: only the admin review’s own files read the review tables or the review code', problems(files).length === 0, problems(files).join(', '));
  proof('a public page reading review_labels is caught', problems([...files, { file: 'src/app/challenge/entries/page.tsx', text: 'await sql`select * from studio.review_labels`' }]).length === 1);
  proof('a feed importing the review code is caught', problems([...files, { file: 'src/lib/feed.ts', text: "import { reviewView } from './review/review';" }]).length === 1);
  check('the review tables are in no read API, agent tool or feed file (src/app/api outside admin/bounty)', !files.some((f) => f.file.startsWith('src/app/api/') && !f.file.startsWith('src/app/api/admin/bounty/') && TABLES.test(f.text)));
  const { P5B_PLANTS, REVIEW_DIR } = await import('./lib/p5b');
  check('P5b (the owner\'s line, 2026-11-23): only src/lib/review writes or reads the review tables, on the real files', p5bProblems(files).filter((x) => /private review tables/.test(x)).length === 0 && REVIEW_DIR === 'src/lib/review/');
  proof('P5b catches a route outside src/lib/review writing studio.review_labels', p5bProblems([P5B_PLANTS.reviewWriteElsewhere]).some((x) => /writes the private review tables/.test(x)));
  proof('P5b catches a feed reading studio.review_labels', p5bProblems([P5B_PLANTS.reviewReadInFeed]).some((x) => /reads the private review tables/.test(x)));
  check('P5b lets src/lib/review write them', p5bProblems([{ file: 'src/lib/review/review.ts', text: "await tx`insert into studio.review_labels (kind) values ('x')`;" }]).filter((x) => /private review tables/.test(x)).length === 0);
  check('principles.md carries the owner\'s P5b line word for word (later clauses may follow it)', read('docs/principles.md').includes('admin code may write `studio.admin_picks`, and nothing else; and, from /admin/bounty only, its private review tables (studio.review_labels, studio.review_notes, studio.review_log), which no public page, feed or tool reads'));
  const mine = files.filter((f) => OWN.has(f.file));
  check('P5b passes on the new files (the review sorts behind its own 404 gate)', p5bProblems(mine).length === 0, p5bProblems(mine).join('; '));
  const lib = mine.find((f) => f.file === 'src/lib/review/review.ts')!;
  proof('P5b catches the review sorting without its 404 gate', p5bProblems([{ ...lib, text: lib.text.replace(/if \(!isAdmin\(fid\)\) return \{ status: 404[^\n]*/g, 'const admin = isAdmin(fid);') }]).length > 0);
  check('the page is always "not found", dynamic, noindex', /notFound\(\);/.test(read('src/app/admin/bounty/page.tsx')) && /index: false/.test(read('src/app/admin/bounty/page.tsx')));
  check('the routes answer private, never shared-cached', ['route.ts', 'marks/route.ts'].every((f) => /private, no-store/.test(read(`src/app/api/admin/bounty/${f}`))) && /private, max-age/.test(read('src/app/api/admin/bounty/image/route.ts')));
  const chainSrc = read('src/lib/review/chain.ts');
  const abiLines = [...chainSrc.matchAll(/'function [^']+'/g)].map((m) => m[0]);
  check('read-only on Base: every function in the ABI is a view, and nothing sends a transaction', abiLines.length === 4 && abiLines.every((l) => / view returns /.test(l)) && !/createClaim|sendTransaction|writeContract|WalletClient|eth_sendRawTransaction/.test(chainSrc));
  proof('a write function in the ABI is caught', ![...abiLines, "'function createClaim(uint256 bountyId, string name, string description, string uri)'"].every((l) => / view returns /.test(l)));
  check('the browser never loads a claimer’s host: pictures come from /api/admin/bounty/image', !/<img[^>]+src=\{c\.(uri|pictureHost)/.test(read('src/components/admin-bounty-review.tsx')) && /\/api\/admin\/bounty\/image\?bounty=\$\{bounty\}&claim=/.test(read('src/components/admin-bounty-review.tsx')));
}

check('no protocol errors on the test database', gate.protocolErrors().length === 0);
await sql.end({ timeout: 1 });
await server.stop();
// A voice claim's take (owner, 2026-12-10: "The picture is still huge on the review page"): the player's picture is held
// to a 16:9 frame the width of the card by the review's own stylesheet (ephelion.css isn't loaded on /admin/bounty).
{
  const css = readFileSync('src/styles/admin-bounty.css', 'utf8');
  const sized = (c: string) => /\.ab-take \.eph-take-stage \{[^}]*overflow: hidden;[^}]*aspect-ratio: 16 \/ 9;[^}]*width: 100%;/.test(c) && /\.ab-take \.eph-take-stage img \{[^}]*position: absolute;[^}]*width: 100%; height: 100%; object-fit: cover;/.test(c);
  check('take: the picture is a 16:9 frame the width of the card, never its full size', sized(css));
  check('proof: a take picture without its frame is caught', !sized(css.replace(/\.ab-take \.eph-take-stage img \{[^}]*\}/, '')));
  check('take: the review page draws the site\'s player (TakePlayer) inside .ab-take', /<div className="ab-live ab-post ab-take" data-state=\{t\.state\}>[\s\S]{0,300}<TakePlayer /.test(readFileSync('src/components/admin-bounty-review.tsx', 'utf8')));
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log(failures.map((f) => `  - ${f}`).join('\n'));
  process.exit(1);
}
process.exit(0);
