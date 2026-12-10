/**
 * The group as a review tool (Nate, 2026-12-08/09; branch group-review; step 2 of
 * docs/proposals/working-groups-group-page-and-discord.md): notes with a life (Open, In a Run, Answered, Asked again,
 * Resolved, Won't do; resolving append only, the latest counts), "Looks right" (never counted), "last looked", a Run's
 * end, the Home's lists and "Lately". No network, no production database: an in-memory Postgres (PGlite) with every
 * numbered migration, the three NEXT files of groups-discord and NEXT_group_review.sql part by part, the real store and
 * routes as studio_writer. Fails (exit 1) on any problem; the migration's rules are proven on planted faults.
 *
 *   npm run test:group-review
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import sharp from 'sharp';

process.env.IMAGES_TICKET_SECRET ||= 'test-secret-'.padEnd(48, 'x');
process.env.FARCASTER_API_URL = 'http://127.0.0.1:9';
delete process.env.VERCEL;
const STORE = mkdtempSync(path.join(os.tmpdir(), 'group-review-test-'));
process.env.GROUPS_TEST_STORE = STORE;
const ROOT = path.resolve(import.meta.dirname, '..');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passed++;
  else failures.push(`${label}${detail ? `: ${detail}` : ''}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${!ok && detail ? ` (${detail})` : ''}`);
};
const proof = (label: string, caught: boolean) => check(`proof: ${label}`, caught);
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const throws = async (f: () => Promise<unknown>, re?: RegExp) => {
  try { await f(); return false; } catch (e) { return re ? re.test(String((e as Error).message)) : true; }
};
const strip = (s: string) => s.replace(/--[^\n]*/g, '').trim();
const parts = (file: string) => {
  const t = read(file);
  const at = (h: string) => t.indexOf(`\n-- ${h}`);
  const part = (a: string, b: string | null) => t.slice(t.indexOf('\n', at(a) + 1) + 1, b ? at(b) : t.length);
  return { text: t, dry: strip(part('A. DRY RUN', 'B. MIGRATION')), mig: strip(part('B. MIGRATION', 'C. READ-BACK')), rb: part('C. READ-BACK', 'D. UNDO').trim(),
    undo: part('D. UNDO', null).split('\n').filter((l) => l.startsWith('-- ')).map((l) => l.slice(3)).filter((l) => !/^Paste|^UNDO/.test(l)).join('\n') };
};
const BEFORE = ['NEXT_groups_discord.sql', 'NEXT_discord_connections.sql', 'NEXT_groups_discord_uploads.sql'];
const fresh = async () => {
  const p = new PGlite();
  await p.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
  for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) await p.exec(read(`supabase/migrations/${f}`));
  for (const f of BEFORE) await p.exec(parts(`supabase/migrations/${f}`).mig);
  return p;
};

// --- The migration file -------------------------------------------------------------------------------------------
const FILE = 'supabase/migrations/NEXT_group_review.sql';
const M = parts(FILE);
check('M1 the file says who runs it (postgres, in the Supabase SQL Editor), that it is not applied, and that it runs after #297\'s three', /MUST RUN AS postgres/.test(M.text) && /Supabase SQL Editor/.test(M.text) && /NOT APPLIED anywhere/.test(M.text) && /Run it after the three NEXT files of groups-discord/.test(M.text));
check('M2 unnumbered on its branch (NEXT_)', /^NEXT_/.test(path.basename(FILE)));
check('M3 A ends in rollback, B in commit, C in a rolled-back read-back ending READ-BACK PASSED, D undoes', M.dry.startsWith('begin;') && M.dry.endsWith('rollback;') && M.mig.startsWith('begin;') && M.mig.endsWith('commit;')
  && M.rb.startsWith('begin;') && M.rb.endsWith('rollback;') && /READ-BACK PASSED/.test(M.rb) && /drop table if exists studio\.group_note_resolutions/.test(M.undo));
