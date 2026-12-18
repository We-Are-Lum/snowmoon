/**
 * The picture viewer (Nate, 2026-12-15: "On mobile I want to be able to swipe through all the images in a scene or study
 * and comment on them easily."). No network, no production database: an in-memory Postgres (PGlite) with every
 * migration, read as studio_writer; pictures in a temporary folder (GROUPS_TEST_STORE). The phone walk in a browser is
 * scripts/check-group-viewer.ts (a local build only). Fails (exit 1) on any problem.
 *
 *   npm run test:group-viewer
 *
 * - The set: one Scene or Study, in its page's order, every Shot or Design in it (one with no Version too), nothing from
 *   another Scene or Study.
 * - What the viewer reads and writes: the members' item route (Versions newest first, the pick, each Version's notes and
 *   recipe) and the members' notes route; a note is saved against the exact Version on screen, of the kind chosen, and
 *   reaches the agent through group_read_notes. Signed out 401; not a member 404.
 * - The viewer's rules, in its source: drafts only in the page's memory; no new route; the always-visible parts; keys;
 *   the gestures left to the system; the ends; the words.
 */
import path from 'node:path';
import os from 'node:os';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { groupCardsMigration } from './lib/group-cards-migration';
import sharp from 'sharp';
import { gatePglite } from './lib/pglite-gate';

process.env.IMAGES_TICKET_SECRET ||= 'test-secret-'.padEnd(48, 'x');
process.env.FARCASTER_API_URL = 'http://127.0.0.1:9';
delete process.env.VERCEL;
process.env.GROUPS_TEST_STORE = mkdtempSync(path.join(os.tmpdir(), 'group-viewer-test-'));
const ROOT = path.resolve(import.meta.dirname, '..');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passed++;
  else failures.push(`${label}${detail ? `: ${detail}` : ''}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${!ok && detail ? ` (${detail})` : ''}`);
};
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');

// --- The database, as the site sees it -------------------------------------------------------------------------------
const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
await pg.exec(`insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x') on conflict do nothing`);
const gate = gatePglite(pg);
// The group's page and a Design's page read cards too (NEXT_group_cards.sql).
await pg.exec(groupCardsMigration(ROOT));
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
process.env.STUDIO_DATABASE_URL = `postgres://studio_writer@127.0.0.1:${(server as unknown as { port: number }).port}/postgres`;
const { db } = await import('../src/lib/db');
const sql = db()!;
await sql`set role studio_writer`;
const S = await import('../src/lib/groups/store');
const F = await import('../src/lib/groups/files');
const V = await import('../src/lib/groups/viewer-set');
const { GROUP_TOOLS } = await import('../src/lib/agents/groups');
const { signFarcasterSession } = await import('../src/lib/farcaster-session');
const NATE = 6786, GARANCE = 193912, STRANGER = 4242;
const W = sql as unknown as Parameters<typeof S.overview>[0];
const png = (c: string) => sharp({ create: { width: 96, height: 64, channels: 3, background: c } }).png().toBuffer();

// A Study like Items and tech: three Designs with Versions (one with three, its pick an older one), one with none; and
// another Study, whose Designs must never come into the first one's set.
const study = await S.createBoard(W, 'ep1', 'study', 'Items and tech', NATE);
const other = await S.createBoard(W, 'ep1', 'study', 'Something else', NATE);
const s4 = await S.createItem(W, 'ep1', study, 'S4-privacy-robe', NATE);
const s3 = await S.createItem(W, 'ep1', study, 'S3-rings-medallions-beads', NATE);
const p10 = await S.createItem(W, 'ep1', study, 'P10-lens-in-use', NATE);
const p11 = await S.createItem(W, 'ep1', study, 'P11-medallions', NATE);
const elsewhere = await S.createItem(W, 'ep1', other, 'X1-elsewhere', NATE);
const run = await S.startRun(W, 'ep1', { changes: [{ change: 'viewer test', notes: [] }], capUsd: 1, approvedBy: NATE, approvedWords: 'Go.', agentId: null, agentName: 'Claude' });
const add = async (item: number, c: string) => (await S.addVersion(W, 'ep1', { itemId: item, runId: run, parentId: null, source: 'model', image: await F.saveVersionImage('ep1', await png(c)),
  recipe: { model: 'openai/gpt-image-2.5-sunburst', model_version: 'test', prompt: `the picture ${c}`, rerun: S.CLOSE_MATCH }, costUsd: 0.05, directedBy: NATE, agentId: null, agentName: 'Claude', refs: [], answers: [] }));
await add(s4, '#311');
const s3v1 = await add(s3, '#322'), s3v2 = await add(s3, '#333'), s3v3 = await add(s3, '#344');
await add(p11, '#355');
await add(elsewhere, '#366');
await S.pickVersion(W, 'ep1', s3v2.id, NATE);

