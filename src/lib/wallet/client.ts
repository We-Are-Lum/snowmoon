'use client';

import { createPublicClient, createWalletClient, custom, encodeFunctionData, parseAbi, parseUnits, type EIP1193Provider } from 'viem';
import { base, ethereum } from './base-chain';
import { createSiweMessage } from 'viem/siwe';
import { authFetch, refreshWalletLink, saveWalletSession } from '../client-auth';
import { IMAGES, SUPPORT, type SupportNetwork } from '../config';
import { IMAGE_WORDING } from '../images/wording';
import { forgetsPending } from './pending';
import { priceFresh, weiFor } from './eth-price';
import { ETH_PAY_GAS, ethAmountText, FEE_PER_GAS_FALLBACK, feeFor, judgeFit, USDC_TRANSFER_GAS, usdcText } from './fits';
import { PAID_WORDING } from './paid-wording';
import { topUpPlan, type TopUpQuote } from './top-up-plan';

/**
 * The wallet in this browser (owner, 2026-10-13): an injected EIP-1193 provider (a wallet extension,
 * or a wallet app's own browser). Used to sign in (Sign-In with Ethereum) and to pay on Base. Our
 * server never sees a key; it checks the signature and reads the payment on Base itself.
 */
function provider(): EIP1193Provider | null {
  return typeof window !== 'undefined' ? ((window as unknown as { ethereum?: EIP1193Provider }).ethereum ?? null) : null;
}
export const hasWallet = () => provider() !== null;

async function connect() {
  const p = provider();
  if (!p) throw new WalletError('no-wallet');
  const wallet = createWalletClient({ chain: base, transport: custom(p) });
  const [account] = await wallet.requestAddresses();
  if (!account) throw new WalletError('no-wallet');
  return { p, wallet, account };
}

export class WalletError extends Error {
  /** final: this payment can never be added (already added, failed onchain, too old; forgetsPending), so stop offering to retry. */
  /** reason: the server's code for a refused claim ('already': the payment is in the balance already). */
  constructor(public why: 'no-wallet' | 'declined' | 'server' | 'pay-failed' | 'wrong-network', message?: string, public final = false, public reason?: string) {
    super(message ?? why);
  }
}

/** Sign in: our nonce, a message for this domain on Base, the wallet's signature, our session token. */
export async function signInWithWallet(): Promise<string> {
  const { wallet, account } = await connect();
  const n = await fetch('/api/wallet/nonce').then((r) => (r.ok ? r.json() : null)).catch(() => null) as { nonce: string; domain: string; uri: string; chainId: number; statement: string } | null;
  if (!n) throw new WalletError('server');
  const message = createSiweMessage({ address: account, chainId: n.chainId, domain: n.domain, nonce: n.nonce, uri: n.uri, version: '1', statement: n.statement, issuedAt: new Date() });
  let signature: `0x${string}`;
  try {
    signature = await wallet.signMessage({ account, message });
  } catch {
    throw new WalletError('declined');
  }
  const res = await fetch('/api/wallet/sign-in', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message, signature }) }).catch(() => null);
  const out = (await res?.json().catch(() => ({}))) as { token?: string; address?: string; error?: string };
  if (!res?.ok || !out.token || !out.address) throw new WalletError('server', out.error);
  saveWalletSession(out.token, out.address);
  // Who the wallet signs in as (a linked Farcaster account), for the menu; the server links it now if it can.
  await refreshWalletLink(true);
  return out.address;
}

const USDC = parseAbi(['function transfer(address to, uint256 value) returns (bool)', 'function balanceOf(address owner) view returns (uint256)']);
const FEED = parseAbi(['function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)']);
/** SnowmoonEthPay (contracts/snowmoon-eth-pay): pay() forwards the ETH to payTo and records who paid. */
const ETH_PAY = parseAbi(['function pay() payable']);
/** Base's fee oracle (OP stack): the L1 data fee of a transaction's data. */
const L1_ORACLE = '0x420000000000000000000000000000000000000F' as const;
const ORACLE = parseAbi(['function getL1Fee(bytes) view returns (uint256)']);

