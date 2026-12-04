'use client';

import { createWalletClient, custom, type EIP1193Provider } from 'viem';
import { saveSocialLinkSession, saveSocialSession } from '../client-auth';
import { lensMessageProblem } from './lens-message';
import { safeReturn } from './return-path';

/**
 * Lens and Bluesky sign-in in the browser (branch signin-lens-bluesky). The server does the checking
 * (src/app/api/auth/lens/*, src/app/api/auth/bluesky/*); the browser only signs (Lens) or travels (Bluesky).
 * Wording of the errors: DRAFT, by the coding agent, for the owner's reread.
 */
export const SOCIAL_WORDING = {
  noWallet: 'Signing in with Lens needs a wallet in this browser: the one that owns or manages your Lens account.',
  noLensAccount: 'This wallet doesn’t own or manage a Lens account.',
  declined: 'The signature was declined.',
  odd: 'That sign-in message wasn’t for this site and this wallet, so we didn’t ask your wallet to sign it.',
  blueskyLost: 'That sign-in was started in another tab or took too long. Start again.',
  /** Bluesky sent you back without signing you in (you cancelled, or it refused). Draft wording (2026-11-06). */
  blueskyDeclined: 'Bluesky didn’t sign you in: it was cancelled or refused there. Try again.',
  server: 'Signing in didn’t work. Try again in a moment.',
} as const;

export class SocialError extends Error {}

function provider(): EIP1193Provider | null {
  return typeof window !== 'undefined' ? ((window as unknown as { ethereum?: EIP1193Provider }).ethereum ?? null) : null;
}

export interface LensChoice {
  address: `0x${string}`;
  username: string | null;
  role: 'owner' | 'manager';
}

/** The wallet in this browser, and the Lens accounts it owns or manages. */
export async function lensAccounts(): Promise<{ wallet: `0x${string}`; accounts: LensChoice[] }> {
  const p = provider();
  if (!p) throw new SocialError(SOCIAL_WORDING.noWallet);
  const [wallet] = await createWalletClient({ transport: custom(p) }).requestAddresses();
  if (!wallet) throw new SocialError(SOCIAL_WORDING.noWallet);
  const res = await fetch(`/api/auth/lens/accounts?wallet=${wallet}`).catch(() => null);
  const out = (await res?.json().catch(() => ({}))) as { accounts?: LensChoice[]; error?: string };
  if (!res?.ok || !out.accounts) throw new SocialError(out.error ?? SOCIAL_WORDING.server);
  if (!out.accounts.length) throw new SocialError(SOCIAL_WORDING.noLensAccount);
  return { wallet, accounts: out.accounts };
}

/** Sign in as this Lens account: Lens's challenge, signed by the wallet, checked by our server. */
export async function signInWithLens(wallet: `0x${string}`, account: `0x${string}`): Promise<string | null> {
  const p = provider();
  if (!p) throw new SocialError(SOCIAL_WORDING.noWallet);
  const c = await fetch('/api/auth/lens/challenge', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ account, signer: wallet }) }).catch(() => null);
  const ch = (await c?.json().catch(() => ({}))) as { text?: string; ticket?: string; error?: string };
  if (!c?.ok || !ch.text || !ch.ticket) throw new SocialError(ch.error ?? SOCIAL_WORDING.server);
  // Only a message for this site, this wallet and Lens Chain is signed (src/lib/social/lens-message.ts).
  const problem = lensMessageProblem(ch.text, { hostname: location.hostname, origin: location.origin }, wallet);
  if (problem) {
    console.warn('lens sign-in: message refused:', problem);
    throw new SocialError(SOCIAL_WORDING.odd);
  }
  let signature: `0x${string}`;
  try {
    signature = await createWalletClient({ transport: custom(p) }).signMessage({ account: wallet, message: ch.text });
  } catch {
    throw new SocialError(SOCIAL_WORDING.declined);
  }
  const v = await fetch('/api/auth/lens/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ticket: ch.ticket, signature }) }).catch(() => null);
  const out = (await v?.json().catch(() => ({}))) as { token?: string; handle?: string | null; error?: string };
  if (!v?.ok || !out.token) throw new SocialError(out.error ?? SOCIAL_WORDING.server);
  saveSocialSession(out.token, 'lens', out.handle ?? null);
  return out.handle ?? null;
}

