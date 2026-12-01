/**
 * DRAFT. Builds the storyboard slideshow (slideshow.json) as a folder for review: one JPEG per slide and an index.html
 * that shows one slide at a time (tap, swipe or arrow keys), with the script lines each slide covers, taken word for
 * word from the fountain file given (Nate's draft 3; never copied into the repository). [[Notes]] are left out.
 * Coding agent (Claude, Anthropic), 2026-12-01.
 *   npx tsx adaptations/episode-1/cold-open-v3/storyboard/build-slideshow.ts <script.fountain> [out-dir]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.resolve(HERE, '../../../../images-out/ep1-cold-open-v3');
const [scriptPath, outArg] = process.argv.slice(2);
if (!scriptPath || !existsSync(scriptPath)) { console.log('Usage: build-slideshow.ts <script.fountain> [out-dir]'); process.exit(2); }
const dest = outArg ?? path.join(OUT, 'slideshow');
mkdirSync(dest, { recursive: true });
const lines = readFileSync(scriptPath, 'utf8').split('\n');
const show = JSON.parse(readFileSync(path.join(HERE, 'slideshow.json'), 'utf8')) as { slides: { id: string; image: string; lines: number[] }[] };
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

const slides: { id: string; file: string; parts: Part[] }[] = [];
let missing = 0;
for (const [i, s] of show.slides.entries()) {
  const src = path.join(OUT, s.image);
  if (!existsSync(src)) { console.log('missing picture:', s.id, s.image); missing++; continue; }
  const file = `${String(i + 1).padStart(2, '0')}-${s.id}.jpg`;
  await sharp(src).resize({ width: 1536 }).jpeg({ quality: 86 }).toFile(path.join(dest, file));
  slides.push({ id: s.id, file, parts: parts(s.lines) });
}

const slideHtml = slides.map((s, i) => `<section class="s" data-i="${i}"${i ? ' hidden' : ''}>
<img src="${s.file}" alt="${esc(s.id)}">
<div class="cap"><div class="n">${esc(s.id.replace(/^F/, 'Frame '))} · ${i + 1} of ${slides.length}</div>${s.parts.length ? s.parts.map((p) => `<p class="${p.kind}">${esc(p.text)}</p>`).join('') : '<p class="added">An added close-up (Nate: "More closeups too"); no line of its own.</p>'}</div>
</section>`).join('\n');

const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Snowmoon, Episode 1: the cold open (storyboard, DRAFT)</title>
<style>
body{margin:0;background:#111;color:#eee;font:16px/1.45 Georgia,serif}
header{padding:10px 14px;font-size:13px;color:#aaa;border-bottom:1px solid #333}
header b{color:#eee;font-size:15px}.draft{color:#e57368;font-weight:bold}
.s img{display:block;width:100%;max-width:1100px;margin:0 auto;aspect-ratio:16/9;object-fit:cover;background:#000}
.cap{max-width:760px;margin:0 auto;padding:12px 16px 90px}
.n{font:12px/1 ui-monospace,Menlo,monospace;color:#888;margin-bottom:10px}
.cap p{margin:0 0 8px}.heading{font:13px/1.3 ui-monospace,Menlo,monospace;color:#9ab;letter-spacing:.02em}
.cue{text-align:center;font:13px/1 ui-monospace,Menlo,monospace;margin:12px 0 2px!important;color:#ccc}
.paren{text-align:center;font-style:italic;color:#aaa;font-size:14px}.line{text-align:center;margin:0 10% 8px!important}
.transition{text-align:right;font:13px ui-monospace,Menlo,monospace;color:#9ab}.added{color:#888;font-style:italic;font-size:14px}
nav{position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;padding:10px;background:#111e;border-top:1px solid #333}
nav button{flex:1;padding:12px;font:15px Georgia,serif;background:#222;color:#eee;border:1px solid #444;border-radius:8px}
footer{max-width:760px;margin:0 auto;padding:0 16px 100px;font-size:12px;color:#888}
</style>
<header><b>Snowmoon, Episode 1: the cold open</b> · storyboard pass 1 · <span class="draft">DRAFT</span><br>
Script: Nate (@naaate), draft 3, 30 November 2026; its lines appear under each frame word for word. Pictures: GPT Image 2.5 Sunburst (OpenAI), a closed model; Zei from Nate's Midjourney picture "Zei at the railing"; prompts drafted by Claude (Anthropic), from Nate's direction. Lettering and the title card are set in code. Adapted from <i>Snowmoon</i> by Vitalik Buterin (GPL-3.0); an independent adaptation, not affiliated with the author.</header>
${slideHtml}
<footer>Zei's answer to the Professor is the book's line, word for word (c2-b68).</footer>
<nav><button id="p">◀ Back</button><button id="x">Next ▶</button></nav>
<script>
const S=[...document.querySelectorAll('.s')];let i=0;
function go(n){i=Math.max(0,Math.min(S.length-1,n));S.forEach((s,k)=>s.hidden=k!==i);scrollTo(0,0);history.replaceState(null,'','#'+(i+1));}
document.getElementById('p').onclick=()=>go(i-1);document.getElementById('x').onclick=()=>go(i+1);
addEventListener('keydown',e=>{if(e.key==='ArrowRight')go(i+1);if(e.key==='ArrowLeft')go(i-1);});
let t0=null;addEventListener('touchstart',e=>t0=e.touches[0].clientX,{passive:true});
addEventListener('touchend',e=>{if(t0===null)return;const d=e.changedTouches[0].clientX-t0;if(Math.abs(d)>50)go(i+(d<0?1:-1));t0=null;});
const h=parseInt(location.hash.slice(1));if(h)go(h-1);
</script>`;
writeFileSync(path.join(dest, 'index.html'), html);
console.log(`${slides.length} slides in ${dest}${missing ? `; ${missing} pictures missing` : ''}`);
