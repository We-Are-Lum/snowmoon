-- 0062_paid_voice.sql (NEXT_paid_voice.sql until its merge, 2026-12-05: the next free number after main's 0061):
-- paid extra generations for the Ephelion challenge (Nate, 2026-12-04: "launch with a $1
-- generation, and then they can pay to add 50 to convert it again"). Branch ephelion-paid-voice, on #245's
-- 0061_paid_generations.sql (applied 2026-11-25). APPLIED by the owner 2026-12-05 (A, B and C passed; confirmed by a read-only check). Drafted by the coding agent (Claude,
-- a closed model by Anthropic). Tested on in-memory PGlite (npm run test:paid-voice-sql).
--
-- MUST RUN AS postgres (the role that owns the `studio` schema), in the Supabase SQL Editor. Four parts, in order:
-- A. the dry run (the migration's own SQL, ending in `rollback;`: it changes nothing), B. the migration (ending in
-- `commit;`), C. the read-back (rights by has_*_privilege; a realistic wallet and charge of each kind, used, refused,
-- given back, and a charge added back to the balance never used, all inside a transaction that ends in `rollback;`; it
-- ends "READ-BACK PASSED"), and D. the undo, refused once a paid voice generation is on record. Safe to run twice.
--
-- Safe with today's live code: nothing calls the new functions until this branch ships (and EPHELION_PAID is off); the
-- widened item check accepts every row the old one did.

-- A. DRY RUN: the migration below, ending in rollback; nothing is kept. Expect no error.
begin;
-- "Convert again" is a paid item of its own (Nate, 2026-12-04: "pay to add 50 to convert it again").
alter table studio.wallet_debits drop constraint if exists wallet_debits_item_check;
alter table studio.wallet_debits add constraint wallet_debits_item_check check (item is null or item in ('ephelion-entry', 'ephelion-picture', 'ephelion-again'));

-- What each paid voice charge bought and what of it is used: an extra generation ('ephelion-entry': one whole conversion
-- and up to 3 redone sentences) or a "Convert again" ('ephelion-again': one whole conversion). Counts only.
create table if not exists studio.voice_paid_generations (
  debit_id bigint primary key references studio.wallet_debits(id),
  person bigint not null check (person <> 0),
  kind text not null check (kind in ('generation', 'again')),
  wholes int not null default 0 check (wholes between 0 and 1),
  sentences int not null default 0 check (sentences between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind = 'generation' or sentences = 0)
);
create index if not exists voice_paid_generations_person on studio.voice_paid_generations (person, created_at);
alter table studio.voice_paid_generations enable row level security;
drop policy if exists writer_read on studio.voice_paid_generations;
create policy writer_read on studio.voice_paid_generations for select to studio_writer using (true);
revoke all on studio.voice_paid_generations from public, anon, authenticated;
revoke all on studio.voice_paid_generations from studio_writer;
grant select on studio.voice_paid_generations to studio_writer;

-- Record what a charge bought: only this person's own voice charge, once.
create or replace function studio.record_paid_voice(p_debit bigint, p_person bigint) returns boolean
language plpgsql security definer set search_path = studio, pg_temp as $fn$
declare d record;
begin
  select person, item into d from studio.wallet_debits where id = p_debit;
  if d.person is distinct from p_person or d.item not in ('ephelion-entry', 'ephelion-again') then
    raise exception 'not this person''s voice charge' using errcode = 'P0002';
  end if;
  insert into studio.voice_paid_generations (debit_id, person, kind)
    values (p_debit, p_person, case d.item when 'ephelion-entry' then 'generation' else 'again' end)
    on conflict (debit_id) do nothing;
  return found;
end $fn$;

-- Use one part of what this person paid for: 'whole' (a whole conversion: an unused generation or Convert again) or
-- 'sentence' (a redone sentence, from a generation whose whole is used, at most 3). Never a charge added back to the
-- balance. The oldest first. Returns the charge used, or null when nothing paid is left for that part.
create or replace function studio.use_paid_voice(p_person bigint, p_part text) returns bigint
language plpgsql security definer set search_path = studio, pg_temp as $fn$
declare g bigint;
begin
  if p_part not in ('whole', 'sentence') then raise exception 'not a part' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('snowmoon.voice.paid:' || p_person::text, 0));
  select v.debit_id into g from studio.voice_paid_generations v
    where v.person = p_person
      and not exists (select 1 from studio.wallet_credits c where c.debit_id = v.debit_id)
      and (case when p_part = 'whole' then v.wholes = 0 else v.kind = 'generation' and v.wholes = 1 and v.sentences < 3 end)
    order by v.created_at, v.debit_id limit 1 for update;
  if g is null then return null; end if;
  if p_part = 'whole' then
    update studio.voice_paid_generations set wholes = 1, updated_at = now() where debit_id = g;
  else
    update studio.voice_paid_generations set sentences = sentences + 1, updated_at = now() where debit_id = g;
  end if;
  return g;
end $fn$;

-- The conversion failed before anything was charged by ElevenLabs: that part is given back (a whole only while no
-- sentence of it was used).
create or replace function studio.give_back_paid_voice(p_debit bigint, p_part text) returns boolean
language plpgsql security definer set search_path = studio, pg_temp as $fn$
begin
  if p_part = 'whole' then
    update studio.voice_paid_generations set wholes = 0, updated_at = now() where debit_id = p_debit and wholes = 1 and sentences = 0;
  else
    update studio.voice_paid_generations set sentences = sentences - 1, updated_at = now() where debit_id = p_debit and sentences > 0;
  end if;
  return found;
end $fn$;
revoke all on function studio.record_paid_voice(bigint, bigint), studio.use_paid_voice(bigint, text), studio.give_back_paid_voice(bigint, text) from public, anon, authenticated;
grant execute on function studio.record_paid_voice(bigint, bigint), studio.use_paid_voice(bigint, text), studio.give_back_paid_voice(bigint, text) to studio_writer;
rollback;

-- B. MIGRATION.
begin;
-- "Convert again" is a paid item of its own (Nate, 2026-12-04: "pay to add 50 to convert it again").
alter table studio.wallet_debits drop constraint if exists wallet_debits_item_check;
alter table studio.wallet_debits add constraint wallet_debits_item_check check (item is null or item in ('ephelion-entry', 'ephelion-picture', 'ephelion-again'));

-- What each paid voice charge bought and what of it is used: an extra generation ('ephelion-entry': one whole conversion
-- and up to 3 redone sentences) or a "Convert again" ('ephelion-again': one whole conversion). Counts only.
create table if not exists studio.voice_paid_generations (
  debit_id bigint primary key references studio.wallet_debits(id),
  person bigint not null check (person <> 0),
  kind text not null check (kind in ('generation', 'again')),
  wholes int not null default 0 check (wholes between 0 and 1),
  sentences int not null default 0 check (sentences between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind = 'generation' or sentences = 0)
);
create index if not exists voice_paid_generations_person on studio.voice_paid_generations (person, created_at);
alter table studio.voice_paid_generations enable row level security;
drop policy if exists writer_read on studio.voice_paid_generations;
create policy writer_read on studio.voice_paid_generations for select to studio_writer using (true);
revoke all on studio.voice_paid_generations from public, anon, authenticated;
revoke all on studio.voice_paid_generations from studio_writer;
grant select on studio.voice_paid_generations to studio_writer;

-- Record what a charge bought: only this person's own voice charge, once.
create or replace function studio.record_paid_voice(p_debit bigint, p_person bigint) returns boolean
language plpgsql security definer set search_path = studio, pg_temp as $fn$
declare d record;
begin
  select person, item into d from studio.wallet_debits where id = p_debit;
  if d.person is distinct from p_person or d.item not in ('ephelion-entry', 'ephelion-again') then
    raise exception 'not this person''s voice charge' using errcode = 'P0002';
  end if;
  insert into studio.voice_paid_generations (debit_id, person, kind)
    values (p_debit, p_person, case d.item when 'ephelion-entry' then 'generation' else 'again' end)
    on conflict (debit_id) do nothing;
  return found;
end $fn$;

-- Use one part of what this person paid for: 'whole' (a whole conversion: an unused generation or Convert again) or
-- 'sentence' (a redone sentence, from a generation whose whole is used, at most 3). Never a charge added back to the
-- balance. The oldest first. Returns the charge used, or null when nothing paid is left for that part.
create or replace function studio.use_paid_voice(p_person bigint, p_part text) returns bigint
language plpgsql security definer set search_path = studio, pg_temp as $fn$
declare g bigint;
begin
  if p_part not in ('whole', 'sentence') then raise exception 'not a part' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('snowmoon.voice.paid:' || p_person::text, 0));
  select v.debit_id into g from studio.voice_paid_generations v
    where v.person = p_person
      and not exists (select 1 from studio.wallet_credits c where c.debit_id = v.debit_id)
      and (case when p_part = 'whole' then v.wholes = 0 else v.kind = 'generation' and v.wholes = 1 and v.sentences < 3 end)
    order by v.created_at, v.debit_id limit 1 for update;
  if g is null then return null; end if;
  if p_part = 'whole' then
    update studio.voice_paid_generations set wholes = 1, updated_at = now() where debit_id = g;
  else
    update studio.voice_paid_generations set sentences = sentences + 1, updated_at = now() where debit_id = g;
  end if;
  return g;
