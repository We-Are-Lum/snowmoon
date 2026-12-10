import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type postgres from 'postgres';
import { CLOSE_MATCH, madeHowOf, normalizeRecipe, recipeComplete, recipeMissing, type UploadRecipe } from './upload-recipe';

/**
 * Working groups' records (supabase/migrations/0060_working_groups.sql; docs/proposals/working-groups-studio.md,
 * phase 1). Every function takes the group's key and checks that what it reads or writes belongs to that group, so one
 * group never sees another's. Who may call them (member or lead) is checked by the routes and agent tools
 * (src/lib/groups/access.ts). Nothing here publishes: a group's Versions, notes, picks and uploads stay in the group;
 * Review links are unlisted and revocable. Versions come only through studio.group_add_version, which numbers them and
 * never changes one.
 */
type Sql = postgres.Sql;

export class GroupError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export type Change = { change: string; notes: number[] };
/**
 * Note kinds. On screen: "Ask for a change" (change), "Question", "Note", a reply to a Question (answer), and "Looks
 * right" (stored as 'keep' since 0060; Nate, 2026-12-08, decision 10: "a note to the lead, never counted or ranked").
 * 'keep' here is only that note's kind, never a decision to keep or publish anything. Asks (a change, a Question) have a
 * state (studio.group_note_states, NEXT_group_review.sql); every other kind has none.
 */
export const NOTE_KIND = { note: 'note', change: 'change', question: 'question', answer: 'answer', looksRight: 'keep' } as const;
export const NOTE_KINDS = ['note', 'change', 'question', 'answer', 'keep'] as const;
/** What a member writes in the note box: everything but a reply (a reply answers a Question; see replyToQuestion). */
export const WRITTEN_KINDS = ['change', 'question', 'note', 'keep'] as const;
export const ASK_KINDS = ['change', 'question'] as const;
export type NoteState = 'open' | 'in_run' | 'answered' | 'asked_again' | 'resolved' | 'wont_do';
/** An ask still waiting: open, or a Run is working on it. */
export const WAITING: readonly NoteState[] = ['open', 'in_run'];

/**
 * The group's Scenes and Studies, each Shot or Design with the Version shown (the pick, else the newest), its Runs and
 * Uploads. For a member (`person`), each Shot or Design also says whether it has a Version newer than their last look,
 * and how many of their own asks on it are answered and waiting for them. Asks waiting count only asks (an "Ask for a
 * change" or a Question), never a Note or a "Looks right".
 */
export async function overview(sql: Sql, group: string, person: number | null = null) {
  const boards = await sql<{ id: string; kind: string; title: string; created_at: Date }[]>`
    select id, kind, title, created_at from studio.group_boards where group_key = ${group} order by kind desc, created_at`;
  const items = await sql<{ id: string; board_id: string; kind: string; label: string; versions: number; shown_id: string | null; shown_n: number | null; picked: boolean; open_asks: number; in_run: boolean; answered_for_you: number; newest_at: Date | null; seen_at: Date | null; marked: boolean; width: number | null; height: number | null }[]>`
    select i.id, i.board_id, i.kind, i.label,
      (select count(*)::int from studio.group_versions v where v.item_id = i.id) as versions,
      coalesce(cp.version_id, lv.id) as shown_id, coalesce(pv.n, lv.n) as shown_n, cp.version_id is not null as picked,
      coalesce(pv.width, lv.width) as width, coalesce(pv.height, lv.height) as height,
      (select count(*)::int from studio.group_note_states st join studio.group_versions v2 on v2.id = st.version_id
        where v2.item_id = i.id and st.state in ('open', 'in_run')) as open_asks,
      exists (select 1 from studio.group_note_states st join studio.group_versions v2 on v2.id = st.version_id where v2.item_id = i.id and st.state = 'in_run') as in_run,
      (select count(*)::int from studio.group_note_states st join studio.group_versions v2 on v2.id = st.version_id
        where v2.item_id = i.id and st.state = 'answered' and st.person = ${person ?? 0}) as answered_for_you,
      (select max(v3.created_at) from studio.group_versions v3 where v3.item_id = i.id) as newest_at,
      (select se.seen_at from studio.group_item_seen se where se.item_id = i.id and se.person = ${person ?? 0}) as seen_at,
      exists (select 1 from studio.group_earlier_picks e where e.version_id = coalesce(cp.version_id, lv.id)) as marked
    from studio.group_items i
    join studio.group_boards b on b.id = i.board_id
    left join studio.group_current_picks cp on cp.item_id = i.id
    left join studio.group_versions pv on pv.id = cp.version_id
    left join lateral (select v.id, v.n, v.width, v.height from studio.group_versions v where v.item_id = i.id order by v.n desc limit 1) lv on true
    where b.group_key = ${group}
    order by i.board_id, i.position, i.id`;
  const runs = await sql<{ id: string; changes: Change[]; cap_usd: string; cost_usd: string; over_cap: boolean; approved_words: string; agent_name: string | null; made_at: Date; finished_at: Date | null; versions: number; calls: number }[]>`
    select r.id, r.changes, r.cap_usd, r.cost_usd, r.over_cap, r.approved_words, r.agent_name, r.made_at, r.finished_at,
      (select count(*)::int from studio.group_versions v where v.run_id = r.id) as versions,
      (select count(*)::int from studio.group_run_calls c where c.run_id = r.id) as calls
    from studio.group_runs r where r.group_key = ${group} order by r.made_at desc limit 50`;
  const uploads = await sql<{ id: string; media_key: string; credit: string; made_how: string; status: string; uploaded_by: string; width: number; height: number; created_at: Date; recipe_complete: boolean; frozen: boolean }[]>`
    select id, media_key, credit, made_how, status, uploaded_by, width, height, created_at, recipe_complete, recipe_frozen_at is not null as frozen
    from studio.group_uploads where group_key = ${group} order by created_at desc limit 100`;
  return {
    boards: boards.map((b) => ({ id: n(b.id)!, kind: b.kind as 'scene' | 'study', title: b.title, items: items.filter((i) => i.board_id === b.id).map((i) => ({
      id: n(i.id)!, kind: i.kind as 'shot' | 'design', label: i.label, versions: i.versions, shown: i.shown_id ? { id: n(i.shown_id)!, n: i.shown_n!, width: i.width, height: i.height } : null,
      picked: i.picked, openAsks: i.open_asks, inRun: i.in_run, marked: i.marked,
      ...(person !== null ? { isNew: !!i.newest_at && (!i.seen_at || new Date(i.newest_at) > new Date(i.seen_at)), answeredForYou: i.answered_for_you } : {}) })) })),
    runs: runs.map((r) => ({ id: n(r.id)!, changes: r.changes, capUsd: Number(r.cap_usd), costUsd: Number(r.cost_usd), overCap: r.over_cap, calls: r.calls, approvedWords: r.approved_words, agentName: r.agent_name, madeAt: r.made_at, finishedAt: r.finished_at, versions: r.versions })),
    uploads: uploads.map((u) => ({ id: n(u.id)!, key: u.media_key, credit: u.credit, madeHow: u.made_how, status: u.status, uploadedBy: n(u.uploaded_by)!, width: u.width, height: u.height, createdAt: u.created_at, recipeComplete: u.recipe_complete, frozen: u.frozen })),
  };
}

export async function createBoard(sql: Sql, group: string, kind: unknown, title: unknown, by: number) {
  if (kind !== 'scene' && kind !== 'study') throw new GroupError('kind must be scene or study');
  const t = typeof title === 'string' ? title.trim() : '';
  if (!t || t.length > 120) throw new GroupError('a title of 1 to 120 characters');
  const [r] = await sql<{ id: string }[]>`insert into studio.group_boards (group_key, kind, title, created_by) values (${group}, ${kind}, ${t}, ${by})
    on conflict (group_key, title) do nothing returning id`;
  if (!r) throw new GroupError('this group already has a Scene or Study with that title', 409);
  return n(r.id)!;
}

