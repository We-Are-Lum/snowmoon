/**
 * DRAFT. Builds a "changed pictures" slideshow: only the pictures changed after a review, each slide opening on the new
 * version with the earlier ones as version buttons, and the direction it answers (who said it, and when). The same
 * side-by-side layout as the full slideshow on a wide screen, stacked on a phone. Coding agent (Claude, Anthropic),
 * 2026-12-02.
 *
 * The review's words and any stills from its recording are private: they come from files outside the repository.
 *   npx tsx adaptations/episode-1/design-pass-2/build-changed.ts <items.json> <out-dir> [--unsure=<unsure.json>]
 * --unsure adds a section of the review's UNSURE comments with their stills: for a LOCAL build only (the stills come
 * from the call's recording and are never uploaded).
 * Frames show the FULL picture the model made (raw/, 3:2), not the 16:9 crop the runner keeps in frames/: the middle
 * crop cut heads and cards off (Nate, 2 December). --crops shows the 16:9 crops instead.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const IMAGES = path.join(ROOT, 'images-out');
const [itemsPath, outDir] = process.argv.slice(2);
const unsureArg = process.argv.find((a) => a.startsWith('--unsure='))?.slice(9);
if (!itemsPath || !outDir) { console.log('Usage: build-changed.ts <items.json> <out-dir> [--unsure=<unsure.json>]'); process.exit(2); }
mkdirSync(outDir, { recursive: true });
type Item = { id: string; what: string; new: string; before: [string, string][]; said: [string, string, string][]; label?: string }; // label: the main picture's button (default 'New')
const spec = JSON.parse(readFileSync(itemsPath, 'utf8')) as { title: string; about: string; items: Item[] };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const CROPS = process.argv.includes('--crops');
/** The full picture behind a 16:9 frame crop: <pass>/frames/<id>-<tag>[-top].png -> <pass>/raw/<id>-<tag>.png. */
const full = (rel: string) => {
  if (CROPS) return rel;
  const raw = rel.replace('/frames/', '/raw/').replace(/-top\.png$/, '.png');
  return raw !== rel && existsSync(path.join(IMAGES, raw)) ? raw : rel;
};
const jpg = async (rel0: string) => {
  const rel = full(rel0);
  const src = path.join(IMAGES, rel);
  if (!existsSync(src)) return null;
  const name = rel.replace(/[/.]/g, '-').replace(/-png$/, '') + '.jpg';
  if (!existsSync(path.join(outDir, name))) await sharp(src).resize({ width: 1536, withoutEnlargement: true }).jpeg({ quality: 86 }).toFile(path.join(outDir, name));
  return name;
};

const slides: string[] = [];
const missing: string[] = [];
for (const it of spec.items) {
  const n = await jpg(it.new);
  if (!n) { missing.push(it.id); continue; }
  const vs: [string, string][] = [[it.label ?? 'New', n]];
  for (const [label, rel] of it.before) { const f = await jpg(rel); if (f) vs.push([label, f]); }
  slides.push(`<div class="pic"><img loading="lazy" src="${n}" alt="${esc(it.id)}"></div>
<div class="cap"><div class="n">${esc(it.id)}</div><div class="v">${vs.map(([l, f], k) => `<button data-src="${f}"${k ? '' : ' class="on"'}>${esc(l)}</button>`).join('')}</div>
<p class="what">${esc(it.what)}</p>${it.said.map(([who, t, q]) => `<p class="said"><span class="t">${esc(t)} · ${esc(who)}</span><br>“${esc(q)}”</p>`).join('')}</div>`);
}
if (unsureArg) {
  type U = { t: string; still: string; who: string; quote: string; answer: string };
  const u = JSON.parse(readFileSync(unsureArg, 'utf8')) as { dir: string; items: U[] };
  for (const x of u.items) {
    copyFileSync(path.join(u.dir, x.still), path.join(outDir, x.still));
    slides.push(`<div class="pic"><img loading="lazy" src="${x.still}" alt="still at ${esc(x.t)}"></div>
<div class="cap"><div class="n">UNSURE · ${esc(x.t)} · ${esc(x.who)} · local only</div><p class="what">“${esc(x.quote)}”</p><p class="said"><span class="t">Nate's answer</span><br>${esc(x.answer)}</p></div>`);
  }
}
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(spec.title)} (DRAFT)</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#111;color:#eee;font:16px/1.45 Georgia,serif}
header{padding:8px 14px;font-size:13px;color:#aaa;border-bottom:1px solid #333}header b{color:#eee;font-size:15px}.draft{color:#e57368;font-weight:bold}
header details{display:inline}header summary{display:inline;cursor:pointer;color:#9ab;text-decoration:underline}
.pic img{display:block;width:100%;aspect-ratio:3/2;object-fit:contain;background:#000}.cap{padding:12px 16px 90px}
.n{font:12px/1 ui-monospace,Menlo,monospace;color:#888;margin-bottom:10px}
.v{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.v button{font:12px ui-monospace,Menlo,monospace;padding:6px 10px;background:#222;color:#ccc;border:1px solid #444;border-radius:6px;cursor:pointer}
.v button.on{background:#e8e2d2;color:#111;border-color:#e8e2d2}.what{font-size:18px}.said{margin:10px 0;color:#ddd}.t{font:12px ui-monospace,Menlo,monospace;color:#9ab}
nav{position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;padding:10px;background:#111e;border-top:1px solid #333}
nav button{flex:1;padding:12px;font:15px Georgia,serif;background:#222;color:#eee;border:1px solid #444;border-radius:8px;cursor:pointer}
@media (min-width:900px) and (orientation:landscape){body{height:100vh;display:flex;flex-direction:column;overflow:hidden}header{flex:none}
.s:not([hidden]){flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) clamp(300px,28vw,440px)}.pic{min-height:0;display:flex;align-items:center;justify-content:center;background:#000}
.pic img{width:100%;height:100%;aspect-ratio:auto}.cap{overflow-y:auto;padding:16px 20px;border-left:1px solid #333}nav{position:static;flex:none}}
</style>
<header><b>${esc(spec.title)}</b> · <span class="draft">DRAFT</span> · <details><summary>who made what</summary> ${esc(spec.about)}</details></header>
${slides.map((s, i) => `<section class="s"${i ? ' hidden' : ''}>${s.replace('<div class="n">', `<div class="n">${i + 1} of ${slides.length} · `)}</section>`).join('\n')}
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
writeFileSync(path.join(outDir, 'index.html'), html);
console.log(`${slides.length} slides in ${outDir}${missing.length ? `; not made yet: ${missing.join(', ')}` : ''}`);
