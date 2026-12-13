-- NEXT_x_posts_pictures.sql: X posts, release 3 (owner, 2026-12-09; branch x-posts-pictures): a card's picture (one for
-- now) with its alt text, and the link card the preview shows. Unnumbered until merge: it takes the next free number then,
-- checked against origin/main and production. NOT APPLIED. Per the owner (2026-12-09), it goes to Claude to test before
-- the owner applies it. Drafted by the coding agent (Claude, a closed model by Anthropic). Tested on in-memory PGlite
-- against main's migrations through 0064 (npm run test:x-posts).
-- Requires 0064_x_posts.sql (applied 2026-11-25). Nothing else.
--
-- MUST RUN AS postgres (the role that owns the `studio` schema), in the Supabase SQL Editor. Four parts, in order:
-- A. the dry run (the migration's own SQL, ending in `rollback;`: it changes nothing), B. the migration (ending in
-- `commit;`), C. the read-back (after B: realistic rows written as the site writes them, bad rows refused, all inside a
-- transaction that ends in `rollback;`; it ends "READ-BACK PASSED"; it sets no role), and D. the undo, only if the
-- release is withdrawn. Safe to run twice. Additive: new columns, and the checks that cover them.
--
-- What it changes.
-- - studio.x_proposals: picture_key (x-posts/<sha256>.jpg in the private bucket), picture_sha256, picture_alt (at most
--   1000 characters, X's limit), picture_width, picture_height, picture_bytes (at most 5 MB, X's limit), link_card (the
--   preview's copy of the link's card tags, or that they couldn't be read), x_media_id (X's id for the uploaded picture).
--   A picture has all its fields or none; alt text needs a picture; the key is the picture's own sha256.
-- - The freeze (studio.x_proposals_freeze) covers every new column: a posted card's picture, alt text, link card and
--   media can't change, and a deleted card never changes (owner, 2026-12-09: "the database check must cover any new
--   columns").
-- - studio.x_post_log: picture_sha256 (the picture at that moment), and two events: picture_changed (by a person; resets
--   the approvals, as an edit does) and media_uploaded (the upload to X, with what it cost).
-- Rights unchanged; nothing for anon or authenticated.
--
-- Safe with today's live code (main): the new columns are null and nothing reads them until release 3.

-- A. DRY RUN: the migration below, ending in rollback; nothing is kept. Expect no error.
begin;
alter table studio.x_proposals add column if not exists picture_key text;
alter table studio.x_proposals add column if not exists picture_sha256 text;
alter table studio.x_proposals add column if not exists picture_alt text;
alter table studio.x_proposals add column if not exists picture_width int;
alter table studio.x_proposals add column if not exists picture_height int;
alter table studio.x_proposals add column if not exists picture_bytes int;
alter table studio.x_proposals add column if not exists link_card jsonb;
alter table studio.x_proposals add column if not exists x_media_id text;
alter table studio.x_proposals drop constraint if exists x_proposals_picture_shape;
alter table studio.x_proposals add constraint x_proposals_picture_shape check (
  (picture_key is null) = (picture_sha256 is null) and (picture_key is null) = (picture_width is null)
  and (picture_key is null) = (picture_height is null) and (picture_key is null) = (picture_bytes is null)
  and (picture_sha256 is null or picture_sha256 ~ '^[0-9a-f]{64}$')
  and (picture_key is null or picture_key = 'x-posts/' || picture_sha256 || '.jpg')
  and (picture_alt is null or (picture_key is not null and char_length(picture_alt) between 1 and 1000 and btrim(picture_alt) <> ''))
  and (picture_width is null or picture_width between 1 and 8192) and (picture_height is null or picture_height between 1 and 8192)
  and (picture_bytes is null or picture_bytes between 1 and 5242880)
  and (link_card is null or (jsonb_typeof(link_card) = 'object' and length(link_card::text) <= 4000))
  and (x_media_id is null or (x_media_id ~ '^[0-9]{1,25}$' and picture_key is not null))
);
-- Once posted, a card is frozen, its picture, alt text and link card included: its only change is to 'deleted' (with
-- deleted_at), and a deleted card never changes.
create or replace function studio.x_proposals_freeze() returns trigger language plpgsql set search_path = '' as $fn$
begin
  if old.status = 'deleted' then
    raise exception 'x_proposals: a deleted post is final' using errcode = 'check_violation';
  end if;
  if old.status = 'posted' and not (new.status = 'deleted' and new.deleted_at is not null
      and (new.id, new.source, new.proposer_discord_id, new.proposer_name, new.body, new.link, new.subject_kind, new.subject_id,
        new.discord_message_id, new.x_post_id, new.redraft_of, new.created_at, new.posted_at,
        new.picture_key, new.picture_sha256, new.picture_alt, new.picture_width, new.picture_height, new.picture_bytes, new.link_card, new.x_media_id)
        is not distinct from (old.id, old.source, old.proposer_discord_id, old.proposer_name, old.body, old.link, old.subject_kind,
        old.subject_id, old.discord_message_id, old.x_post_id, old.redraft_of, old.created_at, old.posted_at,
        old.picture_key, old.picture_sha256, old.picture_alt, old.picture_width, old.picture_height, old.picture_bytes, old.link_card, old.x_media_id)) then
    raise exception 'x_proposals: a posted card can only be marked deleted' using errcode = 'check_violation';
  end if;
  return new;
