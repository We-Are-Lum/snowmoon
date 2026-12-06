/**
 * ETH and dollars, for paying in ETH through SnowmoonEthPay (Nate, 2026-12-05). Plain arithmetic on Chainlink's ETH/USD
 * answer (8 decimals), shared by the browser (what to send) and the server (what to add), so both use one rule:
 * - to send: the dollars plus the headroom, rounded up to the micro-dollar, converted to wei rounded up;
 * - to add: the wei at the price of the payment's block, rounded down to the micro-dollar.
 * A price is used only while it is fresh: updated no more than `maxAgeSeconds` before the moment it is used for.
 */

/** wei to send for `usd`, with `headroom` (0.01 = 1%) on top; rounded up so the credit at the same price covers `usd`. */
export function weiFor(usd: number, answer: bigint, headroom: number): bigint {
  if (answer <= 0n || !(usd > 0)) throw new Error('bad price or amount');
  const micro = BigInt(Math.ceil(Math.round(usd * (1 + headroom) * 1e9) / 1e3)); // micro-dollars, rounded up
  // usd = wei * answer / 1e8 / 1e18 → wei = micro * 1e6 * 1e8 * 1e18 / 1e12 / answer = micro * 1e20 / answer
  return (micro * 10n ** 20n + answer - 1n) / answer;
}

/** Dollars that `wei` is worth at `answer`, rounded down to the micro-dollar. */
export function usdOf(wei: bigint, answer: bigint): number {
  if (answer <= 0n || wei < 0n) return 0;
  return Number((wei * answer) / 10n ** 20n) / 1e6;
}

/** Whether a price updated at `updatedAt` (seconds) may be used at `at` (seconds). */
export function priceFresh(updatedAt: bigint | number, at: bigint | number, maxAgeSeconds: number): boolean {
  const u = Number(updatedAt);
  const t = Number(at);
  return u > 0 && t - u <= maxAgeSeconds && u <= t + 60;
}

/** wei as ETH for the screen: up to 6 decimals, rounded up, so the estimate is never less than what is sent. */
export function ethText(wei: bigint): string {
  const micro = (wei + 10n ** 12n - 1n) / 10n ** 12n; // 1e-6 ETH units, rounded up
  const whole = micro / 1_000_000n;
  const frac = (micro % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : `${whole}`;
}