check('M4 the dry run is the migration word for word', M.dry.slice(0, -'rollback;'.length) === M.mig.slice(0, -'commit;'.length));
check('M5 the read-back inserts and deletes realistic rows (notes, resolutions, looks) and sets no role', ['group_notes', 'group_note_resolutions', 'group_item_seen'].every((t) => new RegExp(`insert into studio\\.${t}`).test(M.rb) && new RegExp(`delete from studio\\.${t}`).test(M.rb)) && !/set role/i.test(M.rb));
const pg = await fresh();
const has = async () => Number((await pg.query<{ n: number }>(`select count(*)::int as n from information_schema.tables where table_schema = 'studio' and table_name in ('group_note_resolutions', 'group_item_seen', 'group_note_states')`)).rows[0].n);
await pg.exec(M.dry);
check('M6 the dry run leaves nothing', (await has()) === 0);
await pg.exec(M.mig);
check('M7 B makes the two tables and the view, and applies twice', (await has()) === 3 && !(await throws(() => pg.exec(M.mig))));
check('M8 C passes and keeps nothing', !(await throws(() => pg.exec(M.rb))) && Number((await pg.query<{ n: number }>(`select (select count(*) from studio.group_note_resolutions) + (select count(*) from studio.group_item_seen) + (select count(*) from studio.group_notes) as n`)).rows[0].n) === 0);
for (const [label, from, to, re] of [
  ['a Won\'t do may go without a reason', "constraint group_note_resolutions_reason check ((action = 'wont_do') = (reason is not null))", "constraint group_note_resolutions_reason check (true)"],
  ['studio_writer may rewrite the resolving history', 'grant select on studio.group_note_resolutions, studio.group_item_seen to studio_writer;', 'grant select, update, delete on studio.group_note_resolutions, studio.group_item_seen to studio_writer;'],
  ['a look may be later than now (no trigger)', 'create trigger group_item_seen_not_ahead before insert or update on studio.group_item_seen for each row execute function studio.group_item_seen_not_ahead();', ''],
  ['studio_writer may choose a look\'s time on insert', 'grant insert (person, item_id) on studio.group_item_seen to studio_writer;', 'grant insert on studio.group_item_seen to studio_writer;'],
  ['a "Looks right" gets a state like an ask', "when nt.kind not in ('change', 'question') then null", "when nt.kind not in ('change', 'question', 'keep') then null"],
  ['a Run that ended still counts as working on its asks', 'where r.finished_at is null and x #>>', 'where true and x #>>'],
  ['the site may end a Run by hand', 'grant update (seen_at) on studio.group_item_seen to studio_writer;', 'grant update (seen_at) on studio.group_item_seen to studio_writer; grant update (finished_at) on studio.group_runs to studio_writer;'],
  ['a Design may be "chosen" as anything', "chosen_as text not null check (chosen_as in ('city', 'style', 'character')),", 'chosen_as text not null,'],
  // The table's own foreign key (board and kind) refuses it too: either way C fails.
  ['a Design may be moved into a Scene', "and nb.kind = v_kind) then return false; end if;", ") then return false; end if;", /READ-BACK FAILED|foreign key/],
] as [string, string, string, RegExp?][]) {
  const bad = await fresh();
  await bad.exec(M.mig.split(from).join(to));
  proof(`C fails when ${label}`, await throws(() => bad.exec(M.rb), re ?? /READ-BACK FAILED/));
  await bad.close();
}
await pg.exec(`do $$ declare b bigint; it bigint; begin
  insert into studio.group_boards (group_key, kind, title, created_by) values ('ep1', 'scene', 'Undo test', 6786) returning id into b;
  insert into studio.group_items (board_id, board_kind, kind, label, created_by) values (b, 'scene', 'shot', 'U1', 6786) returning id into it;
  insert into studio.group_item_seen (person, item_id) values (6786, it); end $$;`);
check('M9 D is refused once anything here was used', await throws(() => pg.exec(M.undo), /UNDO REFUSED/));
await pg.exec('rollback');
await pg.exec(`delete from studio.group_item_seen; delete from studio.group_items where label = 'U1'; delete from studio.group_boards where title = 'Undo test';`);
await pg.exec(M.undo);
check('M10 D undoes it when nothing used it', (await has()) === 0);
await pg.exec(M.mig);

