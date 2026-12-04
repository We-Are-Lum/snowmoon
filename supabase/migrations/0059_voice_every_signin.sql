-- 0059_voice_every_signin.sql: the Ephelion challenge opens to every way to sign in (Nate, 2026-12-04), with one free try
-- ever for those who pass the site's free check. Branch ephelion-open-all. APPLIED by Nate in production on 2026-12-04
-- (A, B and C: the read-back succeeded). Numbered at merge on 2026-12-04 (was NEXT_voice_every_signin.sql),
-- after main's 0058. Drafted by the coding agent (Claude, a closed model by
-- Anthropic). Tested on in-memory PGlite against every numbered migration (npm run test:voice-every-signin-sql).
--
-- MUST RUN AS postgres (the role that owns the `studio` schema), in the Supabase SQL Editor. Four parts, in order:
-- A. the dry run (the migration's own SQL, ending in `rollback;`: it changes nothing), B. the migration (ending in
-- `commit;`), C. the read-back (rights by has_*_privilege; a wallet person's draft and ask, a Lens person's report on the
-- log, the free try used, refused and given back, all inside a transaction that ends in `rollback;`; it ends
-- "READ-BACK PASSED"), and D. the undo, refused once a non-Farcaster person has a voice row. Safe to run twice.
--
-- What it is for. The voice tables (0044, 0046, 0054) accepted only Farcaster IDs (fid > 0), so wallet, Lens and Bluesky
-- sign-ins couldn't record at all. Now any non-zero person. And studio.voice_free_tries keeps who used their free try,
-- as counts only.
--
-- Safe with today's live code: the voice pages let in only admins and testers (all Farcaster IDs) until this branch
-- ships; the widened checks accept every row the old ones did; nothing calls the new functions yet.

-- A. DRY RUN: the migration below, ending in rollback; nothing is kept. Expect no error.
begin;
-- Every voice table takes any signed-in person: a Farcaster ID (positive), or a wallet, Lens or Bluesky person number
-- (negative). Never 0. Every row the old checks accepted is still accepted.
alter table studio.voice_asks drop constraint if exists voice_asks_fid_check;
alter table studio.voice_asks add constraint voice_asks_fid_check check (fid <> 0);
alter table studio.voice_drafts drop constraint if exists voice_drafts_fid_check;
alter table studio.voice_drafts add constraint voice_drafts_fid_check check (fid <> 0);
alter table studio.voice_boards drop constraint if exists voice_boards_fid_check;
alter table studio.voice_boards add constraint voice_boards_fid_check check (fid <> 0);
alter table studio.voice_board_asks drop constraint if exists voice_board_asks_fid_check;
alter table studio.voice_board_asks add constraint voice_board_asks_fid_check check (fid <> 0);
alter table studio.voice_board_pictures drop constraint if exists voice_board_pictures_fid_check;
alter table studio.voice_board_pictures add constraint voice_board_pictures_fid_check check (fid <> 0);
alter table studio.voice_guide_messages drop constraint if exists voice_guide_messages_fid_check;
alter table studio.voice_guide_messages add constraint voice_guide_messages_fid_check check (fid <> 0);
alter table studio.voice_publications drop constraint if exists voice_publications_fid_check;
alter table studio.voice_publications add constraint voice_publications_fid_check check (fid <> 0);
-- The takes log: a reader reporting a take may be any signed-in person too; moderators, maintainers and rules as before
-- (0057: the author already could be).
alter table studio.voice_publication_log drop constraint if exists voice_publication_log_by_fid_check;
alter table studio.voice_publication_log add constraint voice_publication_log_by_fid_check check (by_fid >= 0 or (role in ('author', 'reader') and by_fid <> 0));

-- The free try (Nate, 2026-12-04: "one free entry ever"): one whole conversion and up to 3 redone sentences, once per
-- person, for those who pass the site's free check (checked by the site before it asks). Only the counts are kept.
create table if not exists studio.voice_free_tries (
  person bigint primary key check (person <> 0),
  claimed_at timestamptz not null default now(),
  wholes int not null default 0 check (wholes between 0 and 1),
  sentences int not null default 0 check (sentences between 0 and 3),
  updated_at timestamptz not null default now()
);
alter table studio.voice_free_tries enable row level security;
drop policy if exists writer_read on studio.voice_free_tries;
create policy writer_read on studio.voice_free_tries for select to studio_writer using (true);
revoke all on studio.voice_free_tries from public, anon, authenticated;
revoke all on studio.voice_free_tries from studio_writer;
grant select on studio.voice_free_tries to studio_writer;

