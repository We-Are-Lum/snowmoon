/**
 * The words of "Everything made" (/made), the home page's "Now open" card and its "Just made" (the audit's redesign,
 * Nate 2026-12-17). Drafted by the coding agent (Claude, a closed model by Anthropic); reread by Nate on 2026-12-17
 * ("the on-screen texts … are fine as written"), so no "Draft wording" mark is shown. No client-only or server-only imports, so both sides can read it.
 */
export type MadeKind = 'storyboard' | 'take' | 'picture' | 'remix' | 'adaptation';

export const MADE_KINDS: MadeKind[] = ['storyboard', 'take', 'picture', 'remix', 'adaptation'];

export const MADE_WORDS = {
  draft: 'Draft wording',
  /** /made */
  title: 'Everything made',
  lead: 'Everything people have made and published here, newest first. Each opens its own page, with how it was made.',
  all: 'All',
  /** The filter's chips, and each tile's kind. */
  kinds: { storyboard: 'Storyboards', take: 'Takes', picture: 'Pictures', remix: 'Remixes', adaptation: 'Adaptations' } as Record<MadeKind, string>,
  kind: { storyboard: 'Storyboard', take: 'Take', picture: 'Picture', remix: 'Remix', adaptation: 'Adaptation' } as Record<MadeKind, string>,
  filterLabel: 'Show',
  by: (name: string | null) => (name ? `by ${name}` : 'by a reader'),
  none: 'Nothing published here yet.',
  noneOf: (kind: string) => `No ${kind.toLowerCase()} published yet.`,
  more: 'Show older',
  newest: 'Newest first',
  take: 'A take',
  picture: 'Picture',
  remixOf: (name: string) => `A remix of ${name}`,
  /** What each kind's AI label says (its ⓘ). */
  ai: {
    storyboard: 'Storyboard: pictures made with AI, set to a person’s performance',
    take: 'Take: a person’s performance, converted to Lord Ephelion’s voice with AI, over a picture made with AI',
    picture: 'Picture: AI-generated',
    remix: 'Remix: AI-generated',
    adaptation: 'Scene: its pictures were made with AI',
  } as Record<MadeKind, string>,
  alt: {
    storyboard: (title: string) => `The first picture of a storyboard of “${title}”, made with AI`,
    take: (title: string) => `The picture of a take of “${title}”, made with AI`,
    adaptation: (title: string) => `The poster of ${title}, made with AI`,
  },
  /** The AI label's visible text on each tile (it opens the recipe sheet). */
  label: {
    storyboard: (by: string) => `AI pictures · by ${by}`,
    take: (by: string) => `AI voice and picture · by ${by}`,
    adaptation: (by: string) => `AI pictures · by ${by}`,
  },
  /** The recipe sheet behind a storyboard's, a take's or a scene's label; its full recipe is on its own page. */
  sheet: {
    storyboardWhose: (by: string) => `AI-generated pictures, not by the author. The storyboard is by ${by}; the take is its performer’s.`,
    storyboardWhat: (title: string) => `A storyboard of “${title}”, Part B of the Ephelion challenge: ready-made pictures, made with AI, set to a person’s take.`,
    takeWhose: (by: string) => `AI-generated voice and picture, not by the author. Performed by ${by}.`,
    takeWhat: (title: string) => `A take of “${title}”: a person’s performance, converted to Lord Ephelion’s voice with AI, over a picture made with AI.`,
    sceneWhose: (title: string, by: string) => `AI-generated pictures, not by the author. ${title} is by ${by}.`,
    sceneWhat: (title: string) => `${title}, a scene made from the book: its pictures were made with AI.`,
    full: 'Its page, with the full recipe →',
  },
  /** Home: "Just made", every kind. */
  justMade: 'Just made',
  everything: 'Everything made →',
  /** Home: "Now open". */
  nowOpen: 'Now open',
} as const;
