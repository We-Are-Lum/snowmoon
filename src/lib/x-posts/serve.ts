import 'server-only';
import type postgres from 'postgres';
import { getPicture, signatureOk } from './media';
import { getProposal } from './store';

/**
 * A card's picture, for its preview in Discord (release 3): only through the signed link the card itself carries
 * (src/lib/x-posts/media.ts, pictureUrl), for the card's current picture. Anything else is 404, before the picture is
 * read. The picture itself stays in the private bucket; this hands Discord one copy of it.
 */
export async function pictureFor(sql: postgres.Sql | null, botToken: string, rawId: string, s: string | null): Promise<{ status: 200; bytes: Buffer } | { status: 404 }> {
  if (!sql || !/^\d{1,15}$/.test(rawId) || !s) return { status: 404 };
  const id = Number(rawId);
  const p = await getProposal(sql, id);
  if (!p?.picture_key || !p.picture_sha256 || !signatureOk(botToken, id, p.picture_sha256, s)) return { status: 404 };
  const bytes = await getPicture(p.picture_key);
  return bytes ? { status: 200, bytes } : { status: 404 };
}
