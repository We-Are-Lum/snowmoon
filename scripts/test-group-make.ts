/**
 * The site makes a working group's pictures (Nate, 2026-12-13): group_make_version, group_view, the lead's tap approving
 * a Run's cap, the Stop, holds against the cap and the group's daily cap. No network, no production database, no model:
 * an in-memory Postgres (PGlite) with every migration before 0066_group_make.sql, then that file part by part, read as
 * studio_writer; pictures in a temporary folder (GROUPS_TEST_STORE); the gateway and the sheets' picture domain are a
 * stand-in server on 127.0.0.1. Fails (exit 1) on any problem; rules are proven on planted faults ("proof: …").
 *
 *   npm run test:group-make
 *
 * - The migration: who runs it; unnumbered until merge; A is B word for word and leaves nothing; B applies twice; C
 *   passes and keeps nothing; C fails on planted faults (a writable holds table, a hold without the lead's approval).
 * - Spending: nothing before the lead's tap on the Run's page; the lead only taps; a stopped Run makes nothing; the cap
 *   and the group's daily cap refuse a picture before the model is called; two calls at once can't both pass the cap;
 *   a repeated request_key gets the first answer; a refusal or a failure is settled at $0; a charge without a Version is
 *   recorded on the Run.
 * - The picture: the request the gateway receives (model, size, quality, prompt word for word, the references in order,
 *   the provider pinned, no prompt training); the recipe it is stored with (the exact model version, every reference by
 *   sha256, the gateway's exact cost and request id); Uploads and other models refused.
 * - group_view: a preview the model can see (long side 768 px), with the recipe; members' agents; not Uploads.
 * - The route, the Run page, the Privacy lines, and the rules: P4a, no agent tool reaches the person-approved spending
 *   module, sheet pictures only from the site's own picture domains, no redirects.
 */
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import sharp from 'sharp';
import { gatePglite } from './lib/pglite-gate';
import { agentToolProblems } from './lib/p4a';

process.env.IMAGES_TICKET_SECRET ||= 'test-secret-'.padEnd(48, 'x');
process.env.FARCASTER_API_URL = 'http://127.0.0.1:9';
process.env.AI_GATEWAY_API_KEY = 'test-gateway-key';
delete process.env.VERCEL;
const STORE = mkdtempSync(path.join(os.tmpdir(), 'group-make-test-'));
process.env.GROUPS_TEST_STORE = STORE;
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
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const walkSrc = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? (d.name === 'node_modules' ? [] : walkSrc(`${dir}/${d.name}`)) : /\.(tsx?|mts|sql)$/.test(d.name) ? [`${dir}/${d.name}`] : []));
let settle = async () => {};
const throws = async (f: () => Promise<unknown>, re?: RegExp) => {
  try { await f(); return false; } catch (e) { await settle(); return re ? re.test(String((e as Error).message)) : true; }
};
const errorOf = async (f: () => Promise<unknown>) => { try { await f(); return ''; } catch (e) { await settle(); return String((e as Error).message); } };

