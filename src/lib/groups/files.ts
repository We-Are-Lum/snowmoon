import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { getPrivate, putPrivate, putPublicKey, movePublicKeyToPrivate, publicUrl } from '../images/store';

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

export async function saveVersionImage(group: string, raw: Buffer) {
  const c = await clean(raw);
  const key = `groups/versions/${group}/${randomBytes(16).toString('hex')}.${c.ext}`;
  if (testStore()) { const f = local('private', key); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, c.bytes); }
  else await putPrivate(key, c.bytes, TYPES[c.ext]);
  return { key, sha256: sha(c.bytes), width: c.width, height: c.height };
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
