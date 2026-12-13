-- NEXT_groups_discord.sql: working groups in Discord (Nate, 2026-12-07; docs/proposals/working-groups-studio.md, "Later:
-- working in Discord"; docs/proposals/working-groups-discord.md). A Discord thread linked to one Shot or Design, and where
-- each note came from (the site, or Discord). Unnumbered on its branch (groups-discord); it takes the next free number at
-- merge, checked against origin/main and production. NOT APPLIED anywhere. Drafted by the coding agent (Claude, a closed
-- model by Anthropic); tested in PGlite by the agent (npm run test:groups-discord: every migration before it, then A,
-- B, B again, C, D refused with a Discord note on record, D, B again). Requires 0060_working_groups.sql.
--
-- MUST RUN AS postgres (the role that owns the `studio` schema), in the Supabase SQL Editor. Four parts, in order:
-- A. the dry run (the migration's own SQL, ending in `rollback;`: it changes nothing), B. the migration (ending in
-- `commit;`), C. the read-back (rights by has_*_privilege; a realistic linked thread and notes from the site and from
-- Discord, inside a transaction that ends in `rollback;`; it ends "READ-BACK PASSED"), and D. the undo, refused once a
-- thread is linked or a note came from Discord. Safe to run twice.
--
-- What it changes:
--  1. studio.group_discord_threads (new): a Discord thread or channel (its id), linked by a group's lead to one Shot or
--     Design. /note in that thread adds to its shown Version; "Add as note" works there. One Shot or Design per thread;
--     linking again moves it.
--  2. studio.group_notes gains `via` ('site', the default, or 'discord') and `discord` (for a note from Discord: the
--     message or command it came from, its thread, when it was written and who added it). A note from Discord must
--     say where it came from; a note from the site has none.
--  3. Rights: studio_writer reads, links, relinks and unlinks threads (the site lets only the group's lead do it);
--     anon and authenticated get nothing. Notes keep their rights (studio_writer inserts and deletes them).

-- A. DRY RUN: the migration below, ending in rollback; nothing is kept. Expect no error.
begin;
-- 1. A Discord thread (or channel) linked to one Shot or Design.
create table if not exists studio.group_discord_threads (
  channel_id text primary key check (channel_id ~ '^[0-9]{17,20}$'),
  item_id bigint not null references studio.group_items(id),
  linked_by bigint not null check (linked_by <> 0),
  linked_at timestamptz not null default now()
);
create index if not exists group_discord_threads_item on studio.group_discord_threads (item_id);

-- 2. Where a note came from: the site (as before) or Discord, with the message or command it came from.
alter table studio.group_notes add column if not exists via text not null default 'site';
alter table studio.group_notes drop constraint if exists group_notes_via;
alter table studio.group_notes add constraint group_notes_via check (via in ('site', 'discord'));
alter table studio.group_notes add column if not exists discord jsonb;
alter table studio.group_notes drop constraint if exists group_notes_discord;
alter table studio.group_notes add constraint group_notes_discord
  check ((via = 'discord') = (discord is not null) and (discord is null or jsonb_typeof(discord) = 'object'));

-- 3. Rights.
alter table studio.group_discord_threads enable row level security;
drop policy if exists writer_read on studio.group_discord_threads;
create policy writer_read on studio.group_discord_threads for select to studio_writer using (true);
drop policy if exists writer_insert on studio.group_discord_threads;
create policy writer_insert on studio.group_discord_threads for insert to studio_writer with check (true);
drop policy if exists writer_update on studio.group_discord_threads;
create policy writer_update on studio.group_discord_threads for update to studio_writer using (true) with check (true);
drop policy if exists writer_delete on studio.group_discord_threads;
create policy writer_delete on studio.group_discord_threads for delete to studio_writer using (true);
revoke all on studio.group_discord_threads from public, anon, authenticated;
revoke all on studio.group_discord_threads from studio_writer;
grant select, insert, update, delete on studio.group_discord_threads to studio_writer;
rollback;

-- B. MIGRATION. Expect COMMIT.
begin;
-- 1. A Discord thread (or channel) linked to one Shot or Design.
create table if not exists studio.group_discord_threads (
  channel_id text primary key check (channel_id ~ '^[0-9]{17,20}$'),
  item_id bigint not null references studio.group_items(id),
  linked_by bigint not null check (linked_by <> 0),
  linked_at timestamptz not null default now()
);
create index if not exists group_discord_threads_item on studio.group_discord_threads (item_id);

-- 2. Where a note came from: the site (as before) or Discord, with the message or command it came from.
alter table studio.group_notes add column if not exists via text not null default 'site';
alter table studio.group_notes drop constraint if exists group_notes_via;
alter table studio.group_notes add constraint group_notes_via check (via in ('site', 'discord'));
alter table studio.group_notes add column if not exists discord jsonb;
alter table studio.group_notes drop constraint if exists group_notes_discord;
alter table studio.group_notes add constraint group_notes_discord
  check ((via = 'discord') = (discord is not null) and (discord is null or jsonb_typeof(discord) = 'object'));

-- 3. Rights.
alter table studio.group_discord_threads enable row level security;
drop policy if exists writer_read on studio.group_discord_threads;
create policy writer_read on studio.group_discord_threads for select to studio_writer using (true);
drop policy if exists writer_insert on studio.group_discord_threads;
create policy writer_insert on studio.group_discord_threads for insert to studio_writer with check (true);
drop policy if exists writer_update on studio.group_discord_threads;
create policy writer_update on studio.group_discord_threads for update to studio_writer using (true) with check (true);
drop policy if exists writer_delete on studio.group_discord_threads;
create policy writer_delete on studio.group_discord_threads for delete to studio_writer using (true);
revoke all on studio.group_discord_threads from public, anon, authenticated;
revoke all on studio.group_discord_threads from studio_writer;
grant select, insert, update, delete on studio.group_discord_threads to studio_writer;
commit;

-- C. READ-BACK (after B), as postgres. Expect "READ-BACK PASSED".
begin;
do $$
declare b bigint; it bigint; it2 bigint; r1 bigint; v1 bigint; n_site bigint; n_dc bigint; v record;
begin
  -- Rights: studio_writer reads and writes thread links; anon and authenticated nothing; notes as before.
  if not (has_table_privilege('studio_writer', 'studio.group_discord_threads', 'select') and has_table_privilege('studio_writer', 'studio.group_discord_threads', 'insert')
          and has_table_privilege('studio_writer', 'studio.group_discord_threads', 'update') and has_table_privilege('studio_writer', 'studio.group_discord_threads', 'delete')) then
    raise exception 'READ-BACK FAILED: studio_writer cannot link threads'; end if;
  if has_table_privilege('anon', 'studio.group_discord_threads', 'select') or has_table_privilege('authenticated', 'studio.group_discord_threads', 'select')
     or has_table_privilege('anon', 'studio.group_discord_threads', 'insert') or has_table_privilege('authenticated', 'studio.group_discord_threads', 'insert') then
    raise exception 'READ-BACK FAILED: anon or authenticated can reach thread links'; end if;
  if not (has_table_privilege('studio_writer', 'studio.group_notes', 'insert') and has_table_privilege('studio_writer', 'studio.group_notes', 'delete')) then
    raise exception 'READ-BACK FAILED: studio_writer lost its rights on notes'; end if;

  -- Realistic rows: a Scene with two Shots and a Version, in Nate's group.
  insert into studio.group_boards (group_key, kind, title, created_by) values ('ep1', 'scene', 'Cold open (read-back)', 6786) returning id into b;
  insert into studio.group_items (board_id, board_kind, kind, label, created_by) values (b, 'scene', 'shot', 'F21 (read-back)', 6786) returning id into it;
  insert into studio.group_items (board_id, board_kind, kind, label, created_by) values (b, 'scene', 'shot', 'F22 (read-back)', 6786) returning id into it2;
  insert into studio.group_runs (group_key, changes, cap_usd, approved_by, approved_words) values ('ep1', '[]', 1, 6786, 'go (read-back)') returning id into r1;
  select * into v from studio.group_add_version(it, r1, null, 'model', 'groups/versions/ep1/d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2.png', repeat('d', 64), 1536, 1024,
    '{"model": "openai/gpt-image-2.5-sunburst", "model_version": "x", "prompt": "the classroom", "rerun": "a re-run gives a close match, not the same picture"}', 0.067, 6786, null, 'Claude', '[]', null);
  v1 := v.id;
  -- The lead links a thread to F21, then moves it to F22, then back.
  insert into studio.group_discord_threads (channel_id, item_id, linked_by) values ('1312345678901234567', it, 6786);
  update studio.group_discord_threads set item_id = it2, linked_by = 6786, linked_at = now() where channel_id = '1312345678901234567';
  update studio.group_discord_threads set item_id = it where channel_id = '1312345678901234567';
  if (select item_id from studio.group_discord_threads where channel_id = '1312345678901234567') <> it then
    raise exception 'READ-BACK FAILED: a thread link was not kept'; end if;
  begin
    insert into studio.group_discord_threads (channel_id, item_id, linked_by) values ('not-a-discord-id', it, 6786);
    raise exception 'READ-BACK FAILED: a thread id that isn''t Discord''s was kept';
  exception when check_violation then null; end;
  -- A note from the site says nothing about Discord; one from Discord says where it came from.
  insert into studio.group_notes (version_id, person, body, kind) values (v1, 193912, 'The desks feel too clean.', 'note') returning id into n_site;
  if (select via from studio.group_notes where id = n_site) <> 'site' or (select discord from studio.group_notes where id = n_site) is not null then
    raise exception 'READ-BACK FAILED: a note from the site is not marked as from the site'; end if;
  insert into studio.group_notes (version_id, person, body, kind, via, discord) values (v1, 6786, 'Make the posters animals, not people.', 'change', 'discord',
    jsonb_build_object('from', 'ask', 'channel_id', '1312345678901234567', 'interaction_id', '1312345678901234999', 'at', '2026-12-07T03:00:00Z', 'added_by', 6786)) returning id into n_dc;
  begin
    insert into studio.group_notes (version_id, person, body, kind, via) values (v1, 6786, 'no source', 'note', 'discord');
    raise exception 'READ-BACK FAILED: a note from Discord without where it came from was kept';
  exception when check_violation then null; end;
  begin
    insert into studio.group_notes (version_id, person, body, kind, via, discord) values (v1, 6786, 'x', 'note', 'site', '{"from": "note"}');
    raise exception 'READ-BACK FAILED: a site note with a Discord source was kept';
  exception when check_violation then null; end;
  begin
    insert into studio.group_notes (version_id, person, body, kind, via) values (v1, 6786, 'x', 'note', 'slack');
    raise exception 'READ-BACK FAILED: a note from an unknown place was kept';
  exception when check_violation then null; end;
  -- Removed: the notes and the link (realistic rows delete cleanly).
  delete from studio.group_notes where id in (n_site, n_dc);
  delete from studio.group_discord_threads where channel_id = '1312345678901234567';
  if exists (select 1 from studio.group_discord_threads where channel_id = '1312345678901234567') then raise exception 'READ-BACK FAILED: unlinking left the link'; end if;
  raise notice 'READ-BACK PASSED';
end $$;
rollback;

-- D. UNDO, only if the release is withdrawn. Refused once a thread is linked or a note came from Discord. Paste without the "-- ".
-- begin;
-- do $$ begin
--   if exists (select 1 from studio.group_discord_threads) or exists (select 1 from studio.group_notes where via = 'discord') then
--     raise exception 'UNDO REFUSED: Discord has been used'; end if;
-- end $$;
-- alter table studio.group_notes drop constraint if exists group_notes_discord;
-- alter table studio.group_notes drop constraint if exists group_notes_via;
-- alter table studio.group_notes drop column if exists discord;
-- alter table studio.group_notes drop column if exists via;
-- drop table if exists studio.group_discord_threads;
-- commit;
