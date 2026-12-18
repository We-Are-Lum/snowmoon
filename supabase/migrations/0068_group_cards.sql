-- 0068_group_cards.sql: a written card for each Design and each Study of a working group (Nate, 2026-12-15: "a written
-- card for each Design, beside its picture … A Study itself gets one card too"; his answers the same day: removal, the
-- three "Where it comes from" choices, 500 characters with a link for the two short parts). Numbered at merge,
-- 2026-12-17 (branch group-cards): main's last was 0067_part_b_publications.sql and no branch holds 0068. APPLIED by the
-- owner in production on 2026-12-17 (PT): A, B and C, one at a time. A showed 1 note checked; B showed card tables 2,
-- card functions 6, notes 1, all about exactly one thing; C showed READ-BACK PASSED. The agent's read-only checks: after A,
-- nothing there; after B, the tables with row-level security and the read policy, the rights (studio_writer reads, adds
-- and removes only through the two functions, can't erase; nothing for anon or authenticated), the notes' new column and
-- rule; after C, nothing kept. Drafted by the coding agent (Claude, a closed model by Anthropic); tested in PGlite by the
-- agent (npm run test:group-cards: every migration before it, then A, B, B again, C, and C on planted faults), and
-- on PostgreSQL 17.12 (production runs 17.6): main's migrations and production's three Discord migrations, then A, B and
-- C, then production's own code (main at bc93a09c) saving, reading, answering and deleting picture notes on the result.
-- Requires 0060_working_groups.sql. Independent of the group-review branch's migration (#303): either may run first.
--
-- MUST RUN AS postgres (the role that owns the `studio` schema), in the Supabase SQL Editor. Three parts, in order, one
-- at a time: A. the dry run (the migration's own SQL, then a check that every note already in the database is about
-- exactly one thing, ending in `rollback;`: it changes nothing; it ends by showing one row, the number of notes checked),
-- B. the migration (ending in `commit;`, then one read-only row: card tables 2, card functions 6, and the notes, every
-- one about exactly one thing), and C. the read-back (rights by has_*_privilege; a realistic Study and Designs
-- of ep1 with cards written by an agent and by members, a note on a card added and deleted, a card answered, removed by
-- its writer, a member's name taken off on an account's deletion, and refusals, inside a transaction that ends in `rollback;`, then one row, "READ-BACK PASSED", shown only if every check passed).
-- Each part is one transaction: on any error PostgreSQL stops there and keeps nothing of that part. Safe to run twice.
--
-- What it changes:
--  1. studio.group_card_versions (new): each Version of a Design's card (where it comes from: "From the book" or
--     "Builds on the book" with 1 to 6 book passages by block id, or "Invented"; why it's plausible and how the story
--     uses it, each up to 500 characters with an optional link) or of a Study's card (a summary of up to 600 characters
--     with an optional link). Each says who wrote it: a member, or an agent (its name, the model it names and what it
--     says it was asked), and when. The book's words are never stored: only the block ids, and a fingerprint of each
--     passage's text when it was cited. A link is stored as written and never opened by the site.
--     Each part records which Version it was written in: a part left as it was in the Version a new one started from
--     keeps its writer.
--  2. A card Version is never changed, except by removal: its writer, or the group's lead (the site checks who leads),
--     removes it. Removing deletes its words, passages and links, and what an agent was asked, and the same parts of
--     later Versions that kept them unchanged; it keeps the number, who wrote it and when, and who removed it and when.
--  3. studio.group_notes: a note is about exactly one thing, a picture Version or a card Version (card_version_id,
--     new). version_id may now be empty, for a note on a card. Notes stay their writers' (deleted only by them).
--  4. studio.group_card_answers (new): the notes on a card that a later card Version answers.
--  5. group_add_card_version and group_remove_card_version (new, security definer): the only ways to add or remove a
--     card Version; they number Versions per Design or Study under a lock and check that everything is the group's own.
--  6. group_erase_card_person (new, security definer, for the owner only): on an account's deletion (Privacy §9, on
--     request), removes every card Version the person or their agent wrote and takes their name and their agent's off
--     every card Version (as writer, and their name as remover); the model an agent named stays. The owner runs it as
--     postgres: select studio.group_erase_card_person(<FID>);
--  7. Rights: studio_writer reads the new tables and runs group_add_card_version and group_remove_card_version; it can't
--     insert, change or delete a card Version or an answer itself, nor erase anyone. anon and authenticated get nothing.

-- A. DRY RUN: the migration below, then the check of every note, ending in rollback; nothing is kept. Expect no error,
-- and one row at the end: the number of notes checked.
begin;
-- 1. What a card's parts may hold. A passage is one block (c4-b113) or up to five in a row of one chapter
-- (c4-b110–b114; the site checks they exist in the book and are at most five). A link is https, with no name or password.
create or replace function studio.group_card_passages_ok(p text[]) returns boolean language sql immutable set search_path = studio, pg_temp as $f$
  select cardinality(p) between 1 and 6
    and not exists (select 1 from unnest(p) x where x is null or x !~ '^c[0-9]{1,2}-b[0-9]{1,4}(–b[0-9]{1,4})?$')
    and cardinality(p) = (select count(distinct x) from unnest(p) x)
$f$;
create or replace function studio.group_card_shas_ok(p text[], k int) returns boolean language sql immutable set search_path = studio, pg_temp as $f$
  select cardinality(p) = k and not exists (select 1 from unnest(p) x where x is null or x !~ '^[0-9a-f]{64}$')