export async function createItem(sql: Sql, group: string, boardId: unknown, label: unknown, by: number) {
  const l = typeof label === 'string' ? label.trim() : '';
  if (!l || l.length > 80) throw new GroupError('a name of 1 to 80 characters');
  const [b] = await sql<{ id: string; kind: string }[]>`select id, kind from studio.group_boards where id = ${Number(boardId)} and group_key = ${group}`;
  if (!b) throw new GroupError('no such Scene or Study', 404);
  const kind = b.kind === 'scene' ? 'shot' : 'design';
  const [r] = await sql<{ id: string }[]>`insert into studio.group_items (board_id, board_kind, kind, label, position, created_by)
    select ${b.id}, ${b.kind}, ${kind}, ${l}, coalesce(max(position), 0) + 1, ${by} from studio.group_items where board_id = ${b.id}
    on conflict (board_id, label) do nothing returning id`;
  if (!r) throw new GroupError('this Scene or Study already has one with that name', 409);
  return n(r.id)!;
}

/** One Shot or Design: every Version (newest first) with what it used, the notes on it and the notes it answers. */
export async function itemView(sql: Sql, group: string, itemId: number) {
  const [item] = await sql<{ id: string; kind: string; label: string; board_id: string; board_title: string; board_kind: string }[]>`
    select i.id, i.kind, i.label, i.board_id, b.title as board_title, b.kind as board_kind
    from studio.group_items i join studio.group_boards b on b.id = i.board_id where i.id = ${itemId} and b.group_key = ${group}`;
  if (!item) return null;
  const versions = await sql<{ id: string; n: number; source: string; run_id: string | null; parent_version_id: string | null; width: number; height: number; recipe: Record<string, unknown>; cost_usd: string; directed_by: string; agent_name: string | null; created_at: Date }[]>`
    select id, n, source, run_id, parent_version_id, width, height, recipe, cost_usd, directed_by, agent_name, created_at
    from studio.group_versions where item_id = ${itemId} order by n desc`;
  const ids = versions.map((v) => v.id);
  const [pick] = await sql<{ version_id: string }[]>`select version_id from studio.group_current_picks where item_id = ${itemId}`;
  // Its picks, newest first (one current pick; the older ones kept), its mark in "Chosen for this group", and where the lead may move it.
  const pickHistory = await sql<{ version_id: string; n: number; picked_by: string; picked_at: Date }[]>`
    select p.version_id, v.n, p.picked_by, p.picked_at from studio.group_picks p join studio.group_versions v on v.id = p.version_id where p.item_id = ${itemId} order by p.picked_at desc, p.id desc limit 20`;
  const [mark] = await sql<{ chosen_as: string }[]>`select chosen_as from studio.group_chosen where item_id = ${itemId}`;
  const places = await sql<{ id: string; title: string }[]>`select b.id, b.title from studio.group_boards b where b.group_key = ${group} and b.kind = ${item.board_kind} and b.id <> ${item.board_id} order by b.created_at`;
  const arrange = { picks: pickHistory.map((p) => ({ versionId: n(p.version_id)!, n: p.n, by: n(p.picked_by)!, at: p.picked_at })), chosenAs: mark?.chosen_as ?? null, moveTo: places.map((b) => ({ id: n(b.id)!, title: b.title })) };
  if (!ids.length) return { item: { id: n(item.id)!, kind: item.kind, label: item.label, boardId: n(item.board_id)!, boardTitle: item.board_title, boardKind: item.board_kind }, pick: null, versions: [], thread: [], ...arrange };
  const refs = await sql<{ version_id: string; position: number; kind: string; what: string; ref_version_id: string | null; ref_n: number | null; ref_item_id: string | null; ref_item_label: string | null; ref_upload_id: string | null; media_key: string | null; credit: string | null; made_how: string | null; upload_status: string | null; upload_recipe_complete: boolean | null; ref_sheet_version_id: string | null }[]>`
    select r.version_id, r.position, r.kind, r.what, r.ref_version_id, rv.n as ref_n, rv.item_id as ref_item_id, ri.label as ref_item_label,
      r.ref_upload_id, u.media_key, u.credit, u.made_how, u.status as upload_status, u.recipe_complete as upload_recipe_complete, r.ref_sheet_version_id
    from studio.group_version_refs r
    left join studio.group_versions rv on rv.id = r.ref_version_id
    left join studio.group_items ri on ri.id = rv.item_id
    left join studio.group_uploads u on u.id = r.ref_upload_id
    where r.version_id in ${sql(ids)} order by r.version_id, r.position`;
  const marks = await sql<{ version_id: string; ref_version_id: string; ref_item_id: string; current_version_id: string; current_n: number }[]>`
    select e.version_id, e.ref_version_id, e.ref_item_id, e.current_version_id, cv.n as current_n
    from studio.group_earlier_picks e join studio.group_versions cv on cv.id = e.current_version_id where e.version_id in ${sql(ids)}`;
  // One thread for the whole Shot or Design (Nate, 2026-12-08), each note with the Version it was left on and its state.
  const notes = await sql<{ id: string; version_id: string; person: string; body: string; kind: string; via: string; created_at: Date; answered_by: number | null; follows_note_id: string | null;
    state: NoteState | null; last_action: string | null; last_by: string | null; last_reason: string | null; last_at: Date | null; asked_again_as: string | null; replied_by: string | null }[]>`
    select nt.id, nt.version_id, nt.person, nt.body, nt.kind, nt.via, nt.created_at, st.answered_in as answered_by, nt.follows_note_id,
      st.state, st.last_action, st.last_by, st.last_reason, st.last_at, st.asked_again_as, st.replied_by
    from studio.group_notes nt join studio.group_note_states st on st.note_id = nt.id where nt.version_id in ${sql(ids)} order by nt.created_at, nt.id`;
  const nOf = new Map(versions.map((v) => [v.id, v.n]));
  const answers = await sql<{ version_id: string; note_id: string; body: string }[]>`
    select a.version_id, a.note_id, nt.body from studio.group_version_answers a join studio.group_notes nt on nt.id = a.note_id where a.version_id in ${sql(ids)}`;
  return {
    item: { id: n(item.id)!, kind: item.kind, label: item.label, boardId: n(item.board_id)!, boardTitle: item.board_title, boardKind: item.board_kind },
    pick: pick ? n(pick.version_id) : null,
    versions: versions.map((v) => ({
      id: n(v.id)!, n: v.n, source: v.source, runId: n(v.run_id), parentId: n(v.parent_version_id), width: v.width, height: v.height, recipe: v.recipe,
      costUsd: Number(v.cost_usd), directedBy: n(v.directed_by)!, agentName: v.agent_name, createdAt: v.created_at,
      refs: refs.filter((r) => r.version_id === v.id).map((r) => ({ position: r.position, kind: r.kind, what: r.what,
        version: r.ref_version_id ? { id: n(r.ref_version_id)!, n: r.ref_n!, itemId: n(r.ref_item_id)!, itemLabel: r.ref_item_label! } : null,
        upload: r.ref_upload_id ? { id: n(r.ref_upload_id)!, key: r.media_key!, credit: r.credit!, madeHow: r.made_how!, status: r.upload_status!, recipeComplete: r.upload_recipe_complete === true } : null,
        sheetVersion: r.ref_sheet_version_id })),
      earlierPicks: marks.filter((m) => m.version_id === v.id).map((m) => ({ refVersionId: n(m.ref_version_id)!, refItemId: n(m.ref_item_id)!, currentVersionId: n(m.current_version_id)!, currentN: m.current_n })),
      answers: answers.filter((a) => a.version_id === v.id).map((a) => ({ noteId: n(a.note_id)!, body: a.body })),
    })),
    ...arrange,
    thread: notes.map((x) => ({
      id: n(x.id)!, versionId: n(x.version_id)!, versionN: nOf.get(x.version_id) ?? null, person: n(x.person)!, body: x.body, kind: x.kind, via: x.via, createdAt: x.created_at,
      answeredBy: x.answered_by, followsNoteId: n(x.follows_note_id), state: x.state, askedAgainAs: n(x.asked_again_as), repliedBy: n(x.replied_by),
      last: x.last_action ? { action: x.last_action, by: n(x.last_by)!, at: x.last_at, reason: x.last_reason } : null,
    })),
  };
}

