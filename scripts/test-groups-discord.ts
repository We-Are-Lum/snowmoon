/**
 * Working groups in Discord (Nate, 2026-12-07; branch groups-discord; docs/proposals/working-groups-discord.md). No
 * network, no production database, no real Discord: an in-memory Postgres (PGlite) with every numbered migration and
 * NEXT_groups_discord.sql part by part, requests signed with a throwaway Ed25519 key through the real handler and store
 * as studio_writer, and a local stand-in for Discord's REST API that records what the site sends. Fails (exit 1) on
 * any problem; the P4a exemption's rules are proven on planted faults ("proof: …").
 *
 *   npm run test:groups-discord
 */
import { createHash, generateKeyPairSync, sign as edSign } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import sharp from 'sharp';
import { discordRouteProblems, p4aProblems } from './lib/p4a';

process.env.IMAGES_TICKET_SECRET ||= 'test-secret-'.padEnd(48, 'x');
process.env.FARCASTER_API_URL = 'http://127.0.0.1:9';
delete process.env.VERCEL;
const STORE = mkdtempSync(path.join(os.tmpdir(), 'groups-discord-test-'));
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
const throws = async (f: () => Promise<unknown>, re?: RegExp) => {
  try { await f(); return false; } catch (e) { return re ? re.test(String((e as Error).message)) : true; }
};

// --- The migration file -------------------------------------------------------------------------------------------
const FILE = 'supabase/migrations/NEXT_groups_discord.sql';
const text = read(FILE);
const at = (h: string) => text.indexOf(`\n-- ${h}`);
const between = (a: string, b: string | null) => text.slice(text.indexOf('\n', at(a) + 1) + 1, b ? at(b) : text.length);
const strip = (s: string) => s.replace(/--[^\n]*/g, '').trim();
const dry = strip(between('A. DRY RUN', 'B. MIGRATION'));
const mig = strip(between('B. MIGRATION', 'C. READ-BACK'));
const readBack = between('C. READ-BACK', 'D. UNDO').trim();
const undo = between('D. UNDO', null).split('\n').filter((l) => l.startsWith('-- ')).map((l) => l.slice(3)).filter((l) => !/^Paste|^UNDO/.test(l)).join('\n');
check('M1 the file says who runs it (postgres, in the Supabase SQL Editor) and that it is not applied', /MUST RUN AS postgres/.test(text) && /Supabase SQL Editor/.test(text) && /NOT APPLIED anywhere/.test(text));
check('M2 unnumbered on its branch (NEXT_)', /^NEXT_/.test(path.basename(FILE)));
check('M3 A ends in rollback, B in commit, C in a rolled-back read-back ending READ-BACK PASSED, D undoes', dry.startsWith('begin;') && dry.endsWith('rollback;') && mig.startsWith('begin;') && mig.endsWith('commit;')
  && readBack.startsWith('begin;') && readBack.endsWith('rollback;') && /READ-BACK PASSED/.test(readBack) && /drop table if exists studio\.group_discord_threads/.test(undo));
check('M4 the dry run is the migration word for word', dry.slice(0, -'rollback;'.length) === mig.slice(0, -'commit;'.length));
check('M5 the read-back inserts and deletes realistic rows in both tables it touches', ['group_discord_threads', 'group_notes'].every((t) => new RegExp(`insert into studio\\.${t}`).test(readBack) && new RegExp(`delete from studio\\.${t}`).test(readBack)));
check('M6 the read-back sets no role (the SQL Editor cannot)', !/set role/i.test(readBack));

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
const snapshot = async () => JSON.stringify((await pg.query(`select table_name, column_name from information_schema.columns where table_schema = 'studio' and table_name like 'group\\_%' order by 1, 2`)).rows);
const before = await snapshot();
await pg.exec(dry);
check('M7 the dry run leaves everything as it was', (await snapshot()) === before);
await pg.exec(mig);
check('M8 B makes the thread links and the notes\' two new columns', (await pg.query<{ n: number }>(`select count(*)::int as n from information_schema.columns where table_schema = 'studio' and ((table_name = 'group_notes' and column_name in ('via', 'discord')) or table_name = 'group_discord_threads')`)).rows[0].n === 6);
check('M9 B applies twice', !(await throws(() => pg.exec(mig))));
check('M10 C passes', !(await throws(() => pg.exec(readBack))));
check('M11 C keeps nothing', (await pg.query<{ n: number }>(`select (select count(*) from studio.group_boards) + (select count(*) from studio.group_notes) + (select count(*) from studio.group_discord_threads) as n`)).rows[0].n == 0);
// A planted fault: a read-back against a migration that lets a Discord note go without its origin must fail.
{
  const bad = new PGlite();
  await bad.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
  for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) await bad.exec(read(`supabase/migrations/${f}`));
  await bad.exec(mig.replace(/alter table studio\.group_notes add constraint group_notes_discord[\s\S]*?;\n/, ''));
  proof('C fails when a note from Discord may go without where it came from', await throws(() => bad.exec(readBack), /READ-BACK FAILED/));
  await bad.close();
}
await pg.exec(`do $$ declare b bigint; it bigint; begin
  insert into studio.group_boards (group_key, kind, title, created_by) values ('ep1', 'scene', 'Undo test', 6786) returning id into b;
  insert into studio.group_items (board_id, board_kind, kind, label, created_by) values (b, 'scene', 'shot', 'U1', 6786) returning id into it;
  insert into studio.group_discord_threads (channel_id, item_id, linked_by) values ('1399999999999999999', it, 6786); end $$;`);
check('M12 D is refused once a thread is linked', await throws(() => pg.exec(undo), /UNDO REFUSED/));
await pg.exec('rollback');
await pg.exec(`delete from studio.group_discord_threads; delete from studio.group_items where label = 'U1'; delete from studio.group_boards where title = 'Undo test';`);
await pg.exec(undo);
check('M13 D undoes it when nothing used it', (await pg.query<{ n: number }>(`select count(*)::int as n from information_schema.columns where table_schema = 'studio' and ((table_name = 'group_notes' and column_name in ('via', 'discord')) or table_name = 'group_discord_threads')`)).rows[0].n === 0);
await pg.exec(mig);

// --- NEXT_discord_connections.sql: a person's Discord account, connected by a one-time code ---------------------
{
  const FILE2 = 'supabase/migrations/NEXT_discord_connections.sql';
  const t2 = read(FILE2);
  const at2 = (h: string) => t2.indexOf(`\n-- ${h}`);
  const part = (a: string, b: string | null) => t2.slice(t2.indexOf('\n', at2(a) + 1) + 1, b ? at2(b) : t2.length);
  const dry2 = strip(part('A. DRY RUN', 'B. MIGRATION')), mig2 = strip(part('B. MIGRATION', 'C. READ-BACK')), rb2 = part('C. READ-BACK', 'D. UNDO').trim();
  const undo2 = part('D. UNDO', null).split('\n').filter((l) => l.startsWith('-- ')).map((l) => l.slice(3)).filter((l) => !/^Paste|^UNDO/.test(l)).join('\n');
  check('K-M1 the file says who runs it (postgres, in the Supabase SQL Editor), that it is not applied, and runs after NEXT_groups_discord.sql', /MUST RUN AS postgres/.test(t2) && /Supabase SQL Editor/.test(t2) && /NOT APPLIED anywhere/.test(t2) && /run it after that one/.test(t2));
  check('K-M2 unnumbered on its branch (NEXT_)', /^NEXT_/.test(path.basename(FILE2)));
  check('K-M3 A ends in rollback, B in commit, C in a rolled-back read-back ending READ-BACK PASSED, D undoes', dry2.startsWith('begin;') && dry2.endsWith('rollback;') && mig2.startsWith('begin;') && mig2.endsWith('commit;')
    && rb2.startsWith('begin;') && rb2.endsWith('rollback;') && /READ-BACK PASSED/.test(rb2) && /drop table if exists studio\.discord_connections/.test(undo2));
  check('K-M4 the dry run is the migration word for word', dry2.slice(0, -'rollback;'.length) === mig2.slice(0, -'commit;'.length));
  check('K-M5 the read-back inserts and deletes realistic rows in all three tables, and sets no role', ['discord_connections', 'discord_connect_codes', 'discord_connect_misses'].every((t) => new RegExp(`insert into studio\\.${t}`).test(rb2) && new RegExp(`delete from studio\\.${t}`).test(rb2)) && !/set role/i.test(rb2));
  const tables = async () => Number((await pg.query<{ n: number }>(`select count(*)::int as n from information_schema.tables where table_schema = 'studio' and table_name in ('discord_connections', 'discord_connect_codes', 'discord_connect_misses')`)).rows[0].n);
  await pg.exec(dry2);
  check('K-M6 the dry run leaves nothing', (await tables()) === 0);
  await pg.exec(mig2);
  check('K-M7 B makes the three tables, and applies twice', (await tables()) === 3 && !(await throws(() => pg.exec(mig2))));
  check('K-M8 C passes and keeps nothing', !(await throws(() => pg.exec(rb2))) && Number((await pg.query<{ n: number }>(`select (select count(*) from studio.discord_connections) + (select count(*) from studio.discord_connect_codes) + (select count(*) from studio.discord_connect_misses) as n`)).rows[0].n) === 0);
  for (const [label, from, to] of [
    ['a code may last more than 10 minutes', "constraint discord_connect_codes_ten_minutes check (expires_at > made_at and expires_at <= made_at + interval '10 minutes'),", ''],
    ['one Discord account may be live for two people', 'create unique index if not exists discord_connections_live_discord on studio.discord_connections (discord_user_id) where ended_at is null;', ''],
    ['studio_writer may rewrite who a connection is', 'grant update (ended_at, ended_by) on studio.discord_connections to studio_writer;', 'grant update on studio.discord_connections to studio_writer;'],
    ['a used code may be set back to unused (no trigger)', 'create trigger discord_codes_one_way before update on studio.discord_connect_codes for each row execute function studio.discord_codes_one_way();', ''],
    ['an ended connection may be made live again (no trigger)', 'create trigger discord_connections_one_way before update on studio.discord_connections for each row execute function studio.discord_connections_one_way();', ''],
    ['studio_writer may choose when a code was made', 'grant insert (code_hash, person, expires_at) on studio.discord_connect_codes to studio_writer;', 'grant insert on studio.discord_connect_codes to studio_writer;'],
  ] as const) {
    const bad = new PGlite();
    await bad.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
    for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) await bad.exec(read(`supabase/migrations/${f}`));
    await bad.exec(mig2.split(from).join(to));
    proof(`C fails when ${label}`, await throws(() => bad.exec(rb2), /READ-BACK FAILED/));
    await bad.close();
  }
  await pg.exec(`insert into studio.discord_connections (person, discord_user_id) values (6786, '1312345678901234567')`);
  check('K-M9 D is refused once an account has been connected', await throws(() => pg.exec(undo2), /UNDO REFUSED/));
  await pg.exec('rollback');
  await pg.exec(`delete from studio.discord_connections`);
  await pg.exec(undo2);
  check('K-M10 D undoes it when nobody connected', (await tables()) === 0);
  await pg.exec(mig2);
}

