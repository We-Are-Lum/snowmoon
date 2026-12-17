'use client';

import { chapterLabel } from '~/lib/images/no-passage';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { isAdmin } from '~/lib/admins';
import { ILLUSTRATION_CHECK, IMAGES } from '~/lib/config';
import { authFetch, refreshWalletLink, signOut, signOutSocial, signOutWallet, useAuth, useSocialDevice, useSocialSession, useWalletAlongside, walletFetch } from '~/lib/client-auth';
import { signInOpen } from '~/lib/config';
import { SocialLinks, type SocialView } from './social-links';
import { frameView, labelFor, pictureView, posterAlt, posterView } from '~/lib/scene-posters';
import type { BoardItem, FrameItem, OwnWork, PictureItem, SceneItem, Who } from '~/lib/you';
import { AiLabel } from './recipe-sheet';
import { SignInButton } from './sign-in';
import { SignInChoices } from './sign-in-choices';
import { LinkNote, WalletPanel, WalletSignInButton } from './wallet';
import { AgentsOnYou } from './agents/agents-you';
import { exactDollars } from '~/lib/wallet/price-text';

/**
 * The You page (owner, 2026-10-18: "build the You page"), reached by tapping your name in the menu:
 * (a) your account, (b) your wallet, (c) your work, each piece with Hide. Private: everything shown is
 * read from /api/you, which answers only for the signed-in person's own session. Signed out, the page
 * shows how to sign in and nothing else.
 *
 * Every sentence on this page is DRAFT wording for the owner (coding agent, 2026-10-18), kept in W.
 */