/** The group a Version belongs to, with what the image route and the review check need. */
export async function versionHome(sql: Sql, versionId: number) {
  const [v] = await sql<{ group_key: string; image_key: string; board_id: string; run_id: string | null }[]>`
    select b.group_key, v.image_key, i.board_id, v.run_id
    from studio.group_versions v join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id where v.id = ${versionId}`;
  return v ? { group: v.group_key, imageKey: v.image_key, boardId: n(v.board_id)!, runId: n(v.run_id) } : null;
}

/** Where a note left in Discord came from (NEXT_groups_discord.sql): the command, button or message, its thread, when, and who added it. */
export type DiscordOrigin = { from: 'note' | 'ask' | 'message' | 'right'; channel_id: string; interaction_id?: string; message_id?: string; at: string; added_by: number };

export async function addNote(sql: Sql, group: string, versionId: unknown, person: number, body: unknown, kind: unknown = 'note', discord: DiscordOrigin | null = null) {
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text || text.length > 2000) throw new GroupError('a note of 1 to 2,000 characters');
  const k = typeof kind === 'string' && (WRITTEN_KINDS as readonly string[]).includes(kind) ? kind : 'note';
  const home = await versionHome(sql, Number(versionId));
  if (!home || home.group !== group) throw new GroupError('no such Version', 404);
  const [r] = discord
    ? await sql<{ id: string }[]>`insert into studio.group_notes (version_id, person, body, kind, via, discord) values (${Number(versionId)}, ${person}, ${text}, ${k}, 'discord', ${sql.json(discord)}) returning id`
    : await sql<{ id: string }[]>`insert into studio.group_notes (version_id, person, body, kind) values (${Number(versionId)}, ${person}, ${text}, ${k}) returning id`;
  return n(r.id)!;
}

/** A member deletes their own note (and only their own). */
export async function deleteNote(sql: Sql, group: string, noteId: unknown, person: number) {
  const r = await sql`delete from studio.group_notes nt using studio.group_versions v, studio.group_items i, studio.group_boards b
    where nt.id = ${Number(noteId)} and nt.person = ${person} and v.id = nt.version_id and i.id = v.item_id and b.id = i.board_id and b.group_key = ${group}`;
  if (!r.count) throw new GroupError('no note of yours with that number', 404);
}

// ---- Notes with a life (Nate, 2026-12-08/09; NEXT_group_review.sql) -------------------------------------------------
type StateRow = { note_id: string; version_id: string; person: string; kind: string; state: NoteState | null; item_id: string; last_action: string | null };

/** One note of this group, with its state (null for a kind that has none). */
async function noteHere(sql: Sql, group: string, noteId: unknown): Promise<{ id: number; person: number; kind: string; versionId: number; itemId: number; state: NoteState | null; lastAction: string | null } | null> {
  const idn = Number(noteId);
  if (!Number.isSafeInteger(idn) || idn <= 0) return null;
  const [r] = await sql<StateRow[]>`select st.note_id, st.version_id, st.person, st.kind, st.state, st.last_action, v.item_id
    from studio.group_note_states st join studio.group_versions v on v.id = st.version_id join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id
    where st.note_id = ${idn} and b.group_key = ${group}`;
  return r ? { id: n(r.note_id)!, person: n(r.person)!, kind: r.kind, versionId: n(r.version_id)!, itemId: n(r.item_id)!, state: r.state, lastAction: r.last_action } : null;
}

export type Resolution = 'resolved' | 'wont_do' | 'reopened';

/**
 * Resolve, Won't do, or reopen an ask; each is recorded, append only, and the latest counts (Nate, 2026-12-09).
 * - Resolved: the ask's author or the lead (decision 7: "A note is resolved by its author or the lead").
 * - Won't do: the lead only (answer 2), with a reason of 1 to 500 characters.
 * - Reopen: a Resolved ask, by its author or the lead; a Won't do, by the lead.
 * Only asks (an "Ask for a change" or a Question) can be resolved; never a Note, a reply or a "Looks right".
 */
export async function resolveNote(sql: Sql, group: string, noteId: unknown, person: number, lead: boolean, action: unknown, reason: unknown = null) {
  if (action !== 'resolved' && action !== 'wont_do' && action !== 'reopened') throw new GroupError('resolved, wont_do or reopened');
  const why = typeof reason === 'string' ? reason.trim() : '';
  if (action === 'wont_do' && (!why || why.length > 500)) throw new GroupError('a reason of 1 to 500 characters');
  return await sql.begin(async (tx) => {
    const t = tx as unknown as Sql;
    await t`select pg_advisory_xact_lock(hashtext(${`group-note:${Number(noteId)}`}))`;
    const note = await noteHere(t, group, noteId);
    if (!note) throw new GroupError('no such note', 404);
    if (!(ASK_KINDS as readonly string[]).includes(note.kind)) throw new GroupError('only an ask (a change or a Question) can be resolved');
    const author = note.person === person;
    const closed = note.state === 'resolved' || note.state === 'wont_do';
    if (action === 'resolved') {
      if (!author && !lead) throw new GroupError('only the person who asked, or the lead, resolves it', 403);
      if (closed) throw new GroupError('it is already closed', 409);
    } else if (action === 'wont_do') {
      if (!lead) throw new GroupError('only the lead marks it Won\'t do', 403);
      if (closed) throw new GroupError('it is already closed', 409);
    } else {
      if (!closed) throw new GroupError('it is not closed', 409);
      if (note.state === 'wont_do' ? !lead : !author && !lead) throw new GroupError(note.state === 'wont_do' ? 'only the lead reopens a Won\'t do' : 'only the person who asked, or the lead, reopens it', 403);
    }
    await t`insert into studio.group_note_resolutions (note_id, action, person, reason) values (${note.id}, ${action}, ${person}, ${action === 'wont_do' ? why : null})`;
    return { note: note.id, action };
  });
}

/** The Version a Shot or Design shows: its pick, else its newest. */
async function shownOf(sql: Sql, itemId: number): Promise<number | null> {
  const [r] = await sql<{ id: string }[]>`select coalesce((select version_id from studio.group_current_picks where item_id = ${itemId}),
    (select id from studio.group_versions where item_id = ${itemId} order by n desc limit 1)) as id`;
  return n(r?.id);
}

/**
 * "Ask again" on an answered ask: a new ask, in the asker's new words, on the Version the Shot or Design shows now; the
 * old one moves to "Asked again" and the thread keeps both. The ask's author or the lead (as for resolving).
 */
export async function askAgain(sql: Sql, group: string, noteId: unknown, person: number, lead: boolean, body: unknown) {
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text || text.length > 2000) throw new GroupError('a note of 1 to 2,000 characters');
  return await sql.begin(async (tx) => {
    const t = tx as unknown as Sql;
    await t`select pg_advisory_xact_lock(hashtext(${`group-note:${Number(noteId)}`}))`;
    const note = await noteHere(t, group, noteId);
    if (!note) throw new GroupError('no such note', 404);
    if (note.state !== 'answered') throw new GroupError('only an answered ask can be asked again', 409);
    if (note.person !== person && !lead) throw new GroupError('only the person who asked, or the lead, asks again', 403);
    const shown = await shownOf(t, note.itemId);
    const [r] = await t<{ id: string }[]>`insert into studio.group_notes (version_id, person, body, kind, follows_note_id)
      values (${shown ?? note.versionId}, ${person}, ${text}, ${note.kind}, ${note.id}) returning id`;
    return n(r.id)!;
  });
}

