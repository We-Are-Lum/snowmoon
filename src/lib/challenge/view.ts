import 'server-only';
import type postgres from 'postgres';
import { CHALLENGE } from '../config';
import { bookCharacter } from '../images/designs';
import type { CardData, CardTile, CardWords, CharacterData } from '~/components/challenge-card';
import { startingSheets } from './entries';
import { challengePictures } from './pictures';
import { cardOf } from './cards';
import { learnMoreView, type LearnMoreView } from './learn-more-view';
import { basesOf, baseCountOf, firstRemixesOf, phase, shortDateText, windowText } from './rules';
import { FEED_PAGE, cursorOf } from './remixes';
import { homeOf } from './homes';
import { CHALLENGE_WORDING as W } from './wording';
import { CHALLENGE_LINKS, LANDING_WORDING as L } from './landing-wording';
import { callNameOf } from './names';
import { CHARACTER_REMIX } from '../character-remix';
import { styleLabel } from './make-wording';

/**
 * What /challenge and a character's page (/challenge/<slug>) show, as plain data with their words already written
 * (owner, 2026-11-08, the simpler challenge; it replaces the hub's cards of 2026-11-05). The public pages render it on
 * the server once CHALLENGE.public is on; before that, only admins see it, from GET /api/challenge/view (admins only)
 * in the browser, so no challenge words are in the HTML or the scripts that everyone else is served.
 * src/components/challenge-body.tsx and challenge-character.tsx draw it.
 *
 * - /challenge: the title, one line (what to do, and the deadline, from CHALLENGE.dates), "Rules" and "Every entry";
 *   then each character in CHALLENGE.characters' order (P5h): its name (a link to its page), its approved one line
 *   (src/lib/challenge/cards.ts, `line`, verbatim) and its bases (the browser shows them in a fresh random order per
 *   visit, P5g). Nothing else: no facts, "More about", "Where they appear", remixes or moments.
 * - /challenge/<slug>: the name, the one line, "Bases", then "Remixes": every published challenge picture of the
 *   character, the viewer's own and the owner's first remixes included, newest first (the database's order; no
 *   shuffle, no count: P5, P5i). Tapping any picture opens its remix screen.
 */
type Sql = postgres.Sql;

export interface ChallengeView {
  /** "Admins only for now": shown above the page while CHALLENGE.public is off. */
  adminNote: string | null;
  title: string;
  line: string;
  rulesLink: string;
  entriesLink: string;
  /** The hub's "Draft wording" mark: none since the owner approved its words (2026-11-06). */
  draftShort: string | null;
  notAffiliated: string;
  cards: { c: CardData; w: CardWords; home: { place: string; block: string; from: string } | null }[];
  /** The redesigned home (owner-approved 2026-11-11): the pitch, the window, the ways, the details and who joins later. */
  pitch: string;
  window: string;
  closes: string | null;
  /** After the close (owner, 2026-12-04): that it closed, and the link to "Remix a character"; the ways to take part go. */
  closed: { text: string; link: { href: string; text: string } | null } | null;
  ways: { n: string; title: string; tag: string; body: string; href: string | null; pending: string | null }[];
  details: { title: string; body: string[]; link?: { href: string; text: string } }[];
  joining: { slug: string; name: string; text: string; note: string }[];
}

export interface CharacterView {
  adminNote: string | null;
  back: string;
  c: CharacterData;
  w: CardWords;
  notAffiliated: string;
  /**
   * The redesigned page (Claude Design's handoff, screen 2; owner-approved 2026-11-11). Every word is written here.
   * - `learn`: "Learn more about {name}" (owner, 2026-11-12): one expander (src/lib/challenge/learn-more-view.ts), in
   *   place of "Read where {name} first appears" and "Read more"; the whole book only inside its fold (P9g).
   * - The design pass (owner, 2026-11-16): under the learn-more button, "Make your own {name}" and its line, then two
   *   choices, each with its head and line: "Start from a base" (the bases, each with "Remix this") and "Start from
   *   someone's remix" (the owner's first remixes, then every remix, newest first, each with "Remix this"). No "Remix
   *   {name}" button and no count of bases.
   * - `picked`: the owner's first remixes of the character (CHALLENGE.firstRemixes), under "First remixes by @naaate".
   * - the grid: the newest FEED_PAGE remixes; "Older remixes" opens the rest in the feed (/challenge/remixes), a page at
   *   a time. No count of remixes (P5i).
   */
  page: {
    learn: LearnMoreView;
    remixThis: string;
    makeHead: string;
    makeLine: string;
    fromBaseHead: string;
    fromBaseLine: string;
    fromRemixHead: string;
    fromRemixLine: string;
    /** Under "Make your own {name}", the in-page link to the remix choice (owner, 2026-11-16; DRAFT wording). */
    toRemix: string;
    everyShort: string;
    newestFirst: string;
    pickedHead: string;
    picked: CardTile[];
    older: { href: string; text: string } | null;
  };
}