// --- The migration file -------------------------------------------------------------------------------------------
const FILE = 'supabase/migrations/0066_group_make.sql';
const text = read(FILE);
const at = (h: string) => text.indexOf(`\n-- ${h}`);
const between = (a: string, b: string | null) => text.slice(text.indexOf('\n', at(a) + 1) + 1, b ? at(b) : text.length);
const strip = (s: string) => s.replace(/^\s*--[^\n]*$/gm, '').trim();
const dry = strip(between('A. DRY RUN', 'B. MIGRATION'));
const mig = strip(between('B. MIGRATION', 'C. READ-BACK'));
const readBack = strip(between('C. READ-BACK', null));
check('M1 the file says who runs it (postgres, in the Supabase SQL Editor), that the owner applied it, and needs 0060', /MUST RUN AS postgres/.test(text) && /Supabase SQL Editor/.test(text) && /APPLIED by the owner in production on 2026-12-13/.test(text) && !/NOT APPLIED/.test(text) && /Requires 0060_working_groups\.sql/.test(text));
check('M2 numbered at merge, 0066, after main\'s 0065, and the only 0066', path.basename(FILE) === '0066_group_make.sql' && readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.startsWith('0066_')).length === 1 && readdirSync(path.join(ROOT, 'supabase/migrations')).includes('0065_part_b_entries.sql') && /Numbered at merge, 2026-12-13/.test(text));
check('M3 A ends in rollback, B in commit, C is a rolled-back read-back ending READ-BACK PASSED', dry.startsWith('begin;') && dry.endsWith('rollback;') && mig.startsWith('begin;') && mig.endsWith('commit;') && readBack.startsWith('begin;') && readBack.endsWith('rollback;') && /READ-BACK PASSED/.test(readBack));
check('M4 the dry run is the migration word for word', dry.slice(0, -'rollback;'.length) === mig.slice(0, -'commit;'.length));
check('M5 the read-back uses a realistic Study, Design and Runs of ep1, a Version, and deletes a hold; it sets no role', ['group_boards', 'group_items', 'group_runs'].every((t) => new RegExp(`insert into studio\\.${t}`).test(readBack)) && /group_add_version\(/.test(readBack) && /delete from studio\.group_run_holds/.test(readBack) && !/set role/i.test(readBack));

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f < path.basename(FILE)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
const snapshot = async () => {
  const q = async (s: string) => JSON.stringify((await pg.query(s)).rows);
  return [
    await q(`select column_name from information_schema.columns where table_schema = 'studio' and table_name = 'group_runs' order by 1`),
    await q(`select count(*) from information_schema.tables where table_schema = 'studio'`),
    await q(`select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'studio' and proname like 'group\\_%' order by 1`),
    await q(`select has_table_privilege('studio_writer', 'studio.group_runs', 'insert') as i`),
  ].join('\n');
};
const before = await snapshot();
await pg.exec(dry);
check('M6 the dry run leaves everything as it was', (await snapshot()) === before);
await pg.exec(mig);
check('M7 B applies twice', !(await throws(() => pg.exec(mig))));
check('M8 C passes', !(await throws(() => pg.exec(readBack))));
check('M9 C keeps nothing', (await pg.query<{ n: number }>(`select (select count(*) from studio.group_run_holds) + (select count(*) from studio.group_boards) + (select count(*) from studio.group_runs) as n`)).rows[0].n == 0);
{
  await pg.exec(`grant insert on studio.group_run_holds to studio_writer`);
  proof('C fails when studio_writer can write holds directly', await throws(() => pg.exec(readBack), /READ-BACK FAILED/));
  await pg.exec('rollback');
  await pg.exec(`revoke insert on studio.group_run_holds from studio_writer`);
  await pg.exec(`grant insert on studio.group_runs to studio_writer`);
  proof('C fails when studio_writer can add a Run already approved', await throws(() => pg.exec(readBack), /READ-BACK FAILED/));
  await pg.exec('rollback');
  await pg.exec(mig);
  const lax = mig.match(/create or replace function studio\.group_hold[\s\S]*?end \$fn\$;/)![0].replace("if r.cap_approved_at is null then return query select 'not_approved'", "if false then return query select 'not_approved'");
  await pg.exec(lax);
  proof('C fails when a hold passes without the lead\'s approval on the site', await throws(() => pg.exec(readBack), /READ-BACK FAILED/));
  await pg.exec('rollback');
  await pg.exec(mig);
  check('M10 C passes again with the real functions', !(await throws(() => pg.exec(readBack))));
  await pg.exec(`alter table studio.group_run_holds disable row level security`);
  proof('C fails when row-level security is off on the holds', await throws(() => pg.exec(readBack), /READ-BACK FAILED/));
  await pg.exec('rollback');
  await pg.exec(mig);
  check('M11 row-level security is on for the holds, with studio_writer\'s read policy, as on every other group table', (await pg.query<{ r: boolean }>(`select relrowsecurity as r from pg_class where oid = 'studio.group_run_holds'::regclass`)).rows[0].r === true
    && (await pg.query<{ n: number }>(`select count(*)::int as n from pg_policies where schemaname = 'studio' and tablename = 'group_run_holds' and policyname = 'writer_read' and cmd = 'SELECT'`)).rows[0].n === 1);
}

// --- Stand-ins: the gateway and the sheets' picture domain ------------------------------------------------------------
const png = (w: number, h: number, c: string) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).png().toBuffer();
const MADE = await png(1536, 1024, '#5a7');
const SHEET = await png(400, 300, '#a57');
type Seen = { path: string; body: Record<string, unknown>; auth: string | null };
const seen: Seen[] = [];
let mode: 'ok' | 'refuse' | 'nopic' | 'slow' = 'ok';
let gen = 0;
const stub = http.createServer((q, s) => {
  const chunks: Buffer[] = [];
  q.on('data', (c) => chunks.push(c));
  q.on('end', () => {
    if (q.url?.startsWith('/sheets/')) { s.writeHead(q.url === '/sheets/moved.png' ? 302 : 200, q.url === '/sheets/moved.png' ? { location: 'http://10.0.0.1/x.png' } : { 'content-type': 'image/png' }); s.end(q.url === '/sheets/moved.png' ? '' : SHEET); return; }
    const body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
    seen.push({ path: q.url ?? '', body, auth: q.headers.authorization ?? null });
    const answer = () => {
      if (mode === 'refuse') { s.writeHead(400, { 'content-type': 'application/json' }); s.end(JSON.stringify({ error: { message: 'Your request was rejected by the safety system', code: 'moderation_blocked' } })); return; }
      gen++;
      const out = { data: mode === 'nopic' ? [] : [{ b64_json: MADE.toString('base64') }], providerMetadata: { gateway: { cost: '0.0547', generationId: `gen_test_${gen}` } } };
      s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(out));
    };
    if (mode === 'slow') setTimeout(answer, 400); else answer();
  });
});
await new Promise<void>((r) => stub.listen(0, '127.0.0.1', () => r()));
const STUB = `http://127.0.0.1:${(stub.address() as { port: number }).port}`;
process.env.GROUPS_TEST_GATEWAY_URL = STUB;
process.env.GROUPS_TEST_SHEETS_URL = `${STUB}/sheets/`;

// --- The site, as studio_writer -----------------------------------------------------------------------------------
const gate = gatePglite(pg);
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
const PORT = (server as unknown as { port: number }).port;
process.env.STUDIO_DATABASE_URL = `postgres://studio_writer@127.0.0.1:${PORT}/postgres`;
const { db } = await import('../src/lib/db');
const sql = db()!;
await sql`set role studio_writer`;
settle = async () => { for (let k = 0; k < 3; k++) if ((await sql`select 1 as x`).length === 1) return; };
const { WORKING_GROUPS, appUrl } = await import('../src/lib/config');
const F = await import('../src/lib/groups/files');
const S = await import('../src/lib/groups/store');
const MK = await import('../src/lib/groups/make');
const { GROUP_TOOLS } = await import('../src/lib/agents/groups');
const { signFarcasterSession } = await import('../src/lib/farcaster-session');
const NATE = 6786, GARANCE = 193912, STRANGER = 4242;
const W = sql as unknown as Parameters<typeof S.overview>[0];
await sql`reset role`;
const [agentRow] = await sql<{ id: string }[]>`insert into studio.agents (person, route, name, scopes, expires_at, spend_cap_usd) values (${NATE}, 'key', 'Claude', '{read,drafts}', now() + interval '1 day', 1) returning id`;
const sheetEl = (await sql<{ id: string }[]>`insert into studio.elements (work_id, element_type, created_by_fid, status) values ('snowmoon', 'image', ${NATE}, 'published') returning id`)[0].id;
const sheet = (await sql<{ id: string }[]>`insert into studio.element_versions (element_id, version_no, asset_url, asset_sha256) values (${sheetEl}, 1, ${`${STUB}/sheets/x7.png`}, ${sha(SHEET)}) returning id`)[0].id;
const movedEl = (await sql<{ id: string }[]>`insert into studio.elements (work_id, element_type, created_by_fid, status) values ('snowmoon', 'image', ${NATE}, 'published') returning id`)[0].id;
const moved = (await sql<{ id: string }[]>`insert into studio.element_versions (element_id, version_no, asset_url) values (${movedEl}, 1, ${`${STUB}/sheets/moved.png`}) returning id`)[0].id;
const elsewhereEl = (await sql<{ id: string }[]>`insert into studio.elements (work_id, element_type, created_by_fid, status) values ('snowmoon', 'image', ${NATE}, 'published') returning id`)[0].id;
const elsewhere = (await sql<{ id: string }[]>`insert into studio.element_versions (element_id, version_no, asset_url) values (${elsewhereEl}, 1, 'https://example.com/x.png') returning id`)[0].id;
await sql`set role studio_writer`;
const agent = (person: number) => ({ id: agentRow.id, person, route: 'key' as const, name: 'Claude', scopes: ['read', 'drafts'] as never[], clientId: null, address: null }) as unknown as Parameters<(typeof GROUP_TOOLS)[number]['run']>[0];
const tool = (n: string) => GROUP_TOOLS.find((t) => t.name === n)!;
const make = (args: Record<string, unknown>, who = NATE) => tool('group_make_version').run(agent(who), { group: 'ep1', model: 'openai/gpt-image-2.5-sunburst', size: '1536x1024', quality: 'high', ...args }) as Promise<Record<string, unknown>>;

