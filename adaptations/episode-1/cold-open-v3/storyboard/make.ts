/**
 * DRAFT. Runs plan.json for the first storyboard pass of the Episode 1 cold open (draft 3, 2026-11-30), one picture per
 * job, through the shared closed-model route (scripts/lib/batch-model.ts: the Vercel AI Gateway, OpenAI pinned, no prompt
 * training, the endpoint list read before every call). GPT Image 2.5 Sunburst (OpenAI), a closed model, as in Fifteen
 * Days v2. Written by the coding agent (Claude, a closed model by Anthropic), 2026-11-30.
 *
 * DRY RUN by default: prints each job, its references and the cost, and sends nothing. --go sends.
 *   npx tsx --env-file-if-exists=.env.local adaptations/episode-1/cold-open-v3/storyboard/make.ts --round=1
 *   npx tsx --env-file-if-exists=.env.local adaptations/episode-1/cold-open-v3/storyboard/make.ts --round=1 --go
 *   … --ids=F05,F06 --tag=g2 --go          (another take of named jobs)
 *
 * The owner's picks are in picks.json ({ "<job id>": "<take tag>" }). A job whose reference is another job's picture
 * runs only when that job is picked (P-B may use P-A's latest take, marked provisional in the plan). Frames and plates
 * are cropped to the middle 1536 x 864; designs are kept whole. Pictures go to images-out/ep1-cold-open-v3/ (gitignored);
 * each gets a recipe here in recipes/, labelled DRAFT and "closed model"; each call's reported cost goes to ledger.json
 * (the shape of the Fifteen Days ledgers). Stops before any call that could take ledger.json past its cap.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { CLOSED_IMAGE_MODELS, closedImage, type ClosedRef } from '../../../../scripts/lib/batch-model';

const MODEL = 'gpt-image-2.5-sunburst' as const;
const SELF = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(SELF, '../../../..');
const EXPECTED_USD = 0.055; // what a call is expected to cost (Fifteen Days v2: $0.019 to $0.054, mean $0.041; high quality here)
const WORST_USD = CLOSED_IMAGE_MODELS[MODEL].worstUsd; // reserved before each call ($0.08)

const arg = (k: string) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const GO = process.argv.includes('--go');
const TAG = arg('tag') || 'g1';
// Another pass's folder (its plan.json, picks.json, ledger.json and recipes/), relative to the repository; this pass's by
// default. A plan may name its own pictures folder (images_out) and a new ledger's cap (cap_usd).
const PASS = arg('pass');
const HERE = PASS ? path.resolve(ROOT, PASS) : SELF;
if (!existsSync(path.join(HERE, 'plan.json'))) { console.log(`No plan.json in ${HERE}. Nothing done.`); process.exit(2); }
const ROUND = arg('round');
const IDS = arg('ids')?.split(',');
if (!ROUND && !IDS) { console.log('Usage: --round=1|2 or --ids=a,b [--tag=g1] [--go]. Nothing done.'); process.exit(2); }

type Ref = { file?: string; job?: string; take?: string; what: string; provisional?: boolean };
type Job = { id: string; frame: number | null; stage: string; round: number; crop: string | null; refs: Ref[]; prompt: string; lettering?: string | null; book?: string[]; notes?: string | null; assist: string;
  /** A take with its own prompt or references (owner's notes of 2026-11-30: two options of one design, or an edit of an earlier take). */
  takes?: Record<string, { prompt?: string; refs?: Ref[] }> };
const plan0 = JSON.parse(readFileSync(path.join(HERE, 'plan.json'), 'utf8')) as { jobs: Job[]; images_out?: string; cap_usd?: number; about?: string };
const OUT = path.join(ROOT, plan0.images_out ?? 'images-out/ep1-cold-open-v3');
const CAP_USD = plan0.cap_usd ?? 5;
// This run's take: its own prompt and references where the plan gives them for this tag.
const plan = { jobs: plan0.jobs.map((j) => { const t = j.takes?.[TAG]; return t ? { ...j, prompt: t.prompt ?? j.prompt, refs: t.refs ?? j.refs } : j; }) };
const picksFile = path.join(HERE, 'picks.json');
const picks: Record<string, string> = existsSync(picksFile) ? JSON.parse(readFileSync(picksFile, 'utf8')).picks ?? {} : {};
const ledgerFile = path.join(HERE, 'ledger.json');
type Ledger = { about: string; cap_usd: number; spent_usd: number; calls: { id: string; endpoint: string; cost_usd: number; at: string; request_id: string | null }[] };
const ledger: Ledger = existsSync(ledgerFile) ? JSON.parse(readFileSync(ledgerFile, 'utf8'))
  : { about: `DRAFT. Every model call of this pass (${path.relative(ROOT, HERE)}) and its reported cost (coding agent, ${new Date().toISOString().slice(0, 10)}).`, cap_usd: CAP_USD, spent_usd: 0, calls: [] };