// --- The set ---------------------------------------------------------------------------------------------------------
const ov = await S.overview(W, 'ep1');
const board = ov.boards.find((b) => b.id === study)!;
const slots = V.slotsOf(board.items);
check('V1 the set is the Study\'s page order, every Design in it, the one with no Version too: the count matches the page', slots.map((x) => x.label).join() === 'S4-privacy-robe,S3-rings-medallions-beads,P10-lens-in-use,P11-medallions'
  && slots.length === board.items.length && slots.find((x) => x.itemId === p10)?.hasVersions === false && slots.filter((x) => x.hasVersions).length === 3);
const f = V.findSlot(ov.boards, p11)!;
check('V2 a Design opens in its own Study, at its place; no Design from another Study is in the set', f.board.id === study && f.index === 3 && !V.slotsOf(f.board.items).some((x) => x.itemId === elsewhere)
  && V.findSlot(ov.boards, elsewhere)!.board.id === other && V.findSlot(ov.boards, 999999) === null);

// --- What the viewer reads, through the members' routes ------------------------------------------------------------------
const req = (url: string, who: number | null, init: RequestInit = {}) => {
  const headers = new Headers(init.headers);
  if (who) headers.set('authorization', `Bearer ${signFarcasterSession(who)}`);
  return new Request(`http://localhost${url}`, { ...init, headers });
};
const P = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });
const itemRoute = await import('../src/app/api/groups/[group]/items/[item]/route');
const notesRoute = await import('../src/app/api/groups/[group]/notes/route');
const getItem = (who: number | null, id: number) => itemRoute.GET(req(`/api/groups/ep1/items/${id}`, who), P({ group: 'ep1', item: String(id) }));
const it = (await (await getItem(NATE, s3)).json()) as { pick: number; versions: { id: number; n: number; notes: { id: number; kind: string; body: string; person: number }[]; recipe: Record<string, unknown> }[] };
check('V3 the item route gives the Versions newest first (the viewer opens on v3), the pick (v2) and each Version\'s recipe', it.versions.map((v) => v.n).join() === '3,2,1' && it.pick === s3v2.id && it.versions[0].id === s3v3.id && it.versions[0].recipe.prompt === 'the picture #344');
check('V4 signed out 401; not a member 404; a member who isn\'t the lead reads it', (await getItem(null, s3)).status === 401 && (await getItem(STRANGER, s3)).status === 404 && (await getItem(GARANCE, s3)).status === 200);
const postNote = (who: number, version: number, body: string, kind: string) => notesRoute.POST(req('/api/groups/ep1/notes', who, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ version, body, kind }) }), P({ group: 'ep1' }));
const r1 = await postNote(NATE, s3v2.id, 'Love the light in this one.', 'note');
const r2 = await postNote(GARANCE, s3v3.id, 'The flower needs a third small petal.', 'change');
const r3 = await postNote(NATE, s3v3.id, 'Is the ring brass?', 'question');
const saved = await sql<{ version_id: string; kind: string; person: string; body: string }[]>`select version_id, kind, person, body from studio.group_notes order by id`;
check('V5 a note from the viewer is saved against the exact Version on screen, with its kind and who wrote it (Note by default; Ask for a change; Question)', [r1, r2, r3].every((r) => r.status === 200)
  && saved.map((n) => `${n.version_id}:${n.kind}:${n.person}`).join() === `${s3v2.id}:note:${NATE},${s3v3.id}:change:${GARANCE},${s3v3.id}:question:${NATE}`);
const again = (await (await getItem(NATE, s3)).json()) as typeof it;
check('V6 the item route shows each note on its own Version (the viewer lists them under the picture, newest first)', again.versions.find((v) => v.id === s3v2.id)!.notes.map((n) => n.body).join() === 'Love the light in this one.'
  && again.versions.find((v) => v.id === s3v3.id)!.notes.length === 2 && again.versions.find((v) => v.id === s3v1.id)!.notes.length === 0);
check('V7 signed out, a note is refused (401); not a member, refused (404)', (await notesRoute.POST(req('/api/groups/ep1/notes', null, { method: 'POST', body: JSON.stringify({ version: s3v2.id, body: 'x', kind: 'note' }) }), P({ group: 'ep1' }))).status === 401
  && (await postNote(STRANGER, s3v2.id, 'x', 'note')).status === 404);
