import 'server-only';
import { hasPassage, type Anchored } from './no-passage';
import { credit } from '../wallet/credit';
import type postgres from 'postgres';
import { WORK_ID } from '../config';

/**
 * Readers' published images, read with the app's database role (studio_writer), so every query
 * here filters to published elements itself: hidden images and drafts never come back.
 */
type Sql = postgres.Sql;

export interface ReaderImage {
  versionId: string;
  elementId: string;
  url: string;
  sha256: string;
  /**
   * The passage it was made for; null for a remix challenge picture, which is never attached to a passage or moment
   * (owner, 2026-11-10). Pictures published before that keep their old anchor row (append-only), which is never read.
   */
  chapter: number | null;
  start: number | null;
  end: number | null;
  byFid: number;
  /** The Farcaster username recorded when it was published, if any; shown as @name, else "FID n". */
  byName: string | null;
  createdAt: string;
  likes: number;
  userPrompt: string;
  prompt: string;
  style: { id: string; text: string } | null;
  model: string;
  modelVersion: string | null;
  host: string | null;
  seed: number | null;
  costUsd: number | null;
  requestId: string | null;
  settings: Record<string, unknown>;
  assist: unknown;
  checks: Record<string, unknown>;
  uses: string[];
  remixedFrom: string[];
  /** Step 4: picked styles and sheets added (each with the exact text added), and any reference pictures. */
  designs: { versionId: string; kind: string; entity: string; title: string; by: string; versionNo: number; text: string; assist: unknown }[];
  references: { url: string; sha256: string }[];
  /** Sheets as text (2026-10-10): the characters and place this image is of, and the shorthand text added. */
  sheets: { characters: string[]; place: string | null; added: { kind: 'character' | 'place'; slug: string; name: string; text: string }[] } | null;
  /** A challenge picture's drawn setting (closed models only; src/lib/challenge/settings.ts), or null. */
  setting: { id: string; text: string; blocks: string[] } | null;  /** A remix challenge picture's character (its slug, from params.challenge), else null. */
  challengeCharacter?: string | null;
}

/**
 * A picture's passage: left joined, so a picture without one still shows; never read for a remix challenge picture
 * (owner, 2026-11-10: "challenge pictures must never be attached to a passage or moment"), whatever row it has.
 * Uses the recipe `r`, joined before it.
 */
export const NO_CHALLENGE_ANCHOR = (sql: Sql) => sql`left join studio.anchors a on a.version_id = v.id and not (r.params ? 'challenge')`;

const SELECT = (sql: Sql) => sql`
  select v.id as version_id, e.id as element_id, v.asset_url as url, v.asset_sha256 as sha256,
         a.chapter, a.start_idx, a.end_idx, e.created_by_fid as by_fid, e.created_at,
         coalesce(lt.likes, 0)::int as likes,
         r.prompt, r.model, r.model_version, r.provider, r.seed, r.cost_usd::float8 as cost_usd, r.params, r.assist,
         coalesce((select array_agg(l.to_version_id::text) from studio.links l where l.from_version_id = v.id and l.kind = 'uses'), '{}') as uses,
         coalesce((select array_agg(l.to_version_id::text) from studio.links l where l.from_version_id = v.id and l.kind = 'remixed_from'), '{}') as remixed_from
  from studio.elements e
  join studio.element_versions v on v.element_id = e.id
  join studio.recipes r on r.id = v.recipe_id
  ${NO_CHALLENGE_ANCHOR(sql)}
  left join studio.like_totals lt on lt.version_id = v.id
  where e.element_type = 'image' and e.status = 'published' and e.work_id = ${WORK_ID} and r.source = 'in_app'`;

/** A linked wallet's images show under its Farcaster name (owner, 2026-10-22; src/lib/wallet/credit.ts). */
const shown = (sql: Sql, images: ReaderImage[]) => credit(sql, images, (i) => i.byFid, (i, fid, name) => ({ ...i, byFid: fid, byName: name }));

