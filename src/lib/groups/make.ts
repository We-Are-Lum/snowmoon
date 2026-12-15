import 'server-only';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import type postgres from 'postgres';
import { CLOSED_PROVIDERS, WORKING_GROUPS } from '../config';
import { gatewayToken } from '../chat/model';
import { GATEWAY_URL, gatewayDataFor, hasC2pa } from '../images/closed';
import { refusedByPolicy } from '../images/fal';
import { readVersionImage, saveVersionImage } from './files';
import { addVersion, CLOSE_MATCH, GroupError, holdForPicture, recordCall, runLink, settleHold, versionHome, type RefIn } from './store';

/**
 * The site makes a working group's picture itself (Nate, 2026-12-13: "I want any Claude session with the Snowmoon
 * connection to be able to run a picture Run on its own: no Mac, no agent key, no picture passing through a chat").
 * group_make_version (src/lib/agents/groups.ts) calls makeVersion; group_view calls viewPicture.
 *
 * - Spending: only on a Run whose lead approved its cap with one tap on the Run's page, until the lead stops it, within
 *   what is left on the cap and the group's daily cap (WORKING_GROUPS.make.dailyCapUsd). Each picture first holds its
 *   worst case on the Run (studio.group_hold, 0066_group_make.sql); the hold is settled at the gateway's exact cost.
 *   A repeated call with the same request_key gets the first call's answer and never makes a second picture.
 * - The model: GPT Image 2.5 Sunburst only for now (WORKING_GROUPS.make.models), through the Vercel AI Gateway with the
 *   same data settings as the site's other closed pictures (CLOSED_PROVIDERS.OpenAI.gateway: no prompt training) and
 *   the provider pinned (only: openai). /v1/images/generations without references, /v1/images/edits with them.
 * - References: the group's own Versions and published sheets, in order (Picture 1 first), each with what it is for;
 *   not Uploads, in this first release (Nate, 2026-12-13). Each is sent as stored and recorded by its sha256.
 * - The recipe is what the site actually ran: the exact model name sent and the date, the settings, the prompt, every
 *   reference by sha256, the gateway's request id and its exact cost, the picture as the model sent it (sha256) and as
 *   stored (re-encoded without metadata). The provider receives the prompt and the reference pictures, nothing else
 *   about anyone (no user field, no FID, no IP: the call comes from our server).
 * Coding agent (Claude, Anthropic), 2026-12-13. Nothing here publishes: Versions stay in the group.
 */
type Sql = postgres.Sql;
const M = WORKING_GROUPS.make;
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

/** Whether GPT Image 2.5 Sunburst takes a seed, from its maker's reference (the same words as the studio kit's). */
export const SEED_BASIS = 'OpenAI API reference, Create image (images.generate): the request takes no seed parameter (https://developers.openai.com/api/reference/resources/images/methods/generate, read 2026-12-06)';
const MAKER: Record<string, keyof typeof CLOSED_PROVIDERS> = { 'openai/gpt-image-2.5-sunburst': 'OpenAI' };
const PIN: Record<string, string[]> = { 'openai/gpt-image-2.5-sunburst': ['openai'] };

/** The gateway, or, in local tests only, their stand-in. */
const gatewayBase = () => (!process.env.VERCEL && process.env.GROUPS_TEST_GATEWAY_URL) || GATEWAY_URL;
/** Where a published sheet's picture may be fetched from: the site's own picture domains (and, in local tests, their stand-in). */
const sheetHosts = () => ['https://media.snowmoon.party/', 'https://pictures.snowmoon.party/', ...(!process.env.VERCEL && process.env.GROUPS_TEST_SHEETS_URL ? [process.env.GROUPS_TEST_SHEETS_URL] : [])];
const MAX_REF_BYTES = 8 * 1024 * 1024;

/** The worst case held on the Run for one picture: by quality, plus each reference picture sent. */
export function holdFor(quality: string, references: number): number {
  const base = M.holdUsd.base[quality];
  if (base === undefined) throw new GroupError(`quality: ${M.qualities.join(', ')}`);
  return Math.min(M.holdUsd.max, Number((base + M.holdUsd.perReference * references).toFixed(4)));
}

export type MakeRef = { kind: 'version' | 'sheet'; id: number | string; what: string };
type Loaded = MakeRef & { bytes: Buffer; type: string; sha256: string };