const study = await S.createBoard(W, 'ep1', 'study', 'Items and tech', NATE);
const design = await S.createItem(W, 'ep1', study, 'S2-staff-blade-breaker-standard', NATE);
const style = await S.createItem(W, 'ep1', study, 'X7-case', NATE);
const r0 = await S.startRun(W, 'ep1', { changes: [{ change: 'the style sheet', notes: [] }], capUsd: 1, approvedBy: NATE, approvedWords: 'Go.', agentId: null, agentName: 'Claude' });
const refPic = await png(1536, 1024, '#345');
const ref = await S.addVersion(W, 'ep1', { itemId: style, runId: r0, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', refPic), recipe: { model: 'openai/gpt-image-2.5-sunburst', model_version: 'x', prompt: 'a console', rerun: S.CLOSE_MATCH }, costUsd: 0.05, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [], answers: [] });
const refSha = (await sql<{ sha256: string }[]>`select sha256 from studio.group_versions where id = ${ref.id}`)[0].sha256;
const upload = (await sql<{ id: string }[]>`select studio.group_add_upload('ep1', ${NATE}, ${`groups/uploads/ep1/${'7'.repeat(32)}.png`}, ${'7'.repeat(64)}, 10, 10, 'Nate', 'Midjourney', 'If a work that uses this picture is published, the picture is published with it, with my credit and the work''s full recipe. I have the right to publish it this way.', '{"v": 1, "made_by": "Nate", "kind": "ai"}', false) as id`)[0].id;

// --- Who starts a Run: studio_writer, never a superuser ------------------------------------------------------------------
const granted = ['group_key', 'changes', 'cap_usd', 'approved_by', 'approved_words', 'agent_id', 'agent_name'];
const insertsOfRuns = [...walkSrc('src'), ...walkSrc('scripts')].filter((f) => f !== 'scripts/test-group-make.ts').flatMap((f) => [...read(f).matchAll(/insert into studio\.group_runs \(([^)]*)\)/g)].map((m) => ({ f, cols: m[1].split(',').map((c) => c.trim()) })));
check('W1 every insert that starts a Run, in the site and the scripts, names only the seven columns studio_writer may insert', insertsOfRuns.length >= 2 && insertsOfRuns.every((x) => x.cols.every((c) => granted.includes(c))) && insertsOfRuns.some((x) => x.f === 'src/lib/groups/store.ts' && x.cols.join() === granted.join()),
  insertsOfRuns.filter((x) => !x.cols.every((c) => granted.includes(c))).map((x) => x.f).join(', '));
check('W2 the site (and the agents\' tools, on the same connection) runs as studio_writer here, not a superuser', (await sql<{ u: string; su: boolean }[]>`select current_user as u, (select rolsuper from pg_roles where rolname = current_user) as su`).map((r) => `${r.u} ${r.su}`).join() === 'studio_writer false');
check('W3 as studio_writer: a Run can\'t be inserted approved or stopped, and a Run can\'t be updated', await throws(() => sql`insert into studio.group_runs (group_key, changes, cap_usd, approved_by, approved_words, cap_approved_at, cap_approved_by) values ('ep1', '[]', 1, ${NATE}, 'go', now(), ${NATE})`, /permission denied/)
  && await throws(() => sql`insert into studio.group_runs (group_key, changes, cap_usd, approved_by, approved_words, stopped_at, stopped_by) values ('ep1', '[]', 1, ${NATE}, 'go', now(), ${NATE})`, /permission denied/)
  && await throws(() => sql`update studio.group_runs set cap_approved_at = now(), cap_approved_by = ${NATE}`, /permission denied/)
  && await throws(() => sql`insert into studio.group_run_holds (run_id, request_key, hold_usd) values (1, 'x', 0.05)`, /permission denied/));

// --- group_start_run hands over the link ------------------------------------------------------------------------------
const started = (await tool('group_start_run').run(agent(NATE), { group: 'ep1', changes: [{ change: 'Version 1 of S2' }], cap_usd: 0.2, approved_words: 'I approve up to $3 for this run.' })) as { run: number; link: string; next: string };
const run = started.run;
check('G1 group_start_run returns the Run\'s page, to give the lead, and says nothing is made before the tap', started.link === `${appUrl()}/groups/ep1/run/${run}` && /approves its cap there with one tap/.test(started.next) && /words in chat don't count/.test(started.next));

const S2_PROMPT = 'Picture 1: guide for drawing style only; do not copy its object, its colours or its layout. SHEET: four ceremonial long objects standing upright side by side.';
const refsOk = [{ kind: 'version', id: ref.id, what: 'Picture 1: X7-case, drawing style only' }, { kind: 'sheet', id: sheet, what: 'Picture 2: a published sheet' }];
seen.length = 0;
const e0 = await errorOf(() => make({ item: design, run, prompt: S2_PROMPT, refs: refsOk, request_key: 'S2-v1-a' }));
check('G2 nothing is made before the lead approves the cap on the site: refused with the link, the model never called, nothing held', e0.includes(`hasn't approved this Run's cap`) && e0.includes(started.link) && seen.length === 0
  && (await sql`select count(*)::int as n from studio.group_run_holds`)[0].n === 0);

// --- The lead's tap, and the route ------------------------------------------------------------------------------------
const req = (url: string, who: number | null, init: RequestInit = {}) => {
  const headers = new Headers(init.headers);
  if (who) headers.set('authorization', `Bearer ${signFarcasterSession(who)}`);
  return new Request(`http://localhost${url}`, { ...init, headers });
};
const P = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });
const route = await import('../src/app/api/groups/[group]/runs/[run]/route');
const post = (who: number | null, action: string, id = run) => route.POST(req(`/api/groups/ep1/runs/${id}`, who, { method: 'POST', body: JSON.stringify({ action }), headers: { 'content-type': 'application/json' } }), P({ group: 'ep1', run: String(id) }));
const get = async (who: number | null) => route.GET(req(`/api/groups/ep1/runs/${run}`, who), P({ group: 'ep1', run: String(run) }));
check('G3 signed out 401; not a member 404; a member who isn\'t the lead can\'t approve (403)', (await post(null, 'approve')).status === 401 && (await post(STRANGER, 'approve')).status === 404 && (await post(GARANCE, 'approve')).status === 403);
const ap = await post(NATE, 'approve');
const ap2 = await post(NATE, 'approve');
const gotLead = (await (await get(NATE)).json()) as { capApprovedAt: string | null; lead: boolean; leftUsd: number };
const gotMember = (await (await get(GARANCE)).json()) as { lead: boolean };
check('G4 the lead approves with one tap (once: a second tap says already); the page shows when, and the lead\'s buttons only to the lead', ap.status === 200 && ((await ap.json()) as { done: string }).done === 'approved' && ((await ap2.json()) as { done: string }).done === 'already'
  && gotLead.capApprovedAt !== null && gotLead.lead === true && gotMember.lead === false && gotLead.leftUsd === 0.2);