const saveLedger = () => { ledger.spent_usd = Number(ledger.calls.reduce((n, c) => n + c.cost_usd, 0).toFixed(6)); writeFileSync(ledgerFile, JSON.stringify(ledger, null, 1) + '\n'); };

const rawPath = (id: string, tag: string) => path.join(OUT, 'raw', `${id}-${tag}.png`);
const framePath = (id: string, tag: string) => path.join(OUT, 'frames', `${id}-${tag}.png`);
/** The picture a job hands on as a reference: its cropped frame where it has one, else its raw picture. */
const madePath = (j: Job, tag: string) => (j.crop ? framePath(j.id, tag) : rawPath(j.id, tag));
const latestTag = (id: string) => ['g9', 'g8', 'g7', 'g6', 'g5', 'g4', 'g3', 'g2', 'g1'].find((t) => existsSync(rawPath(id, t))) ?? null;
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const byId = new Map(plan.jobs.map((j) => [j.id, j]));

/** The files a job sends, in order, or why it must wait. A job made in this same run counts once it exists. */
function resolve(j: Job): { files: string[]; wait: string | null } {
  const files: string[] = [];
  for (const r of j.refs) {
    if (r.file) { const f = path.join(ROOT, r.file); if (!existsSync(f)) return { files, wait: `reference file missing: ${r.file}` }; files.push(f); continue; }
    const dep = byId.get(r.job!)!;
    // A named take; else the owner's pick; else, if provisional, the take this run is making (wait for it) or the newest.
    const making = r.provisional && inRun.has(dep.id);
    const tag = r.take ?? picks[dep.id] ?? (r.provisional ? (making ? (existsSync(rawPath(dep.id, TAG)) ? TAG : null) : latestTag(dep.id)) : null);
    if (!tag) return { files, wait: making ? `waits for ${dep.id} take ${TAG}, made in this run` : `waits for ${r.provisional ? 'a take of' : "the owner's pick of"} ${dep.id}` };
    const f = madePath(dep, tag);
    if (!existsSync(f)) return { files, wait: `${dep.id} take ${tag} is not on this machine (${path.relative(ROOT, f)})` };
    files.push(f);
  }
  return { files, wait: null };
}

const jobs = plan.jobs.filter((j) => (IDS ? IDS.includes(j.id) : String(j.round) === ROUND));
const missing = IDS?.filter((i) => !byId.has(i)) ?? [];
if (missing.length) { console.log('No such job:', missing.join(', '), '. Nothing done.'); process.exit(2); }
const toMake = jobs.filter((j) => !existsSync(rawPath(j.id, TAG)));
const inRun = new Set(toMake.map((j) => j.id));
console.log(`${GO ? 'SENDING' : 'DRY RUN (nothing sent; add --go to send)'} · ${jobs.length} jobs · take ${TAG} · ledger $${ledger.spent_usd.toFixed(4)} of $${ledger.cap_usd}`);
for (const j of jobs) {
  const r = resolve(j);
  const already = existsSync(rawPath(j.id, TAG));
  console.log(`  ${j.id.padEnd(13)} ${j.stage.padEnd(6)} refs ${j.refs.length} · ${already ? 'made already' : r.wait ? r.wait.toUpperCase() : 'ready'} · ${j.prompt.length} chars`);
}
console.log(`  to make: ${toMake.length} · expected about $${(toMake.length * EXPECTED_USD).toFixed(2)}, at most $${(toMake.length * WORST_USD).toFixed(2)} (reserve $${WORST_USD} a call)`);
if (!GO) process.exit(0);
if (!process.env.AI_GATEWAY_API_KEY) { console.log('No AI_GATEWAY_API_KEY in the environment. Nothing sent.'); process.exit(2); }

mkdirSync(path.join(OUT, 'raw'), { recursive: true });
mkdirSync(path.join(OUT, 'frames'), { recursive: true });
mkdirSync(path.join(HERE, 'recipes'), { recursive: true });