function shape(r: Record<string, unknown>): ReaderImage {
  const p = (r.params ?? {}) as Record<string, unknown>;
  return {
    versionId: String(r.version_id),
    elementId: String(r.element_id),
    url: String(r.url),
    sha256: String(r.sha256),
    chapter: r.chapter === null || r.chapter === undefined ? null : Number(r.chapter),
    start: r.start_idx === null || r.start_idx === undefined ? null : Number(r.start_idx),
    end: r.end_idx === null || r.end_idx === undefined ? null : Number(r.end_idx),
    byFid: Number(r.by_fid),
    byName: typeof p.by_name === 'string' ? p.by_name : null,
    createdAt: new Date(r.created_at as string).toISOString(),
    likes: Number(r.likes),
    userPrompt: String(p.user_prompt ?? ''),
    prompt: String(r.prompt ?? ''),
    style: (p.style as ReaderImage['style']) ?? null,
    model: String(r.model ?? ''),
    modelVersion: (r.model_version as string) ?? null,
    host: (r.provider as string) ?? null,
    seed: r.seed === null || r.seed === undefined ? null : Number(r.seed),
    costUsd: r.cost_usd === null ? null : Number(r.cost_usd),
    requestId: (p.request_id as string) ?? null,
    settings: (p.settings as Record<string, unknown>) ?? {},
    assist: r.assist ?? null,
    checks: (p.checks as Record<string, unknown>) ?? {},
    uses: (r.uses as string[]) ?? [],
    remixedFrom: (r.remixed_from as string[]) ?? [],
    designs: Array.isArray(p.designs) ? (p.designs as ReaderImage['designs']) : [],
    references: Array.isArray(p.references) ? (p.references as ReaderImage['references']) : [],
    sheets: p.sheets && typeof p.sheets === 'object' ? (p.sheets as ReaderImage['sheets']) : null,
    setting: readSetting((p.challenge as { setting?: unknown } | undefined)?.setting),
    challengeCharacter: typeof (p.challenge as { character?: unknown } | undefined)?.character === 'string' ? ((p.challenge as { character: string }).character || null) : null,
  };
}

/** The feed (owner, 2026-10-08): newest first, or most liked as a labelled alternative. */
export async function feed(sql: Sql, sort: 'new' | 'liked', limit = 60, opts: { passageOnly?: boolean; remix?: boolean } = {}): Promise<ReaderImage[]> {
  // passageOnly (the audit, 2026-12-17): only images of a passage, filtered before the limit, so Moments isn't emptied
  // by a run of newer images made for no passage.
  const rows = await sql`
    select * from (${SELECT(sql)}) x
    ${opts.passageOnly ? sql`where x.chapter is not null and x.start_idx is not null and x.end_idx is not null` : sql``}
    ${opts.remix === undefined ? sql`` : sql`${opts.passageOnly ? sql`and` : sql`where`} ${opts.remix ? sql`` : sql`not`} coalesce(x.params ? 'challenge', false)`}
    order by ${sort === 'liked' ? sql`x.likes desc, x.created_at desc` : sql`x.created_at desc`}
    limit ${limit}`;
  return shown(sql, rows.map(shape));
}

/**
 * A chapter's pictures, by passage, for the reader (its galleries and the admins' picks for a moment). Remix challenge
 * pictures are left out (owner, 2026-11-08), and since 2026-11-10 have no passage at all (those published 10-11 Nov keep
 * an anchor row, which is never read). Every other place a picture appears (its own page, the feed, the sheets) is unchanged.
 */
export async function chapterImages(sql: Sql, chapter: number): Promise<Anchored<ReaderImage>[]> {
  const rows = await sql`select * from (${SELECT(sql)}) x where x.chapter = ${chapter} and not (x.params ? 'challenge') order by x.likes desc, x.created_at desc`;
  return (await shown(sql, rows.map(shape))).filter(hasPassage);
}

