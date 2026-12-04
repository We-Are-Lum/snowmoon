/**
 * The free try's and the close's words on the recorder (client-safe; the server's refusals are in free-try.ts and
 * closes.ts). DRAFT, by the coding agent (Claude, a closed model by Anthropic), for Nate's reread.
 */
export const FREE_TRY_LINES = {
  line: 'Your free try: one recording turned into his voice, and up to 3 redone sentences.',
  wholeUsed: 'You’ve used your free try. Extra generations open soon.',
  closed: 'Submissions closed at 11:59 pm Pacific on 11 December. Thank you for taking part.',
  until: 'Submissions close at 11:59 pm Pacific on Thursday 11 December.',
} as const;