let reserved = 0;
async function make(j: Job): Promise<'made' | 'waits' | 'failed' | 'cap'> {
  const r = resolve(j);
  if (r.wait) { console.log(`${j.id}: ${r.wait}`); return 'waits'; }
  if (ledger.spent_usd + reserved + WORST_USD > ledger.cap_usd) { console.log(`${j.id}: SKIPPED, the $${ledger.cap_usd} cap`); return 'cap'; }
  reserved += WORST_USD; // held for calls in flight until their real cost is known
  const refs: ClosedRef[] = r.files.map((f) => ({ bytes: readFileSync(f), contentType: /\.jpe?g$/i.test(f) ? 'image/jpeg' : 'image/png' }));
  const t0 = Date.now();
  try {
    const out = await closedImage(MODEL, j.prompt, refs.length ? refs : null, { aspect: '16:9' });
    const raw = rawPath(j.id, TAG);
    writeFileSync(raw, out.bytes);
    let frame: { file: string; sha256: string; crop: string } | null = null;
    if (j.crop) {
      const meta = await sharp(out.bytes).metadata();
      const w = meta.width!, h = Math.round((w * 9) / 16), top = Math.max(0, Math.round((meta.height! - h) / 2));
      const buf = await sharp(out.bytes).extract({ left: 0, top, width: w, height: Math.min(h, meta.height!) }).png().toBuffer();
      writeFileSync(framePath(j.id, TAG), buf);
      frame = { file: path.relative(ROOT, framePath(j.id, TAG)), sha256: sha(buf), crop: `middle ${w}x${h} of ${meta.width}x${meta.height} (top ${top})` };
    }
    ledger.calls.push({ id: `${j.id}-${TAG}`, endpoint: `ai-gateway ${CLOSED_IMAGE_MODELS[MODEL].slug} (closed model)`, cost_usd: out.costUsd, at: new Date().toISOString(), request_id: out.requestId });
    saveLedger();
    const recipe = {
      draft: true, label: 'DRAFT · closed model', closed_model: true,
      model: { id: MODEL, name: 'GPT Image 2.5 Sunburst', maker: 'OpenAI', endpoint: CLOSED_IMAGE_MODELS[MODEL].slug, weights: 'not published' },
      route: 'Vercel AI Gateway through scripts/lib/batch-model.ts (AI_GATEWAY_API_KEY)',
      date: new Date().toISOString(), purpose: 'Episode 1 cold open, draft 3: first storyboard pass, for the owner\'s review; not on the site',
      job: j.id, frame: j.frame, stage: j.stage, take: TAG, prompt: j.prompt, assist: j.assist,
      references: r.files.map((f, i) => ({ file: path.relative(ROOT, f), sha256: sha(refs[i].bytes), what: j.refs[i].what })),
      settings: out.settings, request_id: out.requestId, response_meta: out.meta, cost_usd: out.costUsd,
      output: { file: path.relative(ROOT, raw), sha256: sha(out.bytes), bytes: out.bytes.length }, frame_file: frame,
      lettering: j.lettering ?? null, book: j.book ?? [], notes: j.notes ?? null, ms: Date.now() - t0,
    };
    writeFileSync(path.join(HERE, 'recipes', `${j.id}-${TAG}.recipe.json`), JSON.stringify(recipe, null, 1) + '\n');
    console.log(`${j.id}: made · $${out.costUsd.toFixed(4)} · ${Math.round((Date.now() - t0) / 1000)} s`);
    return 'made';
  } catch (e) {
    console.log(`${j.id}: FAILED ${(e as Error).message.slice(0, 300)}`);
    return 'failed';
  } finally {
    reserved -= WORST_USD;
  }
}

// Waves: everything ready goes at once (three at a time); a job waiting on a picture made in this run goes next wave.
let left = toMake;
for (let wave = 1; left.length; wave++) {
  const ready = left.filter((j) => !resolve(j).wait);
  if (!ready.length) { for (const j of left) console.log(`${j.id}: ${resolve(j).wait}`); break; }
  for (let i = 0; i < ready.length; i += 3) await Promise.all(ready.slice(i, i + 3).map(make));
  left = left.filter((j) => !ready.includes(j));
}
saveLedger();
console.log(`ledger: $${ledger.spent_usd.toFixed(4)} of $${ledger.cap_usd}`);
