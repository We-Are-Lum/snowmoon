/**
 * Part B's sign-in prompt, its link from /ephelion and its menu items (Nate, 2026-12-13). Words by the coding agent
 * (Claude, a closed model by Anthropic). signIn, line and link: reread by Nate on 2026-12-13 ("both #322 texts are fine
 * as written"); the menu's on 2026-12-13 ("the three menu labels are fine as written").
 */
export const PART_B_WORDS = {
  /** /storyboard/part-b to a signed-out visitor: one line above the site's sign-in. Reread 2026-12-13. */
  signIn: 'Sign in to take part.',
  /** /ephelion, under Part A's line: one line, then the link to /storyboard/part-b. Reread 2026-12-13. */
  line: 'Part B is open: set ready-made pictures to a take the team has chosen.',
  link: 'Make a storyboard',
  /** The menu while Part B is open (Nate, 2026-12-13): a "Challenges" heading over these two. Reread 2026-12-13. */
  menuHeading: 'Challenges',
  menuPartB: 'Storyboard Lord Ephelion',
  menuPast: 'Past challenges',
} as const;

/** Part A's winning take as a Part B choice (Nate, 2026-12-15): its card's credit line. Reread by Nate on 2026-12-15 ("The credit line reads right"). */
export const PART_B_CHOICE = {
  winner: (name: string) => `Part A’s winning take, by ${name}`,
} as const;

/**
 * Publishing a Part B storyboard (Nate, 2026-12-15): the board's Publish step and the public page. Words by the coding
 * agent (Claude, a closed model by Anthropic), reread by Nate on 2026-12-15 with two changes of his ("the pictures you
 * chose, over the take"; the post: "My storyboard of Lord Ephelion's speech "…", in the Snowmoon challenge.").
 */
export const PART_B_PUBLISH = {
  // The board, step 5.
  head: 'Publish your storyboard',
  intro: 'Publishing makes a page anyone with its link can watch: the pictures you chose, over the take, your name, and each picture’s recipe. Only the version you publish is shown; everything else stays private. You can unpublish it at any time.',
  publish: (v: number) => `Publish version ${v}`,
  saveFirst: 'Save first',
  publishedButton: 'Published',
  empty: (n: number) => `Every shot needs a picture before you publish: ${n} ${n === 1 ? 'is' : 'are'} empty.`,
  published: (v: number) => `Version ${v} is published.`,
  newer: (v: number) => `Your newest is version ${v}: publishing it replaces this one, at a new link.`,
  replace: (v: number) => `Publish version ${v} in its place? The old link stops working, and the new version has its own link.`,
  open: 'Open its page ›',
  unpublish: 'Unpublish',
  unpublishAsk: 'Unpublish it? Its page stops showing it, to anyone. You can publish again later, at a new link.',
  unpublished: 'It is unpublished.',
  failed: 'It could not be published. Try again in a moment.',
  unpublishFailed: 'It could not be unpublished. Try again in a moment.',
  share: {
    head: 'Share your storyboard',
    text: (speech: string) => `My storyboard of Lord Ephelion’s speech “${speech}”, in the Snowmoon challenge.`,
    on: (network: string) => `Post it on ${network}`,
    copy: 'Copy the storyboard’s link',
    field: 'The storyboard’s link',
  },
  // The public page, /ephelion/storyboard/<id>.
  kicker: 'Challenge · Lord Ephelion · Part B',
  by: (name: string | null) => (name ? `A storyboard by ${name}` : 'A storyboard'),
  made: (name: string | null) => `${name ?? 'Its maker'} chose the pictures, their order, and when each starts and ends.`,
  take: (performer: string | null) => (performer ? `The voice is ${performer}’s take, chosen by the team.` : 'The voice is a take chosen by the team.'),
  takeLink: 'The take ›',
  ai: 'The pictures are ready-made with AI for this edition (GPT Image, OpenAI, a closed model). Each one’s recipe is below.',
  play: 'Play',
  pause: 'Pause',
  pictures: 'The pictures',
  recipe: 'Recipe ›',
  make: 'Make your own storyboard ›',
  title: (speech: string, name: string | null) => `${speech}: ${name ? `a storyboard by ${name}` : 'a storyboard'} · Snowmoon`,
  description: 'Lord Ephelion’s speech, set to pictures, in Part B of the Snowmoon challenge.',
} as const;

/**
 * Part B's poidh bounty (Nate, 2026-12-16): poidh.xyz's 1606 ("Snowmoon: Lord Ephelion (Part B)", bounty 620 on
 * PoidhV3), until Wednesday 23 December, 11:59 pm Pacific. Claims are made on poidh, not here; the site says how and
 * links to it, as Part A's did (src/lib/voice/part-a.ts). Words by the coding agent (Claude, a closed model by
 * Anthropic), reread by Nate on 2026-12-16 ("all texts fine as written").
 */
export const PART_B_BOUNTY = {
  url: 'https://poidh.xyz/base/bounty/1606',
  /** The close: 11:59 pm Pacific on Wednesday 23 December (PST, UTC−8). */
  closesAt: '2026-12-24T07:59:59Z',
  head: 'Enter Part B',
  rule: 'Submit up to 4 claims on poidh, one per speech. Each claim is 2 links: your published storyboard on snowmoon.party, and a post sharing it on Farcaster, Bluesky, Lens or X.',
  republish: 'If you republish a storyboard, it gets a new link: submit the new one.',
  closes: 'Closes Wednesday 23 December, 11:59 pm Pacific.',
  link: 'Open the bounty on poidh ›',
  closed: 'Part B’s bounty closed on Wednesday 23 December.',
} as const;

/** Whether Part B's bounty takes claims now (until PART_B_BOUNTY.closesAt). */
export const partBBountyOpen = (now: Date = new Date()) => now.getTime() < Date.parse(PART_B_BOUNTY.closesAt);

/**
 * "Published storyboards" (Nate, 2026-12-17), on /storyboard/part-b and /ephelion. Words: DRAFT, by the coding agent
 * (Claude, a closed model by Anthropic), for Nate's reread.
 */
export const PUBLISHED_LIST = {
  head: 'Published storyboards',
  all: 'All speeches',
  by: (name: string | null) => (name ? `by ${name}` : 'by a reader'),
  none: 'None published yet.',
  noneFor: 'None published for this speech yet.',
  more: 'Show more',
  filter: 'Show storyboards of',
} as const;