// --- The site, as studio_writer -----------------------------------------------------------------------------------
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
process.env.STUDIO_DATABASE_URL = `postgres://studio_writer@127.0.0.1:${(server as unknown as { port: number }).port}/postgres`;
const { db } = await import('../src/lib/db');
const sql = db()!;
await sql`set role studio_writer`;
const { WORKING_GROUPS } = await import('../src/lib/config');
const S = await import('../src/lib/groups/store');
const F = await import('../src/lib/groups/files');
const { signFarcasterSession } = await import('../src/lib/farcaster-session');
const W = sql as unknown as Parameters<typeof S.overview>[0];
const NATE = 6786, GARANCE = 193912, THIRD = 4747, OTHER_LEAD = 5151;
(WORKING_GROUPS.groups as unknown as { key: string; name: string; lead: number; members: number[]; approved: boolean }[]).push({ key: 'other', name: 'Other', lead: OTHER_LEAD, members: [OTHER_LEAD], approved: false });
const ep1 = WORKING_GROUPS.groups.find((g) => g.key === 'ep1') as unknown as { members: number[] };
ep1.members.push(THIRD);
// A refusal straight from the test database as studio_writer (a refusal over the site's connection resets it, losing the role).
const refusedAsWriter = async (q: string) => { try { await pg.exec(`begin; set local role studio_writer; ${q}; commit;`); return false; } catch { await pg.exec('rollback').catch(() => {}); return true; } };
const count = async (t: string, where = 'true') => Number((await sql.unsafe(`select count(*)::int as n from studio.${t} where ${where}`))[0].n);
const png = (c: string) => sharp({ create: { width: 64, height: 40, channels: 3, background: c } }).png().toBuffer();
const recipe = { model: 'openai/gpt-image-2.5-sunburst', model_version: 'gpt-image-2.5-sunburst, as sent on 2026-12-09', prompt: 'the arena', rerun: S.CLOSE_MATCH };
const scene = await S.createBoard(W, 'ep1', 'scene', 'Cold open', NATE);
const f21 = await S.createItem(W, 'ep1', scene, 'F21', NATE), f22 = await S.createItem(W, 'ep1', scene, 'F22', NATE);
const run0 = await S.startRun(W, 'ep1', { changes: [{ change: 'first pass', notes: [] }], capUsd: 1, approvedBy: NATE, approvedWords: 'go', agentId: null, agentName: null });
const addV = async (item: number, color: string, run: number, answers: number[] = []) =>
  (await S.addVersion(W, 'ep1', { itemId: item, runId: run, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(color)), recipe, costUsd: 0.01, directedBy: NATE, agentId: null, agentName: null, refs: [], answers })).id;
const v1 = await addV(f21, '#334', run0);
await addV(f22, '#445', run0);
await S.finishRun(W, 'ep1', run0);
const state = async (id: number) => (await S.itemView(W, 'ep1', f21))!.thread.find((t) => t.id === id)?.state ?? null;

// Asks: Open → In a Run → Answered; a Run's end; resolving, reopening, asking again.
const ask = await S.addNote(W, 'ep1', v1, GARANCE, 'The pods should face out.', 'change');
check('S1 a new ask is Open, and waits', (await state(ask)) === 'open' && (await S.openNotes(W, 'ep1')).some((x) => x.id === ask && x.state === 'open'));
const run1 = await S.startRun(W, 'ep1', { changes: [{ change: 'turn the pods', notes: [ask] }], capUsd: 1, approvedBy: NATE, approvedWords: 'go on', agentId: null, agentName: null });
check('S2 a Run that lists it: In a Run, still waiting', (await state(ask)) === 'in_run' && (await S.openNotes(W, 'ep1')).some((x) => x.id === ask && x.state === 'in_run'));
const v2 = await addV(f21, '#556', run1, [ask]);
const th = (await S.itemView(W, 'ep1', f21))!.thread.find((t) => t.id === ask)!;
check('S3 the Run\'s Version answers it: Answered in v2, no longer waiting', th.state === 'answered' && th.answeredBy === 2 && !(await S.openNotes(W, 'ep1')).some((x) => x.id === ask));
const unanswered = await S.addNote(W, 'ep1', v1, NATE, 'Darker sky.', 'change');
const run2 = await S.startRun(W, 'ep1', { changes: [{ change: 'sky', notes: [unanswered] }], capUsd: 1, approvedBy: NATE, approvedWords: 'go', agentId: null, agentName: null });
const before = await state(unanswered);
await S.finishRun(W, 'ep1', run2);
check('S4 when a Run ends, an ask it didn\'t answer goes back to Open; ending twice, or another group\'s Run, is refused', before === 'in_run' && (await state(unanswered)) === 'open'
  && (await throws(() => S.finishRun(W, 'ep1', run2), /already ended/)) && (await throws(() => S.finishRun(W, 'other', run1))));
