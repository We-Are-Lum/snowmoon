import { VOICE } from '../config';

/**
 * Part A of the Ephelion challenge, live as a poidh bounty (Nate, 2026-12-04): up to 3 submissions a person, each 2
 * links (a published take on snowmoon.party, and a post sharing it on Farcaster, Bluesky, Lens or X), until Friday 11
 * December, 11:59 pm Pacific (VOICE.closes). Submissions are made on poidh, not here; the site only says how and links
 * to it. After the close, "Enter" goes; recording and publishing takes stay open.
 * Words: DRAFT, by the coding agent (Claude, a closed model by Anthropic), for Nate's reread.
 */
export const PART_A = {
  url: 'https://poidh.xyz/base/bounty/1582',
  head: 'Enter Part A',
  rule: 'Submit up to 3 takes on poidh. Each submission is 2 links: your published take on snowmoon.party, and a post sharing it on Farcaster, Bluesky, Lens or X.',
  closes: 'Closes Friday 11 December, 11:59 pm Pacific.',
  link: 'Open the bounty on poidh ›',
  closed: 'Part A closed on Friday 11 December. You can still record and publish takes.',
  copy: 'Copy the take’s link',
  copied: 'Copied.',
  publish: 'Publish your take',
  published: (speech: string) => `Your take of "${speech}" is published.`,
} as const;

/** Whether Part A is open now (until VOICE.closes). */
export const partAOpen = (now: Date = new Date()) => now.getTime() < Date.parse(VOICE.closes);

/**
 * Sharing a take from where it was just published and from its maker's take page (Nate, 2026-12-05: "easy social sharing
 * after finishing your Ephelion voice recording"): each network's own compose, prefilled; the post is Part A's second
 * link. DRAFT, for Nate's reread.
 */
export const SHARE_TAKE = {
  head: 'Share your take',
  text: (speech: string) => `My take of “${speech}”, as Lord Ephelion, in the Snowmoon voice challenge.`,
  on: (network: string) => `Post it on ${network}`,
} as const;