await sql`reset role`;
const [agentRow] = await sql<{ id: string }[]>`insert into studio.agents (person, route, name, scopes, expires_at, spend_cap_usd) values (${NATE}, 'key', 'Claude', '{read,drafts}', now() + interval '1 day', 1) returning id`;
await sql`set role studio_writer`;
const agent = { id: agentRow.id, person: NATE, route: 'key' as const, name: 'Claude', scopes: ['read', 'drafts'] as never[], clientId: null, address: null } as unknown as Parameters<(typeof GROUP_TOOLS)[number]['run']>[0];
const rn = (await GROUP_TOOLS.find((t) => t.name === 'group_read_notes')!.run(agent, { group: 'ep1' })) as { notes: { versionId: number; kind: string; body: string; item: string }[] };
// The open list (Nate, 2026-12-16, answer (a)): the two asks on v3, each with its Version, its Design and its kind; the
// plain Note on v2 counts as seen (v3 is newer) and isn't listed, but stays on v2's page (V6).
check('V8 the agent reads the asks with group_read_notes, each with its Version, its Design and its kind; the Note on the older v2 is not listed (seen)', rn.notes.length === 2
  && rn.notes.every((n) => n.versionId === s3v3.id && n.item === 'S3-rings-medallions-beads') && rn.notes.some((n) => n.kind === 'change') && rn.notes.some((n) => n.kind === 'question')
  && !rn.notes.some((n) => n.versionId === s3v2.id));

// --- Which Version opens first, and the Version buttons (Nate, 2026-12-17) ---------------------------------------------------
{
  const vs = [{ id: 30 }, { id: 20 }, { id: 10 }]; // v3, v2, v1: newest first, as the route gives them
  check('V9 the viewer opens on the Version asked for, else the pick, else the newest', V.firstVersionAt(vs, 20) === 1 && V.firstVersionAt(vs, null) === 0 && V.firstVersionAt(vs, 20, 10) === 2
    && V.firstVersionAt(vs, 99) === 0 && V.firstVersionAt(vs, 20, 99) === 1 && V.firstVersionAt([], null) === 0);
  const at = (i: number) => V.versionButtons(i, 3);
  check('V10 the left arrow goes older and the right newer; the left is greyed on v1, the right on the newest', at(1).olderAt === 2 && at(1).newerAt === 0 && !at(1).olderDisabled && !at(1).newerDisabled
    && at(2).olderDisabled && !at(2).newerDisabled && at(0).newerDisabled && !at(0).olderDisabled && V.versionButtons(0, 1).olderDisabled && V.versionButtons(0, 1).newerDisabled);
  const src = read('src/components/groups/picture-viewer.tsx');
  const order = src.indexOf('aria-label="Older Version">‹'), mid = src.indexOf("v{version.n}{versions.length > 1 ? ` of ${versions.length}` : ''}</span>"), right = src.indexOf('aria-label="Newer Version">›');
  check('V11 on screen: ‹ Older, then "v2 of 3", then › Newer, each button greyed by its rule; the viewer opens with firstVersionAt and the pick', order > 0 && order < mid && mid < right
    && /onClick=\{\(\) => step\(1\)\} disabled=\{vb\.olderDisabled\} aria-label="Older Version"/.test(src) && /onClick=\{\(\) => step\(-1\)\} disabled=\{vb\.newerDisabled\} aria-label="Newer Version"/.test(src)
    && /firstVersionAt\(itemData\.versions, itemData\.pick, firstVersion\.current\)/.test(src));
  check('proof: V9 catches a viewer that opens on the newest even when there is a pick', ((v: typeof vs, pick: number | null) => (pick === null ? 0 : 0))(vs, 20) !== V.firstVersionAt(vs, 20));
}

// --- The viewer's rules, in its source --------------------------------------------------------------------------------
const src = read('src/components/groups/picture-viewer.tsx'), css = read('src/styles/groups.css'), app = read('src/components/groups/groups-app.tsx');
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
check('R1 drafts stay in the page\'s memory on this device: nothing stored (no localStorage, sessionStorage, IndexedDB or cookie), nothing sent before Send', !/localStorage|sessionStorage|indexedDB|document\.cookie/.test(code)
  && /const \[drafts, setDrafts\] = useState<Map<number, string>>/.test(code) && (code.match(/send\(/g) ?? []).length === 1 && /\/api\/groups\/\$\{group\}\/notes`, 'POST', \{ version: version\.id, body: draft, kind \}/.test(code));
check('R2 it reads and writes only the members\' routes the pages already use (the item route and the notes route); it adds no route', [...code.matchAll(/`\/api\/[^`]*`/g)].map((m) => m[0]).sort().join() === ['`/api/groups/${group}/items/${itemId}`', '`/api/groups/${group}/notes`'].sort().join()
  && !walk('src/app').some((p) => /viewer/i.test(p)));