/**
 * Send `usd` in USDC or ETH on Base from this browser's wallet, and wait for it to land (3 confirmations). Returns the
 * transaction's hash. USDC: a transfer to `to` (payTo). ETH (Nate, 2026-12-05): a call to SnowmoonEthPay's pay() with
 * `usd` plus IMAGES.prepaid.ethHeadroom at Chainlink's ETH/USD now; never at a price older than ethPriceMaxAgeSeconds,
 * and never straight to payTo (that isn't added).
 */
async function sendOnBase(opts: { usd: number; token: 'USDC' | 'ETH'; to: `0x${string}`; usdc?: `0x${string}`; onSent?: (hash: `0x${string}`) => void; onWaiting?: () => void; check?: boolean; skipCheck?: boolean }): Promise<`0x${string}`> {
  const { p, wallet, account } = await connect();
  await wallet.switchChain({ id: base.id }).catch(() => wallet.addChain({ chain: base }));
  const reader = createPublicClient({ chain: base, transport: custom(p) });
  // ETH: the price first, before the wallet is asked for anything; a stale or missing price sends nothing.
  const ethPay = IMAGES.prepaid.ethPay;
  let value = 0n;
  if (opts.token === 'ETH') {
    if (!ethPay) throw new WalletError('server', IMAGE_WORDING.prepaid.noPrice);
    const feed = await reader.readContract({ address: IMAGES.prepaid.ethUsdFeed, abi: FEED, functionName: 'latestRoundData' }).catch(() => null);
    if (!feed || feed[1] <= 0n || !priceFresh(feed[3], Math.floor(Date.now() / 1000), IMAGES.prepaid.ethPriceMaxAgeSeconds)) throw new WalletError('server', IMAGE_WORDING.prepaid.noPrice);
    value = weiFor(opts.usd, feed[1], IMAGES.prepaid.ethHeadroom);
  }
  // Before the wallet is asked to send (Nate, 2026-12-06): the wallet's USDC against the amount, and its ETH against
  // the estimated network fee, read on Base. Short: nothing is opened in the wallet, and the panel says so in words.
  // The check itself failing: say so, and the person may try anyway (skipCheck).
  if (opts.check && !opts.skipCheck && opts.token === 'USDC') {
    const amount = parseUnits(opts.usd.toFixed(6), 6);
    const usdcAddress = opts.usdc ?? IMAGES.prepaid.usdc;
    // The order matters (Nate, 2026-12-06): on Base, estimating a USDC transfer larger than the balance reverts. So the
    // balances first (if they can't be read: "couldn't check"); USDC short is said without estimating anything; the fee
    // is estimated only once the USDC covers the amount, with a fixed conservative gas limit if that estimate fails.
    const fit = await (async () => {
      if (Number(await p.request({ method: 'eth_chainId' })) !== base.id) return null;
      const [usdcBalance, ethBalance] = await Promise.all([
        reader.readContract({ address: usdcAddress, abi: USDC, functionName: 'balanceOf', args: [account] }),
        reader.getBalance({ address: account }),
      ]);
      if (usdcBalance < amount) return judgeFit({ token: 'USDC', amount, usdcBalance, ethBalance, feeWei: 0n });
      const gas = await reader.estimateContractGas({ account, address: usdcAddress, abi: USDC, functionName: 'transfer', args: [opts.to, amount] }).catch(() => USDC_TRANSFER_GAS);
      const perGas = await reader.estimateFeesPerGas().then((f) => f.maxFeePerGas ?? null, () => null) ?? (await reader.getGasPrice().catch(() => FEE_PER_GAS_FALLBACK));
      const data = encodeFunctionData({ abi: USDC, functionName: 'transfer', args: [opts.to, amount] });
      const l1 = await reader.readContract({ address: L1_ORACLE, abi: ORACLE, functionName: 'getL1Fee', args: [data] }).catch(() => 0n);
      return judgeFit({ token: 'USDC', amount, usdcBalance, ethBalance, feeWei: feeFor(gas, perGas, l1) });
    })().catch(() => null);
    if (!fit) throw new WalletError('server', PAID_WORDING.unchecked, false, 'unchecked');
    if (!fit.ok && fit.short === 'usdc') throw new WalletError('server', PAID_WORDING.usdcShort(usdcText(fit.have), usdcText(fit.need, true)), false, 'short');
    if (!fit.ok) throw new WalletError('server', PAID_WORDING.gasShort(ethAmountText(fit.have), ethAmountText(fit.need, true)), false, 'short');
  }
  // ETH (2026-12-06, the same order as USDC): the balance first ("couldn't check" only if it can't be read); the gas for
  // pay() estimated only when the balance covers the amount (an estimate above it would revert), else, or if the
  // estimate fails, a fixed limit; then the amount plus the fee.
  if (opts.check && !opts.skipCheck && opts.token === 'ETH' && ethPay) {
    const fit = await (async () => {
      if (Number(await p.request({ method: 'eth_chainId' })) !== base.id) return null;
      const ethBalance = await reader.getBalance({ address: account });
      const gas = ethBalance >= value ? await reader.estimateContractGas({ account, address: ethPay, abi: ETH_PAY, functionName: 'pay', value }).catch(() => ETH_PAY_GAS) : ETH_PAY_GAS;
      const perGas = await reader.estimateFeesPerGas().then((f) => f.maxFeePerGas ?? null, () => null) ?? (await reader.getGasPrice().catch(() => FEE_PER_GAS_FALLBACK));
      const data = encodeFunctionData({ abi: ETH_PAY, functionName: 'pay' });
      const l1 = await reader.readContract({ address: L1_ORACLE, abi: ORACLE, functionName: 'getL1Fee', args: [data] }).catch(() => 0n);
      return judgeFit({ token: 'ETH', amount: value, usdcBalance: 0n, ethBalance, feeWei: feeFor(gas, perGas, l1) });
    })().catch(() => null);
    if (!fit) throw new WalletError('server', PAID_WORDING.unchecked, false, 'unchecked');
    if (!fit.ok) throw new WalletError('server', PAID_WORDING.ethShort(ethAmountText(fit.have), ethAmountText(fit.need, true)), false, 'short');
  }
  let hash: `0x${string}`;
  try {
    if (opts.token === 'USDC' || !ethPay) {
      hash = await wallet.writeContract({ account, address: opts.usdc ?? IMAGES.prepaid.usdc, abi: USDC, functionName: 'transfer', args: [opts.to, parseUnits(opts.usd.toFixed(6), 6)] });
    } else {
      hash = await wallet.writeContract({ account, address: ethPay, abi: ETH_PAY, functionName: 'pay', value });
    }
  } catch {
    throw new WalletError('declined');
  }
  opts.onSent?.(hash);
  opts.onWaiting?.();
  const receipt = await reader.waitForTransactionReceipt({ hash, confirmations: 3 }).catch(() => null);
  if (receipt && receipt.status !== 'success') throw new WalletError('pay-failed');
  return hash;
}