end
$fn$;
revoke all on function studio.x_proposals_freeze() from public;
alter table studio.x_post_log add column if not exists picture_sha256 text;
alter table studio.x_post_log drop constraint if exists x_post_log_picture;
alter table studio.x_post_log add constraint x_post_log_picture check (picture_sha256 is null or picture_sha256 ~ '^[0-9a-f]{64}$');
alter table studio.x_post_log drop constraint if exists x_post_log_event_check;
alter table studio.x_post_log add constraint x_post_log_event_check check (event in ('proposed', 'suggested', 'edited', 'approved', 'unapproved', 'withdrawn', 'auto_withdrawn',
  'would_post', 'held', 'posted', 'post_failed', 'post_unknown', 'deleted', 'auto_deleted', 'delete_failed', 'redrafted_to', 'redrafted_from',
  'picture_changed', 'media_uploaded'));
alter table studio.x_post_log drop constraint if exists x_post_log_actor;
alter table studio.x_post_log add constraint x_post_log_actor check ((actor_discord_id is null) = (actor_name is null)
  and (event not in ('proposed', 'edited', 'approved', 'unapproved', 'withdrawn', 'deleted', 'redrafted_to', 'redrafted_from', 'picture_changed') or actor_discord_id is not null)
  and (event not in ('suggested', 'auto_withdrawn', 'auto_deleted') or actor_discord_id is null));
alter table studio.x_post_log drop constraint if exists x_post_log_cost;
alter table studio.x_post_log add constraint x_post_log_cost check (cost_usd is null or event in ('posted', 'post_unknown', 'deleted', 'auto_deleted', 'media_uploaded'));
rollback;