// Who may resolve (decision 7: its author or the lead) and Won't do (answer 2: the lead only).
check('R1 another member can\'t resolve someone else\'s ask', await throws(() => S.resolveNote(W, 'ep1', ask, THIRD, false, 'resolved'), /only the person who asked, or the lead/));
await S.resolveNote(W, 'ep1', ask, GARANCE, false, 'resolved');
check('R2 its author resolves it: Resolved', (await state(ask)) === 'resolved');
check('R3 resolving twice is refused', await throws(() => S.resolveNote(W, 'ep1', ask, NATE, true, 'resolved'), /already closed/));
check('R4 another member can\'t reopen it', await throws(() => S.resolveNote(W, 'ep1', ask, THIRD, false, 'reopened'), /only the person who asked, or the lead/));
await S.resolveNote(W, 'ep1', ask, NATE, true, 'reopened');
check('R5 the lead reopens it: back to Answered, by the lead', (await state(ask)) === 'answered' && (await S.itemView(W, 'ep1', f21))!.thread.find((t) => t.id === ask)!.last?.action === 'reopened');
const hist = await sql<{ action: string; person: string }[]>`select action, person from studio.group_note_resolutions where note_id = ${ask} order by id`;
check('R6 the history is kept, append only: resolved by Garance, reopened by Nate; the site can\'t change or delete it',
  JSON.stringify(hist.map((h) => [h.action, Number(h.person)])) === JSON.stringify([['resolved', GARANCE], ['reopened', NATE]])
  && (await refusedAsWriter(`update studio.group_note_resolutions set action = 'resolved' where note_id = ${ask}`)) && (await refusedAsWriter(`delete from studio.group_note_resolutions where note_id = ${ask}`))
  && (await count('group_note_resolutions', `note_id = ${ask}`)) === 2);
const wd = await S.addNote(W, 'ep1', v2, GARANCE, 'Add a second moon.', 'change');
check('R7 Won\'t do: only the lead, and only with a reason', (await throws(() => S.resolveNote(W, 'ep1', wd, GARANCE, false, 'wont_do', 'mine anyway'), /only the lead/))
  && (await throws(() => S.resolveNote(W, 'ep1', wd, NATE, true, 'wont_do', '  '), /a reason/)));
await S.resolveNote(W, 'ep1', wd, NATE, true, 'wont_do', 'The book has one moon here.');
const wdt = (await S.itemView(W, 'ep1', f21))!.thread.find((t) => t.id === wd)!;
check('R8 the lead marks it Won\'t do with the reason, shown with it', wdt.state === 'wont_do' && wdt.last?.reason === 'The book has one moon here.' && wdt.last?.by === NATE);
check('R9 its author can\'t reopen a Won\'t do; the lead can', (await throws(() => S.resolveNote(W, 'ep1', wd, GARANCE, false, 'reopened'), /only the lead reopens/)) && !(await throws(() => S.resolveNote(W, 'ep1', wd, NATE, true, 'reopened'))));
// Ask again (an answered ask: its author or the lead).
check('A1 only an answered ask can be asked again; another member can\'t', (await throws(() => S.askAgain(W, 'ep1', unanswered, NATE, true, 'again'), /only an answered ask/))
  && (await throws(() => S.askAgain(W, 'ep1', ask, THIRD, false, 'again'), /only the person who asked, or the lead/)));
const again = await S.askAgain(W, 'ep1', ask, GARANCE, false, 'Closer, but the left pod still faces in.');
const view = (await S.itemView(W, 'ep1', f21))!;
const old = view.thread.find((t) => t.id === ask)!, neu = view.thread.find((t) => t.id === again)!;
check('A2 Ask again: a new ask (same kind, Garance\'s words) on the Version shown now, following the old one; the old one is Asked again, pointing at it',
  neu.kind === 'change' && neu.person === GARANCE && neu.versionId === v2 && neu.followsNoteId === ask && neu.state === 'open' && old.state === 'asked_again' && old.askedAgainAs === again);
// Questions and replies.
const q = await S.addNote(W, 'ep1', v2, NATE, 'Is the light from the lamps?', 'question');
const reply = await S.replyToQuestion(W, 'ep1', q, THIRD, 'The lamps.');
const qv = (await S.itemView(W, 'ep1', f21))!.thread;
check('Q1 any member replies to a Question: the Question is Answered, the reply has no state and follows it', qv.find((t) => t.id === q)!.state === 'answered' && qv.find((t) => t.id === reply)!.state === null && qv.find((t) => t.id === reply)!.followsNoteId === q && qv.find((t) => t.id === reply)!.kind === 'answer');
check('Q2 a reply to something that isn\'t a Question is refused; a reply can\'t be written as a plain note', (await throws(() => S.replyToQuestion(W, 'ep1', ask, NATE, 'x'), /no such Question/))
  && (await (async () => { const id = await S.addNote(W, 'ep1', v2, NATE, 'sneaky reply', 'answer'); return (await sql<{ kind: string }[]>`select kind from studio.group_notes where id = ${id}`)[0].kind === 'note'; })()));