/** A reply to a Question (any member): it answers it, and the Question moves to "Answered". */
export async function replyToQuestion(sql: Sql, group: string, questionId: unknown, person: number, body: unknown) {
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text || text.length > 2000) throw new GroupError('a reply of 1 to 2,000 characters');
  const q = await noteHere(sql, group, questionId);
  if (!q || q.kind !== NOTE_KIND.question) throw new GroupError('no such Question', 404);
  if (q.state === 'resolved' || q.state === 'wont_do') throw new GroupError('that Question is closed', 409);
  const [r] = await sql<{ id: string }[]>`insert into studio.group_notes (version_id, person, body, kind, follows_note_id)
    values (${q.versionId}, ${person}, ${text}, ${NOTE_KIND.answer}, ${q.id}) returning id`;
  return n(r.id)!;
}

/** A member looked at a Shot or Design ("last looked", only theirs). */
export async function markSeen(sql: Sql, group: string, itemId: unknown, person: number) {
  const [i] = await sql<{ id: string }[]>`select i.id from studio.group_items i join studio.group_boards b on b.id = i.board_id where i.id = ${Number(itemId)} and b.group_key = ${group}`;
  if (!i) throw new GroupError('no such Shot or Design', 404);
  await sql`insert into studio.group_item_seen (person, item_id) values (${person}, ${i.id}) on conflict (person, item_id) do update set seen_at = now()`;
}

/** "Mark all as seen": every Shot and Design of the group, looked at now. */
export async function markAllSeen(sql: Sql, group: string, person: number) {
  const r = await sql`insert into studio.group_item_seen (person, item_id)
    select ${person}, i.id from studio.group_items i join studio.group_boards b on b.id = i.board_id where b.group_key = ${group}
    on conflict (person, item_id) do update set seen_at = now()`;
  return r.count;
}

/** The Run's end (the agent's group_finish_run): "In a run" ends with it. */
export async function finishRun(sql: Sql, group: string, runId: number) {
  const [r] = await sql<{ ok: boolean }[]>`select studio.group_finish_run(${group}, ${runId}) as ok`;
  if (!r.ok) throw new GroupError('no such Run of this group, or it has already ended', 404);
}

/**
 * For the group's Home: this member's asks that are answered and waiting for them (to resolve or ask again), and the
 * Questions nobody has answered yet. Oldest first.
 */
export async function asksFor(sql: Sql, group: string, person: number) {
  const rows = await sql<{ note_id: string; kind: string; person: string; body: string; state: NoteState; answered_in: number | null; replied_by: string | null; item_id: string; label: string; n: number; created_at: Date }[]>`
    select st.note_id, st.kind, st.person, nt.body, st.state, st.answered_in, st.replied_by, v.item_id, i.label, v.n, st.created_at
    from studio.group_note_states st join studio.group_notes nt on nt.id = st.note_id join studio.group_versions v on v.id = st.version_id
    join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id
    where b.group_key = ${group} and ((st.state = 'answered' and st.person = ${person}) or (st.kind = 'question' and st.state in ('open', 'in_run')))
    order by st.created_at`;
  const one = (r: (typeof rows)[number]) => ({ id: n(r.note_id)!, kind: r.kind, person: n(r.person)!, body: r.body, state: r.state, answeredIn: r.answered_in, repliedBy: n(r.replied_by), itemId: n(r.item_id)!, item: r.label, versionN: r.n, createdAt: r.created_at });
  return {
    answeredForYou: rows.filter((r) => r.state === 'answered' && n(r.person) === person).map(one),
    questionsWaiting: rows.filter((r) => r.kind === 'question' && (r.state === 'open' || r.state === 'in_run')).map(one),
  };
}

export type Activity = { what: 'versions' | 'note' | 'pick' | 'resolution' | 'upload' | 'run-started' | 'run-finished'; at: string; person: number; itemId: number | null; item: string | null; n: number | null; count: number; runId: number | null; kind: string | null };

/**
 * Who did what in the group, newest first, the last 14 days (at most 60 lines): new Versions (a Run's on one day as one
 * line), notes, picks, resolving, Uploads, Runs started and ended. Each line is one person's act; nothing is counted
 * per person or ranked.
 */
export async function activity(sql: Sql, group: string): Promise<Activity[]> {
  const rows = await sql<{ what: string; at: Date; person: string; item_id: string | null; label: string | null; n: number | null; run_id: string | null; kind: string | null }[]>`
    select * from (
      select 'version' as what, v.created_at as at, v.directed_by as person, v.item_id, i.label, v.n, v.run_id, null::text as kind
        from studio.group_versions v join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id where b.group_key = ${group}
      union all select 'note', nt.created_at, nt.person, v.item_id, i.label, v.n, null, nt.kind
        from studio.group_notes nt join studio.group_versions v on v.id = nt.version_id join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id where b.group_key = ${group}
      union all select 'pick', p.picked_at, p.picked_by, p.item_id, i.label, v.n, null, null
        from studio.group_picks p join studio.group_versions v on v.id = p.version_id join studio.group_items i on i.id = p.item_id join studio.group_boards b on b.id = i.board_id where b.group_key = ${group}
      union all select 'resolution', r.made_at, r.person, v.item_id, i.label, v.n, null, r.action
        from studio.group_note_resolutions r join studio.group_notes nt on nt.id = r.note_id join studio.group_versions v on v.id = nt.version_id join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id where b.group_key = ${group}
      union all select 'upload', u.created_at, u.uploaded_by, null, null, null, u.id, null from studio.group_uploads u where u.group_key = ${group}
      union all select 'run-started', r.made_at, r.approved_by, null, null, null, r.id, null from studio.group_runs r where r.group_key = ${group}
      union all select 'run-finished', r.finished_at, r.approved_by, null, null, null, r.id, null from studio.group_runs r where r.group_key = ${group} and r.finished_at is not null
    ) a where a.at > now() - interval '14 days' order by a.at desc limit 400`;
  const out: Activity[] = [];
  const day = (d: Date) => new Date(d).toISOString().slice(0, 10);
  for (const r of rows) {
    if (r.what === 'version' && r.run_id) {
      // A Run's new Versions on one day are one line.
      const prev = out.find((o) => o.what === 'versions' && o.runId === n(r.run_id) && day(new Date(o.at)) === day(r.at));
      if (prev) { prev.count++; continue; }
      out.push({ what: 'versions', at: new Date(r.at).toISOString(), person: n(r.person)!, itemId: n(r.item_id), item: r.label, n: r.n, count: 1, runId: n(r.run_id), kind: null });
      continue;
    }
    const what = (r.what === 'version' ? 'versions' : r.what) as Activity['what'];
    out.push({ what, at: new Date(r.at).toISOString(), person: n(r.person)!, itemId: n(r.item_id), item: r.label, n: r.n, count: 1, runId: r.what === 'upload' || r.what.startsWith('run') ? n(r.run_id) : null, kind: r.kind });
  }
  return out.slice(0, 60);
}

// ---- Go through (Nate, 2026-12-09: Review mode, named "Go through" on screen) -----------------------------------------
export type GoSet = { kind: 'new' } | { kind: 'board'; id: number } | { kind: 'run'; id: number };
/** "new", "board/<id>" or "run/<id>", as in the page's address; anything else is null. */
export function parseGoSet(parts: readonly string[]): GoSet | null {
  if (parts.length === 1 && parts[0] === 'new') return { kind: 'new' };
  if (parts.length === 2 && (parts[0] === 'board' || parts[0] === 'run') && /^\d{1,12}$/.test(parts[1])) return { kind: parts[0], id: Number(parts[1]) };
  return null;
}
export type GoItem = {
  itemId: number; item: string; board: string; boardKind: string;
  version: { id: number; n: number; width: number; height: number };
  before: { id: number; n: number; width: number; height: number } | null;
  answers: { noteId: number; person: number; body: string }[];
};

/**
 * A set to go through, one picture at a time: what is new to this member since they last looked (each Shot's or
 * Design's newest Version), one Scene or Study (each one's shown Version, in order), or one Run (its Versions, in the
 * order made). Each with the Version before it (the one it changes, else the one before it) and the asks it answers.
 * Null when the Scene, Study or Run isn't this group's.
 */
