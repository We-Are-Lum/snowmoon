/**
 * Puts Part B's library pictures (src/lib/voice/part-b.ts, the private ones) in the private bucket, each checked against
 * its sha256 in the config first. DRY RUN by default; --go uploads. Nothing is deleted or written over (an existing key
 * is left as it is). Reads the R2 keys from the environment (never printed). Coding agent (Claude, Anthropic), 2026-12-10.
 *   npx tsx --conditions=react-server --env-file-if-exists=.env.local scripts/part-b-library.ts [--go]
 * With VOICE_TEST_ON=1 and VOICE_TEST_STORE set, it writes to that local folder instead (the tests and screenshots).
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PART_B } from '../src/lib/voice/part-b';
import { getAudio, putAudio } from '../src/lib/voice/store';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIR = path.join(ROOT, 'images-out/part-b-libraries/library');
const go = process.argv.includes('--go');
const all = [...PART_B.scenes.flatMap((s) => s.pictures), ...Object.values(PART_B.cutaways).flat()];
let bad = 0;
for (const p of all) {
  if (!('key' in p.src)) { console.log(`public   ${p.id}`); continue; }
  const file = path.join(DIR, `${p.id}-${p.src.sha256}.jpg`);
  if (!existsSync(file)) { console.log(`MISSING  ${p.id} (${file})`); bad++; continue; }
  const bytes = readFileSync(file);
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (sha !== p.src.sha256) { console.log(`SHA DIFF ${p.id}`); bad++; continue; }
  if (!go) { console.log(`ready    ${p.id} → ${p.src.key} (${Math.round(bytes.length / 1024)} KB)`); continue; }
  if (await getAudio(p.src.key)) { console.log(`kept     ${p.id} (already there)`); continue; }
  await putAudio(p.src.key, bytes);
  const back = await getAudio(p.src.key);
  const ok = back && createHash('sha256').update(back).digest('hex') === p.src.sha256;
  console.log(`${ok ? 'put     ' : 'FAILED  '} ${p.id}`);
  if (!ok) bad++;
}
console.log(go ? `${bad ? `${bad} problem(s)` : 'all in place'}` : `DRY RUN: nothing sent${bad ? `; ${bad} problem(s)` : ''}. Add --go to upload.`);
process.exit(bad ? 1 : 0);
