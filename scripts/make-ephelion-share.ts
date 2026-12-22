/**
 * /ephelion's share image (Nate, 2026-12-04), as /challenge's poster is its preview: the top picture of /ephelion,
 * ge-podium-close (published version 4fb6bf5d, by @naaate from @garance's picture), with the lettering drawn in code in a
 * headless browser (no model): "Voice Lord Ephelion" large, "Snowmoon challenge · Part A · until Friday 11 December" small.
 * Two sizes: 1200×800 (the Farcaster embed, 3:2) and 1200×630 (Open Graph and the X card); and a version of each without
 * the date for after Part A closes. The picture is read from the public picture host and checked against its sha256.
 * Writes public/ephelion/share-*.jpg and public/ephelion/share-recipe.json.
 *   npx tsx scripts/make-ephelion-share.ts
 * Drafted by the coding agent (Claude, a closed model by Anthropic), 2026-12-04.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public/ephelion');
mkdirSync(OUT, { recursive: true });
const PICTURE = {
  versionId: '4fb6bf5d-ee5a-45d2-b3b3-aee6113e2a0f',
  url: 'https://pictures.snowmoon.party/images/readers/90b626857d6842fd72b7541d86d9d310.jpg',
  sha256: '90b626857d6842fd72b7541d86d9d310b98aca84340ac2f58bb1b55611d670d1',
  credit: 'Lord Ephelion · @naaate, from @garance’s picture',
  page: 'https://snowmoon.party/image/4fb6bf5d-ee5a-45d2-b3b3-aee6113e2a0f',
};
export const SHARE_WORDS = {
  title: 'Voice Lord Ephelion',
  line: 'Snowmoon challenge · Part A · until Friday 11 December',
  lineClosed: 'Snowmoon challenge',
};

const pic = Buffer.from(await (await fetch(PICTURE.url)).arrayBuffer());
const got = createHash('sha256').update(pic).digest('hex');
if (got !== PICTURE.sha256) throw new Error(`the picture isn't the published one (${got})`);
const font = (f: string) => readFileSync(path.join(ROOT, 'src/fonts', f)).toString('base64');
const crimson = font('CrimsonPro-latin.woff2');
const mono = font('DMMono-Regular-latin.woff2');
const picData = `data:image/jpeg;base64,${pic.toString('base64')}`;

const html = (w: number, h: number, line: string) => `<!doctype html><html><head><style>
@font-face { font-family: Crimson; src: url(data:font/woff2;base64,${crimson}) format('woff2'); font-weight: 400 600; }
@font-face { font-family: Mono; src: url(data:font/woff2;base64,${mono}) format('woff2'); }
html, body { margin: 0; width: ${w}px; height: ${h}px; overflow: hidden; background: #060608; }
.pic { position: absolute; inset: 0; background: url(${picData}) center 18% / cover no-repeat; }
.shade { position: absolute; inset: 0; background: linear-gradient(to top, rgba(6,6,8,0.86) 0%, rgba(6,6,8,0.55) 30%, rgba(6,6,8,0) 58%); }
.words { position: absolute; left: 64px; right: 64px; bottom: ${h === 630 ? 52 : 64}px; color: #F4F2ED; }
h1 { font-family: Crimson; font-weight: 500; font-size: ${h === 630 ? 92 : 104}px; line-height: 1; margin: 0 0 18px; letter-spacing: -0.5px; text-shadow: 0 2px 18px rgba(0,0,0,0.45); }
p { font-family: Mono; font-size: 26px; letter-spacing: 1px; margin: 0; color: #E7E4DD; }
</style></head><body><div class="pic"></div><div class="shade"></div><div class="words"><h1>${SHARE_WORDS.title}</h1><p>${line}</p></div></body></html>`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const files: Record<string, string> = {};
try {
  for (const [w, h] of [[1200, 800], [1200, 630]] as const) {
    for (const [kind, line] of [['open', SHARE_WORDS.line], ['closed', SHARE_WORDS.lineClosed]] as const) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      await page.setContent(html(w, h, line), { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      const png = await page.screenshot({ type: 'png' });
      await page.close();
      const name = `share${kind === 'closed' ? '-closed' : ''}-${w}x${h}.jpg`;
      const jpg = await sharp(png).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
      writeFileSync(path.join(OUT, name), jpg);
      files[name] = createHash('sha256').update(jpg).digest('hex');
    }
  }
} finally {
  await browser.close();
}
writeFileSync(
  path.join(OUT, 'share-recipe.json'),
  `${JSON.stringify(
    {
      what: "/ephelion's link preview (Nate, 2026-12-04): the 1200×800 for the Farcaster embed, the 1200×630 for Open Graph and the X card; the 'closed' pair after Part A closes. The picture is AI-generated; the lettering is drawn in code (no model).",
      made_by: 'A coding agent (Claude, a closed model by Anthropic), for the owner, with scripts/make-ephelion-share.ts.',
      picture: { ...PICTURE, ai: 'AI-generated (GPT Image 2.5, a closed model by OpenAI, through Vercel AI Gateway); its recipe is on its page' },
      lettering: { model: 'none', how: 'HTML and the site’s own fonts (Crimson Pro, DM Mono, under the SIL Open Font License), drawn in headless Chromium, saved as JPEG', words: SHARE_WORDS },
      files,
      made_at: new Date().toISOString(),
    },
    null,
    2,
  )}\n`,
);
console.log(JSON.stringify(files, null, 2));
