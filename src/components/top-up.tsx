'use client';

import { useEffect, useRef, useState } from 'react';
import type { PaidItem } from '~/lib/config';
import { claim, claimVerifiedPayment, connectedAddress, payTopUp, topUpQuoteAnswer, WalletError } from '~/lib/wallet/client';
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

/**
 * How long the top-up waits for the wallet to give its address (2026-12-06: a wallet in an in-app browser can leave the
 * request unanswered). Then it says the wallet didn't answer and offers to try again.
 */
export const WALLET_WAIT_MS = 45_000;
const TIMED_OUT = Symbol('timed out');

/** Where the top-up is, so it is never blank: waiting on the wallet, on the price, stopped (and why), or ready. */
type Phase = { at: 'wallet' } | { at: 'quote' } | { at: 'stopped'; why: string } | { at: 'ready' };

export function TopUp({ item, verified, onPaid, onClose }: { item: PaidItem; verified: boolean; onPaid: () => void; onClose?: () => void }) {
  const [address, setAddress] = useState<string | null>(null);
  const [q, setQ] = useState<Q | null>(null);
  const [phase, setPhase] = useState<Phase>({ at: 'wallet' });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // The payment's transaction once the wallet has sent it (Nate, 2026-12-05): from then on the panel only re-checks that
  // transaction ("Check again"), never starts a new payment, unless Base says it failed or the answer is final.
  const [sent, setSent] = useState<`0x${string}` | null>(null);
  // The balance check couldn't be done (2026-12-06): the person may try that same payment anyway, unchecked.
  const [unchecked, setUnchecked] = useState<number | null>(null);
  // Opened under "Buy": its pay buttons could sit below the fold on a phone (Nate, 2026-12-06). Once the price is in,
  // the first pay button is scrolled into view and focus moves to the panel.
  const panelRef = useRef<HTMLDivElement>(null);
  const firstPayRef = useRef<HTMLButtonElement>(null);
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
    let live = true;
    void (async () => {
      setPhase({ at: 'wallet' });
      let a: `0x${string}` | typeof TIMED_OUT;
      try {
        a = await Promise.race([connectedAddress(), new Promise<typeof TIMED_OUT>((r) => setTimeout(() => r(TIMED_OUT), WALLET_WAIT_MS))]);
      } catch (e) {
        if (live) setPhase({ at: 'stopped', why: walletErrorText(e) });
        return;
      }
      if (!live) return;
      if (a === TIMED_OUT) return setPhase({ at: 'stopped', why: W.walletTimeout });
      setAddress(a);
      setPhase({ at: 'quote' });
      const answer = await topUpQuoteAnswer(item, a);
      if (!live) return;
      const got = answer.quote as Q | null;
      if (!got) return setPhase({ at: 'stopped', why: answer.error ?? W.unavailable });
      if (!got.payTo) return setPhase({ at: 'stopped', why: W.unavailable });
      setQ(got);
      setPhase({ at: 'ready' });
    })();
    return () => {
      live = false;
    };
  }, [item, attempt]);
  useEffect(() => {
    if (phase.at !== 'ready') return;
    firstPayRef.current?.scrollIntoView({ block: 'center' });
    panelRef.current?.focus({ preventScroll: true });
  }, [phase.at]);
  // Never blank (2026-12-06): until the price is in, say what it waits for; if it stopped, say why and offer to try again.
  if (phase.at !== 'ready' || !q || !q.payTo || !address)
    return (
      <div className="top-up" data-slot="top-up" data-phase={phase.at}>
        <p role="status" className="ic-note">
          {phase.at === 'wallet' ? W.waiting : phase.at === 'quote' ? W.gettingPrice : phase.at === 'stopped' ? phase.why : W.gettingPrice}
        </p>
        {phase.at === 'stopped' && (
          <div className="top-up-choices">
            <button type="button" className="ic-secondary" onClick={() => setAttempt((n) => n + 1)} data-slot="top-up-retry">
              {W.tryAgain}
            </button>
          </div>
        )}
      </div>
    );
  const payTo = q.payTo;
  const refused = topUpPlan(q, 0);
  // After an error: keep the sent transaction to re-check, unless it never went through or can never be added.
  const afterError = (e: unknown, extraUsd?: number) => {
    if (e instanceof WalletError && e.reason === 'unchecked' && extraUsd !== undefined) {
      setNote(walletErrorText(e));
      setUnchecked(extraUsd);
      return;
    }
    setUnchecked(null);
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
  const go = async (extraUsd: number, skipCheck = false) => {
    setUnchecked(null);
    setBusy(true);
    setNote(W.waiting);
    try {
      await payTopUp({ item, extraUsd, token, payTo, usdc: q.usdc, verified, skipCheck, onSent: setSent, onWaiting: () => setNote(W.checking) });
      setSent(null);
      setNote(voice ? W.paidVoice : W.paid);
      onPaid();
    } catch (e) {
      afterError(e, extraUsd);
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
    <div className="top-up" role="dialog" aria-label={W.costs(q.priceUsd, q.balanceUsd)} data-slot="top-up" data-phase="ready" ref={panelRef} tabIndex={-1}>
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
            <button type="button" className="ic-primary" disabled={busy} onClick={() => void go(0)} ref={firstPayRef}>
              {W.payMissing(q.payUsd)}
            </button>
            <button type="button" className="ic-secondary" disabled={busy} onClick={() => void go(q.extraUsd)}>
              {W.payMore(q.extraUsd, more)}
            </button>
          </div>
          {/* The status, directly under the buttons, where it's seen (2026-12-06). */}
          {note && <p role="status" className="ic-note" data-slot="top-up-status">{note}</p>}
          {unchecked !== null && !busy && (
            <div className="top-up-choices">
              <button type="button" className="ic-secondary" onClick={() => void go(unchecked, true)} data-slot="top-up-try-anyway">
                {W.tryAnyway}
              </button>
            </div>
          )}
          {token === 'ETH' && ethUsd !== null && (
            <p className="ic-note" data-slot="eth-estimate">
              {W.ethEstimate(ethText(weiFor(q.payUsd, BigInt(Math.round(ethUsd * 1e8)), IMAGES.prepaid.ethHeadroom)), `$${(q.payUsd * (1 + IMAGES.prepaid.ethHeadroom)).toFixed(2)}`)}
            </p>
          )}
          <p className="ic-note">{token === 'ETH' ? W.howEth : voice ? W.howVoice : W.how}</p>
        </>
      )}
      {sent && note && <p role="status" className="ic-note" data-slot="top-up-status">{note}</p>}
      <p className="ic-note">{W.whichWallet}</p>
      {onClose && (
        <button type="button" className="as-quiet" disabled={busy} onClick={onClose}>
          Close
        </button>
      )}
    </div>
  );
}