/**
 * Pay `usd` in USDC or ETH on Base (ETH through SnowmoonEthPay), wait for it to land, then ask our server to add it (it
 * reads the payment on Base and credits it once). Retries while it confirms.
 */
export async function pay(opts: { usd: number; token: 'USDC' | 'ETH'; payTo: `0x${string}`; usdc: `0x${string}`; onSent?: (hash: `0x${string}`) => void; onWaiting?: () => void }): Promise<{ added: number; balanceUsd: number }> {
  return claim(await sendOnBase({ usd: opts.usd, token: opts.token, to: opts.payTo, usdc: opts.usdc, onSent: opts.onSent, onWaiting: opts.onWaiting }));
}

/**
 * "Support this site" (owner, 2026-10-30, simplified page): a gift of `amount` ETH or USDC on Base or Ethereum to the
 * support address (SUPPORT.address, the only place it lives). Every read and the send go through the wallet in this
 * browser; nothing is sent to our server and nothing about the sender is recorded.
 */
export type Gift = { network: SupportNetwork; token: 'ETH' | 'USDC'; amount: string };
const chainOf = (chainId: number) => (chainId === ethereum.id ? ethereum : base);
/** The amount in the token's smallest units (USDC has 6 decimals, ETH 18); null if it isn't a positive amount. */
export function giftUnits(g: Pick<Gift, 'token' | 'amount'>): bigint | null {
  if (!/^\d*\.?\d+$/.test(g.amount.trim())) return null;
  try {
    const v = parseUnits(g.amount.trim(), g.token === 'USDC' ? 6 : 18);
    return v > 0n ? v : null;
  } catch {
    return null;
  }
}

