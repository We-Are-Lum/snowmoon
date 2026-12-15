import type { Metadata } from 'next';
import { appUrl } from '../config';
import { embedMeta, partBEmbed } from './embeds';
import { PART_B_PUBLISH as W } from './part-b-words';

/**
 * A published Part B storyboard's link preview (2026-12-15): its own title, its first picture for Open Graph, X and the
 * Farcaster card, never indexed. Every field the /ephelion layout sets is set again here, so its poster never stands in.
 */
export function partBStoryboardMetadata(p: { id: string; title: string; name: string | null; shots: { url: string; label: string }[] }): Metadata {
  const title = W.title(p.title, p.name);
  const image = p.shots[0].url;
  const url = `${appUrl()}/ephelion/storyboard/${p.id}`;
  return {
    title,
    description: W.description,
    robots: { index: false, follow: false },
    openGraph: { title, description: W.description, url, images: [{ url: image, width: 1536, height: 1024, alt: p.shots[0].label }] },
    twitter: { card: 'summary_large_image', title, description: W.description, images: [{ url: image, alt: p.shots[0].label }] },
    other: embedMeta(partBEmbed(p.id, image)),
  };
}
