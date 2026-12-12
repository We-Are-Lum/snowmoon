-- 0065_part_b_entries.sql: Part B's entries (Nate, 2026-12-10: "drag shots onto the take … play it through, submit").
-- Branch part-b. Numbered at merge on 2026-12-11 (was NEXT_part_b_entries.sql): the next free number after main's 0064,
-- checked against origin/main; the SQL is unchanged by the renumbering. APPLIED by the owner in production on 2026-12-11,
-- version 4 (A, B and C each ran with Success, no errors; C printed READ-BACK PASSED). Tested by Claude on Postgres 16
-- (v3 and v4) and on a real Postgres 17 (npm run test:part-b-entries). Drafted by the coding agent (Claude, a closed model by Anthropic). Tested on in-memory PGlite with
-- every migration on main (npm run test:voice, section PB). To be tested by Claude before Nate applies it.
-- Requires 0044 (studio.voice_boards), 0046 (its per-person version index voice_boards_owner_version) and 0059.
--
-- MUST RUN AS postgres (the role that owns the `studio` schema), in the Supabase SQL Editor. Four parts, in order:
-- A. the dry run (the migration's own SQL, ending in `rollback;`: it changes nothing), B. the migration (ending in
-- `commit;`), C. the read-back (after B: the rights, then a realistic entry written and withdrawn as the site does it,
-- with the bad ones refused, all inside a transaction that ends in `rollback;`; it ends "READ-BACK PASSED"; it sets no
-- role, as the SQL Editor can't), and D. the undo, only if the release is withdrawn. Safe to run twice. Additive: one new
-- table; nothing else changes.
--
-- What it is for. studio.part_b_entries: a person's entered Part B storyboard, one saved board version (a row of
-- studio.voice_boards: the take's draft, the person, the version) per person per speech while it stands. Entering again
-- withdraws the one before (withdrawn_at) in the same transaction, so the log keeps every entry. studio_writer may
-- select, insert, and update withdrawn_at only; never delete. (Version 2, 2026-12-11: version 1 left the schema's default
-- privileges in place, so studio_writer could rewrite an entry's board_version; caught on a real Postgres 17. Version 3,
-- 2026-12-11, after an independent test: service_role is revoked too (production's default privileges give it every
-- right, as 0032 notes), and the read-back uses its own speech id, so it can be run again once real entries exist.
-- Version 4, 2026-12-11, after Claude's test on Postgres 16: insert on the named columns only (an entry was back-dated a
-- week as studio_writer), a withdrawal can't be dated in the future, and D refuses once any entry exists.) Private: no policy or grant for anon or authenticated.
-- Whether, when and how entries are shown in public is not decided here (Part B's rules and Terms come with the release).

-- ===================================================================================================== A. dry run
begin;
create table if not exists studio.part_b_entries (
  id uuid primary key default gen_random_uuid(),
  fid bigint not null check (fid <> 0),
  speech_id text not null check (speech_id ~ '^[a-z0-9-]{1,80}$'),
  scene text not null check (scene ~ '^[a-z0-9-]{1,40}$'),
  draft_id uuid not null,
  board_version int not null check (board_version between 1 and 10000),
  entered_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  check (withdrawn_at is null or withdrawn_at >= entered_at),
  foreign key (draft_id, fid, board_version) references studio.voice_boards (draft_id, fid, version)
);
create unique index if not exists part_b_entries_live on studio.part_b_entries (fid, speech_id) where withdrawn_at is null;
alter table studio.part_b_entries enable row level security;
drop policy if exists writer_read on studio.part_b_entries;
drop policy if exists writer_insert on studio.part_b_entries;
drop policy if exists writer_withdraw on studio.part_b_entries;
create policy writer_read on studio.part_b_entries for select to studio_writer using (true);
create policy writer_insert on studio.part_b_entries for insert to studio_writer with check (withdrawn_at is null);
create policy writer_withdraw on studio.part_b_entries for update to studio_writer using (withdrawn_at is null) with check (withdrawn_at is not null and withdrawn_at <= now());
-- The schema's default privileges give studio_writer more on a new table: all of it is taken back first, then only
-- what is written here is granted.
revoke all on studio.part_b_entries from public, anon, authenticated, studio_writer, service_role;
grant select on studio.part_b_entries to studio_writer;
-- Insert on the entry's own columns only: id, entered_at and withdrawn_at always take their defaults (v4).
grant insert (fid, speech_id, scene, draft_id, board_version) on studio.part_b_entries to studio_writer;
grant update (withdrawn_at) on studio.part_b_entries to studio_writer;
rollback;

-- ===================================================================================================== B. migration
begin;
create table if not exists studio.part_b_entries (
  id uuid primary key default gen_random_uuid(),
  fid bigint not null check (fid <> 0),
  speech_id text not null check (speech_id ~ '^[a-z0-9-]{1,80}$'),
  scene text not null check (scene ~ '^[a-z0-9-]{1,40}$'),
  draft_id uuid not null,
  board_version int not null check (board_version between 1 and 10000),
  entered_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  check (withdrawn_at is null or withdrawn_at >= entered_at),
  foreign key (draft_id, fid, board_version) references studio.voice_boards (draft_id, fid, version)
);
create unique index if not exists part_b_entries_live on studio.part_b_entries (fid, speech_id) where withdrawn_at is null;
alter table studio.part_b_entries enable row level security;
drop policy if exists writer_read on studio.part_b_entries;
drop policy if exists writer_insert on studio.part_b_entries;
drop policy if exists writer_withdraw on studio.part_b_entries;
create policy writer_read on studio.part_b_entries for select to studio_writer using (true);
create policy writer_insert on studio.part_b_entries for insert to studio_writer with check (withdrawn_at is null);
create policy writer_withdraw on studio.part_b_entries for update to studio_writer using (withdrawn_at is null) with check (withdrawn_at is not null and withdrawn_at <= now());
-- The schema's default privileges give studio_writer more on a new table: all of it is taken back first, then only
-- what is written here is granted.
revoke all on studio.part_b_entries from public, anon, authenticated, studio_writer, service_role;
grant select on studio.part_b_entries to studio_writer;
-- Insert on the entry's own columns only: id, entered_at and withdrawn_at always take their defaults (v4).
grant insert (fid, speech_id, scene, draft_id, board_version) on studio.part_b_entries to studio_writer;
grant update (withdrawn_at) on studio.part_b_entries to studio_writer;
commit;

-- ===================================================================================================== C. read-back
-- begin;
-- do $$
-- declare d uuid; f bigint; v int; e uuid; n int;
-- begin
--   if not has_table_privilege('studio_writer', 'studio.part_b_entries', 'select') or has_table_privilege('studio_writer', 'studio.part_b_entries', 'insert')
--      or has_table_privilege('studio_writer', 'studio.part_b_entries', 'delete') or has_table_privilege('studio_writer', 'studio.part_b_entries', 'truncate')
--      or has_table_privilege('anon', 'studio.part_b_entries', 'select') or has_table_privilege('authenticated', 'studio.part_b_entries', 'select')
--      or has_table_privilege('service_role', 'studio.part_b_entries', 'delete') or has_table_privilege('service_role', 'studio.part_b_entries', 'select')
--      or not has_column_privilege('studio_writer', 'studio.part_b_entries', 'withdrawn_at', 'update') or has_column_privilege('studio_writer', 'studio.part_b_entries', 'board_version', 'update') then
--     raise exception 'READ-BACK FAILED: the rights are not as written'; end if;
--   if has_column_privilege('studio_writer', 'studio.part_b_entries', 'entered_at', 'insert') or has_column_privilege('studio_writer', 'studio.part_b_entries', 'withdrawn_at', 'insert')
--      or has_column_privilege('studio_writer', 'studio.part_b_entries', 'id', 'insert') or not has_column_privilege('studio_writer', 'studio.part_b_entries', 'board_version', 'insert') then
--     raise exception 'READ-BACK FAILED: studio_writer can set an entry''s id or dates, or can''t write its board'; end if;
--   if not exists (select 1 from pg_policies where schemaname = 'studio' and tablename = 'part_b_entries' and policyname = 'writer_withdraw' and with_check ~ 'withdrawn_at <= now\(\)') then
--     raise exception 'READ-BACK FAILED: a withdrawal could be dated in the future'; end if;
--   -- A realistic entry: a saved board as the site saves one (a Part B board is a voice_boards row marked scene.partB),
--   -- written here inside this transaction on an existing draft, then entered, entered again, withdrawn.
--   select draft_id, fid into d, f from studio.voice_boards order by made_at desc limit 1;
--   if d is null then raise exception 'READ-BACK SKIPPED: no saved board to enter (nothing is wrong; run it after the first board is saved)'; end if;
--   select coalesce(max(version), 0) + 1 into v from studio.voice_boards where draft_id = d and fid = f;
--   insert into studio.voice_boards (draft_id, fid, version, cuts, shots, scene)
--     values (d, f, v, '[8.4]', '[{"key":"p1","pick":"study-wide","start":0,"end":8.4},{"key":"p2","pick":"study-eyes","start":8.4,"end":47.53}]', '{"setting":"","kept":null,"partB":"study"}');
--   insert into studio.part_b_entries (fid, speech_id, scene, draft_id, board_version) values (f, 'read-back-test', 'study', d, v) returning id into e;
--   begin insert into studio.part_b_entries (fid, speech_id, scene, draft_id, board_version) values (f, 'read-back-test', 'study', d, v);
--     raise exception 'READ-BACK FAILED: two live entries for one person and speech'; exception when unique_violation then null; end;
--   begin insert into studio.part_b_entries (fid, speech_id, scene, draft_id, board_version) values (f, 'read-back-test-2', 'study', d, v + 1);
--     raise exception 'READ-BACK FAILED: an entry of a board version that does not exist'; exception when foreign_key_violation then null; end;
--   begin insert into studio.part_b_entries (fid, speech_id, scene, draft_id, board_version) values (f, 'Not A Speech', 'study', d, v);
--     raise exception 'READ-BACK FAILED: a bad speech id was accepted'; exception when check_violation then null; end;
--   update studio.part_b_entries set withdrawn_at = now() where id = e;
--   insert into studio.part_b_entries (fid, speech_id, scene, draft_id, board_version) values (f, 'read-back-test', 'study', d, v);
--   select count(*) into n from studio.part_b_entries where fid = f and speech_id = 'read-back-test';
--   if n <> 2 then raise exception 'READ-BACK FAILED: expected the withdrawn entry and the new one, found %', n; end if;
--   delete from studio.part_b_entries where fid = f and speech_id = 'read-back-test';
--   delete from studio.voice_boards where draft_id = d and fid = f and version = v;
--   raise notice 'READ-BACK PASSED';
-- end $$;
-- rollback;

-- ===================================================================================================== D. undo
-- Only if the release is withdrawn, and only while nobody has entered: it refuses ("UNDO REFUSED") once any entry
-- exists, so the kept entries are never dropped with the table.
-- begin;
-- do $$ begin
--   if to_regclass('studio.part_b_entries') is not null and exists (select 1 from studio.part_b_entries) then
--     raise exception 'UNDO REFUSED: entries exist, and an entry is kept even when withdrawn'; end if;
-- end $$;
-- drop table if exists studio.part_b_entries;
-- commit;
