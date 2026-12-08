import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { getPrivate, putPrivate, putPublicKey, movePublicKeyToPrivate, publicUrl, sizePrivate } from '../images/store';

/**
 * Working groups' pictures (docs/proposals/working-groups-studio.md, phase 1).
 * - A Version's picture (made by a model in a Run, or drawn in code) is kept in the PRIVATE bucket under
 *   groups/versions/<group>/<random>.<ext>, and served only through /api/groups/image/<version> to the group's members
 *   (and to holders of a live Review link that shows it).
 * - An Upload (a picture from outside) is kept in the PUBLIC readers' bucket under groups/uploads/<group>/<random>.<ext>,
 *   so it is served through the site's picture domain on the Cloudflare zone, where the CSAM Scanning Tool sees it
 *   (Nate, 2026-12-03); it is requested once right after it is stored, so it passes through Cloudflare's cache even if
 *   nobody opens it. Its address is long and random: unlisted, not access-controlled (Nate: fine for phase 1).
 * - On a match, the Upload's file is moved to the private bucket under preserved/… and never deleted.
 * Every picture is re-encoded on the way in (metadata, GPS included, dropped). GROUPS_TEST_STORE (an absolute folder,
 * never on Vercel) keeps everything in a local folder instead, for tests and local screenshots.
 */
export const VERSION_KEY = /^groups\/versions\/[a-z0-9-]+\/[0-9a-f]{32}\.(png|jpg|webp)$/;
export const UPLOAD_KEY = /^groups\/uploads\/[a-z0-9-]+\/[0-9a-f]{32}\.(jpg|png|webp)$/;
export const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' } as const;
type Ext = keyof typeof TYPES;

export function testStore(): string | null {
  const dir = process.env.GROUPS_TEST_STORE;
  return !process.env.VERCEL && dir && path.isAbsolute(dir) ? dir : null;
}
const local = (which: 'public' | 'private', key: string) => {
  const dir = testStore()!;
  if (key.includes('..')) throw new Error('refused key');
  return path.join(dir, which, key);
};
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

/** Reads a picture's format and size, and re-encodes it without metadata. Refuses anything that isn't a picture. */
export async function clean(bytes: Buffer): Promise<{ bytes: Buffer; ext: Ext; width: number; height: number }> {
  if (!bytes.length || bytes.length > MAX_BYTES) throw new Error(`a picture must be at most ${MAX_BYTES / 1024 / 1024} MB`);
  const meta = await sharp(bytes).metadata().catch(() => null);
  const fmt = meta?.format === 'jpeg' ? 'jpg' : meta?.format;
  if (!meta?.width || !meta.height || (fmt !== 'png' && fmt !== 'jpg' && fmt !== 'webp')) throw new Error('not a PNG, JPEG or WebP picture');
  const img = sharp(bytes).rotate();
  // Width and height from the re-encoded picture, after .rotate(): a phone photo with an EXIF rotation is stored upright,
  // so its size before rotating would be swapped (Nate, 2026-12-07).
  const { data: out, info } = fmt === 'png' ? await img.png().toBuffer({ resolveWithObject: true }) : fmt === 'webp' ? await img.webp({ quality: 92 }).toBuffer({ resolveWithObject: true }) : await img.jpeg({ quality: 92 }).toBuffer({ resolveWithObject: true });
  return { bytes: out, ext: fmt, width: info.width, height: info.height };
}

/**
 * Smaller views of a Version's picture (Nate, 2026-12-08), kept in the private bucket next to the original and never
 * recorded in the database (their keys come from the original's): a thumbnail for lists and grids, a WebP about 480 px
 * wide; and, only for an original over FULL_LIMIT bytes, its full view as a high-quality WebP at full resolution (Vercel
 * refuses a function's answer over 4.5 MB). The original's bytes, and their sha256, stay the Version's and its recipe's.
 */
