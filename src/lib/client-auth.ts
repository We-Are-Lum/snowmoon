'use client';

import { useEffect, useState } from 'react';
import { socialPerson } from './people';
import { sdk } from '@farcaster/miniapp-sdk';
import { SIGN_IN_METHODS, SOCIAL_SIGN_IN } from './config';

/**
 * Sign-in on the client, one helper for every signed-in call (docs/proposals/web-sign-in.md).
 * - Inside a Farcaster app: Quick Auth (sdk.quickAuth), silent, token kept by the SDK.
 * - On the plain website: Sign in with Farcaster through our own server, which returns the
 *   same kind of token (issued by auth.farcaster.xyz, one hour). It is kept in localStorage,
 *   never in a cookie, and sent only as a bearer header on API calls.
 */
const KEY = 'snowmoon.signin';
const EVENT = 'snowmoon:signin';
/**
 * A wallet sign-in (owner, 2026-10-13; src/lib/wallet/session.ts) is kept apart: it is sent only to
 * the routes that take one (WALLET_ROUTES), so everything else still treats the person as signed out
 * of Farcaster. A Farcaster sign-in, when there is one, wins.
 */
const WALLET_KEY = 'snowmoon.wallet';
// /api/challenge/make: the remix screen's Make takes a Lens or Bluesky sign-in (getPerson), as Make an image does
// (pre-flight 2026-11-07: without it a Lens or Bluesky person's Make went unsigned and was answered "Sign in to make it").
// '/api/voice/' (2026-12-04): the Ephelion challenge takes every sign-in (0059_voice_every_signin.sql); its routes answer
// 404, never 401, to a sign-in they don't let in, so a wallet or Lens/Bluesky token sent there is never signed out.
const WALLET_ROUTES = ['/api/images/status', '/api/images/generate', '/api/images/publish', '/api/consent', '/api/wallet/', '/api/remix/', '/api/you', '/api/scenes/', '/api/make/', '/api/oauth/approve', '/api/agents', '/api/direction', '/api/drafts', '/api/notes', '/api/requests', '/api/designs/picks', '/api/challenge/make', '/api/chat/status', '/api/chat/ask', '/api/minpentai/m/', '/api/voice/', '/api/paid/'];
/**
 * Routes matched exactly rather than by prefix: hiding one's own picture (the You page, owner 2026-10-18).
 * Not every /api/images/<id>/… route: like and report take a Farcaster sign-in only, and a wallet
 * token sent there would be answered 401, which signs the wallet out.
 */
const WALLET_EXACT = [/^\/api\/images\/[0-9a-f-]{36}\/hide$/, /^\/api\/challenge\/submit$/];
/**
 * Making and publishing a sheet's views take a Bluesky sign-in too, once Bluesky sign-in and its check are on (owner,
 * 2026-11-04; src/lib/social/design-person.ts). Only then: before, a wallet token sent there would be answered 401.
 */
const SHEET_ROUTES = [/^\/api\/designs$/, /^\/api\/designs\/sample$/];
const sheetsTakeBluesky = Boolean(SIGN_IN_METHODS.find((m) => m.id === 'bluesky')?.on) && SOCIAL_SIGN_IN.bluesky.check.on;
const takesWallet = (url: string) =>
  WALLET_ROUTES.some((r) => url.startsWith(r)) || WALLET_EXACT.some((r) => r.test(url)) || (sheetsTakeBluesky && SHEET_ROUTES.some((r) => r.test(url)));

interface WebSession {
  token: string;
  fid: number;
  username?: string | null;
  /** The relay's name for this FID, signed by our server at sign-in (shown as the byline when publishing). */
  nameProof?: string | null;
  /** Seconds since the epoch, from the token. */
  exp: number;
}

export type AuthState =
  | { kind: 'loading' }
  | { kind: 'signed-in'; fid: number; username: string | null; via: 'farcaster-app' | 'website'; expires?: number }
  | { kind: 'signed-out'; inApp: boolean };

let inAppCache: Promise<boolean> | null = null;
export function inMiniApp(): Promise<boolean> {
  return (inAppCache ??= sdk.isInMiniApp().catch(() => false));
}

function readSession(): WebSession | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as WebSession | null;
    // Treat a token with under two minutes left as gone, so nothing is lost mid-flight.
    return s && s.exp * 1000 > Date.now() + 120_000 ? s : null;
  } catch {
    return null;
  }
}

