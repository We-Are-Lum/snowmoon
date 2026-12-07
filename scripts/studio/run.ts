/**
 * The studio runner: makes a pass's pictures, one per job, through the one route for batch model calls
 * (scripts/lib/batch-model.ts: the Vercel AI Gateway, the provider pinned, no prompt training). Studio kit, phase 0 of
 * docs/proposals/working-groups-studio.md; grown from the Episode 1 storyboard runner. Coding agent (Claude, Anthropic),
 * 2026-12-03.
 *
 * DRY RUN by default: lists each job, its references and the cost, and sends nothing. --go sends.
 *   npx tsx --env-file-if-exists=.env.local scripts/studio/run.ts --pass=<folder> --ids=A,B [--version=v2] [--go]
 *   npx tsx --env-file-if-exists=.env.local scripts/studio/run.ts --pass=<folder> --round=1 --go
 *
 * A pass is a folder: plan.json (jobs), picks.json (optional: { picks: { <job>: <version> } }), ledger.json (created
 * with the plan's cap_usd), recipes/ (written here). Pictures go to the plan's images_out (git-ignored), under raw/,
 * kept WHOLE (Nate, 2 December: "we don't need to crop things. Show full picture always"); a job may still ask for a
 * 16:9 crop (`crop: '16:9'`), written beside it under frames/.
 *
 * Nothing is deleted: every change is a new version (--version=v2, v3…; the storyboard passes called them g1, g2…), and a
 * job's `versions` (or the older `takes`) give a version its own prompt and references.
 * References: { file } (a path in the repository), or { job, version } (another job's picture; without a version, the
 * picked one; with `provisional`, the one this run is making, or the newest).
 * The ledger (scripts/studio/ledger.ts) holds the worst case for every call in flight and refuses a call that could pass
 * the cap, across runs, and refuses a picture that is already made or that another run is making. The runner never
 * writes over a picture or a recipe (writeNew).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { CLOSED_IMAGE_MODELS, closedImage, type ClosedImageModel, type ClosedRef } from '../lib/batch-model';
import { Ledger } from './ledger';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** What a call is expected to cost: the Episode 1 storyboard session's mean, $22.48 over 358 calls (high quality, up to 5 references). */
export const EXPECTED_USD = 0.063;

export type Ref = { file?: string; job?: string; version?: string; take?: string; what: string; provisional?: boolean };
export type Job = {
  id: string; stage?: string; round?: number; crop?: string | null; refs: Ref[]; prompt: string; assist?: string;
  notes?: string | null; book?: string[]; lettering?: string | null; frame?: number | null; draft?: boolean; invented?: boolean;
  versions?: Record<string, { prompt?: string; refs?: Ref[]; why?: string }>;
  takes?: Record<string, { prompt?: string; refs?: Ref[]; why?: string }>;
};
export type Plan = { about?: string; model?: string; images_out?: string; cap_usd?: number; purpose?: string; jobs: Job[] };

const arg = (k: string) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

/**
 * Writes a new file and never writes over one: if `file` exists (another run made it first), the bytes are kept beside
 * it as <name>.dup-<time>-<pid><ext>, since they were paid for, and that path is returned. Nothing is deleted.
 */
export function writeNew(file: string, data: string | Buffer): string {
  try { writeFileSync(file, data, { flag: 'wx' }); return file; } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
    const ext = path.extname(file), base = ext ? file.slice(0, -ext.length) : file;
    const dup = `${base}.dup-${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}${ext}`;
    writeFileSync(dup, data, { flag: 'wx' });
    return dup;
  }
}

/** The job as this version makes it: its own prompt and references where the plan gives them. */
export function forVersion(j: Job, v: string): Job & { why?: string } {
  const o = j.versions?.[v] ?? j.takes?.[v];
  return o ? { ...j, prompt: o.prompt ?? j.prompt, refs: o.refs ?? j.refs, why: o.why } : j;
}

/** What a recipe says when its model takes no seed (Nate, 2026-12-06), word for word; the site's group recipes use the same. */
export const CLOSE_MATCH = 'a re-run gives a close match, not the same picture';
type SeedFacts = { slug: string; takesSeed: boolean | null; seedSource: string };