-- B. MIGRATION.
begin;
alter table studio.x_proposals add column if not exists picture_key text;
alter table studio.x_proposals add column if not exists picture_sha256 text;
alter table studio.x_proposals add column if not exists picture_alt text;
alter table studio.x_proposals add column if not exists picture_width int;
alter table studio.x_proposals add column if not exists picture_height int;
alter table studio.x_proposals add column if not exists picture_bytes int;
alter table studio.x_proposals add column if not exists link_card jsonb;
alter table studio.x_proposals add column if not exists x_media_id text;
alter table studio.x_proposals drop constraint if exists x_proposals_picture_shape;
alter table studio.x_proposals add constraint x_proposals_picture_shape check (
  (picture_key is null) = (picture_sha256 is null) and (picture_key is null) = (picture_width is null)
  and (picture_key is null) = (picture_height is null) and (picture_key is null) = (picture_bytes is null)
  and (picture_sha256 is null or picture_sha256 ~ '^[0-9a-f]{64}$')
  and (picture_key is null or picture_key = 'x-posts/' || picture_sha256 || '.jpg')
  and (picture_alt is null or (picture_key is not null and char_length(picture_alt) between 1 and 1000 and btrim(picture_alt) <> ''))
  and (picture_width is null or picture_width between 1 and 8192) and (picture_height is null or picture_height between 1 and 8192)
  and (picture_bytes is null or picture_bytes between 1 and 5242880)
  and (link_card is null or (jsonb_typeof(link_card) = 'object' and length(link_card::text) <= 4000))
  and (x_media_id is null or (x_media_id ~ '^[0-9]{1,25}$' and picture_key is not null))
);
-- Once posted, a card is frozen, its picture, alt text and link card included: its only change is to 'deleted' (with
-- deleted_at), and a deleted card never changes.
create or replace function studio.x_proposals_freeze() returns trigger language plpgsql set search_path = '' as $fn$
begin
  if old.status = 'deleted' then
    raise exception 'x_proposals: a deleted post is final' using errcode = 'check_violation';
  end if;
  if old.status = 'posted' and not (new.status = 'deleted' and new.deleted_at is not null
      and (new.id, new.source, new.proposer_discord_id, new.proposer_name, new.body, new.link, new.subject_kind, new.subject_id,
        new.discord_message_id, new.x_post_id, new.redraft_of, new.created_at, new.posted_at,
        new.picture_key, new.picture_sha256, new.picture_alt, new.picture_width, new.picture_height, new.picture_bytes, new.link_card, new.x_media_id)
        is not distinct from (old.id, old.source, old.proposer_discord_id, old.proposer_name, old.body, old.link, old.subject_kind,
        old.subject_id, old.discord_message_id, old.x_post_id, old.redraft_of, old.created_at, old.posted_at,
        old.picture_key, old.picture_sha256, old.picture_alt, old.picture_width, old.picture_height, old.picture_bytes, old.link_card, old.x_media_id)) then
    raise exception 'x_proposals: a posted card can only be marked deleted' using errcode = 'check_violation';
  end if;
  return new;
end
$fn$;
revoke all on function studio.x_proposals_freeze() from public;
alter table studio.x_post_log add column if not exists picture_sha256 text;
alter table studio.x_post_log drop constraint if exists x_post_log_picture;
alter table studio.x_post_log add constraint x_post_log_picture check (picture_sha256 is null or picture_sha256 ~ '^[0-9a-f]{64}$');
alter table studio.x_post_log drop constraint if exists x_post_log_event_check;
alter table studio.x_post_log add constraint x_post_log_event_check check (event in ('proposed', 'suggested', 'edited', 'approved', 'unapproved', 'withdrawn', 'auto_withdrawn',
  'would_post', 'held', 'posted', 'post_failed', 'post_unknown', 'deleted', 'auto_deleted', 'delete_failed', 'redrafted_to', 'redrafted_from',
  'picture_changed', 'media_uploaded'));
alter table studio.x_post_log drop constraint if exists x_post_log_actor;
alter table studio.x_post_log add constraint x_post_log_actor check ((actor_discord_id is null) = (actor_name is null)
  and (event not in ('proposed', 'edited', 'approved', 'unapproved', 'withdrawn', 'deleted', 'redrafted_to', 'redrafted_from', 'picture_changed') or actor_discord_id is not null)
  and (event not in ('suggested', 'auto_withdrawn', 'auto_deleted') or actor_discord_id is null));
alter table studio.x_post_log drop constraint if exists x_post_log_cost;
alter table studio.x_post_log add constraint x_post_log_cost check (cost_usd is null or event in ('posted', 'post_unknown', 'deleted', 'auto_deleted', 'media_uploaded'));
commit;

