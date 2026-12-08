/**
 * Imports what the Episode 1 storyboard passes already made into a working group (Nate, 2026-12-06): every Scene and
 * Study, their Shots and Designs, the Versions with their full recipes, and each Run's paid calls and cost, as the
 * ledgers record them. Coding agent (Claude, by Anthropic). Costs nothing but storage: it calls no model.
 *
 *   npx tsx --conditions=react-server scripts/studio/import-to-group.ts --from=<storyboard checkout> [--group=ep1]
 *       [--date=YYYY-MM-DD] [--report=<file.json>] [--picks=<file.json>] [--go]
 *
 * Without --go it writes nothing and prints (and saves) what would go in and what would be left out, and why.
 * With --go it writes only through the group's store functions (createBoard, createItem, startRun, addVersion,
 * recordCall, pickVersion: the same checks the site and the agent tools use; Versions through studio.group_add_version),
 * pictures through saveVersionImage (the private bucket, or GROUPS_TEST_STORE in tests; never the book's media bucket).
 * Safe to run twice: each Scene, Study, Shot, Design, Run, Version and recorded call is found before it is made.
 *
 * The rules (Nate, 2026-12-06):
 * - A Version comes in only with its full recipe: the model and its exact version, the endpoint and every setting, the
 *   exact prompt, the reference pictures in order, and the parent step. The kit didn't record the version or the
 *   close-match line, so they are filled from facts and say so: the version is the exact model name the ledger shows
 *   was sent, with the date of the call; the close-match line follows from the model taking no seed (OpenAI's image
 *   API has no seed parameter). A Version whose ledger entry lacks the model name is left out and listed.
 * - Anything missing is never filled by guessing: the Version is left out and listed with the reason.
 * - Outside pictures are Uploads (Nate, 2026-12-07). zei-at-the-railing.png, bai-at-the-workbench.png and
 *   bai-with-zei-at-the-railing.jpg come in as Uploads made by Nate in Midjourney, as he recalls ("made by Nate in
 *   Midjourney, as I recall"), with their recipes unfinished (the prompt and settings aren't known) and a line saying the
 *   maker is from his recollection; the site's own upload functions store them on the picture domain, with the publishing
 *   agreement, uploaded by Nate. Each must be the very file the recipes recorded (sha256). Garance's two
 *   (garance-dzego-look-2.png, garance-minpentai-contest-2.png) are held until Nate confirms their maker with him: a
 *   Version that used one is left out and listed, and so is every Version that used a left-out Version; any other
 *   outside picture likewise. Their paid calls are still recorded against their Run.
 * - A reference to a 16:9 crop ("frames/") is the Version it was cut from, with the crop as the source recipe recorded it.
 * - The parent step is the earlier take of the same Shot or Design the plan says it was made from (a reference to it).
 * - Picks: only Nate's, from --picks (a file he confirms); none are guessed.
 * - Old feedback doesn't become notes.
 * - A picture drawn in code (a blocking render or schematic) comes in only when its recipe is recorded in
 *   adaptations/episode-1/code-drawings.json: the script, the commit it ran at and its inputs, kept only because a
 *   re-run at that commit gave the bytes that were sent, byte for byte (Nate, 2026-12-06). Each comes in as a code-drawn
 *   Version in the Study "The arena: drawn in code"; the picture read must match the recorded sha256. A drawing that no
 *   recorded commit reproduces stays out, and so does every Version that used it.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const FROM = arg('from');
const GROUP = arg('group') ?? 'ep1';
const DATE = arg('date') ?? new Date().toISOString().slice(0, 10);
const GO = process.argv.includes('--go');
const LEAD = 6786;
const AGENT = `Claude (import ${DATE})`;
export const CLOSE_MATCH = 'a re-run gives a close match, not the same picture';
const SEED_BASIS = 'the model takes no seed: OpenAI API reference, Create image (images.generate), has no seed parameter (https://developers.openai.com/api/reference/resources/images/methods/generate, read 2026-12-06)';

export const PASSES = [
  { key: 'cold-open-v3', dir: 'adaptations/episode-1/cold-open-v3/storyboard' },
  { key: 'after-cold-open', dir: 'adaptations/episode-1/after-cold-open/storyboard' },
  { key: 'design-pass-2', dir: 'adaptations/episode-1/design-pass-2' },
  { key: 'arena-design', dir: 'adaptations/episode-1/arena-design' },
] as const;

/** Which Scene or Study a job belongs to, from its id and stage (the passes' READMEs and plans name these). */
export function boardOf(job: string, stage: string): { kind: 'scene' | 'study'; title: string } | null {
  const p = job.match(/^([A-Z])/)?.[1];
  if (stage === 'frame') {
    if (p === 'F') return { kind: 'scene', title: 'Cold open' };
    if (p === 'A') return { kind: 'scene', title: 'Scene A: after the wall' };
    if (p === 'H') return { kind: 'scene', title: 'Scene H: home' };
    if (p === 'Q') return { kind: 'scene', title: 'Scene Q: the quarterfinal' };
    if (p === 'K') return { kind: 'scene', title: 'The arena: key shots' };
    return null;
  }
  if (stage === 'design' || stage === 'plate') {
    const d = job.match(/^D(\d+)-/);
    if (d) return { kind: 'study', title: Number(d[1]) <= 4 ? 'Cold open designs' : 'After the cold open: designs' };
    if (/^P-[A-Z]$/.test(job)) return { kind: 'study', title: 'Cold open designs' };
    if (p === 'X') return { kind: 'study', title: 'Design pass 2' };
    if (/^P\d+-/.test(job)) return { kind: 'study', title: 'The arena: design sheets' };
  }
  return null;
}

