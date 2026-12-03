/**
 * DRAFT. Builds the storyboard slideshow (slideshow.json) as a folder for review: one JPEG per picture and an index.html
 * that shows one slide at a time (tap, swipe or arrow keys), with the script lines each slide covers, taken word for
 * word from the fountain file given (Nate's draft 3; never copied into the repository). [[Notes]] are left out.
 * On a wide screen the picture is on the left and the words on the right, with nothing to scroll (Nate, 2026-12-01:
 * "On a laptop, put the picture on the left and the script text on the right"); on a phone they stack.
 * A slide may carry alternates (Nate: "Nothing gets deleted … keep the old one as an alternate so I can compare"),
 * shown as version buttons; slides taken out of the sequence are listed after the title card, never dropped.
 * Coding agent (Claude, Anthropic), 2026-12-01.
 *   npx tsx adaptations/episode-1/cold-open-v3/storyboard/build-slideshow.ts <script.fountain> [out-dir]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.resolve(HERE, '../../../images-out/ep1-cold-open-v3');
const [scriptPath, outArg] = process.argv.slice(2);
if (!scriptPath || !existsSync(scriptPath)) { console.log('Usage: build-slideshow.ts <script.fountain> [out-dir]'); process.exit(2); }
const dest = outArg ?? path.join(OUT, 'slideshow');
mkdirSync(dest, { recursive: true });
const lines = readFileSync(scriptPath, 'utf8').split('\n');
type Version = { label: string; image: string };
/** A slide from a scene with no script yet carries a heading and a caption (its frame line from the beats sheet) instead of lines. */
type Slide = { id: string; image: string; label?: string; lines: number[]; note?: string; alternates?: Version[]; heading?: string; caption?: string; caption_from?: string; book?: string[] };
const show = JSON.parse(readFileSync(path.join(HERE, 'slideshow3.json'), 'utf8')) as { slides: Slide[]; out_of_sequence?: (Slide & { why: string })[] };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

