/**
 * The Ephelion recorder's ready pictures (owner, 2026-11-30): a few pictures of Lord Ephelion that the coding agent's
 * batch script made (scripts/ephelion-profile.ts, branch ephelion-profile; GPT Image 2.5 Sunburst, a closed model by
 * OpenAI, through the Vercel AI Gateway), published by the owner from FID 6786 as HIS pictures: image elements (not
 * sheets), each with its recipe and one 'uses' link to his published sheet "Lord Ephelion, welcoming" (design version
 * deb30fee), so that studio.picture_is_of(version, 'Lord Ephelion') is true for each (supabase/migrations/0054). No
 * passage (no anchor) and not a challenge picture (no params.challenge). The rows mirror what
 * src/app/api/images/publish/route.ts writes for an image; the picture is converted to JPEG (both sha256s kept), as
 * scripts/add-starting-points.ts does.
 *
 * Written by the coding agent (Claude, a closed model by Anthropic), 2026-11-30. DRAFT.
 *
 * The drafts' folder holds the PNGs and ledger.jsonl (one row per picture, written by scripts/ephelion-profile.ts; an
 * id made twice has two rows, and the latest is the one published). Runs ONLY on the owner's machine with his env files:
 *   npx tsx --conditions=react-server --env-file-if-exists=<.env.local> --env-file-if-exists=<.env.storage.local> \
 *     scripts/add-ready-pictures.ts --ids=w2-study-wide,s-onair-medium                                   dry run
 *   … scripts/add-ready-pictures.ts --ids=… --apply --confirm-owner-go --out=<file>.json                 publish
 *
 * --apply refuses the whole run: without --confirm-owner-go; if any id isn't in the ledger; if any file's sha256 isn't
 * its ledger row's; if any row's model isn't a closed model on config/models.json reached through the gateway path
 * (scripts/lib/batch-model.ts), or its settings lack the gateway options or the retention; if any row's reference isn't
 * the sheet's front (its page and its sha256) or, for a row from two references (`refs`), if none of them is; if the
 * sheet isn't a published design of Lord Ephelion; without the
 * site's storage settings. Only the sheet's reference gives a 'uses' link (owner, 2026-11-30: "only give a picture a
 * 'uses' link to a sheet its generation actually used"); every reference is listed in params.references, in order, and
 * @garance's pictures (not on the site) are credited in params.credits, never linked. Idempotent: a picture already published by 6786 with the same original PNG sha256 is skipped.
 * After publishing it runs the read-only check select studio.picture_is_of(v, 'Lord Ephelion') for each picture.
 * Sheet mode (owner, 2026-12-02): --sheet=<ledger id> --sheet-title=<title> --sheet-text=<file> publishes that picture as a
 * NEW SHEET of Lord Ephelion: a fork (makeDesign mode 'fork', remixed_from) of the sheet its face was generated from,
 * its only view the front, the same refusals; skipped when 6786 already has a design whose front came from that PNG.
 * It runs on its own or with --ids, and is checked read-only after apply (published design of Lord Ephelion, forked).
 * Options: --dir=<drafts folder> (default /Users/nathan/ephelion-profile-drafts) --design=<version id> --db=<url>
 * --storage-dir=<dir> (a stand-in for R2; local test database only) --set-role=studio_writer (tests) --name=<byline>.
 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';
import sharp from 'sharp';
import { WORK_ID } from '../src/lib/config';
import { keyFor } from '../src/lib/images/store';
import { CLOSED_IMAGE_MODELS, type ClosedImageModel } from './lib/batch-model';

export const OWNER_FID = 6786;
export const CHARACTER = 'Lord Ephelion';
/** The owner's published sheet "Lord Ephelion, welcoming": the reference of every picture made from 'welcoming'. */
export const WELCOMING_VERSION = 'deb30fee-5adc-4df8-9c0e-f8db12b50467';
export const DRAFTS_DIR = '/Users/nathan/ephelion-profile-drafts';
export const HOST = 'Vercel AI Gateway';
export const PROMPT_CHECK = 'not run: a fixed prompt written for the project by the coding agent';

