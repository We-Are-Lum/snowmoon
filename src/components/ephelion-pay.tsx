'use client';
import { useState } from 'react';
import { authFetch } from '~/lib/client-auth';
import { TopUp } from '~/components/top-up';
import { WalletSignInButton } from '~/components/wallet';
import { PAY_LINES as P } from '~/lib/voice/pay-wording';

/**
 * Buy an extra generation, or "Convert it again", from the recorder (Nate, 2026-12-04; POST /api/voice/pay). First the
 * charge is tried from the balance; if it is short, #245's top-up panel pays what's missing from the connected wallet,
 * then the charge is tried again. A Lens or Bluesky person signs in with a wallet here first and stays who they are
 * (`walletAlongside`: a wallet sign-in is on this device beside theirs). The recording never leaves the device here.
 */
export function EphelionPay({ item, speechId, priceUsd, signedInAs, walletAlongside, needsWallet, onPaid, onSwitch, switchLabel }: {
  item: 'ephelion-entry' | 'ephelion-again';
  speechId: string | null;
  priceUsd: number;
  signedInAs: string | null;
  walletAlongside: boolean;
  needsWallet: boolean;
  onPaid: () => void;
  /** "Use another account", beside Pay wherever it appears (Nate, 2026-12-04), so no one without a wallet is stuck. */
  onSwitch?: () => void;
  switchLabel?: string;
}) {
  const switchButton = onSwitch ? (
    <button type="button" className="er-btn er-quiet" onClick={onSwitch} data-slot="pay-switch">
      {switchLabel ?? 'Use another account'}
    </button>
  ) : null;
  const [busy, setBusy] = useState(false);
  const [topUp, setTopUp] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const usd = `$${priceUsd.toFixed(2)}`;
  const buy = async () => {
    setBusy(true);
    setNote(P.paying);
    const r = await authFetch('/api/voice/pay', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ item, speechId }) }).catch(() => null);
    setBusy(false);
    const j = ((await r?.json().catch(() => ({}))) ?? {}) as { error?: string; reason?: string };
    if (r?.ok) {
      setNote(null);
      setTopUp(false);
      onPaid();
      return;
    }
    if (j.reason === 'balance') {
      setNote(null);
      setTopUp(true);
      return;
    }
    setNote(j.error ?? 'Not available right now');
  };
  if (needsWallet && !walletAlongside)
    return (
      <div className="er-pay" data-slot="pay-wallet-first">
        <p className="er-note">{P.walletFirst(signedInAs ?? 'yourself')}</p>
        <div className="er-row">
          <WalletSignInButton className="er-btn er-quiet" note={false} />
          {switchButton}
        </div>
        <p className="er-note" data-slot="pay-needs">{P.needs}</p>
      </div>
    );
  return (
    <div className="er-pay" data-slot="pay">
      <div className="er-row">
        <button type="button" className="er-btn" disabled={busy} onClick={() => void buy()}>
          {item === 'ephelion-entry' ? P.generation(usd) : P.again(usd)}
        </button>
        {switchButton}
      </div>
      <p className="er-note" data-slot="pay-needs">{P.needs}</p>
      {item === 'ephelion-entry' && <p className="er-note">{P.generationNote}</p>}
      {topUp && <TopUp item={item} verified={false} onPaid={() => void buy()} onClose={() => setTopUp(false)} />}
      {note && (
        <p className="er-note" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
