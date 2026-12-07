import { VOICE } from '../config';

/**
 * /ephelion's share image (Nate, 2026-12-04), as /challenge's poster is its preview: the top picture, ge-podium-close,
 * with the lettering drawn in code (scripts/make-ephelion-share.ts; no model): 1200×800 for the Farcaster embed,
 * 1200×630 for Open Graph and the X card. While Part A is open (until VOICE.closes), the poster with its date; after,
 * the same picture without it. The picture's credit and recipe are in public/ephelion/share-recipe.json.
 * Words: reread by Nate, 2026-12-04 ("Looks good!"): the lettering, the closed line, the alt, the title, the description.
 */
export const EPHELION_SHARE = {
  open: { embed: '/ephelion/share-1200x800.jpg', og: '/ephelion/share-1200x630.jpg' },
  closed: { embed: '/ephelion/share-closed-1200x800.jpg', og: '/ephelion/share-closed-1200x630.jpg' },
  alt: 'AI-generated picture of Lord Ephelion at a podium, for the Snowmoon voice challenge',
  title: 'Voice Lord Ephelion',
  description: 'The Snowmoon voice challenge: perform one of Lord Ephelion’s speeches, and your voice becomes his.',
} as const;
export const shareImages = (now: Date = new Date()) => (now.getTime() < Date.parse(VOICE.closes) ? EPHELION_SHARE.open : EPHELION_SHARE.closed);