-- C. READ-BACK (after B), as postgres. Paste the lines below without their "-- ". It sets no role (postgres can't
--    switch roles in the SQL Editor): rights are read with has_table_privilege, rows are written as postgres, exactly as
--    the site writes them, all inside one transaction that ends in rollback. The Discord IDs and sha256s are made up.
--    Ends "READ-BACK PASSED"; each check raises "READ-BACK FAILED: …" on failure.
--
-- begin;
-- select column_name, data_type from information_schema.columns where table_schema = 'studio' and table_name = 'x_proposals' and column_name like 'picture%' or (table_schema = 'studio' and table_name = 'x_proposals' and column_name in ('link_card', 'x_media_id')) order by 1;
-- do $$
-- declare
--   proposer constant text := '100000000000000001';
--   second constant text := '100000000000000002';
--   lead constant text := '100000000000000003';
--   sha constant text := 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
--   sha2 constant text := 'b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90a1';
--   card_id bigint;
--   n int;
--   refused boolean;
-- begin
--   -- Rights: unchanged (studio_writer may select, insert and update proposals, never delete; the log is insert-only).
--   if not (has_table_privilege('studio_writer', 'studio.x_proposals', 'update') and has_table_privilege('studio_writer', 'studio.x_post_log', 'insert'))
--     or has_table_privilege('studio_writer', 'studio.x_proposals', 'delete') or has_table_privilege('studio_writer', 'studio.x_post_log', 'update')
--     then raise exception 'READ-BACK FAILED: studio_writer''s rights changed'; end if;
--   select count(*) into n from information_schema.columns where table_schema = 'studio' and table_name = 'x_proposals' and column_name in ('picture_key', 'picture_sha256', 'picture_alt', 'picture_width', 'picture_height', 'picture_bytes', 'link_card', 'x_media_id');
--   if n <> 8 then raise exception 'READ-BACK FAILED: % of the 8 new columns', n; end if;
--
--   -- A card with a picture and alt text, and the link's card, as the site writes it.
--   insert into studio.x_proposals (source, proposer_discord_id, proposer_name, body, link, discord_message_id, picture_key, picture_sha256, picture_alt, picture_width, picture_height, picture_bytes, link_card)
--     values ('team', proposer, 'naaate', 'Zei on the sky bridge.', 'https://snowmoon.party/chapter/1', '1300000000000000003', 'x-posts/' || sha || '.jpg', sha, 'Zei crossing a narrow bridge above the city at dusk.', 1600, 900, 412345,
--       '{"ok": true, "url": "https://snowmoon.party/chapter/1", "domain": "snowmoon.party", "title": "Chapter 1", "description": null, "image": "https://media.snowmoon.party/x.jpg", "large": true}'::jsonb)
--     returning id into card_id;
--   insert into studio.x_approvals (proposal_id, discord_user_id, discord_name) values (card_id, proposer, 'naaate');
--   insert into studio.x_post_log (proposal_id, event, actor_discord_id, actor_name, body, link, picture_sha256) values (card_id, 'proposed', proposer, 'naaate', 'Zei on the sky bridge.', 'https://snowmoon.party/chapter/1', sha);
--   -- The picture changed: approvals start again, logged with the new picture.
--   update studio.x_proposals set picture_key = 'x-posts/' || sha2 || '.jpg', picture_sha256 = sha2, picture_width = 1200, picture_height = 1200, picture_bytes = 300000, picture_alt = null, updated_at = now() where id = card_id;
--   insert into studio.x_post_log (proposal_id, event, actor_discord_id, actor_name, picture_sha256) values (card_id, 'picture_changed', proposer, 'naaate', sha2);
--   -- Posted, with its media, and the upload logged with what it cost.
--   insert into studio.x_approvals (proposal_id, discord_user_id, discord_name) values (card_id, lead, 'luisotravez');
--   update studio.x_proposals set status = 'posting' where id = card_id and status = 'open';
--   update studio.x_proposals set status = 'posted', x_post_id = '1993000000000000101', x_media_id = '1993000000000000102', posted_at = now() where id = card_id and status = 'posting';
--   insert into studio.x_post_log (proposal_id, event, actor_discord_id, actor_name, cost_usd, picture_sha256) values (card_id, 'media_uploaded', lead, 'luisotravez', 0.005, sha2);
--   insert into studio.x_post_log (proposal_id, event, actor_discord_id, actor_name, x_post_id, cost_usd) values (card_id, 'posted', lead, 'luisotravez', '1993000000000000101', 0.2);
--   -- A posted card's picture is frozen with the rest.
--   begin update studio.x_proposals set picture_alt = 'Something else.' where id = card_id; refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a posted card''s alt text was changed'; end if;
--   begin update studio.x_proposals set picture_key = 'x-posts/' || sha || '.jpg', picture_sha256 = sha where id = card_id; refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a posted card''s picture was changed'; end if;
--   begin update studio.x_proposals set link_card = '{"ok": false}'::jsonb where id = card_id; refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a posted card''s link card was changed'; end if;
--   begin update studio.x_proposals set x_media_id = null where id = card_id; refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a posted card''s media was changed'; end if;
--   -- Marking it deleted can't change the picture either (the case a freeze without the new columns would let through).
--   begin update studio.x_proposals set status = 'deleted', deleted_at = now(), picture_alt = 'Something else.' where id = card_id; refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a delete that also changed the alt text was accepted'; end if;
--   begin update studio.x_proposals set status = 'deleted', deleted_at = now(), picture_key = 'x-posts/' || sha || '.jpg', picture_sha256 = sha where id = card_id; refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a delete that also changed the picture was accepted'; end if;
--   begin update studio.x_proposals set status = 'deleted', deleted_at = now(), link_card = null where id = card_id; refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a delete that also dropped the link card was accepted'; end if;
--   update studio.x_proposals set status = 'deleted', deleted_at = now() where id = card_id and status = 'posted';
--   select count(*) into n from studio.x_proposals where id = card_id and status = 'deleted' and picture_sha256 = sha2 and x_media_id = '1993000000000000102';
--   if n <> 1 then raise exception 'READ-BACK FAILED: posted to deleted did not keep the picture'; end if;
--
--   -- Bad rows are refused.
--   begin insert into studio.x_proposals (source, proposer_discord_id, proposer_name, body, picture_key) values ('team', proposer, 'naaate', 'x', 'x-posts/' || sha || '.jpg'); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a picture without its sha256 and size was accepted'; end if;
--   begin insert into studio.x_proposals (source, proposer_discord_id, proposer_name, body, picture_key, picture_sha256, picture_width, picture_height, picture_bytes) values ('team', proposer, 'naaate', 'x', 'x-posts/' || sha2 || '.jpg', sha, 10, 10, 10); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a picture key that isn''t its sha256 was accepted'; end if;
--   begin insert into studio.x_proposals (source, proposer_discord_id, proposer_name, body, picture_key, picture_sha256, picture_width, picture_height, picture_bytes) values ('team', proposer, 'naaate', 'x', 'pictures/' || sha || '.jpg', sha, 10, 10, 10); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a picture outside x-posts/ was accepted'; end if;
--   begin insert into studio.x_proposals (source, proposer_discord_id, proposer_name, body, picture_alt) values ('team', proposer, 'naaate', 'x', 'alt with no picture'); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: alt text without a picture was accepted'; end if;
--   begin insert into studio.x_proposals (source, proposer_discord_id, proposer_name, body, picture_key, picture_sha256, picture_width, picture_height, picture_bytes, picture_alt) values ('team', proposer, 'naaate', 'x', 'x-posts/' || sha || '.jpg', sha, 10, 10, 10, repeat('a', 1001)); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: alt text over 1000 characters was accepted'; end if;
--   begin insert into studio.x_proposals (source, proposer_discord_id, proposer_name, body, picture_key, picture_sha256, picture_width, picture_height, picture_bytes) values ('team', proposer, 'naaate', 'x', 'x-posts/' || sha || '.jpg', sha, 10, 10, 5242881); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a picture over 5 MB was accepted'; end if;
--   begin insert into studio.x_post_log (proposal_id, event, picture_sha256) values (card_id, 'picture_changed', sha); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a picture change without who was accepted'; end if;
--   begin insert into studio.x_post_log (proposal_id, event, actor_discord_id, actor_name, cost_usd) values (card_id, 'picture_changed', second, 'garance', 0.01); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a cost on a picture change was accepted'; end if;
--
--   select count(*) into n from studio.x_post_log where proposal_id = card_id;
--   if n <> 4 then raise exception 'READ-BACK FAILED: % log rows, not 4', n; end if;
--   delete from studio.x_post_log where proposal_id = card_id;
--   delete from studio.x_approvals where proposal_id = card_id;
--   delete from studio.x_proposals where id = card_id;
--   if exists (select 1 from studio.x_proposals where id = card_id) then raise exception 'READ-BACK FAILED: the test rows were not deleted'; end if;
--   raise notice 'READ-BACK PASSED';
-- end $$;
-- rollback;

