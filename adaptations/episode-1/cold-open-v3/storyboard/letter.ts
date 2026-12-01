/**
 * DRAFT. Lettering in code for storyboard pass 1 (the model never draws words): reads lettering.json and, for each
 * entry, sets its words over its picture (or over black, for the title card) in a headless browser with the site's own
 * fonts (src/fonts: Crimson Pro, DM Mono, both OFL). Only the script's words (Nate's, draft 3) are lettered; each entry
 * says where its words are in the script. Writes images-out/ep1-cold-open-v3/lettered/<id>.png (1536 x 864) and a
 * recipe beside lettering.json. Coding agent (Claude, Anthropic), 2026-12-01.
 *   npx tsx adaptations/episode-1/cold-open-v3/storyboard/letter.ts [id …]
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, '../../../..');
const OUT = path.join(ROOT, 'images-out/ep1-cold-open-v3');
type Box = { x: number; y: number; w: number; h: number; rotate?: number; /** \n breaks a line; the words are the script's, in order */ text: string; lineHeight?: number; font: 'serif' | 'mono'; size: number; weight?: number; color: string; spacing?: string; opacity?: number; shadow?: string; align?: 'left' | 'center' };
type Entry = { base: string | null; boxes: Box[]; words_from: string };
const spec = JSON.parse(readFileSync(path.join(HERE, 'lettering.json'), 'utf8')) as { entries: Record<string, Entry> };
const only = process.argv.slice(2);
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const fontUrl = (f: string) => 'file://' + path.join(ROOT, 'src/fonts', f);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

mkdirSync(path.join(OUT, 'lettered'), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1 });
const recipes: Record<string, unknown> = existsSync(path.join(HERE, 'lettering.recipe.json')) ? JSON.parse(readFileSync(path.join(HERE, 'lettering.recipe.json'), 'utf8')) : {};
for (const [id, e] of Object.entries(spec.entries)) {
  if (only.length && !only.includes(id)) continue;
  const base = e.base ? path.join(OUT, e.base) : null;
  if (base && !existsSync(base)) { console.log(id, 'base missing:', e.base); continue; }
  const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Crimson;src:url(${fontUrl('CrimsonPro-latin.woff2')}) format('woff2');font-weight:200 900}
@font-face{font-family:DMMono;src:url(${fontUrl('DMMono-Medium-latin.woff2')}) format('woff2');font-weight:500}
html,body{margin:0;width:1536px;height:864px;overflow:hidden;background:#000}
.bg{position:absolute;inset:0;width:1536px;height:864px;object-fit:cover}
.b{position:absolute;display:flex;align-items:center;white-space:nowrap;overflow:hidden;line-height:1;text-align:center}
</style>${base ? `<img class="bg" src="file://${base}">` : ''}${e.boxes.map((b) => `<div class="b" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;justify-content:${b.align === 'left' ? 'flex-start' : 'center'};transform:rotate(${b.rotate ?? 0}deg);font-family:${b.font === 'serif' ? 'Crimson' : 'DMMono'};font-size:${b.size}px;font-weight:${b.weight ?? 500};color:${b.color};letter-spacing:${b.spacing ?? 'normal'};opacity:${b.opacity ?? 1};text-shadow:${b.shadow ?? 'none'};line-height:${b.lineHeight ?? 1}">${esc(b.text).replace(/\n/g, '<br>')}</div>`).join('')}`;
  // A page from a file, so that it may load the picture and the fonts by file:// (a page set from memory may not).
  const htmlFile = path.join(OUT, 'lettered', `.${id}.html`);
  writeFileSync(htmlFile, html);
  await page.goto('file://' + htmlFile, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family));
  const want = [...new Set(e.boxes.map((b) => (b.font === 'serif' ? 'Crimson' : 'DMMono')))];
  if (!want.every((f) => loaded.includes(f))) throw new Error(`${id}: font not loaded (${want.join(', ')}; loaded: ${loaded.join(', ') || 'none'})`);
  if (base && !(await page.evaluate(() => (document.querySelector('img.bg') as HTMLImageElement).naturalWidth > 0))) throw new Error(`${id}: picture not loaded`);
  const buf = await page.screenshot({ type: 'png' });
  const out = path.join(OUT, 'lettered', `${id}.png`);
  writeFileSync(out, buf);
  recipes[id] = {
    draft: true, made: 'in code (no model): Playwright headless Chromium, the site\'s fonts', date: new Date().toISOString(),
    base: base ? { file: path.relative(ROOT, base), sha256: sha(readFileSync(base)) } : 'black', boxes: e.boxes, words_from: e.words_from,
    output: { file: path.relative(ROOT, out), sha256: sha(buf) },
  };
  console.log(id, 'lettered');
}
await browser.close();
writeFileSync(path.join(HERE, 'lettering.recipe.json'), JSON.stringify(recipes, null, 1) + '\n');
