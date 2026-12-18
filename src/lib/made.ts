import 'server-only';
import type postgres from 'postgres';
import { feed, type ReaderImage } from './images/data';
import { byline } from './images/byline';
import { passageLabel } from './images/passage';
import { noPassageHref } from './images/no-passage';
import { bookCharacter } from './images/designs';
import { callNameOf } from './challenge/names';
import { listPublishedPartB } from './voice/part-b-server';
import { takesOn } from './voice/publish-deps';
import { publicUrl } from './voice/public-store';
import { recipePassageLabel } from './voice/passage';
import { ownMedia, publicCatalogue, sceneHandleFor, shownVersion } from './adaptation-pages';
import { posterFor } from './scene-delivery';
import { MADE_WORDS as W, type MadeKind } from './made-words';
import { AI_LABEL, readerImageView } from './ai-declared';
import type { RecipeView } from './recipe-view';
import { challengeRemix } from './challenge/rules';

/**
 * "Everything made" (the audit's redesign, Nate 2026-12-17): everything people made here that is already public on its
 * own page, newest first, one list: published Part B storyboards, entered Part A takes, readers' pictures, remix pictures
 * and published scenes (adaptations). Read-only, from the same sources each item's own page reads; nothing that page
 * doesn't already show. Ordered by time only, never by likes or payment (P5, P7); no counts.
 */
type Sql = postgres.Sql;

export type { MadeKind } from './made-words';
export interface MadeItem {
  kind: MadeKind;
  id: string;
  href: string;
  title: string;
  by: string | null;
  at: string;
  picture: string | null;
  alt: string;
  /** What the AI label's ⓘ says for this item. */
  ai: string;
  /** The AI label's visible text, and the recipe sheet it opens (P1, P2: one tap to how it was made). */
  label: string;
  view: RecipeView;
}

/** The recipe sheet for an item whose full recipe is on its own page (a storyboard, a take, a scene). */
const sheet = (o: { href: string; whose: string; what: string; by: string; at: string }): RecipeView => ({
  file: '',
  github: o.href,
  whose: o.whose,
  full: { href: o.href, text: W.sheet.full },
  what: o.what,
  model: null,
  prompt: null,
  inputs: [],
  published: { by: o.by, when: o.at.slice(0, 10), whenIso: o.at },
});

const UNTIL = 60;
const okBefore = (b: string | null | undefined) => (b && !Number.isNaN(Date.parse(b)) ? new Date(b).toISOString() : null);

async function storyboards(sql: Sql, limit: number, before: string | null): Promise<MadeItem[]> {
  const list = await listPublishedPartB(sql, { limit, before }).catch(() => []);
  return list.map((s) => ({
    kind: 'storyboard',
    id: s.id,
    href: s.href,
    title: s.title,
    by: s.maker,
    at: s.publishedAt,
    picture: s.picture,
    alt: W.alt.storyboard(s.title),
    ai: W.ai.storyboard,
    label: W.label.storyboard(s.maker ?? 'a reader'),
    view: sheet({ href: s.href, whose: W.sheet.storyboardWhose(s.maker ?? 'a reader'), what: W.sheet.storyboardWhat(s.title), by: s.maker ?? 'a reader', at: s.publishedAt }),
  }));
}

/** Entered Part A takes: live (not taken down) and shown (not hidden), newest first; the take's own page is public. */
async function takes(sql: Sql, limit: number, before: string | null): Promise<MadeItem[]> {
  if (!takesOn()) return [];
  const rows = await sql<{ id: string; at: Date; recipe: Record<string, unknown>; files: { role: string; key: string }[] }[]>`
    select id::text, published_at as at, recipe, files from studio.voice_publications
    where kind = 'take' and taken_down_at is null and hidden_at is null ${before ? sql`and published_at < ${before}` : sql``}
    order by published_at desc limit ${limit}`.catch(() => []);
  return rows.map((r) => {
    const rec = r.recipe as { performer?: { name?: string | null }; speech?: { title?: string } };
    const speech = rec.speech?.title ?? W.take;
    const part = recipePassageLabel(rec.speech);
    const title = part ? `${speech}, ${part}` : speech;
    const pic = r.files.find((f) => f.role === 'picture');
    const by = rec.performer?.name ?? 'a reader';
    const at = new Date(r.at).toISOString();
    return {
      kind: 'take' as const,
      id: r.id,
      href: `/ephelion/take/${r.id}`,
      title,
      by: rec.performer?.name ?? null,
      at,
      picture: pic ? publicUrl(pic.key) : null,
      alt: W.alt.take(title),
      ai: W.ai.take,
      label: W.label.take(by),
      view: sheet({ href: `/ephelion/take/${r.id}`, whose: W.sheet.takeWhose(by), what: W.sheet.takeWhat(title), by, at }),
    };
  });
}

