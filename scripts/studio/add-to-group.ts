/**
 * Adds a picture the studio kit made (run.ts) to a working group as the next Version of a Shot or Design, through the
 * site's own agent tool (group_add_version on /mcp), so the picture never passes through a chat. Studio kit; coding agent
 * (Claude, Anthropic), 2026-12-12, for the ep1 Study "Items and tech".
 *
 * DRY RUN by default: checks the picture against its recipe, builds the Version's recipe and prints what would be sent.
 * --go sends it, with the person's agent key from the environment (SNOWMOON_AGENT_KEY, a personal key "sk1_…" made on
 * /you → Agents; never typed into a chat, never printed).
 *   npx tsx --env-file=<file with SNOWMOON_AGENT_KEY> scripts/studio/add-to-group.ts --pass=<folder> --id=<job> \
 *     --version=v1 --group=ep1 --item=<Design or Shot id> --run=<Run id> --refs='<JSON: the group refs, Picture 1 first>' [--go]
 *
 * --refs gives each reference picture of the kit's recipe, in the same order, as the group knows it:
 * [{"kind":"version","id":151,"what":"…"}, {"kind":"upload","id":7,"what":"…"}]. The count must match the recipe.
 * The picture is sent as made (PNG) when it fits the tool's 3 MB; otherwise as lossless WebP (the same pixels), and the
 * recipe says so, with both sha256.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MAX = 2_900_000;
const arg = (k: string) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const need = (k: string) => { const v = arg(k); if (!v) { console.log(`Missing --${k}. Nothing sent.`); process.exit(2); } return v; };

type KitRecipe = {
  model: { id: string; maker: string; endpoint: string }; model_sent: string; model_version: string; response_model: string | null;
  seed: null; rerun: string; seed_basis: string; route: string; date: string; job: string; version: string; prompt: string;
  references: { file: string; sha256: string; what: string }[]; settings: Record<string, unknown>; request_id: string | null;
  cost_usd: number; output: { file: string; sha256: string; bytes: number }; notes?: string | null; purpose?: string | null;
};
export type GroupRef = { kind: 'version' | 'upload' | 'sheet'; id: number | string; what: string };

/** One call of a site agent tool on /mcp with the person's agent key; the tool's answer, or throws with the refusal. */
export async function callTool(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const key = process.env.SNOWMOON_AGENT_KEY;
  if (!key || !/^sk1_[A-Za-z0-9_-]{20,80}$/.test(key)) throw new Error('No agent key (SNOWMOON_AGENT_KEY) in the environment');
  const site = process.env.SNOWMOON_URL ?? 'https://snowmoon.party';
  const res = await fetch(`${site}/mcp`, {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    signal: AbortSignal.timeout(180_000),
  });
  const body = await res.json().catch(() => null) as { result?: { isError?: boolean; content?: { text: string }[] }; error?: { message: string } } | null;
  const text = body?.result?.content?.[0]?.text ?? body?.error?.message ?? `HTTP ${res.status}`;
  if (!res.ok || body?.result?.isError || body?.error) throw new Error(`${name} refused: ${text.slice(0, 500)}`);
  try { return JSON.parse(text) as Record<string, unknown>; } catch { return { text }; }
}

/** The group_add_version arguments for a picture the kit made: the picture as made (or lossless WebP), its recipe, its refs. */
export async function versionArgs(pass: string, id: string, v: string, group: string, item: number, run: number, refs: GroupRef[]) {
  const recipeFile = path.join(ROOT, pass, 'recipes', `${id}-${v}.recipe.json`);
  if (!existsSync(recipeFile)) throw new Error(`No recipe ${path.relative(ROOT, recipeFile)}`);
  const k = JSON.parse(readFileSync(recipeFile, 'utf8')) as KitRecipe;
  if (refs.length !== k.references.length) throw new Error(`${id}: ${refs.length} refs given, the recipe used ${k.references.length}`);
  const raw = readFileSync(path.join(ROOT, k.output.file));
  if (sha(raw) !== k.output.sha256) throw new Error(`${id}: the picture's sha256 doesn't match its recipe`);
  let bytes = raw, sent: Record<string, unknown> = { format: 'png', as_made: true, sha256: k.output.sha256, bytes: raw.length };
  if (raw.length > MAX) {
    bytes = await sharp(raw).webp({ lossless: true }).toBuffer();
    sent = { format: 'webp', lossless: true, from_png_sha256: k.output.sha256, sha256: sha(bytes), bytes: bytes.length, why: 'the PNG is over the tool\'s 3 MB; lossless WebP keeps the same pixels' };
    if (bytes.length > MAX) throw new Error(`${id}: even lossless WebP is ${bytes.length} bytes`);
  }
  const recipe = {
    draft: true, label: 'DRAFT · closed model',
    model: `${k.model.endpoint}`, maker: k.model.maker, closed_model: true,
    model_sent: k.model_sent, model_version: k.model_version, response_model: k.response_model,
    seed: null, rerun: k.rerun, seed_basis: k.seed_basis,
    route: k.route, settings: k.settings, prompt: k.prompt,
    references: k.references.map((r, i) => ({ n: i + 1, kind: refs[i].kind, id: refs[i].id, what: refs[i].what, file: r.file, sha256: r.sha256 })),
    request_id: k.request_id, cost_usd: k.cost_usd, made_at: k.date, output: k.output, sent,
    notes: k.notes ?? null, purpose: k.purpose ?? null, why: (k as { why?: string | null }).why ?? null,
    source: { pass, job: k.job, version: k.version, recipe_file: path.relative(ROOT, recipeFile) },
    added: { on: new Date().toISOString(), by: 'Claude (Anthropic), agent of @naaate', via: 'scripts/studio/add-to-group.ts (group_add_version on /mcp)' },
  };
  return { args: { group, item, run, source: 'model', image_base64: bytes.toString('base64'), recipe, cost_usd: k.cost_usd, refs }, sent, cost: k.cost_usd };
}

async function main() {
  const GO = process.argv.includes('--go');
  const PASS = need('pass'), ID = need('id'), V = arg('version') ?? 'v1', GROUP = need('group');
  const ITEM = Number(need('item')), RUN = Number(need('run'));
  const refs = JSON.parse(arg('refs') ?? '[]') as GroupRef[];
  const { args, sent, cost } = await versionArgs(PASS, ID, V, GROUP, ITEM, RUN, refs).catch((e: Error) => { console.log(`${e.message}. Nothing sent.`); process.exit(2); });
  console.log(`${GO ? 'SENDING' : 'DRY RUN'} · ${ID} ${V} → ${GROUP} item ${ITEM}, Run ${RUN} · ${sent.format} ${sent.bytes} bytes · $${cost} · ${refs.length} refs · recipe ${JSON.stringify(args.recipe).length} chars`);
  for (const r of args.recipe.references) console.log(`  Picture ${r.n}: ${r.kind} ${r.id} · ${r.what}`);
  if (!GO) return;
  try { console.log(`ADDED: ${JSON.stringify(await callTool('group_add_version', args))}`); }
  catch (e) { console.log(`REFUSED: ${(e as Error).message}`); process.exit(1); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
