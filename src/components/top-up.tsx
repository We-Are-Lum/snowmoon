'use client';

import { useEffect, useState } from 'react';
import type { PaidItem } from '~/lib/config';
import { claim, claimVerifiedPayment, connectedAddress, payTopUp, topUpQuote, WalletError } from '~/lib/wallet/client';
import { IMAGES } from '~/lib/config';
import { ethText, weiFor } from '~/lib/wallet/eth-price';
import { PAID_WORDING as W } from '~/lib/wallet/paid-wording';
import { topUpPlan, type TopUpQuote } from '~/lib/wallet/top-up-plan';

/**
 * The top-up panel inside the page (owner, 2026-11-25; EPHELION_PAID, off; PR A, not yet shown anywhere): opens when a
 * paid generation's button finds the balance short. It asks the server about the wallet connected now first: a wallet
 * this person can't pay from is refused here and nothing is sent. Otherwise it shows the price and that wallet's
 * balance, and offers exactly what's missing, or that plus more for later, in USDC on Base. Once the payment is added,
 * `onPaid` runs and the caller makes the thing straight away; the page stays put. `verified`: the person is signed in
 * with Farcaster and pays from a wallet verified on their account.
 */
/** A wallet error in words: the server's own message when it sent one, else the line for its code (never the code). */
export const walletErrorText = (e: unknown) => (e instanceof WalletError ? (e.message && e.message !== e.why ? e.message : W.wallet[e.why]) : (e as Error)?.message || W.wallet.server);

type Q = TopUpQuote & { payTo: `0x${string}` | null; usdc: `0x${string}` };

export function TopUp({ item, verified, onPaid, onClose }: { item: PaidItem; verified: boolean; onPaid: () => void; onClose?: () => void }) {
  const [address, setAddress] = useState<string | null>(null);
  const [q, setQ] = useState<Q | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // The payment's transaction once the wallet has sent it (Nate, 2026-12-05): from then on the panel only re-checks that
  // transaction ("Check again"), never starts a new payment, unless Base says it failed or the answer is final.
  const [sent, setSent] = useState<`0x${string}` | null>(null);
  // The voice challenge buys generations, used afterwards; a picture is made once paid (Nate's reread, 2026-12-05).
  const voice = item === 'ephelion-entry' || item === 'ephelion-again';
  // USDC or ETH (ETH through SnowmoonEthPay, Nate 2026-12-05). The ETH estimate uses the site's own price read on Base
  // (/api/eth-usd); what is sent is priced again in the wallet's own read, just before sending.
  const ethOn = Boolean(IMAGES.prepaid.ethPay);
  const [token, setToken] = useState<'USDC' | 'ETH'>('USDC');
  const [ethUsd, setEthUsd] = useState<number | null>(null);
  useEffect(() => {
    if (token !== 'ETH' || ethUsd !== null) return;
    void fetch('/api/eth-usd')
      .then((r) => (r.ok ? (r.json() as Promise<{ usd: number }>) : null))
      .then((p) => setEthUsd(p && p.usd > 0 ? p.usd : null), () => setEthUsd(null));
  }, [token, ethUsd]);
  useEffect(() => {
    void (async () => {
      try {
        const a = await connectedAddress();
        setAddress(a);
        setQ((await topUpQuote(item, a)) as Q | null);
      } catch (e) {
        setNote(walletErrorText(e));
      }
    })();
  }, [item]);
  if (!q || !q.payTo || !address) return note ? <p role="status" className="ic-note">{note}</p> : null;
  const payTo = q.payTo;
  const refused = topUpPlan(q, 0);
  // After an error: keep the sent transaction to re-check, unless it never went through or can never be added.
  const afterError = (e: unknown) => {
    // "Already added": the payment is in the balance (an earlier answer was lost), so go on as paid; never pay again.
    if (e instanceof WalletError && e.reason === 'already') {
      setSent(null);
      setNote(voice ? W.paidVoice : W.paid);
      onPaid();
      return;
    }
    setNote(walletErrorText(e));
    if (e instanceof WalletError && (e.why === 'pay-failed' || e.final)) setSent(null);
  };
  const go = async (extraUsd: number) => {
    setBusy(true);
    setNote(W.waiting);
    try {
      await payTopUp({ item, extraUsd, token, payTo, usdc: q.usdc, verified, onSent: setSent, onWaiting: () => setNote(W.checking) });
      setSent(null);
      setNote(voice ? W.paidVoice : W.paid);
      onPaid();
    } catch (e) {
      afterError(e);
    } finally {
      setBusy(false);
    }
  };
  const recheck = async (hash: `0x${string}`) => {
    setBusy(true);
    setNote(W.checking);
    try {
      await (verified ? claimVerifiedPayment(hash, address) : claim(hash));
      setSent(null);
      setNote(voice ? W.paidVoice : W.paid);
      onPaid();
    } catch (e) {
      afterError(e);
    } finally {
      setBusy(false);
    }
  };
  const more = Math.round((q.payUsd + q.extraUsd) * 1e6) / 1e6;
  return (
    <div className="top-up" role="dialog" aria-label={W.costs(q.priceUsd, q.balanceUsd)}>
      {sent ? (
        <div className="top-up-choices">
          <button type="button" className="ic-primary" disabled={busy} onClick={() => void recheck(sent)} data-slot="top-up-recheck">
            {W.checkAgain}
          </button>
        </div>
      ) : !refused.send ? (
        <p role="status">{refused.note}</p>
      ) : (
        <>
          <p>{W.costs(q.priceUsd, q.balanceUsd)}</p>
          {ethOn && (
            <div className="top-up-tokens" role="radiogroup" aria-label={W.payIn}>
              <span className="ic-note">{W.payIn}</span>{' '}
              {(['USDC', 'ETH'] as const).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={token === t} className={token === t ? 'ic-primary' : 'ic-secondary'} disabled={busy} onClick={() => setToken(t)}>
                  {t}
                </button>
              ))}
            </div>
          )}
          <p className="ic-note">{W.forWallet(`${address.slice(0, 6)}…${address.slice(-4)}`)}</p>
          <div className="top-up-choices">
            <button type="button" className="ic-primary" disabled={busy} onClick={() => void go(0)}>
              {W.payMissing(q.payUsd)}
            </button>
            <button type="button" className="ic-secondary" disabled={busy} onClick={() => void go(q.extraUsd)}>
              {W.payMore(q.extraUsd, more)}
            </button>
          </div>
          {token === 'ETH' && ethUsd !== null && (
            <p className="ic-note" data-slot="eth-estimate">
              {W.ethEstimate(ethText(weiFor(q.payUsd, BigInt(Math.round(ethUsd * 1e8)), IMAGES.prepaid.ethHeadroom)), `$${(q.payUsd * (1 + IMAGES.prepaid.ethHeadroom)).toFixed(2)}`)}
            </p>
          )}
          <p className="ic-note">{token === 'ETH' ? W.howEth : voice ? W.howVoice : W.how}</p>
        </>
      )}
      <p className="ic-note">{W.whichWallet}</p>
      {note && <p role="status" className="ic-note">{note}</p>}
      {onClose && (
        <button type="button" className="as-quiet" disabled={busy} onClick={onClose}>
          Close
        </button>
      )}
    </div>
  );
}
