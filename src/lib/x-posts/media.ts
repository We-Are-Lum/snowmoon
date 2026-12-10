import 'server-only';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp, { type Metadata } from 'sharp';
import { X_POSTS } from '../config';
import type { Fetcher } from './remote';

/**
 * A card's picture (release 3; owner, 2026-12-09). Copied from Discord when the card is made, because Discord's
 * attachment links expire in about a day; shrunk to fit X (5 MB, the longest side at most 4096 px) and kept as a JPEG
 * with its sha256, in the private R2 bucket (R2_PRIVATE_BUCKET: no public address; never the book's bucket or the
 * readers' pictures bucket), under x-posts/<sha256>.jpg. The card in Discord shows it through a signed link to this site
 * (/api/x-posts/picture/<id>), which only someone given the card's link can open; the picture reaches X only when the
 * post goes out with posting on.
 *
 * In the local tests (X_POSTS_TEST_STORE set, never on Vercel) a folder on this machine stands in for the bucket.
 */

/** Discord's own attachment hosts: the only places a picture is read from. */
export const ATTACHMENT_HOSTS = ['cdn.discordapp.com', 'media.discordapp.net'] as const;
export const keyFor = (sha256: string) => `x-posts/${sha256}.jpg`;
const KEY = /^x-posts\/[0-9a-f]{64}\.jpg$/;

export type Prepared = { bytes: Buffer; sha256: string; width: number; height: number };
export type PictureProblem = { problem: string };

/** The picture as X will get it, or why it can't be used. Raster only (JPEG, PNG or WebP); never SVG, GIF for now. */
export async function preparePicture(input: Buffer): Promise<Prepared | PictureProblem> {
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: 50_000_000 }).metadata();
  } catch {
    return { problem: 'it isn’t a picture the site can read' };
  }
  if (!meta.format || !['jpeg', 'png', 'webp'].includes(meta.format)) return { problem: meta.format === 'gif' ? 'GIFs aren’t supported yet; use a JPEG, PNG or WebP' : 'use a JPEG, PNG or WebP' };
  if ((meta.pages ?? 1) > 1) return { problem: 'animated pictures aren’t supported yet' };
  let side: number = X_POSTS.picture.maxSide;
  for (let round = 0; round < 6; round++) {
    for (const quality of [88, 80, 70, 60]) {
      const { data, info } = await sharp(input, { limitInputPixels: 50_000_000 })
        .rotate()
        .resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });
      if (data.length <= X_POSTS.picture.maxBytes) return { bytes: data, sha256: createHash('sha256').update(data).digest('hex'), width: info.width, height: info.height };
    }
    side = Math.floor(side * 0.75);
  }
  return { problem: 'it can’t be made small enough for X' };
}

/** Reads a Discord attachment: only from Discord's CDN, through the guarded fetch, capped and quick. */
export async function readAttachment(fetcher: Fetcher, url: string): Promise<Buffer | PictureProblem> {
  try {
    const r = await fetcher(url, { maxBytes: X_POSTS.picture.maxInputBytes, timeoutMs: 8_000, hosts: ATTACHMENT_HOSTS });
    return r.body;
  } catch (e) {
    return { problem: /too large/.test(String(e)) ? 'it is over 25 MB' : 'Discord’s copy couldn’t be read' };
  }
}

// --- The private store --------------------------------------------------------------------------------------------

const NEED = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_PRIVATE_BUCKET'];
const testDir = () => (process.env.X_POSTS_TEST_STORE && !process.env.VERCEL ? process.env.X_POSTS_TEST_STORE : null);
let client: S3Client | null = null;
function r2() {
  if (!NEED.every((k) => process.env[k])) throw new Error('private storage is not set up');
  client ??= new S3Client({ region: 'auto', endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`, credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! } });
  return { client, bucket: process.env.R2_PRIVATE_BUCKET! };
}
export const storeReady = () => Boolean(testDir()) || NEED.every((k) => process.env[k]);

export async function putPicture(key: string, bytes: Buffer): Promise<void> {
  if (!KEY.test(key)) throw new Error('not an X posts picture key');
  const dir = testDir();
  if (dir) {
    mkdirSync(path.dirname(path.join(dir, key)), { recursive: true });
    return void writeFileSync(path.join(dir, key), bytes);
  }
  const { client, bucket } = r2();
  await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: 'image/jpeg' }));
}

export async function getPicture(key: string): Promise<Buffer | null> {
  if (!KEY.test(key)) return null;
  const dir = testDir();
  if (dir) {
    try {
      return readFileSync(path.join(dir, key));
    } catch {
      return null;
    }
  }
  try {
    const { client, bucket } = r2();
    const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return out.Body ? Buffer.from(await out.Body.transformToByteArray()) : null;
  } catch {
    return null;
  }
}

// --- The signed link the card loads the picture from --------------------------------------------------------------

/** The signing key, derived from the bot token (no new setting; a new token makes every old link stop working). */
const signingKey = (botToken: string) => createHmac('sha256', 'snowmoon x-posts picture link').update(botToken).digest();
const sign = (botToken: string, id: number, sha256: string) => createHmac('sha256', signingKey(botToken)).update(`${id}:${sha256}`).digest('base64url').slice(0, 32);

/** The address the card's preview loads the picture from. Null without a bot token (nothing can be signed). */
export function pictureUrl(base: string, botToken: string, id: number, sha256: string): string | null {
  if (!botToken) return null;
  return `${base.replace(/\/$/, '')}/api/x-posts/picture/${id}?v=${sha256.slice(0, 16)}&s=${sign(botToken, id, sha256)}`;
}

/** Whether a link's signature is this card's picture's (its current sha256). */
export function signatureOk(botToken: string, id: number, sha256: string, s: string | null): boolean {
  if (!botToken || !s || !/^[A-Za-z0-9_-]{32}$/.test(s)) return false;
  const want = Buffer.from(sign(botToken, id, sha256));
  const got = Buffer.from(s);
  return want.length === got.length && timingSafeEqual(want, got);
}