type Ref = { file: string; sha256?: string; what: string };
type Recipe = {
  job: string; take: string; stage: string; date: string; prompt: string; settings: Record<string, unknown>; references: Ref[];
  model: { id: string; maker: string; endpoint: string }; request_id: string | null; cost_usd: number; route: string;
  output: { file: string; sha256: string; bytes: number }; frame_file: { file: string; sha256: string; crop: string } | null;
  book?: unknown; lettering?: unknown;
};
type Call = { id: string; endpoint: string; cost_usd: number; at: string; request_id: string | null };
export type CodeDrawing = {
  name: string; label: string; file: string; sha256: string; stored_as: string; code: string; commit: string; committed_at: string;
  run: string; inputs: Record<string, unknown>; inputs_note: string; reproduced: string; also_reproduced_at: string[]; used_by: string[];
};
export const CODE_DRAWINGS = 'adaptations/episode-1/code-drawings.json';
export const CODE_STUDY = 'The arena: drawn in code';
/** The outside pictures that come in as Uploads (Nate, 2026-12-07), by file name, and the two held until he confirms their maker. */
export const RECALLED = 'Nate, 2026-12-07: "made by Nate in Midjourney, as I recall"';
export const OUTSIDE_UPLOADS: Record<string, { made_by: string; tool: string }> = {
  'zei-at-the-railing.png': { made_by: 'Nate', tool: 'Midjourney' },
  'bai-at-the-workbench.png': { made_by: 'Nate', tool: 'Midjourney' },
  'bai-with-zei-at-the-railing.jpg': { made_by: 'Nate', tool: 'Midjourney' },
};
export const OUTSIDE_HELD = new Set(['garance-dzego-look-2.png', 'garance-minpentai-contest-2.png']);
export type PlannedUpload = { key: string; name: string; file: string; path: string; sha256: string; madeBy: string; tool: string; usedBy: string[] };
/** The Upload's recipe: who and what tool, unfinished (no prompt, settings or version), and where it came from. */
export function uploadRecipe(u: PlannedUpload, date: string) {
  return {
    v: 1, made_by: u.madeBy, kind: 'ai', tool: u.tool,
    anything_else: `The maker is from Nate's recollection (${RECALLED}). The prompt, settings and exact version aren't known. Imported ${date} from the Episode 1 storyboard: ${u.file} (sha256 ${u.sha256}).`,
  };
}
export type Planned = {
  key: string; pass: string; id: string; job: string; take: string; stage: string; date: string; board: { kind: 'scene' | 'study'; title: string } | null;
  recipe: Recipe; call: Call | null; image: string; refs: { kind: 'version' | 'upload'; key: string; what: string; file: string; sha256?: string; crop: string | null }[];
  parent: string | null; reasons: string[]; code?: CodeDrawing;
};
const hashed = new Map<string, string>();
const sha256Of = (file: string) => {
  if (!hashed.has(file)) hashed.set(file, createHash('sha256').update(readFileSync(file)).digest('hex'));
  return hashed.get(file)!;
};

