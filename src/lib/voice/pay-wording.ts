/**
 * The recorder's Pay panel (Nate, 2026-12-04: "launch with a $1 generation, and then they can pay to add 50 to convert
 * it again"; "blue sky and lens people would pay by signing with a wallet while signed in"). Paying buys generations,
 * never entries (P7). Drafted by the coding agent (Claude, a closed model by Anthropic); reread by Nate on 2026-12-05
 * for #285 (turning paying on), as drafted.
 */
export const PAY_LINES = {
  generation: (usd: string) => `Buy an extra generation · ${usd}`,
  generationNote: 'One recording turned into his voice, and up to 3 redone sentences.',
  again: (usd: string) => `Convert it again · ${usd}`,
  ready: (n: number) => `Paid: ${n === 1 ? 'one generation is' : `${n} generations are`} ready. Turn your recording into his voice.`,
  readyAgain: 'Paid: one more conversion is ready.',
  // Over "Convert it again · $0.50" (the free line counts today's takes, which a paid conversion doesn't use). Reread by
  // Nate on 2026-12-05.
  againLine: 'Not happy with it? Convert this recording again.',
  walletFirst: (name: string) => `Pay from a wallet: sign in with it here. You stay signed in as ${name}; the wallet only pays.`,
  // Wherever Pay appears (Nate, 2026-12-04): what paying needs, with "Use another account" beside it, so no one without a
  // wallet is stuck.
  // With ETH (2026-12-05; was "…with USDC on Base."). Reread by Nate on 2026-12-05 (#287).
  needs: 'Paying needs a wallet with USDC or ETH on Base.',
  paying: 'Paying…',
  // Where the record button would be, when nothing can turn a recording into his voice yet. Reread by Nate on 2026-12-06 (#296).
  recordNeeds: 'This account has no free try and no paid generation, so a recording can’t be turned into his voice yet. Buy an extra generation to record, or use another account.',
  // On the Listen step, under "Make it his voice", for the same account. Reread by Nate on 2026-12-06 (#296).
  convertNeeds: 'Turning this recording into his voice needs an extra generation.',
  notOpen: 'Paying to enter opens soon.',
} as const;