const W = {
  title: 'You',
  signedOut: 'Sign in to see your account, your balance and what you have made here. Only you can see this page.',
  loading: 'Loading…',
  failed: 'Your page didn’t load. Try again in a moment.',
  account: 'Your account',
  // Admins (owner, 2026-11-19: "The You page links to it for admins"). DRAFT wording.
  illustrations: 'Chapter pictures: drafts waiting and the image review (admins)',
  micTest: 'Microphone test (admins)',
  farcaster: 'Farcaster',
  kindFarcaster: 'Farcaster',
  kindWallet: 'Wallet',
  kindBasename: 'Wallet · Basename',
  // The account's own network (2026-11-05, the owner's localhost sign-ins). DRAFT wording (coding agent).
  kindLens: 'Lens',
  kindBluesky: 'Bluesky',
  fid: 'Farcaster ID',
  basename: 'Basename',
  address: 'Wallet address',
  profile: 'Your public page',
  profileNote: 'Anyone can open it. It shows the scenes, remix frames and storyboards you have published here, and nothing you have hidden.',
  noProfile: 'Your public page needs a Farcaster name.',
  /** A Lens or Bluesky account has no /@ page (2026-11-05). DRAFT wording (coding agent). */
  // Owner, 2026-11-05 (draft wording): no push to link Farcaster; linked accounts v2 gives every Snowmoon account a public page.
  socialProfile: (_kind: 'Lens' | 'Bluesky') => 'Public pages for Lens and Bluesky accounts aren\u2019t ready yet.',
  signOutFarcaster: 'Sign out',
  signOutWallet: 'Sign out of this wallet',
  // "Sign out on every device" (owner, 2026-11-23; branch session-30d). DRAFT wording (coding agent).
  endAll: 'Sign out on every device',
  endAllNote: 'Ends every sign-in to this site, in every browser, including this one. Inside the Farcaster app, Farcaster keeps you signed in.',
  endAllConfirm: 'Sign out everywhere?',
  endAllYes: 'Sign out everywhere',
  endAllNo: 'Cancel',
  endAllFailed: 'That didn’t work. Try again in a moment.',
  bothWork: 'Signed in with Farcaster and a wallet on this device: the work of both accounts is listed together; each piece is hidden by its own account.',
  inApp: 'Signed in through your Farcaster app.',
  wallet: 'Wallet',
  /** Signed in with Lens or Bluesky (2026-11-05): no balance in this release; a wallet sign-in pays. DRAFT wording (coding agent). */
  socialWallet: (kind: 'Lens' | 'Bluesky') => `A ${kind} account has no balance here. To prepay for images and Remix frames, sign in with a wallet; while it is signed in, you make them as the wallet’s account.`,
  framePrice: (usd: string) => `Up to $${usd} a Remix frame: the estimated cost plus ${Math.round(IMAGES.prepaid.markup * 100)}%. A frame with fewer pictures sent costs less.`,
  farcasterWallet:
    'A Farcaster account has no balance here: References and Remix use your free daily count. Sign in with a wallet too to see its balance, add funds or add a payment. While Farcaster is signed in, Pictures and Remix still make things as your Farcaster account.',
  work: 'Your work',
  workNote: 'Only you see this list. What isn’t hidden is public at its own link. Hide takes a piece out of view for everyone at once.',
  notStored: 'Saved work can’t be read on this copy of the site, so only built-in scenes are listed.',
  scenes: 'Scenes',
  frames: 'Remix frames',
  boards: 'Storyboards',
  pictures: 'Pictures',
  none: 'None yet.',
  hiddenByYou: 'Hidden by you',
  hiddenByMaintainer: 'Hidden by the maintainer',
  hidden: 'Hidden',
  hide: 'Hide this',
  hideMaintainer: 'Hide (maintainer)',
  showAgain: 'Show it again',
  sceneConfirm: 'Hide this scene? It leaves your page and its links at once.',
  sceneConfirmNoUndo: 'Hide this scene? It leaves your page and its links at once. For now, only the maintainer can bring a hidden scene back.',
  sceneYes: 'Hide it',
  sceneNo: 'Keep it',
  version: (n: number) => `Version ${n}`,
  remixedFrom: (n: number) => `remixed from version ${n}`,
  shot: (title: string, shot: string, v: number) => `${title}, shot ${shot} · version ${v}`,
  board: (b: BoardItem) => `${b.frames} frame${b.frames === 1 ? '' : 's'} · ${b.seconds.toFixed(1)} s · ${b.sceneTitle}, version ${b.versionId}`,
  untitled: 'Untitled storyboard',
  chapter: (n: number | null, remix = false) => chapterLabel(n, remix),
  couldNot: 'Could not change it',
  // Wallet ↔ Farcaster links (owner, 2026-10-22). DRAFT wording (coding agent, 2026-10-22), for the owner.
  linkTitle: 'Link this wallet to Farcaster',
  linkOffer: 'Have a Farcaster account? Link this wallet to it, and signing in with this wallet signs you in as that account.',
  linkSignIn: 'Sign in with Farcaster to link this wallet',
  linkConfirm: (wallet: string, to: string) => `Link ${wallet} to ${to}?`,
  linkWhat: 'From now on, signing in with this wallet signs you in as this Farcaster account.',
  /** Next to the button (owner, 2026-10-22: "Show a line next to the button saying the wallet's past work will appear under their Farcaster name"). */
  linkPast: (to: string) => `What you made with this wallet before will appear under ${to}, here and on its public pages, so anyone can see this wallet is yours. Its balance stays with the wallet. You can unlink it here at any time.`,
  linkYes: 'Link them',
  linkNo: 'Not now',
  linked: (wallet: string, to: string) => `${wallet} is linked to ${to}: signing in with it signs you in as ${to}.`,
  /** Why a wallet isn't linked automatically, from the last lookup (2026-11-04, owner: "says so plainly"). DRAFT wording (coding agent). */
  foundNone: 'Not linked automatically: no Farcaster account has this wallet as its custody address or as a verified address.',
  foundMany: (n: number) => `Not linked automatically: ${n} Farcaster accounts list this wallet, so it isn’t linked to any of them on its own. You can link it to yours below.`,
  linkedHow: { verified: 'Linked because Farcaster lists this address as that account’s (its custody address or a verified address).', signed: 'Linked by you, signed in with both.', maintainer: 'Linked by the maintainer, checked on Farcaster.' },
  /** Signed in with Farcaster: a wallet linked to this account (owner, 2026-10-22: "Either side can unlink"). */
  linkedWallet: (wallet: string) => `${wallet} is linked to this account: signing in with it signs you in here.`,
  linkedEarlier: (to: string) => `What you made with this wallet shows under ${to}, and is listed with your work below.`,
  linkedBalance: 'The wallet’s balance stays with the wallet. While linked, References and Remix use the Farcaster account’s free daily count.',
  unlink: 'Unlink this wallet',
  unlinkConfirm: 'Unlink? Signing in with this wallet will be the wallet’s own account again.',
  unlinkYes: 'Unlink',
  unlinkNo: 'Keep it',
  viaWallet: 'Signed in with your linked wallet.',
  /** Signed in with a Lens or Bluesky account linked to this Farcaster account (2026-11-05). DRAFT wording (coding agent). */
  viaSocial: (kind: 'Lens' | 'Bluesky') => `Signed in with your linked ${kind} account.`,
} as const;