export const THUMB_WIDTH = 480;
export const FULL_LIMIT = 4_000_000;
export type View = 'thumb' | 'full';
/** groups/versions/<group>/<hex>.<ext> → groups/versions/<group>/<hex>.thumb.webp (or .full.webp); null for anything else. */
export function viewKey(key: string, view: View): string | null {
  return VERSION_KEY.test(key) ? `${key.slice(0, key.lastIndexOf('.'))}.${view}.webp` : null;
}
export const makeThumb = (bytes: Buffer) => sharp(bytes).resize({ width: THUMB_WIDTH, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
export const makeFullWebp = (bytes: Buffer) => sharp(bytes).webp({ quality: 90 }).toBuffer();
const putVersionFile = async (key: string, bytes: Buffer, type: string) => {
  if (testStore()) { const f = local('private', key); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, bytes); }
  else await putPrivate(key, bytes, type);
};
const getVersionFile = async (key: string): Promise<Buffer | null> => {
  if (testStore()) { const f = local('private', key); return existsSync(f) ? readFileSync(f) : null; }
  return getPrivate(key);
};

export async function saveVersionImage(group: string, raw: Buffer) {
  const c = await clean(raw);
  const key = `groups/versions/${group}/${randomBytes(16).toString('hex')}.${c.ext}`;
  await putVersionFile(key, c.bytes, TYPES[c.ext]);
  await putVersionFile(viewKey(key, 'thumb')!, await makeThumb(c.bytes), 'image/webp');
  if (c.bytes.length > FULL_LIMIT) await putVersionFile(viewKey(key, 'full')!, await makeFullWebp(c.bytes), 'image/webp');
  return { key, sha256: sha(c.bytes), width: c.width, height: c.height };
}

const sizeOfVersionFile = async (key: string): Promise<number | null> => {
  if (testStore()) { const f = local('private', key); return existsSync(f) ? statSync(f).size : null; }
  return sizePrivate(key);
};

/**
 * Makes a Version's missing views from its original (for Versions stored before views existed; scripts/groups-thumbs.ts):
 * its thumbnail, and its full WebP view if the original is over FULL_LIMIT. Reads the original only if something is
 * missing. With dryRun, says what it would make and makes nothing.
 */
export async function ensureViews(key: string, dryRun = false): Promise<{ thumb: 'kept' | 'made'; full: 'kept' | 'made' | 'not needed'; original: number | null }> {
  const tk = viewKey(key, 'thumb'), fk = viewKey(key, 'full');
  if (!tk || !fk) throw new Error('not a Version\'s picture');
  const original = await sizeOfVersionFile(key);
  if (original === null) throw new Error(`${key}: the original isn't there`);
  const hasThumb = (await sizeOfVersionFile(tk)) !== null;
  const needsFull = original > FULL_LIMIT, hasFull = needsFull ? (await sizeOfVersionFile(fk)) !== null : false;
  if ((hasThumb && (!needsFull || hasFull)) || dryRun) return { thumb: hasThumb ? 'kept' : 'made', full: !needsFull ? 'not needed' : hasFull ? 'kept' : 'made', original };
  const bytes = (await readVersionImage(key))!.bytes;
  if (!hasThumb) await putVersionFile(tk, await makeThumb(bytes), 'image/webp');
  if (needsFull && !hasFull) await putVersionFile(fk, await makeFullWebp(bytes), 'image/webp');
  return { thumb: hasThumb ? 'kept' : 'made', full: !needsFull ? 'not needed' : hasFull ? 'kept' : 'made', original };
}

/**
 * A Version's picture as shown: its thumbnail, or its full view (the original itself, or, over FULL_LIMIT, the WebP made
 * from it). A view that is missing (a Version stored before views existed) is made from the original on this first
 * request and kept.
 */
export async function readVersionView(key: string, view: View): Promise<{ bytes: Buffer; type: string } | null> {
  const vk = viewKey(key, view);
  if (!vk) return null;
  const kept = await getVersionFile(vk);
  if (kept) return { bytes: kept, type: 'image/webp' };
  const original = await readVersionImage(key);
  if (!original) return null;
  if (view === 'full' && original.bytes.length <= FULL_LIMIT) return original;
  const made = view === 'thumb' ? await makeThumb(original.bytes) : await makeFullWebp(original.bytes);
  await putVersionFile(vk, made, 'image/webp').catch(() => {});
  return { bytes: made, type: 'image/webp' };
}

export async function readVersionImage(key: string): Promise<{ bytes: Buffer; type: string } | null> {
  if (!VERSION_KEY.test(key)) return null;
  const ext = key.slice(key.lastIndexOf('.') + 1) as Ext;
  if (testStore()) { const f = local('private', key); return existsSync(f) ? { bytes: readFileSync(f), type: TYPES[ext] } : null; }
  const b = await getPrivate(key);
  return b ? { bytes: b, type: TYPES[ext] } : null;
}

/** Where an Upload is served: the public picture domain (or the test store's file route). */
export function uploadUrl(key: string): string {
  return testStore() ? `/api/groups/test-file/${key}` : publicUrl(key);
}
/** A file of the test store's public half (for the local route only). */
export function testFile(key: string): Buffer | null {
  if (!testStore() || !UPLOAD_KEY.test(key)) return null;
  const f = local('public', key);
  return existsSync(f) ? readFileSync(f) : null;
}

export async function saveUpload(group: string, raw: Buffer) {
  const c = await clean(raw);
  const key = `groups/uploads/${group}/${randomBytes(16).toString('hex')}.${c.ext}`;
  if (testStore()) { const f = local('public', key); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, c.bytes); }
  else {
    await putPublicKey(key, c.bytes, TYPES[c.ext]);
    // Once through the picture domain, so it passes through Cloudflare's cache and its CSAM Scanning Tool sees it.
    await fetch(publicUrl(key), { cache: 'no-store' }).then((r) => r.arrayBuffer()).catch(() => null);
  }
  return { key, sha256: sha(c.bytes), width: c.width, height: c.height };
}

/** A match: the file leaves the public bucket for the private one, under preserved/; nothing is deleted. */
export async function preserveUpload(key: string): Promise<string> {
  if (!UPLOAD_KEY.test(key)) throw new Error('not an upload');
  const preserved = `preserved/${key}`;
  if (testStore()) {
    const from = local('public', key), to = local('private', preserved);
    mkdirSync(path.dirname(to), { recursive: true });
    if (existsSync(from)) renameSync(from, to);
    return preserved;
  }
  await movePublicKeyToPrivate(key, preserved);
  return preserved;
}