export function saveWebSession(token: string, username?: string | null, nameProof?: string | null) {
  const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { sub: number | string; exp: number };
  try {
    localStorage.setItem(KEY, JSON.stringify({ token, fid: Number(payload.sub), username: username ?? null, nameProof: nameProof ?? null, exp: payload.exp }));
  } catch {
    /* storage blocked: signed in until the page closes is not possible; the call still works once */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The signed name from a website sign-in, if there is one. */
/** The website sign-in's own token, for a question that must not sign anyone out on a 401 (the menu's working groups). */
export function webSessionToken(): string | null {
  return readSession()?.token ?? null;
}

export function webNameProof(): string | null {
  return readSession()?.nameProof ?? null;
}

export function signOut() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing stored */
  }
  window.dispatchEvent(new Event(EVENT));
}

export interface WalletSessionState {
  token: string;
  address: string;
  /** 0x1234…abcd, the byline. */
  short: string;
  exp: number;
  /**
   * The Farcaster account this wallet signs in as (src/lib/wallet/links.ts), as the server last said (2026-11-04:
   * the menu kept showing the address of a wallet the server had linked). Null: not linked. Absent: not asked yet.
   */
  linked?: { fid: number; name: string } | null;
}

function readWallet(): WalletSessionState | null {
  try {
    const s = JSON.parse(localStorage.getItem(WALLET_KEY) ?? 'null') as WalletSessionState | null;
    return s && s.exp * 1000 > Date.now() + 120_000 ? s : null;
  } catch {
    return null;
  }
}

export function saveWalletSession(token: string, address: string) {
  const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp: number };
  const a = address.toLowerCase();
  try {
    localStorage.setItem(WALLET_KEY, JSON.stringify({ token, address: a, short: `${a.slice(0, 6)}…${a.slice(-4)}`, exp: payload.exp }));
  } catch {
    /* storage blocked */
  }
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Ask the server who this wallet signs in as (the balance route, which also makes the automatic link), and keep the
 * answer with the session. Once per page load at most; right after a sign-in, and for a session kept from before
 * the menu showed links. Failures (a 401 included) leave the session as it was: it is never signed out from here.
 */
let linkAsked: Promise<void> | null = null;
export function refreshWalletLink(force = false): Promise<void> {
  if (linkAsked && !force) return linkAsked;
  linkAsked = (async () => {
    const w = readWallet();
    if (!w) return;
    // A plain fetch, not walletFetch: this question never ends the session. A 401 or any failure here leaves the
    // session as it is, and the menu shows the address (2026-11-04, check:ui: the 401 signed a valid session out).
    const res = await fetch('/api/wallet/balance', { headers: { Authorization: `Bearer ${w.token}` } }).catch(() => null);
    if (!res?.ok) return;
    const b = (await res.json().catch(() => null)) as { address?: string; linked?: { fid: number; name: string } | null } | null;
    const now = readWallet();
    if (!b || !now || now.token !== w.token || b.address?.toLowerCase() !== now.address) return;
    const linked = b.linked && Number.isInteger(b.linked.fid) && typeof b.linked.name === 'string' ? { fid: b.linked.fid, name: b.linked.name } : null;
    if (now.linked !== undefined && now.linked?.fid === linked?.fid && now.linked?.name === linked?.name) return;
    try {
      localStorage.setItem(WALLET_KEY, JSON.stringify({ ...now, linked }));
    } catch {
      return;
    }
    window.dispatchEvent(new Event(EVENT));
  })();
  return linkAsked;
}