type Part = { kind: 'heading' | 'cue' | 'paren' | 'line' | 'action' | 'transition'; text: string };
function parts(nums: number[]): Part[] {
  const out: Part[] = [];
  let afterCue = false;
  for (const n of nums) {
    const raw = lines[n - 1].replace(/\[\[[^\]]*\]\]/g, '').trim();
    if (!raw) continue;
    if (/^(INT\.|EXT\.|\.)/.test(raw)) { out.push({ kind: 'heading', text: raw.replace(/^\./, '') }); afterCue = false; continue; }
    if (raw.startsWith('>')) { out.push({ kind: 'transition', text: raw.replace(/^>\s*/, '').replace(/\s*<$/, '') }); afterCue = false; continue; }
    if (/^[A-Z][A-Z .'-]+$/.test(raw) && lines[n]?.trim()) { out.push({ kind: 'cue', text: raw }); afterCue = true; continue; }
    if (raw.startsWith('(') && raw.endsWith(')')) { out.push({ kind: 'paren', text: raw }); continue; }
    out.push({ kind: afterCue ? 'line' : 'action', text: raw });
    afterCue = false;
  }
  return out;
}

const made = new Map<string, string>(); // picture -> jpg name
let missing = 0;
async function jpg(image: string): Promise<string | null> {
  if (made.has(image)) return made.get(image)!;
  // Nate, 2 December: "we don't need to crop things. Show full picture always for now": a frame's full picture (raw/,
  // 3:2) rather than the runner's middle 16:9 band, which cut heads. Lettered pictures have no raw and stay as they are.
  const rawPic = image.replace(/(^|\/)frames\//, '$1raw/').replace(/-top\.png$/, '.png');
  const src = rawPic !== image && existsSync(path.join(OUT, rawPic)) ? path.join(OUT, rawPic) : path.join(OUT, image);
  if (!existsSync(src)) { console.log('missing picture:', image); missing++; return null; }
  const name = image.replace(/[/.]/g, '-').replace(/-png$/, '') + '.jpg';
  await sharp(src).resize({ width: 1536 }).jpeg({ quality: 86 }).toFile(path.join(dest, name));
  made.set(image, name);
  return name;
}

type Built = { slide: Slide; versions: { label: string; file: string }[]; out?: string };
const built: Built[] = [];
for (const s of [...show.slides, ...(show.out_of_sequence ?? []).map((x) => ({ ...x, out: x.why }))] as (Slide & { out?: string })[]) {
  const versions: { label: string; file: string }[] = [];
  const main = await jpg(s.image);
  if (main) versions.push({ label: s.label ?? 'This version', file: main });
  for (const a of s.alternates ?? []) { const f = await jpg(a.image); if (f) versions.push({ label: a.label, file: f }); }
  if (versions.length) built.push({ slide: s, versions, out: s.out });
}
const inSeq = built.filter((b) => !b.out).length;

const slideHtml = built.map((b, i) => {
  const s = b.slide;
  const ps = parts(s.lines);
  const pos = b.out ? `out of the sequence` : `${i + 1} of ${inSeq}`;
  const vbtn = b.versions.length > 1 ? `<div class="v">${b.versions.map((v, k) => `<button data-src="${v.file}"${k ? '' : ' class="on"'}>${esc(v.label)}</button>`).join('')}</div>` : '';
  const extra = (s.heading ? `<p class="heading">${esc(s.heading)}</p>` : '') + (s.caption ? `<p class="action">${esc(s.caption)}</p>${s.caption_from ? `<p class="note">${esc(s.caption_from)}</p>` : ''}` : '') + (s.book?.length ? `<p class="note">Book: ${esc(s.book.join('; '))}</p>` : '');
  return `<section class="s" data-i="${i}"${i ? ' hidden' : ''}>
<div class="pic"><img loading="lazy" src="${b.versions[0].file}" alt="${esc(s.id)}"></div>
<div class="cap"><div class="n">${esc(s.id.replace(/^F/, 'Frame '))} · ${pos}</div>${vbtn}${b.out ? `<p class="note">${esc(b.out)}</p>` : ''}${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}${extra}${ps.length ? ps.map((p) => `<p class="${p.kind}">${esc(p.text)}</p>`).join('') : extra || b.out ? '' : '<p class="added">An added close-up (Nate: "More closeups too"); no line of its own.</p>'}</div>
</section>`;
}).join('\n');

const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Snowmoon, Episode 1: storyboard (DRAFT)</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#111;color:#eee;font:16px/1.45 Georgia,serif}
header{padding:8px 14px;font-size:13px;color:#aaa;border-bottom:1px solid #333}
header b{color:#eee;font-size:15px}.draft{color:#e57368;font-weight:bold}
header details{display:inline}header summary{display:inline;cursor:pointer;color:#9ab;text-decoration:underline}
.pic img{display:block;width:100%;aspect-ratio:3/2;object-fit:contain;background:#000}
.cap{padding:12px 16px 90px}
.n{font:12px/1 ui-monospace,Menlo,monospace;color:#888;margin-bottom:10px}
.v{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.v button{font:12px ui-monospace,Menlo,monospace;padding:6px 10px;background:#222;color:#ccc;border:1px solid #444;border-radius:6px;cursor:pointer}
.v button.on{background:#e8e2d2;color:#111;border-color:#e8e2d2}
.cap p{margin:0 0 8px}.heading{font:13px/1.3 ui-monospace,Menlo,monospace;color:#9ab;letter-spacing:.02em}
.cue{text-align:center;font:13px/1 ui-monospace,Menlo,monospace;margin:12px 0 2px!important;color:#ccc}
.paren{text-align:center;font-style:italic;color:#aaa;font-size:14px}.line{text-align:center;margin:0 6% 8px!important}
.transition{text-align:right;font:13px ui-monospace,Menlo,monospace;color:#9ab}.added,.note{color:#999;font-style:italic;font-size:14px}
nav{position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;padding:10px;background:#111e;border-top:1px solid #333}
nav button{flex:1;padding:12px;font:15px Georgia,serif;background:#222;color:#eee;border:1px solid #444;border-radius:8px;cursor:pointer}
@media (min-width:900px) and (orientation:landscape){
  body{height:100vh;display:flex;flex-direction:column;overflow:hidden}
  header{flex:none}
  .s:not([hidden]){flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) clamp(300px,28vw,440px)}
  .pic{min-height:0;display:flex;align-items:center;justify-content:center;background:#000}
  .pic img{width:100%;height:100%;aspect-ratio:auto}
  .cap{overflow-y:auto;padding:16px 20px;border-left:1px solid #333;font-size:17px}
  nav{position:static;flex:none}
}
</style>
<header><b>Snowmoon, Episode 1</b> · storyboard: the cold open and the scenes after it · <span class="draft">DRAFT</span> · <details><summary>who made what</summary>
Script: Nate (@naaate), draft 3, 30 November 2026; its lines appear beside each cold open frame word for word, and Zei's answer to the Professor is the book's line (c2-b68). The scenes after the title have no script yet: each shows its frame line from the beats sheet (made by Claude from Nate's voice notes of 1 December) and the book blocks it draws on. Pictures: GPT Image 2.5 Sunburst (OpenAI), a closed model; Zei from Nate's Midjourney picture "Zei at the railing"; prompts drafted by Claude (Anthropic), from Nate's direction. Lettering and the title card are set in code. Adapted from <i>Snowmoon</i> by Vitalik Buterin (GPL-3.0); an independent adaptation, not affiliated with the author.</details></header>
${slideHtml}
<nav><button id="p">◀ Back</button><button id="x">Next ▶</button></nav>
<script>
const S=[...document.querySelectorAll('.s')];let i=0;
function go(n){i=Math.max(0,Math.min(S.length-1,n));S.forEach((s,k)=>s.hidden=k!==i);scrollTo(0,0);history.replaceState(null,'','#'+(i+1));}
document.getElementById('p').onclick=()=>go(i-1);document.getElementById('x').onclick=()=>go(i+1);
document.querySelectorAll('.v button').forEach(b=>b.onclick=()=>{const s=b.closest('.s');s.querySelector('img').src=b.dataset.src;s.querySelectorAll('.v button').forEach(x=>x.classList.toggle('on',x===b));});
addEventListener('keydown',e=>{if(e.key==='ArrowRight')go(i+1);if(e.key==='ArrowLeft')go(i-1);});
let t0=null;addEventListener('touchstart',e=>t0=e.touches[0].clientX,{passive:true});
addEventListener('touchend',e=>{if(t0===null)return;const d=e.changedTouches[0].clientX-t0;if(Math.abs(d)>50)go(i+(d<0?1:-1));t0=null;});
const h=parseInt(location.hash.slice(1));if(h)go(h-1);
</script>`;
writeFileSync(path.join(dest, 'index.html'), html);
console.log(`${inSeq} slides in sequence, ${built.length - inSeq} out of it, ${made.size} pictures, in ${dest}${missing ? `; ${missing} pictures missing` : ''}`);
