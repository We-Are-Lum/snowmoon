/**
 * 0059_voice_every_signin.sql on an in-memory Postgres (PGlite) with every numbered migration applied first. No network,
 * no production database. Checks: A (the dry run) is B word for word and changes nothing; B applies, and applies again;
 * C (the read-back) passes and keeps nothing; planted faults C must catch; D (the undo) is refused once a
 * non-Farcaster person has a voice row, and puts back the shape before otherwise. Drafted by the coding agent (Claude, a
 * closed model by Anthropic).
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const ROOT = path.resolve(import.meta.dirname, '..');
const FILE = 'supabase/migrations/0059_voice_every_signin.sql';
// Every migration before the one under test (numbered 0059 at merge, 2026-12-04) is applied first.
let failed = 0;
const check = (label: string, ok: boolean, why = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${ok || !why ? '' : ` (${why})`}`);
  if (!ok) failed++;
};
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const text = read(FILE);
const at = (h: string) => text.indexOf(`\n-- ${h}`);
const between = (a: string, b: string | null) => text.slice(text.indexOf('\n', at(a) + 1) + 1, b ? at(b) : text.length);
const strip = (s: string) => s.replace(/^--[^\n]*$/gm, '').trim();
const uncomment = (s: string) => {
  const lines = s.split('\n');
  const i = lines.findIndex((l) => l === '-- begin;');
  const j = lines.map((l, k) => (/^-- (rollback|commit);$/.test(l) ? k : -1)).filter((k) => k > i).pop() ?? -1;
  return i < 0 || j < 0 ? '' : lines.slice(i, j + 1).map((l) => l.replace(/^-- ?/, '')).join('\n');
};
const dry = strip(between('A. DRY RUN', 'B. MIGRATION'));
const mig = strip(between('B. MIGRATION', 'C. READ-BACK'));
const readBack = uncomment(between('C. READ-BACK', 'D. UNDO'));
const undo = uncomment(between('D. UNDO', null));
check('the file says who runs it; A ends in rollback, B in commit; C ends READ-BACK PASSED and rolls back; D is an undo', /MUST RUN AS postgres/.test(text) && /Supabase SQL Editor/.test(text) && dry.endsWith('rollback;') && mig.endsWith('commit;') && /READ-BACK PASSED/.test(readBack) && readBack.trim().endsWith('rollback;') && /UNDO REFUSED/.test(undo));
check('the dry run is the migration word for word', dry.slice(0, -'rollback;'.length) === mig.slice(0, -'commit;'.length));
check('the read-back inserts and deletes realistic rows, and sets no role', /insert into studio\.voice_drafts/.test(readBack) && /delete from studio\./.test(readBack) && !/set role/i.test(readBack));

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f) && f < '0059').sort()) await pg.exec(read(`supabase/migrations/${f}`));
await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
const tryExec = async (sql: string) => {
  try {
    await pg.exec(sql);
    return { ok: true, why: '' };
  } catch (e) {
    await pg.exec('rollback;').catch(() => {});
    return { ok: false, why: String((e as Error).message) };
  }
};
const TABLES = ['voice_asks', 'voice_drafts', 'voice_boards', 'voice_board_asks', 'voice_board_pictures', 'voice_guide_messages', 'voice_publications', 'voice_publication_log'];
const shape = async () =>
  JSON.stringify((await pg.query(`select conrelid::regclass::text as t, conname, pg_get_constraintdef(oid) as d from pg_constraint where connamespace = 'studio'::regnamespace and conrelid::regclass::text in (${TABLES.map((t) => `'studio.${t}'`).join(',')}) and contype = 'c' order by 1, 2`)).rows)
  + JSON.stringify((await pg.query(`select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'studio' and proname in ('use_voice_free_try', 'give_back_voice_free_try') order by 1`)).rows)
  + JSON.stringify((await pg.query(`select to_regclass('studio.voice_free_tries')::text as t`)).rows);
const before = await shape();
await pg.exec(dry);
check('the dry run leaves everything as it was', (await shape()) === before);
const b1 = await tryExec(mig);
const b2 = await tryExec(mig);
check('the migration applies, and applies again', b1.ok && b2.ok, b1.why || b2.why);
const count = async () => JSON.stringify((await pg.query(`select (select count(*) from studio.voice_drafts)::int d, (select count(*) from studio.voice_asks)::int a, (select count(*) from studio.voice_free_tries)::int f`)).rows);
const c0 = await count();
const rb = await tryExec(readBack);
check('the read-back passes and keeps nothing', rb.ok && (await count()) === c0, rb.why || `${c0} -> ${await count()}`);
const fns = (body: string) => `create or replace function studio.use_voice_free_try(p_person bigint, p_kind text) returns boolean language plpgsql security definer set search_path = studio, pg_temp as $fn$ begin insert into studio.voice_free_tries (person) values (p_person) on conflict (person) do nothing; ${body} return found; end $fn$;`;
for (const [label, fault] of [
  ['the drafts still take Farcaster IDs only', 'alter table studio.voice_drafts drop constraint voice_drafts_fid_check; alter table studio.voice_drafts add constraint voice_drafts_fid_check check (fid > 0);'],
  ['person 0 is accepted', 'alter table studio.voice_asks drop constraint voice_asks_fid_check;'],
  ['a sentence comes before the whole', fns(`if p_kind = 'whole' then update studio.voice_free_tries set wholes = 1 where person = p_person and wholes = 0; else update studio.voice_free_tries set sentences = sentences + 1 where person = p_person and sentences < 3; end if;`)],
  ['the whole can be used twice', fns(`if p_kind = 'whole' then update studio.voice_free_tries set wholes = 1 where person = p_person; else update studio.voice_free_tries set sentences = sentences + 1 where person = p_person and wholes = 1 and sentences < 3; end if;`)],
  ['a 4th sentence is free', fns(`if p_kind = 'whole' then update studio.voice_free_tries set wholes = 1 where person = p_person and wholes = 0; else update studio.voice_free_tries set sentences = least(sentences + 1, 3) where person = p_person and wholes = 1; end if;`)],
  ['studio_writer may write the free tries itself', 'grant insert, update on studio.voice_free_tries to studio_writer;'],
  ['anon may use a free try', 'grant execute on function studio.use_voice_free_try(bigint, text) to anon;'],
] as const) {
  await pg.exec(fault);
  const r = await tryExec(readBack);
  await pg.exec('revoke insert, update on studio.voice_free_tries from studio_writer; revoke execute on function studio.use_voice_free_try(bigint, text) from anon;');
  await pg.exec(mig);
  check(`proof: the read-back catches it when ${label}`, !r.ok);
}
await pg.exec(`insert into studio.voice_drafts (fid, kind, speech_id, preset_id, recipe) values (-5, 'reading', 'doing-fine-v2', 'ephelion-warm-lecturer', '{"provider":"elevenlabs","model":"m"}');`);
check('the undo is refused once a non-Farcaster person has a voice row', !(await tryExec(undo)).ok);
await pg.exec(`delete from studio.voice_drafts where fid < 0;`);
await pg.exec(`select studio.use_voice_free_try(6786, 'whole');`);
check('the undo is refused once a free try is on record', !(await tryExec(undo)).ok);
await pg.exec(`delete from studio.voice_free_tries;`);
const u = await tryExec(undo);
check('the undo puts back the shape before', u.ok && (await shape()) === before, u.why);
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