/** Reads every pass and decides, for each picture made, whether it goes in and if not why. Writes nothing. */
export function plan(from: string) {
  const all = new Map<string, Planned>();
  const byOutput = new Map<string, string>(), byFrame = new Map<string, { key: string; crop: string; sha256: string }>();
  const ledgers: Record<string, { cap: number; spent: number; calls: Call[]; capNote: string | null; file: string }> = {};
  for (const p of PASSES) {
    const dir = path.join(from, p.dir);
    const L = JSON.parse(readFileSync(path.join(dir, 'ledger.json'), 'utf8')) as { cap_usd: number; spent_usd: number; calls: Call[]; cap_note?: string };
    ledgers[p.key] = { cap: L.cap_usd, spent: L.spent_usd, calls: L.calls, capNote: L.cap_note ?? null, file: path.join(p.dir, 'ledger.json') };
    for (const f of readdirSync(path.join(dir, 'recipes')).filter((f) => f.endsWith('.recipe.json')).sort()) {
      const r = JSON.parse(readFileSync(path.join(dir, 'recipes', f), 'utf8')) as Recipe;
      const id = f.slice(0, -'.recipe.json'.length), key = `${p.key}/${id}`;
      const call = L.calls.find((c) => c.id === id) ?? null;
      all.set(key, { key, pass: p.key, id, job: r.job, take: r.take, stage: r.stage, date: r.date, board: boardOf(r.job, r.stage), recipe: r, call, image: path.join(from, r.output.file), refs: [], parent: null, reasons: [] });
      byOutput.set(r.output.file, key);
      if (r.frame_file) byFrame.set(r.frame_file.file, { key, crop: r.frame_file.crop, sha256: r.frame_file.sha256 });
    }
  }
  // Pictures drawn in code whose recipe is recorded (reproduced byte for byte at the recorded commit).
  const byCode = new Map<string, string>();
  const uploads = new Map<string, PlannedUpload>();
  const codeFile = path.join(from, CODE_DRAWINGS);
  const drawings = existsSync(codeFile) ? (JSON.parse(readFileSync(codeFile, 'utf8')) as { drawings: CodeDrawing[]; not_reproduced: { file: string; sha256: string; used_by: string[]; why: string }[] }) : { drawings: [], not_reproduced: [] };
  for (const d of drawings.drawings) {
    const key = `code/${d.name}@${d.commit.slice(0, 8)}`, image = path.join(from, d.stored_as);
    const reasons: string[] = [];
    if (!d.code?.trim() || !/^[0-9a-f]{40}$/.test(d.commit) || !d.inputs || typeof d.inputs !== 'object') reasons.push('its recipe lacks the script, the commit or the inputs');
    if (!existsSync(image)) reasons.push('the picture is not on this machine');
    else if (sha256Of(image) !== d.sha256) reasons.push('the picture on this machine is not the one recorded (sha256 differs)');
    all.set(key, { key, pass: 'code', id: key, job: d.label, take: d.commit.slice(0, 8), stage: 'code', date: d.committed_at, board: { kind: 'study', title: CODE_STUDY },
      recipe: {} as Recipe, call: null, image, refs: [], parent: null, reasons, code: d });
    byCode.set(`${d.file}|${d.sha256}`, key);
  }
  for (const v of all.values()) {
    if (v.code) continue;
    const r = v.recipe;
    if (!v.board) v.reasons.push(`no Scene or Study for ${v.job} (${v.stage})`);
    if (!v.call) v.reasons.push('no ledger entry');
    const sent = v.call?.endpoint.match(/^ai-gateway (\S+)/)?.[1];
    if (v.call && !sent) v.reasons.push('the ledger entry lacks the model name');
    if (!r.prompt?.trim()) v.reasons.push('no prompt');
    if (!r.settings || !Object.keys(r.settings).length) v.reasons.push('no settings');
    if (!existsSync(v.image)) v.reasons.push('the picture is not on this machine');
    if (r.model?.maker !== 'OpenAI') v.reasons.push(`a model whose seed behaviour isn't recorded (${r.model?.endpoint})`);
    for (const ref of r.references ?? []) {
      if (ref.file.includes('/sent/')) {
        const name = path.basename(ref.file), o = OUTSIDE_UPLOADS[name], abs = path.join(from, ref.file);
        if (o && ref.sha256 && existsSync(abs) && sha256Of(abs) === ref.sha256) {
          const key = `upload/${name}@${ref.sha256.slice(0, 12)}`;
          const u = uploads.get(key) ?? { key, name, file: ref.file, path: abs, sha256: ref.sha256, madeBy: o.made_by, tool: o.tool, usedBy: [] };
          u.usedBy.push(v.key);
          uploads.set(key, u);
          v.refs.push({ kind: 'upload', key, what: ref.what, file: ref.file, sha256: ref.sha256, crop: null });
          continue;
        }
        v.reasons.push(OUTSIDE_HELD.has(name) ? `an outside picture held until Nate confirms its maker: ${name}`
          : o ? `an outside picture that isn't the file the recipe recorded: ${name}` : `an outside picture: ${name}`);
        continue;
      }
      const raw = byOutput.get(ref.file);
      if (raw) { v.refs.push({ kind: 'version', key: raw, what: ref.what, file: ref.file, sha256: ref.sha256, crop: null }); continue; }
      const fr = byFrame.get(ref.file);
      if (fr && (!ref.sha256 || ref.sha256 === fr.sha256)) { v.refs.push({ kind: 'version', key: fr.key, what: ref.what, file: ref.file, sha256: ref.sha256, crop: fr.crop }); continue; }
      const cd = byCode.get(`${ref.file}|${ref.sha256}`);
      if (cd) { v.refs.push({ kind: 'version', key: cd, what: ref.what, file: ref.file, sha256: ref.sha256, crop: null }); continue; }
      if (/\/(previs|schematic)\//.test(ref.file)) v.reasons.push(`a code drawing that no recorded commit reproduces byte for byte: ${ref.file.split('/').slice(-2).join('/')} (sha256 ${ref.sha256?.slice(0, 12) ?? 'not recorded'})`);
      else v.reasons.push(`a crop or picture with no recorded recipe: ${ref.file.split('/').slice(-2).join('/')}`);
    }
    // The parent: the one earlier take of the same Shot or Design among the pictures it used (the plan sent it as the
    // picture to change). None when it used none; none recorded when it used several.
    const same = v.refs.filter((x) => x.kind === 'version' && all.get(x.key)?.job === v.job);
    if (same.length === 1) v.parent = same[0].key;
  }
  // Left out with what it used: a Version that used a left-out Version is left out too.
  const out = (k: string, seen = new Set<string>()): boolean => {
    const v = all.get(k)!;
    if (v.reasons.length) return true;
    if (seen.has(k)) return false;
    seen.add(k);
    for (const x of v.refs) if (x.kind === 'version' && out(x.key, seen)) { v.reasons.push(`uses a left-out Version: ${x.key}`); return true; }
    return false;
  };
  for (const k of all.keys()) out(k);
  // Code drawings first (they use nothing; Versions that used them need their ids), then oldest first.
  const going = [...all.values()].filter((v) => !v.reasons.length).sort((a, b) => Number(!a.code) - Number(!b.code) || a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  const left = [...all.values()].filter((v) => v.reasons.length);
  return { all, going, left, ledgers, notReproduced: drawings.not_reproduced, uploads: [...uploads.values()] };
}

/** A code-drawn Version's recipe: the script, the commit it ran at, its inputs, and the check that it reproduces. */
export function codeRecipeFor(v: Planned, commit: string) {
  const d = v.code!;
  return {
    code: d.code, commit: d.commit, committed_at: d.committed_at, run: d.run, inputs: d.inputs, inputs_note: d.inputs_note,
    output: { file: d.file, sha256: d.sha256 }, reproduced: d.reproduced, also_reproduced_at: d.also_reproduced_at,
    used_as_reference_by: d.used_by, model: null, cost_usd: 0,
    imported: { id: v.key, on: DATE, from: `${CODE_DRAWINGS} of branch ep1-cold-open-storyboard at ${commit}`, by: AGENT },
  };
}

/** The Version's recipe as the group keeps it: everything needed to closely recreate it, and where each part came from. */
export function recipeFor(v: Planned, ids: Map<string, number>, commit: string) {
  const r = v.recipe, sent = v.call!.endpoint.match(/^ai-gateway (\S+)/)![1];
  return {
    model: r.model.endpoint, maker: r.model.maker, closed_model: true,
    model_version: `${sent}, as sent on ${v.call!.at.slice(0, 10)}`,
    model_version_source: `filled from the ledger at import (${DATE}): the exact model name the ledger shows was sent, with the date of the call`,
    endpoint: v.call!.endpoint, settings: r.settings, prompt: r.prompt,
    seed: null, rerun: CLOSE_MATCH, seed_basis: `${SEED_BASIS}; filled at import (${DATE})`,
    references: v.refs.map((x, i) => ({ n: i + 1, kind: x.kind, id: ids.get(x.key) ?? null, from: x.key, what: x.what, file: x.file, sha256: x.sha256 ?? null, crop: x.crop })),
    parent: v.parent ? { id: ids.get(v.parent) ?? null, from: v.parent } : null,
    request_id: r.request_id, cost_usd: v.call!.cost_usd, called_at: v.call!.at, made_at: r.date, route: r.route,
    output: r.output, book: r.book ?? null, lettering: r.lettering ?? null,
    source: { pass: v.pass, job: v.job, take: v.take, recipe_file: `${PASSES.find((p) => p.key === v.pass)!.dir}/recipes/${v.id}.recipe.json`, ledger_id: v.id },
    imported: { id: v.key, on: DATE, from: `the recipe and ledger files of branch ep1-cold-open-storyboard at ${commit}`, by: AGENT },
  };
}

async function main() {
  if (!FROM || !existsSync(path.join(FROM, PASSES[0].dir))) { console.log('Usage: --from=<the storyboard checkout> [--group=ep1] [--go]. Nothing done.'); process.exit(2); }
  const commit = execFileSync('git', ['-C', FROM, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const { going, left, ledgers, notReproduced, uploads } = plan(FROM);
  const boards = new Map<string, { kind: 'scene' | 'study'; title: string; items: Set<string> }>();
  for (const v of going) {
    const b = boards.get(v.board!.title) ?? { ...v.board!, items: new Set<string>() };
    b.items.add(v.job); boards.set(b.title, b);
  }
  const report = {
    date: DATE, group: GROUP, commit, go: GO,
    counts: { versions_in: going.length, versions_left_out: left.length, scenes: [...boards.values()].filter((b) => b.kind === 'scene').length, studies: [...boards.values()].filter((b) => b.kind === 'study').length,
      shots: [...boards.values()].filter((b) => b.kind === 'scene').reduce((n, b) => n + b.items.size, 0), designs: [...boards.values()].filter((b) => b.kind === 'study').reduce((n, b) => n + b.items.size, 0),
      runs: Object.keys(ledgers).length, calls: Object.values(ledgers).reduce((n, l) => n + l.calls.length, 0), spent_usd: Number(Object.values(ledgers).reduce((n, l) => n + l.spent, 0).toFixed(6)),
      with_parent: going.filter((v) => v.parent).length, references: going.reduce((n, v) => n + v.refs.length, 0),
      code_drawings_in: going.filter((v) => v.code).length, model_versions_in: going.filter((v) => !v.code).length,
      uploads: uploads.length, upload_references: going.reduce((n, v) => n + v.refs.filter((x) => x.kind === 'upload').length, 0) },
    code_drawings_not_reproduced: notReproduced,
    uploads: uploads.map((u) => ({ name: u.name, file: u.file, sha256: u.sha256, made_by: u.madeBy, tool: u.tool, used_by: u.usedBy.length, used_by_versions_in: u.usedBy.filter((k) => going.some((g) => g.key === k)).length })),
    held: [...OUTSIDE_HELD].map((name) => ({ name, left_out_using_it: left.filter((v) => v.reasons.some((r) => r.endsWith(`: ${name}`))).map((v) => v.key) })),
    boards: [...boards.values()].map((b) => ({ kind: b.kind, title: b.title, items: [...b.items].sort() })),
    left_out: left.map((v) => ({ version: v.key, reasons: [...new Set(v.reasons)] })),
    outside_pictures: (() => {
      const m: Record<string, string[]> = {};
      for (const v of [...going, ...left]) for (const ref of v.recipe.references ?? []) if (ref.file.includes('/sent/')) (m[path.basename(ref.file)] ??= []).push(v.key);
      return m;
    })(),
    written: null as null | Record<string, number>,
  };
  console.log(`${GO ? 'IMPORTING' : 'DRY RUN (nothing written; add --go)'} into ${GROUP}: ${going.length} Versions in, ${left.length} left out; ${report.counts.scenes} Scenes, ${report.counts.studies} Studies, ${report.counts.shots} Shots, ${report.counts.designs} Designs; ${report.counts.runs} Runs, ${report.counts.calls} paid calls, $${report.counts.spent_usd}; ${report.counts.uploads} Uploads (${report.counts.upload_references} references to them)`);
  if (GO) report.written = await write(going, left, ledgers, commit, uploads);
  if (arg('report')) writeFileSync(arg('report')!, JSON.stringify(report, null, 1));
  console.log(GO ? `written: ${JSON.stringify(report.written)}` : 'Nothing written.');
}

async function write(going: Planned[], left: Planned[], ledgers: ReturnType<typeof plan>['ledgers'], commit: string, uploads: PlannedUpload[]) {
  const { db } = await import('../../src/lib/db');
  const S = await import('../../src/lib/groups/store');
  const F = await import('../../src/lib/groups/files');
  const { groupByKey, uploadsOpen, UPLOAD_AGREEMENT } = await import('../../src/lib/groups/access');
  if (!groupByKey(GROUP)) throw new Error(`no group ${GROUP}`);
  const sql = db();
  if (!sql) throw new Error('no database (STUDIO_DATABASE_URL)');
  const W = sql as unknown as Parameters<typeof S.overview>[0];
  const made = { boards: 0, items: 0, runs: 0, uploads: 0, versions: 0, calls: 0, picks: 0, skipped_existing: 0 };
  // Runs: one per pass's ledger, found by the import's own first line.
  const runs = new Map<string, number>();
  for (const p of PASSES) {
    const L = ledgers[p.key];
    const first = `Imported ${DATE} from ${L.file}: its ${L.calls.length} paid calls ($${L.spent.toFixed(6)}), ${L.calls[0]?.at.slice(0, 10)} to ${L.calls.at(-1)?.at.slice(0, 10)}.`;
    const [found] = await sql<{ id: string }[]>`select id from studio.group_runs where group_key = ${GROUP} and changes->0->>'change' = ${first}`;
    if (found) { runs.set(p.key, Number(found.id)); made.skipped_existing++; continue; }
    const words = L.capNote ? `${L.capNote} (as the ledger records it; imported ${DATE})` : `The ledger records a $${L.cap} cap; Nate's approving words weren't recorded with it (imported ${DATE}).`;
    runs.set(p.key, await S.startRun(W, GROUP, { changes: [{ change: first, notes: [] }], capUsd: L.cap, approvedBy: LEAD, approvedWords: words.slice(0, 500), agentId: null, agentName: AGENT }));
    made.runs++;
  }
  // Scenes, Studies, Shots and Designs: found by title and name, else made.
  const boardIds = new Map<string, number>(), itemIds = new Map<string, number>();
  for (const v of going) {
    const b = v.board!;
    if (!boardIds.has(b.title)) {
      const [f] = await sql<{ id: string }[]>`select id from studio.group_boards where group_key = ${GROUP} and title = ${b.title}`;
      if (f) boardIds.set(b.title, Number(f.id));
      else { boardIds.set(b.title, await S.createBoard(W, GROUP, b.kind, b.title, LEAD)); made.boards++; }
    }
    const ik = `${b.title}/${v.job}`;
    if (!itemIds.has(ik)) {
      const [f] = await sql<{ id: string }[]>`select id from studio.group_items where board_id = ${boardIds.get(b.title)!} and label = ${v.job}`;
      if (f) itemIds.set(ik, Number(f.id));
      else { itemIds.set(ik, await S.createItem(W, GROUP, boardIds.get(b.title)!, v.job, LEAD)); made.items++; }
    }
  }
  // Uploads (the outside pictures Nate named), each found by its source file's sha256 in its recipe before it is made,
  // through the site's own upload functions: the picture domain, the publishing agreement, uploaded by Nate.
  const ids = new Map<string, number>();
  for (const u of uploads) {
    const [f] = await sql<{ id: string }[]>`select id from studio.group_uploads where group_key = ${GROUP} and recipe->>'anything_else' like ${`%(sha256 ${u.sha256})%`}`;
    if (f) { ids.set(u.key, Number(f.id)); made.skipped_existing++; continue; }
    const open = uploadsOpen(GROUP);
    if (!open.open) throw new Error(`Uploads are closed for ${GROUP}: ${open.why}`);
    const bytes = readFileSync(u.path);
    if (createHash('sha256').update(bytes).digest('hex') !== u.sha256) throw new Error(`${u.file}: not the picture the recipes recorded`);
    const file = await F.saveUpload(GROUP, bytes);
    const r = await S.addUpload(W, GROUP, LEAD, file, uploadRecipe(u, DATE), UPLOAD_AGREEMENT);
    ids.set(u.key, r.id);
    made.uploads++;
  }
  // Versions, oldest first, each found by its import id before it is made.
  for (const v of going) {
    const [f] = await sql<{ id: string }[]>`select gv.id from studio.group_versions gv join studio.group_items gi on gi.id = gv.item_id join studio.group_boards gb on gb.id = gi.board_id
      where gb.group_key = ${GROUP} and gv.recipe->'imported'->>'id' = ${v.key}`;
    if (f) { ids.set(v.key, Number(f.id)); made.skipped_existing++; continue; }
    if (v.code) {
      const bytes = readFileSync(v.image);
      if (createHash('sha256').update(bytes).digest('hex') !== v.code.sha256) throw new Error(`${v.key}: the picture is not the one recorded`);
      const image = await F.saveVersionImage(GROUP, bytes);
      const r = await S.addVersion(W, GROUP, {
        itemId: itemIds.get(`${v.board!.title}/${v.job}`)!, runId: null, parentId: null, source: 'code', image,
        recipe: { ...codeRecipeFor(v, commit), stored: { sha256: image.sha256, note: 're-encoded on the way in, metadata dropped; output.sha256 is the file as the script drew it' } },
        costUsd: 0, directedBy: LEAD, agentId: null, agentName: AGENT, refs: [], answers: [],
      });
      ids.set(v.key, r.id);
      made.versions++;
      continue;
    }
    const image = await F.saveVersionImage(GROUP, readFileSync(v.image));
    const recipe = recipeFor(v, ids, commit);
    const r = await S.addVersion(W, GROUP, {
      itemId: itemIds.get(`${v.board!.title}/${v.job}`)!, runId: runs.get(v.pass)!, parentId: v.parent ? ids.get(v.parent)! : null, source: 'model', image,
      recipe: { ...recipe, stored: { sha256: image.sha256, note: 're-encoded on the way in, metadata dropped; output.sha256 is the file as the model returned it' } },
      costUsd: v.call!.cost_usd, directedBy: LEAD, agentId: null, agentName: AGENT,
      refs: v.refs.map((x) => ({ kind: x.kind, id: ids.get(x.key)!, what: (x.crop ? `${x.what} (its 16:9 crop, ${path.basename(x.file)})` : x.what).slice(0, 300) })),
      answers: [],
    });
    ids.set(v.key, r.id);
    made.versions++;
  }
  // The paid calls of Versions left out, so each Run's cost is its ledger's.
  for (const v of left) {
    if (!v.call || !(v.call.cost_usd > 0)) continue;
    const what = `${v.key}: left out of the import (${v.reasons[0]})`.slice(0, 300);
    const run = runs.get(v.pass)!;
    const [f] = await sql`select id from studio.group_run_calls where run_id = ${run} and what = ${what}`;
    if (f) { made.skipped_existing++; continue; }
    await S.recordCall(W, GROUP, run, v.call.cost_usd, what, null, AGENT);
    made.calls++;
  }
  // Picks: only those Nate confirms, from --picks: { "<job>": "<pass>/<id>" }.
  if (arg('picks')) {
    const picks = JSON.parse(readFileSync(arg('picks')!, 'utf8')) as Record<string, string>;
    for (const key of Object.values(picks)) {
      const id = ids.get(key);
      if (!id) { console.log(`pick ${key}: not imported, not picked`); continue; }
      const [cur] = await sql<{ version_id: string }[]>`select cp.version_id from studio.group_current_picks cp join studio.group_versions gv on gv.item_id = cp.item_id where gv.id = ${id}`;
      if (cur && Number(cur.version_id) === id) { made.skipped_existing++; continue; }
      await S.pickVersion(W, GROUP, id, LEAD);
      made.picks++;
    }
  }
  await sql.end({ timeout: 2 }).catch(() => {});
  return made;
}

if (process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join('scripts', 'studio', 'import-to-group.ts'))) {
  main().catch((e) => { console.error('IMPORT FAILED:', (e as Error).message); process.exit(1); });
}
