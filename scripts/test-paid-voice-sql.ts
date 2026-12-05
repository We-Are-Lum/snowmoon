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
const FILE = 'supabase/migrations/NEXT_paid_voice.sql';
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
check('the read-back inserts and deletes realistic rows, and sets no role', /insert into studio\.wallet_debits/.test(readBack) && /delete from studio\./.test(readBack) && !/set role/i.test(readBack));

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
// #245's paid core, applied in production on 2026-11-25 (still NEXT_ on its branch): its migration part only.
{
  const pc = read('supabase/migrations/NEXT_paid_generations.sql');
  const b = pc.slice(pc.indexOf('\n-- B. MIGRATION'), pc.indexOf('\n-- C. READ-BACK'));
  await pg.exec(b.replace(/^--[^\n]*$/gm, ''));
}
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
const shape = async () =>
  JSON.stringify((await pg.query(`select conname, pg_get_constraintdef(oid) as d from pg_constraint where conrelid = 'studio.wallet_debits'::regclass and contype = 'c' order by 1`)).rows)
  + JSON.stringify((await pg.query(`select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'studio' and proname in ('record_paid_voice', 'use_paid_voice', 'give_back_paid_voice') order by 1`)).rows)
  + JSON.stringify((await pg.query(`select to_regclass('studio.voice_paid_generations')::text as t`)).rows);
const before = await shape();
await pg.exec(dry);
check('the dry run leaves everything as it was', (await shape()) === before);
const b1 = await tryExec(mig);
const b2 = await tryExec(mig);
check('the migration applies, and applies again', b1.ok && b2.ok, b1.why || b2.why);
const count = async () => JSON.stringify((await pg.query(`select (select count(*) from studio.wallet_debits)::int d, (select count(*) from studio.wallet_accounts)::int a, (select count(*) from studio.voice_paid_generations)::int g, (select count(*) from studio.wallet_credits)::int c`)).rows);
const c0 = await count();
const rb = await tryExec(readBack);
check('the read-back passes and keeps nothing', rb.ok && (await count()) === c0, rb.why || `${c0} -> ${await count()}`);
for (const [label, fault] of [
  ['a sentence comes before the whole', `create or replace function studio.use_paid_voice(p_person bigint, p_part text) returns bigint language plpgsql security definer set search_path = studio, pg_temp as $fn$ declare g bigint; begin select debit_id into g from studio.voice_paid_generations where person = p_person and (case when p_part = 'whole' then wholes = 0 else sentences < 3 end) order by created_at, debit_id limit 1; if g is null then return null; end if; if p_part = 'whole' then update studio.voice_paid_generations set wholes = 1 where debit_id = g; else update studio.voice_paid_generations set sentences = sentences + 1 where debit_id = g; end if; return g; end $fn$;`],
  ['a charge added back to the balance is used', `create or replace function studio.use_paid_voice(p_person bigint, p_part text) returns bigint language plpgsql security definer set search_path = studio, pg_temp as $fn$ declare g bigint; begin select debit_id into g from studio.voice_paid_generations v where person = p_person and (case when p_part = 'whole' then wholes = 0 else kind = 'generation' and wholes = 1 and sentences < 3 end) order by created_at, debit_id limit 1; if g is null then return null; end if; if p_part = 'whole' then update studio.voice_paid_generations set wholes = 1 where debit_id = g; else update studio.voice_paid_generations set sentences = sentences + 1 where debit_id = g; end if; return g; end $fn$;`],
  ['Convert again is not a paid item', "alter table studio.wallet_debits drop constraint wallet_debits_item_check; alter table studio.wallet_debits add constraint wallet_debits_item_check check (item is null or item in ('ephelion-entry', 'ephelion-picture'));"],
  ['anyone may record another person\'s charge', `create or replace function studio.record_paid_voice(p_debit bigint, p_person bigint) returns boolean language plpgsql security definer set search_path = studio, pg_temp as $fn$ declare d record; begin select person, item into d from studio.wallet_debits where id = p_debit; insert into studio.voice_paid_generations (debit_id, person, kind) values (p_debit, p_person, case d.item when 'ephelion-entry' then 'generation' else 'again' end) on conflict (debit_id) do nothing; return found; end $fn$;`],
  ['studio_writer may write the table itself', 'grant insert, update on studio.voice_paid_generations to studio_writer;'],
  ['anon may use a paid generation', 'grant execute on function studio.use_paid_voice(bigint, text) to anon;'],
] as const) {
  await pg.exec(fault);
  const r = await tryExec(readBack);
  await pg.exec('revoke insert, update on studio.voice_paid_generations from studio_writer; revoke execute on function studio.use_paid_voice(bigint, text) from anon;');
  await pg.exec(mig);
  check(`proof: the read-back catches it when ${label}`, !r.ok);
}
await pg.exec(`insert into studio.wallet_accounts (address) values ('0x00000000000000000000000000000000000000b2'); insert into studio.wallet_debits (account_id, usd, person, item) select id, 1, 6786, 'ephelion-entry' from studio.wallet_accounts where address = '0x00000000000000000000000000000000000000b2';`);
await pg.exec(`select studio.record_paid_voice((select max(id) from studio.wallet_debits), 6786);`);
check('the undo is refused once a paid voice generation is on record', !(await tryExec(undo)).ok);
await pg.exec(`delete from studio.voice_paid_generations; delete from studio.wallet_debits where item is not null; delete from studio.wallet_accounts where address = '0x00000000000000000000000000000000000000b2';`);
const u = await tryExec(undo);
check('the undo puts back the shape before', u.ok && (await shape()) === before, u.why);
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
