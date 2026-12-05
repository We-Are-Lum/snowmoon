/**
 * The free try's and the close's words on the recorder (client-safe; the server's refusals are in free-try.ts and
 * closes.ts). DRAFT, by the coding agent (Claude, a closed model by Anthropic), for Nate's reread.
 */
export const FREE_TRY_LINES = {
  line: 'Your free try: one recording turned into his voice, and up to 3 redone sentences.',
  wholeUsed: 'You’ve used your free try. Extra generations open soon.',
  // After the close (Nate, 2026-12-04: "stop saying 'Enter' (recording can stay open)"). DRAFT.
  closed: 'Part A closed on Friday 11 December. You can still record and publish takes.',
  until: 'Submissions close at 11:59 pm Pacific on Friday 11 December.',
} as const;
