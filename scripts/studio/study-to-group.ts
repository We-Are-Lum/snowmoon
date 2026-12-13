/**
 * Puts a pass's pictures into a working group with the person's agent key, through the site's own agent tools on /mcp:
 * the Scene or Study (group_add_board), its Shots or Designs (group_add_item), then each picture as the next Version
 * (group_add_version, built by add-to-group.ts). Studio kit; coding agent (Claude, Anthropic), 2026-12-12.
 *
 * DRY RUN by default. --go sends, with SNOWMOON_AGENT_KEY in the environment (never typed into a chat, never printed).
 *   npx tsx --env-file=<file with SNOWMOON_AGENT_KEY> scripts/studio/study-to-group.ts --pass=<folder> [--go]
 *
 * Reads <pass>/group.json: { group, run, board: { kind, title }, items: [label…], versions: [{ item, job, version, refs }] },
 * where a ref is { kind, id, what } or { kind: "version", of: <item label>, what } for a Version added earlier in this
 * same list. Writes what it made to <pass>/group-added.json after every step, so a second run carries on where the
 * first stopped and never adds a picture twice: a Design that already has a Version this file doesn't know of stops it.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { callTool, versionArgs, type GroupRef } from './add-to-group';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
type Ref = { kind: 'version' | 'upload' | 'sheet'; id?: number | string; of?: string; what: string };
type Plan = { group: string; run: number; board: { kind: 'scene' | 'study'; title: string }; items: string[]; versions: { item: string; job: string; version: string; refs: Ref[] }[] };
type Added = { board?: number; items: Record<string, number>; versions: Record<string, { version: number; n: number; from: string; sent: unknown }> };
type Board = { id: number; kind: string; title: string; items: { id: number; label: string; versions: number }[] };

const arg = (k: string) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };

async function main() {
  const GO = process.argv.includes('--go');
  const PASS = arg('pass');
  if (!PASS) { console.log('Usage: --pass=<folder> [--go]. Nothing done.'); process.exit(2); }
  const dir = path.join(ROOT, PASS);
  const plan = JSON.parse(readFileSync(path.join(dir, 'group.json'), 'utf8')) as Plan;
  const stateFile = path.join(dir, 'group-added.json');
  const added: Added = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : { items: {}, versions: {} };
  const save = () => writeFileSync(stateFile, JSON.stringify(added, null, 1) + '\n');
  const missing = plan.versions.filter((v) => !plan.items.includes(v.item));
  if (missing.length) { console.log(`Not in items: ${missing.map((v) => v.item).join(', ')}. Nothing done.`); process.exit(2); }
  for (const v of plan.versions) for (const r of v.refs) if (r.of && !plan.versions.slice(0, plan.versions.indexOf(v)).some((w) => w.item === r.of)) {
    console.log(`${v.item}: its reference to ${r.of} comes before ${r.of} is added. Nothing done.`); process.exit(2);
  }
  console.log(`${GO ? 'SENDING' : 'DRY RUN (nothing sent; add --go)'} · ${plan.group} · ${plan.board.kind} "${plan.board.title}" · ${plan.items.length} items · ${plan.versions.length} Versions under Run ${plan.run}`);
  if (!GO) {
    for (const v of plan.versions) {
      const refs = v.refs.map((r) => (r.of ? { kind: r.kind, id: -1, what: r.what } : { kind: r.kind, id: r.id!, what: r.what })) as GroupRef[];
      const { sent, cost } = await versionArgs(PASS, v.job, v.version, plan.group, 0, plan.run, refs);
      console.log(`  ${v.item} ← ${v.job} ${v.version} · ${(sent as { format: string }).format} ${(sent as { bytes: number }).bytes} bytes · $${cost} · ${v.refs.map((r) => r.of ? `version of ${r.of}` : `${r.kind} ${r.id}`).join(', ')}`);
    }
    return;
  }

  const read = async () => ((await callTool('group_read_notes', { group: plan.group })) as { boards: Board[] }).boards;
  let boards = await read();
  let board = boards.find((b) => b.kind === plan.board.kind && b.title === plan.board.title);
  if (!board) {
    const r = await callTool('group_add_board', { group: plan.group, kind: plan.board.kind, title: plan.board.title });
    added.board = Number(r.board); save(); console.log(`${plan.board.kind} "${plan.board.title}": added, ${added.board}`);
  } else { added.board = board.id; save(); console.log(`${plan.board.kind} "${plan.board.title}": there already, ${board.id}`); }
  boards = await read(); board = boards.find((b) => b.id === added.board)!;
  for (const label of plan.items) {
    const have = board.items.find((i) => i.label === label);
    if (have) { added.items[label] = have.id; continue; }
    const r = await callTool('group_add_item', { group: plan.group, board: added.board, label });
    added.items[label] = Number(r.item); save(); console.log(`  ${label}: added, ${added.items[label]}`);
  }
  save();
  boards = await read(); board = boards.find((b) => b.id === added.board)!;
  for (const v of plan.versions) {
    if (added.versions[v.item]) { console.log(`  ${v.item}: already added (version ${added.versions[v.item].version})`); continue; }
    const now = board.items.find((i) => i.label === v.item)!;
    if (now.versions > 0) { console.log(`  ${v.item} already has ${now.versions} Version(s) this run didn't add. Stopped.`); process.exit(1); }
    const refs = v.refs.map((r) => ({ kind: r.kind, id: r.of ? added.versions[r.of].version : r.id!, what: r.what })) as GroupRef[];
    const { args, sent } = await versionArgs(PASS, v.job, v.version, plan.group, added.items[v.item], plan.run, refs);
    const r = await callTool('group_add_version', args);
    added.versions[v.item] = { version: Number(r.version), n: Number(r.n), from: `${v.job} ${v.version}`, sent }; save();
    console.log(`  ${v.item}: Version ${r.label} (version ${r.version})`);
  }
  console.log('done');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
