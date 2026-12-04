-- 0058_review_archive.sql: "Archive" on /admin/bounty (owner, 2026-12-04; branch review-archive, PR #275). Numbered at
-- merge on 2026-12-04 (was NEXT_review_archive.sql), the next free number after main's 0001-0057 (no unmerged branch holds
-- a later number). APPLIED by the owner in production on 2026-12-04 (A, B, C: the read-back passed). Drafted by the coding
-- agent (Claude, a closed model by Anthropic). Tested on in-memory PGlite against main's migrations
-- (npm run test:bounty-review).
-- Requires 0050_bounty_review.sql (studio.review_labels, studio.review_log).
--
-- MUST RUN AS postgres (the role that owns the `studio` schema), in the Supabase SQL Editor. Four parts, in order:
-- A. the dry run (the migration's own SQL, ending in `rollback;`: it changes nothing), B. the migration (ending in
-- `commit;`), C. the read-back (after B: realistic rows inserted, bad rows refused, rows deleted, all inside a
-- transaction that ends in `rollback;`; it ends "READ-BACK PASSED"), and D. the undo, only if the release is withdrawn.
-- Safe to run twice. No new table, no new grant: studio_writer already may select, insert and delete labels.
--
-- What it is for. An admin can archive a bounty claim or a challenge entry they don't want to see again, with a short
-- reason (owner, 2026-12-04: "a short note of why I don't want to look at it again"). Archiving is one more row in
-- studio.review_labels, label 'archived', with its reason (1 to 140 characters, required); unarchiving deletes it. Each
-- change is in studio.review_log, the reason in its note. Private, like the labels (P5b's line names these tables).
-- - review_labels: a `reason` column (only for 'archived', and required there), and 'archived' among the labels.
-- - review_log: 'archived' among the labels; an archive's log row carries its reason as its note.
--
-- Safe with today's live code (main at 46083efd, 2026-12-04): it reads labels without the new column, and writes only the
-- three labels with no reason, which the new checks still accept.

-- A. DRY RUN: the migration below, ending in rollback; nothing is kept. Expect no error.
begin;
alter table studio.review_labels add column if not exists reason text;
alter table studio.review_labels drop constraint if exists review_labels_label_check;
alter table studio.review_labels add constraint review_labels_label_check check (label in ('followed_directions', 'good', 'top', 'archived'));
alter table studio.review_labels drop constraint if exists review_labels_reason;
alter table studio.review_labels add constraint review_labels_reason check (
  (label = 'archived' and reason is not null and char_length(reason) between 1 and 140 and btrim(reason) <> '')
  or (label <> 'archived' and reason is null));
alter table studio.review_log drop constraint if exists review_log_label_check;
alter table studio.review_log add constraint review_log_label_check check (label in ('followed_directions', 'good', 'top', 'archived'));
alter table studio.review_log drop constraint if exists review_log_shape;
alter table studio.review_log add constraint review_log_shape check (
  (change in ('label_on', 'label_off') and label is not null and (note is null or (change = 'label_on' and label = 'archived' and char_length(note) between 1 and 140)))
  or (change = 'note_set' and label is null and note is not null)
  or (change = 'note_cleared' and label is null and note is null));
rollback;

-- B. MIGRATION.
begin;
alter table studio.review_labels add column if not exists reason text;
alter table studio.review_labels drop constraint if exists review_labels_label_check;
alter table studio.review_labels add constraint review_labels_label_check check (label in ('followed_directions', 'good', 'top', 'archived'));
alter table studio.review_labels drop constraint if exists review_labels_reason;
alter table studio.review_labels add constraint review_labels_reason check (
  (label = 'archived' and reason is not null and char_length(reason) between 1 and 140 and btrim(reason) <> '')
  or (label <> 'archived' and reason is null));
alter table studio.review_log drop constraint if exists review_log_label_check;
alter table studio.review_log add constraint review_log_label_check check (label in ('followed_directions', 'good', 'top', 'archived'));
alter table studio.review_log drop constraint if exists review_log_shape;
alter table studio.review_log add constraint review_log_shape check (
  (change in ('label_on', 'label_off') and label is not null and (note is null or (change = 'label_on' and label = 'archived' and char_length(note) between 1 and 140)))
  or (change = 'note_set' and label is null and note is not null)
  or (change = 'note_cleared' and label is null and note is null));
commit;

-- C. READ-BACK (after B), as postgres. Paste the lines below without their "-- ". Everything is inside one transaction
--    that ends in rollback, so nothing is kept even if a check fails part way. The admin FID 2147483646 fits the columns
--    and belongs to no one. Ends "READ-BACK PASSED"; each check raises "READ-BACK FAILED: …" on failure.
--
-- begin;
-- do $$
-- declare
--   a constant bigint := 2147483646;
--   c constant text := '560:4294';
--   e constant text := '72222222-2222-4222-8222-222222222222';
--   n int;
--   refused boolean;
-- begin
--   if not exists (select 1 from information_schema.columns where table_schema = 'studio' and table_name = 'review_labels' and column_name = 'reason') then raise exception 'READ-BACK FAILED: review_labels has no reason column'; end if;
--   -- Realistic rows, as the site writes them: a claim archived with a reason, an entry with a label (no reason), their log rows.
--   insert into studio.review_labels (kind, subject, label, reason, set_by) values ('bounty_claim', c, 'archived', 'Several addresses, likely one person', a);
--   insert into studio.review_log (kind, subject, change, label, note, by_fid) values ('bounty_claim', c, 'label_on', 'archived', 'Several addresses, likely one person', a);
--   insert into studio.review_labels (kind, subject, label, set_by) values ('challenge_entry', e, 'good', a);
--   insert into studio.review_log (kind, subject, change, label, by_fid) values ('challenge_entry', e, 'label_on', 'good', a);
--   select count(*) into n from studio.review_labels where set_by = a;
--   if n <> 2 then raise exception 'READ-BACK FAILED: % of 2 labels kept', n; end if;
--   -- Unarchiving deletes it; the log keeps the change.
--   delete from studio.review_labels where kind = 'bounty_claim' and subject = c and label = 'archived';
--   insert into studio.review_log (kind, subject, change, label, by_fid) values ('bounty_claim', c, 'label_off', 'archived', a);
--   -- Bad rows are refused: an archive without a reason, a blank one, one over 140 characters, a reason on another label,
--   -- a fifth label, a log row with a note on a label other than archived.
--   begin insert into studio.review_labels (kind, subject, label, set_by) values ('bounty_claim', c, 'archived', a); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: an archive without a reason was accepted'; end if;
--   begin insert into studio.review_labels (kind, subject, label, reason, set_by) values ('bounty_claim', c, 'archived', '   ', a); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a blank reason was accepted'; end if;
--   begin insert into studio.review_labels (kind, subject, label, reason, set_by) values ('bounty_claim', c, 'archived', repeat('x', 141), a); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a reason over 140 characters was accepted'; end if;
--   begin insert into studio.review_labels (kind, subject, label, reason, set_by) values ('bounty_claim', c, 'top', 'why', a); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a reason on another label was accepted'; end if;
--   begin insert into studio.review_labels (kind, subject, label, set_by) values ('bounty_claim', c, 'winner', a); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a fifth label was accepted'; end if;
--   begin insert into studio.review_log (kind, subject, change, label, note, by_fid) values ('bounty_claim', c, 'label_on', 'good', 'why', a); refused := false; exception when check_violation then refused := true; end;
--   if not refused then raise exception 'READ-BACK FAILED: a note on a label other than archived was accepted in the log'; end if;
--   select count(*) into n from studio.review_log where by_fid = a;
--   if n <> 3 then raise exception 'READ-BACK FAILED: % log rows, not 3', n; end if;
--   delete from studio.review_labels where set_by = a;
--   delete from studio.review_log where by_fid = a;
--   if exists (select 1 from studio.review_labels where set_by = a) or exists (select 1 from studio.review_log where by_fid = a) then raise exception 'READ-BACK FAILED: the test rows were not deleted'; end if;
--   raise notice 'READ-BACK PASSED';
-- end $$;
-- rollback;

-- D. UNDO, only if the release is withdrawn (after the code that reads the column is gone). It deletes every archive
--    and the archives' log rows (their reasons with them). Paste without the "-- ".
-- begin;
-- delete from studio.review_labels where label = 'archived';
-- delete from studio.review_log where label = 'archived';
-- alter table studio.review_log drop constraint if exists review_log_shape;
-- alter table studio.review_log add constraint review_log_shape check ((change in ('label_on', 'label_off') and label is not null and note is null) or (change = 'note_set' and label is null and note is not null) or (change = 'note_cleared' and label is null and note is null));
-- alter table studio.review_log drop constraint if exists review_log_label_check;
-- alter table studio.review_log add constraint review_log_label_check check (label in ('followed_directions', 'good', 'top'));
-- alter table studio.review_labels drop constraint if exists review_labels_reason;
-- alter table studio.review_labels drop constraint if exists review_labels_label_check;
-- alter table studio.review_labels add constraint review_labels_label_check check (label in ('followed_directions', 'good', 'top'));
-- alter table studio.review_labels drop column if exists reason;
-- commit;
