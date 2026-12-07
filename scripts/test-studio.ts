/**
 * Tests for the studio kit (scripts/studio/, phase 0 of docs/proposals/working-groups-studio.md) and for several
 * reference pictures per call in scripts/lib/batch-model.ts. Nothing is sent to any model or storage.
 *   npm run test:studio
 */
import assert from 'node:assert/strict';
import { spawnSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { closedImageRequest } from './lib/batch-model';
import { Ledger, committed, type LedgerData } from './studio/ledger';
import { CLOSE_MATCH, forVersion, versionFacts, writeNew, type Job } from './studio/run';
import { CLOSED_IMAGE_MODELS } from './lib/batch-model';
import { build, whole } from './studio/review-page';
import { box, dir, facing, project, render, type Cam } from './studio/blocking';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = mkdtempSync(path.join(os.tmpdir(), 'studio-test-'));
let n = 0;
const ok = (what: string) => { n++; console.log(`ok ${n} - ${what}`); };
const fresh = (cap: number) => (): LedgerData => ({ about: 'test', cap_usd: cap, spent_usd: 0, calls: [], reservations: [] });

// 1. The ledger: the cap counts calls in flight; a dead run's reservation expires; overlapping runs lose nothing.
{
  const file = path.join(tmp, 'cap.json'), l = new Ledger(file, fresh(0.2));
  assert.equal((await l.reserve('a', 0.08)).ok, true);
  assert.equal((await l.reserve('b', 0.08)).ok, true);
  const third = await l.reserve('c', 0.08);
  assert.equal(third.ok, false, 'a third call would pass the $0.20 cap');
  await l.settle('a', { id: 'a', endpoint: 't', cost_usd: 0.03, at: new Date().toISOString(), request_id: null });
  assert.equal((await l.reserve('c', 0.08)).ok, true, 'room again once a call settles below its reservation ($0.03 spent + $0.08 held + $0.08 ≤ $0.20)');
  ok('the cap holds the worst case for calls in flight');

  const one = new Ledger(path.join(tmp, 'one.json'), fresh(10));
  assert.equal((await one.reserve('X-v1', 0.08)).ok, true);
  const again = await one.reserve('X-v1', 0.08);
  assert.equal(again.ok, false, 'a second run may not make the picture another run is making');
  assert.match(again.ok ? '' : again.why, /another run is making X-v1/);
  await one.settle('X-v1', { id: 'X-v1', endpoint: 't', cost_usd: 0.05, at: new Date().toISOString(), request_id: null });
  const made = await one.reserve('X-v1', 0.08);
  assert.equal(made.ok, false, 'nor a picture already made');
  assert.match(made.ok ? '' : made.why, /already made/);
  assert.equal((await one.reserve('Y-v1', 0.08)).ok, true);
  await one.settle('Y-v1', null);
  assert.equal((await one.reserve('Y-v1', 0.08)).ok, true, 'a failed call may be tried again');
  ok('one picture has one maker: a picture being made, or already made, is refused');

  const pic = path.join(tmp, 'pic.png');
  assert.equal(writeNew(pic, 'first'), pic);
  const second = writeNew(pic, 'second');
  assert.notEqual(second, pic);
  assert.equal(readFileSync(pic, 'utf8'), 'first', 'the first picture is never written over');
  assert.equal(readFileSync(second, 'utf8'), 'second', 'the second, paid for, is kept beside it');
  assert.match(path.basename(second), /^pic\.dup-.*\.png$/);
  ok('the runner never writes over a picture or a recipe');

  const stale: LedgerData = { about: 't', cap_usd: 1, spent_usd: 0.5, calls: [{ id: 'x', endpoint: 't', cost_usd: 0.5, at: '', request_id: null }],
    reservations: [{ id: 'old', usd: 0.4, at: new Date(Date.now() - 2 * 3600e3).toISOString(), pid: 1 }] };
  assert.equal(committed(stale), 0.5, 'a two-hour-old reservation no longer counts');
  ok('a dead run\'s reservation expires');

  const shared = path.join(tmp, 'shared.json');
  const worker = path.join(tmp, 'worker.mts'); // .mts: an ES module outside the repository, so top-level await works
  writeFileSync(worker, `import { Ledger } from ${JSON.stringify(path.join(ROOT, 'scripts/studio/ledger.ts'))};
const l = new Ledger(process.argv[2], () => ({ about: 't', cap_usd: 100, spent_usd: 0, calls: [], reservations: [] }));
for (let i = 0; i < 15; i++) { const id = process.argv[3] + '-' + i; const r = await l.reserve(id, 0.08); if (!r.ok) throw new Error(r.why);
  await l.settle(id, { id, endpoint: 't', cost_usd: 0.05, at: new Date().toISOString(), request_id: null }); }\n`);
  const tsx = path.join(ROOT, 'node_modules/.bin/tsx');
  const runs = ['p', 'q', 'r'].map((tag) => new Promise<number>((res) => spawn(tsx, [worker, shared, tag], { stdio: 'inherit' }).on('exit', (c) => res(c ?? 1))));
  assert.deepEqual(await Promise.all(runs), [0, 0, 0]);
  const l3 = JSON.parse(readFileSync(shared, 'utf8')) as LedgerData;
  assert.equal(l3.calls.length, 45, 'three overlapping runs of 15 calls: 45 lines, none lost');
  assert.equal(l3.spent_usd, 2.25);
  assert.equal(l3.reservations?.length, 0);
  ok('three runs writing one ledger at once lose no line');
}

// 2. batch-model: several references per call, in order; one reference and none are sent as before.
{
  const ref = (k: number) => ({ bytes: Buffer.from(`ref${k}`), contentType: 'image/png' });
  const two = closedImageRequest('gpt-image-2.5-sunburst', 'p', [ref(1), ref(2)], '16:9');
  const imgs = (two.body as unknown as { images: { image_url: string }[] }).images;
  assert.equal(imgs.length, 2);
  assert.ok(imgs[0].image_url.endsWith(Buffer.from('ref1').toString('base64')), 'Picture 1 is the first reference');
  assert.equal(two.url.endsWith('/images/edits'), true);
  const one = closedImageRequest('gpt-image-2.5-sunburst', 'p', ref(1), '16:9');
  assert.equal((one.body as unknown as { images: unknown[] }).images.length, 1);
  const none = closedImageRequest('gpt-image-2.5-sunburst', 'p', null, '16:9');
  assert.equal('images' in (none.body as object), false);
  const gem = closedImageRequest('gemini-3.1-flash-image', 'p', [ref(1), ref(2)]);
  const content = (gem.body as unknown as { messages: { content: { type: string }[] }[] }).messages[0].content;
  assert.deepEqual(content.map((c) => c.type), ['image_url', 'image_url', 'text']);
  ok('several reference pictures per call; one or none unchanged');
}

// 3. The runner: a version's own prompt and references; legacy "takes" still read; a dry run sends nothing.
{
  const j: Job = { id: 'A', refs: [{ file: 'x.png', what: 'x' }], prompt: 'base', versions: { v2: { prompt: 'second' } }, takes: { g3: { prompt: 'old' } } };
  assert.equal(forVersion(j, 'v1').prompt, 'base');
  assert.equal(forVersion(j, 'v2').prompt, 'second');
  assert.equal(forVersion(j, 'g3').prompt, 'old');
  const pass = path.join(tmp, 'pass'), img = path.join(tmp, 'ref.png');
  mkdirSync(pass);
  await sharp({ create: { width: 8, height: 8, channels: 3, background: '#888' } }).png().toFile(img);
  writeFileSync(path.join(pass, 'plan.json'), JSON.stringify({ cap_usd: 1, images_out: path.join(tmp, 'out'), jobs: [
    { id: 'A', refs: [{ file: img, what: 'a test picture' }], prompt: 'a' },
    { id: 'B', refs: [{ job: 'A', provisional: true, what: 'A, made in this run' }], prompt: 'b' }] }));
  const out = spawnSync(path.join(ROOT, 'node_modules/.bin/tsx'), [path.join(ROOT, 'scripts/studio/run.ts'), `--pass=${pass}`, '--ids=A,B'], { encoding: 'utf8', env: { ...process.env, AI_GATEWAY_API_KEY: '' } });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /DRY RUN/);
  assert.match(out.stdout, /A\s+refs 1 · ready/);
  assert.match(out.stdout, /B\s+refs 1 · WAITS FOR A V1, MADE IN THIS RUN/);
  assert.equal(existsSync(path.join(pass, 'ledger.json')), false, 'a dry run writes nothing');
  ok('the runner\'s dry run lists jobs and waits, and writes nothing');
}