interface Side {
  who: Who;
  work: OwnWork;
  prices: { imageUsd: number; frameUsd: number } | null;
}
interface YouData extends Side {
  maintainer: boolean;
  /** A wallet session alongside a Farcaster one (both signed in on this device), or a linked wallet's own earlier work. */
  wallet: Side | null;
  /** The wallet on this page: its link, and whether the offer to link it applies (src/app/api/you/route.ts). */
  link: LinkView | null;
  /** Signed in with Farcaster: the wallets linked to it, other than the one in `link`. */
  linkedWallets: { address: string; short: string; how: LinkHow }[];
  /** Lens and Bluesky links (owner, 2026-11-04, 3a), while either sign-in is on. */
  social: SocialView | null;
}
/** How a link reads: 'maintainer' is LINKED_WALLETS or seeded from it (src/app/api/you/route.ts). */
type LinkHow = 'verified' | 'signed' | 'maintainer';
interface LinkView {
  wallet: { address: string; short: string };
  linked: { fid: number; how: LinkHow; at: string | null; name: string } | null;
  canUnlink: boolean;
  offer: boolean;
  /** For an unlinked wallet: how many Farcaster accounts the last lookup found (null: not looked up). */
  found: number | null;
  /** The FID signed in with Farcaster on this device, if any: who the offer links to. */
  to: number | null;
}
type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
/** Whose a listed item is, and which session acts for it (Hide goes with that account's own token). */
type Mine<T> = T & { by: Who; fetcher: Fetcher | null };

/** The network's name as shown, for a Lens or Bluesky account. */
const networkOf = (kind: 'lens' | 'bluesky') => (kind === 'lens' ? W.kindLens : W.kindBluesky);
/** The label beside the account's name: its own network (2026-11-05). */
const kindLabel = (who: Who) => (who.kind === 'wallet' ? (who.basename ? W.kindBasename : W.kindWallet) : who.kind === 'farcaster' ? W.kindFarcaster : networkOf(who.kind));

const dollars = (usd: number) => (usd >= 1 ? usd.toFixed(2) : usd.toFixed(4).replace(/0+$/, '').replace(/\.$/, ''));
const day = (iso: string) => iso.slice(0, 10);