export async function goThrough(sql: Sql, group: string, person: number, set: GoSet): Promise<{ title: string; kind: GoSet['kind']; items: GoItem[] } | null> {
  type Row = { id: string; n: number; width: number; height: number; item_id: string; label: string; board_title: string; board_kind: string; before_id: string | null; before_n: number | null; before_w: number | null; before_h: number | null };
  const before = sql`left join lateral (select bv.id as before_id, bv.n as before_n, bv.width as before_w, bv.height as before_h from studio.group_versions bv
      where bv.item_id = v.item_id and (bv.id = v.parent_version_id or (v.parent_version_id is null and bv.n < v.n)) order by (bv.id = v.parent_version_id) desc, bv.n desc limit 1) bf on true`;
  let title = '';
  let rows: Row[] = [];
  if (set.kind === 'new') {
    title = 'new';
    rows = await sql<Row[]>`select v.id, v.n, v.width, v.height, v.item_id, i.label, b.title as board_title, b.kind as board_kind, bf.*
      from studio.group_items i join studio.group_boards b on b.id = i.board_id
      join lateral (select * from studio.group_versions v0 where v0.item_id = i.id order by v0.n desc limit 1) v on true
      ${before}
      where b.group_key = ${group} and v.created_at > coalesce((select se.seen_at from studio.group_item_seen se where se.item_id = i.id and se.person = ${person}), '-infinity'::timestamptz)
      order by b.kind desc, b.created_at, i.position, i.id`;
  } else if (set.kind === 'board') {
    const [b] = await sql<{ title: string }[]>`select title from studio.group_boards where id = ${set.id} and group_key = ${group}`;
    if (!b) return null;
    title = b.title;
    rows = await sql<Row[]>`select v.id, v.n, v.width, v.height, v.item_id, i.label, b.title as board_title, b.kind as board_kind, bf.*
      from studio.group_items i join studio.group_boards b on b.id = i.board_id
      join lateral (select * from studio.group_versions v0 where v0.id = coalesce((select cp.version_id from studio.group_current_picks cp where cp.item_id = i.id),
        (select v1.id from studio.group_versions v1 where v1.item_id = i.id order by v1.n desc limit 1))) v on true
      ${before}
      where b.id = ${set.id} order by i.position, i.id`;
  } else {
    const [r] = await sql<{ id: string }[]>`select id from studio.group_runs where id = ${set.id} and group_key = ${group}`;
    if (!r) return null;
    title = `Run ${set.id}`;
    rows = await sql<Row[]>`select v.id, v.n, v.width, v.height, v.item_id, i.label, b.title as board_title, b.kind as board_kind, bf.*
      from studio.group_versions v join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id
      ${before}
      where v.run_id = ${set.id} and b.group_key = ${group} order by v.created_at, v.id`;
  }
  const ids = rows.map((r) => r.id);
  const answers = ids.length ? await sql<{ version_id: string; note_id: string; person: string; body: string }[]>`
    select a.version_id, nt.id as note_id, nt.person, nt.body from studio.group_version_answers a join studio.group_notes nt on nt.id = a.note_id
    where a.version_id in ${sql(ids)} order by nt.created_at` : [];
  return {
    title, kind: set.kind,
    items: rows.map((r) => ({
      itemId: n(r.item_id)!, item: r.label, board: r.board_title, boardKind: r.board_kind,
      version: { id: n(r.id)!, n: r.n, width: r.width, height: r.height },
      before: r.before_id ? { id: n(r.before_id)!, n: r.before_n!, width: r.before_w!, height: r.before_h! } : null,
      answers: answers.filter((a) => a.version_id === r.id).map((a) => ({ noteId: n(a.note_id)!, person: n(a.person)!, body: a.body })),
    })),
  };
}

// ---- "Chosen for this group" and arranging (Nate, 2026-12-09) ---------------------------------------------------------
export const CHOSEN_AS = ['city', 'style', 'character'] as const;
export type ChosenAs = (typeof CHOSEN_AS)[number];

/**
 * The Designs the group's page shows first, "Chosen for this group": the city, the drawing style, then each character
 * (in their Study's order), each with its current pick (else its newest Version, marked not picked). A group's picks
 * are its own (studio.group_picks); the site's character pages and its own picks (studio.picks) are never read or
 * changed here.
 */
export async function chosen(sql: Sql, group: string) {
  const rows = await sql<{ item_id: string; label: string; chosen_as: ChosenAs; board_title: string; v_id: string | null; v_n: number | null; w: number | null; h: number | null; picked: boolean }[]>`
    select c.item_id, i.label, c.chosen_as, b.title as board_title, v.id as v_id, v.n as v_n, v.width as w, v.height as h, cp.version_id is not null as picked
    from studio.group_chosen c join studio.group_items i on i.id = c.item_id join studio.group_boards b on b.id = i.board_id
    left join studio.group_current_picks cp on cp.item_id = i.id
    left join lateral (select v0.id, v0.n, v0.width, v0.height from studio.group_versions v0 where v0.id = cp.version_id or (cp.version_id is null and v0.item_id = i.id)
      order by (v0.id = cp.version_id) desc nulls last, v0.n desc limit 1) v on true
    where b.group_key = ${group}
    order by array_position(array['city', 'style', 'character']::text[], c.chosen_as), b.created_at, i.position, i.id`;
  return rows.map((r) => ({ itemId: n(r.item_id)!, label: r.label, as: r.chosen_as, board: r.board_title, picked: r.picked,
    shown: r.v_id ? { id: n(r.v_id)!, n: r.v_n!, width: r.w, height: r.h } : null }));
}

/** The lead marks a Design for "Chosen for this group" (the city, the drawing style or a character), or takes it off (null). */
export async function setChosen(sql: Sql, group: string, itemId: unknown, as: unknown, by: number) {
  if (as !== null && !(CHOSEN_AS as readonly unknown[]).includes(as)) throw new GroupError('city, style, character, or none');
  const [i] = await sql<{ id: string; kind: string }[]>`select i.id, i.kind from studio.group_items i join studio.group_boards b on b.id = i.board_id where i.id = ${Number(itemId)} and b.group_key = ${group}`;
  if (!i) throw new GroupError('no such Shot or Design', 404);
  if (i.kind !== 'design') throw new GroupError('only a Design can be chosen for the group');
  await sql.begin(async (tx) => {
    const t = tx as unknown as Sql;
    await t`delete from studio.group_chosen where item_id = ${i.id}`;
    if (as !== null) await t`insert into studio.group_chosen (item_id, chosen_as, set_by) values (${i.id}, ${as as string}, ${by})`;
  });
}

/** The lead moves a Shot or Design to another Scene or Study of the group (and may rename it), with all it has. */
export async function moveItem(sql: Sql, group: string, itemId: unknown, boardId: unknown, label: unknown) {
  const l = typeof label === 'string' ? label.trim() : '';
  if (l.length > 80) throw new GroupError('a name of 1 to 80 characters');
  // A name already in the new place: said before trying (the database would refuse it anyway).
  const [clash] = await sql<{ id: string }[]>`select o.id from studio.group_items o join studio.group_items i on i.id = ${Number(itemId)}
    where o.board_id = ${Number(boardId)} and o.id <> i.id and o.label = coalesce(${l || null}::text, i.label)`;
  if (clash) throw new GroupError('that Scene or Study already has one with that name', 409);
  try {
    const [r] = await sql<{ ok: boolean }[]>`select studio.group_move_item(${group}, ${Number(itemId)}, ${Number(boardId)}, ${l || null}) as ok`;
    if (!r.ok) throw new GroupError('no such Scene or Study for it in this group (a Design goes to a Study, a Shot to a Scene)', 404);
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new GroupError('that Scene or Study already has one with that name', 409);
    throw e;
  }
}

// ---- Rounds (Nate, 2026-12-09): a Run lands, members go through it and leave notes; at two, the lead starts the next -----
/** Members who have to have given feedback before the lead starts the next Run (Nate: "when at least two have given feedback"). */
export const ROUND_FEEDBACK = 2;