// --- NEXT_groups_discord_uploads.sql: a picture from Discord, held for the form ------------------------------------
{
  const FILE3 = 'supabase/migrations/NEXT_groups_discord_uploads.sql';
  const t3 = read(FILE3);
  const at3 = (h: string) => t3.indexOf(`\n-- ${h}`);
  const part = (a: string, b: string | null) => t3.slice(t3.indexOf('\n', at3(a) + 1) + 1, b ? at3(b) : t3.length);
  const dry3 = strip(part('A. DRY RUN', 'B. MIGRATION')), mig3 = strip(part('B. MIGRATION', 'C. READ-BACK')), rb3 = part('C. READ-BACK', 'D. UNDO').trim();
  const undo3 = part('D. UNDO', null).split('\n').filter((l) => l.startsWith('-- ')).map((l) => l.slice(3)).filter((l) => !/^Paste|^UNDO/.test(l)).join('\n');
  check('U-M1 the file says who runs it, that it is not applied, and runs after the other two NEXT files; unnumbered', /MUST RUN AS postgres/.test(t3) && /Supabase SQL Editor/.test(t3) && /NOT APPLIED anywhere/.test(t3) && /run it after the other two NEXT files/.test(t3) && /^NEXT_/.test(path.basename(FILE3)));
  check('U-M2 A ends in rollback, B in commit, C in a rolled-back read-back ending READ-BACK PASSED, D undoes; the dry run is the migration word for word',
    dry3.endsWith('rollback;') && mig3.endsWith('commit;') && rb3.startsWith('begin;') && rb3.endsWith('rollback;') && /READ-BACK PASSED/.test(rb3) && /drop table if exists studio\.group_discord_uploads/.test(undo3)
    && dry3.slice(0, -'rollback;'.length) === mig3.slice(0, -'commit;'.length));
  check('U-M3 the read-back inserts and deletes a realistic held picture and its Upload, and sets no role', /insert into studio\.group_discord_uploads/.test(rb3) && /delete from studio\.group_discord_uploads/.test(rb3) && /group_add_upload\(/.test(rb3) && /delete from studio\.group_uploads/.test(rb3) && !/set role/i.test(rb3));
  const has = async () => Number((await pg.query<{ n: number }>(`select count(*)::int as n from information_schema.tables where table_schema = 'studio' and table_name = 'group_discord_uploads'`)).rows[0].n);
  await pg.exec(dry3);
  const afterDry = await has();
  await pg.exec(mig3);
  check('U-M4 the dry run leaves nothing; B makes the table and applies twice; C passes and keeps nothing', afterDry === 0 && (await has()) === 1 && !(await throws(() => pg.exec(mig3))) && !(await throws(() => pg.exec(rb3)))
    && Number((await pg.query<{ n: number }>(`select (select count(*) from studio.group_discord_uploads) + (select count(*) from studio.group_uploads) as n`)).rows[0].n) === 0);
  for (const [label, from, to] of [
    ['a link may point anywhere', "attachment_url text check (attachment_url is null or attachment_url ~ '^https://(cdn\\.discordapp\\.com|media\\.discordapp\\.net)/'),", 'attachment_url text,'],
    ['a picture may be held more than 15 minutes', "constraint group_discord_uploads_fifteen_minutes check (expires_at > made_at and expires_at <= made_at + interval '15 minutes'),", ''],
    ['the link may stay after the Upload is made', 'constraint group_discord_uploads_link_cleared check (upload_id is null or attachment_url is null),', ''],
    ['studio_writer may rewrite whose picture it is', 'grant update (used_at, upload_id, attachment_url) on studio.group_discord_uploads to studio_writer;', 'grant update on studio.group_discord_uploads to studio_writer;'],
    ['a used picture may be set back to unused, or its link swapped (no trigger)', 'create trigger group_discord_uploads_one_way before update on studio.group_discord_uploads for each row execute function studio.group_discord_uploads_one_way();', ''],
    ['studio_writer may choose when a picture was held', 'grant insert (group_key, person, channel_id, message_id, attachment_url, content_type, size_bytes, expires_at) on studio.group_discord_uploads to studio_writer;', 'grant insert on studio.group_discord_uploads to studio_writer;'],
  ] as const) {
    const bad = new PGlite();
    await bad.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
    for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) await bad.exec(read(`supabase/migrations/${f}`));
    await bad.exec(mig3.split(from).join(to));
    proof(`C fails when ${label}`, await throws(() => bad.exec(rb3), /READ-BACK FAILED/));
    await bad.close();
  }
  await pg.exec(`do $$ declare u bigint; begin
    u := studio.group_add_upload('ep1', 193912, 'groups/uploads/ep1/f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1.png', repeat('f', 64), 10, 10, 'Garance', 'By hand', repeat('x', 40), '{"v": 1, "made_by": "Garance", "kind": "hand"}', false);
    insert into studio.group_discord_uploads (group_key, person, channel_id, content_type, size_bytes, expires_at, used_at, upload_id) values ('ep1', 193912, '1312345678901234567', 'image/png', 10, now() + interval '1 minute', now(), u); end $$;`);
  check('U-M5 D is refused once an Upload came from Discord', await throws(() => pg.exec(undo3), /UNDO REFUSED/));
  await pg.exec('rollback');
  await pg.exec(`delete from studio.group_discord_uploads; delete from studio.group_upload_recipe_edits; delete from studio.group_uploads;`);
  await pg.exec(undo3);
  check('U-M6 D undoes it when nothing came from Discord', (await has()) === 0);
  await pg.exec(mig3);
}

// --- A stand-in for Discord's REST API ----------------------------------------------------------------------------
type Got = { method: string; url: string; headers: IncomingMessage['headers']; body: Buffer };
const got: Got[] = [];
const stub = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    got.push({ method: req.method ?? '', url: req.url ?? '', headers: req.headers, body: Buffer.concat(chunks) });
    // A Discord account that isn't in the server: Discord's "Unknown Member".
    if (/\/members\/1300000000000000008\//.test(req.url ?? '')) { res.writeHead(404, { 'content-type': 'application/json' }); res.end('{"message":"Unknown Member","code":10007}'); return; }
    res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"id":"1500000000000000001"}');
  });
});
await new Promise<void>((r) => stub.listen(0, '127.0.0.1', r));
const STUB = `http://127.0.0.1:${(stub.address() as { port: number }).port}`;

// --- The site, as studio_writer -----------------------------------------------------------------------------------
// The store reads notes' states (NEXT_group_review.sql, branch group-review): its migration (B) too.
{
  const t = read('supabase/migrations/NEXT_group_review.sql');
  const at = (h: string) => t.indexOf(`\n-- ${h}`);
  await pg.exec(t.slice(t.indexOf('\n', at('B. MIGRATION') + 1) + 1, at('C. READ-BACK')));
}
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
const PORT = (server as unknown as { port: number }).port;
process.env.STUDIO_DATABASE_URL = `postgres://studio_writer@127.0.0.1:${PORT}/postgres`;
const { db } = await import('../src/lib/db');
const sql = db()!;
await sql`set role studio_writer`;
const { WORKING_GROUPS } = await import('../src/lib/config');
const S = await import('../src/lib/groups/store');
const F = await import('../src/lib/groups/files');
const H = await import('../src/lib/groups/discord/interactions');
const E = await import('../src/lib/groups/discord/env');
const C = await import('../src/lib/groups/discord/commands');
const API = await import('../src/lib/groups/discord/api');
const { signFarcasterSession } = await import('../src/lib/farcaster-session');
const W = sql as unknown as Parameters<typeof S.overview>[0];
const NATE = 6786, GARANCE = 193912, OTHER_LEAD = 5151;
const D = { nate: '1300000000000000001', garance: '1300000000000000002', other: '1300000000000000003', garance2: '1300000000000000004', loner: '1300000000000000005', away: '1300000000000000008', stranger: '1300000000000000009' };
const ROLE = { ep1: '1900000000000000001', other: '1900000000000000002' };
const GUILD = '1200000000000000001', APP = '1100000000000000001';
const THREAD = '1400000000000000001', THREAD2 = '1400000000000000002', LOOSE = '1400000000000000099';
(WORKING_GROUPS.groups as unknown as { key: string; name: string; lead: number; members: number[]; approved: boolean }[]).push({ key: 'other', name: 'Other', lead: OTHER_LEAD, members: [OTHER_LEAD], approved: false });

