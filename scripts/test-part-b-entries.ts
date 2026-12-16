/**
 * Part B's entries on a real Postgres (2026-12-11): 0065_part_b_entries.sql applied after every numbered migration, its
 * read-back (part C) run as written, then the site's own enterPartB / withdrawPartB through a pool of four connections
 * (as the site connects), many times over: enter, enter again (replaces), withdraw. In-memory PGlite serves every
 * connection from one session, which made test:voice's withdraw check flaky; this run settles it on a real server.
 *   PG_BIN=/opt/homebrew/opt/postgresql@17/bin TEST_PG_URL=postgres://<me>@127.0.0.1:<port> \
 *     npx tsx --conditions=react-server scripts/test-part-b-entries.ts [rounds]
 * Only 127.0.0.1 is accepted. Makes and drops its own database; reads no .env file. Coding agent (Claude, Anthropic).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';

const ROOT = path.resolve(import.meta.dirname, '..');
const PG = process.env.TEST_PG_URL ?? '';
if (!/^postgres:\/\/[^@/]+@127\.0\.0\.1:\d+$/.test(PG)) throw new Error('TEST_PG_URL must be postgres://<user>@127.0.0.1:<port>');
process.env.VOICE_TEST_ON = '1';
delete process.env.VERCEL;
delete process.env.VERCEL_ENV;
const ROUNDS = Number(process.argv[2] ?? 50);
const psql = path.join(process.env.PG_BIN ?? '/opt/homebrew/opt/postgresql@17/bin', 'psql');
const DBN = `partb_test_${process.pid}`;
const admin = postgres(`${PG}/postgres`, { max: 1, onnotice: () => {} });
await admin.unsafe(`create database ${DBN}`);
const run = (args: string[]) => execFileSync(psql, ['-X', '-q', '-v', 'ON_ERROR_STOP=1', `${PG}/${DBN}`, ...args], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const failures: string[] = [];
const check = (what: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || !detail ? '' : ` (${detail})`}`);
  if (!ok) failures.push(what);
};
try {
  run(['-c', 'create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;']);
  const files = readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^(\d{4}|NEXT)_.*\.sql$/.test(f)).sort();
  // Production's default privileges also give service_role every right on a new studio table (0032 notes it): as there.
  for (const f of files) {
    if (f.startsWith('0065_')) run(['-c', 'alter default privileges in schema studio grant all on tables to service_role;']);
    run(['-f', path.join(ROOT, 'supabase/migrations', f)]);
  }
  run(['-c', 'alter role studio_writer login;']);
  const su = postgres(`${PG}/${DBN}`, { max: 1, onnotice: () => {} });
  // A take as the site publishes one, under the id Part B's config names, and two people's saved Part B boards.
  const { PART_B } = await import('../src/lib/voice/part-b');
  const takeId = PART_B.takes.find((t) => t.speechId === 'natural-way-v2')!.publicationId;
  const tl = { seconds: 20, words: Array.from({ length: 20 }, (_, i) => ({ text: `w${i}`, start: i, end: i + 0.8 })), sentences: [{ n: 0, start: 0, end: 9.8 }, { n: 1, start: 10, end: 19.8 }] };
  const recipe = { provider: 'ElevenLabs', model: 'eleven_multilingual_sts_v2', takes: [{ role: 'take', takeSha256: 'a'.repeat(64), convertedSha256: 'e'.repeat(64) }], speech: { id: 'natural-way-v2', title: 'The natural way of things' }, timeline: tl, check: { sentences: 2, matched: 2, unmatched: [] }, preset: { name: 'Warm' } };
  const [{ id: dr }] = await su`insert into studio.voice_drafts (fid, kind, speech_id, preset_id, recipe, published_at) values (6786, 'performance', 'natural-way-v2', 'ephelion-warm-lecturer', ${su.json(recipe as never)}, now()) returning id`;
  await su`insert into studio.voice_publications (id, draft_id, fid, kind, speech_id, named, recipe, files, picture) values (${takeId}, ${dr}, 6786, 'take', 'natural-way-v2', true,
    ${su.json({ voice: { preset: { name: 'Warm, measured' } }, speech: { title: 'The natural way of things' }, spoken: { kind: 'improvised', sentences: [{ n: 0, text: 'one' }, { n: 1, text: 'two' }] }, performer: { name: 'naaate' } })},
    ${su.json([{ n: 0, key: `takes/${takeId}/audio-0-${'c'.repeat(64)}.mp3`, role: 'audio', sha256: 'c'.repeat(64), seconds: 20 }, { key: `takes/${takeId}/picture-${'d'.repeat(64)}.jpg`, role: 'picture', sha256: 'd'.repeat(64) }])},
    ${su.json({ source: 'own-scene', key: `takes/${takeId}/picture-${'d'.repeat(64)}.jpg`, sha256: 'd'.repeat(64) })})`;
  const PEOPLE = [193912, 6852];
  for (const f of PEOPLE) for (const v of [1, 2]) await su`insert into studio.voice_boards (draft_id, fid, version, cuts, shots, scene) values (${dr}, ${f}, ${v}, '[]', ${su.json([{ key: 'p1', pick: 'study-wide', start: 0, end: 20 }])}, '{"setting":"","kept":null,"partB":"study"}')`;

  // Part C of the migration, as written (uncommented).
  const text = readFileSync(path.join(ROOT, 'supabase/migrations/0065_part_b_entries.sql'), 'utf8');
  const c = text.split('-- ===================================================================================================== C. read-back')[1].split('-- ===================================================================================================== D. undo')[0];
  const block = c.split('\n').filter((l) => l.startsWith('-- ') || l === '--').map((l) => l.replace(/^-- ?/, '')).join('\n');
  const rb = spawnSync(psql, ['-X', '-v', 'ON_ERROR_STOP=1', `${PG}/${DBN}`], { input: block });
  const readBack = `${rb.stdout}${rb.stderr}`;
  check('the migration\'s read-back (part C) passes as written', rb.status === 0 && /READ-BACK PASSED/.test(readBack), readBack.slice(0, 400));
  check('... and leaves nothing behind (it ends in rollback)', (await su`select count(*)::int n from studio.part_b_entries`)[0].n === 0);
  check('service_role, which production\'s default privileges would give every right, has none on the table', !(await su`select has_table_privilege('service_role', 'studio.part_b_entries', 'delete') or has_table_privilege('service_role', 'studio.part_b_entries', 'select') as x`)[0].x);

  // The site's own functions, through a pool of four, as the site connects.
  const sql = postgres(`${PG.replace(/\/\/[^@]+@/, '//studio_writer@')}/${DBN}`, { prepare: false, max: 4, onnotice: () => {} });
  const S = await import('../src/lib/voice/part-b-server');
  let bad = 0;
  for (let i = 0; i < ROUNDS; i++) {
    for (const f of PEOPLE) {
      const a = await S.enterPartB(sql, f, { speech: 'natural-way-v2', version: 1 });
      const b = await S.enterPartB(sql, f, { speech: 'natural-way-v2', version: 2 });
      const live = await S.entryFor(sql, f, 'natural-way-v2');
      const w = await S.withdrawPartB(sql, f, 'natural-way-v2');
      const after = await S.entryFor(sql, f, 'natural-way-v2');
      if (a.status !== 200 || b.status !== 200 || live?.version !== 2 || w.status !== 200 || after !== null) {
        bad++;
        if (bad < 4) console.log(`  round ${i} fid ${f}: enter ${a.status}, again ${b.status}, live ${JSON.stringify(live)}, withdraw ${w.status} ${JSON.stringify(w.json)}, after ${JSON.stringify(after)}`);
      }
    }
  }
  check(`enter, enter again, withdraw: ${ROUNDS * PEOPLE.length} rounds through a pool of four, every one as expected`, bad === 0, `${bad} bad`);
  const total = (await su`select count(*)::int n from studio.part_b_entries`)[0].n;
  check('every entry is kept (withdrawn, never deleted): two per round', total === ROUNDS * PEOPLE.length * 2, String(total));
  const both = await Promise.all([S.enterPartB(sql, 193912, { speech: 'natural-way-v2', version: 1 }), S.enterPartB(sql, 193912, { speech: 'natural-way-v2', version: 2 })]);
  const live = (await su`select count(*)::int n from studio.part_b_entries where fid = 193912 and withdrawn_at is null`)[0].n;
  check('two enters at the same moment (a double tap): both answered, one live entry', both.every((r) => r.status === 200) && live === 1, JSON.stringify(both.map((r) => r.status)) + ` live ${live}`);
  const rb2 = spawnSync(psql, ['-X', '-v', 'ON_ERROR_STOP=1', `${PG}/${DBN}`], { input: block });
  check('the read-back runs again once real entries exist (it uses its own speech id)', rb2.status === 0 && /READ-BACK PASSED/.test(`${rb2.stdout}${rb2.stderr}`), `${rb2.stderr}`.slice(0, 300));
  let deleteRefused = false;
  try { await sql`delete from studio.part_b_entries`; } catch { deleteRefused = true; }
  check('studio_writer can\'t delete an entry', deleteRefused);
  let rewriteRefused = false;
  try { await sql`update studio.part_b_entries set board_version = 1`; } catch { rewriteRefused = true; }
  check('... nor change one, other than withdrawing it', rewriteRefused);
  let backdated = false;
  try { await sql`insert into studio.part_b_entries (fid, speech_id, scene, draft_id, board_version, entered_at) values (6852, 'doing-fine-v2', 'study', ${dr}, 1, now() - interval '7 days')`; backdated = true; } catch { /* refused */ }
  check('studio_writer can\'t back-date an entry (insert on the named columns only)', !backdated);
  await S.enterPartB(sql, 6852, { speech: 'natural-way-v2', version: 1 });
  let future = false;
  try { future = (await sql`update studio.part_b_entries set withdrawn_at = now() + interval '1 day' where fid = 6852 and withdrawn_at is null returning id`).length > 0; } catch { /* refused */ }
  check('... nor date a withdrawal in the future', !future);
  const undo = text.split('-- ===================================================================================================== D. undo')[1].split('\n').filter((l) => l.startsWith('-- ') && !/^-- (Only|exists)/.test(l)).map((l) => l.replace(/^-- ?/, '')).join('\n');
  const d1 = spawnSync(psql, ['-X', '-v', 'ON_ERROR_STOP=1', `${PG}/${DBN}`], { input: undo });
  check('D refuses while entries exist ("UNDO REFUSED"), and the table stays', d1.status !== 0 && /UNDO REFUSED/.test(`${d1.stderr}`) && (await su`select to_regclass('studio.part_b_entries') is not null as x`)[0].x, `${d1.stderr}`.slice(0, 200));
  // Publications (0067_part_b_publications.sql, Nate 2026-12-15): its read-back as written, its rights, then the site's
  // own publishPartB / unpublishPartB / publishedPartB through the same pool, many times over.
  {
    const ptext = readFileSync(path.join(ROOT, 'supabase/migrations/0067_part_b_publications.sql'), 'utf8');
    const pc = ptext.split('-- ===================================================================================================== C. read-back')[1].split('-- ===================================================================================================== D. undo')[0];
    const pblock = pc.split('\n').filter((l) => l.startsWith('-- ') || l === '--').map((l) => l.replace(/^-- ?/, '')).join('\n');
    const prb = spawnSync(psql, ['-X', '-v', 'ON_ERROR_STOP=1', `${PG}/${DBN}`], { input: pblock });
    check('publications: the read-back (part C) passes as written', prb.status === 0 && /READ-BACK PASSED/.test(`${prb.stdout}${prb.stderr}`), `${prb.stdout}${prb.stderr}`.slice(0, 400));
    check('... and leaves nothing behind', (await su`select count(*)::int n from studio.part_b_publications`)[0].n === 0);
    check('... service_role has no right on it', !(await su`select has_table_privilege('service_role', 'studio.part_b_publications', 'delete') or has_table_privilege('service_role', 'studio.part_b_publications', 'select') as x`)[0].x);
    let pbad = 0;
    for (let i = 0; i < ROUNDS; i++) {
      for (const f of PEOPLE) {
        const a = await S.publishPartB(sql, f, { speech: 'natural-way-v2', version: 1 }, 'naaate');
        const b = await S.publishPartB(sql, f, { speech: 'natural-way-v2', version: 2 }, null);
        const live = await S.publicationFor(sql, f, 'natural-way-v2');
        const shown = live ? await S.publishedPartB(sql, live.id) : null;
        const old = (a.json as { published?: { id: string } }).published?.id;
        const oldShown = old ? await S.publishedPartB(sql, old) : 'none';
        const u = await S.unpublishPartB(sql, f, 'natural-way-v2');
        const after = await S.publicationFor(sql, f, 'natural-way-v2');
        const gone = live ? await S.publishedPartB(sql, live.id) : 'none';
        if (a.status !== 200 || b.status !== 200 || live?.version !== 2 || !shown || oldShown !== null || u.status !== 200 || after !== null || gone !== null) {
          pbad++;
          if (pbad < 4) console.log(`  round ${i} fid ${f}: publish ${a.status}, again ${b.status}, live ${JSON.stringify(live)}, shown ${!!shown}, old ${oldShown === null ? 'gone' : 'still shown'}, unpublish ${u.status}, after ${JSON.stringify(after)}`);
        }
      }
    }
    check(`publish, publish again (the first link goes), unpublish (its page goes): ${ROUNDS * PEOPLE.length} rounds through a pool of four, every one as expected`, pbad === 0, `${pbad} bad`);
    const kept = (await su`select count(*)::int n from studio.part_b_publications`)[0].n;
    check('every publication is kept (unpublished, never deleted): two per round', kept === ROUNDS * PEOPLE.length * 2, String(kept));
    const tap = await Promise.all([S.publishPartB(sql, 193912, { speech: 'natural-way-v2', version: 1 }, null), S.publishPartB(sql, 193912, { speech: 'natural-way-v2', version: 2 }, null)]);
    const plive = (await su`select count(*)::int n from studio.part_b_publications where fid = 193912 and unpublished_at is null`)[0].n;
    check('two publishes at the same moment (a double tap): both answered, one live publication', tap.every((r) => r.status === 200) && plive === 1, JSON.stringify(tap.map((r) => r.status)) + ` live ${plive}`);
    const prb2 = spawnSync(psql, ['-X', '-v', 'ON_ERROR_STOP=1', `${PG}/${DBN}`], { input: pblock });
    check('the read-back runs again once real publications exist', prb2.status === 0 && /READ-BACK PASSED/.test(`${prb2.stdout}${prb2.stderr}`), `${prb2.stderr}`.slice(0, 300));
    let refused = 0;
    try { await sql`delete from studio.part_b_publications`; } catch { refused++; }
    try { await sql`update studio.part_b_publications set name = 'someone else'`; } catch { refused++; }
    try { await sql`update studio.part_b_publications set board_version = 1`; } catch { refused++; }
    try { await sql`insert into studio.part_b_publications (fid, speech_id, scene, draft_id, board_version, published_at) values (6852, 'doing-fine-v2', 'study', ${dr}, 1, now() - interval '7 days')`; } catch { refused++; }
    check('studio_writer can\'t delete a publication, rename it, point it at another version, or back-date one', refused === 4, `${refused} of 4 refused`);
    let pfuture = false;
    try { pfuture = (await sql`update studio.part_b_publications set unpublished_at = now() + interval '1 day' where fid = 193912 and unpublished_at is null returning id`).length > 0; } catch { /* refused */ }
    check('... nor date an unpublishing in the future', !pfuture);
    const pundo = ptext.split('-- ===================================================================================================== D. undo')[1].split('\n').filter((l) => l.startsWith('-- ') && !/^-- (Only|publication exists)/.test(l)).map((l) => l.replace(/^-- ?/, '')).join('\n');
    const pd1 = spawnSync(psql, ['-X', '-v', 'ON_ERROR_STOP=1', `${PG}/${DBN}`], { input: pundo });
    check('publications: D refuses while publications exist ("UNDO REFUSED"), and the table stays', pd1.status !== 0 && /UNDO REFUSED/.test(`${pd1.stderr}`) && (await su`select to_regclass('studio.part_b_publications') is not null as x`)[0].x, `${pd1.stderr}`.slice(0, 200));
  }
  await sql.end();
  await su.end();
  {
    // D on a database with no entries: it drops the table.
    const su2 = postgres(`${PG}/${DBN}`, { max: 1, onnotice: () => {} });
    await su2`delete from studio.part_b_entries`;
    await su2.end();
    const text = readFileSync(path.join(ROOT, 'supabase/migrations/0065_part_b_entries.sql'), 'utf8');
    const undo = text.split('-- ===================================================================================================== D. undo')[1].split('\n').filter((l) => l.startsWith('-- ') && !/^-- (Only|exists)/.test(l)).map((l) => l.replace(/^-- ?/, '')).join('\n');
    const d2 = spawnSync(psql, ['-X', '-v', 'ON_ERROR_STOP=1', `${PG}/${DBN}`], { input: undo });
    const su3 = postgres(`${PG}/${DBN}`, { max: 1, onnotice: () => {} });
    check('... and with no entries, D drops the table', d2.status === 0 && !(await su3`select to_regclass('studio.part_b_entries') is not null as x`)[0].x, `${d2.stderr}`.slice(0, 200));
    await su3.end();
  }
} finally {
  await admin.unsafe(`drop database if exists ${DBN} with (force)`).catch(() => {});
  await admin.end();
}
console.log(failures.length ? `\n${failures.length} FAILED` : '\nall passed');
process.exit(failures.length ? 1 : 0);