/**
 * Who has gone through a Run: for each member, whether they have looked at all of its Shots and Designs since its
 * Versions landed ("last looked"), and whether they left a note on any of its Versions (feedback). Only the viewer
 * gets their own "looked at k of n" (Nate, 2026-12-09: the group sees only "went through it" or "not yet"; each
 * person sees their own numbers). Ready once ROUND_FEEDBACK members have given feedback. Only shown: nothing ever
 * starts a Run on its own.
 */
export async function runRound(sql: Sql, group: string, runId: number, members: readonly number[], viewer: number) {
  const [r] = await sql`select id from studio.group_runs where id = ${runId} and group_key = ${group}`;
  if (!r) return null;
  const rows = await sql<{ person: string; looked: number; of: number; noted: boolean }[]>`
    with landed as (select v.item_id, max(v.created_at) as at from studio.group_versions v where v.run_id = ${runId} group by v.item_id)
    select m.person,
      (select count(*)::int from landed l join studio.group_item_seen se on se.item_id = l.item_id and se.person = m.person and se.seen_at >= l.at) as looked,
      (select count(*)::int from landed) as of,
      exists (select 1 from studio.group_notes nt join studio.group_versions v on v.id = nt.version_id where v.run_id = ${runId} and nt.person = m.person) as noted
    from unnest(${members as number[]}::bigint[]) as m(person)`;
  const people = rows.map((x) => {
    const person = n(x.person)!;
    const through = x.of > 0 && x.looked >= x.of;
    return person === viewer ? { person, through, noted: x.noted, own: { looked: x.looked, of: x.of } } : { person, through, noted: x.noted };
  });
  const fed = people.filter((p) => p.noted).length;
  return { members: people, feedback: fed, needed: ROUND_FEEDBACK, ready: fed >= ROUND_FEEDBACK };
}

/** For the group's Run lists: which Runs are ready for the next (ROUND_FEEDBACK members left notes on their Versions). */
export async function readyRuns(sql: Sql, group: string, members: readonly number[]): Promise<Set<number>> {
  const rows = await sql<{ id: string; fed: number }[]>`
    select r.id, count(distinct nt.person)::int as fed from studio.group_runs r
    join studio.group_versions v on v.run_id = r.id join studio.group_notes nt on nt.version_id = v.id
    where r.group_key = ${group} and nt.person = any(${members as number[]}::bigint[]) group by r.id`;
  return new Set(rows.filter((x) => x.fed >= ROUND_FEEDBACK).map((x) => n(x.id)!));
}

/** The lead marks a Version as the current pick of its Shot or Design (kept as a history). */
export async function pickVersion(sql: Sql, group: string, versionId: unknown, by: number) {
  const [v] = await sql<{ item_id: string }[]>`select v.item_id from studio.group_versions v join studio.group_items i on i.id = v.item_id
    join studio.group_boards b on b.id = i.board_id where v.id = ${Number(versionId)} and b.group_key = ${group}`;
  if (!v) throw new GroupError('no such Version', 404);
  await sql`insert into studio.group_picks (item_id, version_id, picked_by) values (${v.item_id}, ${Number(versionId)}, ${by})`;
}

export async function runView(sql: Sql, group: string, runId: number) {
  const [r] = await sql<{ id: string; changes: Change[]; cap_usd: string; cost_usd: string; over_cap: boolean; approved_words: string; agent_name: string | null; made_at: Date }[]>`
    select id, changes, cap_usd, cost_usd, over_cap, approved_words, agent_name, made_at from studio.group_runs where id = ${runId} and group_key = ${group}`;
  if (!r) return null;
  const [c] = await sql<{ calls: number; added: number }[]>`
    select count(*)::int as calls, count(version_id)::int as added from studio.group_run_calls where run_id = ${runId}`;
  const versions = await sql<{ id: string; n: number; item_id: string; label: string; width: number; height: number; cost_usd: string }[]>`
    select v.id, v.n, v.item_id, i.label, v.width, v.height, v.cost_usd from studio.group_versions v join studio.group_items i on i.id = v.item_id
    where v.run_id = ${runId} order by v.created_at`;
  return { id: n(r.id)!, changes: r.changes, capUsd: Number(r.cap_usd), costUsd: Number(r.cost_usd), overCap: r.over_cap, calls: c.calls, callsAdded: c.added, approvedWords: r.approved_words, agentName: r.agent_name, madeAt: r.made_at,
    versions: versions.map((v) => ({ id: n(v.id)!, n: v.n, itemId: n(v.item_id)!, label: v.label, width: v.width, height: v.height, costUsd: Number(v.cost_usd) })) };
}

/** A Run made off the site, recorded with its change list, the cap the lead approved in chat (his words), and who made it. */
export async function startRun(sql: Sql, group: string, a: { changes: { change: string; notes: number[] }[]; capUsd: number; approvedBy: number; approvedWords: string; agentId: string | null; agentName: string | null }) {
  const [r] = await sql<{ id: string }[]>`insert into studio.group_runs (group_key, changes, cap_usd, approved_by, approved_words, agent_id, agent_name)
    values (${group}, ${sql.json(a.changes)}, ${a.capUsd}, ${a.approvedBy}, ${a.approvedWords}, ${a.agentId}, ${a.agentName}) returning id`;
  return n(r.id)!;
}

/**
 * A paid call of a Run whose picture didn't become a Version (failed, or set aside), so the Run's cost is everything it
 * spent. (A Version's own call is recorded by group_add_version.) Past the cap it is recorded and the Run marked.
 */
export async function recordCall(sql: Sql, group: string, runId: number, costUsd: number, what: string, agentId: string | null, agentName: string | null) {
  const w = what.trim();
  if (!w || w.length > 300) throw new GroupError('say what the call made (1 to 300 characters)');
  if (!(costUsd > 0 && costUsd <= 100)) throw new GroupError('a paid call costs more than $0 and at most $100');
  const [r] = await sql`select id from studio.group_runs where id = ${runId} and group_key = ${group}`;
  if (!r) throw new GroupError('no such Run in this group', 404);
  const [c] = await sql<{ id: string }[]>`select studio.group_record_call(${group}, ${runId}, ${costUsd}, ${w}, ${agentId}, ${agentName}) as id`;
  return n(c.id)!;
}

export type RefIn = { kind: 'version' | 'upload' | 'sheet'; id: string | number; what: string };

/** What a recipe says when its model takes no seed (Nate, 2026-12-04), word for word. */
export { CLOSE_MATCH };

/**
 * What a Version's recipe must carry, so a work using it can be published later with every step recreatable (brief v6;
 * Nate, 2026-12-04: "from #273 on, refuse a Version that lacks" these):
 * - a model's picture: the model, its exact version (as its maker reports it), the prompt, and its seed, or, where the
 *   model takes no seed, `rerun` set to CLOSE_MATCH;
 * - a code-drawn picture: the script, the commit it ran at, and its inputs (an object or a list; `{}` when it reads none).
 * Returns what is missing, or null.
 */
export function recipeProblem(source: 'model' | 'code', r: Record<string, unknown>): string | null {
  const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
  if (source === 'model') {
    if (!text(r.model)) return 'recipe.model: the model';
    if (!text(r.model_version)) return 'recipe.model_version: the model\'s exact version, as its maker reports it';
    if (!text(r.prompt)) return 'recipe.prompt: the prompt, word for word';
    const hasSeed = r.seed !== undefined && r.seed !== null;
    if (hasSeed && !((typeof r.seed === 'number' && Number.isSafeInteger(r.seed) && r.seed >= 0) || (typeof r.seed === 'string' && /^\d{1,30}$/.test(r.seed)))) return 'recipe.seed: a whole number';
    if (!hasSeed && r.rerun !== CLOSE_MATCH) return `recipe.seed, or, for a model that takes no seed, recipe.rerun: "${CLOSE_MATCH}"`;
    return null;
  }
  if (!text(r.code)) return 'recipe.code: the script that drew it';
  if (typeof r.commit !== 'string' || !/^[0-9a-f]{7,40}$/.test(r.commit)) return 'recipe.commit: the commit the script ran at';
  if (r.inputs === undefined || r.inputs === null || typeof r.inputs !== 'object') return 'recipe.inputs: what it read (its parameters and files; {} if none)';
  return null;
}

