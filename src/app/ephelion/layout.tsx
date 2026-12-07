import type { Metadata } from 'next';
import { appUrl } from '~/lib/config';
import { embedMeta, recordEmbed } from '~/lib/voice/embeds';
import { EPHELION_SHARE, shareImages } from '~/lib/voice/ephelion-share';

/**
 * /ephelion's metadata (was /storyboard/record, Nate 2026-11-24), here in its layout. The page answers 200 (Nate,
 * 2026-11-25) and draws the voice page; the embed stays here, where it has always been. Its own miniapp embed
 * (Nate, 2026-11-22), so a cast opens on this page, not the home page, with the "Record a speech" button; never
 * indexed. Its share image (Nate, 2026-12-04): the poster while Part A is open, the same picture without the date
 * after; the layout revalidates every 60 s, so the switch follows within a minute.
 */
export const revalidate = 60;

export function generateMetadata(): Metadata {
  const img = shareImages();
  const { title, description, alt } = EPHELION_SHARE;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, url: `${appUrl()}/ephelion`, images: [{ url: `${appUrl()}${img.og}`, width: 1200, height: 630, alt }] },
    twitter: { card: 'summary_large_image', title, description, images: [{ url: `${appUrl()}${img.og}`, alt }] },
    other: embedMeta(recordEmbed(`${appUrl()}${img.embed}`)),
  };
}

export default function EphelionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
