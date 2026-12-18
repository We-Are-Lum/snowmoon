/**
 * A throwaway local database for the working groups' screenshots (PGlite, every migration, 0060_working_groups.sql
 * included), on 127.0.0.1, seeded with the ep1 group: two Studies and a Scene, Versions made from real Episode 1 design
 * pictures (the project's own, made with GPT Image 2.5 Sunburst; one drawn in code), demo notes, picks, a Run and a
 * Review link. Pictures go to GROUPS_TEST_STORE (--store), never to a bucket. Nothing in it is real; it is gone when
 * this stops. Notes and the Run's words are stand-ins, marked "(demo)".
 *
 *   tsx --conditions=react-server scripts/groups-demo-db.ts --port=55791 --store=/abs/dir --pictures=/abs/images-out --out=/abs/demo.json
 */
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const ROOT = path.resolve(import.meta.dirname, '..');
// 55791, outside the 543xx–546xx ports the test suites use (54391 is test:voice's; the demo held it on 2026-12-04).
const port = Number(arg('port') ?? 55791);
const store = arg('store'), pics = arg('pictures'), out = arg('out');
if (!store || !path.isAbsolute(store) || !pics || !out) throw new Error('--store (absolute), --pictures and --out are needed');
process.env.GROUPS_TEST_STORE = store;
delete process.env.VERCEL;
const F = await import('../src/lib/groups/files');
const CARDS = await import('../src/lib/groups/cards');

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort()) await pg.exec(readFileSync(path.join(ROOT, 'supabase/migrations', f), 'utf8'));
await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);

const NATE = 6786, GARANCE = 193912;
const one = async <T>(q: string, p: unknown[] = []) => (await pg.query<T>(q, p)).rows[0];
const board = async (kind: string, title: string) => (await one<{ id: number }>(`insert into studio.group_boards (group_key, kind, title, created_by) values ('ep1', $1, $2, ${NATE}) returning id`, [kind, title])).id;
let pos = 0;
const item = async (b: number, kind: string, label: string) => (await one<{ id: number }>(`insert into studio.group_items (board_id, board_kind, kind, label, position, created_by) values ($1, $2, $3, $4, $5, ${NATE}) returning id`, [b, kind === 'shot' ? 'scene' : 'study', kind, label, ++pos])).id;
const run = async (changes: string[], cap: number, words: string) => (await one<{ id: number }>(`insert into studio.group_runs (group_key, changes, cap_usd, approved_by, approved_words, agent_name) values ('ep1', $1, $2, ${NATE}, $3, 'Claude') returning id`, [JSON.stringify(changes.map((c) => ({ change: c, notes: [] }))), cap, words])).id;
const MODEL = 'openai/gpt-image-2.5-sunburst';
async function version(itemId: number, file: string, o: { run?: number; parent?: number; code?: string; prompt?: string; refs?: { kind: string; id: number; what: string }[]; answers?: number[] }) {
  const img = await F.saveVersionImage('ep1', readFileSync(path.join(pics!, file)));
  // Complete recipes, as the site requires of a Version (store.ts recipeProblem): stand-in values, marked (demo).
  const recipe = o.code ? { code: o.code, commit: 'a0da9941', inputs: { view: '(demo) overhead' } }
    : { model: MODEL, model_version: '(demo) the maker\'s exact version', maker: 'OpenAI', prompt: o.prompt ?? '(demo) the prompt, word for word', rerun: 'a re-run gives a close match, not the same picture' };
  const r = await one<{ id: number; n: number }>(`select * from studio.group_add_version($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, ${NATE}, null, 'Claude', $11, $12)`, [
    itemId, o.code ? null : o.run, o.parent ?? null, o.code ? 'code' : 'model', img.key, img.sha256, img.width, img.height, JSON.stringify(recipe), o.code ? 0 : 0.067, JSON.stringify(o.refs ?? []), o.answers ?? [],
  ]);
  return r.id;
}
const note = async (v: number, person: number, body: string, kind = 'change') => (await one<{ id: number }>(`insert into studio.group_notes (version_id, person, body, kind) values ($1, $2, $3, $4) returning id`, [v, person, body, kind])).id;
const pick = (itemId: number, v: number) => pg.query(`insert into studio.group_picks (item_id, version_id, picked_by) values ($1, $2, ${NATE})`, [itemId, v]);

