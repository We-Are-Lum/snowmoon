import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type postgres from 'postgres';
import { CLOSE_MATCH, madeHowOf, normalizeRecipe, recipeComplete, recipeMissing, type UploadRecipe } from './upload-recipe';
import { appUrl } from '../config';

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
export const NOTE_KINDS = ['note', 'change', 'question', 'answer'] as const;

/** The group's Scenes and Studies, each Shot or Design with the Version shown (the pick, else the newest), its Runs and Uploads. */
export async function overview(sql: Sql, group: string) {
  const boards = await sql<{ id: string; kind: string; title: string; created_at: Date }[]>`
    select id, kind, title, created_at from studio.group_boards where group_key = ${group} order by kind desc, created_at`;
  const items = await sql<{ id: string; board_id: string; kind: string; label: string; versions: number; shown_id: string | null; shown_n: number | null; picked: boolean; open_asks: number; marked: boolean; width: number | null; height: number | null }[]>`
    select i.id, i.board_id, i.kind, i.label,
      (select count(*)::int from studio.group_versions v where v.item_id = i.id) as versions,
      coalesce(cp.version_id, lv.id) as shown_id, coalesce(pv.n, lv.n) as shown_n, cp.version_id is not null as picked,
      coalesce(pv.width, lv.width) as width, coalesce(pv.height, lv.height) as height,
      (select count(*)::int from studio.group_notes nt join studio.group_versions v2 on v2.id = nt.version_id
        where v2.item_id = i.id and nt.kind in ('change', 'question') and not exists (select 1 from studio.group_version_answers a where a.note_id = nt.id)) as open_asks,
      exists (select 1 from studio.group_earlier_picks e where e.version_id = coalesce(cp.version_id, lv.id)) as marked
    from studio.group_items i
    join studio.group_boards b on b.id = i.board_id
    left join studio.group_current_picks cp on cp.item_id = i.id
    left join studio.group_versions pv on pv.id = cp.version_id
    left join lateral (select v.id, v.n, v.width, v.height from studio.group_versions v where v.item_id = i.id order by v.n desc limit 1) lv on true
    where b.group_key = ${group}
    order by i.board_id, i.position, i.id`;
  const runs = await sql<{ id: string; changes: Change[]; cap_usd: string; cost_usd: string; over_cap: boolean; approved_words: string; agent_name: string | null; made_at: Date; versions: number; calls: number }[]>`
    select r.id, r.changes, r.cap_usd, r.cost_usd, r.over_cap, r.approved_words, r.agent_name, r.made_at,
      (select count(*)::int from studio.group_versions v where v.run_id = r.id) as versions,
      (select count(*)::int from studio.group_run_calls c where c.run_id = r.id) as calls
    from studio.group_runs r where r.group_key = ${group} order by r.made_at desc limit 50`;
  const uploads = await sql<{ id: string; media_key: string; credit: string; made_how: string; status: string; uploaded_by: string; width: number; height: number; created_at: Date; recipe_complete: boolean; frozen: boolean }[]>`
    select id, media_key, credit, made_how, status, uploaded_by, width, height, created_at, recipe_complete, recipe_frozen_at is not null as frozen
    from studio.group_uploads where group_key = ${group} order by created_at desc limit 100`;
  return {
    boards: boards.map((b) => ({ id: n(b.id)!, kind: b.kind as 'scene' | 'study', title: b.title, items: items.filter((i) => i.board_id === b.id).map((i) => ({
      id: n(i.id)!, kind: i.kind as 'shot' | 'design', label: i.label, versions: i.versions, shown: i.shown_id ? { id: n(i.shown_id)!, n: i.shown_n!, width: i.width, height: i.height } : null,
      picked: i.picked, openAsks: i.open_asks, marked: i.marked })) })),
    runs: runs.map((r) => ({ id: n(r.id)!, changes: r.changes, capUsd: Number(r.cap_usd), costUsd: Number(r.cost_usd), overCap: r.over_cap, calls: r.calls, approvedWords: r.approved_words, agentName: r.agent_name, madeAt: r.made_at, versions: r.versions })),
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
  if (!ids.length) return { item: { id: n(item.id)!, kind: item.kind, label: item.label, boardId: n(item.board_id)!, boardTitle: item.board_title, boardKind: item.board_kind }, pick: null, versions: [] };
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
  const notes = await sql<{ id: string; version_id: string; person: string; body: string; kind: string; created_at: Date; answered_by: number | null }[]>`
    select nt.id, nt.version_id, nt.person, nt.body, nt.kind, nt.created_at,
      (select min(v.n) from studio.group_version_answers a join studio.group_versions v on v.id = a.version_id where a.note_id = nt.id) as answered_by
    from studio.group_notes nt where nt.version_id in ${sql(ids)} order by nt.created_at`;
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
      notes: notes.filter((x) => x.version_id === v.id).map((x) => ({ id: n(x.id)!, person: n(x.person)!, body: x.body, kind: x.kind, createdAt: x.created_at, answeredBy: x.answered_by })),
      answers: answers.filter((a) => a.version_id === v.id).map((a) => ({ noteId: n(a.note_id)!, body: a.body })),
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

export async function addNote(sql: Sql, group: string, versionId: unknown, person: number, body: unknown, kind: unknown = 'note') {
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text || text.length > 2000) throw new GroupError('a note of 1 to 2,000 characters');
  const k = typeof kind === 'string' && (NOTE_KINDS as readonly string[]).includes(kind) ? kind : 'note';
  const home = await versionHome(sql, Number(versionId));
  if (!home || home.group !== group) throw new GroupError('no such Version', 404);
  const [r] = await sql<{ id: string }[]>`insert into studio.group_notes (version_id, person, body, kind) values (${Number(versionId)}, ${person}, ${text}, ${k}) returning id`;
  return n(r.id)!;
}

/** A member deletes their own note (and only their own), on a picture or on a card. */
export async function deleteNote(sql: Sql, group: string, noteId: unknown, person: number) {
  const r = await sql`delete from studio.group_notes nt where nt.id = ${Number(noteId)} and nt.person = ${person} and (
    exists (select 1 from studio.group_versions v join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id
            where v.id = nt.version_id and b.group_key = ${group})
    or exists (select 1 from studio.group_card_versions c where c.id = nt.card_version_id and c.group_key = ${group}))`;
  if (!r.count) throw new GroupError('no note of yours with that number', 404);
}

/** The lead marks a Version as the current pick of its Shot or Design (kept as a history). */
export async function pickVersion(sql: Sql, group: string, versionId: unknown, by: number) {
  const [v] = await sql<{ item_id: string }[]>`select v.item_id from studio.group_versions v join studio.group_items i on i.id = v.item_id
    join studio.group_boards b on b.id = i.board_id where v.id = ${Number(versionId)} and b.group_key = ${group}`;
  if (!v) throw new GroupError('no such Version', 404);
  await sql`insert into studio.group_picks (item_id, version_id, picked_by) values (${v.item_id}, ${Number(versionId)}, ${by})`;
}

export async function runView(sql: Sql, group: string, runId: number) {
  const [r] = await sql<{ id: string; changes: Change[]; cap_usd: string; cost_usd: string; over_cap: boolean; approved_words: string; agent_name: string | null; made_at: Date;
    cap_approved_at: Date | null; cap_approved_by: string | null; stopped_at: Date | null; stopped_by: string | null; held: string }[]>`
    select r.id, r.changes, r.cap_usd, r.cost_usd, r.over_cap, r.approved_words, r.agent_name, r.made_at, r.cap_approved_at, r.cap_approved_by, r.stopped_at, r.stopped_by,
      (select coalesce(sum(h.hold_usd), 0) from studio.group_run_holds h where h.run_id = r.id and h.settled_at is null and h.made_at > now() - interval '10 minutes') as held
    from studio.group_runs r where r.id = ${runId} and r.group_key = ${group}`;
  if (!r) return null;
  const [c] = await sql<{ calls: number; added: number }[]>`
    select count(*)::int as calls, count(version_id)::int as added from studio.group_run_calls where run_id = ${runId}`;
  const versions = await sql<{ id: string; n: number; item_id: string; label: string; width: number; height: number; cost_usd: string }[]>`
    select v.id, v.n, v.item_id, i.label, v.width, v.height, v.cost_usd from studio.group_versions v join studio.group_items i on i.id = v.item_id
    where v.run_id = ${runId} order by v.created_at`;
  const cap = Number(r.cap_usd), cost = Number(r.cost_usd), held = Number(r.held);
  return { id: n(r.id)!, changes: r.changes, capUsd: cap, costUsd: cost, overCap: r.over_cap, calls: c.calls, callsAdded: c.added, approvedWords: r.approved_words, agentName: r.agent_name, madeAt: r.made_at,
    capApprovedAt: r.cap_approved_at, capApprovedBy: n(r.cap_approved_by), stoppedAt: r.stopped_at, stoppedBy: n(r.stopped_by), heldUsd: held, leftUsd: Math.max(0, Number((cap - cost - held).toFixed(4))),
    versions: versions.map((v) => ({ id: n(v.id)!, n: v.n, itemId: n(v.item_id)!, label: v.label, width: v.width, height: v.height, costUsd: Number(v.cost_usd) })) };
}

/** Where a Run's page is: the lead approves its cap there, and stops it there. */
export const runLink = (group: string, runId: number) => `${appUrl()}/groups/${group}/run/${runId}`;

/**
 * The lead's tap approving a Run's cap on the site (Nate, 2026-12-13: "I approve each Run's cap with one tap on its page
 * before group_make_version can spend on it. Words in chat don't count."), and the lead's Stop. The route checks that the
 * person is the lead; the functions record who and when, once.
 */
export async function approveRunCap(sql: Sql, group: string, runId: number, by: number): Promise<'approved' | 'already'> {
  const [r] = await sql<{ s: string }[]>`select studio.group_approve_run_cap(${group}, ${runId}, ${by}) as s`;
  if (r.s === 'no_run') throw new GroupError('no such Run in this group', 404);
  if (r.s === 'stopped') throw new GroupError('this Run is stopped', 409);
  return r.s as 'approved' | 'already';
}
export async function stopRun(sql: Sql, group: string, runId: number, by: number): Promise<'stopped' | 'already'> {
  const [r] = await sql<{ s: string }[]>`select studio.group_stop_run(${group}, ${runId}, ${by}) as s`;
  if (r.s === 'no_run') throw new GroupError('no such Run in this group', 404);
  return r.s as 'stopped' | 'already';
}

/**
 * Holds of the group left unsettled for over 10 minutes (a call that died before it could settle): marked lapsed once,
 * and each logged with its Run and request_key (Nate, 2026-12-13: "Log a line whenever a hold lapses unsettled"). Run
 * before every hold and whenever a Run's page is read.
 */
export async function lapseHolds(sql: Sql, group: string) {
  const rows = await sql<{ run_id: string; request_key: string; hold_usd: string; made_at: Date }[]>`select * from studio.group_lapse_holds(${group})`;
  for (const r of rows) console.warn('group hold lapsed unsettled', JSON.stringify({ group, run: Number(r.run_id), request_key: r.request_key, hold_usd: Number(r.hold_usd), made_at: new Date(r.made_at).toISOString() }));
  return rows.length;
}

export type Hold = { status: 'held' | 'done' | 'pending' | 'used' | 'no_run' | 'stopped' | 'not_approved' | 'cap' | 'daily'; holdId: number | null; madeVersion: number | null; leftUsd: number | null; todayUsd: number | null };
/** Holds a picture's worst case on its Run before the model is called (studio.group_hold): see 0066_group_make.sql. */
export async function holdForPicture(sql: Sql, group: string, runId: number, requestKey: string, holdUsd: number, dailyCapUsd: number, agentId: string | null, agentName: string | null): Promise<Hold> {
  await lapseHolds(sql, group);
  const [h] = await sql<{ status: Hold['status']; hold_id: string | null; made_version: string | null; left_usd: string | null; today_usd: string | null }[]>`
    select * from studio.group_hold(${group}, ${runId}, ${requestKey}, ${holdUsd}, ${dailyCapUsd}, ${agentId}, ${agentName})`;
  const num = (x: string | null) => (x === null ? null : Number(x));
  return { status: h.status, holdId: n(h.hold_id), madeVersion: n(h.made_version), leftUsd: num(h.left_usd), todayUsd: num(h.today_usd) };
}
/** Settles a hold once: made (its Version), charged (its recorded call, no Version), or failed (nothing charged). */
export async function settleHold(sql: Sql, holdId: number, outcome: 'made' | 'charged' | 'failed', costUsd: number, versionId: number | null, callId: number | null) {
  const [r] = await sql<{ ok: boolean }[]>`select studio.group_settle_hold(${holdId}, ${outcome}, ${costUsd}, ${versionId}, ${callId}) as ok`;
  return r.ok;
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

/** The kinds of note that ask for something: "Ask for a change" and "Question". Every other kind is a Note. */
export const ASK_KINDS = ['change', 'question'] as const;

/**
 * The open list: what the agent works from (Nate, 2026-12-16, his answer (a): "plain Notes are not open asks, but they
 * are not dropped either"). An ask stays on it until a Version answers it. A Note (any other kind) is on it, marked as
 * a Note, while its Version is the newest of its Shot or Design; once a newer Version exists it counts as seen and
 * leaves the list by itself. Nothing is stored for this: it follows from each note's kind and its Version's number.
 * Notes on pictures here; notes on cards: cards.ts, openCardNotes, by the same rule.
 */
export async function openNotes(sql: Sql, group: string) {
  const rows = await sql<{ id: string; version_id: string; n: number; item_id: string; label: string; board_title: string; person: string; body: string; kind: string; created_at: Date }[]>`
    select nt.id, nt.version_id, v.n, v.item_id, i.label, b.title as board_title, nt.person, nt.body, nt.kind, nt.created_at
    from studio.group_notes nt join studio.group_versions v on v.id = nt.version_id join studio.group_items i on i.id = v.item_id join studio.group_boards b on b.id = i.board_id
    where b.group_key = ${group} and (
      (nt.kind in ('change', 'question') and not exists (select 1 from studio.group_version_answers a where a.note_id = nt.id))
      or (nt.kind not in ('change', 'question') and v.n = (select max(v2.n) from studio.group_versions v2 where v2.item_id = v.item_id)))
    order by nt.created_at, nt.id`;
  return rows.map((r) => ({ id: n(r.id)!, about: 'picture' as const, ask: (ASK_KINDS as readonly string[]).includes(r.kind), versionId: n(r.version_id)!, versionN: r.n, itemId: n(r.item_id)!, item: r.label, board: r.board_title, person: n(r.person)!, body: r.body, kind: r.kind, createdAt: r.created_at }));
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