-- Use one part of the free try: 'whole' (the one whole conversion) or 'sentence' (a redone sentence, after the whole and
-- at most 3). True for the request that may go ahead; false once that part is used. One at a time per person.
create or replace function studio.use_voice_free_try(p_person bigint, p_kind text) returns boolean
language plpgsql security definer set search_path = studio, pg_temp as $fn$
begin
  if p_person = 0 then raise exception 'no one' using errcode = '22023'; end if;
  if p_kind not in ('whole', 'sentence') then raise exception 'not a part of the free try' using errcode = '22023'; end if;
  -- A 64-bit lock key from the person number: a Lens or Bluesky person number is outside int's range (0051).
  perform pg_advisory_xact_lock(hashtextextended('snowmoon.voice.free:' || p_person::text, 0));
  insert into studio.voice_free_tries (person) values (p_person) on conflict (person) do nothing;
  if p_kind = 'whole' then
    update studio.voice_free_tries set wholes = 1, updated_at = now() where person = p_person and wholes = 0;
  else
    update studio.voice_free_tries set sentences = sentences + 1, updated_at = now() where person = p_person and wholes = 1 and sentences < 3;
  end if;
  return found;
end $fn$;
-- The conversion failed before anything was charged: that part is given back (a whole only while no sentence was used).
create or replace function studio.give_back_voice_free_try(p_person bigint, p_kind text) returns boolean
language plpgsql security definer set search_path = studio, pg_temp as $fn$
begin
  perform pg_advisory_xact_lock(hashtextextended('snowmoon.voice.free:' || p_person::text, 0));
  if p_kind = 'whole' then
    update studio.voice_free_tries set wholes = 0, updated_at = now() where person = p_person and wholes = 1 and sentences = 0;
  else
    update studio.voice_free_tries set sentences = sentences - 1, updated_at = now() where person = p_person and sentences > 0;
  end if;
  return found;
end $fn$;
revoke all on function studio.use_voice_free_try(bigint, text), studio.give_back_voice_free_try(bigint, text) from public, anon, authenticated;
grant execute on function studio.use_voice_free_try(bigint, text), studio.give_back_voice_free_try(bigint, text) to studio_writer;
rollback;

-- B. MIGRATION.
begin;
-- Every voice table takes any signed-in person: a Farcaster ID (positive), or a wallet, Lens or Bluesky person number
-- (negative). Never 0. Every row the old checks accepted is still accepted.
alter table studio.voice_asks drop constraint if exists voice_asks_fid_check;
alter table studio.voice_asks add constraint voice_asks_fid_check check (fid <> 0);
alter table studio.voice_drafts drop constraint if exists voice_drafts_fid_check;
alter table studio.voice_drafts add constraint voice_drafts_fid_check check (fid <> 0);
alter table studio.voice_boards drop constraint if exists voice_boards_fid_check;
alter table studio.voice_boards add constraint voice_boards_fid_check check (fid <> 0);
alter table studio.voice_board_asks drop constraint if exists voice_board_asks_fid_check;
alter table studio.voice_board_asks add constraint voice_board_asks_fid_check check (fid <> 0);
alter table studio.voice_board_pictures drop constraint if exists voice_board_pictures_fid_check;
alter table studio.voice_board_pictures add constraint voice_board_pictures_fid_check check (fid <> 0);
alter table studio.voice_guide_messages drop constraint if exists voice_guide_messages_fid_check;
alter table studio.voice_guide_messages add constraint voice_guide_messages_fid_check check (fid <> 0);
alter table studio.voice_publications drop constraint if exists voice_publications_fid_check;
alter table studio.voice_publications add constraint voice_publications_fid_check check (fid <> 0);
-- The takes log: a reader reporting a take may be any signed-in person too; moderators, maintainers and rules as before
-- (0057: the author already could be).
alter table studio.voice_publication_log drop constraint if exists voice_publication_log_by_fid_check;
alter table studio.voice_publication_log add constraint voice_publication_log_by_fid_check check (by_fid >= 0 or (role in ('author', 'reader') and by_fid <> 0));