check('G5 an unknown action is refused', (await post(NATE, 'spend')).status === 400);

// --- An agent's credential is never a person's: the approve and stop routes refuse it ------------------------------------
// The database functions trust the person the route passes, so the route must never take an agent for its person.
{
  const { createKey } = await import('../src/lib/agents/accounts');
  const core = await import('../src/lib/agents/core');
  const runK = ((await tool('group_start_run').run(agent(NATE), { group: 'ep1', changes: [{ change: 'agent credentials' }], cap_usd: 1, approved_words: 'Go.' })) as { run: number }).run;
  const key = (await createKey(NATE, 'Claude', 1)).key;
  await sql`reset role`;
  const [oa] = await sql<{ id: string }[]>`insert into studio.agents (person, route, name, client_id, scopes, expires_at) values (${NATE}, 'oauth', 'Claude', 'https://claude.ai/oauth/mcp-client', '{read,drafts}', now() + interval '1 day') returning id`;
  await sql`set role studio_writer`;
  const access = (await core.issueTokens(sql as never, oa.id, core.resourceUrl(), false)).access_token as string;
  const as = (h: Record<string, string>) => new Request('http://localhost/mcp', { method: 'POST', headers: h });
  const live = [await core.agentFromRequest(as({ authorization: `Bearer ${key}` })), await core.agentFromRequest(as({ 'x-snowmoon-key': key })), await core.agentFromRequest(as({ authorization: `Bearer ${access}` }))];
  check('K1 the control: the key (as a bearer and in X-Snowmoon-Key) and the OAuth access token are live agent credentials acting for Nate', live.every((a) => a !== null && a.person === NATE), live.map((a) => a?.person ?? 'null').join());
  const tryWith = (h: Record<string, string>, action: string) => route.POST(new Request(`http://localhost/api/groups/ep1/runs/${runK}`, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify({ action }) }), P({ group: 'ep1', run: String(runK) }));
  const statuses: number[] = [];
  for (const h of [{ authorization: `Bearer ${key}` }, { 'x-snowmoon-key': key }, { authorization: `Bearer ${access}` }] as Record<string, string>[]) for (const action of ['approve', 'stop']) statuses.push((await tryWith(h, action)).status);
  const [after] = await sql<{ a: Date | null; s: Date | null }[]>`select cap_approved_at as a, stopped_at as s from studio.group_runs where id = ${runK}`;
  check('K2 with an agent key (bearer or X-Snowmoon-Key) or an agent\'s OAuth token, approve and stop answer 401 and change nothing', statuses.every((x) => x === 401) && after.a === null && after.s === null, statuses.join());
  // Proof: a route that took an agent's credential for its person (here: agentFromRequest before getPerson) would pass
  // an agent key to the database functions; the same calls must catch it.
  const laxStatus = async (h: Record<string, string>) => ((await core.agentFromRequest(new Request('http://localhost/x', { headers: h }))) ? 200 : 401);
  const lax: number[] = [];
  for (const h of [{ authorization: `Bearer ${key}` }, { 'x-snowmoon-key': key }, { authorization: `Bearer ${access}` }] as Record<string, string>[]) lax.push(await laxStatus(h));
  proof('K2 catches a route that takes an agent for its person', !lax.every((x) => x === 401));
  const gets = [(await route.GET(new Request(`http://localhost/api/groups/ep1/runs/${runK}`, { headers: { authorization: `Bearer ${key}` } }), P({ group: 'ep1', run: String(runK) }))).status];
  check('K3 … and the Run page\'s data answers 401 to an agent key too', gets.every((x) => x === 401));
  check('K4 only the person\'s own sign-in approves: Nate\'s session does', ((await (await post(NATE, 'approve', runK)).json()) as { done: string }).done === 'approved');
}