export function YouPage() {
  const auth = useAuth();
  // The wallet session even when Farcaster is signed in too (owner, 2026-10-18: show both).
  const wallet = useWalletAlongside();
  const [data, setData] = useState<YouData | null>(null);
  const [failed, setFailed] = useState(false);
  // A Lens or Bluesky sign-in: the one in use (nothing else signed in), and both slots on this device for the link panel.
  const social = useSocialSession();
  const device = useSocialDevice();
  const signedIn = auth.kind === 'signed-in' || (auth.kind === 'signed-out' && (wallet !== null || social !== null));
  const both = auth.kind === 'signed-in' && wallet !== null;
  // The Lens or Bluesky account the link panel is about: beside a Farcaster sign-in, the one on this device; signed in
  // with Lens, a Bluesky sign-in kept only to link it; signed in with Lens or Bluesky alone, that one.
  const hereToken = auth.kind === 'signed-in' ? device.main : social?.kind === 'lens' && device.link ? device.link : social;
  const besideToken = auth.kind === 'signed-in' ? device.main : social?.kind === 'lens' ? device.link : null;
  const key = `${auth.kind === 'signed-in' ? `f${auth.fid}` : ''}${wallet ? `w${wallet.address}` : ''}${social ? `s${social.token.slice(-12)}` : ''}${besideToken ? `b${besideToken.token.slice(-12)}` : ''}`;

  const load = useCallback(async () => {
    setFailed(false);
    // With both, the Farcaster token goes as usual and the wallet's own token beside it (src/app/api/you/route.ts);
    // a Lens or Bluesky sign-in beside it goes the same way, for the link panel.
    const headers: Record<string, string> = {};
    if (both && wallet) headers['x-wallet-session'] = wallet.token;
    if (besideToken) headers['x-social-session'] = besideToken.token;
    const res = await authFetch('/api/you', Object.keys(headers).length ? { headers } : undefined).catch(() => null);
    if (res?.ok) setData((await res.json()) as YouData);
    else if (res?.status === 401) setData(null);
    else setFailed(true);
  }, [both, wallet, besideToken]);
  useEffect(() => {
    setData(null);
    if (key && auth.kind !== 'loading') void load();
  }, [key, auth.kind, load]);

  if (auth.kind === 'loading') return <Frame>{<p className="you-note">{W.loading}</p>}</Frame>;
  if (!signedIn)
    return (
      <Frame>
        <p className="you-lede">{W.signedOut}</p>
        <LinkNote className="you-note" />
        <div className="you-sign-in">
          <SignInChoices wallet={auth.kind === 'signed-out' && !auth.inApp} />
        </div>
      </Frame>
    );
  if (failed)
    return (
      <Frame>
        <p className="you-note" role="alert">
          {W.failed}
        </p>
      </Frame>
    );
  if (!data) return <Frame>{<p className="you-note">{W.loading}</p>}</Frame>;

  const { who } = data;
  // The wallet account on this page: the primary one (wallet-only), or the one alongside Farcaster.
  const walletSide: Side | null = who.kind === 'wallet' ? data : data.wallet;
  const primaryFetch: Fetcher = authFetch;
  const sides: { side: Side; fetcher: Fetcher | null }[] = [{ side: data, fetcher: primaryFetch }, ...(data.wallet ? [{ side: data.wallet, fetcher: walletFetch as Fetcher }] : [])];
  // A wallet linked to the Farcaster account on this page: its work is in the account's own list (owner, 2026-10-22).
  const linkedHere = !!data.link?.linked && who.kind === 'farcaster' && data.link.linked.fid === who.fid;
  const tag = <K extends keyof OwnWork>(k: K) =>
    sides.flatMap(({ side, fetcher }) => (side.work[k] as unknown[]).map((it) => ({ ...(it as object), by: side.who, fetcher }))) as Mine<OwnWork[K] extends (infer U)[] ? U : never>[];
  const stored = sides.every(({ side }) => side.work.stored);
  return (
    <Frame>
      {/* First, the creative act (owner, 2026-10-20): tell your agent, react to its drafts. Only while agents are switched on. */}
      <AgentsOnYou />
      {/* The 30-day note about automatic links (owner, 2026-10-22), for everyone signed in. */}
      <LinkNote className="you-note" />
      {/* The owner's image review (owner, 2026-10-23): a link for the owner only; the page and its API check again. */}
      {who.kind === 'farcaster' && who.fid !== undefined && ILLUSTRATION_CHECK.owners.includes(who.fid) && (
        <p className="you-note">
          <Link href="/you/illustrations">{W.illustrations}</Link>
        </p>
      )}
      {/* The microphone test (Nate, 2026-11-20): admins only; the page itself is a 404 to everyone else. */}
      {who.kind === 'farcaster' && isAdmin(who.fid) && (
        <p className="you-note">
          <Link href="/admin/mic-test">{W.micTest}</Link>
        </p>
      )}
      <section className="you-section" aria-labelledby="you-account">
        <h2 id="you-account">{W.account}</h2>
        <AccountRows
          who={who}
          signOut={auth.kind === 'signed-in' && auth.via === 'farcaster-app' ? null : auth.kind === 'signed-in' ? signOut : wallet ? signOutWallet : signOutSocial}
          viaWallet={auth.kind !== 'signed-in' && who.kind === 'farcaster' && wallet !== null}
          viaSocial={auth.kind !== 'signed-in' && who.kind === 'farcaster' && wallet === null && social ? social.kind : null}
        />
        {data.wallet && <AccountRows who={data.wallet.who} signOut={signOutWallet} />}
        <SignOutEverywhere />
        {data.link && <LinkPanel view={data.link} to={who.kind === 'farcaster' ? who : null} reload={load} />}
        {(data.linkedWallets ?? []).map((lw) => <LinkedWallet key={lw.address} w={lw} reload={load} />)}
        {data.social && (
          <SocialLinks
            view={data.social}
            hereToken={hereToken}
            bearer={auth.kind === 'signed-in' ? null : social}
            farcaster={auth.kind === 'signed-in'}
            lensOn={signInOpen('lens')}
            blueskyOn={signInOpen('bluesky')}
            reload={() => void load()}
          />
        )}
      </section>

      <section className="you-section" aria-labelledby="you-wallet">
        <h2 id="you-wallet">{W.wallet}</h2>
        {/* A linked wallet signed in here still has its own balance (it stays with the wallet). */}
        {walletSide || (linkedHere && wallet) ? (
          <>
            {/* Always shown with a wallet session (owner, 2026-10-18): the balance, its price, Add funds and
                "Add a payment by its transaction hash", the existing panel, reused. */}
            <WalletPanel onChange={() => void load()} linkHint={false} />
            {walletSide?.prices && <p className="you-note">{W.framePrice(exactDollars(walletSide.prices.frameUsd))}</p>}
          </>
        ) : (
          <>
            <p className="you-note">{who.kind === 'lens' || who.kind === 'bluesky' ? W.socialWallet(networkOf(who.kind)) : W.farcasterWallet}</p>
            {((auth.kind === 'signed-in' && auth.via === 'website') || (auth.kind === 'signed-out' && !auth.inApp && social !== null)) && <WalletSignInButton />}
          </>
        )}
      </section>

      <section className="you-section" aria-labelledby="you-work">
        <h2 id="you-work">{W.work}</h2>
        <p className="you-note">{W.workNote}</p>
        {data.wallet && <p className="you-note">{W.bothWork}</p>}
        {linkedHere && <p className="you-note">{W.linkedEarlier(who.name)}</p>}
        {!stored && <p className="you-note">{W.notStored}</p>}
        <WorkList title={W.scenes} id="you-scenes" items={tag('scenes')} render={(s) => <SceneRow key={s.versionId} s={s} reload={load} />} />
        <WorkList title={W.frames} id="you-frames" items={tag('frames')} render={(f) => <FrameRow key={f.id} f={f} reload={load} />} />
        <WorkList title={W.boards} id="you-boards" items={tag('boards')} render={(b) => <BoardRow key={b.id} b={b} reload={load} />} />
        <WorkList title={W.pictures} id="you-pictures" items={tag('pictures')} render={(p) => <PictureRow key={p.versionId} p={p} reload={load} />} />
      </section>
    </Frame>
  );
}