-- The free try (Nate, 2026-12-04: "one free entry ever"): one whole conversion and up to 3 redone sentences, once per
-- person, for those who pass the site's free check (checked by the site before it asks). Only the counts are kept.
create table if not exists studio.voice_free_tries (
  person bigint primary key check (person <> 0),
  claimed_at timestamptz not null default now(),
  wholes int not null default 0 check (wholes between 0 and 1),
  sentences int not null default 0 check (sentences between 0 and 3),
  updated_at timestamptz not null default now()
);
alter table studio.voice_free_tries enable row level security;
drop policy if exists writer_read on studio.voice_free_tries;
create policy writer_read on studio.voice_free_tries for select to studio_writer using (true);
revoke all on studio.voice_free_tries from public, anon, authenticated;
revoke all on studio.voice_free_tries from studio_writer;
grant select on studio.voice_free_tries to studio_writer;

-- Use one part of the free try: 'whole' (the one whole conversion) or 'sentence' (a redone sentence, after the whole and
-- at most 3). True for the request that may go ahead; false once that part is used. One at a time per person.
create or replace function studio.use_voice_free_try(p_person bigint, p_kind text) returns boolean
language plpgsql security definer set search_path = studio, pg_temp as $fn$
begin
  if p_person = 0 then raise exception 'no one' using errcode = '22023'; end if;
  if p_kind not in ('whole', 'sentence') then raise exception 'not a part of the free try' using errcode = '22023'; end if;
  -- A 64-bit lock key from the person number: a Lens or Bluesky person number is outside int's range (0051).
  perform pg_advisory_xact_lock(hashtextextended('snowmoon.voice.free:' || p_person::text, 0));
  insert into studio.voice_free_tries (person) values (p_person) on conflict (person) do nothing;
  if p_kind = 'whole' then
    update studio.voice_free_tries set wholes = 1, updated_at = now() where person = p_person and wholes = 0;
  else
    update studio.voice_free_tries set sentences = sentences + 1, updated_at = now() where person = p_person and wholes = 1 and sentences < 3;
  end if;
  return found;
end $fn$;
-- The conversion failed before anything was charged: that part is given back (a whole only while no sentence was used).
create or replace function studio.give_back_voice_free_try(p_person bigint, p_kind text) returns boolean
language plpgsql security definer set search_path = studio, pg_temp as $fn$
begin
  perform pg_advisory_xact_lock(hashtextextended('snowmoon.voice.free:' || p_person::text, 0));
  if p_kind = 'whole' then
    update studio.voice_free_tries set wholes = 0, updated_at = now() where person = p_person and wholes = 1 and sentences = 0;
  else
    update studio.voice_free_tries set sentences = sentences - 1, updated_at = now() where person = p_person and sentences > 0;
  end if;
  return found;
end $fn$;
revoke all on function studio.use_voice_free_try(bigint, text), studio.give_back_voice_free_try(bigint, text) from public, anon, authenticated;
grant execute on function studio.use_voice_free_try(bigint, text), studio.give_back_voice_free_try(bigint, text) to studio_writer;
commit;