/** Adds a Version through studio.group_add_version, after checking that its Shot or Design, Run, parent and references are the group's own. */
export async function addVersion(sql: Sql, group: string, a: { itemId: number; runId: number | null; parentId: number | null; source: 'model' | 'code'; image: { key: string; sha256: string; width: number; height: number };
  recipe: Record<string, unknown>; costUsd: number; directedBy: number; agentId: string | null; agentName: string | null; refs: RefIn[]; answers: number[] }) {
  const missing = recipeProblem(a.source, a.recipe);
  if (missing) throw new GroupError(`refused, the recipe needs ${missing}`);
  if (a.source === 'model' && a.runId === null) throw new GroupError('a model\'s picture needs its Run');
  if (a.source === 'code' && a.costUsd !== 0) throw new GroupError('a picture drawn in code costs nothing');
  const [item] = await sql`select i.id from studio.group_items i join studio.group_boards b on b.id = i.board_id where i.id = ${a.itemId} and b.group_key = ${group}`;
  if (!item) throw new GroupError('no such Shot or Design in this group', 404);
  if (a.runId !== null) {
    const [r] = await sql`select id from studio.group_runs where id = ${a.runId} and group_key = ${group}`;
    if (!r) throw new GroupError('no such Run in this group', 404);
  }
  if (a.parentId !== null) {
    const [p] = await sql`select id from studio.group_versions where id = ${a.parentId} and item_id = ${a.itemId}`;
    if (!p) throw new GroupError('the parent must be a Version of the same Shot or Design');
  }
  for (const r of a.refs) {
    if (r.kind === 'version') {
      const home = await versionHome(sql, Number(r.id));
      if (!home || home.group !== group) throw new GroupError(`reference ${r.id}: no such Version in this group`);
    } else if (r.kind === 'upload') {
      const [u] = await sql<{ status: string }[]>`select status from studio.group_uploads where id = ${Number(r.id)} and group_key = ${group}`;
      if (!u) throw new GroupError(`reference ${r.id}: no such Upload in this group`);
      if (u.status !== 'live') throw new GroupError(`reference ${r.id}: a blocked Upload can't be used`);
    } else if (r.kind === 'sheet') {
      const [s] = await sql`select ev.id from studio.element_versions ev join studio.elements e on e.id = ev.element_id where ev.id = ${String(r.id)} and e.status = 'published'`;
      if (!s) throw new GroupError(`reference ${r.id}: not a published sheet`);
    } else throw new GroupError('a reference is a version, an upload or a sheet');
  }
  if (a.answers.length) {
    const ok = await sql<{ id: string }[]>`select nt.id from studio.group_notes nt join studio.group_versions v on v.id = nt.version_id join studio.group_items i on i.id = v.item_id
      join studio.group_boards b on b.id = i.board_id where nt.id in ${sql(a.answers)} and b.group_key = ${group}`;
    if (ok.length !== new Set(a.answers).size) throw new GroupError('a note it answers is not in this group');
  }
  const refs = a.refs.map((r) => ({ kind: r.kind, id: String(r.id), what: r.what }));
  const [v] = await sql<{ id: string; n: number }[]>`select * from studio.group_add_version(${a.itemId}, ${a.runId}, ${a.parentId}, ${a.source}, ${a.image.key}, ${a.image.sha256},
    ${a.image.width}, ${a.image.height}, ${sql.json(a.recipe as postgres.JSONValue)}, ${a.costUsd}, ${a.directedBy}, ${a.agentId}, ${a.agentName}, ${sql.json(refs)}, ${a.answers})`;
  return { id: n(v.id)!, n: v.n };
}

/** Notes not yet answered by any Version: what the agent works from. */
/**
 * The asks still waiting (open, or a Run is working on them), oldest first: what the agent works from
 * (group_read_notes) and what /notes shows in Discord. Only asks (an "Ask for a change" or a Question): a Note, a reply
 * or a "Looks right" is never one; an answered, resolved, Won't do or asked-again ask no longer waits.
 */
export async function openNotes(sql: Sql, group: string) {
  const rows = await sql<{ id: string; version_id: string; n: number; item_id: string; label: string; board_title: string; person: string; body: string; kind: string; via: string; created_at: Date; state: NoteState }[]>`
    select nt.id, nt.version_id, v.n, v.item_id, i.label, b.title as board_title, nt.person, nt.body, nt.kind, nt.via, nt.created_at, st.state
    from studio.group_note_states st join studio.group_notes nt on nt.id = st.note_id join studio.group_versions v on v.id = nt.version_id
    join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id
    where b.group_key = ${group} and st.state in ('open', 'in_run')
    order by nt.created_at`;
  return rows.map((r) => ({ id: n(r.id)!, versionId: n(r.version_id)!, versionN: r.n, itemId: n(r.item_id)!, item: r.label, board: r.board_title, person: n(r.person)!, body: r.body, kind: r.kind, via: r.via, createdAt: r.created_at, state: r.state }));
}

// ---- Review links: unlisted, view only, revocable; only the token's hash is kept ----------------------------------------
export async function createReviewLink(sql: Sql, group: string, target: { kind: unknown; id: unknown }, by: number) {
  const kind = target.kind;
  if (kind !== 'board' && kind !== 'run') throw new GroupError('a Review page shows a Scene, a Study or a Run');
  let targetKind: 'scene' | 'study' | 'run', boardId: number | null = null, runId: number | null = null;
  if (kind === 'board') {
    const [b] = await sql<{ id: string; kind: 'scene' | 'study' }[]>`select id, kind from studio.group_boards where id = ${Number(target.id)} and group_key = ${group}`;
    if (!b) throw new GroupError('no such Scene or Study', 404);
    targetKind = b.kind; boardId = n(b.id);
  } else {
    const [r] = await sql`select id from studio.group_runs where id = ${Number(target.id)} and group_key = ${group}`;
    if (!r) throw new GroupError('no such Run', 404);
    targetKind = 'run'; runId = Number(target.id);
  }
  const token = randomBytes(24).toString('base64url');
  const [r] = await sql<{ id: string }[]>`insert into studio.group_review_links (group_key, token_sha256, target_kind, board_id, run_id, created_by)
    values (${group}, ${sha256(token)}, ${targetKind}, ${boardId}, ${runId}, ${by}) returning id`;
  return { id: n(r.id)!, token };
}

export async function reviewLinks(sql: Sql, group: string) {
  const rows = await sql<{ id: string; target_kind: string; board_id: string | null; run_id: string | null; created_at: Date; revoked_at: Date | null; title: string | null }[]>`
    select l.id, l.target_kind, l.board_id, l.run_id, l.created_at, l.revoked_at, b.title
    from studio.group_review_links l left join studio.group_boards b on b.id = l.board_id where l.group_key = ${group} order by l.created_at desc`;
  return rows.map((r) => ({ id: n(r.id)!, targetKind: r.target_kind, boardId: n(r.board_id), runId: n(r.run_id), title: r.title, createdAt: r.created_at, revoked: r.revoked_at !== null }));
}

export async function revokeReviewLink(sql: Sql, group: string, id: unknown, by: number) {
  const r = await sql`update studio.group_review_links set revoked_at = now(), revoked_by = ${by} where id = ${Number(id)} and group_key = ${group} and revoked_at is null`;
  if (!r.count) throw new GroupError('no live Review link with that number', 404);
}