// 4. The compare page: whole pictures, DRAFT, noindex, versions on buttons, missing pictures reported.
{
  const images = path.join(tmp, 'images');
  mkdirSync(path.join(images, 'p/raw'), { recursive: true }); mkdirSync(path.join(images, 'p/frames'), { recursive: true });
  for (const f of ['p/raw/a-v1.png', 'p/frames/a-v1.png', 'p/raw/a-v2.png']) await sharp({ create: { width: 30, height: 20, channels: 3, background: '#456' } }).png().toFile(path.join(images, f));
  assert.equal(whole(images, 'p/frames/a-v1.png'), 'p/raw/a-v1.png');
  const r = await build({ title: 'T', about: 'who made what', items: [
    { id: 'Shot A', what: 'changed', new: 'p/raw/a-v2.png', before: [['v1', 'p/frames/a-v1.png']], said: [['Nate', 'today', 'words']], label: 'Current' },
    { id: 'Shot B', what: 'not made', new: 'p/raw/b-v1.png', before: [], said: [] }] }, path.join(tmp, 'page'), images);
  assert.deepEqual(r, { slides: 1, missing: ['Shot B'] });
  const html = readFileSync(path.join(tmp, 'page/index.html'), 'utf8');
  for (const s of ['DRAFT', 'noindex', '>Current<', '>v1<', 'p-raw-a-v1.jpg', '“words”']) assert.ok(html.includes(s), s);
  ok('the compare page shows whole pictures, versions on buttons, DRAFT and noindex');
}