export async function imageByVersion(sql: Sql, versionId: string): Promise<ReaderImage | null> {
  if (!/^[0-9a-f-]{36}$/.test(versionId)) return null;
  const [row] = await sql`select * from (${SELECT(sql)}) x where x.version_id = ${versionId}`;
  return row ? (await shown(sql, [shape(row)]))[0] : null;
}

/**
 * Readers' published images of a character or a place, newest first (for its sheet page): those
 * whose recipe records it among the image's sheets, and (for a character) older images that added
 * a picked sheet of that character.
 */
export async function imagesWithSheet(sql: Sql, kind: 'character' | 'place', slug: string, name: string, limit = 48): Promise<ReaderImage[]> {
  const rows = await sql`select * from (${SELECT(sql)}) x where ${
    kind === 'place'
      ? sql`(x.params->'sheets'->>'place' = ${slug}
             or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(x.params->'designs') = 'array' then x.params->'designs' else '[]'::jsonb end) d
                        where d->>'kind' = 'location' and lower(d->>'entity') = lower(${name})))`
      : sql`(jsonb_exists(coalesce(x.params->'sheets'->'characters', '[]'::jsonb), ${slug})
             or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(x.params->'designs') = 'array' then x.params->'designs' else '[]'::jsonb end) d
                        where d->>'kind' = 'character' and d->>'entity' = ${name}))`
  } order by x.created_at desc limit ${limit}`;
  return shown(sql, rows.map(shape));
}

/** The element behind a version, whatever its status (for the author's hide and unhide, and moderation). */
export async function elementOf(sql: Sql, versionId: string) {
  if (!/^[0-9a-f-]{36}$/.test(versionId)) return null;
  const [row] = await sql`
    select e.id, e.status, e.created_by_fid, v.asset_sha256 from studio.element_versions v join studio.elements e on e.id = v.element_id
    where v.id = ${versionId} and e.element_type = 'image'`;
  return row ? { elementId: String(row.id), status: String(row.status), byFid: Number(row.created_by_fid), sha256: String(row.asset_sha256) } : null;
}

/**
 * Reported images waiting for a moderator (section 6): the latest report or rule-hide per image,
 * oldest first. Listing the queue in time order ranks nothing that readers see. Reporters' FIDs
 * are never selected: only each reason with its count, and the notes.
 */
export async function reportQueue(sql: Sql) {
  return sql`
    with last as (
      select distinct on (element_id) element_id, step, role, at from studio.removal_log
      where step in ('reported', 'hidden', 'dismissed') order by element_id, at desc)
    select e.id as element_id, e.status, e.created_by_fid, e.created_at, v.id as version_id, v.asset_sha256, v.asset_url,
           r.prompt, r.model, r.params, a.chapter, a.start_idx, a.end_idx, last.step as last_step, last.role as last_role, last.at as last_at,
           (select json_agg(json_build_object('reason', reason, 'n', n)) from (
              select reason, count(*)::int as n from studio.removal_log where element_id = e.id and step = 'reported' group by reason) x) as reasons,
           (select json_agg(note) from studio.removal_log where element_id = e.id and step = 'reported' and note is not null) as notes
    from last join studio.elements e on e.id = last.element_id
    join studio.element_versions v on v.element_id = e.id
    join studio.recipes r on r.id = v.recipe_id
    ${NO_CHALLENGE_ANCHOR(sql)}
    where last.step = 'reported' or (last.step = 'hidden' and last.role = 'rule')
    order by last.at
    limit 100`;
}

/** A recipe's challenge setting, if it has a well-formed one. */
function readSetting(s: unknown): ReaderImage['setting'] {
  const x = (s && typeof s === 'object' ? s : null) as { id?: unknown; text?: unknown; blocks?: unknown } | null;
  if (!x || typeof x.id !== 'string' || typeof x.text !== 'string' || !Array.isArray(x.blocks)) return null;
  return { id: x.id, text: x.text, blocks: x.blocks.filter((b): b is string => typeof b === 'string' && /^c\d+-b\d+$/.test(b)) };
}