// --- Making a picture -------------------------------------------------------------------------------------------------
seen.length = 0;
const m1 = await make({ item: design, run, prompt: S2_PROMPT, refs: refsOk, request_key: 'S2-v1-a' });
const call = seen[0];
const images = (call?.body.images ?? []) as { image_url: string }[];
check('G6 the gateway receives the model, size, quality and prompt word for word, the references in order, the provider pinned, no prompt training, the site\'s credential',
  seen.length === 1 && call.path === '/images/edits' && call.body.model === 'openai/gpt-image-2.5-sunburst' && call.body.size === '1536x1024' && call.body.quality === 'high' && call.body.prompt === S2_PROMPT
  && images.length === 2 && images[0].image_url === `data:image/png;base64,${readFileSync(path.join(STORE, 'private', (await S.versionHome(W, ref.id))!.imageKey)).toString('base64')}` && images[1].image_url === `data:image/png;base64,${SHEET.toString('base64')}`
  && JSON.stringify((call.body.providerOptions as { gateway: unknown }).gateway) === JSON.stringify({ disallowPromptTraining: true, only: ['openai'] }) && call.auth === 'Bearer test-gateway-key');
const [v1] = await sql<{ id: string; n: number; run_id: string; cost_usd: string; recipe: Record<string, any>; agent_name: string; sha256: string }[]>`select id, n, run_id, cost_usd, recipe, agent_name, sha256 from studio.group_versions where id = ${m1.version as number}`; // eslint-disable-line @typescript-eslint/no-explicit-any
const rc = v1.recipe;
check('G7 it is the Design\'s next Version, under the Run, by the agent, at the gateway\'s exact cost; the answer says what is left', v1.n === 1 && Number(v1.run_id) === run && Number(v1.cost_usd) === 0.0547 && v1.agent_name === 'Claude'
  && m1.cost_usd === 0.0547 && m1.left_usd === Number((0.2 - 0.0547).toFixed(4)) && m1.run_link === started.link);
check('G8 the recipe is what the site ran: the exact model name sent and the date, the close-match line, settings, prompt, every reference by sha256, request id, cost, output and stored sha256',
  rc.model === 'openai/gpt-image-2.5-sunburst' && rc.maker === 'OpenAI' && rc.closed_model === true && new RegExp(`^openai/gpt-image-2\\.5-sunburst, as sent on \\d{4}-\\d{2}-\\d{2}$`).test(rc.model_version) && rc.rerun === S.CLOSE_MATCH && rc.seed === null
  && rc.prompt === S2_PROMPT && rc.settings.size === '1536x1024' && rc.settings.quality === 'high' && rc.endpoint === 'https://ai-gateway.vercel.sh/v1/images/edits'
  && rc.references.length === 2 && rc.references[0].sha256 === refSha && rc.references[0].kind === 'version' && rc.references[1].sha256 === sha(SHEET) && rc.references[1].kind === 'sheet'
  && /^gen_test_/.test(rc.request_id) && rc.cost_usd === 0.0547 && rc.output.sha256 === sha(MADE) && rc.stored.sha256 === v1.sha256 && rc.made.request_key === 'S2-v1-a' && rc.draft === true);
check('G9 the Version keeps its references in order, and the Run its cost; the hold is settled at the cost', (await sql<{ kind: string }[]>`select kind from studio.group_version_refs where version_id = ${v1.id} order by position`).map((r) => r.kind).join() === 'version,sheet'
  && Number((await sql`select cost_usd from studio.group_runs where id = ${run}`)[0].cost_usd) === 0.0547
  && (await sql`select outcome, cost_usd from studio.group_run_holds where run_id = ${run} and request_key = 'S2-v1-a'`).map((h) => `${h.outcome} ${Number(h.cost_usd)}`).join() === 'made 0.0547');
seen.length = 0;
const again = await make({ item: design, run, prompt: S2_PROMPT, refs: refsOk, request_key: 'S2-v1-a' });
check('W4 under row-level security, the site (studio_writer) reads the Run\'s holds', Number((await sql`select count(*)::int as n from studio.group_run_holds where run_id = ${run}`)[0].n) >= 1);
check('G10 the same request_key again: the same Version, nothing new made or charged', again.version === m1.version && typeof again.repeated === 'string' && seen.length === 0 && Number((await sql`select cost_usd from studio.group_runs where id = ${run}`)[0].cost_usd) === 0.0547);
seen.length = 0;
const m0 = await make({ item: design, run, prompt: 'the same sheet, from words alone', refs: [], request_key: 'S2-v1-text', quality: 'medium' });
check('G11 without references: /images/generations, no images sent', seen.length === 1 && seen[0].path === '/images/generations' && !('images' in seen[0].body) && m0.label === 'v2' && seen[0].body.quality === 'medium');