// "Looks right" (decision 10): a note to the lead, no state, never counted.
const ovBefore = await S.overview(W, 'ep1', NATE);
const lr1 = await S.addNote(W, 'ep1', v2, GARANCE, 'Looks right.', S.NOTE_KIND.looksRight);
await S.addNote(W, 'ep1', v2, THIRD, 'Looks right.', S.NOTE_KIND.looksRight);
const ovAfter = await S.overview(W, 'ep1', NATE);
const strip2 = (o: typeof ovAfter) => JSON.stringify(o.boards.map((b) => b.items.map((i) => [i.id, i.openAsks, i.inRun, i.answeredForYou])));
check('L1 "Looks right" is kept as a note of its own kind, with no state, and can\'t be resolved', (await state(lr1)) === null && (await throws(() => S.resolveNote(W, 'ep1', lr1, NATE, true, 'resolved'), /only an ask/)));
check('L2 it changes no count anywhere: the overview\'s asks, the Home\'s lists, the asks waiting', strip2(ovBefore) === strip2(ovAfter)
  && !(await S.openNotes(W, 'ep1')).some((x) => x.kind === 'keep') && !JSON.stringify(await S.asksFor(W, 'ep1', NATE)).includes('Looks right'));
const lately = await S.activity(W, 'ep1');
check('L3 "Lately" shows each "Looks right" as one person\'s act, never a number', lately.filter((a) => a.what === 'note' && a.kind === 'keep').length === 2 && lately.filter((a) => a.what === 'note' && a.kind === 'keep').every((a) => a.count === 1));
// "Last looked" (answer 1: on the server, each member's own).
const isNew = async (who: number, item: number) => (await S.overview(W, 'ep1', who)).boards.flatMap((b) => b.items).find((i) => i.id === item)!.isNew;
check('N1 never looked: a Shot with Versions is new to you', (await isNew(GARANCE, f21)) === true);
await S.markSeen(W, 'ep1', f21, GARANCE);
check('N2 after Garance looks, it isn\'t new to him; it still is to Nate (each member\'s own)', (await isNew(GARANCE, f21)) === false && (await isNew(NATE, f21)) === true);
const run3 = await S.startRun(W, 'ep1', { changes: [{ change: 'again', notes: [again] }], capUsd: 1, approvedBy: NATE, approvedWords: 'go', agentId: null, agentName: null });
await new Promise((r) => setTimeout(r, 20));
await addV(f21, '#667', run3, [again]);
check('N3 a new Version after his look: new to him again', (await isNew(GARANCE, f21)) === true);
const marked = await S.markAllSeen(W, 'ep1', GARANCE);
check('N4 "Mark all as seen": every Shot and Design of the group, at once', marked === 2 && (await isNew(GARANCE, f21)) === false && (await isNew(GARANCE, f22)) === false);
check('N4b a look can\'t be later than now, nor its time chosen when it is first recorded (as studio_writer)',
  (await refusedAsWriter(`update studio.group_item_seen set seen_at = now() + interval '1 hour' where person = ${GARANCE}`)) && (await refusedAsWriter(`insert into studio.group_item_seen (person, item_id, seen_at) values (${THIRD}, ${f22}, now() - interval '1 day')`))
  && (await refusedAsWriter(`insert into studio.group_note_resolutions (note_id, action, person, made_at) values (${ask}, 'resolved', ${GARANCE}, now() - interval '1 day')`)));
check('N5 a look at another group\'s Shot is refused; a look is one row per member and Shot', (await throws(() => S.markSeen(W, 'other', f21, OTHER_LEAD), /no such Shot or Design/)) && (await count('group_item_seen', `person = ${GARANCE}`)) === 2);
// The Home's lists.
const asks = await S.asksFor(W, 'ep1', GARANCE);
check('H1 Garance\'s answered asks wait for him (to resolve or ask again); the Questions nobody answered wait for everyone',
  asks.answeredForYou.map((a) => a.id).join() === String(again) && asks.questionsWaiting.length === 0);
const q2 = await S.addNote(W, 'ep1', v2, GARANCE, 'Who sits in the third pod?', 'question');
check('H2 a new Question waits, for everyone', (await S.asksFor(W, 'ep1', NATE)).questionsWaiting.map((x) => x.id).join() === String(q2));
const ov = await S.overview(W, 'ep1', GARANCE);
const card = ov.boards[0].items.find((i) => i.id === f21)!;
check('H3 each card says how many asks wait (the reopened Won\'t do waits again), whether a Run is on one, and how many of yours are answered', card.openAsks === 3 && card.inRun === false && card.answeredForYou === 1);
check('H4 a Run that ended is no longer running', ov.runs.find((r) => r.id === run0)!.finishedAt !== null && ov.runs.find((r) => r.id === run3)!.finishedAt === null);
const lines = await S.activity(W, 'ep1');
check('H5 "Lately": a Run\'s Versions on one day are one line; notes, resolving and Runs each their own', lines.some((l) => l.what === 'versions' && l.runId === run0 && l.count === 2)
  && lines.some((l) => l.what === 'resolution' && l.kind === 'wont_do') && lines.some((l) => l.what === 'run-finished' && l.runId === run0) && lines.length <= 60);

