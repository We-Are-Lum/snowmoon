/**
 * "Go through" and Compare (Nate, 2026-12-09; branch group-go-through; step 2 of
 * docs/proposals/working-groups-group-page-and-discord.md). No schema of its own: it reads what NEXT_group_review.sql
 * added. An in-memory Postgres (PGlite) with every numbered migration and the four NEXT files, the real store and routes
 * as studio_writer, and the page code read as text. Fails (exit 1) on any problem.
 *
 *   npm run test:go-through
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import sharp from 'sharp';

process.env.IMAGES_TICKET_SECRET ||= 'test-secret-'.padEnd(48, 'x');
process.env.FARCASTER_API_URL = 'http://127.0.0.1:9';
delete process.env.VERCEL;
const STORE = mkdtempSync(path.join(os.tmpdir(), 'go-through-test-'));
process.env.GROUPS_TEST_STORE = STORE;
const ROOT = path.resolve(import.meta.dirname, '..');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (ok) passed++;
  else failures.push(`${label}${detail ? `: ${detail}` : ''}`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${!ok && detail ? ` (${detail})` : ''}`);
};
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const migB = (f: string) => { const t = read(f); const at = (h: string) => t.indexOf(`\n-- ${h}`); return t.slice(t.indexOf('\n', at('B. MIGRATION') + 1) + 1, at('C. READ-BACK')); };

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) await pg.exec(read(`supabase/migrations/${f}`));
for (const f of ['NEXT_groups_discord.sql', 'NEXT_discord_connections.sql', 'NEXT_groups_discord_uploads.sql', 'NEXT_group_review.sql']) await pg.exec(migB(`supabase/migrations/${f}`));
check('M1 no migration of its own: Go through and Compare read what NEXT_group_review.sql added', !readdirSync(path.join(ROOT, 'supabase/migrations')).some((f) => /go.?through|compare/i.test(f)));
const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1' });
await server.start();
process.env.STUDIO_DATABASE_URL = `postgres://studio_writer@127.0.0.1:${(server as unknown as { port: number }).port}/postgres`;
const { db } = await import('../src/lib/db');
const sql = db()!;
await sql`set role studio_writer`;
const { WORKING_GROUPS } = await import('../src/lib/config');
const S = await import('../src/lib/groups/store');
const F = await import('../src/lib/groups/files');
const { signFarcasterSession } = await import('../src/lib/farcaster-session');
const W = sql as unknown as Parameters<typeof S.overview>[0];
const NATE = 6786, GARANCE = 193912, OTHER_LEAD = 5151;
(WORKING_GROUPS.groups as unknown as { key: string; name: string; lead: number; members: number[]; approved: boolean }[]).push({ key: 'other', name: 'Other', lead: OTHER_LEAD, members: [OTHER_LEAD], approved: false });
const png = (c: string) => sharp({ create: { width: 64, height: 40, channels: 3, background: c } }).png().toBuffer();
const recipe = { model: 'openai/gpt-image-2.5-sunburst', model_version: 'x', prompt: 'the arena', rerun: S.CLOSE_MATCH };
const study = await S.createBoard(W, 'ep1', 'study', 'Arena', NATE);
const pod = await S.createItem(W, 'ep1', study, 'Pod', NATE), map = await S.createItem(W, 'ep1', study, 'Map', NATE);
const run1 = await S.startRun(W, 'ep1', { changes: [{ change: 'first', notes: [] }], capUsd: 1, approvedBy: NATE, approvedWords: 'go', agentId: null, agentName: null });
const addV = async (item: number, color: string, run: number, parentId: number | null = null, answers: number[] = []) =>
  (await S.addVersion(W, 'ep1', { itemId: item, runId: run, parentId, source: 'model', image: await F.saveVersionImage('ep1', await png(color)), recipe, costUsd: 0.01, directedBy: NATE, agentId: null, agentName: null, refs: [], answers })).id;
const p1 = await addV(pod, '#123', run1), m1 = await addV(map, '#234', run1), m2 = await addV(map, '#345', run1);
const ask = await S.addNote(W, 'ep1', p1, GARANCE, 'The pod should face out.', 'change');
const run2 = await S.startRun(W, 'ep1', { changes: [{ change: 'turn it', notes: [ask] }], capUsd: 1, approvedBy: NATE, approvedWords: 'go', agentId: null, agentName: null });
const p2 = await addV(pod, '#456', run2, p1, [ask]);
await S.pickVersion(W, 'ep1', m1, NATE);
const otherBoard = await S.createBoard(W, 'other', 'study', 'Theirs', OTHER_LEAD);

check('P1 the sets: new, board/<id>, run/<id>; anything else is none', JSON.stringify(S.parseGoSet(['new'])) === '{"kind":"new"}' && S.parseGoSet(['board', '12'])?.kind === 'board' && S.parseGoSet(['run', '3'])?.kind === 'run'
  && S.parseGoSet(['board']) === null && S.parseGoSet(['item', '1']) === null && S.parseGoSet(['run', 'x']) === null && S.parseGoSet([]) === null);
const fresh = (await S.goThrough(W, 'ep1', GARANCE, { kind: 'new' }))!;
check('G1 new since you last looked (never looked): each Shot\'s or Design\'s newest Version, in order, with the one before it', JSON.stringify(fresh.items.map((i) => [i.item, i.version.n, i.before?.n ?? null])) === JSON.stringify([['Pod', 2, 1], ['Map', 2, 1]]));
check('G2 a Version shows the asks it answers', fresh.items[0].answers.length === 1 && fresh.items[0].answers[0].noteId === ask && fresh.items[0].answers[0].person === GARANCE && fresh.items[0].answers[0].body === 'The pod should face out.');
await S.markSeen(W, 'ep1', pod, GARANCE);
check('G3 after a look, that one is no longer new (each member\'s own)', (await S.goThrough(W, 'ep1', GARANCE, { kind: 'new' }))!.items.map((i) => i.item).join() === 'Map' && (await S.goThrough(W, 'ep1', NATE, { kind: 'new' }))!.items.length === 2);
const board = (await S.goThrough(W, 'ep1', NATE, { kind: 'board', id: study }))!;
check('G4 a Scene or Study: each one\'s shown Version (the pick first), in order, titled', board.title === 'Arena' && JSON.stringify(board.items.map((i) => [i.item, i.version.n])) === JSON.stringify([['Pod', 2], ['Map', 1]]) && board.items[1].before === null);
const run = (await S.goThrough(W, 'ep1', NATE, { kind: 'run', id: run1 }))!;
check('G5 a Run: its Versions in the order made', run.title === `Run ${run1}` && JSON.stringify(run.items.map((i) => [i.item, i.version.n])) === JSON.stringify([['Pod', 1], ['Map', 1], ['Map', 2]]) && run.items[2].before?.id === m1);
check('G6 another group\'s Scene, Study or Run: none', (await S.goThrough(W, 'ep1', NATE, { kind: 'board', id: otherBoard })) === null && (await S.goThrough(W, 'other', OTHER_LEAD, { kind: 'run', id: run1 })) === null);
check('G7 "before" is the Version it changes, else the one before it', (await S.goThrough(W, 'ep1', NATE, { kind: 'run', id: run2 }))!.items[0].before?.id === p1 && m2 > m1);

// Rounds (Nate, 2026-12-09): who has gone through a Run; ready once two members have given feedback; never on its own.
{
  const run3 = await S.startRun(W, 'ep1', { changes: [{ change: 'round 3', notes: [] }], capUsd: 1, approvedBy: NATE, approvedWords: 'go', agentId: null, agentName: null });
  await new Promise((r) => setTimeout(r, 20));
  const p3 = await addV(pod, '#567', run3, p2), m3 = await addV(map, '#678', run3, m2);
  const members = [NATE, GARANCE];
  // Seen by Nate (the viewer): his own numbers; Garance's only as "went through it" or "not yet" (Nate, 2026-12-09).
  let r = (await S.runRound(W, 'ep1', run3, members, NATE))!;
  check('O1 a Run that just landed: nobody has gone through it, no feedback, not ready; the viewer gets his own "k of n", another member none',
    JSON.stringify(r.members) === JSON.stringify([{ person: NATE, through: false, noted: false, own: { looked: 0, of: 2 } }, { person: GARANCE, through: false, noted: false }]) && r.feedback === 0 && !r.ready && r.needed === 2);
  await S.markSeen(W, 'ep1', pod, GARANCE);
  r = (await S.runRound(W, 'ep1', run3, members, GARANCE))!;
  check('O1b Garance, half way: he sees his own "1 of 2"; for Nate he is only "not yet"', JSON.stringify(r.members[1]) === JSON.stringify({ person: GARANCE, through: false, noted: false, own: { looked: 1, of: 2 } })
    && JSON.stringify((await S.runRound(W, 'ep1', run3, members, NATE))!.members[1]) === JSON.stringify({ person: GARANCE, through: false, noted: false }));
  await S.markSeen(W, 'ep1', map, GARANCE);
  await S.addNote(W, 'ep1', p3, GARANCE, 'The pod is right now.', S.NOTE_KIND.looksRight);
  r = (await S.runRound(W, 'ep1', run3, members, NATE))!;
  check('O2 Garance went through it and left a note: one of two', JSON.stringify(r.members[1]) === JSON.stringify({ person: GARANCE, through: true, noted: true }) && r.feedback === 1 && !r.ready);
  // A look from before the Run's Versions landed doesn't count.
  await S.markSeen(W, 'ep1', pod, NATE);
  await sql`reset role`;
  await sql`update studio.group_item_seen set seen_at = now() - interval '1 day' where person = ${NATE} and item_id = ${pod}`;
  await sql`set role studio_writer`;
  r = (await S.runRound(W, 'ep1', run3, members, NATE))!;
  check('O3 a look from before the Run landed doesn\'t count', r.members[0].own?.looked === 0 && r.members[0].through === false);
  await S.addNote(W, 'ep1', m3, NATE, 'The map needs the lift.', 'change');
  r = (await S.runRound(W, 'ep1', run3, members, NATE))!;
  check('O4 a second member\'s note: ready for the next Run (shown only)', r.feedback === 2 && r.ready && (await S.readyRuns(W, 'ep1', members)).has(run3));
  check('O5 another group\'s Run: none', (await S.runRound(W, 'other', run3, [OTHER_LEAD], OTHER_LEAD)) === null);
  const runRoute = await import('../src/app/api/groups/[group]/runs/[run]/route');
  const rr = await runRoute.GET(new Request(`http://localhost/api/groups/ep1/runs/${run3}`, { headers: { authorization: `Bearer ${signFarcasterSession(GARANCE)}` } }), { params: Promise.resolve({ group: 'ep1', run: String(run3) }) });
  const raw = await rr.text();
  const rj = JSON.parse(raw) as { round: { ready: boolean; members: { person: number; own?: unknown }[] } };
  const ro = await runRoute.GET(new Request(`http://localhost/api/groups/ep1/runs/${run3}`, { headers: { authorization: `Bearer ${signFarcasterSession(OTHER_LEAD)}` } }), { params: Promise.resolve({ group: 'ep1', run: String(run3) }) });
  check('O6 the Run\'s page brings every member (the lead included); only the viewer\'s own numbers reach the page; not in the group 404',
    rr.status === 200 && rj.round.ready && rj.round.members.map((m) => m.person).sort().join() === [NATE, GARANCE].sort().join()
    && rj.round.members.filter((m) => m.own).map((m) => m.person).join() === String(GARANCE) && !/"looked"[^}]*\}[^]*"person":6786/.test(raw) && rj.round.members.find((m) => m.person === NATE)!.own === undefined && ro.status === 404);
  check('O6b the words: another member is "went through it" or "not yet"; only you see "looked at k of n"', /other: \(who: string, through: boolean, noted: boolean\) => `\$\{who\}: \$\{through \? 'went through it' : 'not yet'\}/.test(read('src/lib/groups/review-words.ts'))
    && /m\.own \? ROUND_WORDS\.self\(/.test(read('src/components/groups/groups-app.tsx')) && !/ROUND_WORDS\.line/.test(read('src/components/groups/groups-app.tsx')));
  const site = [...readdirSync(path.join(ROOT, 'src/app/api/groups'), { recursive: true }).map(String).filter((f) => f.endsWith('route.ts')).map((f) => `src/app/api/groups/${f}`),
    ...readdirSync(path.join(ROOT, 'src/components/groups')).map((f) => `src/components/groups/${f}`)].map(read).join('\n');
  check('O7 nothing starts a Run on its own: no route or page of the group\'s starts one, and the Run page says the lead does', !/startRun|group_start_run/.test(site) && /ROUND_WORDS\.leadOnly/.test(read('src/components/groups/groups-app.tsx')) && /leadOnly: 'The lead starts the next Run; nothing starts on its own\.'/.test(read('src/lib/groups/review-words.ts')));
  check('O8 "Ready for the next Run" on the group\'s Run lists and the Home', /r\.ready && <span className="gr-chip" data-kind="review">\{ROUND_WORDS\.chip\}<\/span>/.test(read('src/components/groups/groups-app.tsx')) && /r\.ready && <span className="gr-chip" data-kind="review">\{ROUND_WORDS\.chip\}<\/span>/.test(read('src/components/groups/review-parts.tsx')));
}

// The route.
const route = await import('../src/app/api/groups/[group]/go-through/[...set]/route');
const get = (fid: number | null, set: string[]) => route.GET(new Request(`http://localhost/api/groups/ep1/go-through/${set.join('/')}`, { headers: fid ? { authorization: `Bearer ${signFarcasterSession(fid)}` } : {} }), { params: Promise.resolve({ group: 'ep1', set }) });
const [a401, a404, aBad, aOther, a200] = await Promise.all([get(null, ['new']), get(OTHER_LEAD, ['new']), get(NATE, ['nope']), get(NATE, ['board', String(otherBoard)]), get(NATE, ['board', String(study)])]);
check('R1 the route: signed out 401; not in the group 404; a set that isn\'t one 404; another group\'s Study 404; a member 200', a401.status === 401 && a404.status === 404 && aBad.status === 404 && aOther.status === 404 && a200.status === 200);

// The page code.
const go = read('src/components/groups/go-through.tsx'), app = read('src/components/groups/groups-app.tsx'), parts = read('src/components/groups/review-parts.tsx'), words = read('src/lib/groups/review-words.ts');
check('U1 Go through: one picture at a time, full size, the one before a tap away, the asks it answers above it', /size="full"/.test(go) && /GO_WORDS\.before\(cur\.before\.n\)/.test(go) && /GO_WORDS\.answers\(/.test(go));
check('U2 under it: Looks right, Ask for a change, Question, Skip; swipe and arrow keys', /GO_WORDS\.looksRight/.test(go) && /GO_WORDS\.askForChange/.test(go) && /GO_WORDS\.question/.test(go) && /GO_WORDS\.skip/.test(go) && /onTouchEnd/.test(go) && /'ArrowRight'/.test(go) && /'ArrowLeft'/.test(go));
check('U3 each Shot or Design seen there is a look, once', /looked\.current\.has\(cur\.itemId\)/.test(go) && /\/seen`, 'POST', \{ item: cur\.itemId \}/.test(go));
check('U4 the summary counts what you looked at, asks and questions; never "Looks right"', /GO_WORDS\.summary\(looked\.current\.size, tally\.asks, tally\.questions\)/.test(go) && !/tally[^\n]*keep|keep[^\n]*tally/.test(go) && /looks right/i.test(go) && !/looksRight[^\n]*\(\d|looks right \(/.test(words));
check('U5 the way in: "Go through these" on the Home, "Go through this Scene/Study" on its page, "Go through this Run" on a Run\'s page', /go-through\/new`/.test(parts) && /go-through\/board\/\$\{b\.id\}`/.test(parts) && /go-through\/run\/\$\{r\.id\}`/.test(app));
check('U6 the address: /groups/<group>/go-through/new, …/board/<id>, …/run/<id>', /\(go-through\)\\\/\(new\|\(\?:board\|run\)\\\/\\d\{1,12\}\)/.test(app) && read('src/app/groups/[group]/go-through/[[...set]]/page.tsx').includes('notFound()'));
check('U7 Compare on a Shot\'s or Design\'s page: any two Versions, side by side when wide, one at a time with a tap to switch on a phone', /<Compare label=\{d\.item\.label\}/.test(app) && /matchMedia\('\(min-width: 720px\)'\)/.test(go) && /gr-compare-side/.test(go) && /COMPARE_WORDS\.show\(/.test(go));
check('U8 the words are in the one reread file, the name on screen is "Go through"', /title: 'Go through'/.test(words) && /COMPARE_WORDS/.test(words) && /DRAFT wording, for Nate's reread/.test(words));

await sql.end({ timeout: 2 }).catch(() => {});
await server.stop();
await pg.close();
if (STORE.startsWith(os.tmpdir()) && path.basename(STORE).startsWith('go-through-test-')) rmSync(STORE, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.log(`  - ${f}`); process.exit(1); }
process.exit(0);