const pictureType = async (bytes: Buffer) => {
  const meta = await sharp(bytes).metadata().catch(() => null);
  const t = meta?.format === 'png' ? 'image/png' : meta?.format === 'jpeg' ? 'image/jpeg' : meta?.format === 'webp' ? 'image/webp' : null;
  return t && meta?.width && meta.height ? { type: t, width: meta.width, height: meta.height } : null;
};

/** A published sheet's picture: from the site's own picture domains only, no redirects, at most 8 MB, checked against its sha256. */
async function loadSheet(sql: Sql, id: string): Promise<{ bytes: Buffer; type: string; sha256: string; url: string; body: unknown; versionNo: number }> {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new GroupError(`reference ${id}: a published sheet is its version's id (a uuid)`);
  const [s] = await sql<{ asset_url: string | null; asset_sha256: string | null; body: unknown; version_no: number }[]>`
    select ev.asset_url, ev.asset_sha256, ev.body, ev.version_no from studio.element_versions ev join studio.elements e on e.id = ev.element_id
    where ev.id = ${id} and e.status = 'published'`;
  if (!s) throw new GroupError(`reference ${id}: not a published sheet`);
  if (!s.asset_url || !sheetHosts().some((h) => s.asset_url!.startsWith(h))) throw new GroupError(`reference ${id}: this sheet has no picture on the site's picture domains`);
  const res = await fetch(s.asset_url, { redirect: 'error', signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!res?.ok) throw new GroupError(`reference ${id}: its picture couldn't be read (${res?.status ?? 'no answer'})`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_REF_BYTES) throw new GroupError(`reference ${id}: its picture is over 8 MB`);
  const p = await pictureType(bytes);
  if (!p) throw new GroupError(`reference ${id}: not a PNG, JPEG or WebP picture`);
  const h = sha(bytes);
  if (s.asset_sha256 && s.asset_sha256 !== h) throw new GroupError(`reference ${id}: its picture doesn't match its recorded sha256`);
  return { bytes, type: p.type, sha256: h, url: s.asset_url, body: s.body, versionNo: s.version_no };
}

/** A Version of this group, as stored, checked against its recorded sha256. */
async function loadVersion(sql: Sql, group: string, id: number): Promise<{ bytes: Buffer; type: string; sha256: string }> {
  const home = await versionHome(sql, id);
  if (!home || home.group !== group) throw new GroupError(`reference ${id}: no such Version in this group`);
  const [v] = await sql<{ sha256: string }[]>`select sha256 from studio.group_versions where id = ${id}`;
  const file = await readVersionImage(home.imageKey);
  if (!file) throw new GroupError(`reference ${id}: its picture isn't there`);
  if (sha(file.bytes) !== v.sha256) throw new GroupError(`reference ${id}: its picture doesn't match its recorded sha256`);
  return { bytes: file.bytes, type: file.type, sha256: v.sha256 };
}

/** Every reference, in order, or why not. Uploads aren't references in this first release. */
export async function loadRefs(sql: Sql, group: string, refs: { kind: string; id: unknown; what: unknown }[]): Promise<Loaded[]> {
  if (refs.length > M.maxReferences) throw new GroupError(`at most ${M.maxReferences} reference pictures`);
  const out: Loaded[] = [];
  for (const [i, r] of refs.entries()) {
    const what = typeof r.what === 'string' ? r.what.trim() : '';
    if (!what || what.length > 300) throw new GroupError(`refs[${i}].what: what this picture is for (1 to 300 characters)`);
    if (r.kind === 'upload') throw new GroupError(`refs[${i}]: an Upload can't be a reference here yet (for now: the group's Versions and published sheets)`);
    if (r.kind === 'version') {
      const id = Number(r.id);
      if (!Number.isSafeInteger(id) || id < 1) throw new GroupError(`refs[${i}].id: a Version's number`);
      out.push({ kind: 'version', id, what, ...(await loadVersion(sql, group, id)) });
    } else if (r.kind === 'sheet') {
      const s = await loadSheet(sql, String(r.id));
      out.push({ kind: 'sheet', id: String(r.id), what, bytes: s.bytes, type: s.type, sha256: s.sha256 });
    } else throw new GroupError(`refs[${i}].kind: "version" or "sheet"`);
  }
  return out;
}

/** The gateway request for one picture. Pure: the tests run it on stand-ins. */
export function makeRequest(model: string, prompt: string, size: string, quality: string, refs: { bytes: Buffer; type: string }[]) {
  const data = gatewayDataFor(MAKER[model] ?? '');
  if (!data || !PIN[model]) throw new GroupError(`model: ${M.models.join(', ')}`);
  const gateway = { ...data, only: PIN[model] };
  const settings = { size, quality, n: 1, output_format: 'png' };
  const path = refs.length ? 'images/edits' : 'images/generations';
  const body = { model, prompt, ...settings, providerOptions: { gateway }, ...(refs.length ? { images: refs.map((r) => ({ image_url: `data:${r.type};base64,${r.bytes.toString('base64')}` })) } : {}) };
  return { url: `${gatewayBase()}/${path}`, endpoint: `${GATEWAY_URL}/${path}`, body, settings: { ...settings, gateway } };
}

export type MakeIn = {
  itemId: number; runId: number; model: string; prompt: string; size: string; quality: string; refs: MakeRef[];
  parentId: number | null; answers: number[]; requestKey: string; directedBy: number; agentId: string | null; agentName: string | null;
  /** The incoming request: on Vercel the gateway's credential is its OIDC token (gatewayToken, src/lib/chat/model.ts). */
  request?: Request | null;
};

const leftOn = async (sql: Sql, runId: number) => {
  const [r] = await sql<{ left: string }[]>`select r.cap_usd - r.cost_usd - coalesce((select sum(h.hold_usd) from studio.group_run_holds h
    where h.run_id = r.id and h.settled_at is null and h.made_at > now() - interval '10 minutes'), 0) as left from studio.group_runs r where r.id = ${runId}`;
  return Math.max(0, Number(Number(r?.left ?? 0).toFixed(4)));
};
const usd = (x: number) => `$${x.toFixed(4).replace(/0{1,2}$/, '')}`;

/** Makes one picture and adds it as the next Version, or says why not. See the module's comment. */
export async function makeVersion(sql: Sql, group: string, a: MakeIn, send: typeof fetch = fetch) {
  if (!M.models.includes(a.model)) throw new GroupError(`model: ${M.models.join(', ')} (for now: whether the group's other models take a seed isn't recorded)`);
  if (!M.sizes.includes(a.size)) throw new GroupError(`size: ${M.sizes.join(', ')}`);
  if (!M.qualities.includes(a.quality)) throw new GroupError(`quality: ${M.qualities.join(', ')}`);
  const prompt = a.prompt.trim();
  if (!prompt || prompt.length > 8000) throw new GroupError('prompt: 1 to 8,000 characters');
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(a.requestKey)) throw new GroupError('request_key: 1 to 80 letters, digits, dots, colons, dashes or underscores, chosen once per picture');
  const [item] = await sql<{ label: string }[]>`select i.label from studio.group_items i join studio.group_boards b on b.id = i.board_id where i.id = ${a.itemId} and b.group_key = ${group}`;
  if (!item) throw new GroupError('no such Shot or Design in this group', 404);
  if (a.parentId !== null) {
    const [p] = await sql`select id from studio.group_versions where id = ${a.parentId} and item_id = ${a.itemId}`;
    if (!p) throw new GroupError('the parent must be a Version of the same Shot or Design');
  }
  // The gateway's credential, from the request as every other gateway call in the site takes it (on Vercel, the OIDC token
  // on each request; production has no AI_GATEWAY_API_KEY). Checked before anything is held, so a missing credential
  // never uses up a request_key (Run 13, 2026-12-14: the first call was refused for want of it).
  const token = gatewayToken(a.request ?? undefined);
  if (!token) throw new GroupError('the site has no gateway credential right now; nothing was made, held or charged, and this request_key is still free', 503);
  const refs = await loadRefs(sql, group, a.refs);
  const holdUsd = holdFor(a.quality, refs.length);
  const link = runLink(group, a.runId);

  const h = await holdForPicture(sql, group, a.runId, a.requestKey, holdUsd, M.dailyCapUsd, a.agentId, a.agentName);
  if (h.status === 'done') {
    const [v] = await sql<{ n: number; cost_usd: string }[]>`select n, cost_usd from studio.group_versions where id = ${h.madeVersion}`;
    return { version: h.madeVersion!, n: v.n, label: `v${v.n}`, cost_usd: Number(v.cost_usd), left_usd: await leftOn(sql, a.runId), run_link: link, repeated: 'this request_key already made this Version; nothing new was made or charged' };
  }
  if (h.status === 'pending') throw new GroupError('a call with this request_key is still being made: wait a minute, then call again with the same request_key to get its Version', 409);
  if (h.status === 'used') throw new GroupError('this request_key was used by a call that made no Version: choose a new request_key for a new try', 409);
  if (h.status === 'no_run') throw new GroupError('no such Run in this group', 404);
  if (h.status === 'not_approved') throw new GroupError(`the lead hasn't approved this Run's cap on its page yet, so nothing can be made: give them this link, ${link}`, 403);
  if (h.status === 'stopped') throw new GroupError(`the lead stopped this Run (${link}): nothing more is made on it`, 403);
  if (h.status === 'cap') throw new GroupError(`what is left on this Run's cap (${usd(h.leftUsd ?? 0)}) is below this picture's estimate (${usd(holdUsd)}); nothing was made`, 402);
  if (h.status === 'daily') throw new GroupError(`the group's spending today (${usd(h.todayUsd ?? 0)}, UTC) and this picture's estimate (${usd(holdUsd)}) would pass its $${M.dailyCapUsd} a day; nothing was made`, 429);
  const holdId = h.holdId!;

  const failed = async (why: string, status = 502) => { await settleHold(sql, holdId, 'failed', 0, null, null); return new GroupError(why, status); };
  const charged = async (cost: number, what: string, why: string) => {
    const call = await recordCall(sql, group, a.runId, cost, what, a.agentId, a.agentName);
    await settleHold(sql, holdId, 'charged', cost, null, call);
    return new GroupError(why, 502);
  };
  const req = makeRequest(a.model, prompt, a.size, a.quality, refs);
  const t0 = Date.now();
  const res = await send(req.url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(req.body), signal: AbortSignal.timeout(240_000) }).catch(() => null);
  if (!res) throw await failed('the model didn\'t answer in time; nothing was added. If the gateway charged for it, its dashboard shows it; this call is settled at $0 on the Run');
  const j = (await res.json().catch(() => ({}))) as { data?: { b64_json?: string }[]; model?: string; providerMetadata?: { gateway?: { cost?: unknown; generationId?: string } } };
  const reported = Number(j.providerMetadata?.gateway?.cost);
  const cost = Number.isFinite(reported) && reported >= 0 ? reported : null;
  if (!res.ok) {
    if (refusedByPolicy(res.status, JSON.stringify(j))) throw await failed('the model\'s maker refused this prompt or a reference under its policy; nothing was made', 422);
    throw await failed(`the gateway answered ${res.status}; nothing was made`);
  }
  const b64 = j.data?.[0]?.b64_json;
  if (typeof b64 !== 'string' || !b64) {
    if (cost) throw await charged(cost, `${item.label}: the gateway charged but sent no picture`, 'the gateway sent no picture; its cost is recorded on the Run');
    throw await failed('the gateway sent no picture; nothing was charged');
  }
  const made = Buffer.from(b64, 'base64');
  const costUsd = cost ?? holdUsd;
  const meta = await pictureType(made);
  let image: Awaited<ReturnType<typeof saveVersionImage>>;
  try { image = await saveVersionImage(group, made); } catch {
    throw await charged(costUsd, `${item.label}: made, but the picture couldn't be stored`, 'the picture was made but couldn\'t be stored; its cost is recorded on the Run');
  }
  const at = new Date();
  const recipe = {
    draft: true, label: 'DRAFT · closed model',
    model: a.model, maker: MAKER[a.model], closed_model: true,
    model_sent: a.model, model_version: `${a.model}, as sent on ${at.toISOString().slice(0, 10)}`,
    model_version_source: 'the exact model name the site sent to Vercel AI Gateway, with the date of the call',
    response_model: typeof j.model === 'string' ? j.model : null,
    seed: null, rerun: CLOSE_MATCH, seed_basis: SEED_BASIS,
    endpoint: req.endpoint, settings: req.settings, prompt,
    references: refs.map((r, i) => ({ n: i + 1, kind: r.kind, id: r.id, what: r.what, sha256: r.sha256, bytes: r.bytes.length, type: r.type })),
    parent: a.parentId,
    request_id: j.providerMetadata?.gateway?.generationId ?? null, cost_usd: costUsd, cost_source: cost === null ? 'held: the gateway reported no cost' : 'the gateway\'s reported cost',
    output: { sha256: sha(made), bytes: made.length, type: meta?.type ?? null, width: meta?.width ?? null, height: meta?.height ?? null,
      content_credentials: hasC2pa(made) ? 'the original had a C2PA manifest from its maker; the stored copy does not keep it' : 'none found in the original' },
    stored: { sha256: image.sha256, width: image.width, height: image.height, how: 're-encoded without metadata (src/lib/groups/files.ts)' },
    made: { on: 'snowmoon.party, by group_make_version', at: at.toISOString(), ms: Date.now() - t0, agent: a.agentName, request_key: a.requestKey },
  };
  const groupRefs: RefIn[] = refs.map((r) => ({ kind: r.kind, id: r.id, what: r.what }));
  let v: { id: number; n: number };
  try {
    v = await addVersion(sql, group, { itemId: a.itemId, runId: a.runId, parentId: a.parentId, source: 'model', image, recipe, costUsd, directedBy: a.directedBy, agentId: a.agentId, agentName: a.agentName, refs: groupRefs, answers: a.answers });
  } catch (e) {
    throw await charged(costUsd, `${item.label}: made, but not added (${e instanceof GroupError ? e.message : 'error'})`.slice(0, 300), `the picture was made but not added: ${e instanceof GroupError ? e.message : 'something went wrong'}; its cost is recorded on the Run`);
  }
  await settleHold(sql, holdId, 'made', costUsd, v.id, null);
  return { version: v.id, n: v.n, label: `v${v.n}`, cost_usd: costUsd, cost_source: recipe.cost_source, left_usd: await leftOn(sql, a.runId), run_link: link, seconds: Math.round((Date.now() - t0) / 1000) };
}

