/**
 * The paid generations' words on screen (owner, 2026-11-25; plan v2, "New wording on screen"). Reread by Nate on
 * 2026-12-05 for #285 (turning paying on), with his changes: payMore ("Pay $5.50 ($5.00 stays in your balance)"),
 * siteCap ("Paid generations have reached today's limit…"), and for the voice challenge howVoice and paidVoice; the
 * picture lines keep "made" (his word). buyPicture and buyEntry aren't shown anywhere yet and stay DRAFT. "to Lum": the Terms name Lum LLC.
 */
/** Dollars: two decimals, or up to six when what is missing is less than a whole cent (one USDC unit is $0.000001). */
const d = (n: number) => (Math.abs(Math.round(n * 1e6) % 1e4) === 0 ? `$${n.toFixed(2)}` : `$${n.toFixed(6).replace(/0+$/, "")}`);
export const PAID_WORDING = {
  buyPicture: (usd: number) => `Make another picture · ${d(usd)}`,
  buyEntry: (usd: number) => `Enter another take · ${d(usd)}`,
  costs: (price: number, balance: number) => `This costs ${d(price)}. Your balance: ${d(balance)}.`,
  payMissing: (usd: number) => `Pay ${d(usd)}, what's missing`,
  payMore: (extra: number, total: number) => `Pay ${d(total)} (${d(extra)} stays in your balance)`,
  // A picture is made once paid; in the voice challenge a generation is bought, then used (Nate's reread, 2026-12-05).
  how: 'Paid in USDC on Base from your wallet, to Lum. Then it’s made straight away.',
  // Without "to Lum" (Nate, 2026-12-06). Reread by Nate on 2026-12-06 (#296).
  howVoice: 'Paid in USDC on Base from your wallet. Then your generation is ready straight away.',
  // With ETH (2026-12-05, through the payment contract); without "to Lum" (Nate, 2026-12-06). Reread by Nate on 2026-12-07 (#287).
  howEth: 'Paid in ETH on Base from your wallet, through our payment contract.',
  payIn: 'Pay in',
  ethEstimate: (eth: string, usd: string) => `≈ ${eth} ETH (about ${usd}; anything over stays in your balance)`,
  // ETH short before the wallet is asked (2026-12-06): the amount plus the network fee. Reread by Nate on 2026-12-07 (#287).
  ethShort: (have: string, need: string) => `This wallet has ${have} ETH on Base; this payment and its network fee need about ${need} ETH. Nothing was sent.`,
  waiting: 'Waiting for your wallet…',
  checking: 'Checking your payment on Base…',
  paid: 'Paid. Making it now.',
  paidVoice: 'Paid. Your generation is ready.',
  failed: 'That didn’t work. It’s back in your balance: try again for free.',
  tryAgain: 'Try again',
  whichWallet: 'Pay from your signed-in wallet or one verified on your Farcaster account.',
  noWallet: 'Connect a wallet to your account first.',
  personCap: (n: number, what: string) => `You've made ${n} paid ${what} today. More tomorrow (UTC).`,
  siteCap: 'Paid generations have reached today’s limit for everyone. They come back at 00:00 UTC.',
  // The wallet is checked before anything is sent (owner, 2026-11-25). DRAFT.
  notYours: 'This wallet isn’t one you can pay from here, so nothing was sent. Connect your signed-in wallet, or one verified on your Farcaster account.',
  cantCheck: 'We couldn’t check this wallet just now, so nothing was sent. Try again in a moment.',
  noQuote: 'We couldn’t get the price just now, so nothing was sent. Try again in a moment.',
  enough: 'Your balance already covers this.',
  // The top-up's button once a payment was sent: asks about that same transaction again, never a new payment. Reread
  // with #285's lines (2026-12-05).
  checkAgain: 'Check again',
  // The top-up is never blank (2026-12-06): what it is waiting for, and why it stopped. Reread by Nate on 2026-12-06 (#291).
  gettingPrice: 'Getting the price…',
  walletTimeout: 'Your wallet didn’t answer. Open it, then try again.',
  unavailable: 'Paying isn’t available right now. Try again in a moment.',
  signInAgain: 'Sign in again to pay.',
  // Before the wallet is asked to send (2026-12-06): the wallet's balance on Base, and what it needs. Reread by Nate on 2026-12-06 (#296).
  usdcShort: (have: string, need: string) => `This wallet has ${have} USDC on Base; this payment needs ${need} USDC. Nothing was sent.`,
  gasShort: (have: string, need: string) => `This wallet has ${have} ETH on Base for the network fee; it needs about ${need} ETH. Nothing was sent.`,
  unchecked: 'We couldn’t check this wallet’s balance on Base. You can try anyway.',
  tryAnyway: 'Try anyway',
  forWallet: (short: string) => `For the wallet connected now (${short}).`,
  // What the wallet said, in words, never its code (2026-12-05: the panel showed "no-wallet" in a browser without one).
  // All five reread by Nate on 2026-12-05 ("server" in his words, as it can show after the payment left the wallet).
  wallet: {
    'no-wallet': 'There’s no wallet in this browser. Open this page in your wallet app’s browser to pay.',
    declined: 'Nothing was sent: your wallet didn’t approve it.',
    'wrong-network': 'Switch your wallet to Base, then try again. Nothing was sent.',
    'pay-failed': 'The payment didn’t go through on Base, so nothing was added. Try again.',
    // Shown after the payment left the wallet too (a lost answer while it is added), so it says not to pay again; its
    // button re-checks the same transaction (Nate's reread, 2026-12-05).
    server: 'Something went wrong on our side. If your wallet shows the payment as sent, don’t pay again: reload to check your balance, or write to us.',
  },
} as const;
