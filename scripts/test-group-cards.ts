/**
 * A Design's or a Study's written card (Nate, 2026-12-15; supabase/migrations/0068_group_cards.sql,
 * src/lib/groups/cards.ts). No network, no production database: an in-memory Postgres (PGlite) with every numbered
 * migration before it, then 0068_group_cards.sql part by part, the site reading it as studio_writer. Fails (exit 1) on any problem;
 * rules are proven on planted faults ("proof: …").
 *
 *   npm run test:group-cards
 *
 * - The migration: who runs it; numbered at merge and applied; A is B word for word, then the check of every note, and shows
 *   the count; B applies twice; C passes and keeps nothing; C and A's check fail on planted faults.
 * - Book passages: real block ids only, checked against the book; the quote shown is the book's committed text, word for
 *   word; typed book words (8 in a row) refused.
 * - Limits, in the site and in the database; links https only, never fetched.
 * - Versions never overwritten; who wrote each part; agents' words DRAFT; removal by the writer or the lead, and what
 *   is left.
 * - Notes on a card apart from the picture's; group_read_notes marks them; answers.
 * - Access: members only (signed out 401, others 404), agent credentials refused on the members' routes, the card tool
 *   lead's agent only, nothing on a Review link. No Run, hold or cost; no picture changed.
 * - The Privacy lines, and Terms unchanged.
 */
import path from 'node:path';
import os from 'node:os';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { gatePglite } from './lib/pglite-gate';
import { agentToolProblems } from './lib/p4a';

process.env.IMAGES_TICKET_SECRET ||= 'test-secret-'.padEnd(48, 'x');
process.env.FARCASTER_API_URL = 'http://127.0.0.1:9';
delete process.env.AI_GATEWAY_API_KEY;
delete process.env.VERCEL;
process.env.GROUPS_TEST_STORE = mkdtempSync(path.join(os.tmpdir(), 'group-cards-test-'));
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
let settle = async () => {};
const throws = async (f: () => Promise<unknown>, re?: RegExp) => {
  try { await f(); return false; } catch (e) { await settle(); return re ? re.test(String((e as Error).message)) : true; }
};
const errorOf = async (f: () => Promise<unknown>) => { try { await f(); return ''; } catch (e) { await settle(); return String((e as Error).message); } };

// --- The migration file -------------------------------------------------------------------------------------------
const FILE = 'supabase/migrations/0068_group_cards.sql';
const text = read(FILE);
const at = (h: string) => text.indexOf(`\n-- ${h}`);
const between = (a: string, b: string | null) => text.slice(text.indexOf('\n', at(a) + 1) + 1, b ? at(b) : text.length);
const strip = (s: string) => s.replace(/^\s*--[^\n]*$/gm, '').trim();
const dry = strip(between('A. DRY RUN', 'B. MIGRATION'));
const mig = strip(between('B. MIGRATION', 'C. READ-BACK'));
const readBack = strip(between('C. READ-BACK', null));
const migTx = mig.slice(0, mig.indexOf('\ncommit;') + '\ncommit;'.length); // B's transaction, before its read-only row
const body = migTx.slice('begin;'.length, -'commit;'.length).trim();
check('M1 the file says who runs it (postgres, in the Supabase SQL Editor), that the owner applied it, and needs 0060', /MUST RUN AS postgres/.test(text) && /Supabase SQL Editor/.test(text) && /APPLIED by the\s+-- owner in production on 2026-12-17/.test(text) && !/NOT APPLIED/.test(text) && /Requires 0060_working_groups\.sql/.test(text));
check('M2 numbered at merge, 0068, after main\'s 0067, and the only 0068 and the only cards migration', path.basename(FILE) === '0068_group_cards.sql' && readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.startsWith('0068_')).length === 1 && readdirSync(path.join(ROOT, 'supabase/migrations')).includes('0067_part_b_publications.sql') && readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /group_cards/.test(f)).length === 1 && /Numbered at merge,\s+-- 2026-12-17/.test(text));
check('M3 A is B word for word, then the check of every note, then rollback, then one row: the notes checked', dry.startsWith(migTx.slice(0, -'commit;'.length).trimEnd()) && body.length > 5000 && /DRY RUN FAILED: % of % notes are not about exactly one thing/.test(dry)
  && /rollback;\s*select count\(\*\) as notes_checked_each_about_exactly_one_thing from studio\.group_notes;$/.test(dry));