end $fn$;

-- The conversion failed before anything was charged by ElevenLabs: that part is given back (a whole only while no
-- sentence of it was used).
create or replace function studio.give_back_paid_voice(p_debit bigint, p_part text) returns boolean
language plpgsql security definer set search_path = studio, pg_temp as $fn$
begin
  if p_part = 'whole' then
    update studio.voice_paid_generations set wholes = 0, updated_at = now() where debit_id = p_debit and wholes = 1 and sentences = 0;
  else
    update studio.voice_paid_generations set sentences = sentences - 1, updated_at = now() where debit_id = p_debit and sentences > 0;
  end if;
  return found;
end $fn$;
revoke all on function studio.record_paid_voice(bigint, bigint), studio.use_paid_voice(bigint, text), studio.give_back_paid_voice(bigint, text) from public, anon, authenticated;
grant execute on function studio.record_paid_voice(bigint, bigint), studio.use_paid_voice(bigint, text), studio.give_back_paid_voice(bigint, text) to studio_writer;
commit;

-- C. READ-BACK (as postgres): everything inside one transaction that ends in rollback; nothing is kept.
-- begin;
-- do $rb$
-- declare acct bigint; d1 bigint; d2 bigint; d3 bigint; got bigint; ok boolean; n int;
-- begin
--   if not has_table_privilege('studio_writer', 'studio.voice_paid_generations', 'select') or has_table_privilege('studio_writer', 'studio.voice_paid_generations', 'insert')
--      or has_table_privilege('studio_writer', 'studio.voice_paid_generations', 'update') then
--     raise exception 'READ-BACK FAILED: studio_writer''s rights on voice_paid_generations';
--   end if;
--   if not has_function_privilege('studio_writer', 'studio.use_paid_voice(bigint, text)', 'execute') or has_function_privilege('anon', 'studio.use_paid_voice(bigint, text)', 'execute')
--      or not has_function_privilege('studio_writer', 'studio.record_paid_voice(bigint, bigint)', 'execute') then
--     raise exception 'READ-BACK FAILED: who may run the paid voice functions';
--   end if;
--   -- A realistic wallet and three charges for a Bluesky person (-1000000099): a generation, a Convert again, and a
--   -- generation added back to the balance (not made).
--   insert into studio.wallet_accounts (address) values ('0x00000000000000000000000000000000000000a1') returning id into acct;
--   insert into studio.wallet_debits (account_id, usd, person, item, ref) values (acct, 1.00, -1000000099, 'ephelion-entry', 'doing-fine-v2') returning id into d1;
--   insert into studio.wallet_debits (account_id, usd, person, item, ref) values (acct, 0.50, -1000000099, 'ephelion-again', 'doing-fine-v2') returning id into d2;
--   insert into studio.wallet_debits (account_id, usd, person, item, ref) values (acct, 1.00, -1000000099, 'ephelion-entry', 'doing-fine-v2') returning id into d3;
--   ok := studio.record_paid_voice(d1, -1000000099); ok := studio.record_paid_voice(d2, -1000000099); ok := studio.record_paid_voice(d3, -1000000099);
--   insert into studio.wallet_credits (debit_id, account_id, usd, reason) values (d3, acct, 1.00, 'failed');
--   begin
--     perform studio.record_paid_voice(d1, 6786);
--     raise exception 'READ-BACK FAILED: another person recorded this charge';
--   exception when sqlstate 'P0002' then null;
--   end;
--   got := studio.use_paid_voice(-1000000099, 'sentence'); if got is not null then raise exception 'READ-BACK FAILED: a sentence before the whole'; end if;
--   got := studio.use_paid_voice(-1000000099, 'whole'); if got is distinct from d1 then raise exception 'READ-BACK FAILED: the oldest generation''s whole not used first'; end if;
--   for n in 1..3 loop got := studio.use_paid_voice(-1000000099, 'sentence'); if got is distinct from d1 then raise exception 'READ-BACK FAILED: sentence % of the generation', n; end if; end loop;
--   got := studio.use_paid_voice(-1000000099, 'whole'); if got is distinct from d2 then raise exception 'READ-BACK FAILED: Convert again not used for the next whole'; end if;
--   ok := studio.give_back_paid_voice(d2, 'whole'); if not ok then raise exception 'READ-BACK FAILED: a whole not given back'; end if;
--   got := studio.use_paid_voice(-1000000099, 'whole'); if got is distinct from d2 then raise exception 'READ-BACK FAILED: the given-back whole not usable'; end if;
--   got := studio.use_paid_voice(-1000000099, 'whole'); if got is not null then raise exception 'READ-BACK FAILED: a charge added back to the balance was used'; end if;
--   delete from studio.voice_paid_generations where debit_id in (d1, d2, d3);
--   delete from studio.wallet_credits where debit_id = d3;
--   delete from studio.wallet_debits where id in (d1, d2, d3);
--   delete from studio.wallet_accounts where id = acct;
--   raise notice 'READ-BACK PASSED';
-- end $rb$;
-- rollback;

-- D. UNDO (as postgres): only while no paid voice generation is on record.
-- begin;
-- do $undo$
-- begin
--   if exists (select 1 from studio.voice_paid_generations) or exists (select 1 from studio.wallet_debits where item = 'ephelion-again') then
--     raise exception 'UNDO REFUSED: paid voice generations are on record';
--   end if;
-- end $undo$;
-- drop function if exists studio.record_paid_voice(bigint, bigint);
-- drop function if exists studio.use_paid_voice(bigint, text);
-- drop function if exists studio.give_back_paid_voice(bigint, text);
-- drop table if exists studio.voice_paid_generations;
-- alter table studio.wallet_debits drop constraint if exists wallet_debits_item_check;
-- alter table studio.wallet_debits add constraint wallet_debits_item_check check (item is null or item in ('ephelion-entry', 'ephelion-picture'));
-- commit;