/** Readers' pictures and remix pictures: the site's own image feed (published, shown), split by kind. */
function fromImage(im: ReaderImage): MadeItem {
  const by = byline(im.byName, im.byFid);
  const remix = Boolean(im.challengeCharacter);
  const anchored = im.chapter !== null && im.start !== null && im.end !== null;
  const title = remix
    ? W.remixOf(callNameOf(bookCharacter(im.challengeCharacter!)?.name ?? im.challengeCharacter!))
    : anchored
      ? `Chapter ${im.chapter} · ${passageLabel(im.chapter!, im.start!, im.end!) ?? ''}`.replace(/ · $/, '')
      : W.picture;
  return {
    kind: remix ? 'remix' : 'picture',
    id: im.versionId,
    href: (remix ? noPassageHref(im.versionId, im.challengeCharacter) : null) ?? `/image/${im.versionId}`,
    title,
    by,
    at: im.createdAt,
    picture: im.url,
    alt: `AI-generated image: ${im.userPrompt.split(/(?<=[.!?])\s/)[0]}`,
    ai: remix ? W.ai.remix : W.ai.picture,
    label: AI_LABEL.imageBy(by),
    view: readerImageView({ versionId: im.versionId, by, prompt: im.userPrompt, chapter: im.chapter, remix: challengeRemix(im.challengeCharacter, im.createdAt), where: anchored ? passageLabel(im.chapter!, im.start!, im.end!) : null, date: im.createdAt.slice(0, 10) }),
  };
}

async function images(sql: Sql, limit: number, before: string | null, kind: 'picture' | 'remix' | null): Promise<MadeItem[]> {
  // The feed has no "before": read a window wide enough for this page, then cut by time and kind. The first page of
  // every kind (the home page's "Just made", /made) needs only the newest few (2026-12-17: 400 slowed the home page).
  const list = await feed(sql, 'new', !kind && !before ? limit : 400).catch(() => []);
  return list
    .map(fromImage)
    .filter((x) => (!kind || x.kind === kind) && (!before || x.at < before))
    .slice(0, limit);
}

/** Published scenes: each adaptation's shown version on its maker's page. */
async function adaptations(before: string | null): Promise<MadeItem[]> {
  const cat = await publicCatalogue().catch(() => []);
  const out: MadeItem[] = [];
  for (const { adaptation } of cat) {
    const v = await shownVersion(adaptation.owner, adaptation.id).catch(() => null);
    if (!v) continue;
    const handle = await sceneHandleFor(adaptation.owner).catch(() => null);
    if (!handle) continue;
    const at = new Date(v.createdAt).toISOString();
    if (before && at >= before) continue;
    out.push({
      kind: 'adaptation',
      id: `${adaptation.id}`,
      href: `/@${handle}/${adaptation.id}`,
      title: adaptation.title,
      by: `@${handle}`,
      at,
      picture: posterFor(ownMedia(v.recipe.video_url), ownMedia(v.recipe.poster_url)),
      alt: W.alt.adaptation(adaptation.title),
      ai: W.ai.adaptation,
      label: W.label.adaptation(`@${handle}`),
      view: sheet({ href: `/@${handle}/${adaptation.id}`, whose: W.sheet.sceneWhose(adaptation.title, `@${handle}`), what: W.sheet.sceneWhat(adaptation.title), by: `@${handle}`, at }),
    });
  }
  return out;
}

/**
 * The home page's "Just made" (Nate, 2026-12-17): at most `perKind` of each kind, the newest of each, then all of them
 * newest first, so pictures, remixes, takes and storyboards all appear even when one kind was made most lately. /made
 * keeps listMade (every item, newest first).
 */
export async function listMadeMix(sql: Sql | null, perKind = 2): Promise<MadeItem[]> {
  if (!sql) return [];
  const n = Math.min(Math.max(perKind, 1), 6);
  const [sb, tk, pics, rmx, ad] = await Promise.all([
    storyboards(sql, n, null),
    takes(sql, n, null),
    feed(sql, 'new', n, { remix: false }).catch(() => []),
    feed(sql, 'new', n, { remix: true }).catch(() => []),
    adaptations(null),
  ]);
  return [...sb, ...tk, ...pics.map(fromImage), ...rmx.map(fromImage), ...ad.slice(0, n)].sort((a, b) => b.at.localeCompare(a.at));
}

/**
 * One page of everything made, newest first: of one kind, or of every kind; `before` (an ISO time) for the next page.
 * `more` is whether anything older may follow.
 */
export async function listMade(sql: Sql | null, opts: { kind?: MadeKind | null; limit?: number; before?: string | null } = {}): Promise<{ items: MadeItem[]; more: boolean }> {
  if (!sql) return { items: [], more: false };
  const limit = Math.min(Math.max(opts.limit ?? 24, 1), UNTIL);
  const before = okBefore(opts.before);
  const k = opts.kind ?? null;
  const n = limit + 1;
  const parts = await Promise.all([
    !k || k === 'storyboard' ? storyboards(sql, n, before) : [],
    !k || k === 'take' ? takes(sql, n, before) : [],
    !k || k === 'picture' || k === 'remix' ? images(sql, n, before, k === 'picture' || k === 'remix' ? k : null) : [],
    !k || k === 'adaptation' ? adaptations(before) : [],
  ]);
  const all = parts.flat().sort((a, b) => b.at.localeCompare(a.at));
  return { items: all.slice(0, limit), more: all.length > limit };
}
