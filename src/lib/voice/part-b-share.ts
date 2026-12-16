import type { Metadata } from 'next';
import { appUrl } from '../config';
import { embedMeta, partBShareEmbed } from './embeds';
import { partBBountyOpen } from './part-b-words';

/**
 * Part B's share image (Nate, 2026-12-16): the storyboard sheet, six of Part B's published library pictures, numbered,
 * "Storyboard Lord Ephelion", "Part B · snowmoon.party · closes 23 Dec", "Pictures made with AI"; after the close
 * (PART_B_BOUNTY.closesAt) the same without "closes 23 Dec", switching on its own as the menu does. 3:2 for the Farcaster
 * embed; 1.91:1 (the same layout) for Open Graph and X's large card, which would crop a 3:2 one. Served from the media
 * host with its recipe (the six pictures with their sha256, the layout, the composer), not from git. On
 * /storyboard/part-b, and on /ephelion while Part B is open; a published storyboard keeps its own first-picture preview.
 * Words by the coding agent (Claude, a closed model by Anthropic), reread by Nate on 2026-12-16 ("all texts fine as
 * written"; on /ephelion too, "Make a storyboard" as the button and "Storyboard Lord Ephelion" as the title).
 */
const M = 'https://media.snowmoon.party/share/part-b';
export const PART_B_SHARE = {
  recipe: `${M}/recipe-8c64b7aba64df6e3ac72b5f8bd108d4fe22f87363ccf84e0d29aba4f5f84ec68.json`,
  open: { embed: `${M}/open-3x2-2400-a0ce9997f9db20e00d49204a0f9998fb8f1f4c2779d3bb47dffbd8ddf11233c9.jpg`, og: `${M}/open-x-2400-c7b13ed4054b3811f0110ecd7b603b212a2acc23e224eef613780413b2fa8e71.jpg` },
  closed: { embed: `${M}/closed-3x2-2400-14cccdb66c59438cb9b78b31446bc3d5874f6cde623fc09f066012d1f1b25a1a.jpg`, og: `${M}/closed-x-2400-f036ac044b8880be7c93b269e152f3b02602318c5ca9c4e0b061bf8b7da218b7.jpg` },
  // 2400 wide: within Farcaster's embed limit (3000 × 2000), and light for every preview.
  size: { embed: { width: 2400, height: 1600 }, og: { width: 2400, height: 1256 } },
  // Reread 2026-12-16.
  title: 'Storyboard Lord Ephelion',
  description: 'Set ready-made pictures to one of Lord Ephelion’s speeches, then publish it: Part B of the Snowmoon challenge.',
  alt: 'Storyboard Lord Ephelion: six numbered panels of Lord Ephelion, in his study, in a commercial and before a crowd. Pictures made with AI.',
  /** The Farcaster embed's button (it opens /storyboard/part-b). Reread 2026-12-16. */
  button: 'Make a storyboard',
} as const;

/** The images for now: with the close until it passes, then without. */
export const partBShareImages = (now: Date = new Date()) => (partBBountyOpen(now) ? PART_B_SHARE.open : PART_B_SHARE.closed);

/** Part B's link preview: Open Graph and X (1.91:1), the Farcaster embed (3:2) opening Part B; never indexed. */
export function partBShareMetadata(opts: { title?: string; description?: string; url?: string; now?: Date } = {}): Metadata {
  const img = partBShareImages(opts.now);
  const title = opts.title ?? PART_B_SHARE.title;
  const description = opts.description ?? PART_B_SHARE.description;
  const url = opts.url ?? `${appUrl()}/storyboard/part-b`;
  const og = { url: img.og, width: PART_B_SHARE.size.og.width, height: PART_B_SHARE.size.og.height, alt: PART_B_SHARE.alt };
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, url, images: [og] },
    twitter: { card: 'summary_large_image', title, description, images: [{ url: img.og, alt: PART_B_SHARE.alt }] },
    other: embedMeta(partBShareEmbed(img.embed, PART_B_SHARE.button)),
  };
}
