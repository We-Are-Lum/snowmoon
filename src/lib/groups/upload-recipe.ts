/**
 * An Upload's recipe (Nate, 2026-12-06): entered on the upload screen, enough to closely recreate the picture. Shared by
 * the upload screen (to say what is still missing) and the server (which decides "complete" and stores it). Plain data,
 * no secrets, safe in the browser.
 *
 * - who made it, and what kind: an AI tool, by hand, a photo, code, or other;
 * - an AI tool: the tool or model and its exact version, the exact prompt, every setting, the seed if it has one (if
 *   not, the recipe says a re-run gives a close match, not the same picture), and the reference pictures in order,
 *   chosen from the group's Uploads and Versions;
 * - code: the script, its commit or version, and its inputs;
 * - by hand: what it was made with, and any references;
 * - a photo, or other: what is needed to recreate it, in "anything else" (the coding agent's reading: a photo or "other"
 *   has no fixed fields, so its free text is what makes it complete);
 * - for every kind, a free-text "anything else needed to recreate it".
 * An Upload can be saved with its recipe unfinished ("Recipe incomplete" wherever it shows). The uploader or the lead can
 * edit it until a published work uses the picture; then it is frozen. A work can't publish while any Upload in its chain
 * has an incomplete recipe (studio.group_version_publishable).
 */
export const CLOSE_MATCH = 'a re-run gives a close match, not the same picture';

export const UPLOAD_KINDS = ['ai', 'hand', 'photo', 'code', 'other'] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];
export const KIND_LABEL: Record<UploadKind, string> = { ai: 'An AI tool', hand: 'By hand', photo: 'A photo', code: 'Code', other: 'Other' };

export type RecipeRef = { kind: 'upload' | 'version'; id: number; what: string };
export type UploadRecipe = {
  v: 1;
  made_by: string;
  kind: UploadKind | null;
  tool?: string; tool_version?: string; prompt?: string; settings?: string; seed?: string; rerun?: string;
  script?: string; commit?: string; inputs?: string;
  made_with?: string;
  references?: RecipeRef[];
  anything_else?: string;
};

const CAPS: Record<string, number> = { made_by: 200, tool: 200, tool_version: 200, prompt: 8000, settings: 4000, seed: 40, script: 500, commit: 200, inputs: 4000, made_with: 500, anything_else: 4000 };
const TEXT_FIELDS = Object.keys(CAPS);
export const MAX_REFS = 16;

/** Keeps only the recipe's own fields, trimmed and capped; refuses nothing (the screen may save an unfinished one). */
export function normalizeRecipe(raw: unknown): UploadRecipe {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const r: UploadRecipe = { v: 1, made_by: '', kind: (UPLOAD_KINDS as readonly string[]).includes(o.kind as string) ? (o.kind as UploadKind) : null };
  for (const k of TEXT_FIELDS) {
    const v = typeof o[k] === 'string' ? (o[k] as string).trim().slice(0, CAPS[k]) : typeof o[k] === 'number' && k === 'seed' ? String(o[k]) : '';
    if (v || k === 'made_by') (r as Record<string, unknown>)[k] = v;
  }
  if (o.rerun === CLOSE_MATCH) r.rerun = CLOSE_MATCH;
  if (Array.isArray(o.references)) {
    r.references = o.references.slice(0, MAX_REFS).flatMap((x) => {
      const e = (x ?? {}) as Record<string, unknown>;
      const id = Number(e.id);
      if ((e.kind !== 'upload' && e.kind !== 'version') || !Number.isSafeInteger(id) || id < 1) return [];
      return [{ kind: e.kind, id, what: typeof e.what === 'string' ? e.what.trim().slice(0, 300) : '' }];
    });
  }
  return r;
}

/** What the recipe still lacks, in the screen's words; empty when it is complete. */
export function recipeMissing(r: UploadRecipe): string[] {
  const out: string[] = [];
  const has = (v?: string) => typeof v === 'string' && v.trim().length > 0;
  if (!has(r.made_by)) out.push('who made it');
  if (!r.kind) { out.push('what kind of picture it is'); return out; }
  if (r.kind === 'ai') {
    if (!has(r.tool)) out.push('the tool or model');
    if (!has(r.tool_version)) out.push('its exact version');
    if (!has(r.prompt)) out.push('the exact prompt');
    if (!has(r.settings)) out.push('every setting');
    if (has(r.seed) ? !/^\d{1,40}$/.test(r.seed!) : r.rerun !== CLOSE_MATCH) out.push(has(r.seed) ? 'the seed, as a whole number' : 'the seed, or "no seed"');
  } else if (r.kind === 'code') {
    if (!has(r.script)) out.push('the script');
    if (!has(r.commit)) out.push('its commit or version');
    if (!has(r.inputs)) out.push('its inputs');
  } else if (r.kind === 'hand') {
    if (!has(r.made_with)) out.push('what it was made with');
  } else if (!has(r.anything_else)) out.push('what is needed to recreate it');
  if ((r.references ?? []).some((x) => !x.what)) out.push('what each reference picture was for');
  return out;
}

export const recipeComplete = (r: UploadRecipe) => recipeMissing(r).length === 0;

/** The short "how it was made" line kept with the Upload (shown beside its credit). */
export function madeHowOf(r: UploadRecipe): string {
  if (!r.kind) return r.anything_else ? r.anything_else.slice(0, 200) : 'not said yet';
  const base = KIND_LABEL[r.kind];
  const detail = r.kind === 'ai' ? [r.tool, r.tool_version].filter(Boolean).join(' ') : r.kind === 'code' ? r.script : r.kind === 'hand' ? r.made_with : '';
  return (detail ? `${base}: ${detail}` : base).slice(0, 200);
}

/** The recipe an Upload stored before recipes existed starts from what it had: its credit and how it was made. */
export const recipeFromCredit = (credit: string, madeHow: string): UploadRecipe => ({ v: 1, made_by: credit, kind: null, anything_else: madeHow });
