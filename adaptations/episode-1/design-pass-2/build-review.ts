/**
 * DRAFT. Builds the review page for Episode 1 design pass 2 (coding agent, Claude by Anthropic, 2026-12-02): every slot in
 * script order with its versions, the newest first (this pass's g1, then g2), then the earlier passes' takes as
 * alternates; unchanged frames keep their pictures; this pass's designs and any extras at the end. JPEG copies for phones.
 *   npx tsx adaptations/episode-1/design-pass-2/build-review.ts <out-folder>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const OUT = process.argv[2];
if (!OUT) { console.log('Usage: build-review.ts <out-folder>'); process.exit(2); }
mkdirSync(path.join(OUT, 'img'), { recursive: true });
const NEW = path.join(ROOT, 'images-out/ep1-design-pass-2');
const CO = path.join(ROOT, 'images-out/ep1-cold-open-v3');
const AC = path.join(ROOT, 'images-out/ep1-after-cold-open');
const plan = JSON.parse(readFileSync(path.join(import.meta.dirname, 'plan.json'), 'utf8')) as { jobs: { id: string; round: number; notes?: string | null; book?: string[] }[] };
const notes = new Map(plan.jobs.map((j) => [j.id, j]));

const order = ['F01', 'F02', 'F03', 'F04', 'F05', 'F06', 'F06b', 'F07', 'F08', 'F09', 'F10', 'F10b', 'F11', 'F12', 'F13', 'F14', 'F15', 'F16', 'F17', 'F17b', 'F18',
  'F19', 'F19b', 'F20', 'F21', 'F22', 'F23a', 'F23', 'F24', 'F25', 'F26', 'F27', 'A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'H01', 'H02', 'H03', 'H04',
  'Q01', 'Q02', 'Q03', 'Q04', 'Q05', 'Q06', 'Q07', 'Q08', 'Q09', 'Q10', 'Q11', 'Q12'];
const tags = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'];
const pick = (dir: string, id: string, sub: 'frames' | 'raw') => tags.map((t) => path.join(dir, sub, `${id}-${t}.png`)).filter(existsSync);

type Ver = { src: string; label: string };
const used = new Set<string>();
async function jpg(src: string): Promise<string> {
  const name = path.basename(path.dirname(path.dirname(src))) + '-' + path.basename(src).replace(/\.png$/, '.jpg');
  const dst = path.join(OUT, 'img', name);
  if (!existsSync(dst)) await sharp(src).resize({ width: 1400, withoutEnlargement: true }).jpeg({ quality: 82 }).toFile(dst);
  used.add(src);
  return `img/${name}`;
}

const slots: { id: string; vers: Ver[]; note: string; isNew: boolean }[] = [];
for (const id of order) {
  const mine = pick(NEW, id, 'frames');
  const older = [...pick(CO, id, 'frames'), ...pick(AC, id, 'frames')].reverse(); // newest earlier take first
  const vers: Ver[] = [
    ...mine.map((s) => ({ src: s, label: `New · direction ${path.basename(s).includes('-g1') ? 'A' : 'B'}` })),
    ...older.map((s) => ({ src: s, label: `Earlier · ${path.basename(s, '.png').split('-').pop()}` })),
  ];
  if (!vers.length) continue;
  const j = notes.get(id);
  slots.push({ id, vers, note: j?.notes ?? (mine.length ? '' : 'Kept as it was.'), isNew: mine.length > 0 });
}
const designs = plan.jobs.filter((j) => j.round === 1).map((j) => ({ id: j.id, vers: pick(NEW, j.id, 'raw').map((s) => ({ src: s, label: `Design · take ${path.basename(s, '.png').split('-').pop()}` })) }));

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
async function card(id: string, vers: Ver[], note: string, kind: string) {
  const imgs = await Promise.all(vers.map((v) => jpg(v.src)));
  const opts = vers.map((v, i) => `<button type="button" data-i="${i}"${i === 0 ? ' aria-pressed="true"' : ''}>${esc(v.label)}</button>`).join('');
  return `<section class="slot" id="${id}"><header><h2>${id}</h2><span class="kind">${kind}</span></header>
  <img src="${imgs[0]}" alt="${id}, ${esc(vers[0].label)}" data-srcs='${JSON.stringify(imgs)}' loading="lazy">
  <div class="opts">${opts}</div>${note ? `<p class="note">${esc(note)}</p>` : ''}</section>`;
}

const body: string[] = [];
for (const s of slots) body.push(await card(s.id, s.vers, s.note, s.isNew ? `${s.vers.filter((v) => v.label.startsWith('New')).length} new` : 'unchanged'));
const dbody: string[] = [];
for (const d of designs) if (d.vers.length) dbody.push(await card(d.id, d.vers, '', 'design'));

const html = `<title>Episode 1 Design Pass 2</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{--bg:#121512;--fg:#e6e9e2;--muted:#9aa196;--line:#2c322b;--acc:#c98a52;color-scheme:dark}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}
main{max-width:1100px;margin:0 auto;padding:24px max(16px,env(safe-area-inset-left)) 64px;display:flex;flex-direction:column;gap:34px}
h1{font-size:28px;margin:0} h2{font-size:18px;margin:0;font-family:ui-monospace,monospace}
.intro{color:var(--muted);max-width:70ch;display:flex;flex-direction:column;gap:8px}
.slot{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:14px}
.slot header{display:flex;gap:12px;align-items:baseline}.kind{color:var(--muted);font-size:13px}
.slot img{width:100%;height:auto;border-radius:4px;background:#000}
.opts{display:flex;flex-wrap:wrap;gap:6px}
.opts button{background:none;color:var(--fg);border:1px solid var(--line);border-radius:3px;padding:6px 10px;font:13px system-ui;cursor:pointer}
.opts button[aria-pressed=true]{border-color:var(--acc);color:var(--acc)}
.note{color:var(--muted);font-size:14px;margin:0}
.part{font-size:22px;margin:24px 0 0}
</style>
<main>
<h1>Episode 1 · design pass 2</h1>
<div class="intro"><p>DRAFT storyboard pictures for review, not on the site. Made by GPT Image 2.5 Sunburst, a closed model by OpenAI, through the Vercel AI Gateway, from prompts drafted by the coding agent (Claude, by Anthropic) after the owner's notes of 1 and 2 December. The story beats are the owner's; the staging is invented.</p>
<p>Each slot opens on the newest picture. Direction A and B are two versions of everything: A uses the first take of each new design, B the second. Earlier takes follow. Tap a button to switch.</p></div>
${body.join('\n')}
<h2 class="part">Designs (extras)</h2>
${dbody.join('\n')}
</main>
<script>
document.querySelectorAll('.slot').forEach(function(s){var img=s.querySelector('img');var srcs=JSON.parse(img.dataset.srcs);
s.querySelectorAll('.opts button').forEach(function(b){b.addEventListener('click',function(){img.src=srcs[+b.dataset.i];s.querySelectorAll('.opts button').forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')})})})});
</script>`;
writeFileSync(path.join(OUT, 'index.html'), html);
console.log(`review: ${slots.length} slots, ${designs.filter((d) => d.vers.length).length} designs, ${used.size} pictures → ${OUT}`);