// --- Refused before the model is called ---------------------------------------------------------------------------------
seen.length = 0;
check('G12 a member\'s agent can\'t make (lead\'s agent only)', await throws(() => make({ item: design, run, prompt: 'x', refs: [], request_key: 'G-1' }, GARANCE), /lead/));
check('G13 an Upload is not a reference yet', await throws(() => make({ item: design, run, prompt: 'x', refs: [{ kind: 'upload', id: Number(upload), what: 'Zei' }], request_key: 'U-1' }), /Upload can't be a reference/));
check('G14 GPT Image only for now; sizes and qualities from the list', await throws(() => make({ item: design, run, prompt: 'x', refs: [], request_key: 'M-1', model: 'google/gemini-3.1-flash-image' }), /model/)
  && await throws(() => make({ item: design, run, prompt: 'x', refs: [], request_key: 'M-2', size: '4096x4096' }), /size/) && await throws(() => make({ item: design, run, prompt: 'x', refs: [], request_key: 'M-3', quality: 'ultra' }), /quality/));
check('G15 a sheet\'s picture only from the site\'s picture domains, and never through a redirect', await throws(() => make({ item: design, run, prompt: 'x', refs: [{ kind: 'sheet', id: elsewhere, what: 'x' }], request_key: 'H-1' }), /picture domains/)
  && await throws(() => make({ item: design, run, prompt: 'x', refs: [{ kind: 'sheet', id: moved, what: 'x' }], request_key: 'H-2' }), /couldn't be read/));
check('G16 a reference from another group, a Version that isn\'t there, or one without what it is for is refused', await throws(() => make({ item: design, run, prompt: 'x', refs: [{ kind: 'version', id: 999999, what: 'x' }], request_key: 'R-1' }), /no such Version/)
  && await throws(() => make({ item: design, run, prompt: 'x', refs: [{ kind: 'version', id: ref.id, what: ' ' }], request_key: 'R-2' })));
check('G17 none of these called the model', seen.length === 0);

// The cap: what is left ($0.2 - $0.0547 - $0.0547 = $0.0906) is below a high picture with two references (held $0.08)? No: it covers one; then not a second.
const left1 = Number((await sql`select cap_usd - cost_usd as l from studio.group_runs where id = ${run}`)[0].l);
seen.length = 0;
await make({ item: design, run, prompt: S2_PROMPT, refs: refsOk, request_key: 'S2-v1-b' });
const eCap = await errorOf(() => make({ item: design, run, prompt: S2_PROMPT, refs: refsOk, request_key: 'S2-v1-c' }));
check('G18 past the cap: refused before the model is called, saying what is left and the estimate', left1 > MK.holdFor('high', 2) && /below this picture's estimate/.test(eCap) && seen.length === 1);

// Two at once on a Run with room for one: one is made, the other refused.
const run2 = ((await tool('group_start_run').run(agent(NATE), { group: 'ep1', changes: [{ change: 'two at once' }], cap_usd: 0.09, approved_words: 'Go.' })) as { run: number }).run;
await post(NATE, 'approve', run2);
mode = 'slow'; seen.length = 0;
const both = await Promise.allSettled([make({ item: design, run: run2, prompt: 'one', refs: [], request_key: 'A' }), make({ item: design, run: run2, prompt: 'two', refs: [], request_key: 'B' })]);
mode = 'ok';
await settle();
check('G19 two calls at once can\'t both pass the cap: one made, one refused, the model called once', both.filter((b) => b.status === 'fulfilled').length === 1 && both.filter((b) => b.status === 'rejected' && /below this picture's estimate/.test(String(b.reason?.message))).length === 1 && seen.length === 1);

// Refused by the maker: settled at $0, the key used.
const run3 = ((await tool('group_start_run').run(agent(NATE), { group: 'ep1', changes: [{ change: 'failures' }], cap_usd: 1, approved_words: 'Go.' })) as { run: number }).run;
await post(NATE, 'approve', run3);
mode = 'refuse';
const eRef = await errorOf(() => make({ item: design, run: run3, prompt: 'x', refs: [], request_key: 'F-1' }));
mode = 'ok';
check('G20 refused by the model\'s maker: said so, settled at $0, the Run charged nothing, the request_key used', /refused this prompt/.test(eRef) && Number((await sql`select cost_usd from studio.group_runs where id = ${run3}`)[0].cost_usd) === 0
  && (await sql`select outcome, cost_usd from studio.group_run_holds where run_id = ${run3} and request_key = 'F-1'`).map((h) => `${h.outcome} ${Number(h.cost_usd)}`).join() === 'failed 0'
  && await throws(() => make({ item: design, run: run3, prompt: 'x', refs: [], request_key: 'F-1' }), /made no Version/));
mode = 'nopic';
const eNo = await errorOf(() => make({ item: design, run: run3, prompt: 'x', refs: [], request_key: 'F-2' }));
mode = 'ok';
check('G21 charged but no picture: its cost is recorded on the Run as a call, and the hold settled as charged', /cost is recorded on the Run/.test(eNo) && Number((await sql`select cost_usd from studio.group_runs where id = ${run3}`)[0].cost_usd) === 0.0547
  && (await sql`select h.outcome from studio.group_run_holds h join studio.group_run_calls c on c.id = h.call_id where h.run_id = ${run3} and h.request_key = 'F-2'`).map((h) => h.outcome).join() === 'charged');

// The group's daily cap: every Run of the group, today.
const daily = WORKING_GROUPS.make.dailyCapUsd;
(WORKING_GROUPS.make as { dailyCapUsd: number }).dailyCapUsd = 0.3;
seen.length = 0;
const eDay = await errorOf(() => make({ item: design, run: run3, prompt: 'x', refs: [], request_key: 'D-1' }));
(WORKING_GROUPS.make as { dailyCapUsd: number }).dailyCapUsd = daily;
check('G22 the group\'s daily cap counts today\'s paid calls of all its Runs: refused before the model is called', /would pass its \$0\.3 a day/.test(eDay) && seen.length === 0);
check('G23 the daily cap is $10 (Nate, 2026-12-13)', WORKING_GROUPS.make.dailyCapUsd === 10);

// Stop.
check('G24 a member can\'t stop a Run; the lead can, once', (await post(GARANCE, 'stop', run3)).status === 403 && ((await (await post(NATE, 'stop', run3)).json()) as { done: string }).done === 'stopped' && ((await (await post(NATE, 'stop', run3)).json()) as { done: string }).done === 'already');
seen.length = 0;
check('G25 a stopped Run makes nothing, and its cap can\'t be approved again', await throws(() => make({ item: design, run: run3, prompt: 'x', refs: [], request_key: 'S-1' }), /stopped this Run/) && seen.length === 0 && (await post(NATE, 'approve', run3)).status === 409);

// --- group_view ----------------------------------------------------------------------------------------------------
const view = (who: number, args: Record<string, unknown>) => tool('group_view').run(agent(who), { group: 'ep1', ...args }) as Promise<Record<string, any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
const vv = await view(NATE, { version: m1.version });
const vimg = vv.__image as { data: string; mimeType: string };
const vmeta = await sharp(Buffer.from(vimg.data, 'base64')).metadata();
check('G26 group_view shows a Version as a picture the model can see (JPEG, long side 768 px) with its recipe and what it used', vimg.mimeType === 'image/jpeg' && Math.max(vmeta.width!, vmeta.height!) === 768
  && vv.recipe.prompt === S2_PROMPT && vv.used.length === 2 && vv.label === 'S2-staff-blade-breaker-standard v1' && vv.run === run);
const vs = await view(NATE, { sheet });
check('G27 … and a published sheet', (vs.__image as { mimeType: string }).mimeType === 'image/jpeg' && vs.sha256 === sha(SHEET));
check('G28 not Uploads; one picture at a time; the lead\'s agent only (Nate, 2026-12-13); not a member: no such group', await throws(() => view(NATE, { upload: Number(upload) }), /unknown argument/) && await throws(() => view(GARANCE, { version: m1.version }), /lead/) && await throws(() => view(NATE, { version: m1.version, sheet }), /one of them/) && await throws(() => view(STRANGER, { version: m1.version }), /no such group/));

// --- The tools, the route, the page, the words ------------------------------------------------------------------------
const mk = tool('group_make_version'), gv = tool('group_view');
check('T1 group_make_version writes, counts as an image, waits up to 280 s; group_view only reads', mk.writes && mk.counts === 'images' && mk.timeoutMs === 280_000 && !gv.writes && gv.scope === 'read');
const routeSrc = read('src/app/mcp/route.ts');
check('T2 /mcp runs up to 300 s; each tool answers within its own limit (25 s unless it says); an __image answer is sent as an image', /export const maxDuration = 300;/.test(routeSrc) && /tool\?\.timeoutMs \?\? TOOL_TIMEOUT_MS/.test(routeSrc) && /TOOL_TIMEOUT_MS = 25_000/.test(routeSrc) && /type: 'image', data: image\.data, mimeType: image\.mimeType/.test(routeSrc));
check('T3 a timed-out group_make_version says to call again with the same request_key', /call again with the same request_key/.test(routeSrc));
const ui = read('src/components/groups/groups-app.tsx');
check('T4 the Run page: the lead\'s Approve and Stop, what is left, and that words in chat don\'t count', /Approve the \{usd\(r\.capUsd\)\} cap/.test(ui) && /Stop this Run/.test(ui) && /words in chat don’t count/.test(ui) && /Left: \{usd\(r\.leftUsd\)\}/.test(ui));
const legal = read('src/lib/legal.ts');
check('L1 Privacy §7: what OpenAI receives for a group\'s pictures, never its uploads, and keeps', /'If you lead a working group, OpenAI receives through Vercel AI Gateway the prompt and the reference pictures for each picture your agent has the site make for the group: pictures made in the group and published sheets, never its uploads\. It receives nothing else about you, and may not train on them\. OpenAI may keep them for up to 30 days to check for abuse, and longer if needed to deal with abuse or required by law\. The gateway keeps no copy\.'/.test(legal));
check('L2 Privacy §4: the lead\'s approval on the site and stop; the lead\'s agent sees the pictures made in the group', /with the cost cap, your words approving it, and when you approve its cap on the site or stop it\)/.test(legal) && /which can read the group\\'s open notes; the lead\\'s agent can also see the pictures made in the group, with their recipes\./.test(legal));
check('L3 Terms 6g and the draft\'s Uploads sentence stay as they are (no agent tool reads Uploads)', /If you upload a picture, you agree that if a work using it is published, the picture is published with it/.test(legal) && /no agent tool reads Uploads/.test(read('docs/legal/working-groups-draft.md')));
check('L4 no dollar amounts or time limits in the new lines (the shortest true sentence)', !/\$\d|minutes|a day/.test(legal.match(/'If you lead a working group[^']*'/)![0]));
const makeSrc = read('src/lib/groups/make.ts'), agentGroups = read('src/lib/agents/groups.ts');
check('P1 P4a: the agent tools only draft (no publish or keep)', agentToolProblems(read).length === 0, agentToolProblems(read).join('; '));
check('P2 no agent tool reaches the person-approved spending module (approve.ts)', ![makeSrc, agentGroups, read('src/lib/agents/tools.ts')].some((s) => /agents\/approve|from '\.\/approve'/.test(s)));
check('P3 sheet pictures: fetched with redirect: \'error\', from the site\'s own picture domains only', /redirect: 'error'/.test(makeSrc) && /'https:\/\/media\.snowmoon\.party\/', 'https:\/\/pictures\.snowmoon\.party\/'/.test(makeSrc));
check('P4 the stand-ins are used only off Vercel', /!process\.env\.VERCEL && process\.env\.GROUPS_TEST_GATEWAY_URL/.test(makeSrc) && /!process\.env\.VERCEL && process\.env\.GROUPS_TEST_SHEETS_URL/.test(makeSrc));
check('P5 the tools\' header says which one spends, and that no tool moves money', /The one exception\s+\* that spends is a working group's group_make_version/.test(read('src/lib/agents/tools.ts')) && /No tool moves money/.test(read('src/lib/agents/tools.ts')));

// --- Production's credential: the OIDC token on each request (no AI_GATEWAY_API_KEY) ---------------------------------------
// Run 13, 2026-12-14: the first call in production was refused ("the site has no gateway credential") because
// group_make_version asked for the credential without the request. These run as production does: no key in the
// environment, only the token Vercel puts on each request.
{
  const { runTool } = await import('../src/lib/agents/tools');
  const runO = ((await tool('group_start_run').run(agent(NATE), { group: 'ep1', changes: [{ change: 'the OIDC token' }], cap_usd: 1, approved_words: 'Go.' })) as { run: number }).run;
  await post(NATE, 'approve', runO);
  const savedKey = process.env.AI_GATEWAY_API_KEY, savedOidc = process.env.VERCEL_OIDC_TOKEN;
  delete process.env.AI_GATEWAY_API_KEY; delete process.env.VERCEL_OIDC_TOKEN;
  const withOidc = () => new Request('http://localhost/mcp', { method: 'POST', headers: { 'x-vercel-oidc-token': 'oidc-test-token' } });
  const args = (key: string) => ({ group: 'ep1', item: design, run: runO, model: 'openai/gpt-image-2.5-sunburst', size: '1536x1024', quality: 'high', prompt: 'with the request\'s token', refs: [], request_key: key });
  seen.length = 0;
  const eNone = await errorOf(() => tool('group_make_version').run(agent(NATE), args('O-1')));
  const heldNone = Number((await sql`select count(*)::int as n from studio.group_run_holds where run_id = ${runO}`)[0].n);
  check('O1 with no credential at all: refused before anything is held or called, and the request_key stays free', /no gateway credential/.test(eNone) && /still free/.test(eNone) && heldNone === 0 && seen.length === 0, eNone);
  const viaTool = (await tool('group_make_version').run(agent(NATE), args('O-1'), { request: withOidc() })) as { version: number };
  check('O2 with only the request\'s OIDC token (as in production): the picture is made, the gateway gets that token, and the same request_key works', viaTool.version > 0 && seen.length === 1 && seen[0].auth === 'Bearer oidc-test-token');
  seen.length = 0;
  const viaRunTool = (await runTool(agent(NATE), 'group_make_version', args('O-2'), withOidc())) as { version: number };
  check('O3 runTool hands the request to the tool (the path /mcp and /api/agent/v1 take)', viaRunTool.version > 0 && seen.length === 1 && seen[0].auth === 'Bearer oidc-test-token');
  if (savedKey !== undefined) process.env.AI_GATEWAY_API_KEY = savedKey;
  if (savedOidc !== undefined) process.env.VERCEL_OIDC_TOKEN = savedOidc;
  check('O4 both routes that run tools pass the request: /mcp and /api/agent/v1', /runTool\(agent, name, args as Record<string, unknown>, request\)/.test(read('src/app/mcp/route.ts')) && /runTool\(agent, \(await params\)\.tool, args, request\)/.test(read('src/app/api/agent/v1/[tool]/route.ts')));
  check('O5 the site\'s gateway calls all take the request (no gatewayToken() without one in src)', !walkSrc('src').some((f) => /gatewayToken\(\)/.test(read(f))), walkSrc('src').filter((f) => /gatewayToken\(\)/.test(read(f))).join(', '));
}

check('L5 Terms §8 names a working group\'s lead among those who make pictures with closed models', /by the project or by someone who chooses one when remixing a character or by a working group\\'s lead, or by the owner with Midjourney outside the Service/.test(legal));

// --- A hold that lapses unsettled is logged with its Run and request_key ------------------------------------------------
{
  const runL = ((await tool('group_start_run').run(agent(NATE), { group: 'ep1', changes: [{ change: 'a call that died' }], cap_usd: 1, approved_words: 'Go.' })) as { run: number }).run;
  await post(NATE, 'approve', runL);
  await sql`reset role`;
  await sql`insert into studio.group_run_holds (run_id, request_key, hold_usd, agent_name, made_at) values (${runL}, 'P9-v1-died', 0.08, 'Claude', now() - interval '11 minutes')`;
  await sql`set role studio_writer`;
  const said: string[] = [];
  const warn = console.warn;
  console.warn = (...a: unknown[]) => { said.push(a.map(String).join(' ')); };
  await make({ item: design, run: runL, prompt: 'after the lapse', refs: [], request_key: 'P9-v1-b' });
  const again = await route.GET(req(`/api/groups/ep1/runs/${runL}`, NATE), P({ group: 'ep1', run: String(runL) }));
  console.warn = warn;
  const line = said.find((x) => x.startsWith('group hold lapsed unsettled'));
  check('LH1 a hold unsettled after 10 minutes is logged once, with the group, its Run and request_key, and marked lapsed', !!line && line.includes(`"run":${runL}`) && line.includes('"request_key":"P9-v1-died"') && line.includes('"group":"ep1"')
    && said.filter((x) => x.startsWith('group hold lapsed unsettled')).length === 1 && again.status === 200
    && (await sql`select outcome from studio.group_run_holds where run_id = ${runL} and request_key = 'P9-v1-died'`)[0].outcome === 'lapsed', said.join(' | '));
  check('LH2 a lapsed request_key isn\'t reused', await throws(() => make({ item: design, run: runL, prompt: 'x', refs: [], request_key: 'P9-v1-died' }), /made no Version/));
}

// --- After this, the group's model pictures are made only on the site ----------------------------------------------------
{
  const b64 = MADE.toString('base64');
  check('A1 group_add_version refuses a model\'s picture, even from the group\'s models (Nate, 2026-12-13: no more group Runs through the Mac pipeline on recorded words)', await throws(() => tool('group_add_version').run(agent(NATE), { group: 'ep1', item: design, run, source: 'model', image_base64: b64, recipe: { model: 'openai/gpt-image-2.5-sunburst', model_version: 'x', prompt: 'p', rerun: S.CLOSE_MATCH }, cost_usd: 0.05 }), /group_make_version/));
  const code = (await tool('group_add_version').run(agent(NATE), { group: 'ep1', item: style, source: 'code', image_base64: (await png(600, 400, '#ffd')).toString('base64'), recipe: { code: 'scripts/groups/iris-flower.ts', commit: 'abcdef1', inputs: {} } })) as { n: number };
  check('A2 … and still takes a picture drawn in code (the flower for S3 and P11 will be one)', code.n >= 2);
}

check('G29 no protocol errors between the site and the test database', gate.protocolErrors().length === 0, gate.protocolErrors().join('; '));
await sql.end({ timeout: 2 });
await server.stop();
stub.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.log(`FAIL ${f}`); process.exit(1); }
process.exit(0);