const callName = callNameOf;

/** Where tapping a picture goes: its remix screen (R2), with the moment kept only while the moments are on. */
export const remixHref = (versionId: string, moment?: string | null) =>
  // After the close, "Remix this" opens Remix a character (the audit, Nate 2026-12-17).
  phase() === 'closed'
    ? CHARACTER_REMIX.open
      ? `${CHARACTER_REMIX.base}/make?from=${versionId}`
      : CHARACTER_REMIX.base
    : `/challenge/make?from=${versionId}${CHALLENGE.moments && moment ? `&moment=${encodeURIComponent(moment)}` : ''}`;

/** A character's page. */
export const characterHref = (slug: string) => `/challenge/${slug}`;

export function cardWords(name: string): CardWords {
  const C = L.cards;
  return { bases: C.bases, remixes: C.remixes, summary: C.summary, look: C.look, alt: L.pictureAltMoment(name), tapToRemix: C.tapToRemix, none: L.feedNoneFor(name) };
}

const adminNote = () => (CHALLENGE.public ? null : 'Admins only for now: everyone else gets “not found” here, and nothing opens until the owner opens it (CHALLENGE.public).');

type Tileable = { versionId: string; thumb: string | null; title?: string; byName: string | null; byFid: number };
const tile = (r: Tileable, label: string | null): CardTile => ({ versionId: r.versionId, thumb: r.thumb, title: r.title ?? '', byName: r.byName, byFid: r.byFid, href: remixHref(r.versionId), label });
/** A published challenge picture: its picture opens its page (/challenge/p/<id>), and "Remix this" its remix screen. */
const pictureTile = (r: Tileable): CardTile => ({ ...tile(r, null), page: `/challenge/p/${r.versionId}` });

/** A character's bases as tiles (every one; the browser shuffles them); before the picks, its newest published sheet. A base's label is its style's display label (STYLE_LABELS, owner 2026-11-12). */
async function basesTiles(sql: Sql | null, slug: string): Promise<{ bases: CardTile[]; note: string | null }> {
  const list = sql ? await startingSheets(sql, slug).catch(() => []) : [];
  const picked = basesOf(slug).length > 0;
  const name = callName(bookCharacter(slug)?.name ?? slug);
  const bases = list.slice(0, picked ? baseCountOf(slug) : 1).map((s) => tile(s, picked ? (s.style ? styleLabel(s.style) : L.baseLabel) : L.sheetLabel));
  return { bases, note: picked ? null : bases.length ? L.noBasesYet(name) : L.noBasesNoSheet(name) };
}

function cardFor(slug: string, bases: CardTile[], note: string | null): CardData {
  const name = callName(bookCharacter(slug)?.name ?? slug);
  return { slug, name, href: characterHref(slug), draft: CHALLENGE.cardsApproved ? null : W.draftShort, line: cardOf(slug)?.line ?? '', bases, note };
}