export function signOutWallet() {
  try {
    localStorage.removeItem(WALLET_KEY);
  } catch {
    /* nothing stored */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The wallet session, kept current across components and tabs; null when there is none (or inside a Farcaster app). */
export function useWalletSession(): WalletSessionState | null {
  const [state, setState] = useState<WalletSessionState | null>(null);
  useEffect(() => {
    let alive = true;
    const check = async () => {
      const w = (await inMiniApp()) || readSession() ? null : readWallet();
      if (alive) setState(w);
      // A session that hasn't asked yet (one kept from before 2026-11-04) asks once.
      if (w && w.linked === undefined) void refreshWalletLink();
    };
    void check();
    const again = () => void check();
    window.addEventListener(EVENT, again);
    window.addEventListener('storage', again);
    return () => {
      alive = false;
      window.removeEventListener(EVENT, again);
      window.removeEventListener('storage', again);
    };
  }, []);
  return state;
}

/**
 * The wallet session, even when a Farcaster sign-in wins everywhere else (the You page and the top bar's
 * avatar show both; owner, 2026-10-18). Null when there is none.
 */
export function useWalletAlongside(): WalletSessionState | null {
  const [state, setState] = useState<WalletSessionState | null>(null);
  useEffect(() => {
    const check = () => setState(readWallet());
    check();
    window.addEventListener(EVENT, check);
    window.addEventListener('storage', check);
    return () => {
      window.removeEventListener(EVENT, check);
      window.removeEventListener('storage', check);
    };
  }, []);
  return state;
}

/**
 * A Lens or Bluesky sign-in (branch signin-lens-bluesky; src/lib/social/session.ts), kept apart like the wallet's:
 * sent only to the routes that take a wallet (WALLET_ROUTES), and only when there is no Farcaster or wallet sign-in
 * on this device. Lasts a day.
 */
const SOCIAL_KEY = 'snowmoon.social';

export interface SocialSessionState {
  token: string;
  kind: 'lens' | 'bluesky';
  /** As shown: the Bluesky handle, or the Lens username ("lens/<name>"), or "a Lens account" / "a Bluesky account". */
  name: string;
  exp: number;
}

function readSocial(): SocialSessionState | null {
  try {
    const s = JSON.parse(localStorage.getItem(SOCIAL_KEY) ?? 'null') as SocialSessionState | null;
    return s && s.exp * 1000 > Date.now() + 120_000 ? s : null;
  } catch {
    return null;
  }
}

/** The person number behind a Lens or Bluesky session token ("s1.<body>.<signature>"; src/lib/social/session.ts), or null. */
export function socialSessionPerson(token: string): number | null {
  try {
    const body = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { account?: unknown };
    return typeof body.account === 'number' ? socialPerson(body.account) : null;
  } catch {
    return null;
  }
}

export function saveSocialSession(token: string, kind: 'lens' | 'bluesky', handle: string | null) {
  const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp: number };
  try {
    localStorage.setItem(SOCIAL_KEY, JSON.stringify({ token, kind, name: handle ?? (kind === 'lens' ? 'a Lens account' : 'a Bluesky account'), exp: payload.exp }));
  } catch {
    /* storage blocked */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function signOutSocial() {
  try {
    localStorage.removeItem(SOCIAL_KEY);
  } catch {
    /* nothing stored */
  }
  window.dispatchEvent(new Event(EVENT));
}

/**
 * The Lens or Bluesky session kept on this device, whatever else is signed in: the You page sends it beside a Farcaster
 * sign-in (X-Social-Session) to offer and make a link (owner, 2026-11-04, 3a).
 */
export const socialOnDevice = (): SocialSessionState | null => readSocial();

/**
 * A second Lens or Bluesky sign-in, kept only to link it (a Bluesky account to the Lens account signed in): it never
 * signs anyone in, and is dropped once the link is made or refused.
 */
const SOCIAL_LINK_KEY = 'snowmoon.social.link';
export function saveSocialLinkSession(token: string, kind: 'lens' | 'bluesky', handle: string | null) {
  const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp: number };
  try {
    localStorage.setItem(SOCIAL_LINK_KEY, JSON.stringify({ token, kind, name: handle ?? (kind === 'lens' ? 'a Lens account' : 'a Bluesky account'), exp: payload.exp }));
  } catch {
    /* storage blocked */
  }
  window.dispatchEvent(new Event(EVENT));
}
export function socialLinkSession(): SocialSessionState | null {
  try {
    const s = JSON.parse(localStorage.getItem(SOCIAL_LINK_KEY) ?? 'null') as SocialSessionState | null;
    return s && s.exp * 1000 > Date.now() + 120_000 ? s : null;
  } catch {
    return null;
  }
}
export function dropSocialLinkSession() {
  try {
    localStorage.removeItem(SOCIAL_LINK_KEY);
  } catch {
    /* nothing stored */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Both Lens/Bluesky slots on this device, re-read whenever a sign-in changes (the You page's link panel). */
export function useSocialDevice(): { main: SocialSessionState | null; link: SocialSessionState | null } {
  const [state, setState] = useState<{ main: SocialSessionState | null; link: SocialSessionState | null }>({ main: null, link: null });
  useEffect(() => {
    const check = () => setState({ main: readSocial(), link: socialLinkSession() });
    check();
    window.addEventListener(EVENT, check);
    window.addEventListener('storage', check);
    return () => {
      window.removeEventListener(EVENT, check);
      window.removeEventListener('storage', check);
    };
  }, []);
  return state;
}

/** The Lens or Bluesky session, when it is the one in use (no Farcaster or wallet sign-in here); else null. */
export function useSocialSession(): SocialSessionState | null {
  const [state, setState] = useState<SocialSessionState | null>(null);
  useEffect(() => {
    let alive = true;
    const check = async () => {
      const s = (await inMiniApp()) || readSession() || readWallet() ? null : readSocial();
      if (alive) setState(s);
    };
    void check();
    const again = () => void check();
    window.addEventListener(EVENT, again);
    window.addEventListener('storage', again);
    return () => {
      alive = false;
      window.removeEventListener(EVENT, again);
      window.removeEventListener('storage', again);
    };
  }, []);
  return state;
}

/** fetch with the person's token when there is one; a plain fetch otherwise. */
/**
 * fetch with the wallet session's token, whatever else is signed in: for a wallet's own things when the
 * person is signed in with Farcaster too (the You page and top bar, owner 2026-10-18: show both). A
 * plain fetch when there is no wallet session; a 401 ends the wallet session only.
 */
export async function walletFetch(url: string, init?: RequestInit): Promise<Response> {
  const w = readWallet();
  if (!w) return fetch(url, init);
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${w.token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) signOutWallet();
  return res;
}

/** Routes that take only a wallet sign-in (balance, claim): the wallet's token goes there even when Farcaster is signed in too. */
const WALLET_ONLY = ['/api/wallet/'];

export async function authFetch(url: string, init?: RequestInit): Promise<Response> {
  if (WALLET_ONLY.some((r) => url.startsWith(r)) && readWallet()) return walletFetch(url, init);
  if (await inMiniApp()) return sdk.quickAuth.fetch(url, init);
  const s = readSession();
  // A Lens or Bluesky person paying with a wallet signed in alongside (Nate, 2026-12-04: "sign with a wallet while signed
  // in"): on the voice and paid routes they stay who they are (their own token), and the wallet goes alongside as the
  // payer (X-Wallet-Session, checked by the server like any wallet session).
  if (!s && (url.startsWith('/api/voice/') || url.startsWith('/api/paid/'))) {
    const social = readSocial();
    if (social) {
      const headers = new Headers(init?.headers);
      headers.set('Authorization', `Bearer ${social.token}`);
      const wallet = readWallet();
      if (wallet) headers.set('X-Wallet-Session', wallet.token);
      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) signOutSocial();
      return res;
    }
  }
  if (!s) {
    const w = takesWallet(url) ? readWallet() : null;
    // A Lens or Bluesky sign-in goes where a wallet's would, when there is no wallet one.
    const o = !w && takesWallet(url) && !url.startsWith('/api/wallet/') ? readSocial() : null;
    if (!w && !o) return fetch(url, init);
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${(w ?? o)!.token}`);
    const res = await fetch(url, { ...init, headers });
    if (res.status === 401) (w ? signOutWallet : signOutSocial)();
    return res;
  }
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${s.token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) signOut();
  return res;
}

/** Who is signed in, kept current across components and tabs. */
/**
 * Any sign-in on this device (2026-12-04, for the pages open to every sign-in, like the Ephelion challenge): Farcaster
 * (as useAuth), else a Lens or Bluesky account (a wallet beside it is its payer), else a wallet. `fid` is known for Farcaster only; the others' person
 * number comes from the server (e.g. /api/voice/status's `person`).
 */
export type AnySignIn = { kind: 'loading' } | { kind: 'signed-out'; inApp: boolean } | { kind: 'signed-in'; via: 'farcaster' | 'wallet' | 'lens' | 'bluesky'; fid: number | null };
export function useAnySignIn(): AnySignIn {
  const auth = useAuth();
  const [other, setOther] = useState<'wallet' | 'lens' | 'bluesky' | null | undefined>(undefined);
  useEffect(() => {
    // A Lens or Bluesky sign-in stays who they are when a wallet signs in alongside to pay (Nate, 2026-12-04).
    const check = () => setOther(readSocial()?.kind ?? (readWallet() ? 'wallet' : null));
    check();
    window.addEventListener(EVENT, check);
    window.addEventListener('storage', check);
    return () => {
      window.removeEventListener(EVENT, check);
      window.removeEventListener('storage', check);
    };
  }, []);
  if (auth.kind === 'signed-in') return { kind: 'signed-in', via: 'farcaster', fid: auth.fid };
  if (auth.kind === 'loading' || other === undefined) return { kind: 'loading' };
  if (other && !auth.inApp) return { kind: 'signed-in', via: other, fid: null };
  return auth;
}

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ kind: 'loading' });
  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (await inMiniApp()) {
        const res = await sdk.quickAuth.fetch('/api/auth/me').catch(() => null);
        // Not sdk.context.catch(…): the context is a bridge to the host, and a function can't cross it.
        let ctx: Awaited<typeof sdk.context> | null = null;
        try {
          ctx = await sdk.context;
        } catch {
          ctx = null;
        }
        if (!alive) return;
        if (res?.ok) {
          const { fid } = (await res.json()) as { fid: number };
          setState({ kind: 'signed-in', fid, username: ctx?.user?.username ?? null, via: 'farcaster-app' });
        } else setState({ kind: 'signed-out', inApp: true });
        return;
      }
      const s = readSession();
      if (!alive) return;
      setState(s ? { kind: 'signed-in', fid: s.fid, username: s.username ?? null, via: 'website', expires: s.exp } : { kind: 'signed-out', inApp: false });
    };
    void check();
    const again = () => void check();
    window.addEventListener(EVENT, again);
    window.addEventListener('storage', again);
    return () => {
      alive = false;
      window.removeEventListener(EVENT, again);
      window.removeEventListener('storage', again);
    };
  }, []);
  return state;
}