/** What a Review link shows, or null when there is no such link or it was revoked. */
export async function review(sql: Sql, token: string) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return null;
  const [l] = await sql<{ group_key: string; target_kind: string; board_id: string | null; run_id: string | null }[]>`
    select group_key, target_kind, board_id, run_id from studio.group_review_links where token_sha256 = ${sha256(token)} and revoked_at is null`;
  if (!l) return null;
  // Only the pictures, with their titles (Nate, 2026-12-04): no notes, names, change lists, recipes or costs.
  if (l.board_id) {
    const o = await overview(sql, l.group_key);
    const b = o.boards.find((x) => x.id === Number(l.board_id));
    return b ? { kind: 'board' as const, group: l.group_key, board: { id: b.id, kind: b.kind, title: b.title, items: b.items.map((i) => ({ id: i.id, label: i.label, shown: i.shown, picked: i.picked })) } } : null;
  }
  const run = await runView(sql, l.group_key, Number(l.run_id));
  return run ? { kind: 'run' as const, group: l.group_key, run: { id: run.id, versions: run.versions.map((v) => ({ id: v.id, n: v.n, label: v.label, width: v.width, height: v.height })) } } : null;
}

/** May this Review link show this Version's picture? (A Version of its Scene or Study, or of its Run.) */
export async function reviewShows(sql: Sql, token: string, versionId: number) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return false;
  const [l] = await sql<{ board_id: string | null; run_id: string | null }[]>`select board_id, run_id from studio.group_review_links where token_sha256 = ${sha256(token)} and revoked_at is null`;
  const home = await versionHome(sql, versionId);
  if (!l || !home) return false;
  return (l.board_id !== null && Number(l.board_id) === home.boardId) || (l.run_id !== null && Number(l.run_id) === home.runId);
}

// ---- Uploads: behind the switch and the group's approval (src/lib/groups/access.ts uploadsOpen) ------------------------
/**
 * Adds an Upload with its recipe, finished or not (Nate, 2026-12-06), through studio.group_add_upload, which checks the
 * recipe's reference pictures. The credit is the recipe's "who made it"; "how it was made" is its one-line summary.
 */
export async function addUpload(sql: Sql, group: string, by: number, file: { key: string; sha256: string; width: number; height: number }, rawRecipe: unknown, agreement: string) {
  const recipe = normalizeRecipe(rawRecipe);
  if (!recipe.made_by) throw new GroupError('say who made it');
  try {
    const [r] = await sql<{ id: string }[]>`select studio.group_add_upload(${group}, ${by}, ${file.key}, ${file.sha256}, ${file.width}, ${file.height},
      ${recipe.made_by.slice(0, 200)}, ${madeHowOf(recipe)}, ${agreement}, ${sql.json(recipe as unknown as postgres.JSONValue)}, ${recipeComplete(recipe)}) as id`;
    return { id: n(r.id)!, complete: recipeComplete(recipe), missing: recipeMissing(recipe) };
  } catch (e) { throw refusal(e); }
}

/** A refusal from the database's own checks, as the site's answer (403 for "not yours to edit", else 400). */
function refusal(e: unknown): unknown {
  const code = (e as { code?: string }).code, msg = (e as Error).message ?? '';
  if (code === '42501') return new GroupError(msg.replace(/^refused: /, ''), 403);
  if (code === '22023') return new GroupError(msg.replace(/^refused: /, ''), /frozen/.test(msg) ? 409 : 400);
  return e;
}

/** One Upload, for its page: the picture's address, its recipe and whether it is complete, frozen, and who may edit it. */
export async function uploadView(sql: Sql, group: string, id: number) {
  const [u] = await sql<{ id: string; media_key: string; credit: string; made_how: string; status: string; uploaded_by: string; width: number; height: number; created_at: Date;
    recipe: Record<string, unknown>; recipe_complete: boolean; recipe_edited_at: Date | null; recipe_edited_by: string | null; recipe_frozen_at: Date | null; edits: number }[]>`
    select u.id, u.media_key, u.credit, u.made_how, u.status, u.uploaded_by, u.width, u.height, u.created_at, u.recipe, u.recipe_complete, u.recipe_edited_at, u.recipe_edited_by,
      u.recipe_frozen_at, (select count(*)::int from studio.group_upload_recipe_edits e where e.upload_id = u.id) as edits
    from studio.group_uploads u where u.id = ${id} and u.group_key = ${group}`;
  if (!u) return null;
  const recipe = normalizeRecipe(u.recipe);
  return { id: n(u.id)!, key: u.media_key, credit: u.credit, madeHow: u.made_how, status: u.status, uploadedBy: n(u.uploaded_by)!, width: u.width, height: u.height, createdAt: u.created_at,
    recipe, recipeComplete: u.recipe_complete, missing: recipeMissing(recipe), editedAt: u.recipe_edited_at, editedBy: n(u.recipe_edited_by), frozen: u.recipe_frozen_at !== null, edits: u.edits };
}

/**
 * The uploader or the lead edits an Upload's recipe (finished or not), until a published work uses the picture. Every
 * edit is kept (studio.group_upload_recipe_edits). The database refuses anyone else, a frozen or blocked Upload, and
 * reference pictures that aren't the group's own.
 */
export async function setUploadRecipe(sql: Sql, group: string, id: number, by: number, byLead: boolean, rawRecipe: unknown) {
  const recipe = normalizeRecipe(rawRecipe);
  if (!recipe.made_by) throw new GroupError('say who made it');
  try {
    await sql`select studio.group_set_upload_recipe(${group}, ${id}, ${by}, ${byLead}, ${recipe.made_by.slice(0, 200)}, ${madeHowOf(recipe)},
      ${sql.json(recipe as unknown as postgres.JSONValue)}, ${recipeComplete(recipe)})`;
    return { complete: recipeComplete(recipe), missing: recipeMissing(recipe) };
  } catch (e) { throw refusal(e); }
}

/** Checks a recipe's reference pictures before anything is stored (the database checks again): the group's own, live, not itself. */
export async function recipeRefsProblem(sql: Sql, group: string, rawRecipe: unknown, self: number | null): Promise<string | null> {
  const refs = normalizeRecipe(rawRecipe).references ?? [];
  for (const r of refs) {
    if (r.kind === 'upload') {
      if (self !== null && r.id === self) return 'an Upload can\'t be its own reference';
      const [u] = await sql<{ status: string }[]>`select status from studio.group_uploads where id = ${r.id} and group_key = ${group}`;
      if (!u || u.status !== 'live') return `reference ${r.id} is not a live Upload of this group`;
    } else {
      const home = await versionHome(sql, r.id);
      if (!home || home.group !== group) return `reference ${r.id} is not a Version of this group`;
    }
  }
  return null;
}

/** Every picture of the group a recipe may use as a reference: its live Uploads and its Versions. */
export async function groupPictures(sql: Sql, group: string) {
  const versions = await sql<{ id: string; n: number; label: string }[]>`
    select v.id, v.n, i.label from studio.group_versions v join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id
    where b.group_key = ${group} order by i.label, v.n limit 500`;
  const uploads = await sql<{ id: string; credit: string; made_how: string }[]>`
    select id, credit, made_how from studio.group_uploads where group_key = ${group} and status = 'live' order by created_at desc limit 500`;
  return { versions: versions.map((v) => ({ id: n(v.id)!, label: `${v.label} v${v.n}` })), uploads: uploads.map((u) => ({ id: n(u.id)!, label: `Upload ${u.id}: ${u.credit} (${u.made_how})` })) };
}

export type { UploadRecipe };

export async function uploadKey(sql: Sql, group: string, id: number) {
  const [u] = await sql<{ media_key: string; status: string }[]>`select media_key, status from studio.group_uploads where id = ${id} and group_key = ${group}`;
  return u ? { key: u.media_key, status: u.status } : null;
}

/** A match (the lead, from Cloudflare's daily email): blocked, recorded, its file kept privately. Never deleted. */
export async function blockUpload(sql: Sql, group: string, id: number, by: number, note: string, preservedKey: string) {
  const u = await uploadKey(sql, group, id);
  if (!u) throw new GroupError('no such Upload', 404);
  const [r] = await sql<{ ok: boolean }[]>`select studio.group_block_upload(${group}, ${id}, ${by}, ${note}, ${preservedKey}) as ok`;
  if (!r.ok) throw new GroupError('already blocked', 409);
}
