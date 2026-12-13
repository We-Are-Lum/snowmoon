import 'server-only';
import { linksIn } from './count';
import type { Fetcher } from './remote';

/**
 * A link's card, for the preview (release 3; owner, 2026-12-09): the page's own card tags (twitter:*, falling back to
 * og:* and <title>), read once when the card is made or edited, by the server, through the guarded fetch (https only,
 * no private addresses, short timeouts, a small size cap). Nothing of the page is kept but the four strings and the
 * image's address. If it can't be read, the preview says X will build its own card. X fetches the page itself when the
 * post goes out, and has the final say.
 */
export type LinkCard = { ok: true; url: string; domain: string; title: string | null; description: string | null; image: string | null; large: boolean } | { ok: false; url: string; domain: string };

/** The link X will make a card for: the card's link, else the last link in the words. Bare domains get https://. */
export function cardLink(body: string, link: string | null): string | null {
  const raw = link ?? linksIn(body).at(-1) ?? null;
  if (!raw) return null;
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x27;/gi, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
const clip = (s: string | undefined | null, n: number) => (s ? decode(s).replace(/\s+/g, ' ').trim().slice(0, n) || null : null);

/** The page's card tags, from its <head> (attributes in either order). */
export function parseCardTags(html: string): Record<string, string> {
  const head = html.slice(0, html.search(/<\/head>/i) >= 0 ? html.search(/<\/head>/i) : html.length);
  const out: Record<string, string> = {};
  for (const m of head.matchAll(/<meta\s+[^>]*>/gi)) {
    const tag = m[0];
    const key = /(?:name|property)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /content\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1];
    if (key && content !== undefined && !(key in out)) out[key] = content;
  }
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(head)?.[1];
  if (title) out['<title>'] = title;
  return out;
}

export async function readLinkCard(fetcher: Fetcher, url: string): Promise<LinkCard> {
  let domain = '';
  try {
    domain = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return { ok: false, url, domain: '' };
  }
  try {
    const r = await fetcher(url, { maxBytes: 512 * 1024, timeoutMs: 4_000 });
    if (!/text\/html|application\/xhtml/i.test(r.contentType)) return { ok: false, url, domain };
    const t = parseCardTags(r.body.toString('utf8'));
    const title = clip(t['twitter:title'] ?? t['og:title'] ?? t['<title>'], 200);
    const description = clip(t['twitter:description'] ?? t['og:description'] ?? t['description'], 300);
    let image: string | null = null;
    const rawImage = t['twitter:image'] ?? t['twitter:image:src'] ?? t['og:image'];
    if (rawImage) {
      try {
        const u = new URL(decode(rawImage), r.url);
        if (u.protocol === 'https:') image = u.href;
      } catch {
        image = null;
      }
    }
    if (!title && !image) return { ok: false, url, domain };
    return { ok: true, url, domain, title, description, image, large: (t['twitter:card'] ?? '') === 'summary_large_image' || (!t['twitter:card'] && Boolean(image)) };
  } catch {
    return { ok: false, url, domain };
  }
}
