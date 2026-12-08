/**
 * Whether a payment fits the paying wallet on Base before the wallet is asked to send it (Nate, 2026-12-06, his phone
 * test: a wallet short of USDC, or of ETH for the network fee, only found out inside the wallet). Plain, so the tests
 * can check it without a wallet:
 * - USDC: the wallet's USDC covers the amount, and its ETH covers the estimated network fee;
 * - ETH (once ETH is offered): its ETH covers the amount plus the fee.
 * Amounts in the token's smallest units (USDC 6 decimals, ETH 18).
 */
export type Fit =
  | { ok: true }
  | { ok: false; short: 'usdc'; have: bigint; need: bigint }
  | { ok: false; short: 'gas'; have: bigint; need: bigint }
  | { ok: false; short: 'eth'; have: bigint; need: bigint };

export function judgeFit(o: { token: 'USDC' | 'ETH'; amount: bigint; usdcBalance: bigint; ethBalance: bigint; feeWei: bigint }): Fit {
  if (o.token === 'USDC') {
    if (o.usdcBalance < o.amount) return { ok: false, short: 'usdc', have: o.usdcBalance, need: o.amount };
    if (o.ethBalance < o.feeWei) return { ok: false, short: 'gas', have: o.ethBalance, need: o.feeWei };
    return { ok: true };
  }
  const need = o.amount + o.feeWei;
  if (o.ethBalance < need) return { ok: false, short: 'eth', have: o.ethBalance, need };
  return { ok: true };
}

/**
 * When the fee can't be estimated (2026-12-06): a conservative gas limit for a USDC transfer on Base (one usually takes
 * about 45,000 to 65,000), and a fee per gas well above Base's usual (0.1 gwei; it is usually under 0.01).
 */
export const USDC_TRANSFER_GAS = 100_000n;
export const FEE_PER_GAS_FALLBACK = 100_000_000n;
/** SnowmoonEthPay's pay() when its estimate can't be had: it measured about 24,000–57,000 gas (DEPLOY.md). */
export const ETH_PAY_GAS = 80_000n;

/** The fee to expect: the estimated gas at the network's maximum fee per gas, plus a fifth, plus Base's L1 data fee. */
export function feeFor(gas: bigint, maxFeePerGas: bigint, l1Fee: bigint): bigint {
  return ((gas * 12n) / 10n) * maxFeePerGas + l1Fee;
}

/** USDC units as dollars for the screen: two decimals, or up to six under a cent; `up` rounds a need up, never down. */
export function usdcText(units: bigint, up = false): string {
  const cents = up ? (units + 9_999n) / 10_000n : units / 10_000n;
  if (units > 0n && units < 10_000n) {
    const s = (Number(units) / 1e6).toFixed(6).replace(/0+$/, '');
    return s;
  }
  return `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;
}

/** wei as ETH for the screen, to 6 decimals: a balance rounded down, a need rounded up (never shown as less than it is). */
export function ethAmountText(wei: bigint, up = false): string {
  const unit = 10n ** 12n;
  let micro = up ? (wei + unit - 1n) / unit : wei / unit;
  if (up && micro === 0n && wei > 0n) micro = 1n;
  const whole = micro / 1_000_000n;
  const frac = (micro % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : `${whole}`;
}