/** A reference sent with a call: the ledger's words for it (a page URL, or a sentence crediting its maker), its sha256, and what it was used for. */
export interface LedgerRef { from: string; sha256: string; used_for?: string }
/** One ledger row (scripts/ephelion-profile.ts LedgerRow). A row from two references carries `refs`, in the order sent; otherwise `ref` alone. */
export interface LedgerRow { id: string; at: string; costUsd: number; requestId: string | null; sha256: string; file: string; ref: { from: string; sha256: string }; refs?: LedgerRef[]; prompt: string; model: string; settings: Record<string, unknown> }

const arg = (k: string) => {
  const a = process.argv.findLast((x) => x === `--${k}` || x.startsWith(`--${k}=`)); // the last one given wins
  return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : '') : null;
};
const has = (k: string) => process.argv.includes(`--${k}`);
const say = (s = '') => console.log(s);
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

/** The model id a ledger row's label names ("GPT Image 2.5 Sunburst, a closed model by OpenAI"), when it is on config/models.json as a closed model of that maker and on the gateway path. */
export function modelFromLabel(label: string, root: string): { id: ClosedImageModel; slug: string; name: string; maker: string } | null {
  const list = (JSON.parse(readFileSync(path.join(root, 'config/models.json'), 'utf8')) as { models: { id: string; name?: string; maker?: string; open_weights?: boolean }[] }).models;
  for (const [id, g] of Object.entries(CLOSED_IMAGE_MODELS) as [ClosedImageModel, (typeof CLOSED_IMAGE_MODELS)[ClosedImageModel]][]) {
    const m = list.find((x) => x.id === id);
    if (m && m.open_weights === false && m.maker === g.maker && label === `${m.name}, a closed model by ${m.maker}`) return { id, slug: g.slug, name: m.name!, maker: m.maker };
  }
  return null;
}

/** The latest row of each id (a redo is the newer row). */
export function latestRows(ledger: string): Map<string, LedgerRow> {
  const rows = readFileSync(ledger, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as LedgerRow);
  const out = new Map<string, LedgerRow>();
  for (const r of rows) out.set(r.id, r);
  return out;
}

/** Every reference a row's call was sent, in order: `refs` when present, else `ref` alone. */
export const rowRefs = (row: LedgerRow): LedgerRef[] => (Array.isArray(row.refs) && row.refs.length ? row.refs : row.ref ? [row.ref] : []);
/** Is this reference the sheet's front: its page, and the sheet's front sha256 as the database holds it? */
export const isSheetRef = (r: LedgerRef, design: { versionId: string; frontSha: string }) =>
  String(r.from ?? '').endsWith(`/references/designs/${design.versionId}`) && String(r.sha256 ?? '').toLowerCase() === design.frontSha;
/** Garance's pictures are not on the site: credited by name and sha256, never linked (owner, 2026-11-30). */
const GARANCE_NOTE = 'his picture, used with his agreement; not published on the site, credited by its sha256';