/**
 * "Sign out on every device" (owner, 2026-11-23): one tap, then a confirm, ends every session of this person on the
 * site (POST /api/auth/sign-out-everywhere), and this browser forgets its own sign-ins.
 */
function SignOutEverywhere() {
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy' | 'failed'>('idle');
  const go = async () => {
    setStep('busy');
    const r = await authFetch('/api/auth/sign-out-everywhere', { method: 'POST' }).catch(() => null);
    if (!r?.ok) return setStep('failed');
    signOut();
    signOutWallet();
    signOutSocial();
    window.location.reload();
  };
  return (
    <div className="you-end-all">
      {step === 'confirm' || step === 'busy' ? (
        <p className="you-note">
          {W.endAllConfirm}{' '}
          <button type="button" className="ic-secondary" disabled={step === 'busy'} onClick={() => void go()}>{W.endAllYes}</button>{' '}
          <button type="button" className="ic-secondary" disabled={step === 'busy'} onClick={() => setStep('idle')}>{W.endAllNo}</button>
        </p>
      ) : (
        <button type="button" className="ic-secondary you-sign-out" onClick={() => setStep('confirm')}>{W.endAll}</button>
      )}
      <p className="you-note">{step === 'failed' ? W.endAllFailed : W.endAllNote}</p>
    </div>
  );
}

/** One signed-in account's rows: its name (name order: Farcaster, Basename, address), its ids, its public page, and Sign out. */
function AccountRows({ who, signOut: out, viaWallet = false, viaSocial = null }: { who: Who; signOut: (() => void) | null; viaWallet?: boolean; viaSocial?: 'lens' | 'bluesky' | null }) {
  return (
    <div className="you-account" data-kind={who.kind}>
      <p className="you-name">
        {who.name}
        <span className="label you-kind">{kindLabel(who)}</span>
      </p>
      {/* Only the rows that apply to this account (2026-11-05): a Lens or Bluesky account has no FID or address here. */}
      <dl className="you-facts">
        {who.kind === 'farcaster' && (
          <>
            {who.username && who.name !== `@${who.username}` && (
              <div>
                <dt className="label">{W.farcaster}</dt>
                <dd>@{who.username}</dd>
              </div>
            )}
            {who.fid !== undefined && (
              <div>
                <dt className="label">{W.fid}</dt>
                <dd>{who.fid}</dd>
              </div>
            )}
          </>
        )}
        {who.kind === 'wallet' && (
          <>
            {who.basename && who.name !== who.basename && (
              <div>
                <dt className="label">{W.basename}</dt>
                <dd>{who.basename}</dd>
              </div>
            )}
            {who.address && (
              <div>
                <dt className="label">{W.address}</dt>
                <dd className="you-addr">{who.address}</dd>
              </div>
            )}
          </>
        )}
        <div>
          <dt className="label">{W.profile}</dt>
          <dd>{who.handle ? <Link href={`/@${who.handle}`}>{`/@${who.handle}`}</Link> : who.kind === 'lens' || who.kind === 'bluesky' ? W.socialProfile(networkOf(who.kind)) : W.noProfile}</dd>
        </div>
      </dl>
      {who.handle && <p className="you-note">{W.profileNote}</p>}
      {viaSocial && <p className="you-note">{W.viaSocial(networkOf(viaSocial))}</p>}
      {viaWallet ? (
        <p className="you-note">{W.viaWallet}</p>
      ) : out ? (
        <button type="button" className="ic-secondary you-sign-out" onClick={out}>
          {who.kind === 'wallet' ? W.signOutWallet : W.signOutFarcaster}
        </button>
      ) : (
        <p className="you-note">{W.inApp}</p>
      )}
    </div>
  );
}

