/**
 * The free try's and the close's words on the recorder (client-safe; the server's refusals are in free-try.ts and
 * closes.ts). DRAFT, by the coding agent (Claude, a closed model by Anthropic), for Nate's reread.
 */
export const FREE_TRY_LINES = {
  line: 'Your free try: one recording turned into his voice, and up to 3 redone sentences.',
  wholeUsed: 'You’ve used your free try. Extra generations open soon.',
  // Once paying is open (EPHELION_PAID). Reread by Nate on 2026-12-05 (#285).
  wholeUsedPaid: 'You’ve used your free try. Buy an extra generation to turn this recording into his voice.',
  // After the close (Nate, 2026-12-04: "stop saying 'Enter' (recording can stay open)"). DRAFT.
  closed: 'Part A closed on Friday 11 December. You can still record and publish takes.',
  until: 'Submissions close at 11:59 pm Pacific on Friday 11 December.',
} as const;

/**
 * Whether this account has a free try, said up front (Nate, 2026-12-04: "Check eligibility up front … Say plainly which
 * it is", and "Failing the free-try check must never be a dead end"). The thresholds are the site's free check's
 * (src/lib/config.ts: IMAGES.neynarMinScore, SOCIAL_SIGN_IN.lens.minScore, SOCIAL_SIGN_IN.bluesky.check), passed in
 * so this file stays client-safe. Reread by Nate on 2026-12-04, with his three changes (#278).
 */
export type CheckRules = { neynar: number; lens: number | null; blueskyDays: number; blueskyPosts: number; blueskyWindow: number };
export const ELIGIBILITY_LINES = {
  yes: 'You have one free try: one recording turned into his voice, and up to 3 redone sentences.',
  used: 'You’ve used your free try.',
  no: 'This account doesn’t qualify for a free try.',
  unknown: 'We can’t check your account right now. Try again in a minute; your recording is kept on this device.',
  why: {
    score: (r: CheckRules) => `Its Neynar score is below ${r.neynar}.`,
    'lens-score': (r: CheckRules) => `Its Lens score is below ${(r.lens ?? 0).toLocaleString('en-US')}.`,
    'lens-not-open': () => 'A Lens account on its own doesn’t come with a free try.',
    'bluesky-new': (r: CheckRules) => `It is less than ${r.blueskyDays} days old.`,
    'bluesky-idle': (r: CheckRules) => `It posted fewer than ${r.blueskyPosts} times in the last ${r.blueskyWindow} days.`,
    'bluesky-failed': (r: CheckRules) => `It didn’t pass when we last checked (at least ${r.blueskyDays} days old, and ${r.blueskyPosts} posts in the last ${r.blueskyWindow} days). We check again a day later.`,
    'link-needed': () => 'A wallet on its own doesn’t come with a free try.',
  } as Record<string, (r: CheckRules) => string>,
  pass: (r: CheckRules) =>
    `A free try comes with a Farcaster account with a Neynar score of ${r.neynar} or more${r.lens !== null ? `, a Lens account with a Lens score of ${r.lens.toLocaleString('en-US')} or more` : ''}, or a Bluesky account at least ${r.blueskyDays} days old that posted at least ${r.blueskyPosts} times in the last ${r.blueskyWindow} days, or with any account linked to one of those.`,
  waysOn: 'Two ways on:',
  pay: 'Pay to enter',
  payNotYet: 'Paying to enter isn’t open yet.',
  switchAccount: 'Use another account',
  switchNote: 'Your recording stays on this device and comes with you.',
  link: 'Link an account that passes',
  carried: 'Your recording came with you from the other account. It’s ready to turn into his voice.',
} as const;