/** The wallet's account and network right now, without asking it anything (no prompt). */
export async function walletState(): Promise<{ account: `0x${string}` | null; chainId: number | null }> {
  const p = provider();
  if (!p) return { account: null, chainId: null };
  const [accounts, chain] = await Promise.all([p.request({ method: 'eth_accounts' }).catch(() => []), p.request({ method: 'eth_chainId' }).catch(() => null)]);
  return { account: ((accounts as `0x${string}`[])[0] ?? null), chainId: chain ? Number(chain) : null };
}
/** Call `fn` when the wallet changes account or network. Returns the unsubscribe. */
export function onWalletChange(fn: () => void): () => void {
  const p = provider() as (EIP1193Provider & { removeListener?: EIP1193Provider['removeListener'] }) | null;
  if (!p?.on) return () => {};
  p.on('accountsChanged', fn);
  p.on('chainChanged', fn);
  return () => {
    p.removeListener?.('accountsChanged', fn);
    p.removeListener?.('chainChanged', fn);
  };
}
/** Ask the wallet for its account (its own prompt). */
export async function connectWallet(): Promise<void> {
  await connect();
}
/** Ask the wallet to switch to this network (adding it first if it doesn't know it). */
export async function switchWallet(chainId: number): Promise<void> {
  const { wallet } = await connect();
  const chain = chainOf(chainId);
  await wallet.switchChain({ id: chain.id }).catch(() => wallet.addChain({ chain }));
}

/**
 * Whether this wallet can send the gift, read from the wallet on the gift's network: for ETH, the amount plus the
 * estimated fee must fit its ETH balance; for USDC, its USDC balance must cover the amount and its ETH the fee. The fee
 * is the estimated gas (plus a fifth) at the network's current maximum fee per gas.
 */
export async function giftFits(g: Gift, account: `0x${string}`): Promise<'ok' | 'not-enough' | 'no-gas'> {
  const p = provider();
  const value = giftUnits(g);
  if (!p || value === null) throw new WalletError('no-wallet');
  const reader = createPublicClient({ chain: chainOf(g.network.chainId), transport: custom(p) });
  const [eth, perGas] = await Promise.all([
    reader.getBalance({ address: account }),
    reader.estimateFeesPerGas().then((f) => f.maxFeePerGas ?? reader.getGasPrice(), () => reader.getGasPrice()),
  ]);
  const fee = (gas: bigint) => ((gas * 12n) / 10n) * perGas;
  if (g.token === 'USDC') {
    const usdc = await reader.readContract({ address: g.network.usdc, abi: USDC, functionName: 'balanceOf', args: [account] });
    if (usdc < value) return 'not-enough';
    const gas = await reader.estimateContractGas({ account, address: g.network.usdc, abi: USDC, functionName: 'transfer', args: [SUPPORT.address, value] });
    return eth >= fee(gas) ? 'ok' : 'no-gas';
  }
  if (eth < value) return 'not-enough';
  const gas = await reader.estimateGas({ account, to: SUPPORT.address, value });
  return eth >= value + fee(gas) ? 'ok' : 'not-enough';
}

/** Send the gift from this browser's wallet, which must already be on the gift's network. Returns once it has landed. */
export async function give(g: Gift & { onSent?: (hash: `0x${string}`) => void }): Promise<`0x${string}`> {
  const { p, wallet, account } = await connect();
  const chain = chainOf(g.network.chainId);
  const value = giftUnits(g);
  if (value === null) throw new WalletError('declined');
  if (Number(await p.request({ method: 'eth_chainId' })) !== chain.id) throw new WalletError('wrong-network');
  const reader = createPublicClient({ chain, transport: custom(p) });
  let hash: `0x${string}`;
  try {
    hash =
      g.token === 'USDC'
        ? await wallet.writeContract({ account, chain, address: g.network.usdc, abi: USDC, functionName: 'transfer', args: [SUPPORT.address, value] })
        : await wallet.sendTransaction({ account, chain, to: SUPPORT.address, value });
  } catch {
    throw new WalletError('declined');
  }
  g.onSent?.(hash);
  const receipt = await reader.waitForTransactionReceipt({ hash }).catch(() => null);
  if (receipt && receipt.status !== 'success') throw new WalletError('pay-failed');
  return hash;
}