$f$;
create or replace function studio.group_card_link_ok(u text) returns boolean language sql immutable set search_path = studio, pg_temp as $f$
  select length(u) between 12 and 500 and u ~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:[0-9]{1,5})?([/?#][^[:space:]<>"]*)?$'
$f$;

-- 2. Card Versions. A card is a Design's (item_id) or a Study's (board_id).
create table if not exists studio.group_card_versions (
  id bigint generated by default as identity primary key,
  group_key text not null check (group_key ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  item_id bigint references studio.group_items(id),
  board_id bigint references studio.group_boards(id),
  n int not null check (n between 1 and 10000),
  based_on bigint references studio.group_card_versions(id),
  origin text check (origin in ('book', 'builds', 'invented')),
  passages text[] check (passages is null or studio.group_card_passages_ok(passages)),
  passage_sha256 text[],
  plausible text check (plausible is null or length(btrim(plausible)) between 1 and 500),
  plausible_link text check (plausible_link is null or studio.group_card_link_ok(plausible_link)),
  story text check (story is null or length(btrim(story)) between 1 and 500),
  story_link text check (story_link is null or studio.group_card_link_ok(story_link)),
  summary text check (summary is null or length(btrim(summary)) between 1 and 600),
  summary_link text check (summary_link is null or studio.group_card_link_ok(summary_link)),
  -- The Version each part was written in, when it is an earlier one (null: written in this Version).
  origin_from bigint references studio.group_card_versions(id),
  plausible_from bigint references studio.group_card_versions(id),
  story_from bigint references studio.group_card_versions(id),
  summary_from bigint references studio.group_card_versions(id),
  -- Who wrote it: the member, or the person whose agent wrote it, with the agent's name, the model it names and what it
  -- says it was asked.
  person bigint check (person is null or person <> 0),
  agent_id uuid references studio.agents(id),
  agent_name text check (agent_name is null or length(btrim(agent_name)) between 1 and 80),
  agent_model text check (agent_model is null or length(btrim(agent_model)) between 1 and 80),
  agent_asked text check (agent_asked is null or length(btrim(agent_asked)) between 1 and 500),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  removed_by bigint check (removed_by is null or removed_by <> 0),
  -- On an account's deletion (group_erase_card_person): the person's name taken off, as writer and as remover.
  writer_erased_at timestamptz,
  remover_erased_at timestamptz,
  constraint group_card_versions_target check (num_nonnulls(item_id, board_id) = 1),
  constraint group_card_versions_parts check (
    (item_id is not null and summary is null and summary_link is null and summary_from is null)
    or (board_id is not null and origin is null and passages is null and plausible is null and plausible_link is null
        and story is null and story_link is null and origin_from is null and plausible_from is null and story_from is null)),
  constraint group_card_versions_origin check (
    (origin is null and passages is null) or (origin = 'invented' and passages is null) or (origin in ('book', 'builds') and passages is not null)),
  constraint group_card_versions_fingerprints check (
    (passages is null and passage_sha256 is null) or (passages is not null and passage_sha256 is not null and studio.group_card_shas_ok(passage_sha256, cardinality(passages)))),
  constraint group_card_versions_links check (
    (plausible_link is null or plausible is not null) and (story_link is null or story is not null) and (summary_link is null or summary is not null)),
  constraint group_card_versions_writer check (
    (agent_name is null and agent_model is null and agent_asked is null and agent_id is null)
    or (agent_name is not null and agent_model is not null and (agent_asked is not null or removed_at is not null))
    -- An agent's Version after its person's account was deleted: no name, no agent; the model it named stays.
    or (writer_erased_at is not null and agent_name is null and agent_id is null and agent_asked is null and agent_model is not null)),
  constraint group_card_versions_removed check ((removed_at is null and removed_by is null and remover_erased_at is null)
    or (removed_at is not null and (removed_by is null) = (remover_erased_at is not null))),
  constraint group_card_versions_erased check ((person is null) = (writer_erased_at is not null) and (writer_erased_at is null or removed_at is not null)),
  constraint group_card_versions_removed_empty check (removed_at is null or (origin is null and passages is null and passage_sha256 is null
    and plausible is null and plausible_link is null and story is null and story_link is null and summary is null and summary_link is null and agent_asked is null)),
  constraint group_card_versions_written check (removed_at is not null
    or (item_id is not null and (origin is not null or origin_from is not null))
    or (board_id is not null and (summary is not null or summary_from is not null))),
  unique (item_id, n),
  unique (board_id, n)
);
create index if not exists group_card_versions_group on studio.group_card_versions (group_key);

-- 3. A note is about exactly one thing: a picture Version or a card Version.
alter table studio.group_notes add column if not exists card_version_id bigint references studio.group_card_versions(id);
alter table studio.group_notes alter column version_id drop not null;
alter table studio.group_notes drop constraint if exists group_notes_about_one;
alter table studio.group_notes add constraint group_notes_about_one check (num_nonnulls(version_id, card_version_id) = 1);
create index if not exists group_notes_card on studio.group_notes (card_version_id, created_at) where card_version_id is not null;

-- 4. The notes on a card that a later card Version answers.
create table if not exists studio.group_card_answers (
  card_version_id bigint not null references studio.group_card_versions(id),
  note_id bigint not null references studio.group_notes(id) on delete cascade,
  primary key (card_version_id, note_id)
);

-- 5. Adding a card Version: numbered per Design or Study under a lock; everything it names must be the group's own.
create or replace function studio.group_add_card_version(
  p_group text, p_item bigint, p_board bigint, p_based_on bigint, p_origin text, p_passages text[], p_passage_sha256 text[],
  p_plausible text, p_plausible_link text, p_story text, p_story_link text, p_summary text, p_summary_link text,
  p_person bigint, p_agent_id uuid, p_agent_name text, p_agent_model text, p_agent_asked text, p_answers bigint[]
) returns table (id bigint, n int)
language plpgsql security definer set search_path = studio, pg_temp as $fn$
declare v_id bigint; v_n int; b studio.group_card_versions; x bigint;
  f_origin bigint; f_plausible bigint; f_story bigint; f_summary bigint;
begin
  if num_nonnulls(p_item, p_board) <> 1 then raise exception 'refused: a card is for one Design or one Study' using errcode = '22023'; end if;
  if p_item is not null and not exists (select 1 from studio.group_items i join studio.group_boards gb on gb.id = i.board_id
                                        where i.id = p_item and i.kind = 'design' and gb.group_key = p_group) then
    raise exception 'refused: no such Design in this group (cards are for Designs and Studies)' using errcode = '22023'; end if;
  if p_board is not null and not exists (select 1 from studio.group_boards gb where gb.id = p_board and gb.kind = 'study' and gb.group_key = p_group) then
    raise exception 'refused: no such Study in this group (cards are for Designs and Studies)' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('snowmoon.group.card:' || coalesce('design:' || p_item::text, 'study:' || p_board::text), 0));
  if p_based_on is not null then
    select * into b from studio.group_card_versions c
      where c.id = p_based_on and ((p_item is not null and c.item_id = p_item) or (p_board is not null and c.board_id = p_board));
    if b.id is null then raise exception 'refused: a card Version starts only from a Version of the same card' using errcode = '22023'; end if;
    if b.removed_at is not null then raise exception 'refused: card Version % was removed', b.n using errcode = '22023'; end if;
    -- A part left as it was keeps the Version it was written in, and so its writer.
    if b.origin is not null and p_origin is not distinct from b.origin and p_passages is not distinct from b.passages then f_origin := coalesce(b.origin_from, b.id); end if;
    if b.plausible is not null and p_plausible is not distinct from b.plausible and p_plausible_link is not distinct from b.plausible_link then f_plausible := coalesce(b.plausible_from, b.id); end if;
    if b.story is not null and p_story is not distinct from b.story and p_story_link is not distinct from b.story_link then f_story := coalesce(b.story_from, b.id); end if;
    if b.summary is not null and p_summary is not distinct from b.summary and p_summary_link is not distinct from b.summary_link then f_summary := coalesce(b.summary_from, b.id); end if;
  end if;
  foreach x in array coalesce(p_answers, '{}'::bigint[]) loop
    if not exists (select 1 from studio.group_notes nt join studio.group_card_versions cv on cv.id = nt.card_version_id
                   where nt.id = x and ((p_item is not null and cv.item_id = p_item) or (p_board is not null and cv.board_id = p_board))) then
      raise exception 'refused: note % is not a note on this card', x using errcode = '22023'; end if;
  end loop;
  select coalesce(max(c.n), 0) + 1 into v_n from studio.group_card_versions c
    where (p_item is not null and c.item_id = p_item) or (p_board is not null and c.board_id = p_board);
  insert into studio.group_card_versions (group_key, item_id, board_id, n, based_on, origin, passages, passage_sha256, plausible, plausible_link,
      story, story_link, summary, summary_link, origin_from, plausible_from, story_from, summary_from, person, agent_id, agent_name, agent_model, agent_asked)
    values (p_group, p_item, p_board, v_n, p_based_on, p_origin, p_passages, p_passage_sha256, p_plausible, p_plausible_link,
      p_story, p_story_link, p_summary, p_summary_link, f_origin, f_plausible, f_story, f_summary, p_person, p_agent_id, p_agent_name, p_agent_model, p_agent_asked)
    returning group_card_versions.id into v_id;
  insert into studio.group_card_answers (card_version_id, note_id) select v_id, unnest(coalesce(p_answers, '{}'::bigint[])) on conflict do nothing;
  return query select v_id, v_n;
end $fn$;

-- 6. Removing a card Version: by its writer, or by the lead (p_lead: the site says whether p_by leads the group).
create or replace function studio.group_remove_card_version(p_group text, p_card bigint, p_by bigint, p_lead boolean) returns text
language plpgsql security definer set search_path = studio, pg_temp as $fn$
declare c studio.group_card_versions;
begin
  select * into c from studio.group_card_versions cv where cv.id = p_card and cv.group_key = p_group for update;
  if c.id is null then return 'no_card'; end if;
  if c.removed_at is not null then return 'already'; end if;
  if p_by is null or p_by = 0 then return 'not_yours'; end if;
  if c.person <> p_by and not coalesce(p_lead, false) then return 'not_yours'; end if;
  update studio.group_card_versions cv set removed_at = now(), removed_by = p_by, origin = null, passages = null, passage_sha256 = null,
      plausible = null, plausible_link = null, story = null, story_link = null, summary = null, summary_link = null, agent_asked = null
    where cv.id = p_card;
  -- The same words kept unchanged in later Versions are its writer's too: they go with it.
  update studio.group_card_versions cv set origin = null, passages = null, passage_sha256 = null where cv.origin_from = p_card;
  update studio.group_card_versions cv set plausible = null, plausible_link = null where cv.plausible_from = p_card;
  update studio.group_card_versions cv set story = null, story_link = null where cv.story_from = p_card;
  update studio.group_card_versions cv set summary = null, summary_link = null where cv.summary_from = p_card;
  return 'removed';
end $fn$;

-- 7. An account's deletion (Privacy §9, on request; the owner runs it as postgres, in the Supabase SQL Editor): every
-- card Version the person or their agent wrote (the person is its writer either way) is removed as above, and the
-- person's name is taken off every card Version, as writer and as remover, with their agent's name and id; the model an
-- agent named stays, so the record still says an agent wrote it. Returns how many Versions. Not for studio_writer.
create or replace function studio.group_erase_card_person(p_person bigint) returns int
language plpgsql security definer set search_path = studio, pg_temp as $fn$
declare c record; k int;
begin
  if p_person is null or p_person = 0 then raise exception 'refused: no person' using errcode = '22023'; end if;
  for c in select cv.id, cv.group_key from studio.group_card_versions cv where cv.person = p_person and cv.removed_at is null order by cv.id loop
    perform studio.group_remove_card_version(c.group_key, c.id, p_person, false);
  end loop;
  update studio.group_card_versions cv set person = null, writer_erased_at = now(), agent_id = null, agent_name = null where cv.person = p_person;
  get diagnostics k = row_count;
  update studio.group_card_versions cv set removed_by = null, remover_erased_at = now() where cv.removed_by = p_person;
  return k;
end $fn$;

-- 8. Rights: read only for studio_writer; card Versions and answers only through the two functions; nothing for anon.
alter table studio.group_card_versions enable row level security;
alter table studio.group_card_answers enable row level security;
drop policy if exists writer_read on studio.group_card_versions;
create policy writer_read on studio.group_card_versions for select to studio_writer using (true);
drop policy if exists writer_read on studio.group_card_answers;
create policy writer_read on studio.group_card_answers for select to studio_writer using (true);
revoke all on studio.group_card_versions, studio.group_card_answers from public, anon, authenticated, studio_writer;
grant select on studio.group_card_versions, studio.group_card_answers to studio_writer;
revoke all on function studio.group_card_passages_ok(text[]) from public, anon, authenticated;
revoke all on function studio.group_card_link_ok(text) from public, anon, authenticated;
revoke all on function studio.group_card_shas_ok(text[], int) from public, anon, authenticated;
revoke all on function studio.group_add_card_version(text, bigint, bigint, bigint, text, text[], text[], text, text, text, text, text, text, bigint, uuid, text, text, text, bigint[]) from public, anon, authenticated;
revoke all on function studio.group_remove_card_version(text, bigint, bigint, boolean) from public, anon, authenticated;
revoke all on function studio.group_erase_card_person(bigint) from public, anon, authenticated, studio_writer;
grant execute on function studio.group_card_passages_ok(text[]) to studio_writer;
grant execute on function studio.group_card_link_ok(text) to studio_writer;
grant execute on function studio.group_card_shas_ok(text[], int) to studio_writer;
grant execute on function studio.group_add_card_version(text, bigint, bigint, bigint, text, text[], text[], text, text, text, text, text, text, bigint, uuid, text, text, text, bigint[]) to studio_writer;
grant execute on function studio.group_remove_card_version(text, bigint, bigint, boolean) to studio_writer;
-- The check of every note already there (the dry run's proof; Nate, 2026-12-15: "The dry run must prove every existing
-- note passes the new 'about exactly one thing' rule, and show me the count"). Adding the rule above already checked each
-- note; this says how many, and stops with an error naming how many fail, if any do.
do $$
declare total bigint; one bigint;
begin
  select count(*), count(*) filter (where num_nonnulls(version_id, card_version_id) = 1) into total, one from studio.group_notes;
  if total <> one then raise exception 'DRY RUN FAILED: % of % notes are not about exactly one thing', total - one, total; end if;
  raise notice 'DRY RUN: % notes, every one about exactly one thing', total;
end $$;
rollback;
-- The number of notes the dry run checked (the editor shows this row).
select count(*) as notes_checked_each_about_exactly_one_thing from studio.group_notes;

-- B. MIGRATION. Expect one row: card_tables 2, card_functions 6, notes = notes_about_one_thing.
begin;
-- 1. What a card's parts may hold. A passage is one block (c4-b113) or up to five in a row of one chapter
-- (c4-b110–b114; the site checks they exist in the book and are at most five). A link is https, with no name or password.
create or replace function studio.group_card_passages_ok(p text[]) returns boolean language sql immutable set search_path = studio, pg_temp as $f$
  select cardinality(p) between 1 and 6
    and not exists (select 1 from unnest(p) x where x is null or x !~ '^c[0-9]{1,2}-b[0-9]{1,4}(–b[0-9]{1,4})?$')
    and cardinality(p) = (select count(distinct x) from unnest(p) x)
$f$;
create or replace function studio.group_card_shas_ok(p text[], k int) returns boolean language sql immutable set search_path = studio, pg_temp as $f$
  select cardinality(p) = k and not exists (select 1 from unnest(p) x where x is null or x !~ '^[0-9a-f]{64}$')
$f$;
create or replace function studio.group_card_link_ok(u text) returns boolean language sql immutable set search_path = studio, pg_temp as $f$
  select length(u) between 12 and 500 and u ~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:[0-9]{1,5})?([/?#][^[:space:]<>"]*)?$'
$f$;

-- 2. Card Versions. A card is a Design's (item_id) or a Study's (board_id).
create table if not exists studio.group_card_versions (
  id bigint generated by default as identity primary key,
  group_key text not null check (group_key ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  item_id bigint references studio.group_items(id),
  board_id bigint references studio.group_boards(id),
  n int not null check (n between 1 and 10000),
  based_on bigint references studio.group_card_versions(id),
  origin text check (origin in ('book', 'builds', 'invented')),
  passages text[] check (passages is null or studio.group_card_passages_ok(passages)),
  passage_sha256 text[],
  plausible text check (plausible is null or length(btrim(plausible)) between 1 and 500),
  plausible_link text check (plausible_link is null or studio.group_card_link_ok(plausible_link)),
  story text check (story is null or length(btrim(story)) between 1 and 500),
  story_link text check (story_link is null or studio.group_card_link_ok(story_link)),
  summary text check (summary is null or length(btrim(summary)) between 1 and 600),
  summary_link text check (summary_link is null or studio.group_card_link_ok(summary_link)),
  -- The Version each part was written in, when it is an earlier one (null: written in this Version).
  origin_from bigint references studio.group_card_versions(id),
  plausible_from bigint references studio.group_card_versions(id),
  story_from bigint references studio.group_card_versions(id),
  summary_from bigint references studio.group_card_versions(id),
  -- Who wrote it: the member, or the person whose agent wrote it, with the agent's name, the model it names and what it
  -- says it was asked.
  person bigint check (person is null or person <> 0),
  agent_id uuid references studio.agents(id),
  agent_name text check (agent_name is null or length(btrim(agent_name)) between 1 and 80),
  agent_model text check (agent_model is null or length(btrim(agent_model)) between 1 and 80),
  agent_asked text check (agent_asked is null or length(btrim(agent_asked)) between 1 and 500),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  removed_by bigint check (removed_by is null or removed_by <> 0),
  -- On an account's deletion (group_erase_card_person): the person's name taken off, as writer and as remover.
  writer_erased_at timestamptz,
  remover_erased_at timestamptz,
  constraint group_card_versions_target check (num_nonnulls(item_id, board_id) = 1),
  constraint group_card_versions_parts check (
    (item_id is not null and summary is null and summary_link is null and summary_from is null)
    or (board_id is not null and origin is null and passages is null and plausible is null and plausible_link is null
        and story is null and story_link is null and origin_from is null and plausible_from is null and story_from is null)),
  constraint group_card_versions_origin check (
    (origin is null and passages is null) or (origin = 'invented' and passages is null) or (origin in ('book', 'builds') and passages is not null)),
  constraint group_card_versions_fingerprints check (
    (passages is null and passage_sha256 is null) or (passages is not null and passage_sha256 is not null and studio.group_card_shas_ok(passage_sha256, cardinality(passages)))),
  constraint group_card_versions_links check (
    (plausible_link is null or plausible is not null) and (story_link is null or story is not null) and (summary_link is null or summary is not null)),
  constraint group_card_versions_writer check (
    (agent_name is null and agent_model is null and agent_asked is null and agent_id is null)
    or (agent_name is not null and agent_model is not null and (agent_asked is not null or removed_at is not null))
    -- An agent's Version after its person's account was deleted: no name, no agent; the model it named stays.
    or (writer_erased_at is not null and agent_name is null and agent_id is null and agent_asked is null and agent_model is not null)),
  constraint group_card_versions_removed check ((removed_at is null and removed_by is null and remover_erased_at is null)
    or (removed_at is not null and (removed_by is null) = (remover_erased_at is not null))),
  constraint group_card_versions_erased check ((person is null) = (writer_erased_at is not null) and (writer_erased_at is null or removed_at is not null)),
  constraint group_card_versions_removed_empty check (removed_at is null or (origin is null and passages is null and passage_sha256 is null
    and plausible is null and plausible_link is null and story is null and story_link is null and summary is null and summary_link is null and agent_asked is null)),
  constraint group_card_versions_written check (removed_at is not null
    or (item_id is not null and (origin is not null or origin_from is not null))
    or (board_id is not null and (summary is not null or summary_from is not null))),
  unique (item_id, n),
  unique (board_id, n)
);
create index if not exists group_card_versions_group on studio.group_card_versions (group_key);

-- 3. A note is about exactly one thing: a picture Version or a card Version.
alter table studio.group_notes add column if not exists card_version_id bigint references studio.group_card_versions(id);
alter table studio.group_notes alter column version_id drop not null;
alter table studio.group_notes drop constraint if exists group_notes_about_one;
alter table studio.group_notes add constraint group_notes_about_one check (num_nonnulls(version_id, card_version_id) = 1);
create index if not exists group_notes_card on studio.group_notes (card_version_id, created_at) where card_version_id is not null;

-- 4. The notes on a card that a later card Version answers.
create table if not exists studio.group_card_answers (
  card_version_id bigint not null references studio.group_card_versions(id),
  note_id bigint not null references studio.group_notes(id) on delete cascade,
  primary key (card_version_id, note_id)
);

-- 5. Adding a card Version: numbered per Design or Study under a lock; everything it names must be the group's own.
create or replace function studio.group_add_card_version(
  p_group text, p_item bigint, p_board bigint, p_based_on bigint, p_origin text, p_passages text[], p_passage_sha256 text[],
  p_plausible text, p_plausible_link text, p_story text, p_story_link text, p_summary text, p_summary_link text,
  p_person bigint, p_agent_id uuid, p_agent_name text, p_agent_model text, p_agent_asked text, p_answers bigint[]
) returns table (id bigint, n int)
language plpgsql security definer set search_path = studio, pg_temp as $fn$
declare v_id bigint; v_n int; b studio.group_card_versions; x bigint;
  f_origin bigint; f_plausible bigint; f_story bigint; f_summary bigint;
begin
  if num_nonnulls(p_item, p_board) <> 1 then raise exception 'refused: a card is for one Design or one Study' using errcode = '22023'; end if;
  if p_item is not null and not exists (select 1 from studio.group_items i join studio.group_boards gb on gb.id = i.board_id
                                        where i.id = p_item and i.kind = 'design' and gb.group_key = p_group) then
    raise exception 'refused: no such Design in this group (cards are for Designs and Studies)' using errcode = '22023'; end if;
  if p_board is not null and not exists (select 1 from studio.group_boards gb where gb.id = p_board and gb.kind = 'study' and gb.group_key = p_group) then
    raise exception 'refused: no such Study in this group (cards are for Designs and Studies)' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('snowmoon.group.card:' || coalesce('design:' || p_item::text, 'study:' || p_board::text), 0));
  if p_based_on is not null then
    select * into b from studio.group_card_versions c
      where c.id = p_based_on and ((p_item is not null and c.item_id = p_item) or (p_board is not null and c.board_id = p_board));
    if b.id is null then raise exception 'refused: a card Version starts only from a Version of the same card' using errcode = '22023'; end if;
    if b.removed_at is not null then raise exception 'refused: card Version % was removed', b.n using errcode = '22023'; end if;
    -- A part left as it was keeps the Version it was written in, and so its writer.
    if b.origin is not null and p_origin is not distinct from b.origin and p_passages is not distinct from b.passages then f_origin := coalesce(b.origin_from, b.id); end if;
    if b.plausible is not null and p_plausible is not distinct from b.plausible and p_plausible_link is not distinct from b.plausible_link then f_plausible := coalesce(b.plausible_from, b.id); end if;
    if b.story is not null and p_story is not distinct from b.story and p_story_link is not distinct from b.story_link then f_story := coalesce(b.story_from, b.id); end if;
    if b.summary is not null and p_summary is not distinct from b.summary and p_summary_link is not distinct from b.summary_link then f_summary := coalesce(b.summary_from, b.id); end if;
  end if;
  foreach x in array coalesce(p_answers, '{}'::bigint[]) loop
    if not exists (select 1 from studio.group_notes nt join studio.group_card_versions cv on cv.id = nt.card_version_id
                   where nt.id = x and ((p_item is not null and cv.item_id = p_item) or (p_board is not null and cv.board_id = p_board))) then
      raise exception 'refused: note % is not a note on this card', x using errcode = '22023'; end if;
  end loop;
  select coalesce(max(c.n), 0) + 1 into v_n from studio.group_card_versions c
    where (p_item is not null and c.item_id = p_item) or (p_board is not null and c.board_id = p_board);
  insert into studio.group_card_versions (group_key, item_id, board_id, n, based_on, origin, passages, passage_sha256, plausible, plausible_link,
      story, story_link, summary, summary_link, origin_from, plausible_from, story_from, summary_from, person, agent_id, agent_name, agent_model, agent_asked)
    values (p_group, p_item, p_board, v_n, p_based_on, p_origin, p_passages, p_passage_sha256, p_plausible, p_plausible_link,
      p_story, p_story_link, p_summary, p_summary_link, f_origin, f_plausible, f_story, f_summary, p_person, p_agent_id, p_agent_name, p_agent_model, p_agent_asked)
    returning group_card_versions.id into v_id;
  insert into studio.group_card_answers (card_version_id, note_id) select v_id, unnest(coalesce(p_answers, '{}'::bigint[])) on conflict do nothing;
  return query select v_id, v_n;
end $fn$;

-- 6. Removing a card Version: by its writer, or by the lead (p_lead: the site says whether p_by leads the group).
create or replace function studio.group_remove_card_version(p_group text, p_card bigint, p_by bigint, p_lead boolean) returns text
language plpgsql security definer set search_path = studio, pg_temp as $fn$
declare c studio.group_card_versions;
begin
  select * into c from studio.group_card_versions cv where cv.id = p_card and cv.group_key = p_group for update;
  if c.id is null then return 'no_card'; end if;
  if c.removed_at is not null then return 'already'; end if;
  if p_by is null or p_by = 0 then return 'not_yours'; end if;
  if c.person <> p_by and not coalesce(p_lead, false) then return 'not_yours'; end if;
  update studio.group_card_versions cv set removed_at = now(), removed_by = p_by, origin = null, passages = null, passage_sha256 = null,
      plausible = null, plausible_link = null, story = null, story_link = null, summary = null, summary_link = null, agent_asked = null
    where cv.id = p_card;
  -- The same words kept unchanged in later Versions are its writer's too: they go with it.
  update studio.group_card_versions cv set origin = null, passages = null, passage_sha256 = null where cv.origin_from = p_card;
  update studio.group_card_versions cv set plausible = null, plausible_link = null where cv.plausible_from = p_card;
  update studio.group_card_versions cv set story = null, story_link = null where cv.story_from = p_card;
  update studio.group_card_versions cv set summary = null, summary_link = null where cv.summary_from = p_card;
  return 'removed';
end $fn$;

-- 7. An account's deletion (Privacy §9, on request; the owner runs it as postgres, in the Supabase SQL Editor): every
-- card Version the person or their agent wrote (the person is its writer either way) is removed as above, and the
-- person's name is taken off every card Version, as writer and as remover, with their agent's name and id; the model an
-- agent named stays, so the record still says an agent wrote it. Returns how many Versions. Not for studio_writer.
create or replace function studio.group_erase_card_person(p_person bigint) returns int
language plpgsql security definer set search_path = studio, pg_temp as $fn$
declare c record; k int;
begin
  if p_person is null or p_person = 0 then raise exception 'refused: no person' using errcode = '22023'; end if;
  for c in select cv.id, cv.group_key from studio.group_card_versions cv where cv.person = p_person and cv.removed_at is null order by cv.id loop
    perform studio.group_remove_card_version(c.group_key, c.id, p_person, false);
  end loop;
  update studio.group_card_versions cv set person = null, writer_erased_at = now(), agent_id = null, agent_name = null where cv.person = p_person;
  get diagnostics k = row_count;
  update studio.group_card_versions cv set removed_by = null, remover_erased_at = now() where cv.removed_by = p_person;
  return k;
end $fn$;

-- 8. Rights: read only for studio_writer; card Versions and answers only through the two functions; nothing for anon.
alter table studio.group_card_versions enable row level security;
alter table studio.group_card_answers enable row level security;
drop policy if exists writer_read on studio.group_card_versions;
create policy writer_read on studio.group_card_versions for select to studio_writer using (true);
drop policy if exists writer_read on studio.group_card_answers;
create policy writer_read on studio.group_card_answers for select to studio_writer using (true);
revoke all on studio.group_card_versions, studio.group_card_answers from public, anon, authenticated, studio_writer;
grant select on studio.group_card_versions, studio.group_card_answers to studio_writer;
revoke all on function studio.group_card_passages_ok(text[]) from public, anon, authenticated;
revoke all on function studio.group_card_link_ok(text) from public, anon, authenticated;
revoke all on function studio.group_card_shas_ok(text[], int) from public, anon, authenticated;
revoke all on function studio.group_add_card_version(text, bigint, bigint, bigint, text, text[], text[], text, text, text, text, text, text, bigint, uuid, text, text, text, bigint[]) from public, anon, authenticated;
revoke all on function studio.group_remove_card_version(text, bigint, bigint, boolean) from public, anon, authenticated;
revoke all on function studio.group_erase_card_person(bigint) from public, anon, authenticated, studio_writer;
grant execute on function studio.group_card_passages_ok(text[]) to studio_writer;
grant execute on function studio.group_card_link_ok(text) to studio_writer;
grant execute on function studio.group_card_shas_ok(text[], int) to studio_writer;
grant execute on function studio.group_add_card_version(text, bigint, bigint, bigint, text, text[], text[], text, text, text, text, text, text, bigint, uuid, text, text, text, bigint[]) to studio_writer;
grant execute on function studio.group_remove_card_version(text, bigint, bigint, boolean) to studio_writer;
commit;
-- What B left, read only (the editor shows this row; it appears only if B committed): 2 card tables, 6 card functions,
-- and every note about exactly one thing (the last two numbers are equal).
select (select count(*) from information_schema.tables where table_schema = 'studio' and table_name in ('group_card_versions', 'group_card_answers'))::int as card_tables,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'studio'
     and p.proname in ('group_card_passages_ok', 'group_card_shas_ok', 'group_card_link_ok', 'group_add_card_version', 'group_remove_card_version', 'group_erase_card_person'))::int as card_functions,
  (select count(*) from studio.group_notes)::int as notes,
  (select count(*) from studio.group_notes where num_nonnulls(version_id, card_version_id) = 1)::int as notes_about_one_thing;

-- C. READ-BACK (after B), as postgres. Expect one row: READ-BACK PASSED.
begin;
do $$
declare st bigint; d1 bigint; d2 bigint; sc bigint; shot bigint; c record; pv record; v1 bigint; v2 bigint; v3 bigint; s1 bigint;
  note1 bigint; pnote bigint; n int; r text; w record;
  lead constant bigint := 6786; member constant bigint := 193912;
  plaus constant text := 'The book shows lenses on the cases; the forms here are this edition''s.';
  doc constant text := 'https://docs.google.com/document/d/read-back-only/edit';
begin
  -- Rights: the card tables are read-only for studio_writer and change only through the two functions; nothing for anon.
  if not has_table_privilege('studio_writer', 'studio.group_card_versions', 'select') or not has_table_privilege('studio_writer', 'studio.group_card_answers', 'select')
     or has_table_privilege('studio_writer', 'studio.group_card_versions', 'insert') or has_table_privilege('studio_writer', 'studio.group_card_versions', 'update')
     or has_table_privilege('studio_writer', 'studio.group_card_versions', 'delete') or has_table_privilege('studio_writer', 'studio.group_card_answers', 'insert')
     or has_table_privilege('studio_writer', 'studio.group_card_answers', 'delete') or has_table_privilege('anon', 'studio.group_card_versions', 'select')
     or has_table_privilege('authenticated', 'studio.group_card_answers', 'select') then
    raise exception 'READ-BACK FAILED: rights on the card tables'; end if;
  if not (select relrowsecurity from pg_class where oid = 'studio.group_card_versions'::regclass) or not (select relrowsecurity from pg_class where oid = 'studio.group_card_answers'::regclass)
     or (select count(*) from pg_policies where schemaname = 'studio' and tablename in ('group_card_versions', 'group_card_answers') and policyname = 'writer_read' and cmd = 'SELECT' and 'studio_writer' = any(roles)) <> 2 then
    raise exception 'READ-BACK FAILED: row-level security on the card tables, with studio_writer''s read policy'; end if;
  if not has_function_privilege('studio_writer', 'studio.group_add_card_version(text, bigint, bigint, bigint, text, text[], text[], text, text, text, text, text, text, bigint, uuid, text, text, text, bigint[])', 'execute')
     or not has_function_privilege('studio_writer', 'studio.group_remove_card_version(text, bigint, bigint, boolean)', 'execute')
     or has_function_privilege('anon', 'studio.group_add_card_version(text, bigint, bigint, bigint, text, text[], text[], text, text, text, text, text, text, bigint, uuid, text, text, text, bigint[])', 'execute')
     or has_function_privilege('authenticated', 'studio.group_remove_card_version(text, bigint, bigint, boolean)', 'execute')
     or has_function_privilege('studio_writer', 'studio.group_erase_card_person(bigint)', 'execute') or has_function_privilege('anon', 'studio.group_erase_card_person(bigint)', 'execute') then
    raise exception 'READ-BACK FAILED: rights on the functions'; end if;
  -- Notes: members still add and delete their own (on a card too), and every note is about exactly one thing.
  if not has_table_privilege('studio_writer', 'studio.group_notes', 'insert') or not has_table_privilege('studio_writer', 'studio.group_notes', 'delete')
     or not has_column_privilege('studio_writer', 'studio.group_notes', 'card_version_id', 'insert')
     or (select is_nullable from information_schema.columns where table_schema = 'studio' and table_name = 'group_notes' and column_name = 'version_id') <> 'YES'
     or exists (select 1 from studio.group_notes where num_nonnulls(version_id, card_version_id) <> 1) then
    raise exception 'READ-BACK FAILED: notes'; end if;

  -- A realistic Study of ep1 with two Designs, and a Scene with a Shot.
  insert into studio.group_boards (group_key, kind, title, created_by) values ('ep1', 'study', 'Items and tech (read-back)', lead) returning id into st;
  insert into studio.group_boards (group_key, kind, title, created_by) values ('ep1', 'scene', 'Cold open (read-back)', lead) returning id into sc;
  insert into studio.group_items (board_id, board_kind, kind, label, created_by) values (st, 'study', 'design', 'L1-lens-forms', lead) returning id into d1;
  insert into studio.group_items (board_id, board_kind, kind, label, created_by) values (st, 'study', 'design', 'S3-rings-medallions-beads', lead) returning id into d2;
  insert into studio.group_items (board_id, board_kind, kind, label, created_by) values (sc, 'scene', 'shot', 'F01 (read-back)', lead) returning id into shot;

  -- The lead's agent writes L1's first card ("Builds on the book"); a member writes v2 from it, keeping why it's plausible.
  select * into c from studio.group_add_card_version('ep1', d1, null, null, 'builds', array['c4-b113'], array[repeat('a', 64)], plaus, doc,
    'Zei reads the symbol through it in the cold open.', null, null, null, lead, null, 'Claude', 'Claude (Anthropic, closed model)', 'Write a card for L1 from the lens notes.', null);
  v1 := c.id;
  if c.n <> 1 then raise exception 'READ-BACK FAILED: the first card Version is %', c.n; end if;
  select * into c from studio.group_add_card_version('ep1', d1, null, v1, 'builds', array['c4-b113'], array[repeat('a', 64)], plaus, doc,
    'Zei and Fin both use it; Fin first.', null, null, null, member, null, null, null, null, null);
  v2 := c.id;
  select * into w from studio.group_card_versions where id = v2;
  if c.n <> 2 or w.origin_from <> v1 or w.plausible_from <> v1 or w.story_from is not null or w.person <> member or w.agent_name is not null or w.based_on <> v1 then
    raise exception 'READ-BACK FAILED: who wrote each part of v2'; end if;

  -- A note on the card (an ask), and a note on a picture; a note can't be about both, or about nothing.
  insert into studio.group_notes (card_version_id, person, body, kind) values (v2, lead, 'Say where the lens is kept between uses.', 'change') returning id into note1;
  select * into pv from studio.group_add_version(d2, null, null, 'code', 'groups/versions/ep1/c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0.png', repeat('9', 64), 1024, 1024,
    '{"code": "scripts/groups/iris-flower.ts", "commit": "read-back", "inputs": {}}', 0, lead, null, 'Claude', '[]'::jsonb, null);
  insert into studio.group_notes (version_id, person, body, kind) values (pv.id, member, 'Three large petals, three small.', 'note') returning id into pnote;
  begin
    insert into studio.group_notes (version_id, card_version_id, person, body, kind) values (pv.id, v2, member, 'both', 'note');
    raise exception 'READ-BACK FAILED: a note about a picture and a card';
  exception when check_violation then null; end;
  begin
    insert into studio.group_notes (person, body, kind) values (member, 'nothing', 'note');
    raise exception 'READ-BACK FAILED: a note about nothing';
  exception when check_violation then null; end;

  -- The agent's v3 answers the note on the card. A card can't answer a picture's note, nor a picture a card's.
  select * into c from studio.group_add_card_version('ep1', d1, null, v2, 'book', array['c4-b113', 'c4-b110–b112'], array[repeat('a', 64), repeat('b', 64)], plaus, doc,
    'Zei and Fin both use it; Fin first.', null, null, null, lead, null, 'Claude', 'Claude (Anthropic, closed model)', 'Answer Nate''s note on the L1 card.', array[note1]);
  v3 := c.id;
  if not exists (select 1 from studio.group_card_answers where card_version_id = v3 and note_id = note1) then raise exception 'READ-BACK FAILED: the answer'; end if;
  begin
    perform studio.group_add_card_version('ep1', d1, null, v3, 'invented', null, null, null, null, null, null, null, null, lead, null, null, null, null, array[pnote]);
    raise exception 'READ-BACK FAILED: a card answered a picture''s note';
  exception when invalid_parameter_value then null; end;
  begin
    perform studio.group_add_version(d2, null, null, 'code', 'groups/versions/ep1/c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1.png', repeat('8', 64), 1024, 1024,
      '{"code": "scripts/groups/iris-flower.ts", "commit": "read-back", "inputs": {}}', 0, lead, null, 'Claude', '[]'::jsonb, array[note1]);
    raise exception 'READ-BACK FAILED: a picture answered a card''s note';
  exception when invalid_parameter_value then null; end;

  -- Refused: a card on a Shot, or for another group; a Study's card with a Design's parts; an http link; 501 characters;
  -- a passage that isn't a block id; "Invented" with passages; "From the book" without; an agent without what it was asked.
  begin perform studio.group_add_card_version('ep1', shot, null, null, 'invented', null, null, null, null, null, null, null, null, lead, null, null, null, null, null);
    raise exception 'READ-BACK FAILED: a card on a Shot'; exception when invalid_parameter_value then null; end;
  begin perform studio.group_add_card_version('other', d1, null, null, 'invented', null, null, null, null, null, null, null, null, lead, null, null, null, null, null);
    raise exception 'READ-BACK FAILED: another group''s card'; exception when invalid_parameter_value then null; end;
  begin perform studio.group_add_card_version('ep1', null, st, null, 'invented', null, null, null, null, null, null, 'A summary.', null, lead, null, null, null, null, null);
    raise exception 'READ-BACK FAILED: a Study''s card with a Design''s parts'; exception when check_violation then null; end;
  begin perform studio.group_add_card_version('ep1', d2, null, null, 'invented', null, null, plaus, 'http://docs.example.com/x', null, null, null, null, lead, null, null, null, null, null);
    raise exception 'READ-BACK FAILED: an http link'; exception when check_violation then null; end;
  begin perform studio.group_add_card_version('ep1', d2, null, null, 'invented', null, null, repeat('x', 501), null, null, null, null, null, lead, null, null, null, null, null);
    raise exception 'READ-BACK FAILED: 501 characters'; exception when check_violation then null; end;
  begin perform studio.group_add_card_version('ep1', d2, null, null, 'book', array['chapter 4'], array[repeat('a', 64)], null, null, null, null, null, null, lead, null, null, null, null, null);
    raise exception 'READ-BACK FAILED: a passage that isn''t a block id'; exception when check_violation then null; end;
  begin perform studio.group_add_card_version('ep1', d2, null, null, 'invented', array['c4-b113'], array[repeat('a', 64)], null, null, null, null, null, null, lead, null, null, null, null, null);
    raise exception 'READ-BACK FAILED: Invented with passages'; exception when check_violation then null; end;
  begin perform studio.group_add_card_version('ep1', d2, null, null, 'book', null, null, null, null, null, null, null, null, lead, null, null, null, null, null);
    raise exception 'READ-BACK FAILED: From the book without passages'; exception when check_violation then null; end;
  begin perform studio.group_add_card_version('ep1', d2, null, null, 'invented', null, null, null, null, null, null, null, null, lead, null, 'Claude', 'Claude (Anthropic, closed model)', null, null);
    raise exception 'READ-BACK FAILED: an agent''s card without what it was asked'; exception when check_violation then null; end;

  -- The Study's own card, by a member.
  select * into c from studio.group_add_card_version('ep1', null, st, null, null, null, null, null, null, null, null,
    'Fifteen items and devices for Episode 1: where each comes from in the book, and how the story uses it.', doc, member, null, null, null, null, null);
  s1 := c.id;

  -- Removal: not by another member; by its writer (the lead, whose agent wrote v1); by the lead for anyone's (the Study's
  -- card). What's left: the number, who wrote it and when, who removed it and when. The parts v2 and v3 kept from v1 go
  -- with it; v2's own words stay.
  r := studio.group_remove_card_version('ep1', v1, member, false);
  if r <> 'not_yours' then raise exception 'READ-BACK FAILED: removed by another member (%)', r; end if;
  if studio.group_remove_card_version('other', v1, lead, true) <> 'no_card' then raise exception 'READ-BACK FAILED: removed through another group'; end if;
  r := studio.group_remove_card_version('ep1', v1, lead, false);
  if r <> 'removed' or studio.group_remove_card_version('ep1', v1, lead, false) <> 'already' then raise exception 'READ-BACK FAILED: removing v1 (%)', r; end if;
  select * into w from studio.group_card_versions where id = v1;
  if w.n <> 1 or w.person <> lead or w.agent_name <> 'Claude' or w.created_at is null or w.removed_by <> lead or w.removed_at is null
     or num_nonnulls(w.origin, w.passages, w.passage_sha256, w.plausible, w.plausible_link, w.story, w.story_link, w.summary, w.summary_link, w.agent_asked) <> 0 then
    raise exception 'READ-BACK FAILED: what a removed Version keeps'; end if;
  select * into w from studio.group_card_versions where id = v2;
  if w.plausible is not null or w.plausible_link is not null or w.plausible_from <> v1 or w.origin is not null or w.story is null then
    raise exception 'READ-BACK FAILED: the words v2 kept from v1'; end if;
  select * into w from studio.group_card_versions where id = v3;
  if w.plausible is not null or w.story is null or w.origin <> 'book' then raise exception 'READ-BACK FAILED: the words v3 kept from v1'; end if;
  if studio.group_remove_card_version('ep1', s1, lead, true) <> 'removed' then raise exception 'READ-BACK FAILED: the lead removing a member''s card'; end if;
  begin perform studio.group_add_card_version('ep1', d1, null, v1, 'invented', null, null, null, null, null, null, null, null, lead, null, null, null, null, null);
    raise exception 'READ-BACK FAILED: a new Version from a removed one'; exception when invalid_parameter_value then null; end;
  begin update studio.group_card_versions set plausible = 'back again' where id = v1;
    raise exception 'READ-BACK FAILED: words written back into a removed Version'; exception when check_violation then null; end;

  -- An account's deletion (Garance's, here): her Versions removed (v2, and her Study card, already removed by the lead),
  -- the story v3 kept from her v2 goes with it, and her name comes off both, as writer; the lead's name stays as remover.
  if studio.group_erase_card_person(member) <> 2 then raise exception 'READ-BACK FAILED: erasing counted the wrong Versions'; end if;
  select * into w from studio.group_card_versions where id = v2;
  if w.person is not null or w.writer_erased_at is null or w.removed_at is null or w.removed_by is not null or w.remover_erased_at is null or w.story is not null then
    raise exception 'READ-BACK FAILED: Garance''s v2 after her account''s deletion'; end if;
  select * into w from studio.group_card_versions where id = v3;
  if w.story is not null or w.person <> lead then raise exception 'READ-BACK FAILED: the story v3 kept from her v2'; end if;
  select * into w from studio.group_card_versions where id = s1;
  if w.person is not null or w.removed_by <> lead then raise exception 'READ-BACK FAILED: her Study card (the lead removed it)'; end if;
  if exists (select 1 from studio.group_card_versions where person = member or removed_by = member) then raise exception 'READ-BACK FAILED: her name is left on a card Version'; end if;
  -- The lead's account too: v1 and v3, written by the lead's agent, are removed; the lead's name and the agent's come
  -- off them, the model it named stays; the lead's name comes off as remover (v1, and Garance's Study card).
  if studio.group_erase_card_person(lead) <> 2 then raise exception 'READ-BACK FAILED: erasing the lead counted the wrong Versions'; end if;
  select * into w from studio.group_card_versions where id = v3;
  if w.removed_at is null or w.person is not null or w.agent_name is not null or w.agent_id is not null or w.agent_model is null or w.origin is not null then
    raise exception 'READ-BACK FAILED: the lead''s agent''s v3 after the lead''s account''s deletion'; end if;
  if exists (select 1 from studio.group_card_versions cv join studio.group_items i on i.id = cv.item_id where i.board_id = st and (cv.person = lead or cv.removed_by = lead or cv.agent_name is not null))
     or (select removed_by from studio.group_card_versions where id = s1) is not null then
    raise exception 'READ-BACK FAILED: a name is left after the lead''s account''s deletion'; end if;

  -- Removed: the note on the card (realistic rows delete cleanly); its answer goes with it.
  delete from studio.group_notes where id = note1;
  select count(*) into n from studio.group_card_answers where note_id = note1;
  if n <> 0 then raise exception 'READ-BACK FAILED: an answer outlived its note'; end if;
  raise notice 'READ-BACK PASSED';
end $$;
rollback;
-- The editor shows this row only if every check above passed (an error stops the script before it).
select 'READ-BACK PASSED' as read_back;
