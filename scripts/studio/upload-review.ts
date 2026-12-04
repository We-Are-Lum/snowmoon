/**
 * Uploads a built compare page (scripts/studio/review-page.ts) to the media bucket at an unlisted address,
 * review/<random hex>/, and prints its link. Each upload gets a new address; nothing is overwritten or deleted here.
 * The R2 keys come from the environment (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY; for example
 * --env-file-if-exists=.env.local) and are never printed. Studio kit, phase 0 of docs/proposals/working-groups-studio.md.
 * Coding agent (Claude, Anthropic), 2026-12-03.
 *
 *   npx tsx --env-file-if-exists=.env.local scripts/studio/upload-review.ts <built-dir>
 *
 * Review pages are unlisted, not secret: anyone with the link can open them. Never upload recordings of people, or
 * anyone's private notes they haven't agreed to share.
 */
import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const BUCKET = 'snowmoon-media', PUBLIC = 'https://media.snowmoon.party';
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png' };

export async function upload(dir: string): Promise<{ url: string; files: number }> {
  const { R2_ACCOUNT_ID: account, R2_ACCESS_KEY_ID: id, R2_SECRET_ACCESS_KEY: secret } = process.env;
  if (!account || !id || !secret) throw new Error('R2 keys are not in the environment (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)');
  const files = readdirSync(dir).filter((f) => path.extname(f) in TYPES);
  if (!files.includes('index.html')) throw new Error(`no index.html in ${dir}`);
  const hex = randomBytes(16).toString('hex');
  const c = new S3Client({ region: 'auto', endpoint: `https://${account}.r2.cloudflarestorage.com`, credentials: { accessKeyId: id, secretAccessKey: secret } });
  for (const f of files) {
    await c.send(new PutObjectCommand({ Bucket: BUCKET, Key: `review/${hex}/${f}`, Body: readFileSync(path.join(dir, f)), ContentType: TYPES[path.extname(f)] }));
  }
  return { url: `${PUBLIC}/review/${hex}/index.html`, files: files.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) { console.log('Usage: upload-review.ts <built-dir>'); process.exit(2); }
  const r = await upload(dir);
  console.log(`${r.url} (${r.files} files)`);
}