export async function challengeView(sql: Sql | null): Promise<ChallengeView> {
  const chars = CHALLENGE.characters.filter((s) => bookCharacter(s));
  const cards = await Promise.all(
    chars.map(async (slug) => {
      const { bases, note } = await basesTiles(sql, slug);
      const c = cardFor(slug, bases, note);
      const h = homeOf(slug);
      return { c, w: cardWords(c.name), home: h ? { place: h.place, block: h.block, from: L.home.homeFrom(h.block) } : null };
    }),
  );
  const H = L.home;
  const ph = phase();
  return {
    adminNote: adminNote(),
    title: W.title,
    line: L.line(),
    rulesLink: L.rulesLink,
    entriesLink: L.entriesLink,
    // Approved (owner, 2026-11-06; "reviewed by the coordinator, approved by the owner"): the hub's line and cards.
    draftShort: CHALLENGE.cardsApproved ? null : W.draftShort,
    notAffiliated: W.notAffiliated,
    cards,
    pitch: H.pitch,
    window: windowText(),
    closes: ph === 'closed' ? null : H.closes(shortDateText('closes')),
    closed: ph === 'closed' ? { text: H.closed(shortDateText('closes')), link: CHARACTER_REMIX.open ? { href: CHARACTER_REMIX.base, text: H.remixLink } : null } : null,
    ways: (ph === 'closed' ? [] : H.ways).map((w) => {
      const x = w as { link?: keyof typeof CHALLENGE_LINKS; pending?: string };
      const href = x.link ? CHALLENGE_LINKS[x.link] : null;
      return { n: w.n, title: w.title, tag: w.tag, body: w.body, href, pending: x.link && !href ? (x.pending ?? null) : null };
    }),
    details: [
      { title: H.newTitle, body: [H.newBody], link: { href: '/about', text: H.newLink } },
      { title: H.rulesTitle, body: [L.line()], link: { href: '/challenge/rules', text: L.rulesTitle } },
      { title: H.aboutTitle, body: [H.about] },
    ],
    // Characters still to join (CHALLENGE.joining) that aren't challenge characters yet: a tile with no picture.
    joining: Object.keys(CHALLENGE.joining)
      .filter((s) => !CHALLENGE.characters.includes(s) && bookCharacter(s))
      .map((s) => {
        const name = bookCharacter(s)!.name;
        return { slug: s, name, text: H.joins(name), note: H.joinsNote };
      }),
  };
}

/** A character's page, or null for a slug that isn't one of CHALLENGE.characters (the page then answers 404). */
export async function characterView(sql: Sql | null, slug: string): Promise<CharacterView | null> {
  if (!CHALLENGE.characters.includes(slug) || !bookCharacter(slug)) return null;
  const { bases, note } = await basesTiles(sql, slug);
  // Every published challenge picture (no filter, limit or order beyond the database's newest first), then this
  // character's: its remixes, the viewer's own and the owner's first remixes included.
  const all = sql ? await challengePictures(sql, { until: CHALLENGE.dates.closes }).catch(() => []) : [];
  const mine = all.filter((p) => p.character === slug);
  const remixes = mine.slice(0, FEED_PAGE).map(pictureTile);
  const c: CharacterData = { ...cardFor(slug, bases, note), remixes };
  const P = L.character;
  // The owner's first remixes, in the configured order, by element or version id (as entries.ts reads them).
  const firsts = firstRemixesOf(slug);
  const picked = firsts.map((id) => mine.find((p) => p.versionId === id || p.elementId === id)).filter((p): p is NonNullable<typeof p> => Boolean(p)).map(pictureTile);
  const older = mine.length > FEED_PAGE ? { href: `/challenge/remixes?character=${slug}&before=${encodeURIComponent(cursorOf(mine[FEED_PAGE - 1]))}`, text: L.feedOlder } : null;
  return {
    adminNote: adminNote(),
    back: L.back,
    c,
    w: cardWords(c.name),
    notAffiliated: W.notAffiliated,
    page: {
      learn: learnMoreView(slug, c.name),
      remixThis: P.remixThis,
      makeHead: P.makeHead(c.name),
      makeLine: phase() === 'closed' ? W.makeLineClosed() : P.makeLine,
      fromBaseHead: P.fromBaseHead,
      fromBaseLine: P.fromBaseLine(c.name),
      fromRemixHead: P.fromRemixHead,
      fromRemixLine: P.fromRemixLine,
      toRemix: P.toRemix,
      everyShort: L.feedTitle,
      newestFirst: P.newestFirst,
      pickedHead: L.firstRemixesHead,
      picked,
      older,
    },
  };
}