/**
 * Wallet ↔ Farcaster link (owner, 2026-10-22): the offer (sign in with Farcaster, see who it links to, confirm), or the
 * link as it is, with Unlink. The server checks both sign-ins itself (src/app/api/wallet-link/route.ts).
 */
function LinkPanel({ view, to, reload }: { view: LinkView; to: Who | null; reload: () => void }) {
  const walletW = useWalletAlongside();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [later, setLater] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const walletName = view.wallet.short;
  const done = async (r: Response | null) => {
    const out = (await r?.json().catch(() => ({}))) as { error?: string } | undefined;
    setBusy(false);
    setAsking(false);
    if (!r?.ok) return setNote(out?.error ?? W.couldNot);
    setNote(null);
    // The menu's name follows the link (2026-11-04).
    void refreshWalletLink(true);
    reload();
  };
  const linkNow = async () => {
    if (!walletW || view.to === null) return;
    setBusy(true);
    // The Farcaster sign-in as the bearer, the wallet's own token beside it; the FID shown is the FID linked.
    const r = await authFetch('/api/wallet-link', { method: 'POST', headers: { 'content-type': 'application/json', 'x-wallet-session': walletW.token }, body: JSON.stringify({ fid: view.to }) }).catch(() => null);
    await done(r);
  };
  const unlinkNow = async () => {
    setBusy(true);
    await done(await walletFetch('/api/wallet-link', { method: 'DELETE' }).catch(() => null));
  };
  const status = note && (
    <p className="you-note" role="status">
      {note}
    </p>
  );

  if (view.linked) {
    const l = view.linked;
    return (
      <div className="you-link" aria-label={W.linkTitle}>
        <p className="you-note">{W.linked(walletName, l.name)}</p>
        <p className="you-note">{W.linkedHow[l.how]}</p>
        <p className="you-note">{W.linkedBalance}</p>
        {view.canUnlink ? (
          <div className="you-actions">
            {asking ? (
              <>
                <span className="you-note">{W.unlinkConfirm}</span>
                <button type="button" className="ic-secondary" disabled={busy} onClick={() => void unlinkNow()}>
                  {W.unlinkYes}
                </button>
                <button type="button" className="ic-secondary" disabled={busy} onClick={() => setAsking(false)}>
                  {W.unlinkNo}
                </button>
              </>
            ) : (
              <button type="button" className="ic-secondary" onClick={() => setAsking(true)}>
                {W.unlink}
              </button>
            )}
          </div>
        ) : null}
        {status}
      </div>
    );
  }
  const why = view.found === 0 ? W.foundNone : view.found !== null && view.found > 1 ? W.foundMany(view.found) : null;
  if (!view.offer || later) return why ? <p className="you-note" data-link-found={view.found ?? ''}>{why}</p> : null;
  return (
    <div className="you-link" aria-label={W.linkTitle}>
      <h3 className="label">{W.linkTitle}</h3>
      {why && <p className="you-note" data-link-found={view.found ?? ''}>{why}</p>}
      {view.to === null || !to ? (
        <>
          <p className="you-note">{W.linkOffer}</p>
          <SignInButton className="ic-secondary" label={W.linkSignIn} />
        </>
      ) : (
        <>
          <p className="you-name">{W.linkConfirm(walletName, `${to.name} (FID ${view.to})`)}</p>
          <p className="you-note">{W.linkWhat}</p>
          <div className="you-actions">
            <span className="you-note">{W.linkPast(to.name)}</span>
            <button type="button" className="ic-secondary" disabled={busy || !walletW} onClick={() => void linkNow()}>
              {W.linkYes}
            </button>
            <button type="button" className="ic-secondary" disabled={busy} onClick={() => setLater(true)}>
              {W.linkNo}
            </button>
          </div>
        </>
      )}
      {status}
    </div>
  );
}

