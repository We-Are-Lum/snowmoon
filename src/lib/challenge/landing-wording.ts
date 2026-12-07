/**
 * The words of /challenge as a landing page and of its feed, /challenge/remixes (owner, 2026-11-04). DRAFT wording,
 * drafted by the coding agent (Claude, a closed model by Anthropic) for the owner's review. Kept apart from
 * wording.ts so that shared file changes little. No date is written here (scripts/test-challenge.ts fails if one is).
 */
import { phase, shortDateText } from './rules';

/**
 * Shown only before the open date, right after "Entries open … and close …", on /challenge and the sheet pages (owner,
 * 2026-11-07, his words, approved): remixing works from the flip, but those pictures can't be entered.
 */
export const LANDING_BEFORE_OPEN = 'Pictures made before then are for trying it out, and can’t be entered.';

export const LANDING_WORDING = {
  /** The sheet pages' copy of the line, starting at "Entries …" (owner, 2026-11-07: no "Pick a character.", then no "Tap a picture to remix it."). */
  /**
   * A challenge character's version that isn't one of its bases, while pictures are the entries (owner, 2026-11-26, from
   * @garance's feedback: Remix jumped to /challenge with no word of why). The button goes to the character's card there.
   */
  chooseStart: 'Choose a starting point',
  notStartingPoint: (name: string) => `This version isn’t a starting point. Choose one of ${name}’s on the challenge page.`,
  sheetLine: (now: ReturnType<typeof phase> = phase()) => LANDING_WORDING.line(now).replace(/^Pick a character\. Tap a picture to remix it\. /, ''),
  /**
   * The short page's one line (owner, 2026-11-04: "one line on what to do"): what to do, then when, from
   * CHALLENGE.dates. Draft wording.
   */
  line: (now: ReturnType<typeof phase> = phase()) =>
    now === 'closed'
      ? `Entries closed ${shortDateText('closes')}. Every remix is below.`
      : `Pick a character. Tap a picture to remix it. Entries ${now === 'before' ? `open ${shortDateText('opens')} and ` : ''}close ${shortDateText('closes')}.${now === 'before' ? ` ${LANDING_BEFORE_OPEN}` : ''}`,
  rulesLink: 'Rules',
  rulesTitle: 'The rules',
  countsHead: 'Entrants so far',
  // The hub's cards (branch challenge-moments, 2026-11-05; docs/proposals/challenge-moments.md §1.3). Draft wording.
  cards: {
    bases: 'Bases',
    remixes: 'Remixes',
    showMore: 'Show more',
    /** P5g's fourth exception (owner, 2026-11-05, answer 3): the curated list says whose it is. */
    moments: 'Moments picked by @naaate',
    more: (name: string) => `More about ${name}`,
    less: (name: string) => `Less about ${name}`,
    summary: 'This edition’s summary',
    look: 'Look invented by this edition: the book doesn’t describe it.',
    appears: (name: string) => `Where ${name} appears in the book`,
    appearsCount: '{n} passages, chapters {a} to {b}',
    loading: 'Loading…',
    failed: 'Couldn’t load the passages. Try again.',
    readIt: 'Read it →',
    chapter: 'Chapter {n}',
    tapToRemix: 'Remix this picture',
  },
  /** The base's tile when its style has no name. */
  baseLabel: 'Base',
  sheetLabel: 'Sheet',
  /**
   * The heading over the owner's first remixes of a character (owner, 2026-11-04: a heading over the row, not a label
   * on each picture), and the slot for one that doesn't exist yet.
   */
  firstRemixesHead: 'First remixes by @naaate',
  firstRemixEmpty: 'Not here yet',
  /** Before a picture is tapped. */
  pickFirst: 'Tap a picture to remix it',
  remix: 'Remix',
  seeBase: 'See this base',
  seeSheet: 'See this sheet',
  seeRemix: 'See this remix',
  /** Before the character's base is picked (CHALLENGE.bases empty). */
  noBasesYet: (name: string) => `${name}’s base isn’t picked yet. Until it is, remix any published sheet of ${name}.`,
  noBasesNoSheet: (name: string) => `${name}’s base isn’t picked yet, and no sheet of ${name} is published yet.`,
  remixesHead: 'Remixes',
  remixesNote: 'A random few from every published remix, picked again on each visit.',
  remixesNone: 'No remixes yet. Be the first: pick a character above.',
  remixesNoScript: 'Turn on JavaScript to see a random few here, or see them all.',
  seeAll: 'See all remixes',
  howHead: 'How it works',
  // The feed.
  feedTitle: 'Every remix',
  feedNote: 'Newest first.',
  feedAll: 'All',
  feedNone: 'No remixes yet.',
  feedNoneFor: (name: string) => `No remixes of ${name} yet.`,
  feedOlder: 'Older remixes',
  feedNewest: 'Back to the newest',
  // Every submission (branch contest, 2026-11-04). Draft wording.
  entriesLink: 'Every entry',
  entriesTitle: 'Every entry',
  filterLabel: 'Filter by character',
  entriesOrderLabel: 'Order',
  entriesNewest: 'Newest first',
  entriesShuffled: 'Shuffled',
  entriesNone: 'No entries yet.',
  entriesNoneFor: (name: string) => `No entries for ${name} yet.`,
  back: '← The remix challenge',
  /**
   * The redesigned home (Claude Design's handoff, owner-approved 2026-11-11). The pitch is the owner's (approved). The
   * "Remix a picture" card's line is the owner's (2026-11-11: posting alone isn't entering); its tag, the three details'
   * titles and "About the pictures" were approved by the owner the same evening.
   * The other two ways, "Add a backstory" and "Join the collab", are shown without amounts (owner, 2026-11-11).
   */
  home: {
    pitch: 'Help find the characters you’d love, hate, or can’t stop thinking about.',
    closes: (when: string) => `Entries close ${when}.`,
    /** After the close (owner, 2026-12-04: /challenge stays as the challenge's closed page). DRAFT wording. */
    closed: (when: string) => `Entries closed ${when}. Every entry is listed; remixing goes on under References.`, // reread by the owner (2026-12-05, #281)
    remixLink: 'Remix a character', // the owner's name for the standing tool (2026-12-04)
    ways: [
      // The owner's words (2026-11-12): card 1 is a complete entry on its own. "eligible for prizes" is added only once the
      // rewards are in the rules.
      { n: '1', title: 'Remix a picture', tag: 'START HERE', body: 'Remix a character: pick one, describe your change, publish, then post it and submit your post. That’s a full entry. You can stop here.' },
      // The owner's words (2026-11-11). The link is CHALLENGE_LINKS.bounty; until it is set, the line ends "(bounty opens soon)".
      // Tagged "Extra credit" (owner, 2026-11-12).
      { n: '2', title: 'Add a backstory', tag: 'Extra credit', body: 'Give your picture a backstory of one to three paragraphs, in your own words, and submit it to the poidh bounty:', link: 'bounty' as const, pending: '(bounty opens soon)' },
      // The owner's words (2026-11-11). The link is CHALLENGE_LINKS.collab; until it is set, the line ends "(link coming soon)".
      // Tagged "Optional" (owner, 2026-11-12).
      { n: '3', title: 'Join the collab', tag: 'Optional', body: 'Farcaster accounts with a high enough Neynar score can join the Snowmoon collab, to chat, give feedback and work on Snowmoon together:', link: 'collab' as const, pending: '(link coming soon)' },
    ],
    newTitle: 'New to Snowmoon?',
    /** About the book, not the contest (owner, 2026-11-12, his words), then a link to /about. */
    newBody: 'Snowmoon is a novel by Vitalik Buterin, published under GPL-3.0. This site is an independent adaptation, not affiliated with him.',
    newLink: 'Learn more',
    rulesTitle: 'Rules',
    aboutTitle: 'About the pictures',
    about: 'Every picture here is AI-generated. Each one names its model, and closed models name their maker. Lists are newest first.',
    /** The owner's words (2026-11-11). */
    joins: (name: string) => `${name} joins mid-challenge.`,
    joinsNote: 'joins mid-challenge',
    homeFrom: (block: string) => `the book, ${block}`,
  },
  /**
   * A character's redesigned page (Claude Design's handoff, screen 2). Approved (owner, 2026-11-11): "newest first".
   * DRAFT until the owner's OK: "Remix this" and the looks line. The design pass (owner, 2026-11-16) replaced "Starting
   * pictures", "Every remix of {name}", "Remix {name}" and "{n} bases" with "Make your own {name}" and its two choices.
   */
  character: {
    newestFirst: 'newest first',
    remixThis: 'Remix this',
    // The design pass (owner, 2026-11-16, his words via the coordinator). DRAFT until the owner approves the page: "Make
    // your own {name}", its line, the two choices' heads and lines.
    makeHead: (name: string) => `Make your own ${name}`,
    makeLine: 'Start from a picture, describe what to change, then publish and post it.',
    fromBaseHead: 'Start from a base',
    fromBaseLine: (name: string) => `${name}’s starting looks.`,
    fromRemixHead: 'Start from someone’s remix',
    fromRemixLine: 'Build on what others made. They’re credited.',
    // A small link under "Make your own {name}" to the remix choice (owner, 2026-11-16: it matches the heading, which
    // keeps "someone’s"). DRAFT wording until the owner approves it.
    toRemix: 'or start from someone’s remix ↓',
    // "Learn more about {name}" (owner, 2026-11-12): one expander, replacing "Read where {name} first appears" and "Read
    // more". The heads are the owner's; the ⓘ's words and the "Draft wording" mark are DRAFT (coding agent).
    learnMore: (name: string) => `Learn more about ${name}`,
    whoHead: (pronoun: 'he' | 'she') => (pronoun === 'she' ? 'Who she is.' : 'Who he is.'),
    startText: 'At the start.',
    drivesHead: (pronoun: 'he' | 'she') => (pronoun === 'she' ? 'What drives her.' : 'What drives him.'),
    inventHead: 'Room to invent.',
    glossaryLink: 'In the glossary →',
    draft: 'Draft wording',
    looks: (name: string) => `The book doesn’t describe ${name}’s looks. Every picture’s look is this edition’s.`,
    // "Read more"'s facts (owner, 2026-11-12: ADD the first-layer facts). DRAFT wording (coding agent): the note and the chip.
    factsNote: 'From chapters 1 to 14. Each line is this edition’s; the quote under it is the book’s, word for word.',
    factChip: (n: number) => `Ch ${n}`,
  },
  untitled: (name: string) => `${name}, remixed`,
  pictureAlt: (name: string) => `AI-generated front view of ${name}`,
  /** A challenge picture or a card's picture (branch challenge-moments). */
  pictureAltMoment: (name: string) => `AI-generated picture of ${name}`,
};

/** The two outside links on the challenge home (owner, 2026-11-11). Null until the owner gives them: the card says so.
 * The bounty (owner, 2026-11-12): poidh.xyz's bounty 1546, "Snowmoon Character Backstory", id 560 on the contract. It
 * goes live only with Terms §6e's bounty sentences (branch terms-6e-poidh). */
export const CHALLENGE_LINKS: { bounty: string | null; collab: string | null } = { bounty: 'https://poidh.xyz/base/bounty/1546', collab: 'https://collab.venturetothex.com/c/snowmoon' };