const PENDING = 'snowmoon.bluesky.pending';
/** Set when the Bluesky sign-in is only to link it to the Lens account signed in (the You page). */
const FOR_LINK = 'snowmoon.bluesky.for-link';

/**
 * The Bluesky handle you last signed in with, on this device, to fill in the handle box next time (2026-11-05; Privacy
 * §3: "the Bluesky handle you last signed in with, to fill it in next time"). Never required; any storage error is
 * nothing remembered.
 */
const LAST_HANDLE = 'snowmoon.bluesky.last-handle';
export function lastBlueskyHandle(): string {
  try {
    const h = localStorage.getItem(LAST_HANDLE);
    return h && h.length <= 253 ? h : '';
  } catch {
    return '';
  }
}
function rememberBlueskyHandle(handle: string) {
  try {
    localStorage.setItem(LAST_HANDLE, handle);
  } catch {
    /* storage blocked: nothing remembered */
  }
}

/**
 * Start a Bluesky sign-in: the browser leaves for the person's Bluesky authorization server. With no handle (null), it
 * starts at Bluesky's own sign-in page (bsky.social), which asks which account.
 */
export async function startBlueskySignIn(handle: string | null, opts: { forLink?: boolean } = {}): Promise<void> {
  const res = await fetch('/api/auth/bluesky/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(handle === null ? { entryway: true } : { handle }) }).catch(() => null);
  const out = (await res?.json().catch(() => ({}))) as { url?: string; sealed?: string; error?: string };
  if (!res?.ok || !out.url || !out.sealed) throw new SocialError(out.error ?? SOCIAL_WORDING.server);
  try {
    sessionStorage.setItem(PENDING, out.sealed);
    // The page to come back to once signed in (Nate, 2026-12-04: "it doesn't navigate back to the page I was on").
    const here = `${location.pathname}${location.search}`;
    if (safeReturn(here)) sessionStorage.setItem(RETURN_TO, here);
    else sessionStorage.removeItem(RETURN_TO);
    if (opts.forLink) sessionStorage.setItem(FOR_LINK, '1');
    else sessionStorage.removeItem(FOR_LINK);
  } catch {
    throw new SocialError(SOCIAL_WORDING.server);
  }
  location.assign(out.url);
}

const RETURN_TO = 'snowmoon.bluesky.return';
/** The page the sign-in started from (read once; null when none or not ours). */
export function takeBlueskyReturn(): string | null {
  try {
    const p = sessionStorage.getItem(RETURN_TO);
    sessionStorage.removeItem(RETURN_TO);
    return safeReturn(p) ? p : null;
  } catch {
    return null;
  }
}

/** Finish it, on /sign-in/bluesky, with what the authorization server put in the address. */
export async function finishBlueskySignIn(params: URLSearchParams): Promise<string | null> {
  let sealed: string | null = null;
  let forLink = false;
  try {
    sealed = sessionStorage.getItem(PENDING);
    forLink = sessionStorage.getItem(FOR_LINK) === '1';
    sessionStorage.removeItem(PENDING);
    sessionStorage.removeItem(FOR_LINK);
  } catch {
    sealed = null;
  }
  if (!sealed) throw new SocialError(SOCIAL_WORDING.blueskyLost);
  // Bluesky's own refusal or a cancel (?error=…): not "the signature was declined", which is Lens's (2026-11-06).
  if (params.get('error')) throw new SocialError(SOCIAL_WORDING.blueskyDeclined);
  const res = await fetch('/api/auth/bluesky/callback', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code: params.get('code'), state: params.get('state'), iss: params.get('iss'), sealed }),
  }).catch(() => null);
  const out = (await res?.json().catch(() => ({}))) as { token?: string; handle?: string | null; error?: string };
  if (!res?.ok || !out.token) throw new SocialError(out.error ?? SOCIAL_WORDING.server);
  (forLink ? saveSocialLinkSession : saveSocialSession)(out.token, 'bluesky', out.handle ?? null);
  // Only a handle that resolved back to the account (the server's check) is remembered.
  if (out.handle) rememberBlueskyHandle(out.handle);
  return out.handle ?? null;
}