check('R3 always in view: the name, the Version, the place ("5 of 14"), the Draft tag; the pick marked (Picked, or a jump to it); the Recipe and the page one tap away', /className="gr-viewer-name">\{slot\.label\}/.test(code) && /const place = `\$\{at \+ 1\} of \$\{slots\.length\}`;/.test(code)
  && /data-kind="draft">Draft</.test(code) && /data-kind="pick">Picked</.test(code) && /Picked: v\{versions\[pickV\]\.n\}/.test(code) && />Recipe<\/button>/.test(code) && /href=\{`\/groups\/\$\{group\}\/item\/\$\{slot\.itemId\}`\}>Its page<\/Link>/.test(code));
check('R4 keys: ← → between pictures, ↑ ↓ between Versions, Esc closes (the Recipe first); not while typing; Tab stays inside; a dialog', ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Escape'].every((k) => code.includes(`'${k}'`))
  && /closest\('textarea, input, select'\)/.test(code) && /aria-modal="true"/.test(code) && /e\.key !== 'Tab'/.test(code));
check('R5 the ends: swiping stops at the first and the last, inside the one Scene or Study', /setAt\(\(a\) => clamp\(a \+ dir, 0, slots\.length - 1\)\)/.test(code) && /disabled=\{at === 0\}/.test(code) && /disabled=\{at >= slots\.length - 1\}/.test(code));
check('R6 gestures: a swipe starting within 24 px of a side is left to the system (iPhone\'s Back); the picture handles its touches; the layer doesn\'t scroll the page', /const EDGE = 24;/.test(code) && /e\.clientX < EDGE \|\| e\.clientX > window\.innerWidth - EDGE/.test(code) && /!s\.edge/.test(code)
  && /\.gr-viewer-stage \{[^}]*touch-action: none/.test(css) && /\.gr-viewer-stage \{[^}]*max-height: 56dvh/.test(css) && /\.gr-viewer \{[^}]*overscroll-behavior: contain/.test(css));
check('R7 Back closes the viewer and returns to the page: opening is one history entry, moving replaces it, Back (popstate) closes', /window\.history\.pushState/.test(code) && /window\.history\.replaceState/.test(code) && /addEventListener\('popstate'/.test(code));
check('R8 the note box: the group\'s text field (says "Never published"), Note by default with Ask for a change and Question, and it stays at the bottom', /<GroupTextField id="viewer-note"/.test(code) && !/<textarea|<input/.test(code)
  && /useState<'note' \| 'change' \| 'question'>\('note'\)/.test(code) && /\.gr-viewer-bar \{[^}]*flex: none/.test(css) && /\.gr-viewer-body \{[^}]*overflow-y: auto/.test(css));
check('R9 a Design with no Version: an empty slot with its name; no note box', /No Version yet/.test(code) && /No Version to leave a note on yet\./.test(code));
check('R10 the note box sits above the keyboard (the layer follows the visible area) and clear of the notch and home bar', /window\.visualViewport/.test(code) && /env\(safe-area-inset-bottom\)/.test(css) && /env\(safe-area-inset-top\)/.test(css));
check('R11 the words: Scene, Study, Shot, Design, Version, never "take"; tap targets at least 44 px', !/\b[Tt]akes?\b/.test(src) && !/\b[Tt]akes?\b/.test(css.slice(css.indexOf('.gr-viewer')))
  && [...css.matchAll(/\.gr-viewer-(btn|chip|side) \{[^}]*\}/g)].filter((m) => !/^\S+ \{ display: none; \}$/.test(m[0].trim())).every((m) => /(min-height|height): (44|64)px/.test(m[0])));
check('R12 opened from the group page\'s cards and from a Design\'s page, at the Version tapped', /onOpen=\{\(itemId\) => viewer\.open\(itemId\)\}/.test(app) && /onView=\{\(v\) => viewer\.open\(d\.item\.id, v\)\}/.test(app) && /className="gr-card gr-card-btn"/.test(app));
check('R13 "Go through" can adopt it: extra actions under the picture and a hook when a picture is shown', /actions\?: \(cur: Cur\) => ReactNode;/.test(src) && /onShow\?: \(cur: Cur\) => void;/.test(src));
check('R14 the group pages stay members only: every /groups page is the site\'s 404, drawn only in a member\'s browser', walk('src/app/groups').filter((p) => p.endsWith('page.tsx')).every((p) => /notFound\(\);/.test(read(p))));

check('G1 no protocol errors between the site and the test database', gate.protocolErrors().length === 0, gate.protocolErrors().join('; '));
await sql.end({ timeout: 2 });
await server.stop();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const x of failures) console.log(`FAIL ${x}`); process.exit(1); }
process.exit(0);

function walk(dir: string): string[] {
  return readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(`${dir}/${d.name}`) : [`${dir}/${d.name}`]));
}