// "Chosen for this group", arranging, and the picks' history (Nate, 2026-12-09).
{
  const chars = await S.createBoard(W, 'ep1', 'study', 'Characters', NATE);
  const look = await S.createBoard(W, 'ep1', 'study', 'The look', NATE);
  const olds = await S.createBoard(W, 'ep1', 'study', 'Cold open designs', NATE);
  const zei = await S.createItem(W, 'ep1', chars, 'Zei', NATE), bai = await S.createItem(W, 'ep1', chars, 'Bai', NATE);
  const city = await S.createItem(W, 'ep1', look, 'Dzego', NATE), style = await S.createItem(W, 'ep1', look, 'Comic book', NATE);
  const fin = await S.createItem(W, 'ep1', olds, 'D0-fin', NATE);
  const runC = await S.startRun(W, 'ep1', { changes: [{ change: 'sheets', notes: [] }], capUsd: 1, approvedBy: NATE, approvedWords: 'go', agentId: null, agentName: null });
  const z1 = await addV(zei, '#a11', runC), z2 = await addV(zei, '#a22', runC);
  await addV(bai, '#b11', runC); await addV(city, '#c11', runC); await addV(style, '#d11', runC); const f1 = await addV(fin, '#e11', runC);
  await S.pickVersion(W, 'ep1', z1, NATE);
  await S.pickVersion(W, 'ep1', z2, NATE);
  await S.pickVersion(W, 'ep1', f1, NATE);
  for (const [it, as] of [[bai, 'character'], [zei, 'character'], [style, 'style'], [city, 'city']] as const) await S.setChosen(W, 'ep1', it, as, NATE);
  const ch = await S.chosen(W, 'ep1');
  check('C1 "Chosen for this group": the city, the drawing style, then each character in their Study\'s order, each with its current pick (else its newest, marked not picked)',
    JSON.stringify(ch.map((c) => [c.label, c.as])) === JSON.stringify([['Dzego', 'city'], ['Comic book', 'style'], ['Zei', 'character'], ['Bai', 'character']])
    && ch[2].shown?.id === z2 && ch[2].picked && ch[3].picked === false && ch[3].shown?.n === 1);
  const zv = (await S.itemView(W, 'ep1', zei))!;
  check('C2 one current pick per character, the older ones kept: Zei\'s picks newest first (v2, then v1), marked a character', JSON.stringify(zv.picks.map((p) => p.n)) === '[2,1]' && zv.pick === z2 && zv.chosenAs === 'character');
  check('C3 a Shot can\'t be chosen; another group can\'t choose this group\'s Design; "none" takes it off',
    (await throws(() => S.setChosen(W, 'ep1', f21, 'character', NATE), /only a Design/)) && (await throws(() => S.setChosen(W, 'other', zei, 'character', OTHER_LEAD), /no such/))
    && !(await throws(() => S.setChosen(W, 'ep1', bai, null, NATE))) && !(await S.chosen(W, 'ep1')).some((c) => c.label === 'Bai'));
  await S.setChosen(W, 'ep1', bai, 'character', NATE);
  check('C4 where a Design may move: the group\'s other Studies only (never its own, never a Scene)', JSON.stringify((await S.itemView(W, 'ep1', fin))!.moveTo.map((b) => b.title)) === JSON.stringify(['Characters', 'The look']));
  await S.moveItem(W, 'ep1', fin, chars, 'Fin');
  const fv = (await S.itemView(W, 'ep1', fin))!;
  check('C5 the lead moves D0-fin into Characters as "Fin": its Version and pick go with it, last in its new place', fv.item.boardId === chars && fv.item.label === 'Fin' && fv.versions.length === 1 && fv.pick === f1
    && (await S.overview(W, 'ep1')).boards.find((b) => b.id === chars)!.items.map((i) => i.label).join() === 'Zei,Bai,Fin');
  check('C6 moving is refused into a Scene, from another group, or onto a name already there', (await throws(() => S.moveItem(W, 'ep1', fin, scene, null), /no such Scene or Study for it/))
    && (await throws(() => S.moveItem(W, 'other', fin, chars, null), /no such Scene or Study for it/)) && (await throws(() => S.moveItem(W, 'ep1', zei, look, 'Dzego'), /already has one with that name/)));
  // The routes: the lead only.
  const chRoute = await import('../src/app/api/groups/[group]/items/[item]/chosen/route');
  const mvRoute = await import('../src/app/api/groups/[group]/items/[item]/move/route');
  const pp = (item: number) => ({ params: Promise.resolve({ group: 'ep1', item: String(item) }) });
  const authP = (fid: number | null, url: string, payload: unknown) => new Request(`http://localhost${url}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(fid ? { authorization: `Bearer ${signFarcasterSession(fid)}` } : {}) }, body: JSON.stringify(payload) });
  const [c401, c403, c200] = [await chRoute.POST(authP(null, '/x', { as: 'city' }), pp(bai)), await chRoute.POST(authP(GARANCE, '/x', { as: 'city' }), pp(bai)), await chRoute.POST(authP(NATE, '/x', { as: 'character' }), pp(bai))];
  const [m403, m409, m200] = [await mvRoute.POST(authP(GARANCE, '/x', { board: look }), pp(bai)), await mvRoute.POST(authP(NATE, '/x', { board: look, label: 'Dzego' }), pp(bai)), await mvRoute.POST(authP(NATE, '/x', { board: chars, label: 'Bai Jahen' }), pp(bai))];
  check('C7 the routes: choosing and moving are the lead\'s (signed out 401, a member 403); a name clash 409', c401.status === 401 && c403.status === 403 && c200.status === 200 && m403.status === 403 && m409.status === 409 && m200.status === 200);
  const page = (await (await (await import('../src/app/api/groups/[group]/route')).GET(new Request('http://localhost/api/groups/ep1', { headers: { authorization: `Bearer ${signFarcasterSession(GARANCE)}` } }), { params: Promise.resolve({ group: 'ep1' }) })).json()) as { chosen: { label: string }[] };
  check('C8 every member sees the strip on the group\'s page', page.chosen.map((c) => c.label).join() === 'Dzego,Comic book,Zei,Bai Jahen');
  // A group's picks are its own: no group code writes the site's picks or character pages.
  const groupFiles = [...readdirSync(path.join(ROOT, 'src/lib/groups'), { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f)).map((f) => `src/lib/groups/${f}`),
    ...readdirSync(path.join(ROOT, 'src/components/groups')).filter((f) => /\.tsx?$/.test(f)).map((f) => `src/components/groups/${f}`),
    ...readdirSync(path.join(ROOT, 'src/app/api/groups'), { recursive: true }).map(String).filter((f) => /route\.ts$/.test(f)).map((f) => `src/app/api/groups/${f}`)];
  const writesSite = groupFiles.filter((f) => /(insert into|update|delete from)\s+studio\.(picks|entities|elements|element_versions)\b/i.test(read(f)));
  check('C9 a group\'s picks are its own: no working group code writes the site\'s picks, characters or sheets', writesSite.length === 0 && groupFiles.length > 20, writesSite.join(', '));
}

// --- The routes ------------------------------------------------------------------------------------------------------
const auth = (fid: number | null) => (fid ? { authorization: `Bearer ${signFarcasterSession(fid)}` } : {}) as Record<string, string>;
const post = (url: string, fid: number | null, payload: unknown) => new Request(`http://localhost${url}`, { method: 'POST', headers: { 'content-type': 'application/json', ...auth(fid) }, body: JSON.stringify(payload) });
const res = await import('../src/app/api/groups/[group]/notes/[note]/resolution/route');
const agn = await import('../src/app/api/groups/[group]/notes/[note]/again/route');
const rep = await import('../src/app/api/groups/[group]/notes/[note]/reply/route');
const seen = await import('../src/app/api/groups/[group]/seen/route');
const grp = await import('../src/app/api/groups/[group]/route');
const params = (note: number) => ({ params: Promise.resolve({ group: 'ep1', note: String(note) }) });
const a2 = await S.addNote(W, 'ep1', v2, THIRD, 'More haze.', 'change');
const r401 = await res.POST(post(`/api/groups/ep1/notes/${a2}/resolution`, null, { action: 'resolved' }), params(a2));
const r404 = await res.POST(post(`/api/groups/ep1/notes/${a2}/resolution`, OTHER_LEAD, { action: 'resolved' }), params(a2));
const r403 = await res.POST(post(`/api/groups/ep1/notes/${a2}/resolution`, GARANCE, { action: 'resolved' }), params(a2));
const r403b = await res.POST(post(`/api/groups/ep1/notes/${a2}/resolution`, THIRD, { action: 'wont_do', reason: 'no' }), params(a2));
const r200 = await res.POST(post(`/api/groups/ep1/notes/${a2}/resolution`, NATE, { action: 'wont_do', reason: 'Haze hides the pods.' }), params(a2));
check('RT1 resolving: signed out 401; not in the group 404; another member 403; Won\'t do by a member 403; by the lead 200', r401.status === 401 && r404.status === 404 && r403.status === 403 && r403b.status === 403 && r200.status === 200);
const q3 = await S.addNote(W, 'ep1', v2, NATE, 'Which pod is Zei\'s?', 'question');
const rp = await rep.POST(post(`/api/groups/ep1/notes/${q3}/reply`, GARANCE, { body: 'The third.' }), params(q3));
const ag = await agn.POST(post(`/api/groups/ep1/notes/${q3}/again`, NATE, { body: 'And whose is the second?' }), params(q3));
check('RT2 a reply through the site, then Ask again on the answered Question', rp.status === 200 && ag.status === 200 && (await state(q3)) === 'asked_again');
const s1 = await seen.POST(post('/api/groups/ep1/seen', THIRD, { item: f22 }), { params: Promise.resolve({ group: 'ep1' }) });
const s2 = await seen.POST(post('/api/groups/ep1/seen', OTHER_LEAD, { item: f22 }), { params: Promise.resolve({ group: 'ep1' }) });
const s3 = await seen.POST(post('/api/groups/ep1/seen', THIRD, { all: true }), { params: Promise.resolve({ group: 'ep1' }) });
const ep1Items = Number((await sql`select count(*)::int as n from studio.group_items i join studio.group_boards b on b.id = i.board_id where b.group_key = 'ep1'`)[0].n);
check('RT3 a look through the site: a member\'s own; not in the group 404; "Mark all as seen" (every Shot and Design of the group)', s1.status === 200 && s2.status === 404 && s3.status === 200 && (await count('group_item_seen', `person = ${THIRD}`)) === ep1Items);
const page = (await (await grp.GET(new Request('http://localhost/api/groups/ep1', { headers: auth(GARANCE) }), { params: Promise.resolve({ group: 'ep1' }) })).json()) as { me: number; asks: { answeredForYou: unknown[] }; activity: unknown[]; boards: { items: { isNew?: boolean }[] }[] };
check('RT4 the group\'s page brings the Home\'s parts for this member: who they are, their answered asks, "Lately", and what is new to them', page.me === GARANCE && Array.isArray(page.asks.answeredForYou) && page.activity.length > 0 && page.boards[0].items.every((i) => typeof i.isNew === 'boolean'));

// --- The agent's tools and the code ----------------------------------------------------------------------------------
const tools = read('src/lib/agents/groups.ts');
check('T1 the agent ends a Run with group_finish_run (lead\'s agent only), and reads the asks waiting, never "Looks right"', /name: 'group_finish_run'[\s\S]*?groupArg\(agent, args\.group, true\)[\s\S]*?finishRun\(db\(\), group/.test(tools) && /never are/.test(tools) && /notes: await openNotes\(s, group\)/.test(tools));
const ui = read('src/components/groups/review-parts.tsx') + read('src/components/groups/groups-app.tsx');
check('U1 the pages: the Home (Needs you, In the works, Current, Lately), the Scene and Study page with filters, one thread with resolve, Won\'t do, reopen, Ask again, reply, and "Looks right"',
  /<Home group=\{group\} d=\{d\}/.test(ui) && /BoardPage/.test(ui) && /<Thread group=\{group\}/.test(ui) && /resolution\('resolved'\)/.test(ui) && /resolution\('wont_do', t\)/.test(ui) && /resolution\('reopened'\)/.test(ui) && /\/again`/.test(ui) && /\/reply`/.test(ui) && /THREAD_WORDS\.looksRight/.test(ui));
check('U2 the item page records the look once it has loaded', /useMarkSeen\(group, id, !!g\.data\)/.test(ui));
const words = read('src/lib/groups/review-words.ts');
check('U3 every new word on screen is in one file for Nate\'s reread, marked DRAFT', /DRAFT wording, for Nate's reread/.test(words) && /Needs you/.test(words) && /Won’t do/.test(words) && /Looks right/.test(words));

await sql.end({ timeout: 2 }).catch(() => {});
await server.stop();
await pg.close();
if (STORE.startsWith(os.tmpdir()) && path.basename(STORE).startsWith('group-review-test-')) rmSync(STORE, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.log(`  - ${f}`); process.exit(1); }
process.exit(0);
