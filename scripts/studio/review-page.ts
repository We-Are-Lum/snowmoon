/**
 * Builds a compare page: one slide per picture, the current version first, earlier versions on buttons, what changed,
 * and the notes it answers (who said it, and when). Full pictures, never cropped; the same layout on a phone (stacked)
 * and a laptop (picture left, words right). Studio kit, phase 0 of docs/proposals/working-groups-studio.md, from the
 * Episode 1 storyboard session's page builder. Coding agent (Claude, Anthropic), 2026-12-03.
 *
 *   npx tsx scripts/studio/review-page.ts <items.json> <out-dir> [--images=images-out]
 *
 * items.json: { title, about, items: [{ id, what, new, before: [[label, path]…], said: [[who, when, words]…], label? }] }.
 * Picture paths are relative to --images (default images-out). A path under …/frames/ shows its whole picture from the
 * matching …/raw/ when there is one. The page carries DRAFT and "who made what" (the `about` text).
 * Notes and people's words are private: keep items.json outside the repository, and upload the page only to an
 * unlisted address (scripts/studio/upload-review.ts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

export type Item = { id: string; what: string; new: string; before: [string, string][]; said: [string, string, string][]; label?: string };
export type Spec = { title: string; about: string; items: Item[] };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** The whole picture behind a 16:9 crop: <…>/frames/<name>[-top].png → <…>/raw/<name>.png, when it exists. */
export function whole(images: string, rel: string) {
  const raw = rel.replace(/(^|\/)frames\//, '$1raw/').replace(/-top\.png$/, '.png');
  return raw !== rel && existsSync(path.join(images, raw)) ? raw : rel;
}

export async function build(spec: Spec, outDir: string, images: string) {
  mkdirSync(outDir, { recursive: true });
  const jpg = async (rel0: string) => {
    const rel = whole(images, rel0), src = path.resolve(images, rel);
    if (!existsSync(src)) return null;
    const name = rel.replace(/[/.]/g, '-').replace(/-png$/, '') + '.jpg';
    if (!existsSync(path.join(outDir, name))) await sharp(src).resize({ width: 1536, withoutEnlargement: true }).jpeg({ quality: 86 }).toFile(path.join(outDir, name));
    return name;
  };
  const slides: string[] = [], missing: string[] = [];
  for (const it of spec.items) {
    const n = await jpg(it.new);
    if (!n) { missing.push(it.id); continue; }
    const vs: [string, string][] = [[it.label ?? 'New', n]];
    for (const [label, rel] of it.before) { const f = await jpg(rel); if (f) vs.push([label, f]); }
    slides.push(`<div class="pic"><img loading="lazy" src="${n}" alt="${esc(it.id)}"></div>
<div class="cap"><div class="n">${esc(it.id)}</div><div class="v">${vs.map(([l, f], k) => `<button data-src="${f}"${k ? '' : ' class="on"'}>${esc(l)}</button>`).join('')}</div>
<p class="what">${esc(it.what)}</p>${it.said.map(([who, t, q]) => `<p class="said"><span class="t">${esc(t)} · ${esc(who)}</span><br>“${esc(q)}”</p>`).join('')}</div>`);
  }
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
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
  return { slides: slides.length, missing };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [itemsPath, outDir] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const images = process.argv.find((a) => a.startsWith('--images='))?.slice(9) ?? 'images-out';
  if (!itemsPath || !outDir) { console.log('Usage: review-page.ts <items.json> <out-dir> [--images=images-out]'); process.exit(2); }
  const r = await build(JSON.parse(readFileSync(itemsPath, 'utf8')) as Spec, outDir, path.resolve(images));
  console.log(`${r.slides} slides in ${outDir}${r.missing.length ? `; not made yet: ${r.missing.join(', ')}` : ''}`);
}