/** Ask our server to add a payment already made from this wallet (retries while it confirms). */
export async function claim(hash: `0x${string}`, tries = 20): Promise<{ added: number; balanceUsd: number }> {
  for (let i = 0; i < tries; i++) {
    const res = await authFetch('/api/wallet/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ txHash: hash }) }).catch(() => null);
    const out = (await res?.json().catch(() => ({}))) as { added?: number; balanceUsd?: number; error?: string; retry?: boolean; reason?: string };
    if (res?.ok && out.added !== undefined) return { added: out.added, balanceUsd: out.balanceUsd ?? 0 };
    if (!out.retry) throw new WalletError('server', out.error, forgetsPending(out.reason), out.reason);
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new WalletError('server', IMAGE_WORDING.prepaid.claimLater);
}

/** The wallet connected in this browser, for the top-up's quote (no signature; the wallet may ask to connect). */
export async function connectedAddress(): Promise<`0x${string}`> {
  return (await connect()).account;
}

/** The top-up's quote for the connected wallet: may this person pay from it, its balance, exactly what's missing. */
export async function topUpQuote(item: string, address: string): Promise<TopUpQuote | null> {
  return (await topUpQuoteAnswer(item, address)).quote;
}

/**
 * The quote, or why there is none (2026-12-06: a refused quote left the top-up blank): the server's own sentence when it
 * sent one, else null (no answer at all).
 */
export async function topUpQuoteAnswer(item: string, address: string): Promise<{ quote: TopUpQuote | null; error: string | null }> {
  const r = await authFetch(`/api/paid/quote?item=${encodeURIComponent(item)}&address=${encodeURIComponent(address)}`, { cache: 'no-store' }).catch(() => null);
  if (!r) return { quote: null, error: null };
  const j = (await r.json().catch(() => null)) as (TopUpQuote & { error?: string }) | null;
  if (r.ok && j) return { quote: j, error: null };
  return { quote: null, error: typeof j?.error === 'string' && j.error ? j.error : null };
}

/**
 * Paid generations' top-up (owner, 2026-11-25; EPHELION_PAID, off). First the server is asked about the wallet
 * connected now (topUpQuote): a wallet this person can't pay from is refused here, and nothing is sent (topUpPlan).
 * Then exactly what's missing (plus `extraUsd`, "for later") is sent in USDC or ETH on Base (ETH with its headroom) and added: `verified`, a
 * Farcaster person's wallet verified on their account (/api/wallet/claim-verified); otherwise the signed-in wallet's
 * own balance (claim).
 */
export async function payTopUp(opts: { item: string; extraUsd: number; token: 'USDC' | 'ETH'; payTo: `0x${string}`; usdc: `0x${string}`; verified: boolean; skipCheck?: boolean; onSent?: (hash: `0x${string}`) => void; onWaiting?: () => void }): Promise<{ added: number; balanceUsd: number }> {
  const { account } = await connect();
  const plan = topUpPlan(await topUpQuote(opts.item, account), opts.extraUsd);
  if (!plan.send) throw new WalletError('server', plan.note, true);
  const hash = await sendOnBase({ usd: plan.usd, token: opts.token, to: opts.payTo, usdc: opts.usdc, onSent: opts.onSent, onWaiting: opts.onWaiting, check: true, skipCheck: opts.skipCheck });
  return opts.verified ? claimVerifiedPayment(hash, account) : claim(hash);
}

/** Ask our server to add a payment made from a wallet verified on the signed-in Farcaster account (retries while it confirms). */
export async function claimVerifiedPayment(hash: `0x${string}`, address: string, tries = 20): Promise<{ added: number; balanceUsd: number }> {
  for (let i = 0; i < tries; i++) {
    const res = await authFetch('/api/wallet/claim-verified', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ txHash: hash, address }) }).catch(() => null);
    const out = (await res?.json().catch(() => ({}))) as { added?: number; balanceUsd?: number; error?: string; retry?: boolean; reason?: string };
    if (res?.ok && out.added !== undefined) return { added: out.added, balanceUsd: out.balanceUsd ?? 0 };
    if (!out.retry) throw new WalletError('server', out.error, forgetsPending(out.reason), out.reason);
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new WalletError('server', IMAGE_WORDING.prepaid.claimLater);
}
