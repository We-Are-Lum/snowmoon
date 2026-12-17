import 'server-only';
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { local } from './store';

/**
 * Public copies of a published storyboard (slice 4, DRAFT): storyboards/<publication id>/<name>-<sha256>.<ext>, in the
 * readers' public bucket (R2_BUCKET, served at R2_IMAGES_PUBLIC_URL), deleted again on a take-down. Only at publish,
 * by the person's own act. In the local tests a `public/` folder in the test store stands in, served by
 * /api/voice/public/<key> (VOICE_TEST_ON only). Which bucket, and whether the readers' key may write under
 * storyboards/, is Nate's to confirm before publishing is switched on (VOICE.publish).
 */
// Takes (Nate, 2026-11-26) under takes/<publication id>/, as storyboards are. Videos (Nate, 2026-12-15): a take's under
// takes/<id>/, a Part B storyboard's under part-b/<publication id>/, each video-<fingerprint>.mp4 (src/lib/voice/video-plan.ts).
export const PUBLIC_KEY = /^(storyboards|takes|part-b)\/[0-9a-f-]{36}\/[a-z0-9-]{1,40}-[0-9a-f]{64}\.(mp3|png|jpg|mp4)$/;
const PUBLIC_NEED = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET', 'R2_IMAGES_PUBLIC_URL'];
const contentType = (key: string) => (key.endsWith('.mp3') ? 'audio/mpeg' : key.endsWith('.mp4') ? 'video/mp4' : key.endsWith('.png') ? 'image/png' : 'image/jpeg');
// A video downloads as a file, named for posting (a phone saves it rather than only playing it).
const disposition = (key: string) => (key.endsWith('.mp4') ? `attachment; filename="snowmoon-${key.split('/')[0] === 'takes' ? 'take' : 'storyboard'}-${key.split('/')[1].slice(0, 8)}.mp4"` : undefined);
export const publicStoreReady = () => Boolean(local()) || PUBLIC_NEED.every((k) => process.env[k]);

export function publicUrl(key: string): string {
  if (local()) return `/api/voice/public/${key}`;
  return `${String(process.env.R2_IMAGES_PUBLIC_URL ?? '').replace(/\/$/, '')}/${key}`;
}

export async function putPublic(key: string, bytes: Uint8Array): Promise<void> {
  if (!PUBLIC_KEY.test(key)) throw new Error('not a storyboard key');
  const dir = local();
  if (dir) {
    const f = path.join(dir, 'public', key);
    mkdirSync(path.dirname(f), { recursive: true });
    writeFileSync(f, bytes);
    return;
  }
  await r2().send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET!, Key: key, Body: bytes, ContentType: contentType(key), ContentDisposition: disposition(key), CacheControl: 'public, max-age=300' }));
}

/** A public file's bytes (to keep a hidden storyboard's files privately), or null if it isn't there. */
export async function getPublic(key: string): Promise<Uint8Array | null> {
  if (!PUBLIC_KEY.test(key)) return null;
  const dir = local();
  if (dir) {
    try {
      return new Uint8Array(readFileSync(path.join(dir, 'public', key)));
    } catch {
      return null;
    }
  }
  try {
    const out = await r2().send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET!, Key: key }));
    return out.Body ? new Uint8Array(await out.Body.transformToByteArray()) : null;
  } catch {
    return null;
  }
}

export async function deletePublic(key: string): Promise<void> {
  if (!PUBLIC_KEY.test(key)) return;
  const dir = local();
  if (dir) return void rmSync(path.join(dir, 'public', key), { force: true });
  await r2().send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET!, Key: key }));
}

/** Whether a public file is there (a video, before offering it). */
export async function headPublic(key: string): Promise<boolean> {
  if (!PUBLIC_KEY.test(key)) return false;
  const dir = local();
  if (dir) return existsSync(path.join(dir, 'public', key));
  return r2().send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET!, Key: key })).then(() => true, () => false);
}

/** The public keys under a prefix of one take's or publication's folder (its videos, to remove them). */
export async function listPublic(prefix: string): Promise<string[]> {
  if (!/^(storyboards|takes|part-b)\/[0-9a-f-]{36}\/[a-z0-9-]*$/.test(prefix)) return [];
  const dir = local();
  if (dir) {
    const folder = path.join(dir, 'public', path.dirname(`${prefix}x`));
    const start = path.basename(`${prefix}x`).slice(0, -1);
    return existsSync(folder) ? readdirSync(folder).filter((f) => f.startsWith(start)).map((f) => `${path.dirname(`${prefix}x`)}/${f}`) : [];
  }
  const out = await r2().send(new ListObjectsV2Command({ Bucket: process.env.R2_BUCKET!, Prefix: prefix, MaxKeys: 100 }));
  return (out.Contents ?? []).map((o) => String(o.Key)).filter((k) => PUBLIC_KEY.test(k));
}

/** The local stand-in's public file (VOICE_TEST_ON only), for /api/voice/public/<key>. */
export function localPublic(key: string): { bytes: Uint8Array; type: string } | null {
  const dir = local();
  if (!dir || !PUBLIC_KEY.test(key)) return null;
  try {
    return { bytes: new Uint8Array(readFileSync(path.join(dir, 'public', key))), type: contentType(key) };
  } catch {
    return null;
  }
}

let client: S3Client | null = null;
function r2() {
  if (!PUBLIC_NEED.every((k) => process.env[k])) throw new Error('public storage is not set up');
  client ??= new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
  });
  return client;
}