/** The recipe row's fields, as src/app/api/images/publish/route.ts writes them for an image. */
export function readyRecipe(o: {
  row: LedgerRow; model: { id: string; slug: string; name: string; maker: string }; jpegSha: string; width: number; height: number;
  pngSize: [number, number] | null; byName: string; design: { versionId: string; title: string; byName: string | null; frontSha: string };
}) {
  const { row, model, design } = o;
  const png = row.sha256.toLowerCase();
  const refs = rowRefs(row);
  const sheetWhat = `${design.byName ? `@${design.byName}'s` : 'the'} sheet '${design.title}', its front`;
  const credits = refs.filter((r) => !isSheetRef(r, design) && /@garance\b/i.test(String(r.from))).map((r) => ({ who: '@garance', for: r.used_for ?? 'a reference picture', note: GARANCE_NOTE }));
  return {
    source: 'in_app' as const,
    provider: HOST,
    model: model.id,
    model_version: model.slug,
    prompt: row.prompt,
    params: {
      endpoint: model.slug,
      settings: row.settings,
      request_id: row.requestId,
      made_at: row.at,
      output_sha256: o.jpegSha,
      size: { width: o.width, height: o.height },
      checks: { prompt: PROMPT_CHECK, host_safety_checker: null },
      by_name: o.byName,
      by_name_source: null,
      // Every reference sent, in order. Only the sheet's front gets a version id (and, in the database, the 'uses' link).
      references: refs.map((r) => isSheetRef(r, design)
        ? { sha256: design.frontSha, what: sheetWhat, ...(r.used_for ? { used_for: r.used_for } : {}), version_id: design.versionId, from: r.from }
        : { sha256: String(r.sha256).toLowerCase(), what: r.from, ...(r.used_for ? { used_for: r.used_for } : {}) }),
      ...(credits.length ? { credits } : {}),
      made_with: {
        line: `Made by the coding agent's batch script (scripts/ephelion-profile.ts) through the ${HOST}, at the owner's request, with ${model.name}, a closed model by ${model.maker}${refs.length > 1
          ? `, from ${refs.length} references: ${refs.map((r) => `${isSheetRef(r, design) ? sheetWhat : r.from}${r.used_for ? ` (for ${r.used_for})` : ''}`).join('; and ')}`
          : ''}; published by the owner.`,
        script: 'scripts/ephelion-profile.ts (branch ephelion-profile)',
        through: HOST,
        asked_by: 'the owner',
        published_by: 'the owner, with scripts/add-ready-pictures.ts',
        ledger: { id: row.id, file: row.file, at: row.at },
      },
      original: { file: row.file, sha256: png, format: 'image/png', size: o.pngSize },
      converted: { from: 'image/png', sha256: png, to: 'jpeg', quality: 92, note: 'converted for the site with sharp; no model', jpeg_sha256: o.jpegSha },
    },
    seed: null,
    assist: { model: 'claude-coding-agent', drafted: ['prompt'], source: `the coding agent (Claude, a closed model by Anthropic), scripts/ephelion-profile.ts (branch ephelion-profile), shot ${row.id}` },
    cost_usd: Number(Number(row.costUsd).toFixed(4)),
    created_by_fid: OWNER_FID,
  };
}

/**
 * A new sheet's front recipe (owner, 2026-12-02: t-close-none as a new sheet of Lord Ephelion, a fork of deb30fee), in
 * the shape the design pages read (src/lib/element-body.ts DesignPicture['recipe']; scripts/lib/launch-publish.ts Recipe;
 * src/lib/images/recipe-lines.ts renders it). Built from the image recipe, so the two never say different things.
 */
export function sheetFrontRecipe(img: ReturnType<typeof readyRecipe>) {
  const p = img.params;
  return {
    prompt: img.prompt,
    model: img.model,
    endpoint: p.endpoint,
    host: img.provider,
    settings: { ...p.settings, made_with: p.made_with, original: p.original, converted: p.converted, ...(p.credits ? { credits: p.credits } : {}) },
    seed: img.seed,
    request_id: p.request_id,
    cost_usd: img.cost_usd,
    made_at: p.made_at,
    width: p.size.width,
    height: p.size.height,
    references: p.references.map((r) => ({ sha256: r.sha256, what: r.what, ...(r.used_for ? { used_for: r.used_for } : {}), ...('version_id' in r && r.version_id ? { version_id: r.version_id } : {}) })),
    checks: { prompt: { model: 'none', verdict: 'not run' as const }, host_safety_checker: 'not run' as const },
    assist: img.assist,
    ...(p.credits ? { credit: p.credits.map((c) => `${c.who}: ${c.for} (${c.note})`) } : {}),
  };
}

/** The new sheet's body (src/lib/element-body.ts DesignBody), its only view the front. */
export function sheetBody(o: { title: string; text: string; url: string; jpegSha: string; front: ReturnType<typeof sheetFrontRecipe>; byName: string; rowId: string; textFile: string }) {
  return {
    title: o.title, text: o.text, samples: [], views: { front: { url: o.url, sha256: o.jpegSha, recipe: o.front } },
    by_name: o.byName, by_name_source: null, role: 'maintainer' as const,
    assist: { model: 'claude-coding-agent', drafted: ['the front\'s prompt', 'the sheet\'s text'], source: `the coding agent (Claude, a closed model by Anthropic): the prompt in scripts/ephelion-profile.ts (branch ephelion-profile), shot ${o.rowId}; the text from ${path.basename(o.textFile)}` },
    style: null,
  };
}

