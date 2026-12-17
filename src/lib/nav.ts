/**
 * The app's destinations, shared by the desktop rail and the phone menu sheet. The book's own
 * ways in (Read, Listen, Glossary) sit under "Book". About is the ? beside the menu (phone) and a
 * link at the foot of the rail (desktop); the podcast feed is linked from the Listen pane.
 */
export interface NavItem {
  key: string;
  label: string;
  href: string;
  /** Right-aligned note: the chapter, a count, or a word. */
  meta?: string;
  /** Shown indented under this item; an item with children is a heading, not a link. */
  children?: NavItem[];
}

import { ADAPTATIONS, VOICE } from './config';
import { CHARACTER_REMIX } from './character-remix';
import { PART_B } from './voice/part-b';
import { PART_B_WORDS } from './voice/part-b-words';

/**
 * The challenge item (owner, 2026-12-04, in place of "Remix challenge"): "Voice Lord Ephelion" to /ephelion, with
 * "Until 11 Dec" beside it, while Part A takes entries (VOICE.closes); from its close, "Challenges" (/challenges), the
 * past challenges with their results pages. The date beside it is written from VOICE.closes (its last minute), never
 * by hand.
 */
export function challengeItem(now: Date = new Date(), partB: boolean = PART_B.open): NavItem {
  const closes = Date.parse(VOICE.closes);
  // While Part B is open (PART_B.open, Nate 2026-12-13): a "Challenges" heading over Part B and the past challenges.
  // When it closes, the single "Challenges" item again. Labels in PART_B_WORDS (DRAFT).
  if (now.getTime() >= closes && partB)
    return {
      key: 'challenge',
      label: PART_B_WORDS.menuHeading,
      href: '/challenges',
      children: [
        { key: 'part-b', label: PART_B_WORDS.menuPartB, href: '/storyboard/part-b' },
        { key: 'past-challenges', label: PART_B_WORDS.menuPast, href: '/challenges' },
      ],
    };
  if (now.getTime() >= closes) return { key: 'challenge', label: 'Challenges', href: '/challenges' };
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', day: 'numeric', month: 'short' }).format(new Date(closes - 60_000));
  return { key: 'challenge', label: 'Voice Lord Ephelion', href: '/ephelion', meta: `Until ${day}` };
}

/**
 * `groups`: the person signed in on the website is a member of a working group (src/lib/groups/menu.ts asks the server).
 * Then "Working groups" comes last (Nate, 2026-12-06); for everyone else it isn't there at all.
 */
export function navItems(last: number, adaptations: number, now: Date = new Date(), opts: { groups?: boolean; partB?: boolean } = {}): NavItem[] {
  // The challenge of the moment first, above everything else, in both its states (owner, 2026-12-06). Then the order
  // of 2026-10-29 (the next-version plan): Adaptations, the Book, References (once Pictures), Minpentai and the
  // Assistant. Read stays one tap away on the home page and in the reader.
  const items: NavItem[] = [
    challengeItem(now, opts.partB ?? PART_B.open),
    // "Everything made" (the audit's redesign, Nate 2026-12-17): every kind of public work, newest first. DRAFT label.
    { key: 'made', label: 'Everything made', href: '/made' },
    { key: 'adaptations', label: 'Adaptations', href: '/adaptations', meta: adaptations ? 'Watch · remix' : undefined },
    {
      key: 'book',
      label: 'Book',
      href: `/chapter/${last}`,
      children: [
        { key: 'read', label: 'Read', href: `/chapter/${last}`, meta: `Ch ${last}` },
        { key: 'listen', label: 'Listen', href: `/chapter/${last}?view=listen` },
        // Opened from the reader, the link carries the reading place (?from=c3-b42) for "Back" (app-shell.tsx).
        { key: 'glossary', label: 'Glossary', href: '/glossary' },
        // Quote cards under Book (the audit's redesign, Nate 2026-12-17; before, only /about linked them). DRAFT label.
        { key: 'cards', label: 'Quote cards', href: '/cards' },
      ],
    },
    // References and, under it, "Remix a character" (owner, 2026-12-04): the challenge's remix screen as a standing tool.
    {
      key: 'pictures',
      label: 'References',
      href: '/references',
      children: [
        { key: 'references', label: 'Browse', href: '/references' },
        ...(CHARACTER_REMIX.open ? [{ key: 'remix-a-character', label: CHARACTER_REMIX.label, href: CHARACTER_REMIX.base }] : []),
      ],
    },
    {
      key: 'minpentai',
      label: 'Minpentai',
      href: '/minpentai?mode=learn',
      // Learn opens the course where you left it, or its first step; Play opens free play (owner, 2026-10-16).
      children: [
        { key: 'mp-learn', label: 'Learn', href: '/minpentai?mode=learn' },
        { key: 'mp-play', label: 'Play', href: '/minpentai?mode=free' },
      ],
    },
    { key: 'assistant', label: 'Assistant', href: '/assistant' },
  ];
  if (opts.groups) items.push({ key: 'groups', label: 'Working groups', href: '/groups' });
  // Adaptations are out of view for now (ADAPTATIONS.visible).
  return items.filter((i) => i.key !== 'adaptations' || ADAPTATIONS.visible);
}
/** Destinations shown as coming, as text, not links. None now: References (once Pictures) is open as a trial. */
export const COMING: { label: string; meta: string }[] = [];
