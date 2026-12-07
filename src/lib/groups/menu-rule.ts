import type { AuthState } from '../client-auth';

/**
 * Who the menu asks about working groups (Nate, 2026-12-06): only a person signed in on the website. Not while loading,
 * not signed out, and never inside the Farcaster mini app, where /groups can't open. Returns the FID to ask about, or null.
 */
export const groupsAskable = (auth: AuthState): number | null => (auth.kind === 'signed-in' && auth.via === 'website' ? auth.fid : null);