/**
 * The model's exact version and how close a re-run gets, recorded with every picture the kit makes (Nate, 2026-12-06):
 * the exact model name sent, the version as that name with the date of the call, the model the response names (if it
 * names one), and the seed or the close-match line, which follows from whether the model takes a seed. A model whose
 * seed behaviour isn't recorded, or one that takes a seed (the kit sends none yet), is refused: its recipe couldn't be
 * complete.
 */
export function versionFacts(M: SeedFacts, at: Date, responseModel: string | null = null) {
  if (M.takesSeed === null) return { refuse: `whether ${M.slug} takes a seed isn't recorded (${M.seedSource}); the kit won't run it until it is` } as const;
  if (M.takesSeed) return { refuse: `${M.slug} takes a seed, and the kit doesn't send one yet` } as const;
  return {
    model_sent: M.slug,
    model_version: `${M.slug}, as sent on ${at.toISOString().slice(0, 10)}`,
    response_model: responseModel,
    seed: null,
    rerun: CLOSE_MATCH,
    seed_basis: M.seedSource,
  } as const;
}

async function main() {
  const GO = process.argv.includes('--go');
  const V = arg('version') || arg('tag') || 'v1';
  const PASS = arg('pass');
  if (!PASS) { console.log('Usage: --pass=<folder> (--ids=a,b | --round=1) [--version=v1] [--model=…] [--go]. Nothing done.'); process.exit(2); }
  const HERE = path.resolve(ROOT, PASS);
  if (!existsSync(path.join(HERE, 'plan.json'))) { console.log(`No plan.json in ${HERE}. Nothing done.`); process.exit(2); }
  const ROUND = arg('round'), IDS = arg('ids')?.split(',');
  if (!ROUND && !IDS) { console.log('Say which jobs: --ids=a,b or --round=1. Nothing done.'); process.exit(2); }

  const plan0 = JSON.parse(readFileSync(path.join(HERE, 'plan.json'), 'utf8')) as Plan;
  const MODEL = (arg('model') ?? plan0.model ?? 'gpt-image-2.5-sunburst') as ClosedImageModel;
  if (!(MODEL in CLOSED_IMAGE_MODELS)) { console.log(`Unknown model ${MODEL}. Nothing done.`); process.exit(2); }
  const M = CLOSED_IMAGE_MODELS[MODEL];
  const facts0 = versionFacts(M, new Date());
  if ('refuse' in facts0) { console.log(`${facts0.refuse}. Nothing done.`); process.exit(2); }
  const OUT = path.resolve(ROOT, plan0.images_out ?? path.join('images-out', path.basename(HERE)));
  const jobsAll = plan0.jobs.map((j) => forVersion(j, V));
  const byId = new Map(jobsAll.map((j) => [j.id, j]));
  const picksFile = path.join(HERE, 'picks.json');
  const picks: Record<string, string> = existsSync(picksFile) ? JSON.parse(readFileSync(picksFile, 'utf8')).picks ?? {} : {};
  const ledger = new Ledger(path.join(HERE, 'ledger.json'), () => ({
    about: `DRAFT. Every model call of this pass (${path.relative(ROOT, HERE)}) and its reported cost (studio kit, ${new Date().toISOString().slice(0, 10)}).`,
    cap_usd: plan0.cap_usd ?? 5, spent_usd: 0, calls: [], reservations: [],
  }));

  const rawPath = (id: string, v: string) => path.join(OUT, 'raw', `${id}-${v}.png`);
  const framePath = (id: string, v: string) => path.join(OUT, 'frames', `${id}-${v}.png`);
  const madePath = (j: Job, v: string) => (j.crop && existsSync(framePath(j.id, v)) ? framePath(j.id, v) : rawPath(j.id, v));
  const newest = (id: string) => {
    const dir = path.join(OUT, 'raw'); if (!existsSync(dir)) return null;
    const vs = readdirSync(dir).filter((f) => f.startsWith(`${id}-`) && f.endsWith('.png')).map((f) => f.slice(id.length + 1, -4))
      .filter((v) => /^[a-z]\d+$/.test(v)).sort((a, b) => Number(b.slice(1)) - Number(a.slice(1)));
    return vs[0] ?? null;
  };

  const jobs = jobsAll.filter((j) => (IDS ? IDS.includes(j.id) : String(j.round) === ROUND));
  const missing = IDS?.filter((i) => !byId.has(i)) ?? [];
  if (missing.length) { console.log('No such job:', missing.join(', '), '. Nothing done.'); process.exit(2); }
  const toMake = jobs.filter((j) => !existsSync(rawPath(j.id, V)));
  const inRun = new Set(toMake.map((j) => j.id));

  /** The files a job sends, in order, or why it must wait. A job made in this same run counts once it exists. */
  function resolve(j: Job): { files: string[]; wait: string | null } {
    const files: string[] = [];
    for (const r of j.refs) {
      if (r.file) { const f = path.resolve(ROOT, r.file); if (!existsSync(f)) return { files, wait: `reference file missing: ${r.file}` }; files.push(f); continue; }
      const dep = byId.get(r.job!);
      if (!dep) return { files, wait: `no job ${r.job} in this plan` };
      const making = r.provisional && inRun.has(dep.id);
      const v = r.version ?? r.take ?? picks[dep.id] ?? (r.provisional ? (making ? (existsSync(rawPath(dep.id, V)) ? V : null) : newest(dep.id)) : null);
      if (!v) return { files, wait: making ? `waits for ${dep.id} ${V}, made in this run` : `waits for ${r.provisional ? 'a version of' : 'the pick of'} ${dep.id}` };
      const f = madePath(dep, v);
      if (!existsSync(f)) return { files, wait: `${dep.id} ${v} is not on this machine (${path.relative(ROOT, f)})` };
      files.push(f);
    }
    return { files, wait: null };
  }

  const l0 = ledger.snapshot();
  console.log(`${GO ? 'SENDING' : 'DRY RUN (nothing sent; add --go to send)'} · ${jobs.length} jobs · version ${V} · ${MODEL} (${M.maker}, closed model) · ledger $${l0.spent_usd.toFixed(4)} of $${l0.cap_usd}`);
  for (const j of jobs) {
    const r = resolve(j), already = existsSync(rawPath(j.id, V));
    console.log(`  ${j.id.padEnd(16)} refs ${j.refs.length} · ${already ? 'made already' : r.wait ? r.wait.toUpperCase() : 'ready'} · ${j.prompt.length} chars`);
  }
  console.log(`  to make: ${toMake.length} · expected about $${(toMake.length * EXPECTED_USD).toFixed(2)}, at most $${(toMake.length * M.worstUsd).toFixed(2)} (held $${M.worstUsd} a call while it runs)`);
  if (!GO) return;
  if (!process.env.AI_GATEWAY_API_KEY) { console.log('No AI_GATEWAY_API_KEY in the environment. Nothing sent.'); process.exit(2); }

  mkdirSync(path.join(OUT, 'raw'), { recursive: true });
  mkdirSync(path.join(HERE, 'recipes'), { recursive: true });

  async function make(j: Job & { why?: string }): Promise<'made' | 'waits' | 'failed' | 'cap'> {
    const r = resolve(j);
    if (r.wait) { console.log(`${j.id}: ${r.wait}`); return 'waits'; }
    const rid = `${j.id}-${V}`;
    const recipeFile = path.join(HERE, 'recipes', `${rid}.recipe.json`);
    if (existsSync(rawPath(j.id, V)) || existsSync(recipeFile)) { console.log(`${j.id}: SKIPPED, ${V} is already made`); return 'waits'; }
    const held = await ledger.reserve(rid, M.worstUsd);
    if (!held.ok) { console.log(`${j.id}: SKIPPED, ${held.why}`); return 'cap'; }
    // Checked again while holding the reservation: another run may have finished this picture since the first check.
    if (existsSync(rawPath(j.id, V)) || existsSync(recipeFile)) { await ledger.settle(rid, null); console.log(`${j.id}: SKIPPED, ${V} was just made by another run`); return 'waits'; }
    const refs: ClosedRef[] = r.files.map((f) => ({ bytes: readFileSync(f), contentType: /\.jpe?g$/i.test(f) ? 'image/jpeg' : 'image/png' }));
    const t0 = Date.now();
    try {
      const out = await closedImage(MODEL, j.prompt, refs.length ? refs : null, { aspect: '16:9' });
      const raw = writeNew(rawPath(j.id, V), out.bytes);
      let frame: { file: string; sha256: string; crop: string } | null = null;
      if (j.crop === '16:9') {
        mkdirSync(path.join(OUT, 'frames'), { recursive: true });
        const meta = await sharp(out.bytes).metadata();
        const w = meta.width!, h = Math.round((w * 9) / 16), top = Math.max(0, Math.round((meta.height! - h) / 2));
        const buf = await sharp(out.bytes).extract({ left: 0, top, width: w, height: Math.min(h, meta.height!) }).png().toBuffer();
        const ff = writeNew(framePath(j.id, V), buf);
        frame = { file: path.relative(ROOT, ff), sha256: sha(buf), crop: `middle ${w}x${h} of ${meta.width}x${meta.height} (top ${top})` };
      }
      await ledger.settle(rid, { id: rid, endpoint: `ai-gateway ${M.slug} (closed model)`, cost_usd: out.costUsd, at: new Date().toISOString(), request_id: out.requestId });
      const facts = versionFacts(M, new Date(), typeof (out.meta as { model?: unknown })?.model === 'string' ? (out.meta as { model: string }).model : null);
      const recipe = {
        draft: true, label: 'DRAFT · closed model', closed_model: true,
        model: { id: MODEL, maker: M.maker, endpoint: M.slug, weights: 'not published' },
        ...('refuse' in facts ? {} : facts),
        route: 'Vercel AI Gateway through scripts/lib/batch-model.ts (AI_GATEWAY_API_KEY)',
        date: new Date().toISOString(), purpose: plan0.purpose ?? plan0.about ?? null,
        job: j.id, version: V, stage: j.stage ?? null, frame: j.frame ?? null, prompt: j.prompt, why: j.why ?? null, assist: j.assist ?? null,
        references: r.files.map((f, i) => ({ file: path.relative(ROOT, f), sha256: sha(refs[i].bytes), what: j.refs[i].what })),
        settings: out.settings, request_id: out.requestId, response_meta: out.meta, cost_usd: out.costUsd,
        output: { file: path.relative(ROOT, raw), sha256: sha(out.bytes), bytes: out.bytes.length }, frame_file: frame,
        lettering: j.lettering ?? null, book: j.book ?? [], notes: j.notes ?? null, ms: Date.now() - t0,
      };
      const rf = writeNew(recipeFile, JSON.stringify(recipe, null, 1) + '\n');
      if (raw !== rawPath(j.id, V) || rf !== recipeFile) console.log(`${j.id}: ANOTHER RUN made ${V} first; this one is kept beside it, nothing written over: ${path.relative(ROOT, raw)}`);
      console.log(`${j.id}: made · $${out.costUsd.toFixed(4)} · ${Math.round((Date.now() - t0) / 1000)} s`);
      return 'made';
    } catch (e) {
      await ledger.settle(rid, null);
      console.log(`${j.id}: FAILED ${(e as Error).message.slice(0, 300)}`);
      return 'failed';
    }
  }

  // Waves: everything ready goes at once (three at a time); a job waiting on a picture made in this run goes next wave.
  let left = toMake;
  while (left.length) {
    const ready = left.filter((j) => !resolve(j).wait);
    if (!ready.length) { for (const j of left) console.log(`${j.id}: ${resolve(j).wait}`); break; }
    for (let i = 0; i < ready.length; i += 3) await Promise.all(ready.slice(i, i + 3).map(make));
    left = left.filter((j) => !ready.includes(j));
  }
  const l = ledger.snapshot();
  console.log(`ledger: $${l.spent_usd.toFixed(4)} of $${l.cap_usd}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