/** What group_view shows the agent: a preview (the long side WORKING_GROUPS.make.previewPx) as an image, and the recipe. */
export async function viewPicture(sql: Sql, group: string, which: { version?: number; sheet?: string }) {
  const preview = async (bytes: Buffer) => {
    const { data, info } = await sharp(bytes).resize({ width: M.previewPx, height: M.previewPx, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer({ resolveWithObject: true });
    return { image: { data: data.toString('base64'), mimeType: 'image/jpeg' }, preview: { width: info.width, height: info.height } };
  };
  if (which.version !== undefined) {
    const home = await versionHome(sql, which.version);
    if (!home || home.group !== group) throw new GroupError('no such Version in this group', 404);
    const [v] = await sql<{ n: number; label: string; width: number; height: number; recipe: Record<string, unknown>; source: string; cost_usd: string; run_id: string | null; created_at: Date; agent_name: string | null }[]>`
      select v.n, i.label, v.width, v.height, v.recipe, v.source, v.cost_usd, v.run_id, v.created_at, v.agent_name from studio.group_versions v join studio.group_items i on i.id = v.item_id where v.id = ${which.version}`;
    const refs = await sql<{ position: number; kind: string; ref_version_id: string | null; ref_upload_id: string | null; ref_sheet_version_id: string | null; what: string }[]>`
      select position, kind, ref_version_id, ref_upload_id, ref_sheet_version_id, what from studio.group_version_refs where version_id = ${which.version} order by position`;
    const file = await readVersionImage(home.imageKey);
    if (!file) throw new GroupError('its picture isn\'t there', 404);
    const p = await preview(file.bytes);
    return { __image: p.image, kind: 'version', version: which.version, label: `${v.label} v${v.n}`, width: v.width, height: v.height,
      preview: p.preview, source: v.source, run: v.run_id === null ? null : Number(v.run_id), cost_usd: Number(v.cost_usd), made_at: v.created_at, agent: v.agent_name,
      used: refs.map((r) => ({ n: r.position, kind: r.kind, id: r.ref_version_id ?? r.ref_upload_id ?? r.ref_sheet_version_id, what: r.what })), recipe: v.recipe };
  }
  if (which.sheet !== undefined) {
    const s = await loadSheet(sql, which.sheet);
    const p = await preview(s.bytes);
    return { __image: p.image, kind: 'sheet', sheet: which.sheet, version_no: s.versionNo, preview: p.preview, sha256: s.sha256, body: s.body };
  }
  throw new GroupError('say which picture: version (a number) or sheet (a published sheet\'s id)');
}
