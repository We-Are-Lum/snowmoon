-- 0067_part_b_publications.sql: Part B's published storyboards (Nate, 2026-12-15: "a 'Publish your storyboard' step for
-- a saved Part B storyboard: a public page anyone with the link can watch … The person can unpublish it. Anything not
-- published stays private."). Branch part-b-publish. Numbered 0067 on 2026-12-15 (was NEXT_part_b_publications.sql): the next
-- free number after main's 0066, checked against origin/main; the SQL is unchanged by the renumbering. APPLIED by the
-- owner in production on 2026-12-15 (A, B and C each ran with Success; C raises on any failure or skip, so it passed),
-- after his own tests of the file. Drafted by the coding agent (Claude, a closed model by
-- Anthropic). Tested by Claude on in-memory PGlite with every migration on main (npm run test:voice, section PB) and on a
-- real Postgres 17 (npm run test:part-b-entries, which also runs this file's read-back).
-- Requires 0044 (studio.voice_boards), 0046 (its per-person version index voice_boards_owner_version) and 0059.
--
-- MUST RUN AS postgres (the role that owns the `studio` schema), in the Supabase SQL Editor. Four parts, in order:
-- A. the dry run (the migration's own SQL, ending in `rollback;`: it changes nothing), B. the migration (ending in
-- `commit;`), C. the read-back (after B: the rights, then a realistic storyboard published, published again and
-- unpublished as the site does it, with the bad ones refused, all inside a transaction that ends in `rollback;`; it ends
-- "READ-BACK PASSED"; it sets no role, as the SQL Editor can't), and D. the undo, only if the release is withdrawn.
-- Safe to run twice. Additive: one new table; nothing else changes.
--
-- What it is for. studio.part_b_publications: a person's published Part B storyboard, one saved board version (a row of
-- studio.voice_boards: the take's draft, the person, the version), at a public page /ephelion/storyboard/<id>. One live
-- publication per person per speech: publishing a newer version unpublishes the one before (unpublished_at) in the same
-- transaction, so the log keeps every publication; a link that was unpublished stays unpublished. `name` is the byline
-- shown on the page, as the site read it at publishing (a Farcaster name, a wallet's shortened address, a Lens or
-- Bluesky handle), or null for none. studio_writer may select, insert the publication's own columns, and set
-- unpublished_at once; never delete, never rewrite a publication. The page is served by the site (as studio_writer):
-- no policy or grant for anon or authenticated. Part B's entries (0065) are left as they are.

-- ===================================================================================================== A. dry run
begin;
create table if not exists studio.part_b_publications (
  id uuid primary key default gen_random_uuid(),
  fid bigint not null check (fid <> 0),
  speech_id text not null check (speech_id ~ '^[a-z0-9-]{1,80}$'),
  scene text not null check (scene ~ '^[a-z0-9-]{1,40}$'),
  draft_id uuid not null,
  board_version int not null check (board_version between 1 and 10000),
  name text check (name is null or char_length(name) between 1 and 100),
  published_at timestamptz not null default now(),
  unpublished_at timestamptz,
  check (unpublished_at is null or unpublished_at >= published_at),
  foreign key (draft_id, fid, board_version) references studio.voice_boards (draft_id, fid, version)
);
create unique index if not exists part_b_publications_live on studio.part_b_publications (fid, speech_id) where unpublished_at is null;
alter table studio.part_b_publications enable row level security;
drop policy if exists writer_read on studio.part_b_publications;
drop policy if exists writer_insert on studio.part_b_publications;
drop policy if exists writer_unpublish on studio.part_b_publications;
create policy writer_read on studio.part_b_publications for select to studio_writer using (true);
create policy writer_insert on studio.part_b_publications for insert to studio_writer with check (unpublished_at is null);
create policy writer_unpublish on studio.part_b_publications for update to studio_writer using (unpublished_at is null) with check (unpublished_at is not null and unpublished_at <= now());
-- The schema's default privileges give studio_writer (and, in production, service_role) more on a new table: all of it
-- is taken back first, then only what is written here is granted.
revoke all on studio.part_b_publications from public, anon, authenticated, studio_writer, service_role;
grant select on studio.part_b_publications to studio_writer;
-- Insert on the publication's own columns only: id, published_at and unpublished_at always take their defaults.
grant insert (fid, speech_id, scene, draft_id, board_version, name) on studio.part_b_publications to studio_writer;
grant update (unpublished_at) on studio.part_b_publications to studio_writer;
rollback;

-- ===================================================================================================== B. migration
begin;
create table if not exists studio.part_b_publications (
  id uuid primary key default gen_random_uuid(),
  fid bigint not null check (fid <> 0),
  speech_id text not null check (speech_id ~ '^[a-z0-9-]{1,80}$'),
  scene text not null check (scene ~ '^[a-z0-9-]{1,40}$'),
  draft_id uuid not null,
  board_version int not null check (board_version between 1 and 10000),
  name text check (name is null or char_length(name) between 1 and 100),
  published_at timestamptz not null default now(),
  unpublished_at timestamptz,
  check (unpublished_at is null or unpublished_at >= published_at),
  foreign key (draft_id, fid, board_version) references studio.voice_boards (draft_id, fid, version)
);
create unique index if not exists part_b_publications_live on studio.part_b_publications (fid, speech_id) where unpublished_at is null;
alter table studio.part_b_publications enable row level security;
drop policy if exists writer_read on studio.part_b_publications;
drop policy if exists writer_insert on studio.part_b_publications;
drop policy if exists writer_unpublish on studio.part_b_publications;
create policy writer_read on studio.part_b_publications for select to studio_writer using (true);
create policy writer_insert on studio.part_b_publications for insert to studio_writer with check (unpublished_at is null);
create policy writer_unpublish on studio.part_b_publications for update to studio_writer using (unpublished_at is null) with check (unpublished_at is not null and unpublished_at <= now());
revoke all on studio.part_b_publications from public, anon, authenticated, studio_writer, service_role;
grant select on studio.part_b_publications to studio_writer;
grant insert (fid, speech_id, scene, draft_id, board_version, name) on studio.part_b_publications to studio_writer;
grant update (unpublished_at) on studio.part_b_publications to studio_writer;
commit;

-- ===================================================================================================== C. read-back
-- begin;
-- do $$
-- declare d uuid; f bigint; v int; p uuid; n int;
-- begin
--   if not has_table_privilege('studio_writer', 'studio.part_b_publications', 'select') or has_table_privilege('studio_writer', 'studio.part_b_publications', 'insert')
--      or has_table_privilege('studio_writer', 'studio.part_b_publications', 'delete') or has_table_privilege('studio_writer', 'studio.part_b_publications', 'truncate')
--      or has_table_privilege('anon', 'studio.part_b_publications', 'select') or has_table_privilege('authenticated', 'studio.part_b_publications', 'select')
--      or has_table_privilege('service_role', 'studio.part_b_publications', 'delete') or has_table_privilege('service_role', 'studio.part_b_publications', 'select')
--      or not has_column_privilege('studio_writer', 'studio.part_b_publications', 'unpublished_at', 'update') or has_column_privilege('studio_writer', 'studio.part_b_publications', 'board_version', 'update')
--      or has_column_privilege('studio_writer', 'studio.part_b_publications', 'name', 'update') then
--     raise exception 'READ-BACK FAILED: the rights are not as written'; end if;
--   if has_column_privilege('studio_writer', 'studio.part_b_publications', 'published_at', 'insert') or has_column_privilege('studio_writer', 'studio.part_b_publications', 'unpublished_at', 'insert')
--      or has_column_privilege('studio_writer', 'studio.part_b_publications', 'id', 'insert') or not has_column_privilege('studio_writer', 'studio.part_b_publications', 'name', 'insert') then
--     raise exception 'READ-BACK FAILED: studio_writer can set a publication''s id or dates, or can''t write its name'; end if;
--   if not exists (select 1 from pg_policies where schemaname = 'studio' and tablename = 'part_b_publications' and policyname = 'writer_unpublish' and with_check ~ 'unpublished_at <= now\(\)') then
--     raise exception 'READ-BACK FAILED: an unpublishing could be dated in the future'; end if;
--   -- A realistic publication: a saved board as the site saves one (a Part B board is a voice_boards row marked
--   -- scene.partB), written here inside this transaction on an existing draft, then published, published again,
--   -- unpublished.
--   select draft_id, fid into d, f from studio.voice_boards order by made_at desc limit 1;
--   if d is null then raise exception 'READ-BACK SKIPPED: no saved board to publish (nothing is wrong; run it after the first board is saved)'; end if;
--   select coalesce(max(version), 0) + 1 into v from studio.voice_boards where draft_id = d and fid = f;
--   insert into studio.voice_boards (draft_id, fid, version, cuts, shots, scene)
--     values (d, f, v, '[8.4]', '[{"key":"p1","pick":"study-wide","start":0,"end":8.4},{"key":"p2","pick":"study-eyes","start":8.4,"end":47.53}]', '{"setting":"","kept":null,"partB":"study"}');
--   insert into studio.part_b_publications (fid, speech_id, scene, draft_id, board_version, name) values (f, 'read-back-test', 'study', d, v, 'naaate') returning id into p;
--   begin insert into studio.part_b_publications (fid, speech_id, scene, draft_id, board_version, name) values (f, 'read-back-test', 'study', d, v, 'naaate');
--     raise exception 'READ-BACK FAILED: two live publications for one person and speech'; exception when unique_violation then null; end;
--   begin insert into studio.part_b_publications (fid, speech_id, scene, draft_id, board_version, name) values (f, 'read-back-test-2', 'study', d, v + 1, null);
--     raise exception 'READ-BACK FAILED: a publication of a board version that does not exist'; exception when foreign_key_violation then null; end;
--   begin insert into studio.part_b_publications (fid, speech_id, scene, draft_id, board_version, name) values (f, 'Not A Speech', 'study', d, v, null);
--     raise exception 'READ-BACK FAILED: a bad speech id was accepted'; exception when check_violation then null; end;
--   begin insert into studio.part_b_publications (fid, speech_id, scene, draft_id, board_version, name) values (f, 'read-back-test-3', 'study', d, v, '');
--     raise exception 'READ-BACK FAILED: an empty name was accepted'; exception when check_violation then null; end;
--   update studio.part_b_publications set unpublished_at = now() where id = p;
--   insert into studio.part_b_publications (fid, speech_id, scene, draft_id, board_version, name) values (f, 'read-back-test', 'study', d, v, null);
--   select count(*) into n from studio.part_b_publications where fid = f and speech_id = 'read-back-test';
--   if n <> 2 then raise exception 'READ-BACK FAILED: expected the unpublished publication and the new one, found %', n; end if;
--   delete from studio.part_b_publications where fid = f and speech_id = 'read-back-test';
--   delete from studio.voice_boards where draft_id = d and fid = f and version = v;
--   raise notice 'READ-BACK PASSED';
-- end $$;
-- rollback;

-- ===================================================================================================== D. undo
-- Only if the release is withdrawn, and only while nobody has published: it refuses ("UNDO REFUSED") once any
-- publication exists, so the kept ones are never dropped with the table.
-- begin;
-- do $$ begin
--   if to_regclass('studio.part_b_publications') is not null and exists (select 1 from studio.part_b_publications) then
--     raise exception 'UNDO REFUSED: publications exist, and a publication is kept even when unpublished'; end if;
-- end $$;
-- drop table if exists studio.part_b_publications;
-- commit;