check('M4 B is one transaction ending in commit, then one read-only row; C is a rolled-back read-back, then one row READ-BACK PASSED; with a realistic insert and a delete, setting no role', mig.startsWith('begin;') && /\ncommit;\s*select \(select count\(\*\) from information_schema\.tables[\s\S]*as notes_about_one_thing;$/.test(mig) && !/\b(insert|update|delete)\b/i.test(mig.slice(migTx.length))
  && readBack.startsWith('begin;') && /\nrollback;\s*select 'READ-BACK PASSED' as read_back;$/.test(readBack) && /insert into studio\.group_notes \(card_version_id/.test(readBack) && /delete from studio\.group_notes/.test(readBack) && !/set role/i.test(readBack));

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f < path.basename(FILE)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
// Notes already there before the migration, as in production: three on a picture.
await pg.exec(`do $$ declare b bigint; i bigint; v record; begin
  insert into studio.group_boards (group_key, kind, title, created_by) values ('ep1', 'study', 'Before cards', 6786) returning id into b;
  insert into studio.group_items (board_id, board_kind, kind, label, created_by) values (b, 'study', 'design', 'Old design', 6786) returning id into i;
  select * into v from studio.group_add_version(i, null, null, 'code', 'groups/versions/ep1/${'e'.repeat(32)}.png', '${'e'.repeat(64)}', 10, 10, '{"code": "x", "commit": "y", "inputs": {}}', 0, 6786, null, null, '[]', null);
  insert into studio.group_notes (version_id, person, body, kind) values (v.id, 6786, 'one', 'note'), (v.id, 193912, 'two', 'change'), (v.id, 193912, 'three', 'question');
end $$;`);
const snapshot = async () => {
  const q = async (s: string) => JSON.stringify((await pg.query(s)).rows);
  return [
    await q(`select column_name, is_nullable from information_schema.columns where table_schema = 'studio' and table_name = 'group_notes' order by 1`),
    await q(`select count(*) from information_schema.tables where table_schema = 'studio'`),
    await q(`select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'studio' and proname like 'group\\_%' order by 1`),
    await q(`select conname from pg_constraint where conrelid = 'studio.group_notes'::regclass order by 1`),
  ].join('\n');
};
const before = await snapshot();
const dryOut = await pg.exec(dry);
check('M5 the dry run leaves everything as it was', (await snapshot()) === before);
check('M6 the dry run ends showing the count of notes it checked (3 here)', JSON.stringify(dryOut[dryOut.length - 1].rows) === '[{"notes_checked_each_about_exactly_one_thing":3}]', JSON.stringify(dryOut[dryOut.length - 1].rows));
const bOut = await pg.exec(mig);
check('M7 B applies twice', !(await throws(() => pg.exec(mig))));
check('M7b B ends showing one row: 2 card tables, 6 card functions, and the notes, every one about exactly one thing', JSON.stringify(bOut[bOut.length - 1].rows) === '[{"card_tables":2,"card_functions":6,"notes":3,"notes_about_one_thing":3}]', JSON.stringify(bOut[bOut.length - 1].rows));
check('M8 every note already there is about exactly one thing, and version_id may now be empty', (await pg.query<{ n: number }>(`select count(*)::int as n from studio.group_notes where num_nonnulls(version_id, card_version_id) = 1`)).rows[0].n === 3
  && (await pg.query<{ x: string }>(`select is_nullable as x from information_schema.columns where table_schema = 'studio' and table_name = 'group_notes' and column_name = 'version_id'`)).rows[0].x === 'YES');
const counts = async () => JSON.stringify((await pg.query(`select (select count(*) from studio.group_card_versions) as c, (select count(*) from studio.group_boards) as b, (select count(*) from studio.group_notes) as n`)).rows);
const keep0 = await counts();
const cOut = await pg.exec(readBack);
check('M9 C passes and ends showing one row: READ-BACK PASSED', JSON.stringify(cOut[cOut.length - 1].rows) === '[{"read_back":"READ-BACK PASSED"}]', JSON.stringify(cOut[cOut.length - 1].rows));
check('M10 C keeps nothing', (await counts()) === keep0);
{
  const fails = async (label: string, plant: string, undo: string) => {
    await pg.exec(plant);
    proof(label, await throws(() => pg.exec(readBack), /READ-BACK FAILED|violates|permission/));
    await pg.exec('rollback').catch(() => {});
    await pg.exec(undo);
  };
  await fails('C fails when studio_writer can insert card Versions itself', `grant insert on studio.group_card_versions to studio_writer`, `revoke insert on studio.group_card_versions from studio_writer`);
  await fails('C fails when row-level security is off on the card Versions', `alter table studio.group_card_versions disable row level security`, `alter table studio.group_card_versions enable row level security`);
  await fails('C fails when a note may be about both a picture and a card', `alter table studio.group_notes drop constraint group_notes_about_one`, mig);
  const lax = mig.match(/create or replace function studio\.group_remove_card_version[\s\S]*?end \$fn\$;/)![0].replace("update studio.group_card_versions cv set plausible = null, plausible_link = null where cv.plausible_from = p_card;", '');
  await fails('C fails when removing a Version leaves its words in a later Version that kept them', lax, mig);
  const lax2 = mig.match(/create or replace function studio\.group_remove_card_version[\s\S]*?end \$fn\$;/)![0].replace("if c.person <> p_by and not coalesce(p_lead, false) then return 'not_yours'; end if;", '');
  await fails('C fails when another member can remove a Version', lax2, mig);
  check('M11 C passes again with the real functions', !(await throws(() => pg.exec(readBack))));
  // A's check of every note: a note about nothing (planted, past the rule) stops it with the count.
  await pg.exec(`alter table studio.group_notes drop constraint group_notes_about_one`);
  await pg.exec(`insert into studio.group_notes (person, body, kind) values (6786, 'about nothing', 'note')`);
  const check1 = dry.match(/do \$\$\ndeclare total bigint; one bigint;[\s\S]*?end \$\$;/)![0];
  proof('A\'s check stops on a note that is about nothing, saying how many', await throws(() => pg.exec(check1), /DRY RUN FAILED: 1 of 4 notes/));
  await pg.exec(`delete from studio.group_notes where body = 'about nothing'`);
  await pg.exec(mig);
}

// --- The site, as studio_writer -----------------------------------------------------------------------------------
const gate = gatePglite(pg);
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
process.env.STUDIO_DATABASE_URL = `postgres://studio_writer@127.0.0.1:${(server as unknown as { port: number }).port}/postgres`;
const { db } = await import('../src/lib/db');
const sql = db()!;
await sql`set role studio_writer`;
settle = async () => { for (let k = 0; k < 3; k++) if ((await sql`select 1 as x`).length === 1) return; };
const { WORKING_GROUPS } = await import('../src/lib/config');
const S = await import('../src/lib/groups/store');
const C = await import('../src/lib/groups/cards');
const F = await import('../src/lib/groups/files');
const { loadChapter, chapterNumbers } = await import('../src/lib/book');
const { blockText } = await import('../src/lib/book-search');
const { GROUP_TOOLS } = await import('../src/lib/agents/groups');
const { signFarcasterSession } = await import('../src/lib/farcaster-session');
const NATE = 6786, GARANCE = 193912, STRANGER = 4242;
const W = sql as unknown as Parameters<typeof S.overview>[0];
check('W1 the site runs as studio_writer here, not a superuser', (await sql<{ u: string; su: boolean }[]>`select current_user as u, (select rolsuper from pg_roles where rolname = current_user) as su`).map((r) => `${r.u} ${r.su}`).join() === 'studio_writer false');
await sql`reset role`;
const [agentRow] = await sql<{ id: string }[]>`insert into studio.agents (person, route, name, scopes, expires_at, spend_cap_usd) values (${NATE}, 'key', 'Claude', '{read,drafts}', now() + interval '1 day', 1) returning id`;
const [gAgentRow] = await sql<{ id: string }[]>`insert into studio.agents (person, route, name, scopes, expires_at, spend_cap_usd) values (${GARANCE}, 'key', 'Helper', '{read,drafts}', now() + interval '1 day', 1) returning id`;
await sql`set role studio_writer`;
const agent = (person: number) => ({ id: person === NATE ? agentRow.id : gAgentRow.id, person, route: 'key' as const, name: person === NATE ? 'Claude' : 'Helper', scopes: ['read', 'drafts'] as never[], clientId: null, address: null }) as unknown as Parameters<(typeof GROUP_TOOLS)[number]['run']>[0];
const tool = (n: string) => GROUP_TOOLS.find((t) => t.name === n)!;
const L = WORKING_GROUPS.cards;

// --- Book passages --------------------------------------------------------------------------------------------------
{
  const firstLast: string[] = [];
  let quotesOk = true, count = 0;
  for (const c of chapterNumbers()) {
    const withWords = loadChapter(c)!.blocks.filter((b) => ['paragraph', 'quote', 'screen', 'heading', 'dateline'].includes(b.kind) && blockText(b).trim());
    for (const b of [withWords[0], withWords[withWords.length - 1]]) {
      const cite = `c${c}-b${b.idx}`;
      const p = C.parsePassage(cite);
      if (typeof p === 'string') firstLast.push(p);
      const q = C.passageQuote(cite);
      if (q.length !== 1 || q[0].text !== blockText(b).trim()) quotesOk = false;
      count++;
    }
  }
  check(`B1 every chapter's first and last block with words is accepted (${count} blocks)`, firstLast.length === 0 && count === 64, firstLast.join('; '));
  check('B2 each quote is the block\'s words as the book shows them', quotesOk);
  // Word for word against the committed file itself: paragraphs with no markup are shown exactly as stored.
  const raw = JSON.parse(read('content/snowmoon/text/chapter-4.json')) as { blocks: { idx: number; kind: string; content: string }[] };
  const plain = raw.blocks.filter((b) => b.kind === 'paragraph' && !/[*\\<>`_[\]]/.test(b.content)).slice(0, 25);
  check(`B3 the quote shown is the committed text, word for word (${plain.length} plain paragraphs of chapter 4)`, plain.length >= 10 && plain.every((b) => C.passageQuote(`c4-b${b.idx}`)[0]?.text === b.content.trim()));
  const range = C.parsePassage('c4-b110-b114');
  check('B4 a hyphen for the dash is read as a range, written with the dash; its quote is the five blocks in order', typeof range !== 'string' && range.cite === 'c4-b110–b114' && C.passageQuote('c4-b110–b114').map((b) => b.id).join() === 'c4-b110,c4-b111,c4-b112,c4-b113,c4-b114');
  const brk = (() => { for (const c of chapterNumbers()) { const b = loadChapter(c)!.blocks.find((x) => x.kind === 'break'); if (b) return `c${c}-b${b.idx}`; } return ''; })();
  const refused: [string, RegExp][] = [['c99-b1', /no chapter 99/], ['c4-b9999', /no block 9999/], ['c4b113', /isn't a block id/], ['chapter 4', /isn't a block id/], ['c4-b110–c5-b2', /inside one chapter/],
    ['c4-b110–b115', /at most 5 blocks/], ['c4-b114–b110', /before the first/], [brk, /has no words/], ['', /isn't a block id/]];
  const bad = refused.filter(([cite, re]) => { const p = C.parsePassage(cite); return typeof p !== 'string' || !re.test(p); });
  check('B5 refused: an unknown chapter or block, a bad form, a range across chapters, over five blocks, backwards, a break with no words', brk !== '' && bad.length === 0, bad.map((x) => x[0]).join(', '));
  // Typed book words.
  // Words as the check counts them: "unusual-looking" is two, "Dza's" is one.
  const words = blockText(loadChapter(4)!.blocks[113]).toLowerCase().replace(/[’‘']/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
  const eight = words.slice(3, 11).join(' '), seven = words.slice(3, 10).join(' ');
  const hit = C.bookRunIn(`In the cold open, ${eight}, as Zei plans.`);
  check('B6 eight of the book\'s words in a row are found, with their block; seven are not', hit?.block === 'c4-b113' && C.bookRunIn(`In the cold open, ${seven}, as Zei plans.`) === null, JSON.stringify(hit));
  check('B7 the same eight words with other punctuation and capitals are still found', C.bookRunIn(eight.toUpperCase().replace(/ /g, ' — ')) !== null);
  check('B8 the card\'s own words pass', C.bookRunIn('A pocket lens for reading symbols at a distance; the forms here are this edition\'s.') === null);
  proof('B6 catches a typed quote inside a longer text', C.bookRunIn(`notes: ${words.slice(0, 20).join(' ')} and more`) !== null);
}

// --- Limits and links -----------------------------------------------------------------------------------------------
const study = await S.createBoard(W, 'ep1', 'study', 'Items and tech', NATE);
const l1 = await S.createItem(W, 'ep1', study, 'L1-lens-forms', NATE);
const s3 = await S.createItem(W, 'ep1', study, 'S3-rings-medallions-beads', NATE);
const p10 = await S.createItem(W, 'ep1', study, 'P10-lens-in-use', NATE);
const scene = await S.createBoard(W, 'ep1', 'scene', 'Cold open', NATE);
const shot = await S.createItem(W, 'ep1', scene, 'K1 Wide', NATE);
const otherStudy = await S.createBoard(W, 'other', 'study', 'Their study', 4243);
const otherDesign = await S.createItem(W, 'other', otherStudy, 'Theirs', 4243);
const DOC = 'https://docs.google.com/document/d/1kAS6Bhf91rb/edit#heading=h.x';
{
  const ok = (k: 'design' | 'study', a: Record<string, unknown>) => { try { C.checkCard(k, a); return true; } catch { return false; } };
  const msg = (k: 'design' | 'study', a: Record<string, unknown>) => { try { C.checkCard(k, a); return ''; } catch (e) { return (e as Error).message; } };
  const x = (n: number) => 'x'.repeat(n);
  check(`L1 Why it's plausible and How the story uses it: ${L.plausible} characters pass, ${L.plausible + 1} are refused`, L.plausible === 500 && L.story === 500
    && ok('design', { origin: 'invented', plausible: x(500), story: x(500) }) && /at most 500 characters/.test(msg('design', { origin: 'invented', plausible: x(501) })) && /at most 500 characters/.test(msg('design', { origin: 'invented', story: x(501) })));
  check(`L2 a Study's summary: ${L.summary} characters pass, ${L.summary + 1} are refused, and it needs one`, L.summary === 600 && ok('study', { summary: x(600) }) && !ok('study', { summary: x(601) }) && /needs its summary/.test(msg('study', {})));
  check('L3 passages: 6 pass, 7 are refused; the same one twice is refused', ok('design', { origin: 'book', passages: ['c1-b1', 'c1-b2', 'c1-b3', 'c1-b4', 'c1-b5', 'c1-b6'] })
    && /1 to 6 book passages/.test(msg('design', { origin: 'book', passages: ['c1-b1', 'c1-b2', 'c1-b3', 'c1-b4', 'c1-b5', 'c1-b6', 'c1-b7'] })) && /twice/.test(msg('design', { origin: 'book', passages: ['c1-b1', 'c1-b1'] })));
  check('L4 the three choices: "From the book" and "Builds on the book" need passages; "Invented" takes none; nothing else', /cites 1 to 6/.test(msg('design', { origin: 'book' })) && /cites 1 to 6/.test(msg('design', { origin: 'builds', passages: [] }))
    && /"Invented" cites no book passages/.test(msg('design', { origin: 'invented', passages: ['c4-b113'] })) && /Where it comes from/.test(msg('design', { origin: 'canon' })) && /Where it comes from/.test(msg('design', {})));
  check('L5 a Study\'s card has only its summary; a Design\'s has no summary', /only a summary/.test(msg('study', { summary: 'x', plausible: 'y' })) && /has no summary/.test(msg('design', { origin: 'invented', summary: 'x' })));
  const links: [unknown, boolean][] = [[DOC, true], ['https://example.org', true], ['http://docs.google.com/x', false], ['javascript:alert(1)', false], ['data:text/html,x', false],
    ['https://user:pw@docs.google.com/x', false], ['https://user@docs.google.com/x', false], [`https://docs.google.com/${x(480)}`, false], ['https://localhost/x', false], ['https://docs.google.com/a b', false], ['ftp://x.org/f', false]];
  const wrong = links.filter(([u, good]) => ok('design', { origin: 'invented', plausible: 'a doc', plausibleLink: u }) !== good);
  check('L6 links: https to a named site only; http, javascript:, data:, a name or password, over 500 characters, no dot, spaces refused', wrong.length === 0, wrong.map((w) => String(w[0]).slice(0, 40)).join(', '));
  check('L7 a link goes with its words: one without them is refused, for both parts', /goes with a few words/.test(msg('design', { origin: 'invented', plausibleLink: DOC })) && /goes with a few words/.test(msg('design', { origin: 'invented', storyLink: DOC })));
  const words = blockText(loadChapter(4)!.blocks[113]).split(/\s+/).slice(0, 12).join(' ');
  check('L8 card text with the book\'s words in it is refused, naming the block, in every part', /book's words \(c4-b113\)\. Cite the block instead/.test(msg('design', { origin: 'invented', plausible: words })) && /c4-b113/.test(msg('design', { origin: 'invented', story: words })) && /c4-b113/.test(msg('study', { summary: words })));
  // The database holds the same limits when the site is bypassed (as studio_writer, through the function).
  const viaDb = (over: Record<string, unknown>) => sql`select * from studio.group_add_card_version('ep1', ${s3}, null, null, ${(over.origin as string) ?? 'invented'}, ${(over.passages as string[]) ?? null}, ${(over.shas as string[]) ?? null},
    ${(over.plausible as string) ?? null}, ${(over.link as string) ?? null}, null, null, null, null, ${NATE}, null, null, null, null, null)`;
  check('L9 the database refuses the same: 501 characters, an http link, a passage that isn\'t a block id, "Invented" with passages', await throws(() => viaDb({ plausible: x(501) }), /check constraint/)
    && await throws(() => viaDb({ plausible: 'a', link: 'http://x.example.org/' }), /check constraint/) && await throws(() => viaDb({ origin: 'book', passages: ['chapter 4'], shas: ['a'.repeat(64)] }), /check constraint/)
    && await throws(() => viaDb({ origin: 'invented', passages: ['c4-b113'], shas: ['a'.repeat(64)] }), /check constraint/));
  check('L10 and it takes the limits exactly (500 characters, an https link)', !(await throws(() => viaDb({ plausible: x(500), link: DOC }))));
  await sql`reset role`; await sql`delete from studio.group_card_versions where item_id = ${s3}`; await sql`set role studio_writer`;
}

// --- Writing: Versions, who wrote each part, agents' DRAFT -------------------------------------------------------------
const realFetch = globalThis.fetch;
let fetched: string[] = [];
globalThis.fetch = (async (u: unknown, i?: RequestInit) => { fetched.push(String(u)); return realFetch(u as never, i); }) as typeof fetch;
const money = async () => JSON.stringify(await sql`select (select count(*) from studio.group_runs) as runs, (select count(*) from studio.group_run_holds) as holds, (select count(*) from studio.group_run_calls) as calls,
  (select coalesce(sum(cost_usd), 0) from studio.group_runs) as cost, (select count(*) from studio.group_versions) as versions, (select count(*) from studio.group_picks) as picks`);
const money0 = await money();
const addAsAgent = (args: Record<string, unknown>, who = NATE) => tool('group_add_card').run(agent(who), { group: 'ep1', model: 'Claude (Anthropic, closed model)', asked: 'Write the L1 card from the lens notes.', ...args }) as Promise<Record<string, unknown>>;
const PLAUS = 'Lenses appear on the cases in the book; the forms here are this edition\'s, sized to be read at arm\'s length.';
const a1 = await addAsAgent({ design: l1, origin: 'builds', passages: ['c4-b113'], plausible: PLAUS, plausible_link: DOC, story: 'Zei reads the symbol through it in the cold open.' });
check('V1 group_add_card writes card v1 of L1, labelled DRAFT, private to the group', a1.card === 'card v1' && a1.label === 'DRAFT' && /group only/.test(String(a1.shown)) && String(a1.link).endsWith(`/groups/ep1/item/${l1}`));
const row = async (id: number) => JSON.stringify((await sql`select * from studio.group_card_versions where id = ${id}`)[0]);
const v1row = await row(Number(a1.id));
// Garance writes v2 on the page from v1: keeps "Why it's plausible" and where it comes from, changes the story.
const v2 = await C.addCard(W, 'ep1', { design: l1 }, { origin: 'builds', passages: ['c4-b113'], plausible: PLAUS, plausibleLink: DOC, story: 'Zei and Fin both use it; Fin first.' }, { person: GARANCE }, Number(a1.id));
const [x1, x2] = await Promise.all([
  C.addCard(W, 'ep1', { design: l1 }, { origin: 'book', passages: ['c4-b113', 'c4-b110–b112'], plausible: PLAUS, plausibleLink: DOC, story: 'Zei and Fin both use it; Fin first.' }, { person: NATE }, v2.id),
  C.addCard(W, 'ep1', { design: l1 }, { origin: 'invented', story: 'A pocket lens.' }, { person: GARANCE }, v2.id),
]);
check('V2 Versions are numbered 1, 2, 3, 4, also when two are written at the same moment', v2.n === 2 && [x1.n, x2.n].sort().join() === '3,4');
check('V3 a new Version never changes an old one: v1 is byte for byte as written', (await row(Number(a1.id))) === v1row);
const card = await C.cardOf(W, 'ep1', { design: l1 });
const cv = (n: number) => card.versions.find((v) => v.n === n)!;
check('V4 v1 says who wrote it: the agent, its name, the model it named, what it was asked; DRAFT', cv(1).by.agent?.name === 'Claude' && cv(1).by.agent?.model === 'Claude (Anthropic, closed model)' && cv(1).by.agent?.asked === 'Write the L1 card from the lens notes.' && cv(1).by.person === NATE && cv(1).draft);
check('V5 v2, Garance\'s: the parts she kept stay the agent\'s (DRAFT, written in v1); the story she changed is hers', cv(2).by.agent === null && cv(2).by.person === GARANCE && cv(2).plausible?.writtenIn === 1 && cv(2).plausible?.by.agent?.name === 'Claude'
  && cv(2).plausible?.draft === true && cv(2).origin?.writtenIn === 1 && cv(2).story?.writtenIn === 2 && cv(2).story?.by.person === GARANCE && cv(2).story?.draft === false && cv(2).draft === true && cv(2).basedOn === 1);
check('V6 the quotes come from the book: v1 cites c4-b113 with its words; "Builds on the book" says so', cv(1).origin?.kind === 'builds' && cv(1).origin?.label === 'Builds on the book' && cv(1).origin?.passages[0].blocks[0].text === blockText(loadChapter(4)!.blocks[113]).trim() && cv(1).origin?.passages[0].href === '/chapter/4#c4-b113' && cv(1).origin?.passages[0].changed === false);
const a3 = await addAsAgent({ design: l1, origin: 'invented', story: 'A pocket lens.' });
const c3 = (await C.cardOf(W, 'ep1', { design: l1 })).versions[0];
check('V7 an agent\'s Version starts from the newest: a part it sends unchanged keeps its writer (Garance\'s story stays hers)', a3.card === 'card v5' && c3.basedOn === 4 && c3.story?.by.person === GARANCE && c3.story?.writtenIn === 4);
check('V8 the agent\'s tool refuses a member\'s agent: lead\'s agent only', /only the group lead's agent/.test(await errorOf(() => addAsAgent({ design: l1, origin: 'invented' }, GARANCE))));
check('V9 refused: a card on a Shot, another group\'s Design, both or neither target, no model or no "asked"', /not Shots/.test(await errorOf(() => addAsAgent({ design: shot, origin: 'invented' })))
  && /no such Design/.test(await errorOf(() => addAsAgent({ design: otherDesign, origin: 'invented' }))) && /one of them/.test(await errorOf(() => addAsAgent({ design: l1, study, summary: 'x' })))
  && /one of them/.test(await errorOf(() => addAsAgent({ origin: 'invented' }))) && /model/.test(await errorOf(() => addAsAgent({ design: l1, origin: 'invented', model: '' }))) && /asked/.test(await errorOf(() => addAsAgent({ design: l1, origin: 'invented', asked: '   ' }))));
check('V10 a typed book quote is refused through the tool too', /Cite the block instead/.test(await errorOf(() => addAsAgent({ design: l1, origin: 'invented', plausible: blockText(loadChapter(4)!.blocks[113]).split(/\s+/).slice(0, 10).join(' ') }))));
const sc1 = await C.addCard(W, 'ep1', { study }, { summary: 'Fifteen items and devices for Episode 1: where each comes from in the book, and how the story uses it.', summaryLink: DOC }, { person: GARANCE });
check('V11 a Study\'s card: v1 with its summary and link', sc1.n === 1 && (await C.cardOf(W, 'ep1', { study })).versions[0].summary?.link === DOC);
check('V12 P10, a Design with no picture yet, can have a card', (await C.addCard(W, 'ep1', { design: p10 }, { origin: 'invented', story: 'Waits for the lens pick.' }, { person: NATE })).n === 1);

// --- Removal ---------------------------------------------------------------------------------------------------------
{
  const e = await errorOf(() => C.removeCard(W, 'ep1', Number(a1.id), GARANCE, false));
  check('R1 a member can\'t remove another\'s Version (403), nor through another group (404)', /only its writer or the group's lead/.test(e) && /no such card Version/.test(await errorOf(() => C.removeCard(W, 'other', Number(a1.id), NATE, true))));
  check('R2 its writer removes it (Nate, whose agent wrote v1), once', (await C.removeCard(W, 'ep1', Number(a1.id), NATE, false)) === 'removed' && (await C.removeCard(W, 'ep1', Number(a1.id), NATE, false)) === 'already');
  const after = await C.cardOf(W, 'ep1', { design: l1 });
  const r1 = after.versions.find((v) => v.n === 1)!, r2 = after.versions.find((v) => v.n === 2)!;
  const [raw1] = await sql<Record<string, unknown>[]>`select * from studio.group_card_versions where id = ${Number(a1.id)}`;
  check('R3 what is left of v1: its number, who wrote it and when, who removed it and when; no words, passages, links or what it was asked', r1.removed?.by === NATE && r1.origin === null && r1.plausible === null && r1.story === null && r1.by.agent?.name === 'Claude'
    && ['origin', 'passages', 'passage_sha256', 'plausible', 'plausible_link', 'story', 'story_link', 'summary', 'summary_link', 'agent_asked'].every((k) => raw1[k] === null) && raw1.n === 1 && String(raw1.person) === String(NATE));
  check('R4 the words v2 kept from v1 go with it ("Removed with card v1"); v2\'s own story stays', r2.plausible?.text === null && r2.plausible?.removedWith === 1 && r2.origin?.text === null && r2.origin?.removedWith === 1 && r2.story?.text === 'Zei and Fin both use it; Fin first.');
  check('R5 the lead removes anyone\'s (Garance\'s Study card)', (await C.removeCard(W, 'ep1', sc1.id, NATE, true)) === 'removed' && (await C.cardOf(W, 'ep1', { study })).versions[0].removed?.by === NATE);
  check('R6 a removed Version can\'t start a new one', /was removed/.test(await errorOf(() => C.addCard(W, 'ep1', { design: l1 }, { origin: 'invented' }, { person: NATE }, Number(a1.id)))));
  const agentView = (await tool('group_read_card').run(agent(GARANCE), { group: 'ep1', design: l1 })) as { versions: Record<string, unknown>[] };
  const v1a = agentView.versions.find((v) => v.card === 'card v1')!;
  check('R7 agents see no text of a removed Version either', !!v1a.removed && !JSON.stringify(v1a).includes('Lenses appear') && !JSON.stringify(v1a).includes('lens notes') && !JSON.stringify(agentView).includes(PLAUS));
}

// --- Notes on a card --------------------------------------------------------------------------------------------------
const picNoteVersion = (await sql<{ id: string }[]>`select v.id from studio.group_versions v join studio.group_items i on i.id = v.item_id where i.label = 'Old design'`)[0].id;
const pnote = await S.addNote(W, 'ep1', Number(picNoteVersion), GARANCE, 'The picture: the handle is too long.', 'change');
const newest = (await C.cardOf(W, 'ep1', { design: l1 })).versions[0];
const cnote = await C.addCardNote(W, 'ep1', newest.id, NATE, 'Say where the lens is kept between uses.', 'change');
{
  check('N1 a note on a removed card Version is refused', /was removed/.test(await errorOf(() => C.addCardNote(W, 'ep1', Number(a1.id), NATE, 'x'))));
  check('N2 a note on another group\'s card is refused', /no such card Version/.test(await errorOf(() => C.addCardNote(W, 'other', newest.id, NATE, 'x'))));
  const iv = await S.itemView(W, 'ep1', l1);
  const card2 = await C.cardOf(W, 'ep1', { design: l1 });
  check('N3 the card\'s notes are apart from the picture\'s: on the card, not in the Design\'s picture notes', card2.versions[0].notes.map((x) => x.id).join() === String(cnote) && (iv?.versions ?? []).every((v) => v.notes.every((x) => x.id !== cnote)));
  const rn = (await tool('group_read_notes').run(agent(GARANCE), { group: 'ep1' })) as { notes: { id: number; about: string; card?: string; item?: string }[]; boards: { title: string; card?: string | null; items: { label: string; card?: string | null }[] }[] };
  const mine = rn.notes.find((x) => x.id === cnote), pic = rn.notes.find((x) => x.id === pnote);
  check('N4 group_read_notes marks each note: about "card" (with its card Version) or about "picture"', mine?.about === 'card' && mine.card === `card v${newest.n}` && mine.item === 'L1-lens-forms' && pic?.about === 'picture');
  check('N5 group_read_notes names each Design\'s and Study\'s card Version', rn.boards.find((b) => b.title === 'Items and tech')?.items.find((i) => i.label === 'L1-lens-forms')?.card === `card v${newest.n}` && rn.boards.find((b) => b.title === 'Items and tech')?.card === null);
  check('N6 a picture Version can\'t answer a card\'s note', await throws(() => S.addVersion(W, 'ep1', { itemId: s3, runId: null, parentId: null, source: 'code', image: { key: `groups/versions/ep1/${'f'.repeat(32)}.png`, sha256: 'f'.repeat(64), width: 10, height: 10 }, recipe: { code: 'x', commit: 'y', inputs: {} }, costUsd: 0, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [], answers: [cnote] }), /not this group's|refused/));
  check('N7 a card Version can\'t answer a picture\'s note', /not a note on this card/.test(await errorOf(() => addAsAgent({ design: l1, origin: 'invented', answers: [pnote] }))));
  const ans = await addAsAgent({ design: l1, origin: 'invented', story: 'A pocket lens.', plausible: 'Kept in a felt pouch on the belt, as the notes ask.', answers: [cnote] });
  const open = (await tool('group_read_notes').run(agent(NATE), { group: 'ep1' })) as { notes: { id: number }[] };
  check('N8 a card Version answers the card\'s note: it leaves the open notes, and the note says "answered in"', !!ans.card && !open.notes.some((x) => x.id === cnote) && (await C.cardOf(W, 'ep1', { design: l1 })).versions.some((v) => v.notes.some((x) => x.id === cnote && x.answeredBy === Number(String(ans.card).replace('card v', '')))));
  check('N9 a member deletes only their own note on a card', /no note of yours/.test(await errorOf(() => S.deleteNote(W, 'ep1', cnote, GARANCE))) && !(await throws(() => S.deleteNote(W, 'ep1', cnote, NATE))));
}

// --- The open list on cards (Nate, 2026-12-16, answer (a)): Notes while their card Version is newest; asks until answered --
{
  const d = await S.createItem(W, 'ep1', study, 'Open-list design', NATE);
  const k1 = await C.addCard(W, 'ep1', { design: d }, { origin: 'invented', story: 'First.' }, { person: NATE });
  const noteOld = await C.addCardNote(W, 'ep1', k1.id, GARANCE, 'Nice start.', 'note');
  const askOld = await C.addCardNote(W, 'ep1', k1.id, GARANCE, 'Is it from the book?', 'question');
  const k2 = await C.addCard(W, 'ep1', { design: d }, { origin: 'invented', story: 'Second.' }, { person: NATE }, k1.id);
  const noteNew = await C.addCardNote(W, 'ep1', k2.id, GARANCE, 'Better.', 'note');
  let open = await C.openCardNotes(W, 'ep1');
  const has = (id: number) => open.find((x) => x.id === id);
  check('CO1 a Note on the card\'s newest Version is listed, about the card, marked as a Note; one on an older card Version is not', has(noteNew)?.ask === false && has(noteNew)?.about === 'card' && has(noteNew)?.kind === 'note' && !has(noteOld));
  check('CO2 a question on an older card Version stays listed until a card Version answers it', has(askOld)?.ask === true);
  const sum = (await C.cardSummaries(W, 'ep1')).designs.get(d);
  check('CO3 the group page counts open asks on the card only (one; the Notes are not asks)', sum?.openAsks === 1 && sum.n === 2);
  await C.addCard(W, 'ep1', { design: d }, { origin: 'invented', story: 'Third.' }, { person: NATE }, k2.id, [askOld]);
  open = await C.openCardNotes(W, 'ep1');
  check('CO4 a newer card Version: the Note leaves by itself; the answered question leaves too; both stay on their card Versions', !has(noteNew) && !has(askOld)
    && (await C.cardOf(W, 'ep1', { design: d })).versions.flatMap((v) => v.notes.map((x) => x.id)).sort().join() === [noteOld, askOld, noteNew].sort().join());
}

// --- No spending, no picture changed, nothing fetched ------------------------------------------------------------------
check('S1 writing, removing and noting cards made no Run, hold, paid call or cost, and changed no picture or pick', (await money()) === money0, `${money0} → ${await money()}`);
check('S2 it all worked with no gateway credential set', !process.env.AI_GATEWAY_API_KEY);
check('S3 no link was opened: nothing was fetched while cards were written and read', fetched.length === 0, fetched.join(', '));
{ const n0 = fetched.length; await fetch(`data:text/plain,x`).catch(() => null); proof('S3 sees a fetch when one is made', fetched.length === n0 + 1); }
globalThis.fetch = realFetch;
const cardsSrc = read('src/lib/groups/cards.ts') + read('src/components/groups/card-view.tsx');
check('S4 the card code never fetches a link: the only request in it is to the site\'s own passages route', !/fetch\(\s*(link|p\.link|part\.link|url)/.test(cardsSrc) && (cardsSrc.match(/authFetch\(|fetch\(/g) ?? []).length === 2 && /authFetch\(`\/api\/groups\/\$\{group\}\/passages/.test(cardsSrc));
check('S5 links open in a new tab with noopener, noreferrer and no referrer', /rel="noopener noreferrer nofollow" referrerPolicy="no-referrer"/.test(read('src/components/groups/card-view.tsx')));

// --- The routes: members only; an agent's credential is never a person's ------------------------------------------------
{
  const req = (url: string, who: number | null, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (who) headers.set('authorization', `Bearer ${signFarcasterSession(who)}`);
    return new Request(`http://localhost${url}`, { ...init, headers });
  };
  const P = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });
  const cards = await import('../src/app/api/groups/[group]/cards/route');
  const one = await import('../src/app/api/groups/[group]/cards/[card]/route');
  const notes = await import('../src/app/api/groups/[group]/cards/[card]/notes/route');
  const passages = await import('../src/app/api/groups/[group]/passages/route');
  const item = await import('../src/app/api/groups/[group]/items/[item]/route');
  const grp = await import('../src/app/api/groups/[group]/route');
  const post = (who: number | null, b: Record<string, unknown>, h: Record<string, string> = {}) => cards.POST(req('/api/groups/ep1/cards', who, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) }), P({ group: 'ep1' }));
  const get = (who: number | null, q: string, h: Record<string, string> = {}) => cards.GET(req(`/api/groups/ep1/cards?${q}`, who, { headers: h }), P({ group: 'ep1' }));
  check('A1 signed out 401; not a member 404 (the card, the card route, the passages route)', (await get(null, `design=${l1}`)).status === 401 && (await get(STRANGER, `design=${l1}`)).status === 404 && (await post(STRANGER, { design: l1, origin: 'invented' })).status === 404
    && (await passages.GET(req('/api/groups/ep1/passages?cite=c4-b113', STRANGER), P({ group: 'ep1' }))).status === 404 && (await passages.GET(req('/api/groups/ep1/passages?cite=c4-b113', null), P({ group: 'ep1' }))).status === 401);
  const g = await get(GARANCE, `design=${l1}`);
  const gj = (await g.json()) as { versions: { n: number }[] };
  check('A2 a member reads every Version of the card', g.status === 200 && gj.versions.length >= 6);
  const w = await post(GARANCE, { design: l1, basedOn: (await C.newestCard(W, 'ep1', { design: l1 }))!.id, origin: 'builds', passages: ['c4-b113'], plausible: 'In her words.', story: 'A pocket lens.' });
  check('A3 any member writes a Version on the page, as themselves', w.status === 200 && (await C.cardOf(W, 'ep1', { design: l1 })).versions[0].by.person === GARANCE);
  check('A4 a refusal comes back as words: 400 for a bad passage, 404 for no such Design', (await post(GARANCE, { design: l1, origin: 'book', passages: ['c4-b9999'] })).status === 400 && (await post(GARANCE, { design: 999999, origin: 'invented' })).status === 404);
  const p = await passages.GET(req('/api/groups/ep1/passages?cite=c4-b113', GARANCE), P({ group: 'ep1' }));
  check('A5 the passages route gives the book\'s words for a block id', p.status === 200 && ((await p.json()) as { blocks: { text: string }[] }).blocks[0].text === blockText(loadChapter(4)!.blocks[113]).trim());
  const del = (who: number | null, id: number, h: Record<string, string> = {}) => one.DELETE(req(`/api/groups/ep1/cards/${id}`, who, { method: 'DELETE', headers: h }), P({ group: 'ep1', card: String(id) }));
  const gNewest = (await C.newestCard(W, 'ep1', { design: l1 }))!;
  check('A6 removing through the route: Nate (the lead) may; a stranger gets 404; signed out 401', (await del(null, gNewest.id)).status === 401 && (await del(STRANGER, gNewest.id)).status === 404);
  const n = await notes.POST(req(`/api/groups/ep1/cards/${(await C.newestCard(W, 'ep1', { design: l1 }))!.id}/notes`, GARANCE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ body: 'A question on the card.', kind: 'question' }) }), P({ group: 'ep1', card: String((await C.newestCard(W, 'ep1', { design: l1 }))!.id) }));
  check('A7 a member\'s note on a card through the route', n.status === 200);
  const it = (await (await item.GET(req(`/api/groups/ep1/items/${l1}`, GARANCE), P({ group: 'ep1', item: String(l1) }))).json()) as { card: { n: number }[] | null };
  const itShot = (await (await item.GET(req(`/api/groups/ep1/items/${shot}`, GARANCE), P({ group: 'ep1', item: String(shot) }))).json()) as { card: unknown };
  const gr = (await (await grp.GET(req('/api/groups/ep1', GARANCE), P({ group: 'ep1' }))).json()) as { me: number; boards: { title: string; card: unknown; items: { label: string; card: { n: number; openAsks: number } | null }[] }[] };
  const l1Card = gr.boards.find((b) => b.title === 'Items and tech')?.items.find((i) => i.label === 'L1-lens-forms')?.card;
  check('A8 a Design\'s page carries its card; a Shot\'s has none; the group page names each card Version and its open asks', Array.isArray(it.card) && it.card.length >= 7 && itShot.card === null && gr.me === GARANCE && !!l1Card?.n && l1Card.openAsks >= 1);
  // Agent credentials on the members' routes: refused, nothing written.
  const { createKey } = await import('../src/lib/agents/accounts');
  const key = (await createKey(NATE, 'Claude', 1)).key;
  const count0 = (await sql`select count(*)::int as n from studio.group_card_versions`)[0].n;
  const st = [
    (await get(null, `design=${l1}`, { authorization: `Bearer ${key}` })).status, (await post(null, { design: l1, origin: 'invented' }, { authorization: `Bearer ${key}` })).status,
    (await post(null, { design: l1, origin: 'invented' }, { 'x-snowmoon-key': key })).status, (await del(null, gNewest.id, { authorization: `Bearer ${key}` })).status,
  ];
  check('A9 an agent key (bearer or X-Snowmoon-Key) gets 401 on the card routes and writes or removes nothing', st.every((s) => s === 401) && (await sql`select count(*)::int as n from studio.group_card_versions`)[0].n === count0 && !(await C.cardOf(W, 'ep1', { design: l1 })).versions.find((v) => v.id === gNewest.id)?.removed, st.join());
  const rl = await S.createReviewLink(W, 'ep1', { kind: 'board', id: study }, NATE);
  const rv = await S.review(W, rl.token);
  check('A10 a Review link of the Study shows no card: no card, summary, passages or notes in what it reads', !!rv && !/card|summary|passage|Lenses appear|pocket lens/i.test(JSON.stringify(rv)), JSON.stringify(rv).slice(0, 200));
  check('A11 the Review page doesn\'t use the card code', !/card-view|groups\/cards/.test(read('src/app/review/[token]/page.tsx')));
  check('A12 group_read_card: a member\'s agent reads it; an agent outside the group can\'t', !(await throws(() => tool('group_read_card').run(agent(GARANCE), { group: 'ep1', study })))
    && /no such group/.test(await errorOf(() => tool('group_read_card').run(agent(GARANCE), { group: 'other', design: otherDesign }))));
}

// --- The removal confirm: it names every later Version that loses a part, and which ------------------------------------------
{
  const RM = await import('../src/lib/groups/card-removal');
  const chain = await S.createItem(W, 'ep1', study, 'R-chain', NATE);
  const T = { design: chain };
  const P1 = 'A lens is plausible here: the cases have them.', S1 = 'Zei uses it first.', S2 = 'Fin uses it first.';
  const c1 = await C.addCard(W, 'ep1', T, { origin: 'builds', passages: ['c4-b113'], plausible: P1, story: S1 }, { person: NATE, agent: { id: agentRow.id, name: 'Claude', model: 'Claude (Anthropic, closed model)', asked: 'Write it.' } });
  const c2 = await C.addCard(W, 'ep1', T, { origin: 'builds', passages: ['c4-b113'], plausible: P1, story: S2 }, { person: GARANCE }, c1.id);
  const c3 = await C.addCard(W, 'ep1', T, { origin: 'invented', plausible: P1, story: S2 }, { person: NATE }, c2.id);
  await C.addCard(W, 'ep1', T, { origin: 'invented', plausible: 'Her own words.', story: 'Her own story.' }, { person: GARANCE }, c3.id);
  const vs = (await C.cardOf(W, 'ep1', T)).versions;
  const loss1 = RM.removalLosses(vs, 1), loss2 = RM.removalLosses(vs, 2), loss4 = RM.removalLosses(vs, 4);
  check('X1 removing v1 would take Where it comes from and Why it\'s plausible from v2, and Why it\'s plausible from v3; v4 loses nothing', JSON.stringify(loss1) === JSON.stringify([{ n: 2, parts: ['origin', 'plausible'] }, { n: 3, parts: ['plausible'] }]), JSON.stringify(loss1));
  check('X2 removing v2 would take How the story uses it from v3; removing the newest takes nothing from any other', JSON.stringify(loss2) === JSON.stringify([{ n: 3, parts: ['story'] }]) && loss4.length === 0, JSON.stringify(loss2));
  const msg1 = RM.removalConfirm(vs, 1), msg4 = RM.removalConfirm(vs, 4);
  check('X3 the confirm names each Version and part, says what is deleted, and that it can\'t be undone', msg1.includes('card v2 (Where it comes from, Why it’s plausible); card v3 (Why it’s plausible)')
    && /words, passages and links, and what an agent was asked, are deleted/.test(msg1) && /can’t be undone/.test(msg1) && /No later Version kept any of them/.test(msg4) && /can’t be undone/.test(msg4), msg1);
  check('X4 the page asks with these words before removing', /window\.confirm\(removalConfirm\(all, v\.n\)\)/.test(read('src/components/groups/card-view.tsx')));
  // What the confirm says is what the database does: remove v1, then every part that went is exactly the ones named.
  await C.removeCard(W, 'ep1', c1.id, NATE, false);
  const after = (await C.cardOf(W, 'ep1', T)).versions;
  const went = after.filter((w) => w.n > 1).map((w) => ({ n: w.n, parts: (['origin', 'plausible', 'story', 'summary'] as const).filter((k) => w[k]?.removedWith === 1) })).filter((x) => x.parts.length).sort((a, b) => a.n - b.n);
  check('X5 the parts removed with v1 are exactly the ones the confirm named; the rest are untouched', JSON.stringify(went) === JSON.stringify(loss1) && after.find((w) => w.n === 2)?.story?.text === S2 && after.find((w) => w.n === 4)?.plausible?.text === 'Her own words.', JSON.stringify(went));
  const lax = (v: typeof vs, k: number) => RM.removalLosses(v.map((w) => ({ ...w, origin: null })), k);
  proof('X5 catches a confirm that leaves out a part (here: Where it comes from)', JSON.stringify(lax(vs, 1)) !== JSON.stringify(went));
}

// --- An account's deletion: every card Version the person wrote removed, their name taken off -----------------------------------
{
  const e0 = await errorOf(() => sql`select studio.group_erase_card_person(${GARANCE})`);
  check('E1 the site (studio_writer) can\'t erase anyone: only the owner, as postgres', /permission denied/.test(e0), e0);
  const chainId = (await sql<{ id: string }[]>`select id from studio.group_items where label = 'R-chain'`)[0].id;
  const v3story = (await C.cardOf(W, 'ep1', { design: Number(chainId) })).versions.find((w) => w.n === 3)?.story?.text;
  // A Version her agent wrote (in the library, as a member's agent could if a later release lets it).
  const hers = await C.addCard(W, 'ep1', { design: Number(chainId) }, { origin: 'invented', story: 'Her agent\'s story.' }, { person: GARANCE, agent: { id: gAgentRow.id, name: 'Helper', model: 'a closed model (demo)', asked: 'Write the card.' } }, 'newest');
  const mineBefore = (await sql<{ n: number }[]>`select count(*)::int as n from studio.group_card_versions where person = ${GARANCE}`)[0].n;
  await sql`reset role`;
  const [{ k }] = await sql<{ k: number }[]>`select studio.group_erase_card_person(${GARANCE}) as k`;
  await sql`set role studio_writer`;
  const left = (await sql<{ n: number }[]>`select count(*)::int as n from studio.group_card_versions where person = ${GARANCE} or removed_by = ${GARANCE}`)[0].n;
  const chainAfter = (await C.cardOf(W, 'ep1', { design: Number(chainId) })).versions;
  const g2 = chainAfter.find((w) => w.n === 2)!, g4 = chainAfter.find((w) => w.n === 4)!, n3 = chainAfter.find((w) => w.n === 3)!;
  check('E2 on her account\'s deletion every card Version Garance wrote is removed and her name is off every one (as writer and as remover)', k === mineBefore && mineBefore >= 4 && left === 0
    && g2.removed !== null && g2.by.person === null && g4.removed !== null && g4.story === null && g4.plausible === null, `${k} of ${mineBefore}; left ${left}`);
  check('E3 the story v3 kept from her v2 goes too; v3 stays Nate\'s', v3story === 'Fin uses it first.' && n3.story?.text === null && n3.story?.removedWith === 2 && n3.by.person === NATE);
  const agentSays = JSON.stringify(await tool('group_read_card').run(agent(NATE), { group: 'ep1', design: Number(chainId) }));
  check('E4 agents and the page show "a former member" where her name was; nothing of her words', agentSays.includes('a former member') && !agentSays.includes('Her own words') && !agentSays.includes('@garance'));
  const hv = chainAfter.find((w) => w.id === hers.id)!;
  const [raw] = await sql<Record<string, unknown>[]>`select person, agent_name, agent_id, agent_model, agent_asked, removed_at, story from studio.group_card_versions where id = ${hers.id}`;
  check('E6 the Version her agent wrote is removed too; her name and the agent\'s name and id come off; the model it named stays (it shows "an agent of a former member")', !!hv.removed && raw.person === null && raw.agent_name === null && raw.agent_id === null && raw.agent_asked === null && raw.story === null
    && raw.agent_model === 'a closed model (demo)' && hv.by.agent?.name === null && agentSays.includes('an agent (agent of a former member') && !agentSays.includes('Helper') && !agentSays.includes('Her agent'));
  check('E5 the card page names her "a former member"', /person === null \? 'a former member'/.test(read('src/components/groups/card-view.tsx')));
}

// --- The rules, the tools, the legal lines --------------------------------------------------------------------------------
check('P1 P4a: the agent tools only draft (no publish or keep)', agentToolProblems(read).length === 0, agentToolProblems(read).join('; '));
check('P2 the card tools are listed to group members only, and only group_add_card writes', ['group_read_card', 'group_add_card'].every((t) => tool(t)?.listed !== undefined) && tool('group_add_card').writes === true && tool('group_read_card').writes === false && !tool('group_add_card').counts?.includes('images'));
check('P3 the card code calls no model and no paid service', !/gateway|openai|makeVersion|group_hold|holdFor/i.test(read('src/lib/groups/cards.ts')));
{
  const { PRIVACY, TERMS, LEGAL, legalKey } = await import('../src/lib/legal');
  const all = JSON.stringify(PRIVACY);
  const line = 'If you write a card for one of the group\'s designs or studies, we keep each version of it, with your name and when you wrote it; for a card your agent writes, also the agent\'s name, the model it names and what it says it was asked. We keep a card\'s links as written and never open them. Only the group\'s members, and the agents they use here, see cards and the notes on them; notes on a card are kept like notes on pictures. You can remove a version you or your agent wrote, and the group\'s lead can remove any: its words, passages and links, and what an agent was asked, are deleted, with any of its words, passages and links that a later version kept unchanged; we keep its number, who wrote it and when, and who removed it and when. If you leave the group, your cards stay in it with your name, and its lead can still remove them. If you ask us to delete your account, we remove every card version you or your agent wrote, and take your name and your agent\'s off every card version.';
  check('G1 Privacy §4 says what a card keeps, that links are never opened, who sees cards and their notes, how a card is removed and what goes, and what happens on leaving the group or an account\'s deletion (yours and your agent\'s)', all.includes(JSON.stringify(line).slice(1, -1)));
  check('G2 the cards sentences sit after "A review link shows only the pictures", untouched by #303\'s changes to the same item', all.includes('A review link shows only the pictures, with their titles. If you write a card'));
  // G3: the Terms and Privacy words are words the owner reread: each page's key (legalKey: its title, headings and every
  // sentence) equals the key recorded at his reread (LEGAL.ownerReread), as check:principles P6k and P6l require. Any change
  // to the wording without a recorded reread fails it; the proofs below plant such changes on copies of the pages.
  type Doc = typeof PRIVACY;
  const reread = (terms: Doc, privacy: Doc) => legalKey(terms) === LEGAL.ownerReread.terms?.words && legalKey(privacy) === LEGAL.ownerReread.privacy?.words;
  const changed = (doc: Doc, from: string, to: string) => {
    const c = structuredClone(doc) as Doc;
    let done = false;
    const swap = (t: string) => { if (!done && t.includes(from)) { done = true; return t.replace(from, to); } return t; };
    for (const sec of c.sections) sec.body = sec.body.map((b) => (Array.isArray(b) ? b.map(swap) : swap(b)));
    if (!done) throw new Error(`G3 proof: "${from}" is not on the page`);
    return c;
  };
  check('G3 the Terms and Privacy words are the words the owner reread (each page\'s key equals the key recorded at his reread)', reread(TERMS, PRIVACY));
  check('G3 control: unchanged copies of the pages pass', reread(structuredClone(TERMS) as Doc, structuredClone(PRIVACY) as Doc));
  proof('G3 fails when one word of the Terms changes without a recorded reread', !reread(changed(TERMS, 'Working groups are open only to people we invite.', 'Working groups are open only to people we approve.'), PRIVACY));
  proof('G3 fails when one word of the cards passage changes without a recorded reread', !reread(TERMS, changed(PRIVACY, 'We keep a card\'s links as written and never open them.', 'We keep a card\'s links as written and rarely open them.')));
  proof('G3 fails when a comma elsewhere in Privacy changes without a recorded reread', !reread(TERMS, changed(PRIVACY, 'Write to us to ask for a copy or for deletion.', 'Write to us, to ask for a copy or for deletion.')));
  proof('G3 fails when a sentence is added to the working groups item without a recorded reread', !reread(TERMS, changed(PRIVACY, 'anyone with the picture\'s link can open the picture.', 'anyone with the picture\'s link can open the picture. We may also share it.')));
  proof('G3 fails when a section heading changes without a recorded reread', !reread((() => { const c = structuredClone(TERMS) as Doc; c.sections[0].head += ' '; return c; })(), PRIVACY));
  // G4: the reread on record covers the cards passage (given 2026-12-18, or a later one).
  check('G4 the owner\'s recorded Privacy reread covers the cards passage (2026-12-18 or later)', all.includes(JSON.stringify(line).slice(1, -1)) && (LEGAL.ownerReread.privacy?.on ?? '') >= '2026-12-18');
}

check('Z1 no protocol errors between the site and the test database', gate.protocolErrors().length === 0, gate.protocolErrors().join('; '));
await sql.end({ timeout: 2 }).catch(() => {});
await server.stop();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.log(`FAIL ${f}`); process.exit(1); }
process.exit(0);