/** A wallet linked to the Farcaster account signed in, with Unlink from this side (owner, 2026-10-22: "Either side can unlink"). */
function LinkedWallet({ w, reload }: { w: YouData['linkedWallets'][number]; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const unlinkNow = async () => {
    setBusy(true);
    // The Farcaster sign-in as the bearer; the server ends only this FID's own link to that wallet.
    const r = await authFetch('/api/wallet-link', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ wallet: w.address }) }).catch(() => null);
    const out = (await r?.json().catch(() => ({}))) as { error?: string } | undefined;
    setBusy(false);
    setAsking(false);
    if (!r?.ok) return setNote(out?.error ?? W.couldNot);
    setNote(null);
    reload();
  };
  return (
    <div className="you-link" aria-label={W.linkTitle}>
      <p className="you-note">{W.linkedWallet(w.short)}</p>
      <p className="you-note">{W.linkedHow[w.how]}</p>
      <div className="you-actions">
        {asking ? (
          <>
            <span className="you-note">{W.unlinkConfirm}</span>
            <button type="button" className="ic-secondary" disabled={busy} onClick={() => void unlinkNow()}>
              {W.unlinkYes}
            </button>
            <button type="button" className="ic-secondary" disabled={busy} onClick={() => setAsking(false)}>
              {W.unlinkNo}
            </button>
          </>
        ) : (
          <button type="button" className="ic-secondary" onClick={() => setAsking(true)}>
            {W.unlink}
          </button>
        )}
      </div>
      {note && (
        <p className="you-note" role="status">
          {note}
        </p>
      )}
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="you">
      <h1 className="you-title">{W.title}</h1>
      {children}
    </main>
  );
}

function WorkList<T>({ title, id, items, render }: { title: string; id: string; items: T[]; render: (t: T) => React.ReactNode }) {
  return (
    <div className="you-work" aria-labelledby={id}>
      <h3 id={id} className="label">
        {title} · {items.length}
      </h3>
      {items.length ? <ul className="you-list">{items.map(render)}</ul> : <p className="you-note">{W.none}</p>}
    </div>
  );
}

/** Hide and "Show it again", through each kind's existing route; the server checks it is the person's own. */
function HideControl({ route, hidden, canUnhide, maintainerOnly, confirm, fetcher, onDone }: { route: string; hidden: boolean; canUnhide: boolean; maintainerOnly?: boolean; confirm?: string; fetcher: Fetcher | null; onDone: () => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (!fetcher) return null;
  const act = async (hide: boolean) => {
    setBusy(true);
    setNote(null);
    const r = await fetcher(route, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hide }) }).catch(() => null);
    const out = (await r?.json().catch(() => ({}))) as { error?: string } | undefined;
    setBusy(false);
    setAsking(false);
    if (!r?.ok) return setNote(out?.error ?? W.couldNot);
    onDone();
  };
  if (hidden)
    return canUnhide ? (
      <div className="you-actions">
        <button type="button" className="ic-secondary" disabled={busy} onClick={() => void act(false)}>
          {W.showAgain}
        </button>
        {note && <span className="you-note" role="status">{note}</span>}
      </div>
    ) : null;
  return (
    <div className="you-actions">
      {asking ? (
        <>
          <span className="you-note">{confirm}</span>
          <button type="button" className="ic-secondary" disabled={busy} onClick={() => void act(true)}>
            {W.sceneYes}
          </button>
          <button type="button" className="ic-secondary" disabled={busy} onClick={() => setAsking(false)}>
            {W.sceneNo}
          </button>
        </>
      ) : (
        <button type="button" className="ic-secondary" disabled={busy} onClick={() => (confirm ? setAsking(true) : void act(true))}>
          {maintainerOnly ? W.hideMaintainer : W.hide}
        </button>
      )}
      {note && (
        <span className="you-note" role="status">
          {note}
        </span>
      )}
    </div>
  );
}

const hiddenLine = (role: 'maker' | 'maintainer' | null | undefined) => (role === 'maker' ? W.hiddenByYou : role === 'maintainer' ? W.hiddenByMaintainer : W.hidden);