const arena = await board('study', 'Arena and pods');
const clothes = await board('study', 'Dzego clothing');
const cold = await board('scene', 'Cold open');
const pod = await item(arena, 'design', 'Pod');
const map = await item(arena, 'design', 'Arena map');
const holo = await item(arena, 'design', 'Hologram sheet');
const blocking = await item(arena, 'design', '3D blocking');
const street = await item(clothes, 'design', 'Street style');
const k1 = await item(cold, 'shot', 'K1 Wide, play');
const k5 = await item(cold, 'shot', 'K5 Zei in his pod');
const k7 = await item(cold, 'shot', 'K7 Bai\'s pod, front');

const r1 = await run(['(demo) Pod: first pass from the schematic', 'Arena map: layout X20', 'Street style: first takes'], 2, '(demo) Go, up to $2.');
const pod1 = await version(pod, 'ep1-design-pass-2/raw/X21-pod-g1.png', { run: r1 });
const pod2 = await version(pod, 'ep1-design-pass-2/raw/X21-pod-g2.png', { run: r1, parent: pod1, refs: [{ kind: 'version', id: pod1, what: 'the pod, version 1' }] });
const n1 = await note(pod2, NATE, '(demo) Keep one knee wall all the way round, the same height.');
const n2 = await note(pod2, GARANCE, '(demo) The hologram should be in colour, and translucent.');
await pick(pod, pod2);
const m1 = await version(map, 'ep1-design-pass-2/raw/X20-map-g3.png', { run: r1 });
const m2 = await version(map, 'ep1-design-pass-2/raw/X20-map-g5.png', { run: r1, parent: m1 });
await pick(map, m2);
await note(m2, GARANCE, '(demo) Several symbols, floating over the crowd.', 'note');
const h1 = await version(holo, 'ep1-arena-design/raw/P2-holo-sheet-g1.png', { run: r1 });
const b1 = await version(blocking, 'ep1-arena-design/previs/walk-overhead.png', { code: 'scripts/studio/blocking.ts (demo: the arena, overhead)' });
await pick(blocking, b1);
const s1 = await version(street, 'ep1-design-pass-2/raw/X19-clothes-g8.png', { run: r1 });
const s2 = await version(street, 'ep1-design-pass-2/raw/X19-clothes-g10.png', { run: r1, parent: s1 });
await note(s2, GARANCE, '(demo) Fewer small animals: about half the girls and an occasional guy.');
await pick(street, s2);
// A Design with two Versions and no pick (2026-12-17): the viewer opens on its newest.
const evening = await item(clothes, 'design', 'Street style, evening (demo)');
const e1 = await version(evening, 'ep1-design-pass-2/raw/X19-clothes-g1.png', { run: r1 });
await version(evening, 'ep1-design-pass-2/raw/X19-clothes-g2.png', { run: r1, parent: e1 });
const r2 = await run(['(demo) K shots with the picked pod'], 1, '(demo) OK, up to $1 for the K shots.');
const kk1 = await version(k1, 'ep1-arena-design/raw/K1-wide-play-g3.png', { run: r2, refs: [{ kind: 'version', id: m2, what: 'the arena map' }, { kind: 'version', id: b1, what: 'the 3D blocking, overhead' }] });
const kk5 = await version(k5, 'ep1-arena-design/raw/K5-zei-pod-front-g2.png', { run: r2, refs: [{ kind: 'version', id: pod2, what: 'the pod' }, { kind: 'version', id: s2, what: 'the clothing' }] });
await note(kk5, NATE, '(demo) Zei\'s torso and hands bigger in the frame.');
const kk7 = await version(k7, 'ep1-arena-design/raw/K7-bai-pod-front-g3.png', { run: r2, refs: [{ kind: 'version', id: pod2, what: 'the pod' }] });
await pick(k1, kk1);
await pg.query(`select studio.group_record_call('ep1', $1, 0.067, '(demo) K7, first try, set aside', null, 'Claude')`, [r2]);
// A newer pod answers both notes and is picked: K5 and K7 now carry "made with an earlier pick".
const r3 = await run(['(demo) Pod: one knee wall; colour hologram'], 0.1, '(demo) Yes, ten cents.');
const pod3 = await version(pod, 'ep1-design-pass-2/raw/X21-pod-g3.png', { run: r3, parent: pod2, refs: [{ kind: 'version', id: pod2, what: 'the pod, version 2' }, { kind: 'version', id: h1, what: 'the hologram sheet' }], answers: [n1, n2] });
await pick(pod, pod3);
// Two Uploads with recipes (2026-12-06): the project's own design pictures standing in for pictures from outside,
// marked (demo). One recipe unfinished ("Recipe incomplete"), one finished.
const agree = 'If a work that uses this picture is published, the picture is published with it, with my credit and the work\'s full recipe. I have the right to publish it this way.';
async function upload(file: string, by: number, recipe: Record<string, unknown>, complete: boolean, madeHow: string) {
  const f = await F.saveUpload('ep1', readFileSync(path.join(pics!, file)));
  return (await one<{ id: number }>(`select studio.group_add_upload('ep1', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10) as id`,
    [by, f.key, f.sha256, f.width, f.height, String(recipe.made_by), madeHow, agree, JSON.stringify(recipe), complete])).id;
}
const upA = await upload('ep1-design-pass-2/raw/X19-clothes-g1.png', GARANCE, { v: 1, made_by: '(demo) a member', kind: 'ai', tool: '(demo) an image tool',
  references: [{ kind: 'version', id: s2, what: '(demo) the street style it builds on' }] }, false, 'An AI tool: (demo) an image tool');