// Config: off, and who may register.
check('C1 working groups in Discord are off in the code', WORKING_GROUPS.discord === false);
check('C2 only the owner may register the commands', JSON.stringify(WORKING_GROUPS.discordRegisterBy) === JSON.stringify([NATE]));
const roles = E.parseRoles(`ep1:${ROLE.ep1},other:${ROLE.other}, junk, x:12,dup:1900000000000000003,dup:1900000000000000004`);
check('C3 DISCORD_GROUPS_ROLES: well-formed pairs only; a group listed twice counts for neither', roles.get('ep1') === ROLE.ep1 && roles.get('other') === ROLE.other && !roles.has('dup') && roles.size === 2);
check('C3b DISCORD_GROUPS_MEMBERS is gone: who is who is the site\'s connected accounts', !/DISCORD_GROUPS_MEMBERS/.test(read('src/lib/groups/discord/env.ts').replace(/\/\*[\s\S]*?\*\//g, '')) && !/members/.test(read('src/lib/groups/discord/env.ts').replace(/\/\*[\s\S]*?\*\//g, '')));
check('C4 the same Discord settings as X posts: one app, never a second bot', /DISCORD_PUBLIC_KEY/.test(read('src/lib/groups/discord/env.ts')) && /DISCORD_APPLICATION_ID/.test(read('src/lib/groups/discord/env.ts'))
  && /DISCORD_BOT_TOKEN/.test(read('src/lib/groups/discord/env.ts')) && /DISCORD_GUILD_ID/.test(read('src/lib/groups/discord/env.ts')));
const srcAll = ['src/lib/groups/discord/env.ts', 'src/lib/groups/discord/api.ts', 'src/lib/groups/discord/interactions.ts', 'src/lib/groups/discord/store.ts', 'src/lib/groups/discord/commands.ts', 'src/app/api/discord/interactions/route.ts', 'src/lib/discord/connections.ts', 'src/app/api/groups/discord/connection/route.ts', 'src/app/api/groups/[group]/discord-roles/route.ts'].map(read).join('\n');
check('C5 interactions only: no Gateway connection, no reading channels, no polling', !/discord\.js|from 'ws'|gateway|\/channels\/|setInterval/i.test(srcAll.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')));

// Keys: a throwaway Ed25519 pair, standing in for the app's.
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const PUB = (publicKey.export({ format: 'der', type: 'spki' }) as Buffer).subarray(-32).toString('hex');
const env = { publicKey: PUB, applicationId: APP, botToken: 'test-bot-token', guildId: GUILD, roles, discordApi: STUB };
const now = () => Date.now();
const signed = (raw: string, ts = String(Math.floor(now() / 1000)), key = privateKey) => new Headers({ 'x-signature-ed25519': edSign(null, Buffer.from(ts + raw), key).toString('hex'), 'x-signature-timestamp': ts });
let n = 0;
const base = (who: string, channel: string) => ({ id: `16${String(++n).padStart(16, '0')}`, token: `token-${n}`, guild_id: GUILD, channel_id: channel, member: { user: { id: who, username: `u${who.slice(-1)}` } } });
const call = async (i: object, h?: Headers) => { const raw = JSON.stringify(i); return H.handleInteraction(raw, h ?? signed(raw), { sql: sql as never, env }); };
const cmd = (who: string, channel: string, name: string, options: { name: string; value: unknown; focused?: boolean }[] = []) => call({ ...base(who, channel), type: 2, data: { name, type: 1, options } });
type Reply = { type: number; data?: { content?: string; flags?: number; allowed_mentions?: { parse: string[] }; choices?: { name: string; value: string }[]; custom_id?: string; title?: string; components?: unknown[] } };
const body = (a: { body: unknown }) => a.body as Reply;
const content = (a: { body: unknown }) => body(a).data?.content ?? '';
const ephemeral = (a: { body: unknown }) => body(a).type === 4 && body(a).data?.flags === 64 && JSON.stringify(body(a).data?.allowed_mentions) === '{"parse":[]}';
const count = async (t: string, where = 'true') => Number((await sql.unsafe(`select count(*)::int as n from studio.${t} where ${where}`))[0].n);

// While the switch is off: 404, whatever is sent.
{
  const a = await cmd(D.nate, THREAD, 'notes');
  check('S1 off: the endpoint answers 404 to a signed request from a member', a.status === 404);
}
(WORKING_GROUPS as { discord: boolean }).discord = true;

// Discord's signature, before anything is read.
{
  const raw = JSON.stringify({ ...base(D.nate, THREAD), type: 2, data: { name: 'notes', type: 1 } });
  const other = generateKeyPairSync('ed25519').privateKey;
  check('V1 no signature: 401', (await H.handleInteraction(raw, new Headers(), { sql: sql as never, env })).status === 401);
  check('V2 signed with another key: 401', (await H.handleInteraction(raw, signed(raw, undefined, other), { sql: sql as never, env })).status === 401);
  check('V3 a signature more than 5 minutes old: 401', (await H.handleInteraction(raw, signed(raw, String(Math.floor(now() / 1000) - 400)), { sql: sql as never, env })).status === 401);
  check('V4 the body changed after signing: 401', (await H.handleInteraction(raw.replace('notes', 'note'), signed(raw), { sql: sql as never, env })).status === 401);
  check('V5 no app key set: 401', (await H.handleInteraction(raw, signed(raw), { sql: sql as never, env: { ...env, publicKey: '' } })).status === 401);
  const ping = JSON.stringify({ type: 1 });
  check('V6 Discord\'s PING gets its PONG', JSON.stringify((await H.handleInteraction(ping, signed(ping), { sql: sql as never, env })).body) === '{"type":1}');
}

// Connecting a Discord account (Nate, 2026-12-08): a code made on the site, typed with /connect.
const K = await import('../src/lib/discord/connections');
const connRoute = await import('../src/app/api/groups/discord/connection/route');
const authed = (fid: number | null, method = 'GET') => new Request('http://localhost/api/groups/discord/connection', { method, headers: fid ? { authorization: `Bearer ${signFarcasterSession(fid)}` } : {} });
const makeCode = async (fid: number) => (await (await connRoute.POST(authed(fid, 'POST'))).json()) as { code?: string; expiresAt?: string; error?: string };
const connect = (who: string, code: string) => cmd(who, LOOSE, 'connect', [{ name: 'code', value: code }]);
const roleCalls = () => got.filter((x) => x.url.includes('/roles/')).map((x) => `${x.method} ${x.url.replace(`/guilds/${GUILD}/members/`, '')}`);
{
  const out = await connRoute.POST(authed(null, 'POST')), stranger = await connRoute.POST(authed(4242, 'POST'));
  (WORKING_GROUPS as { discord: boolean }).discord = false;
  const off = await connRoute.POST(authed(NATE, 'POST'));
  (WORKING_GROUPS as { discord: boolean }).discord = true;
  check('K1 making a code: signed out 401; someone in no working group 404; while off 404', out.status === 401 && stranger.status === 404 && off.status === 404 && (await count('discord_connect_codes')) === 0);
  const before = (await (await connRoute.GET(authed(NATE))).json()) as { connected: unknown };
  const c = await makeCode(NATE);
  const raw = (c.code ?? '').replace('-', '');
  const [row] = await sql<{ code_hash: string; person: string; mins: number }[]>`select code_hash, person, extract(epoch from expires_at - made_at)::int / 60 as mins from studio.discord_connect_codes`;
  check('K2 a member\'s code: 10 characters from an easy-to-read set (shown as 5-5), lasting 10 minutes, kept only as its sha256',
    before.connected === null && /^[ABCDEFGHJKMNPQRSTVWXYZ2-9]{5}-[ABCDEFGHJKMNPQRSTVWXYZ2-9]{5}$/.test(c.code ?? '') && Math.abs(Date.parse(c.expiresAt ?? '') - Date.now() - 600_000) < 5000
    && Number(row.person) === NATE && row.mins === 10 && row.code_hash === createHash('sha256').update(raw).digest('hex') && !JSON.stringify(await sql`select * from studio.discord_connect_codes`).includes(raw));
  const codes = new Set(Array.from({ length: 2000 }, () => K.newCode()));
  const letters = new Set([...codes].join(''));
  check('K3 codes are random: 2,000 made, all different, every character of the set used', codes.size === 2000 && letters.size === K.CODE_ALPHABET.length);
  got.length = 0;
  const a = await connect(D.nate, ` ${(c.code ?? '').toLowerCase()} `);
  check('K4 /connect with it (any case, with or without the dash): connected, said privately, naming the account', ephemeral(a) && content(a) === C.WORDS.connected('@naaate') && typeof a.later === 'function' && (await K.personForDiscord(sql as never, D.nate)) === NATE);
  await a.later!();
  check('K5 then the bot gives the account its group\'s role, with the bot token and a reason in the audit log', JSON.stringify(roleCalls()) === JSON.stringify([`PUT ${D.nate}/roles/${ROLE.ep1}`, `DELETE ${D.nate}/roles/${ROLE.other}`])
    && got.every((x) => x.headers.authorization === 'Bot test-bot-token' && /snowmoon\.party/.test(decodeURIComponent(String(x.headers['x-audit-log-reason'])))));
  const again = await connect(D.garance, c.code ?? '');
  check('K6 the same code a second time: refused, and counted as a wrong try for that Discord account', content(again) === C.WORDS.connectWrong && (await count('discord_connect_misses', `discord_user_id = '${D.garance}'`)) === 1 && (await K.personForDiscord(sql as never, D.garance)) === null);
  const late = await makeCode(GARANCE);
  await sql`reset role`;
  await sql`update studio.discord_connect_codes set made_at = now() - interval '11 minutes', expires_at = now() - interval '1 minute' where code_hash = ${createHash('sha256').update((late.code ?? '').replace('-', '')).digest('hex')}`;
  await sql`set role studio_writer`;
  const expired = await connect(D.garance, late.code ?? '');
  check('K7 a code after its 10 minutes: refused', content(expired) === C.WORDS.connectWrong && (await K.personForDiscord(sql as never, D.garance)) === null);
  const g = await makeCode(GARANCE);
  const gc = await connect(D.garance, g.code ?? '');
  check('K8 Garance connects his own account with his own code', content(gc) === C.WORDS.connected('@garance') && (await K.personForDiscord(sql as never, D.garance)) === GARANCE);
  const state = (await (await connRoute.GET(authed(GARANCE))).json()) as { connected: { since: string } | null };
  check('K9 the page learns since when, never the Discord account itself', !!state.connected && !Number.isNaN(Date.parse(state.connected.since)) && !JSON.stringify(state).includes(D.garance));
  // Using a code is one atomic step (Nate, 2026-12-09): two uses at once, from two Discord accounts, can't both succeed.
  const twin = await K.makeConnectCode(sql as never, 6161);
  const both = await Promise.all([K.useConnectCode(sql as never, '1300000000000000006', twin.ok ? twin.code : ''), K.useConnectCode(sql as never, '1300000000000000007', twin.ok ? twin.code : '')]);
  const conns = await count('discord_connections', `person = 6161`);
  const connSrc = read('src/lib/discord/connections.ts').replace(/\/\/.*$/gm, '');
  check('K9b one code used twice at once: exactly one succeeds, the other is a wrong try, one connection made; the use is a single update guarded by "unused and in time"',
    both.filter((b) => b.ok).length === 1 && both.filter((b) => !b.ok && b.why === 'wrong').length === 1 && conns === 1
    && /update studio\.discord_connect_codes set used_at = now\(\), used_by = \$\{discordUserId\}\s+where code_hash = \$\{hash\(code\)\} and used_at is null and expires_at > now\(\) returning person/.test(connSrc) && !/for update/.test(connSrc));
  for (const d of ['1300000000000000006', '1300000000000000007']) await K.disconnectDiscord(sql as never, d);
  // Wrong tries: 5 an hour per Discord account, then even a right code is refused.
  const tries = [];
  for (let k = 0; k < 5; k++) tries.push(content(await connect(D.stranger, `WRONG-COD${k}`)));
  const o = await makeCode(OTHER_LEAD);
  const blocked = await connect(D.stranger, o.code ?? '');
  check('K10 five wrong codes from one Discord account in an hour; after that even a right one is refused', tries.slice(0, 4).every((t) => t === C.WORDS.connectWrong) && tries[4] === C.WORDS.connectTooMany
    && content(blocked) === C.WORDS.connectTooMany && (await K.personForDiscord(sql as never, D.stranger)) === null && (await count('discord_connect_codes', `used_at is not null and used_by = '${D.stranger}'`)) === 0);
  const oc = await connect(D.other, o.code ?? '');
  check('K11 the code still works for another account (wrong tries count per Discord account)', content(oc) === C.WORDS.connected('your account') && (await K.personForDiscord(sql as never, D.other)) === OTHER_LEAD);
  // At most 5 codes an hour per person.
  for (let k = 0; k < 4; k++) await makeCode(OTHER_LEAD);
  const sixth = await connRoute.POST(authed(OTHER_LEAD, 'POST'));
  check('K12 at most 5 codes an hour per person', (await count('discord_connect_codes', `person = ${OTHER_LEAD}`)) === 5 && sixth.status === 429);
  // Connecting a new Discord account replaces the old one (both kept as history); the old one loses the roles.
  const g2 = await makeCode(GARANCE);
  got.length = 0;
  const moved = await connect(D.garance2, g2.code ?? '');
  await moved.later!();
  const hist = await sql<{ discord_user_id: string; ended_by: string | null }[]>`select discord_user_id, ended_by from studio.discord_connections where person = ${GARANCE} order by id`;
  check('K13 connecting another Discord account ends the earlier one ("replaced"), keeps both, and moves the roles',
    (await K.personForDiscord(sql as never, D.garance)) === null && (await K.personForDiscord(sql as never, D.garance2)) === GARANCE && JSON.stringify(hist.map((h) => [h.discord_user_id, h.ended_by])) === JSON.stringify([[D.garance, 'replaced'], [D.garance2, null]])
    && JSON.stringify(roleCalls()) === JSON.stringify([`PUT ${D.garance2}/roles/${ROLE.ep1}`, `DELETE ${D.garance2}/roles/${ROLE.other}`, `DELETE ${D.garance}/roles/${ROLE.ep1}`, `DELETE ${D.garance}/roles/${ROLE.other}`]));
  got.length = 0;
  const bye = await cmd(D.garance2, LOOSE, 'disconnect');
  await bye.later!();
  const bye2 = await cmd(D.garance2, LOOSE, 'disconnect');
  check('K14 /disconnect: ended, said privately, roles taken away; a second time says it isn\'t connected', content(bye) === C.WORDS.disconnected && content(bye2) === C.WORDS.notConnected
    && (await K.personForDiscord(sql as never, D.garance2)) === null && JSON.stringify(roleCalls()) === JSON.stringify([`DELETE ${D.garance2}/roles/${ROLE.ep1}`, `DELETE ${D.garance2}/roles/${ROLE.other}`]));
  const g3 = await makeCode(GARANCE);
  await connect(D.garance, g3.code ?? '');
  // Disconnecting from the site.
  const l = await K.makeConnectCode(sql as never, 4242);
  await connect(D.loner, l.ok ? l.code : '');
  Object.assign(process.env, { DISCORD_GUILD_ID: GUILD, DISCORD_BOT_TOKEN: 'test-bot-token', DISCORD_API_URL: STUB, DISCORD_GROUPS_ROLES: `ep1:${ROLE.ep1},other:${ROLE.other}` });
  const n1 = await cmd(D.loner, LOOSE, 'notes');
  check('K15 a connected account whose person is in no group is still refused', content(n1) === C.WORDS.notMember);
  got.length = 0;
  const site = (await (await connRoute.DELETE(new Request('http://localhost/api/groups/discord/connection', { method: 'DELETE', headers: { authorization: `Bearer ${signFarcasterSession(OTHER_LEAD)}` } }))).json()) as { disconnected: boolean };
  check('K16 Disconnect on the site ends it and takes the roles away', site.disconnected && (await K.personForDiscord(sql as never, D.other)) === null && roleCalls().every((r) => r.startsWith(`DELETE ${D.other}/`)) && roleCalls().length === 2);
  // (An hour later, as far as the limit knows.)
  await sql`reset role`;
  await sql`update studio.discord_connect_codes set made_at = made_at - interval '2 hours', expires_at = expires_at - interval '2 hours' where person = ${OTHER_LEAD}`;
  await sql`set role studio_writer`;
  const o2 = await K.makeConnectCode(sql as never, OTHER_LEAD);
  await connect(D.other, o2.ok ? o2.code : '');
}
// The lead's "Match Discord roles".
{
  const rolesRoute = await import('../src/app/api/groups/[group]/discord-roles/route');
  const post = (fid: number | null) => rolesRoute.POST(new Request('http://localhost/api/groups/ep1/discord-roles', { method: 'POST', headers: fid ? { authorization: `Bearer ${signFarcasterSession(fid)}` } : {} }), { params: Promise.resolve({ group: 'ep1' }) });
  const a = await K.makeConnectCode(sql as never, 5252);
  await connect(D.away, a.ok ? a.code : '');
  const out = await post(null), gar = await post(GARANCE);
  got.length = 0;
  const ok = await post(NATE);
  const b = (await ok.json()) as { given: number; taken: number; notInServer: number; failed: number };
  const calls = roleCalls();
  check('K17 only the lead matches the roles: members\' connected accounts get ep1\'s role, everyone else\'s loses it, and an account not in the server is counted',
    out.status === 401 && gar.status === 403 && ok.status === 200 && b.given === 2 && b.taken === 2 && b.notInServer === 1 && b.failed === 0
    && calls.includes(`PUT ${D.nate}/roles/${ROLE.ep1}`) && calls.includes(`PUT ${D.garance}/roles/${ROLE.ep1}`) && calls.includes(`DELETE ${D.other}/roles/${ROLE.ep1}`) && calls.includes(`DELETE ${D.loner}/roles/${ROLE.ep1}`) && calls.every((c) => c.endsWith(ROLE.ep1)));
  delete process.env.DISCORD_GROUPS_ROLES;
  const none = await post(NATE);
  check('K18 with no role set for the group in Vercel, it says so (503) and touches nothing', none.status === 503);
  for (const k of ['DISCORD_GUILD_ID', 'DISCORD_BOT_TOKEN', 'DISCORD_API_URL']) delete process.env[k];
}

// The records: a Scene with two Shots, Versions, and another group's Shot.
const png = (c: string) => sharp({ create: { width: 64, height: 40, channels: 3, background: c } }).png().toBuffer();
const recipe = { model: 'openai/gpt-image-2.5-sunburst', model_version: 'gpt-image-2.5-sunburst, as sent on 2026-12-07', prompt: 'the classroom', rerun: S.CLOSE_MATCH };
const scene = await S.createBoard(W, 'ep1', 'scene', 'Cold open', NATE);
const f21 = await S.createItem(W, 'ep1', scene, 'F21', NATE), f22 = await S.createItem(W, 'ep1', scene, 'F22', NATE);
const run = await S.startRun(W, 'ep1', { changes: [{ change: 'test', notes: [] }], capUsd: 1, approvedBy: NATE, approvedWords: 'go', agentId: null, agentName: null });
const addV = async (item: number, color: string, answers: number[] = [], group = 'ep1', runId = run) =>
  (await S.addVersion(W, group, { itemId: item, runId, parentId: null, source: 'model', image: await F.saveVersionImage(group, await png(color)), recipe, costUsd: 0.01, directedBy: group === 'ep1' ? NATE : OTHER_LEAD, agentId: null, agentName: null, refs: [], answers })).id;
const v1 = await addV(f21, '#334'), v2 = await addV(f21, '#556');
const otherBoard = await S.createBoard(W, 'other', 'scene', 'Theirs', OTHER_LEAD);
const otherItem = await S.createItem(W, 'other', otherBoard, 'T1', OTHER_LEAD);
const otherRun = await S.startRun(W, 'other', { changes: [{ change: 'x', notes: [] }], capUsd: 1, approvedBy: OTHER_LEAD, approvedWords: 'go', agentId: null, agentName: null });
const otherV = await addV(otherItem, '#900', [], 'other', otherRun);

// Who may.
{
  const a = await cmd(D.nate, THREAD, 'notes').then(() => call({ ...base(D.nate, THREAD), guild_id: '1200000000000000999', type: 2, data: { name: 'notes', type: 1 } }));
  check('G1 another server: refused, privately', ephemeral(a) && content(a) === C.WORDS.wrongServer);
  const s = await cmd(D.stranger, THREAD, 'note', [{ name: 'text', value: 'hello' }]);
  check('G2 a Discord account that isn\'t a member\'s: refused privately, saying nothing about the group, nothing kept', ephemeral(s) && content(s) === C.WORDS.notMember && (await count('group_notes')) === 0);
  const ac = await call({ ...base(D.stranger, THREAD), type: 4, data: { name: 'note', type: 1, options: [{ name: 'shot', value: 'F', focused: true }] } });
  check('G3 autocomplete for a non-member: no choices at all', JSON.stringify(body(ac)) === '{"type":8,"data":{"choices":[]}}');
  const noDbRaw = JSON.stringify({ ...base(D.nate, THREAD), type: 2, data: { name: 'notes', type: 1 } });
  const noDb = await H.handleInteraction(noDbRaw, signed(noDbRaw), { sql: null, env }).catch(() => null);
  check('G4 no database: a private "try later"', !!noDb && ephemeral(noDb) && content(noDb) === C.WORDS.noDatabase);
}

// Autocomplete lists only their own groups' Shots and Designs.
{
  const a = await call({ ...base(D.nate, LOOSE), type: 4, data: { name: 'note', type: 1, options: [{ name: 'shot', value: 'F2', focused: true }] } });
  const ch = body(a).data?.choices ?? [];
  check('A1 autocomplete: the member\'s own Shots that match, each by its Scene, the value its number', body(a).type === 8 && ch.length === 2 && ch.every((c) => /^F2[12] · Cold open$/.test(c.name) && /^\d+$/.test(c.value)));
  const o = await call({ ...base(D.other, LOOSE), type: 4, data: { name: 'note', type: 1, options: [{ name: 'shot', value: '', focused: true }] } });
  check('A2 another group\'s member sees only theirs', (body(o).data?.choices ?? []).map((c) => c.value).join() === String(otherItem));
}

// Linking threads: the lead only.
{
  const g = await cmd(D.garance, THREAD, 'link', [{ name: 'shot', value: String(f21) }]);
  check('L1 a member who isn\'t the lead can\'t link a thread', ephemeral(g) && content(g) === C.WORDS.notLead && (await count('group_discord_threads')) === 0);
  const x = await cmd(D.nate, THREAD, 'link', [{ name: 'shot', value: String(otherItem) }]);
  check('L2 nobody links a thread to another group\'s Shot', content(x) === C.WORDS.gone && (await count('group_discord_threads')) === 0);
  const l = await cmd(D.nate, THREAD, 'link', [{ name: 'shot', value: String(f22) }]);
  const l2 = await cmd(D.nate, THREAD, 'link', [{ name: 'shot', value: String(f21) }]);
  check('L3 the lead links it, and linking again moves it', ephemeral(l) && /F22/.test(content(l)) && /F21/.test(content(l2)) && (await count('group_discord_threads', `channel_id = '${THREAD}' and item_id = ${f21}`)) === 1);
  await cmd(D.nate, THREAD2, 'link', [{ name: 'shot', value: String(f22) }]);
}

// /note.
{
  const a = await cmd(D.garance, THREAD, 'note', [{ name: 'text', value: '  The desks look too clean. @everyone  ' }]);
  const [nt] = await sql<{ version_id: string; person: string; body: string; kind: string; via: string; discord: Record<string, unknown> }[]>`select version_id, person, body, kind, via, discord from studio.group_notes order by id desc limit 1`;
  check('N1 /note in a linked thread: a note on its shown Version (the newest, with no pick), by the member, marked as from Discord', ephemeral(a) && Number(nt.version_id) === v2 && Number(nt.person) === GARANCE
    && nt.body === 'The desks look too clean. @everyone' && nt.kind === 'note' && nt.via === 'discord' && nt.discord.from === 'note' && nt.discord.channel_id === THREAD && nt.discord.added_by === GARANCE);
  check('N2 the reply is private, links the Shot on the site, and pings nobody', /^Noted on F21 v2\. It's on the site: https:\/\/snowmoon\.party\/groups\/ep1\/item\/\d+$/.test(content(a)));
  await S.pickVersion(W, 'ep1', v1, NATE);
  await cmd(D.nate, THREAD, 'note', [{ name: 'text', value: 'Keep this one.' }]);
  const [p] = await sql<{ version_id: string }[]>`select version_id from studio.group_notes order by id desc limit 1`;
  check('N3 with a pick, the note goes on the picked Version (as the site shows it)', Number(p.version_id) === v1);
  const loose = await cmd(D.nate, LOOSE, 'note', [{ name: 'text', value: 'where?' }]);
  check('N4 outside a linked thread, without shot:, it asks which', content(loose) === C.WORDS.notLinked && (await count('group_notes', `body = 'where?'`)) === 0);
  const chosen = await cmd(D.nate, LOOSE, 'note', [{ name: 'text', value: 'on F22, chosen' }, { name: 'shot', value: String(f22) }]);
  check('N5 elsewhere with shot:, F22 has no Versions yet: it says so', content(chosen) === C.WORDS.noVersion('F22'));
  const theirs = await cmd(D.nate, LOOSE, 'note', [{ name: 'text', value: 'sneaky' }, { name: 'shot', value: String(otherItem) }]);
  check('N6 never on another group\'s Shot', content(theirs) === C.WORDS.notLinked && (await count('group_notes', `body = 'sneaky'`)) === 0);
  const long = await cmd(D.nate, THREAD, 'note', [{ name: 'text', value: 'x'.repeat(2001) }]);
  const empty = await cmd(D.nate, THREAD, 'note', [{ name: 'text', value: '   ' }]);
  check('N7 empty or over 2,000 characters: refused, nothing kept', content(long) === C.WORDS.tooLong && content(empty) === C.WORDS.empty && (await count('group_notes', `length(body) > 2000`)) === 0);
}

// /notes: the asks still waiting (Nate, 2026-12-08/09: notes with a life; a Note or "Looks right" is never one).
{
  const ask = await cmd(D.garance, THREAD, 'note', [{ name: 'text', value: 'The desks look too clean.' }, { name: 'kind', value: 'change' }]);
  const q = await cmd(D.nate, THREAD, 'note', [{ name: 'text', value: 'Is the light from the lamps?' }, { name: 'kind', value: 'question' }]);
  const odd = await cmd(D.nate, THREAD, 'note', [{ name: 'text', value: 'an odd kind' }, { name: 'kind', value: 'keep' }]);
  const kinds = await sql<{ body: string; kind: string }[]>`select body, kind from studio.group_notes where body in ('The desks look too clean.', 'Is the light from the lamps?', 'an odd kind')`;
  const kindOf = (b: string) => kinds.find((k) => k.body === b)?.kind;
  check('O0 /note takes a kind (a Note, an Ask for a change, a Question); anything else is a Note', ephemeral(ask) && ephemeral(q) && ephemeral(odd) && kindOf('The desks look too clean.') === 'change' && kindOf('Is the light from the lamps?') === 'question' && kindOf('an odd kind') === 'note');
  const here = await cmd(D.nate, THREAD, 'notes');
  check('O1 /notes in a linked thread: that Shot\'s asks waiting, privately, with who and what kind; plain Notes are not asks', ephemeral(here) && /Asks waiting, F21 \(Cold open\):/.test(content(here))
    && /@garance \(Ask for a change\): The desks look too clean\./.test(content(here)) && /@naaate \(Question\): Is the light from the lamps\?/.test(content(here)) && !/an odd kind|Keep this one/.test(content(here)));
  const [first] = await sql<{ id: string }[]>`select id from studio.group_notes where body = 'The desks look too clean.'`;
  await addV(f21, '#778', [Number(first.id)]);
  const after = await cmd(D.nate, THREAD, 'notes');
  check('O2 an ask a later Version answered no longer waits', !/The desks/.test(content(after)) && /Is the light/.test(content(after)));
  const other = await cmd(D.other, LOOSE, 'notes');
  check('O3 another group\'s member never sees these', content(other) === C.WORDS.noOpen);
  const many = H.notesMessage(Array.from({ length: 40 }, (_, k) => ({ item: 'F21', versionN: 1, person: NATE, body: `note ${k} `.repeat(30), kind: 'change' })), 'F21', 'https://snowmoon.party/groups/ep1');
  check('O4 a long list fits Discord\'s 2,000 characters and says how many more are on the site', many.length <= 2000 && /…and \d+ more on the site\./.test(many));
  const inRun = H.notesMessage([{ item: 'F21', versionN: 2, person: GARANCE, body: 'turn the pods', kind: 'change', state: 'in_run' }], 'F21', 'https://snowmoon.party/groups/ep1');
  check('O5 an ask a Run is working on says so', /\(Ask for a change, a Run is on it\): turn the pods/.test(inRun));
}

// /show and "Ask for a change".
{
  const loose = await cmd(D.nate, LOOSE, 'show');
  check('SH1 /show outside a linked thread: refused (the lead chooses where pictures go)', content(loose) === C.WORDS.notLinkedHere);
  got.length = 0;
  const a = await cmd(D.garance, THREAD, 'show');
  check('SH2 /show answers at once with "thinking", in the thread', JSON.stringify(body(a)) === '{"type":5}' && typeof a.later === 'function');
  await a.later!();
  const g = got[0];
  const form = g ? await new Request('http://x', { method: 'POST', headers: { 'content-type': String(g.headers['content-type']) }, body: g.body }).formData() : null;
  const payload = form ? JSON.parse(String(form.get('payload_json'))) as { content: string; components: { components: { custom_id?: string; url?: string; label: string }[] }[]; allowed_mentions: { parse: string[] }; attachments: unknown[] } : null;
  const file = form?.get('files[0]') as File | null;
  const stored = await F.readVersionImage((await sql<{ image_key: string }[]>`select image_key from studio.group_versions where id = ${v1}`)[0].image_key);
  check('SH3 the picture follows by editing that reply through the interaction\'s own token (no bot token)', got.length === 1 && g.method === 'PATCH' && g.url === `/webhooks/${APP}/token-${n}/messages/@original` && !g.headers.authorization);
  check('SH4 it is the shown Version (the pick), byte for byte, named after the Shot', !!file && !!stored && Buffer.from(await file.arrayBuffer()).equals(stored.bytes) && /^F21-v1\.png$/.test(file.name) && payload?.content === 'F21 v1 (Cold open)');
  const buttons = payload?.components[0]?.components ?? [];
  check('SH5 with "Ask for a change" and "Looks right" (this Version) and a link to it on the site, pinging nobody', buttons[0]?.custom_id === `${C.ASK}${v1}` && buttons[0]?.label === 'Ask for a change'
    && buttons[1]?.custom_id === `${C.LOOKS_RIGHT}${v1}` && buttons[1]?.label === 'Looks right' && /\/groups\/ep1\/item\/\d+$/.test(buttons[2]?.url ?? '') && JSON.stringify(payload?.allowed_mentions) === '{"parse":[]}');
  const right = await call({ ...base(D.garance, THREAD), type: 3, data: { custom_id: `${C.LOOKS_RIGHT}${v1}`, component_type: 2 } });
  const [lr] = await sql<{ version_id: string; person: string; kind: string; body: string; via: string; discord: Record<string, unknown> }[]>`select version_id, person, kind, body, via, discord from studio.group_notes order by id desc limit 1`;
  const waiting = content(await cmd(D.nate, THREAD, 'notes'));
  const forgedRight = await call({ ...base(D.nate, THREAD), type: 3, data: { custom_id: `${C.LOOKS_RIGHT}${otherV}` } });
  check('SH6 "Looks right": a note to the lead on that Version, from Discord, said privately; never listed as waiting; never on another group\'s Version',
    ephemeral(right) && /looks right to you/.test(content(right)) && Number(lr.version_id) === v1 && Number(lr.person) === GARANCE && lr.kind === 'keep' && lr.body === 'Looks right.' && lr.via === 'discord' && lr.discord.from === 'right'
    && !/Looks right/.test(waiting) && content(forgedRight) === C.WORDS.gone);
  const box = await call({ ...base(D.garance, THREAD), type: 3, data: { custom_id: `${C.ASK}${v1}`, component_type: 2 } });
  check('A1 the button opens a box for that Version', body(box).type === 9 && body(box).data?.custom_id === `${C.ASK_SAVE}${v1}` && /F21 v1/.test(body(box).data?.title ?? ''));
  const saved = await call({ ...base(D.garance, THREAD), type: 5, data: { custom_id: `${C.ASK_SAVE}${v1}`, components: [{ components: [{ custom_id: 'change', value: 'Animals on the posters, not people.' }] }] } });
  const [ch] = await sql<{ version_id: string; person: string; kind: string; via: string; discord: Record<string, unknown> }[]>`select version_id, person, kind, via, discord from studio.group_notes order by id desc limit 1`;
  check('A2 saved: a change on that Version, by the member, from Discord', ephemeral(saved) && Number(ch.version_id) === v1 && Number(ch.person) === GARANCE && ch.kind === 'change' && ch.via === 'discord' && ch.discord.from === 'ask');
  const forged = await call({ ...base(D.nate, THREAD), type: 5, data: { custom_id: `${C.ASK_SAVE}${otherV}`, components: [{ components: [{ custom_id: 'change', value: 'forged' }] }] } });
  const forgedBtn = await call({ ...base(D.nate, THREAD), type: 3, data: { custom_id: `${C.ASK}${otherV}` } });
  check('A3 a button or box made up for another group\'s Version: refused, nothing kept', content(forged) === C.WORDS.gone && content(forgedBtn) === C.WORDS.gone && (await count('group_notes', `body = 'forged'`)) === 0);
  const junk = await call({ ...base(D.nate, THREAD), type: 3, data: { custom_id: 'wg:ask:12x' } });
  check('A4 a malformed button: refused', content(junk) === C.WORDS.gone);
  got.length = 0;
  const failing = await cmd(D.nate, THREAD2, 'show');
  check('A5 a Shot with no Versions: it says so, nothing sent', content(failing) === C.WORDS.noVersion('F22') && got.length === 0);
}

// "Add as note".
{
  const msg = (author: string, content: string, id = '1700000000000000001') => ({ [id]: { id, content, channel_id: THREAD, timestamp: '2026-12-07T02:30:00.000Z', author: { id: author, username: 'x' } } });
  const before = await count('group_notes');
  const theirs = await call({ ...base(D.nate, THREAD), type: 2, data: { name: 'Add as note', type: 3, target_id: '1700000000000000001', resolved: { messages: msg(D.garance, 'The arena needs more light.') } } });
  check('AM1 one member can\'t turn another member\'s message into a note under that member\'s name (the lead included): refused, nothing kept',
    ephemeral(theirs) && content(theirs) === C.WORDS.messageNotYours && (await count('group_notes')) === before);
  const a = await call({ ...base(D.garance, THREAD), type: 2, data: { name: 'Add as note', type: 3, target_id: '1700000000000000001', resolved: { messages: msg(D.garance, 'The arena needs more light.') } } });
  const [nt] = await sql<{ version_id: string; person: string; body: string; via: string; discord: Record<string, unknown> }[]>`select version_id, person, body, via, discord from studio.group_notes order by id desc limit 1`;
  check('AM2 your own message in a linked thread: your note, on the shown Version, with when it was written', ephemeral(a) && Number(nt.version_id) === v1
    && Number(nt.person) === GARANCE && nt.body === 'The arena needs more light.' && nt.via === 'discord' && nt.discord.from === 'message' && nt.discord.message_id === '1700000000000000001' && nt.discord.at === '2026-12-07T02:30:00.000Z' && nt.discord.added_by === GARANCE);
  const outsider = await call({ ...base(D.nate, THREAD), type: 2, data: { name: 'Add as note', type: 3, target_id: '1700000000000000002', resolved: { messages: msg(D.stranger, 'not a member', '1700000000000000002') } } });
  const otherGroup = await call({ ...base(D.nate, THREAD), type: 2, data: { name: 'Add as note', type: 3, target_id: '1700000000000000003', resolved: { messages: msg(D.other, 'another group', '1700000000000000003') } } });
  const noAuthor = await call({ ...base(D.nate, THREAD), type: 2, data: { name: 'Add as note', type: 3, target_id: '1700000000000000005', resolved: { messages: { '1700000000000000005': { id: '1700000000000000005', content: 'no author' } } } } });
  check('AM3 nobody else\'s words (outside the server\'s members, another group\'s, or with no author) become a note', [outsider, otherGroup, noAuthor].every((x) => content(x) === C.WORDS.messageNotYours) && (await count('group_notes', `body in ('not a member', 'another group', 'no author')`)) === 0);
  const loose = await call({ ...base(D.garance, LOOSE), type: 2, data: { name: 'Add as note', type: 3, target_id: '1700000000000000001', resolved: { messages: msg(D.garance, 'elsewhere') } } });
  const blank = await call({ ...base(D.garance, THREAD), type: 2, data: { name: 'Add as note', type: 3, target_id: '1700000000000000004', resolved: { messages: msg(D.garance, '  ', '1700000000000000004') } } });
  check('AM4 outside a linked thread, or a message with no text: refused', content(loose) === C.WORDS.notLinkedHere && content(blank) === C.WORDS.messageNoText);
}

// "Add as upload" (Nate, 2026-12-08, decision 5), and the /upload fallback kept ready (2026-12-09).
{
  const CDN = 'https://cdn.discordapp.com/attachments/1400000000000000001/1600000000000000001/pods.png?ex=1&is=2&hm=3';
  const picture = await sharp({ create: { width: 120, height: 80, channels: 3, background: '#2a4' } }).png().withMetadata({ exif: { IFD0: { Artist: 'someone' } } }).toBuffer();
  let cdnStatus = 200;
  const realFetch = globalThis.fetch;
  const fetched: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith('https://cdn.discordapp.com/') || url.startsWith('https://media.discordapp.net/')) {
      fetched.push(url);
      return cdnStatus === 200 ? new Response(new Uint8Array(picture), { status: 200, headers: { 'content-type': 'image/png', 'content-length': String(picture.length) } }) : new Response('gone', { status: cdnStatus });
    }
    return realFetch(input, init);
  }) as typeof fetch;
  const att = (o: Partial<{ id: string; filename: string; content_type: string; size: number; url: string }> = {}) => ({ id: '1600000000000000001', filename: 'pods.png', content_type: 'image/png', size: picture.length, url: CDN, ...o });
  const message = (author: string, attachments: unknown[], id = '1700000000000000011') => ({ [id]: { id, content: 'the pods, facing out', channel_id: THREAD, timestamp: '2026-12-09T02:30:00.000Z', author: { id: author, username: 'x' }, attachments } });
  const addAsUpload = (who: string, author: string, attachments: unknown[], channel = THREAD) => call({ ...base(who, channel), type: 2, data: { name: 'Add as upload', type: 3, target_id: '1700000000000000011', resolved: { messages: message(author, attachments) } } });
  const form = (who: string, custom_id: string, f: { made_by?: string; kind?: string[]; how?: string; agree?: string[] }) => call({ ...base(who, THREAD), type: 5, data: { custom_id, components: [
    { type: 10, id: 1 },
    { type: 18, id: 2, component: { type: 4, id: 3, custom_id: 'made_by', value: f.made_by ?? '' } },
    { type: 18, id: 4, component: { type: 3, id: 5, custom_id: 'kind', values: f.kind ?? [] } },
    { type: 18, id: 6, component: { type: 4, id: 7, custom_id: 'how', value: f.how ?? '' } },
    { type: 18, id: 8, component: { type: 22, id: 9, custom_id: 'agree', values: f.agree ?? [] } },
  ] } });
  const uploadsBefore = await count('group_uploads');
  const theirs = await addAsUpload(D.nate, D.garance, [att()]);
  check('UP1 "Add as upload" on someone else\'s message (the lead included): refused, nothing held', ephemeral(theirs) && content(theirs) === C.WORDS.uploadNotYours && (await count('group_discord_uploads')) === 0);
  const none = await addAsUpload(D.garance, D.garance, []), two = await addAsUpload(D.garance, D.garance, [att(), att({ id: '1600000000000000002' })]);
  const gif = await addAsUpload(D.garance, D.garance, [att({ filename: 'a.gif', content_type: 'image/gif' })]), big = await addAsUpload(D.garance, D.garance, [att({ size: 9 * 1024 * 1024 })]);
  const elsewhere = await addAsUpload(D.garance, D.garance, [att({ url: 'https://example.com/pods.png' })]), notHttps = await addAsUpload(D.garance, D.garance, [att({ url: 'http://cdn.discordapp.com/a/b/pods.png' })]);
  check('UP2 no picture, two pictures, a GIF, over 8 MB, or a link not on Discord\'s own servers: each refused with its reason, nothing held',
    content(none) === C.WORDS.uploadNoPicture(false) && content(two) === C.WORDS.uploadOnePicture && content(gif) === C.WORDS.uploadNotPicture && content(big) === C.WORDS.uploadTooBig
    && content(elsewhere) === C.WORDS.uploadNoPicture(false) && content(notHttps) === C.WORDS.uploadNoPicture(false) && (await count('group_discord_uploads')) === 0);
  const open = await addAsUpload(D.garance, D.garance, [att()]);
  const f = body(open) as { type: number; data: { custom_id: string; title: string; components: { type: number; content?: string; label?: string; component?: { type: number; custom_id: string; required?: boolean; options?: { value: string }[]; min_values?: number } }[] } };
  const [held] = await sql<{ id: string; person: string; group_key: string; message_id: string; attachment_url: string; mins: number }[]>`select id, person, group_key, message_id, attachment_url, extract(epoch from expires_at - made_at)::int / 60 as mins from studio.group_discord_uploads`;
  const { UPLOAD_AGREEMENT } = await import('../src/lib/groups/access');
  check('UP3 your own message with one picture: the form opens at once (the agreement in its exact words, who made it, what kind, how, "I agree"), the picture\'s link held 15 minutes',
    f.type === 9 && f.data.custom_id === `${C.UPLOAD_SAVE}${held.id}` && f.data.title === 'Add as upload' && f.data.components.length === 5 && f.data.components[0].type === 10 && f.data.components[0].content!.includes(`"${UPLOAD_AGREEMENT}"`)
    && f.data.components.slice(1).every((c) => c.type === 18) && f.data.components[2].component!.options!.map((o) => o.value).join() === 'ai,hand,photo,code,other'
    && f.data.components[4].component!.type === 22 && f.data.components[4].component!.required === true && f.data.components[4].component!.min_values === 1
    && Number(held.person) === GARANCE && held.group_key === 'ep1' && held.message_id === '1700000000000000011' && held.attachment_url === CDN && held.mins === 15 && fetched.length === 0);
  const id = `${C.UPLOAD_SAVE}${held.id}`;
  const noAgree = await form(D.garance, id, { made_by: 'Garance', kind: ['ai'], agree: [] }), noMaker = await form(D.garance, id, { made_by: '  ', kind: ['ai'], agree: ['agree'] });
  const notHis = await form(D.nate, id, { made_by: 'Nate', kind: ['ai'], agree: ['agree'] });
  check('UP4 sent back without agreeing, without who made it, or by another member: refused, the picture still held for its owner',
    content(noAgree) === C.WORDS.uploadNeedsAgreement && content(noMaker) === C.WORDS.uploadNeedsMaker && content(notHis) === C.WORDS.uploadGone && (await count('group_discord_uploads', 'used_at is null')) === 1);
  got.length = 0;
  const ok = await form(D.garance, id, { made_by: 'Garance', kind: ['ai'], how: 'Midjourney v7, "a pod facing out"', agree: ['agree'] });
  check('UP5 agreed and saying who made it: "thinking", privately, then the copy', JSON.stringify(body(ok)) === '{"type":5,"data":{"flags":64}}' && typeof ok.later === 'function');
  await ok.later!();
  const [u] = await sql<{ id: string; uploaded_by: string; agreement: string; recipe: Record<string, unknown>; recipe_complete: boolean; media_key: string; sha256: string }[]>`select id, uploaded_by, agreement, recipe, recipe_complete, media_key, sha256 from studio.group_uploads order by id desc limit 1`;
  const [after] = await sql<{ used_at: Date | null; upload_id: string | null; attachment_url: string | null }[]>`select used_at, upload_id, attachment_url from studio.group_discord_uploads where id = ${held.id}`;
  const edit = got.find((x) => x.method === 'PATCH');
  const said = edit ? (JSON.parse(edit.body.toString()) as { content: string }).content : '';
  const stored = readFileSync(path.join(STORE, 'public', u.media_key));
  const meta = await sharp(stored).metadata();
  check('UP6 the picture is copied from Discord at once and becomes Garance\'s Upload, with the agreement\'s exact words and the form\'s recipe (unfinished: "Recipe incomplete")',
    (await count('group_uploads')) === uploadsBefore + 1 && Number(u.uploaded_by) === GARANCE && u.agreement === UPLOAD_AGREEMENT && u.recipe.made_by === 'Garance' && u.recipe.kind === 'ai'
    && u.recipe.anything_else === 'Midjourney v7, "a pod facing out"' && u.recipe_complete === false && fetched.length === 1 && fetched[0] === CDN);
  check('UP7 kept as the site keeps every Upload: re-saved without its metadata, on the readers\' picture store', /^groups\/uploads\/ep1\/[0-9a-f]{32}\.png$/.test(u.media_key) && !meta.exif && meta.width === 120);
  check('UP8 the held link is used, linked to the Upload and cleared; the reply says where it is and that its recipe is incomplete',
    !!after.used_at && Number(after.upload_id) === Number(u.id) && after.attachment_url === null && said === C.WORDS.uploaded(`https://snowmoon.party/groups/ep1/upload/${u.id}`, false) && /Recipe incomplete/.test(said));
  const twice = await form(D.garance, id, { made_by: 'Garance', kind: ['ai'], agree: ['agree'] });
  check('UP9 the same form sent again: refused (single use), nothing new', content(twice) === C.WORDS.uploadGone && (await count('group_uploads')) === uploadsBefore + 1);
  // A copy that fails: said so, the link cleared, nothing made.
  const open2 = await addAsUpload(D.garance, D.garance, [att()]);
  const id2 = (body(open2) as { data: { custom_id: string } }).data.custom_id;
  cdnStatus = 404; got.length = 0;
  const bad = await form(D.garance, id2, { made_by: 'Garance', kind: ['hand'], agree: ['agree'] });
  await bad.later!();
  cdnStatus = 200;
  const [b2] = await sql<{ attachment_url: string | null; upload_id: string | null }[]>`select attachment_url, upload_id from studio.group_discord_uploads where id = ${Number(id2.slice(C.UPLOAD_SAVE.length))}`;
  check('UP10 a copy that fails: said so, the link cleared, no Upload', b2.attachment_url === null && b2.upload_id === null && (await count('group_uploads')) === uploadsBefore + 1
    && (JSON.parse(got.find((x) => x.method === 'PATCH')!.body.toString()) as { content: string }).content === C.WORDS.uploadFailed);
  // Too late: the form was open more than 15 minutes.
  const open3 = await addAsUpload(D.garance, D.garance, [att()]);
  const id3 = (body(open3) as { data: { custom_id: string } }).data.custom_id;
  await sql`reset role`;
  await sql`update studio.group_discord_uploads set made_at = now() - interval '20 minutes', expires_at = now() - interval '5 minutes' where id = ${Number(id3.slice(C.UPLOAD_SAVE.length))}`;
  await sql`set role studio_writer`;
  const late = await form(D.garance, id3, { made_by: 'Garance', kind: ['hand'], agree: ['agree'] });
  check('UP11 after 15 minutes: refused, use it again', content(late) === C.WORDS.uploadGone);
  // Uploads off, or a member of two groups outside a linked thread.
  (WORKING_GROUPS as { uploads: boolean }).uploads = false;
  const off = await addAsUpload(D.garance, D.garance, [att()]);
  (WORKING_GROUPS as { uploads: boolean }).uploads = true;
  const other = WORKING_GROUPS.groups.find((g) => g.key === 'other') as unknown as { members: number[] };
  other.members.push(GARANCE);
  const which = await addAsUpload(D.garance, D.garance, [att()], LOOSE);
  other.members.pop();
  check('UP12 while uploads are off: refused with the reason; a member of two groups outside a linked thread is asked to use one', content(off) === 'Uploads are off for now.' && content(which) === C.WORDS.uploadWhichGroup);
  // The fallback /upload: refused while its switch is off; on, the same form from the attachment option.
  const slash = (who: string) => call({ ...base(who, THREAD), type: 2, data: { name: 'upload', type: 1, options: [{ name: 'picture', value: '1600000000000000009' }], resolved: { attachments: { '1600000000000000009': att({ id: '1600000000000000009' }) } } } });
  const fbOff = await slash(D.garance);
  (WORKING_GROUPS as { discordUploadCommand: boolean }).discordUploadCommand = true;
  const fbOn = await slash(D.garance);
  const regOn = C.commandsToRegister().map((c) => c.name);
  (WORKING_GROUPS as { discordUploadCommand: boolean }).discordUploadCommand = false;
  check('UP13 /upload: off, refused and not registered; on, it opens the same form from the picture option, and registering adds it',
    content(fbOff) === C.WORDS.gone && (body(fbOn) as { type: number; data?: { custom_id?: string } }).type === 9 && /^wg:upload:\d+$/.test((body(fbOn) as { data: { custom_id: string } }).data.custom_id)
    && !C.commandsToRegister().some((c) => c.name === 'upload') && regOn.includes('upload'));
  check('UP14 the "Add as upload" link from Discord is never something else\'s: only the two Discord file servers, over https, without following a redirect',
    /redirect: 'error'/.test(read('src/lib/groups/discord/interactions.ts')) && /new Set\(\['cdn\.discordapp\.com', 'media\.discordapp\.net'\]\)/.test(read('src/lib/groups/discord/interactions.ts')));
  globalThis.fetch = realFetch;
}

// The site shows where a note came from.
{
  const view = await S.itemView(W, 'ep1', f21);
  const notes = view!.thread;
  check('W1 the Shot\'s page marks notes from Discord', notes.some((x) => x.via === 'discord') && notes.length > 0);
  check('W2 the page says "from Discord" beside such a note', /n\.via === 'discord' && <> · \{THREAD_WORDS\.fromDiscord\}<\/>/.test(read('src/components/groups/review-parts.tsx')) && /fromDiscord: 'from Discord'/.test(read('src/lib/groups/review-words.ts')));
}

// Unlinking.
{
  const g = await cmd(D.garance, THREAD2, 'unlink');
  const l = await cmd(D.nate, THREAD2, 'unlink');
  const again = await cmd(D.nate, THREAD2, 'unlink');
  check('U1 only the lead unlinks; then the thread is plain again', content(g) === C.WORDS.notLead && content(l) === C.WORDS.unlinked && content(again) === C.WORDS.notLinkedNothing && (await count('group_discord_threads', `channel_id = '${THREAD2}'`)) === 0);
}

// Registering the commands, beside /xpost.
{
  const cmds = C.COMMANDS as readonly { name: string; contexts: readonly number[]; default_member_permissions?: string }[];
  check('R1 the commands: /note, /notes, /show, /link, /unlink, "Add as note" and "Add as upload" (hidden until Nate allows the groups\' roles), then /connect and /disconnect (anyone in the server); server only',
    cmds.map((c) => c.name).join() === 'note,notes,show,link,unlink,Add as note,Add as upload,connect,disconnect' && cmds.every((c) => JSON.stringify(c.contexts) === '[0]')
    && cmds.slice(0, 7).every((c) => c.default_member_permissions === '0') && cmds.slice(7).every((c) => c.default_member_permissions === undefined));
  got.length = 0;
  const r = await API.upsertCommands(env, C.COMMANDS);
  check('R2 each is added or updated one by one with the bot token (never the bulk overwrite that would remove /xpost)', r.ok && got.length === C.COMMANDS.length && got.every((x) => x.method === 'POST' && x.url === `/applications/${APP}/guilds/${GUILD}/commands` && x.headers.authorization === 'Bot test-bot-token'));
  const route = await import('../src/app/api/groups/discord/commands/route');
  const req = (fid: number | null) => new Request('http://localhost/api/groups/discord/commands', { method: 'POST', headers: fid ? { authorization: `Bearer ${signFarcasterSession(fid)}` } : {} });
  Object.assign(process.env, { DISCORD_APPLICATION_ID: APP, DISCORD_GUILD_ID: GUILD, DISCORD_BOT_TOKEN: 'test-bot-token', DISCORD_API_URL: STUB });
  const out = await route.POST(req(null)), gar = await route.POST(req(GARANCE));
  got.length = 0;
  const ok = await route.POST(req(NATE));
  check('R3 the register route: signed out 401, a member who isn\'t the owner 404, the owner registers all nine (not /upload while its switch is off)', out.status === 401 && gar.status === 404 && ok.status === 200 && got.length === 9);
  (WORKING_GROUPS as { discord: boolean }).discord = false;
  const off = await route.POST(req(NATE));
  const groups = await import('../src/app/api/groups/route');
  const listOff = (await (await groups.GET(new Request('http://localhost/api/groups', { headers: { authorization: `Bearer ${signFarcasterSession(NATE)}` } }))).json()) as { discordRegister?: boolean };
  (WORKING_GROUPS as { discord: boolean }).discord = true;
  const listOn = (await (await groups.GET(new Request('http://localhost/api/groups', { headers: { authorization: `Bearer ${signFarcasterSession(NATE)}` } }))).json()) as { discordRegister?: boolean };
  const listG = (await (await groups.GET(new Request('http://localhost/api/groups', { headers: { authorization: `Bearer ${signFarcasterSession(GARANCE)}` } }))).json()) as { discordRegister?: boolean };
  check('R4 while off, registering is 404 and /groups shows no button; on, only the owner sees it', off.status === 404 && listOff.discordRegister === undefined && listOn.discordRegister === true && listG.discordRegister === undefined);
  for (const k of ['DISCORD_APPLICATION_ID', 'DISCORD_GUILD_ID', 'DISCORD_BOT_TOKEN', 'DISCORD_API_URL']) delete process.env[k];
}

// P4a: the route's checked exemption, and its rules proven on planted faults.
{
  const route = { file: 'src/app/api/discord/interactions/route.ts', src: read('src/app/api/discord/interactions/route.ts') };
  const real = (f: string) => read(f);
  check('P1 P4a passes the Discord route as a checked exemption, and the register route by its sign-in', p4aProblems([route, { file: 'src/app/api/groups/discord/commands/route.ts', src: read('src/app/api/groups/discord/commands/route.ts') }], real).length === 0, p4aProblems([route], real).join('; '));
  const handler = read('src/lib/groups/discord/interactions.ts');
  const plant = (f: string, s: string) => (x: string) => (x === f ? s : read(x));
  proof('a route that imports more than the handler', discordRouteProblems({ ...route, src: route.src.replace("import { db } from '~/lib/db';", "import { db } from '~/lib/db';\nimport { addNote } from '~/lib/groups/store';") }, real).length > 0);
  proof('a route that reads the database itself', discordRouteProblems({ ...route, src: route.src.replace('const raw = await request.text();', 'const raw = await request.text(); await db()!`select 1`;') }, real).length > 0);
  proof('a handler without the signature check', discordRouteProblems(route, plant('src/lib/groups/discord/interactions.ts', handler.replace(/if \(!verifyDiscord[^\n]*\n/, ''))).length > 0);
  proof('a handler that parses before the signature check', discordRouteProblems(route, plant('src/lib/groups/discord/interactions.ts', handler.replace("if (!WORKING_GROUPS.discord) return json({ error: 'Not found' }, 404);", "if (!WORKING_GROUPS.discord) return json({ error: 'Not found' }, 404);\n  JSON.parse(raw);"))).length > 0);
  proof('a handler that lets any Discord account in', discordRouteProblems(route, plant('src/lib/groups/discord/interactions.ts', handler.replace('if (person === null || !mine.length) return ', 'if (false) return '))).length > 0);
  proof('a handler that reads the database before the member check', discordRouteProblems(route, plant('src/lib/groups/discord/interactions.ts', handler.replace('    const person = await personForDiscord(sql, userId);', '    await sql`select 1`;\n    const person = await personForDiscord(sql, userId);'))).length > 0);
  proof('a handler that finds the person some other way than their own connection', discordRouteProblems(route, plant('src/lib/groups/discord/interactions.ts', handler.replace('const person = await personForDiscord(sql, userId);', 'const person = Number(i.data?.options?.[0]?.value ?? 0) || null;'))).length > 0);
  proof('/connect or /disconnect that reaches more than the caller\'s own connection', discordRouteProblems(route, plant('src/lib/groups/discord/interactions.ts', handler.replace('  const person = await disconnectDiscord(sql, userId);', '  await sql`delete from studio.group_notes`;\n  const person = await disconnectDiscord(sql, userId);'))).length > 0);
  proof('/connect for someone else\'s Discord account', discordRouteProblems(route, plant('src/lib/groups/discord/interactions.ts', handler.replace('useConnectCode(sql, userId, typed)', "useConnectCode(sql, String(i.data?.options?.find((o) => o.name === 'who')?.value), typed)"))).length > 0);
  proof('a connections store that can publish', discordRouteProblems(route, plant('src/lib/discord/connections.ts', read('src/lib/discord/connections.ts') + "\nconst x = 'publish';\n")).length > 0);
  proof('a store that can publish', discordRouteProblems(route, plant('src/lib/groups/discord/store.ts', read('src/lib/groups/discord/store.ts') + "\nconst x = 'publish';\n")).length > 0);
  // The handler itself: a real unsigned request never reaches the database (no connection at all here).
  const raw = JSON.stringify({ ...base(D.nate, THREAD), type: 2, data: { name: 'note', type: 1, options: [{ name: 'text', value: 'unsigned' }] } });
  check('P2 an unsigned request is refused before the database is touched', (await H.handleInteraction(raw, new Headers(), { sql: null, env })).status === 401 && (await count('group_notes', `body = 'unsigned'`)) === 0);
}

// The shared endpoint (one Discord app with X posts, PR #246): the dispatcher checks the signature, answers the ping,
// and hands each request to the handler that knows it.
{
  const DSP = await import('../src/lib/discord/interactions');
  const { X_POSTS } = await import('../src/lib/config');
  const xenv = { ...(await import('../src/lib/x-posts/apis')).xEnv({} as NodeJS.ProcessEnv), publicKey: PUB, guildId: GUILD, roleId: '1800000000000000001', discordApi: STUB };
  const via = async (i: object, h?: Headers) => { const raw = JSON.stringify(i); return DSP.handleInteraction(raw, h ?? signed(raw), { sql: sql as never, groupsEnv: env, xPostsEnv: xenv }); };
  const g = await via({ ...base(D.nate, THREAD), type: 2, data: { name: 'notes', type: 1 } });
  check('D1 through the shared endpoint, a working group command reaches the groups\' handler', ephemeral(g) && /Asks waiting, F21/.test(content(g)));
  const btn = await via({ ...base(D.garance, THREAD), type: 3, data: { custom_id: `${C.ASK}${v1}` } });
  check('D2 a "wg:" button reaches the groups\' handler', body(btn).type === 9);
  const xp = await via({ ...base(D.nate, THREAD), type: 2, data: { name: 'xpost', type: 1, options: [{ name: 'text', value: 'hello' }] } });
  check('D3 anything else (here /xpost) reaches X posts\' handler, with its own checks (the team role)', ephemeral(xp) && /X posts team/.test(content(xp)));
  const ping = JSON.stringify({ type: 1 });
  check('D4 Discord\'s ping is answered while either switch is on', JSON.stringify((await DSP.handleInteraction(ping, signed(ping), { sql: sql as never, groupsEnv: env, xPostsEnv: xenv })).body) === '{"type":1}');
  const raw = JSON.stringify({ ...base(D.nate, THREAD), type: 2, data: { name: 'notes', type: 1 } });
  check('D5 an unsigned request is refused by the dispatcher before anything is read', (await DSP.handleInteraction(raw, new Headers(), { sql: null, groupsEnv: env, xPostsEnv: xenv })).status === 401);
  const sw = X_POSTS as unknown as { cards: boolean };
  const cards = sw.cards;
  (WORKING_GROUPS as { discord: boolean }).discord = false; sw.cards = false;
  check('D6 both switches off: 404', (await DSP.handleInteraction(ping, signed(ping), { sql: sql as never, groupsEnv: env, xPostsEnv: xenv })).status === 404);
  (WORKING_GROUPS as { discord: boolean }).discord = true; sw.cards = cards;
  const route = { file: 'src/app/api/discord/interactions/route.ts', src: read('src/app/api/discord/interactions/route.ts') };
  const dsp = read('src/lib/discord/interactions.ts');
  const plant = (f: string, s2: string) => (x: string) => (x === f ? s2 : read(x));
  proof('a dispatcher without the signature check', discordRouteProblems(route, plant('src/lib/discord/interactions.ts', dsp.replace(/  if \(!verifyDiscord\([^\n]*\n/, ''))).length > 0);
  proof('a dispatcher that parses before the signature check', discordRouteProblems(route, plant('src/lib/discord/interactions.ts', dsp.replace("  if (!WORKING_GROUPS.discord && !X_POSTS.cards)", "  JSON.parse(raw);\n  if (!WORKING_GROUPS.discord && !X_POSTS.cards)"))).length > 0);
  proof('a dispatcher that reads the database', discordRouteProblems(route, plant('src/lib/discord/interactions.ts', dsp.replace("  let i: unknown;", "  await deps.sql!`select 1`;\n  let i: unknown;"))).length > 0);
  proof('a route that skips the dispatcher for one handler', discordRouteProblems({ ...route, src: route.src.replace("import { handleInteraction } from '~/lib/discord/interactions';", "import { handleInteraction } from '~/lib/x-posts/interactions';") }, read).length > 0);
}

check('X1 the legal lines are drafted for the release that turns it on, not in the live pages', /Discord/.test(read('docs/legal/working-groups-discord-draft.md')) && !/Discord/.test(read('src/lib/legal.ts').replace(/\/\/.*$/gm, '')));

await sql.end({ timeout: 2 }).catch(() => {});
await server.stop();
await pg.close();
stub.close();
if (STORE.startsWith(os.tmpdir()) && path.basename(STORE).startsWith('groups-discord-test-')) rmSync(STORE, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.log(`  - ${f}`); process.exit(1); }
process.exit(0);