function SceneRow({ s, reload }: { s: Mine<SceneItem>; reload: () => void }) {
  const who = s.by;
  const recorded = s.hiddenRole !== undefined;
  return (
    <li className={`you-item${s.hidden ? ' is-hidden' : ''}`}>
      {s.poster && (
        <figure className="you-fig">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.poster} alt={posterAlt(s.versionId, s.title)} width={320} height={180} loading="lazy" />
          <figcaption>
            <AiLabel kind="image" text={labelFor(who.name)} view={posterView({ id: s.versionId, adaptationId: s.adaptationId, createdAt: s.createdAt, recipe: { ai_label: s.aiLabel, recipe_url: s.recipeUrl } }, s.title, who.name)} />
          </figcaption>
        </figure>
      )}
      <div className="you-item-body">
        <p className="you-item-title">{s.path ? <Link href={s.path}>{s.title}</Link> : s.title}</p>
        <p className="you-meta">
          {W.version(s.versionId)} · {s.createdAt}
          {s.parentId !== null && ` · ${W.remixedFrom(s.parentId)}`}
        </p>
        {s.hidden && <p className="you-meta">{hiddenLine(s.hiddenRole)}</p>}
        <HideControl
          route={`/api/scenes/${s.versionId}/hide`}
          hidden={s.hidden}
          canUnhide={recorded && s.hiddenRole === 'maker'}
          confirm={recorded ? W.sceneConfirm : W.sceneConfirmNoUndo}
          fetcher={s.fetcher}
          onDone={reload}
        />
      </div>
    </li>
  );
}

function FrameRow({ f, reload }: { f: Mine<FrameItem>; reload: () => void }) {
  const who = f.by;
  return (
    <li className={`you-item${f.hidden ? ' is-hidden' : ''}`}>
      {f.url && (
        <figure className="you-fig">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={f.url} alt={`A remix of shot ${f.shot}: ${f.words}`} width={320} height={180} loading="lazy" />
          <figcaption>
            <AiLabel kind="image" text={labelFor(who.name)} view={frameView({ id: f.id, by: who.name, title: f.title, shot: f.shot, versionId: f.versionId, words: f.words, at: f.createdAt, model: f.model })} />
          </figcaption>
        </figure>
      )}
      <div className="you-item-body">
        <p className="you-item-title">{f.hidden ? W.shot(f.title, f.shot, f.versionId) : <Link href={`/remix/${f.id}`}>{W.shot(f.title, f.shot, f.versionId)}</Link>}</p>
        <p className="you-words">{f.words}</p>
        <p className="you-meta">
          {day(f.createdAt)}
          {f.hidden && ` · ${hiddenLine(f.hiddenRole)}`}
        </p>
        <HideControl route={`/api/remix/${f.id}/hide`} hidden={f.hidden} canUnhide={f.hiddenRole === 'maker'} fetcher={f.fetcher} onDone={reload} />
      </div>
    </li>
  );
}

function BoardRow({ b, reload }: { b: Mine<BoardItem>; reload: () => void }) {
  return (
    <li className={`you-item you-item-text${b.hidden ? ' is-hidden' : ''}`}>
      <div className="you-item-body">
        <p className="you-item-title">{b.hidden ? b.title || W.untitled : <Link href={`/storyboard/${b.id}`}>{b.title || W.untitled}</Link>}</p>
        <p className="you-meta">
          {W.board(b)} · {day(b.createdAt)}
          {b.hidden && ` · ${hiddenLine(b.hiddenRole)}`}
        </p>
        <HideControl route={`/api/remix/storyboard/${b.id}/hide`} hidden={b.hidden} canUnhide={b.hiddenRole === 'maker'} fetcher={b.fetcher} onDone={reload} />
      </div>
    </li>
  );
}

function PictureRow({ p, reload }: { p: Mine<PictureItem>; reload: () => void }) {
  const who = p.by;
  return (
    <li className={`you-item${p.hidden ? ' is-hidden' : ''}`}>
      {p.url && (
        <figure className="you-fig">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.url} alt={p.prompt || W.chapter(p.chapter, p.remix)} width={320} height={320} loading="lazy" />
          <figcaption>
            <AiLabel kind="image" text={labelFor(who.name)} view={pictureView({ versionId: p.versionId, by: who.name, prompt: p.prompt, chapter: p.chapter, remix: p.remix, at: p.createdAt })} />
          </figcaption>
        </figure>
      )}
      <div className="you-item-body">
        <p className="you-item-title">{p.hidden ? W.chapter(p.chapter, p.remix) : <Link href={`/image/${p.versionId}`}>{W.chapter(p.chapter, p.remix)}</Link>}</p>
        {p.prompt && <p className="you-words">{p.prompt}</p>}
        <p className="you-meta">
          {day(p.createdAt)}
          {p.hidden && ` · ${p.canUnhide ? W.hiddenByYou : W.hidden}`}
        </p>
        <HideControl route={`/api/images/${p.versionId}/hide`} hidden={p.hidden} canUnhide={p.canUnhide} fetcher={p.fetcher} onDone={reload} />
      </div>
    </li>
  );
}
