/**
 * DRAFT. A review sheet of storyboard pictures for the owner: each picture with its job id and take, and DRAFT on the
 * sheet, drawn in code (the pictures themselves are not changed). Coding agent (Claude, Anthropic), 2026-11-30.
 *   npx tsx adaptations/episode-1/cold-open-v3/storyboard/sheet.ts <out.jpg> <title> <id-tag> [<id-tag> …]
 * Each <id-tag> is e.g. D1-drone-g1; the frame (cropped) is used where there is one, else the raw picture.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const HERE = path.dirname(new URL(import.meta.url).pathname);
// Another pass's pictures with SHEET_IMAGES=images-out/<folder> (relative to the repository).
const OUT = path.resolve(HERE, '../../../..', process.env.SHEET_IMAGES ?? 'images-out/ep1-cold-open-v3');
const [out, title, ...items] = process.argv.slice(2);
if (!out || !title || !items.length) { console.log('Usage: sheet.ts <out.jpg> <title> <id-tag>…'); process.exit(2); }

const W = 760, COLS = 2, PAD = 24, LABEL = 40, HEAD = 70;
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
const tiles: { input: Buffer; top: number; left: number }[] = [];
let y = HEAD, rowH = 0;
for (let i = 0; i < items.length; i++) {
  const it = items[i];
  const f = [path.join(OUT, 'frames', `${it}.png`), path.join(OUT, 'raw', `${it}.png`)].find(existsSync);
  if (!f) { console.log('missing', it); continue; }
  const img = await sharp(f).resize({ width: W }).jpeg({ quality: 88 }).toBuffer();
  const h = (await sharp(img).metadata()).height!;
  const col = i % COLS;
  if (col === 0 && i > 0) { y += rowH + LABEL + PAD; rowH = 0; }
  const left = PAD + col * (W + PAD);
  tiles.push({ input: img, top: y, left });
  const lab = Buffer.from(`<svg width="${W}" height="${LABEL}"><text x="0" y="28" font-family="Menlo, monospace" font-size="22" fill="#222">${esc(it)}</text></svg>`);
  tiles.push({ input: lab, top: y + h + 4, left });
  rowH = Math.max(rowH, h);
}
const width = PAD + COLS * (W + PAD), height = y + rowH + LABEL + PAD;
const head = Buffer.from(`<svg width="${width}" height="${HEAD}"><text x="${PAD}" y="46" font-family="Helvetica, Arial, sans-serif" font-size="30" font-weight="bold" fill="#111">${esc(title)}</text><text x="${width - PAD}" y="46" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="30" font-weight="bold" fill="#c0392b">DRAFT · GPT Image 2.5 Sunburst (OpenAI, closed model)</text></svg>`);
await sharp({ create: { width, height, channels: 3, background: '#f4f1ea' } }).composite([{ input: head, top: 0, left: 0 }, ...tiles]).jpeg({ quality: 85 }).toFile(out);
console.log('wrote', out, width, 'x', height);