-- C. READ-BACK (as postgres): everything inside one transaction that ends in rollback; nothing is kept.
-- begin;
-- do $rb$
-- declare d uuid; ok boolean; n int;
-- begin
--   -- Rights: studio_writer reads the free tries and runs the two functions; can't write the table itself.
--   if not has_table_privilege('studio_writer', 'studio.voice_free_tries', 'select') or has_table_privilege('studio_writer', 'studio.voice_free_tries', 'insert')
--      or has_table_privilege('studio_writer', 'studio.voice_free_tries', 'update') or has_table_privilege('studio_writer', 'studio.voice_free_tries', 'delete') then
--     raise exception 'READ-BACK FAILED: studio_writer''s rights on voice_free_tries';
--   end if;
--   if not has_function_privilege('studio_writer', 'studio.use_voice_free_try(bigint, text)', 'execute') or not has_function_privilege('studio_writer', 'studio.give_back_voice_free_try(bigint, text)', 'execute')
--      or has_function_privilege('anon', 'studio.use_voice_free_try(bigint, text)', 'execute') then
--     raise exception 'READ-BACK FAILED: who may run the free-try functions';
--   end if;
--   -- A wallet person (negative) asks and keeps a private draft, as the recorder does: a realistic row, then deleted.
--   insert into studio.voice_asks (fid) values (-90001);
--   insert into studio.voice_drafts (fid, kind, speech_id, preset_id, recipe)
--     values (-90001, 'performance', 'doing-fine-v2', 'ephelion-warm-lecturer', '{"provider":"elevenlabs","model":"eleven_multilingual_sts_v2","takes":[{"takeSha256":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}]}') returning id into d;
--   delete from studio.voice_drafts where id = d;
--   delete from studio.voice_asks where fid = -90001;
--   -- 0 is still no one.
--   begin
--     insert into studio.voice_asks (fid) values (0);
--     raise exception 'READ-BACK FAILED: a voice row for person 0 was accepted';
--   exception when check_violation then null;
--   end;
--   -- The free try: the whole once, 3 sentences, a 4th refused; a second whole refused; a sentence given back.
--   ok := studio.use_voice_free_try(-90002, 'sentence'); if ok then raise exception 'READ-BACK FAILED: a sentence before the whole'; end if;
--   ok := studio.use_voice_free_try(-90002, 'whole'); if not ok then raise exception 'READ-BACK FAILED: the whole refused'; end if;
--   ok := studio.use_voice_free_try(-90002, 'whole'); if ok then raise exception 'READ-BACK FAILED: a second whole accepted'; end if;
--   for n in 1..3 loop ok := studio.use_voice_free_try(-90002, 'sentence'); if not ok then raise exception 'READ-BACK FAILED: sentence % refused', n; end if; end loop;
--   ok := studio.use_voice_free_try(-90002, 'sentence'); if ok then raise exception 'READ-BACK FAILED: a 4th sentence accepted'; end if;
--   ok := studio.give_back_voice_free_try(-90002, 'sentence'); if not ok then raise exception 'READ-BACK FAILED: a sentence not given back'; end if;
--   ok := studio.use_voice_free_try(-90002, 'sentence'); if not ok then raise exception 'READ-BACK FAILED: the given-back sentence not usable'; end if;
--   ok := studio.give_back_voice_free_try(-90002, 'whole'); if ok then raise exception 'READ-BACK FAILED: the whole given back after sentences'; end if;
--   select count(*) into n from studio.voice_free_tries where person = -90002 and wholes = 1 and sentences = 3;
--   if n <> 1 then raise exception 'READ-BACK FAILED: the free try''s counts'; end if;
--   delete from studio.voice_free_tries where person = -90002;
--   raise notice 'READ-BACK PASSED';
-- end $rb$;
-- rollback;

-- D. UNDO (as postgres): only while no non-Farcaster person has a voice row and no free try is on record.
-- begin;
-- do $undo$
-- begin
--   if exists (select 1 from studio.voice_free_tries) or exists (select 1 from studio.voice_drafts where fid < 0) or exists (select 1 from studio.voice_asks where fid < 0)
--      or exists (select 1 from studio.voice_publications where fid < 0) or exists (select 1 from studio.voice_publication_log where by_fid < 0 and role = 'reader') then
--     raise exception 'UNDO REFUSED: non-Farcaster voice rows or free tries are on record';
--   end if;
-- end $undo$;
-- drop function if exists studio.use_voice_free_try(bigint, text);
-- drop function if exists studio.give_back_voice_free_try(bigint, text);
-- drop table if exists studio.voice_free_tries;
-- alter table studio.voice_publication_log drop constraint if exists voice_publication_log_by_fid_check;
-- alter table studio.voice_publication_log add constraint voice_publication_log_by_fid_check check (by_fid >= 0 or (role = 'author' and by_fid <> 0));
-- alter table studio.voice_asks drop constraint if exists voice_asks_fid_check;
-- alter table studio.voice_asks add constraint voice_asks_fid_check check (fid > 0);
-- alter table studio.voice_drafts drop constraint if exists voice_drafts_fid_check;
-- alter table studio.voice_drafts add constraint voice_drafts_fid_check check (fid > 0);
-- alter table studio.voice_boards drop constraint if exists voice_boards_fid_check;
-- alter table studio.voice_boards add constraint voice_boards_fid_check check (fid > 0);
-- alter table studio.voice_board_asks drop constraint if exists voice_board_asks_fid_check;
-- alter table studio.voice_board_asks add constraint voice_board_asks_fid_check check (fid > 0);
-- alter table studio.voice_board_pictures drop constraint if exists voice_board_pictures_fid_check;
-- alter table studio.voice_board_pictures add constraint voice_board_pictures_fid_check check (fid > 0);
-- alter table studio.voice_guide_messages drop constraint if exists voice_guide_messages_fid_check;
-- alter table studio.voice_guide_messages add constraint voice_guide_messages_fid_check check (fid > 0);
-- alter table studio.voice_publications drop constraint if exists voice_publications_fid_check;
-- alter table studio.voice_publications add constraint voice_publications_fid_check check (fid > 0);
-- commit;