// 5. Blocking: projection, which way a thing faces, and a render.
{
  const cam: Cam = { pos: [0, -10, 1.5], target: [0, 0, 1.5], fov: 60 };
  const c = project(cam, [0, 0, 1.5]);
  assert.ok(Math.abs(c.x - 768) < 1e-6 && Math.abs(c.y - 512) < 1e-6 && Math.abs(c.z - 10) < 1e-9);
  assert.equal(facing(cam, [0, 0, 1], dir(270)).turned, 'toward us');
  assert.equal(facing(cam, [0, 0, 1], dir(90)).turned, 'away from us');
  assert.equal(facing(cam, [0, 0, 1], dir(0)).turned, 'to the right');
  assert.equal(facing(cam, [-4, 0, 1], dir(270)).at, 'the left');
  const s = render(box([0, 0, 0], 1, 1, 1, '#aaaaaa'), cam);
  assert.equal((s.match(/<path /g) ?? []).length, 5);
  ok('blocking: projection, facing words, render');
}

// The model's exact version and how close a re-run gets (Nate, 2026-12-06): recorded with every picture the kit makes.
{
  const at = new Date('2026-12-06T18:00:00Z');
  const gpt = versionFacts(CLOSED_IMAGE_MODELS['gpt-image-2.5-sunburst'], at, null);
  assert.ok(!('refuse' in gpt));
  if (!('refuse' in gpt)) {
    assert.equal(gpt.model_sent, 'openai/gpt-image-2.5-sunburst');
    assert.equal(gpt.model_version, 'openai/gpt-image-2.5-sunburst, as sent on 2026-12-06');
    assert.equal(gpt.rerun, 'a re-run gives a close match, not the same picture');
    assert.equal(gpt.seed, null);
    assert.match(gpt.seed_basis, /takes no seed parameter/);
  }
  assert.equal(CLOSE_MATCH, 'a re-run gives a close match, not the same picture');
  ok('a GPT Image recipe records the model sent, its version with the date, and the close-match line (it takes no seed)');
  const withResponse = versionFacts(CLOSED_IMAGE_MODELS['gpt-image-2.5-sunburst'], at, 'gpt-image-2.5-sunburst-2026-09-08');
  assert.ok(!('refuse' in withResponse) && withResponse.response_model === 'gpt-image-2.5-sunburst-2026-09-08');
  ok('the model the response names is kept beside it, when it names one');
  const gem = versionFacts(CLOSED_IMAGE_MODELS['gemini-3.1-flash-image'], at);
  assert.ok('refuse' in gem && /isn't recorded/.test(String((gem as { refuse?: string }).refuse)));
  assert.ok('refuse' in versionFacts({ slug: 'x/seeded', takesSeed: true, seedSource: 'test' }, at));
  ok('a model whose seed behaviour isn\'t recorded, or one that takes a seed (none is sent yet), is refused');
  const gpass = path.join(tmp, 'seed-pass');
  mkdirSync(gpass, { recursive: true });
  writeFileSync(path.join(gpass, 'plan.json'), JSON.stringify({ about: 'test', model: 'gemini-3.1-flash-image', jobs: [{ id: 'A', prompt: 'p', refs: [] }] }));
  const dry = spawnSync(path.join(ROOT, 'node_modules/.bin/tsx'), [path.join(ROOT, 'scripts/studio/run.ts'), `--pass=${gpass}`, '--ids=A'], { encoding: 'utf8' });
  assert.notEqual(dry.status, 0);
  assert.match(dry.stdout, /isn't recorded/, dry.stdout + dry.stderr);
  assert.ok(!/DRY RUN|SENDING/.test(dry.stdout), 'it stops before the dry run or any sending');
  ok('the runner stops before anything else for a model it would refuse');
}

console.log(`\n${n} passed`);