// Run only as a script (the test imports readyRecipe and modelFromLabel).
if (path.basename(process.argv[1] ?? '') === 'add-ready-pictures.ts') await main();

async function main() {
  const ROOT = path.resolve(import.meta.dirname, '..');
  const APPLY = has('apply');
  const DIR = arg('dir') || DRAFTS_DIR;
  const IDS = [...new Set((arg('ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean))];
  // Sheet mode (owner, 2026-12-02): one ledger picture published as a new sheet, a fork of the sheet it was made from.
  const SHEET = arg('sheet')?.trim() || null;
  const SHEET_TITLE = arg('sheet-title')?.trim() ?? '';
  const SHEET_TEXT_FILE = arg('sheet-text');
  const DESIGN = (arg('design') || WELCOMING_VERSION).toLowerCase();
  const BY_NAME = arg('name') || 'naaate';
  const STORAGE_DIR = arg('storage-dir');
  const OUT = arg('out');
  const url = arg('db') || process.env.STUDIO_DATABASE_URL;
  const ledgerPath = path.join(DIR, 'ledger.jsonl');
  if (!IDS.length && !SHEET) { say('Usage: --ids=<ledger id>,<ledger id>… (pictures to publish) and/or --sheet=<ledger id> --sheet-title=<title> --sheet-text=<file> (a new sheet). Nothing done.'); process.exit(2); }
  if (!existsSync(ledgerPath)) { say(`No ledger.jsonl in ${DIR}. Nothing done.`); process.exit(2); }
  if (!/^[0-9a-f-]{36}$/.test(DESIGN)) { say('--design: a version id. Nothing done.'); process.exit(2); }
  if (!url) { say('No database: set STUDIO_DATABASE_URL or --db. Nothing done.'); process.exit(2); }
  const local = ['127.0.0.1', 'localhost'].includes(new URL(url).hostname);
  if (STORAGE_DIR && !local) { say('--storage-dir is for a local test database only. Nothing done.'); process.exit(2); }

  const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  if (arg('set-role')) await sql.unsafe(`set role ${arg('set-role')!.replace(/[^a-z_]/g, '')}`);
  const finish = async (code: number) => { await sql.end(); await new Promise((r) => process.stdout.write('', () => r(null))); process.exit(code); };
  const PUBLIC = (process.env.R2_IMAGES_PUBLIC_URL || 'https://pictures.snowmoon.party').replace(/\/$/, '');

  say(`add-ready-pictures: ${APPLY ? 'APPLY' : 'DRY RUN (reads only; nothing written, nothing uploaded)'}`);
  say(`database: ${new URL(url).hostname}; folder: ${DIR}; ids: ${IDS.join(', ') || 'none'}; new sheet from: ${SHEET ?? 'none'}; sheet: ${DESIGN}`);
  const refusals: string[] = [];
  let sheetText = '';
  if (SHEET) {
    if (!SHEET_TITLE || SHEET_TITLE.length > 120) refusals.push('--sheet needs --sheet-title=<the new sheet\'s name, at most 120 characters>');
    if (!SHEET_TEXT_FILE || !existsSync(SHEET_TEXT_FILE)) refusals.push('--sheet needs --sheet-text=<a file holding the sheet\'s text>');
    else {
      sheetText = readFileSync(SHEET_TEXT_FILE, 'utf8').trim();
      if (!sheetText || sheetText.length > 600) refusals.push(`--sheet-text: the text must be 1 to 600 characters (it is ${sheetText.length})`);
    }
  }

  // The sheet: a published design of Lord Ephelion, its front's sha256 the reference every picture must name.
  const [d] = await sql`select v.id::text as id, v.body, e.status, e.element_type, en.kind, en.name from studio.element_versions v
    join studio.elements e on e.id = v.element_id left join studio.entities en on en.id = e.entity_id where v.id::text = ${DESIGN}`;
  let design: { versionId: string; title: string; byName: string | null; frontSha: string } | null = null;
  if (!d) refusals.push(`sheet ${DESIGN}: not in this database`);
  else {
    const front = String(d.body?.views?.front?.sha256 ?? '').toLowerCase();
    if (d.element_type !== 'design' || d.status !== 'published') refusals.push(`sheet ${DESIGN}: not a published design`);
    else if (d.kind !== 'character' || d.name !== CHARACTER) refusals.push(`sheet ${DESIGN}: it is ${d.name ?? 'no character'}'s, not ${CHARACTER}'s`);
    else if (!/^[0-9a-f]{64}$/.test(front)) refusals.push(`sheet ${DESIGN}: it has no front picture`);
    else design = { versionId: String(d.id), title: String(d.body?.title || 'Sheet'), byName: typeof d.body?.by_name === 'string' ? d.body.by_name : null, frontSha: front };
    say(`sheet: ${d.name ?? '?'}, "${d.body?.title ?? ''}" (${d.element_type}, ${d.status}), front ${front || 'none'}`);
  }

  const already = async (png: string) => {
    const [r] = await sql`select v.id::text as id from studio.element_versions v join studio.elements e on e.id = v.element_id join studio.recipes r on r.id = v.recipe_id
      where e.element_type = 'image' and e.created_by_fid = ${OWNER_FID} and r.created_by_fid = ${OWNER_FID} and r.params->'original'->>'sha256' = ${png} limit 1`;
    return r ? String(r.id) : null;
  };

  /** A design by 6786 whose front was made from this PNG (the sheet mode's key). */
  const alreadySheet = async (png: string) => {
    const [r] = await sql`select v.id::text as id from studio.element_versions v join studio.elements e on e.id = v.element_id
      where e.element_type = 'design' and e.created_by_fid = ${OWNER_FID} and v.body->'views'->'front'->'recipe'->'settings'->'original'->>'sha256' = ${png} limit 1`;
    return r ? String(r.id) : null;
  };

  type Plan = { id: string; row: LedgerRow; jpeg: Buffer; jpegSha: string; recipe: ReturnType<typeof readyRecipe> };
  const plans: Plan[] = [];
  const skipped: { id: string; versionId: string }[] = [];
  let sheetPlan: Plan | null = null;
  let sheetSkipped: { id: string; versionId: string } | null = null;
  const rows = latestRows(ledgerPath);
  const items: { id: string; kind: 'image' | 'sheet' }[] = [...IDS.map((id) => ({ id, kind: 'image' as const })), ...(SHEET ? [{ id: SHEET, kind: 'sheet' as const }] : [])];
  for (const { id, kind } of items) {
    say();
    say(kind === 'sheet' ? `-- ${id} (as a new sheet, "${SHEET_TITLE}", a fork of ${DESIGN})` : `-- ${id}`);
    const tag = kind === 'sheet' ? `${id} (new sheet)` : id;
    const row = rows.get(id);
    if (!row) { say('  PROBLEM: not in the ledger'); refusals.push(`${tag}: not in the ledger`); continue; }
    const probs: string[] = [];
    const file = path.join(DIR, path.basename(String(row.file)));
    let bytes: Buffer | null = null;
    if (!existsSync(file)) probs.push(`file ${row.file}: not found in the folder`);
    else {
      bytes = readFileSync(file);
      const real = sha(bytes);
      if (real !== String(row.sha256).toLowerCase()) probs.push(`sha256: the file's is ${real}, not its ledger row's ${row.sha256}: refused`);
    }
    const model = modelFromLabel(String(row.model), ROOT);
    if (!model) probs.push(`model "${row.model}": not a closed model on config/models.json reached through the gateway path (scripts/lib/batch-model.ts)`);
    const st = (row.settings ?? {}) as { gateway?: { only?: unknown; disallowPromptTraining?: unknown }; retention?: { provider?: unknown; no_training?: unknown } };
    if (model && (!Array.isArray(st.gateway?.only) || st.gateway.only.length !== 1 || st.gateway.only[0] !== CLOSED_IMAGE_MODELS[model.id].provider || st.gateway?.disallowPromptTraining !== true)) probs.push('settings: the gateway options (provider pinned, no prompt training) are missing');
    if (model && (st.retention?.provider !== CLOSED_IMAGE_MODELS[model.id].provider || st.retention?.no_training !== true)) probs.push('settings: the retention that applied is missing');
    if (typeof row.prompt !== 'string' || !row.prompt.trim()) probs.push('prompt: missing');
    if (!/^\d{4}-\d\d-\d\dT/.test(String(row.at))) probs.push('at: not a date');
    if (!Number.isFinite(Number(row.costUsd))) probs.push('costUsd: not a number');
    // The owner's rule (2026-11-30): a 'uses' link only to a sheet the generation actually used. One of the row's
    // references must be the sheet's front (its page and its sha256); that one alone gives the link.
    const refs = rowRefs(row);
    const onPage = refs.filter((r) => String(r.from ?? '').endsWith(`/references/designs/${DESIGN}`));
    if (!refs.length) probs.push('reference: the row names none');
    else if (refs.some((r) => !/^[0-9a-f]{64}$/i.test(String(r.sha256 ?? '')) || typeof r.from !== 'string' || !r.from.trim())) probs.push('reference: each needs its words (from) and its sha256');
    else if (!onPage.length) probs.push(`reference: made from ${refs.map((r) => r.from).join(' and ')}, not the sheet ${DESIGN}`);
    else if (design && !onPage.some((r) => isSheetRef(r, design))) probs.push(`reference: its sha256 ${onPage.map((r) => r.sha256).join(', ')} is not the sheet's front ${design.frontSha}`);
    if (row.refs && refs.length > 1 && Number((row.settings as { images_in?: unknown })?.images_in) !== refs.length) probs.push(`settings: images_in is not ${refs.length}, the number of references the row lists`);
    const png = String(row.sha256).toLowerCase();
    const skip = /^[0-9a-f]{64}$/.test(png) && !probs.some((p) => p.startsWith('sha256')) ? await (kind === 'sheet' ? alreadySheet(png) : already(png)) : null;
    if (skip) {
      say(`  SKIP: already published by ${OWNER_FID}${kind === 'sheet' ? ' as a sheet' : ''}, version ${skip}`);
      if (kind === 'sheet') sheetSkipped = { id, versionId: skip }; else skipped.push({ id, versionId: skip });
      continue;
    }
    for (const x of probs) { say(`  PROBLEM: ${x}`); refusals.push(`${tag}: ${x}`); }
    if (probs.length || !bytes || !model || !design) continue;
    const meta = await sharp(bytes).metadata();
    const { data, info } = await sharp(bytes).flatten({ background: '#ffffff' }).jpeg({ quality: 92, mozjpeg: true }).toBuffer({ resolveWithObject: true });
    const jpegSha = sha(data);
    if (kind === 'image') {
      const [dup] = await sql`select 1 from studio.element_versions where asset_sha256 = ${jpegSha} limit 1`;
      if (dup) { say('  PROBLEM: this JPEG is already published by someone'); refusals.push(`${id}: its JPEG is already published`); continue; }
    }
    const recipe = readyRecipe({ row, model, jpegSha, width: info.width, height: info.height, pngSize: meta.width && meta.height ? [meta.width, meta.height] : null, byName: BY_NAME, design });
    say(`  file ${row.file} (ledger row of ${row.at})`);
    say(`  png sha256 ${png}  jpeg sha256 ${jpegSha}  ${info.width} x ${info.height}  -> ${keyFor(jpegSha)}`);
    if (kind === 'sheet') {
      say(`  title: "${SHEET_TITLE}"; text (${sheetText.length} characters): ${sheetText}`);
      say(`  front recipe: ${JSON.stringify(sheetFrontRecipe(recipe))}`);
      sheetPlan = { id, row, jpeg: data, jpegSha, recipe };
    } else {
      say(`  recipe: ${JSON.stringify(recipe)}`);
      plans.push({ id, row, jpeg: data, jpegSha, recipe });
    }
  }
  say();
  if (!APPLY) {
    if (refusals.length) say(`--apply would refuse: ${refusals.length} problem(s) above.`);
    say(`Would publish ${plans.length}; ${skipped.length} already published.`);
    if (SHEET) say(`New sheet: ${sheetPlan ? 'would publish 1' : sheetSkipped ? `already published (${sheetSkipped.versionId})` : 'refused'}.`);
    say('Dry run: nothing written, nothing uploaded.');
    await finish(0);
  }
  const gate = [...(has('confirm-owner-go') ? [] : ['--apply needs --confirm-owner-go (the owner\'s go)']), ...refusals];
  if (gate.length) { for (const g of gate) say(`Refusing --apply: ${g}.`); say('Nothing done.'); await finish(3); }
  if (!STORAGE_DIR) {
    const { storageReady, missingStorage, BOOK_MEDIA_BUCKET } = await import('../src/lib/images/store');
    if (!storageReady() || process.env.R2_BUCKET === BOOK_MEDIA_BUCKET) { say(`Refusing --apply: the site's storage settings are needed. Missing: ${missingStorage().join(', ') || 'none'}. Nothing done.`); await finish(4); }
  }
  const put = async (s: string, bytes: Buffer) => {
    if (STORAGE_DIR) {
      const f = path.join(STORAGE_DIR, keyFor(s));
      mkdirSync(path.dirname(f), { recursive: true });
      writeFileSync(f, bytes);
      return `${PUBLIC}/${keyFor(s)}`;
    }
    const { putPublic } = await import('../src/lib/images/store');
    return putPublic(s, bytes, 'image/jpeg');
  };
  const done: { id: string; versionId: string; url: string }[] = [];
  for (const p of plans) {
    const ex = await already(p.row.sha256.toLowerCase());
    if (ex) { say(`${p.id}: exists, skipped (version ${ex})`); skipped.push({ id: p.id, versionId: ex }); continue; }
    const u = await put(p.jpegSha, p.jpeg);
    const recipeId = randomUUID(), elementId = randomUUID(), versionId = randomUUID();
    const r = p.recipe;
    await sql.begin(async (tx) => {
      // The sheet is checked again inside the transaction: still a published design of Lord Ephelion.
      const [ok] = await tx`select 1 from studio.element_versions v join studio.elements e on e.id = v.element_id join studio.entities en on en.id = e.entity_id
        where v.id::text = ${DESIGN} and e.element_type = 'design' and e.status = 'published' and en.kind = 'character' and en.name = ${CHARACTER}`;
      if (!ok) throw new Error(`sheet ${DESIGN} is no longer a published design of ${CHARACTER}`);
      await tx`insert into studio.recipes ${tx({ id: recipeId, source: r.source, provider: r.provider, model: r.model, model_version: r.model_version, prompt: r.prompt,
        params: tx.json(r.params as never), seed: r.seed, assist: tx.json(r.assist as never), cost_usd: r.cost_usd, created_by_fid: r.created_by_fid })}`;
      await tx`insert into studio.elements ${tx({ id: elementId, work_id: WORK_ID, element_type: 'image', status: 'published', created_by_fid: OWNER_FID })}`;
      await tx`insert into studio.element_versions ${tx({ id: versionId, element_id: elementId, version_no: 1, body: tx.json({ lettering: [] } as never), asset_url: u, asset_sha256: p.jpegSha, recipe_id: recipeId })}`;
      await tx`insert into studio.links ${tx({ from_version_id: versionId, to_version_id: DESIGN, kind: 'uses' })}`;
    });
    done.push({ id: p.id, versionId, url: u });
    say(`${p.id}: published, version ${versionId}, uses ${DESIGN}`);
  }
  // The read-only check: each picture is of Lord Ephelion, as the recorder's database decides.
  say();
  say(`select studio.picture_is_of(v, '${CHARACTER}'), read only:`);
  let notOf = 0;
  await sql.begin('read only', async (tx) => {
    for (const x of [...done, ...skipped]) {
      const [r] = await tx`select studio.picture_is_of(${x.versionId}::uuid, ${CHARACTER}) as of`;
      if (r?.of !== true) notOf++;
      say(`    ${x.versionId}  ${x.id}  picture_is_of: ${String(r?.of)}`);
    }
  });
  // The new sheet: a fork of the sheet its face was generated from (remixed_from records that), its only view the front.
  let sheetDone: { id: string; versionId: string; elementId: string; url: string } | null = null;
  let sheetBad = false;
  if (sheetPlan) {
    const ex = await alreadySheet(sheetPlan.row.sha256.toLowerCase());
    if (ex) { say(`${sheetPlan.id} (new sheet): exists, skipped (version ${ex})`); sheetSkipped = { id: sheetPlan.id, versionId: ex }; }
    else {
      const { makeDesign } = await import('../src/lib/images/designs');
      const u = await put(sheetPlan.jpegSha, sheetPlan.jpeg);
      const body = sheetBody({ title: SHEET_TITLE, text: sheetText, url: u, jpegSha: sheetPlan.jpegSha, front: sheetFrontRecipe(sheetPlan.recipe), byName: BY_NAME, rowId: sheetPlan.id, textFile: SHEET_TEXT_FILE! });
      const out = await makeDesign(sql as unknown as Parameters<typeof makeDesign>[0], { fid: OWNER_FID, mode: 'fork', kind: 'character', fromVersionId: DESIGN, body: body as never });
      sheetDone = { id: sheetPlan.id, versionId: out.versionId, elementId: out.elementId, url: u };
      say(`${sheetPlan.id}: published as a new sheet, version ${out.versionId}, element ${out.elementId}, a fork of ${DESIGN}`);
    }
  }
  const sheetCheck = sheetDone ?? sheetSkipped;
  if (sheetCheck) {
    say();
    say('The new sheet, read only: a published design of Lord Ephelion with a remixed_from link to the sheet it was made from:');
    await sql.begin('read only', async (tx) => {
      const [r] = await tx`select e.id::text as element_id, e.element_type, e.status, en.kind, en.name,
          exists (select 1 from studio.links l where l.from_version_id = v.id and l.kind = 'remixed_from' and l.to_version_id::text = ${DESIGN}) as forked
        from studio.element_versions v join studio.elements e on e.id = v.element_id join studio.entities en on en.id = e.entity_id where v.id::text = ${sheetCheck.versionId}`;
      const ok = r?.element_type === 'design' && r.status === 'published' && r.kind === 'character' && r.name === CHARACTER && r.forked === true;
      if (!ok) sheetBad = true;
      say(`    version ${sheetCheck.versionId}  element ${r?.element_id}  ${r?.element_type}, ${r?.status}, ${r?.name}; remixed_from ${DESIGN}: ${String(r?.forked)}  ${ok ? 'OK' : 'PROBLEM'}`);
    });
  }
  say();
  say('New version ids (ledger id: version id):');
  for (const x of done) say(`    ${x.id}: '${x.versionId}',`);
  if (!done.length) say('    (none new)');
  if (skipped.length) say(`Already published (skipped): ${skipped.map((s) => `${s.id} ${s.versionId}`).join('; ')}`);
  if (sheetDone) say(`New sheet: ${sheetDone.id}: version '${sheetDone.versionId}', element '${sheetDone.elementId}'`);
  else if (sheetSkipped) say(`New sheet: already published (skipped): ${sheetSkipped.id} ${sheetSkipped.versionId}`);
  if (OUT) writeFileSync(OUT, JSON.stringify({ written_at: new Date().toISOString(), sheet: DESIGN, published: done, skipped, new_sheet: sheetDone, new_sheet_skipped: sheetSkipped }, null, 1));
  if (sheetBad) { say('PROBLEM: the new sheet is not a published design of Lord Ephelion forked from the sheet. Tell the owner.'); await finish(5); }
  if (notOf) { say(`PROBLEM: ${notOf} picture(s) are not of ${CHARACTER} by studio.picture_is_of. Tell the owner.`); await finish(5); }
  say('done.');
  await finish(0);
}