-- D. UNDO, only if the release is withdrawn (after the code that reads these columns is gone), as postgres. Paste the
--    lines below without their "-- ". It puts back 0064's checks and freeze, and only while nothing uses the new columns:
--    once any card has a picture, or the log has a picture change or an upload, it refuses ("UNDO REFUSED", nothing is
--    changed; export the rows first and ask the owner). Claude's test on Postgres 16, 2026-12-09: without this guard it
--    failed partway, on a check.
-- begin;
-- do $$
-- begin
--   if exists (select 1 from studio.x_proposals where picture_key is not null or picture_alt is not null or x_media_id is not null) then
--     raise exception 'UNDO REFUSED: a card has a picture; nothing is changed';
--   end if;
--   if exists (select 1 from studio.x_post_log where event in ('picture_changed', 'media_uploaded') or picture_sha256 is not null) then
--     raise exception 'UNDO REFUSED: the log has a picture change or an upload; nothing is changed';
--   end if;
-- end;
-- $$;
-- alter table studio.x_post_log drop constraint if exists x_post_log_cost;
-- alter table studio.x_post_log add constraint x_post_log_cost check (cost_usd is null or event in ('posted', 'post_unknown', 'deleted', 'auto_deleted'));
-- alter table studio.x_post_log drop constraint if exists x_post_log_actor;
-- alter table studio.x_post_log add constraint x_post_log_actor check ((actor_discord_id is null) = (actor_name is null)
--   and (event not in ('proposed', 'edited', 'approved', 'unapproved', 'withdrawn', 'deleted', 'redrafted_to', 'redrafted_from') or actor_discord_id is not null)
--   and (event not in ('suggested', 'auto_withdrawn', 'auto_deleted') or actor_discord_id is null));
-- alter table studio.x_post_log drop constraint if exists x_post_log_event_check;
-- alter table studio.x_post_log add constraint x_post_log_event_check check (event in ('proposed', 'suggested', 'edited', 'approved', 'unapproved', 'withdrawn', 'auto_withdrawn',
--   'would_post', 'held', 'posted', 'post_failed', 'post_unknown', 'deleted', 'auto_deleted', 'delete_failed', 'redrafted_to', 'redrafted_from'));
-- alter table studio.x_post_log drop constraint if exists x_post_log_picture;
-- alter table studio.x_post_log drop column if exists picture_sha256;
-- create or replace function studio.x_proposals_freeze() returns trigger language plpgsql set search_path = '' as $fn$
-- begin
--   if old.status = 'deleted' then
--     raise exception 'x_proposals: a deleted post is final' using errcode = 'check_violation';
--   end if;
--   if old.status = 'posted' and not (new.status = 'deleted' and new.deleted_at is not null
--       and (new.id, new.source, new.proposer_discord_id, new.proposer_name, new.body, new.link, new.subject_kind, new.subject_id,
--         new.discord_message_id, new.x_post_id, new.redraft_of, new.created_at, new.posted_at)
--         is not distinct from (old.id, old.source, old.proposer_discord_id, old.proposer_name, old.body, old.link, old.subject_kind,
--         old.subject_id, old.discord_message_id, old.x_post_id, old.redraft_of, old.created_at, old.posted_at)) then
--     raise exception 'x_proposals: a posted card can only be marked deleted' using errcode = 'check_violation';
--   end if;
--   return new;
-- end
-- $fn$;
-- revoke all on function studio.x_proposals_freeze() from public;
-- alter table studio.x_proposals drop constraint if exists x_proposals_picture_shape;
-- alter table studio.x_proposals drop column if exists x_media_id;
-- alter table studio.x_proposals drop column if exists link_card;
-- alter table studio.x_proposals drop column if exists picture_bytes;
-- alter table studio.x_proposals drop column if exists picture_height;
-- alter table studio.x_proposals drop column if exists picture_width;
-- alter table studio.x_proposals drop column if exists picture_alt;
-- alter table studio.x_proposals drop column if exists picture_sha256;
-- alter table studio.x_proposals drop column if exists picture_key;
-- commit;