const upB = await upload('ep1-design-pass-2/raw/X19-clothes-g2.png', NATE, { v: 1, made_by: '(demo) a member', kind: 'hand', made_with: '(demo) pencil and marker, scanned',
  anything_else: '(demo) traced over a printout of the street style' }, true, 'By hand: (demo) pencil and marker, scanned');
// A second try that failed its check: recorded against the Run, which goes over its cap (marked, not refused).
await pg.query(`select studio.group_record_call('ep1', $1, 0.067, '(demo) Pod, second try, failed the check', null, 'Claude')`, [r3]);
// Cards (0068_group_cards.sql): the Pod's card by the agent ("Builds on the book"), then Garance's v2 keeping why it's
// plausible; a note on her card; the Arena map's "Invented" card; the Study's own card. Words marked (demo).
const cardV = async (itemId: number | null, boardId: number | null, basedOn: number | null, origin: string | null, passages: string[] | null, plausible: string | null, story: string | null, summary: string | null, person: number, agentAsked: string | null) =>
  (await one<{ id: number }>(`select id from studio.group_add_card_version('ep1', $1, $2, $3, $4, $5::text[], $6::text[], $7, $8, $9, null, $10, $11, $12, null, $13, $14, $15, null)`, [
    itemId, boardId, basedOn, origin, passages, passages ? passages.map(CARDS.passageSha) : null, plausible, plausible ? 'https://docs.google.com/document/d/demo/edit' : null, story, summary,
    summary ? 'https://docs.google.com/document/d/demo/edit' : null, person, agentAsked ? 'Claude' : null, agentAsked ? '(demo) the model it named' : null, agentAsked,
  ])).id;
const podCard1 = await cardV(pod, null, null, 'builds', ['c4-b113', 'c4-b110–b112'], '(demo) Each player plays from a pod in the book\'s arena; its shape here is this edition\'s.', '(demo) Zei and Bai face each other across the floor from their pods.', null, NATE, '(demo) Write the Pod\'s card from the arena notes.');
const podCard2 = await cardV(pod, null, podCard1, 'builds', ['c4-b113', 'c4-b110–b112'], '(demo) Each player plays from a pod in the book\'s arena; its shape here is this edition\'s.', '(demo) Zei, Bai and the crowd: the pods ring the floor.', null, GARANCE, null);
await pg.query(`insert into studio.group_notes (card_version_id, person, body, kind) values ($1, ${NATE}, '(demo) Say how many pods the arena holds.', 'change')`, [podCard2]);
const mapCard = await cardV(map, null, null, 'invented', null, '(demo) A layout that reads at a glance from above.', null, null, NATE, null);
await cardV(null, arena, null, null, null, null, null, '(demo) The arena, its pods and the hologram sheets for Episode 1: what the book gives, and what this edition adds.', GARANCE, null);
const token = randomBytes(24).toString('base64url');
await pg.query(`insert into studio.group_review_links (group_key, token_sha256, target_kind, board_id, created_by) values ('ep1', $1, 'study', $2, ${NATE})`, [createHash('sha256').update(token).digest('hex'), arena]);
const runToken = randomBytes(24).toString('base64url');
await pg.query(`insert into studio.group_review_links (group_key, token_sha256, target_kind, run_id, created_by) values ('ep1', $1, 'run', $2, ${NATE})`, [createHash('sha256').update(runToken).digest('hex'), r2]);
writeFileSync(out, JSON.stringify({ port, items: { pod, map, k5, k7, street, evening }, studies: { arena }, cards: { podCard1, podCard2, mapCard }, runs: [r1, r2, r3], versions: { pod3, kk5, kk7 }, uploads: { incomplete: upA, complete: upB }, review: token, reviewRun: runToken }, null, 2));
await new PGLiteSocketServer({ db: pg, port, host: '127.0.0.1' }).start();
console.log(`groups demo database on 127.0.0.1:${port}; ${out}`);
