/**
 * test:voice's takes section (PR 6, 2026-11-26): entering takes with their pictures, replacing, refusals, take-down,
 * report and hide (with the picture), the free picture, the cards and the gate. Run from scripts/test-voice.ts with its
 * database, routes and sign-ins. Drafted by the coding agent (Claude, a closed model by Anthropic).
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type postgres from 'postgres';
import { expectRefusal, settlingRoutes } from './pglite-refusal';

type RouteMod = Record<string, (r: Request, c?: unknown) => Promise<Response>>;
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

export async function takesSection(o: {
  ROOT: string; STORE: string; sql: postgres.Sql; check: (label: string, ok: boolean, why?: string) => void;
  route: (p: string) => Promise<RouteMod>; as: (fid: number | null, init?: RequestInit, url?: string) => Request;
  NATE: number; GARANCE: number; STRANGER: number;
}) {
  const { ROOT, STORE, sql, check, route, as, NATE, GARANCE, STRANGER } = o;
  const sharp = (await import('sharp')).default;
  const { TAKE_PICTURES } = await import(path.join(ROOT, 'src/lib/voice/take-pictures.ts'));
  const { TAKES_WORDING: W } = await import(path.join(ROOT, 'src/lib/voice/takes-wording.ts'));
  const { hideReachesTakes, unhideReachesTakes } = await import(path.join(ROOT, 'src/lib/voice/take-hide.ts'));
  const { moderationDeps } = await import(path.join(ROOT, 'src/lib/voice/publish-deps.ts'));
  const takes = await route('takes');
  const take = await route('takes/[id]');
  const scene = await route('scene');
  const report = await route('publications/[id]/report');
  const statusRoute = await route('status');

  // Lord Ephelion's sheet, the ready pictures of him (every TAKE_PICTURES.set id, the scenes' framings), NATE's own picture of him, and NATE's
  // picture of another character; their bytes served to the route from a folder (VOICE_TEST_PICTURE_DIR).
  const dir = mkdtempSync(path.join(os.tmpdir(), 'voice-pictures-'));
  process.env.VOICE_TEST_PICTURE_DIR = dir;
  const jpg = async (bg: string) => sharp({ create: { width: 600, height: 400, channels: 3, background: bg } }).jpeg().toBuffer();
  const pics: Record<string, Buffer> = { 'set.jpg': await jpg('#334455'), 'own.jpg': await jpg('#554433'), 'other.jpg': await jpg('#335544') };
  for (const [n, b] of Object.entries(pics)) writeFileSync(path.join(dir, n), b);
  const url = (n: string) => `https://pictures.snowmoon.party/images/readers/${n}`;
  const [eph] = await sql`insert into studio.entities (work_id, kind, name) values ('snowmoon', 'character', 'Lord Ephelion') returning id`;
  const [sheet] = await sql`insert into studio.elements (work_id, element_type, created_by_fid, entity_id, status) values ('snowmoon', 'design', ${NATE}, ${eph.id}, 'published') returning id`;
  const front = { url: url('set.jpg'), sha256: sha(pics['set.jpg']) };
  // The sheet "Describe your own" is pinned to (FREE_SCENE_SHEET, "Lord Ephelion, on camera"), by its id.
  const { FREE_SCENE_SHEET } = await import(path.join(ROOT, 'src/lib/voice/take-pictures.ts'));
  const [sheetV] = await sql`insert into studio.element_versions (id, element_id, version_no, body) values (${FREE_SCENE_SHEET}, ${sheet.id}, 1, ${sql.json({ title: 'Lord Ephelion', text: 'Lord Ephelion.', samples: [], views: { front }, by_name: 'naaate', by_name_source: 'relay', assist: null, role: null, style: null })}) returning id`;
  const setVersion = TAKE_PICTURES.set[0].versionId as string;
  const picture = async (id: string | null, by: number, file: string, sheetVersion: string) => {
    const [e] = await sql`insert into studio.elements (work_id, element_type, created_by_fid, status) values ('snowmoon', 'image', ${by}, 'published') returning id`;
    const [v] = id
      ? await sql`insert into studio.element_versions (id, element_id, version_no, body, asset_url, asset_sha256) values (${id}, ${e.id}, 1, '{}', ${url(file)}, ${sha(pics[file])}) returning id`
      : await sql`insert into studio.element_versions (element_id, version_no, body, asset_url, asset_sha256) values (${e.id}, 1, '{}', ${url(file)}, ${sha(pics[file])}) returning id`;
    await sql`insert into studio.links (from_version_id, to_version_id, kind) values (${v.id}, ${sheetVersion}, 'uses')`;
    return { element: String(e.id), version: String(v.id) };
  };
  const setPic = await picture(setVersion, GARANCE, 'set.jpg', String(sheetV.id));
  // The ready pictures are NATE's (he published them, 2026-12-02): they mustn't show again among his own.
  for (const x of TAKE_PICTURES.set.slice(1)) await picture(x.versionId, NATE, 'set.jpg', String(sheetV.id));
  const SET0 = TAKE_PICTURES.set[0] as { id: string; by: string };
  const ownPic = await picture(null, NATE, 'own.jpg', String(sheetV.id));
  const otherPic = await picture(null, NATE, 'other.jpg', '00000009-0000-4000-8000-000000000103');

  // Converted takes, as the site keeps them: a performance draft, checked, with its audio in the private store.
  const draft = async (fid: number, speechId: string) => {
    const id = randomUUID();
    const audio = randomBytes(4000);
    const key = `voice-drafts/${id}/0-${sha(audio)}.mp3`;
    mkdirSync(path.dirname(path.join(STORE, key)), { recursive: true });
    writeFileSync(path.join(STORE, key), audio);
    const recipe = { provider: 'elevenlabs', model: 'eleven_multilingual_sts_v2', takes: [{ takeSha256: 'c'.repeat(64) }], check: { sentences: 3, matched: 3, unmatched: [] }, speech: { id: speechId, title: speechId }, preset: { id: 'ephelion-warm-lecturer', name: 'Warm, measured (American)' } };
    await sql`insert into studio.voice_drafts (id, fid, kind, speech_id, preset_id, recipe) values (${id}, ${fid}, 'performance', ${speechId}, 'ephelion-warm-lecturer', ${sql.json(recipe)})`;
    await sql`insert into studio.voice_draft_audio (draft_id, n, role, storage_key, bytes, sha256, seconds) values (${id}, 0, 'take', ${key}, ${audio.length}, ${sha(audio)}, 12)`;
    return id;
  };
  const enter = (fid: number, draftId: string, pic: Record<string, unknown>, replace = false) =>
    takes.POST(as(fid, { method: 'POST', body: JSON.stringify({ draftId, picture: pic, named: true, replace }) }));
  const pubOf = async (id: string) => (await sql`select kind, speech_id, picture, files, taken_down_at, hidden_at from studio.voice_publications where id = ${id}`)[0];

  // The gate: someone the voice switch doesn't let in.
  // The recording challenge is open to everyone signed in (VOICE.recordingOpen, Nate 2026-12-04): a stranger gets past the
  // gate on the takes and the free picture (refused later for what they send, not who they are).
  check('TK. the gate: someone who isn\'t an admin or a tester gets past it on the takes and the free picture', (await takes.GET(as(STRANGER))).status === 200 && (await scene.POST(as(STRANGER, { method: 'POST', body: '{}' }))).status !== 404);
  // People's own pictures are off (Nate, 2026-12-04: only the new look): none offered, "Your pictures" gone, and 'own'
  // refused by the server, even NATE's own published picture of him.
  {
    const off = (await (await takes.GET(as(NATE))).json()) as { ownOffered: boolean; own: unknown[] };
    check('TK. people\'s own pictures aren\'t offered (only the new look): ownOffered false, none listed', off.ownOffered === false && off.own.length === 0, JSON.stringify(off));
    const dOff = await draft(NATE, 'natural-way-v2');
    const rOff = await enter(NATE, dOff, { source: 'own', id: ownPic.version });
    check('TK. ... and the server refuses an own picture, even the person\'s own picture of him', rOff.status === 400 && (await rOff.json()).error === W.noSuchPicture && (await sql`select count(*)::int n from studio.voice_publications where draft_id = ${dOff}`)[0].n === 0);
    const ent = readFileSync(path.join(ROOT, 'src/components/ephelion-entry.tsx'), 'utf8');
    check('TK. ... the entry step draws "Your pictures" only when the server offers them', /opts\.ownOffered !== false && \(/.test(ent));
  }
  // The flows below still cover own pictures, with test:voice's override (VOICE_TEST_OWN_PICTURES, local test switch only).
  process.env.VOICE_TEST_OWN_PICTURES = '1';
  const opts = (await (await takes.GET(as(NATE))).json()) as { set: { id: string; url: string | null; scene: string; framing: string }[]; scenes: unknown[]; own: { id: string }[]; placeholder: boolean };
  const scenesOf = [...new Set(opts.set.map((x) => x.scene))];
  check('TK. the entry step offers the three ready-made scenes as published pictures, each in its framings (the study 3, the commercial 2, the speech 3; Nate, 2026-12-02), no drawn cards, and NATE\'s own picture of him', !opts.placeholder && opts.set.length === 8 && opts.set.every((x) => x.url) && scenesOf.join() === 'study,commercial,crowd' && opts.set.filter((x) => x.scene === 'commercial').map((x) => x.framing).join() === 'medium,close' && opts.scenes.length === 0 && opts.own.length === 1 && opts.own[0].id === ownPic.version, JSON.stringify(opts));

  // Enter with the approved picture.
  const d1 = await draft(NATE, 'doing-fine-v2');
  let r = await enter(NATE, d1, { source: 'set', id: SET0.id });
  let j = (await r.json()) as { id?: string; url?: string; error?: string; reason?: string };
  const t1 = String(j.id);
  const p1 = await pubOf(t1);
  check('TK. entering with an approved picture: a take, its audio and picture copied under takes/<id>/, public', r.status === 200 && p1?.kind === 'take' && (p1.files as { key: string }[]).every((f) => f.key.startsWith(`takes/${t1}/`) && existsSync(path.join(STORE, 'public', f.key))) && (p1.picture as { source: string; version: string }).version === setVersion, JSON.stringify(j));
  const rec = (await (await take.GET(as(null), { params: Promise.resolve({ id: t1 }) })).json()) as { recipe: { picture: { labels: string[]; by: string }; performer: unknown; voice: { takes: unknown[] } } };
  check('TK. ... its public recipe: the picture\'s labels and credit, the performer, the voice; never a recording', rec.recipe.picture.by === SET0.by && rec.recipe.picture.labels.includes(W.labelAi) && Array.isArray(rec.recipe.voice.takes) && !JSON.stringify(rec).includes('recording'));

  // A second take of the same speech: asked first; replacing takes the old one down in the same call.
  const d2 = await draft(NATE, 'doing-fine-v2');
  r = await enter(NATE, d2, { source: 'set', id: 'commercial-close' });
  j = await r.json();
  check('TK. a second take of the same speech is asked first (409 "entered"), nothing published', r.status === 409 && j.reason === 'entered' && (await sql`select count(*)::int n from studio.voice_publications where draft_id = ${d2}`)[0].n === 0);
  r = await enter(NATE, d2, { source: 'set', id: 'commercial-close' }, true);
  j = await r.json();
  const t2 = String(j.id);
  check('TK. ... "enter this one instead": the new one is live with another scene\'s framing, the old one taken down', r.status === 200 && (await pubOf(t1)).taken_down_at !== null && (await pubOf(t2)).taken_down_at === null && (await pubOf(t2)).picture.source === 'set' && (await pubOf(t2)).picture.version === TAKE_PICTURES.set.find((x: { id: string }) => x.id === 'commercial-close')!.versionId);

  // Refused pictures.
  const d3 = await draft(NATE, 'natural-way-v2');
  r = await enter(NATE, d3, { source: 'own', id: otherPic.version });
  check('TK. a picture of another character is refused', r.status === 400 && (await r.json()).error === W.notOfHim);
  r = await enter(NATE, d3, { source: 'own', id: setPic.version });
  check('TK. someone else\'s picture as "own" is refused', r.status === 403 && (await r.json()).error === W.notYours);
  r = await enter(NATE, d3, { source: 'own', id: ownPic.version });
  j = await r.json();
  const t3 = String(j.id);
  check('TK. NATE\'s own published picture of him is accepted', r.status === 200 && (await pubOf(t3)).picture.version === ownPic.version);

  // The free picture (GPT Image: a country OpenAI serves, as the local runs set it).
  process.env.CLOSED_MODELS_TEST_COUNTRY = 'FR';
  const make = (fid: number, description: string) => scene.POST(as(fid, { method: 'POST', body: JSON.stringify({ description }) }));
  const row = async (fid: number) => (await sql`select made_at, picture_sha256 from studio.ephelion_scene_pictures where person = ${fid}`)[0];
  r = await make(NATE, 'A coat, a sign that reads "VOTE"');
  check('TK. free picture: words in quotation marks are refused first (Nate\'s line), nothing claimed', r.status === 422 && (await r.json()).error === W.refusedQuotes && !(await row(NATE)));
  r = await make(NATE, 'REFUSE-ME a coat on a rooftop');
  check('TK. ... refused by the rules: Nate\'s line, and the free picture isn\'t used', r.status === 422 && (await r.json()).error === W.refusedRules && !(await row(NATE)));
  r = await make(NATE, 'FAIL-ME a coat on a rooftop');
  check('TK. ... didn\'t come back: Nate\'s line, and the free picture isn\'t used', r.status === 502 && (await r.json()).error === W.failed && !(await row(NATE)));
  // A newer published sheet of Lord Ephelion (another look) must never become the free picture's reference.
  {
    const [s2] = await sql`insert into studio.elements (work_id, element_type, created_by_fid, entity_id, status) values ('snowmoon', 'design', ${GARANCE}, ${eph.id}, 'published') returning id`;
    await sql`insert into studio.element_versions (element_id, version_no, body, created_at) values (${s2.id}, 1, ${sql.json({ title: 'Lord Ephelion, older look', text: 'x', samples: [], views: { front: { url: url('other.jpg'), sha256: sha(pics['other.jpg']) } }, by_name: 'garance', by_name_source: 'farcaster' } as never)}, now() + interval '1 hour')`;
  }
  r = await make(NATE, 'A grey overcoat, on a windy rooftop at night');
  const made = (await r.json()) as { image: string; ticket: string; sha256: string; recipe: { reference: { versionId: string } } };
  check('TK. ... made: recorded for good with its sha256, the pinned sheet "Lord Ephelion, on camera" as the reference (not a newer sheet of him), the picture and its record back to the device', r.status === 200 && (await row(NATE))?.picture_sha256 === made.sha256 && made.recipe.reference.versionId === FREE_SCENE_SHEET && String(sheetV.id) === FREE_SCENE_SHEET && /^data:image\//.test(made.image));
  {
    const { EMBLEM, emblemBytes } = await import(path.join(ROOT, 'src/lib/voice/free-scene.ts'));
    const rec = made.recipe as unknown as { prompt: string; emblem?: { sha256: string; by: string; croppedFrom: string } };
    check('TK. ... the Arctic Empire\'s emblem (@garance\'s, cropped from ge-podium-close) is its second reference: read and checked, named in the prompt and the recipe', emblemBytes() !== null && rec.emblem?.sha256 === EMBLEM.sha256 && rec.emblem?.by === '@garance' && rec.emblem?.croppedFrom === '4fb6bf5d-ee5a-45d2-b3b3-aee6113e2a0f' && /second reference picture is the Arctic Empire's emblem/.test(rec.prompt), JSON.stringify(rec.emblem));
    const cfg = readFileSync(path.join(ROOT, 'next.config.ts'), 'utf8');
    check('TK. ... and the emblem is shipped with the free picture\'s route (outputFileTracingIncludes)', /'\/api\/voice\/scene': \['\.\/content\/ephelion\/\*\*'\]/.test(cfg));
  }
  r = await make(NATE, 'Another coat');
  check('TK. ... a second one: "You\'ve made your free picture." (Nate\'s line)', r.status === 409 && (await r.json()).error === W.used);
  const both = await Promise.all([make(GARANCE, 'A coat at dawn'), make(GARANCE, 'A coat at dusk')]);
  check('TK. ... two clicks at once make one picture: the other is refused', both.map((x) => x.status).sort().join(',') === '200,409' && (await row(GARANCE))?.made_at !== null);
  const d4 = await draft(NATE, 'last-five-years-v3');
  r = await enter(NATE, d4, { source: 'own-scene', ticket: made.ticket, image: made.image.replace('A', 'B') });
  check('TK. a free picture whose bytes aren\'t the one made is refused', r.status === 400);
  r = await enter(NATE, d4, { source: 'own-scene', ticket: made.ticket, image: made.image });
  j = await r.json();
  const t4 = String(j.id);
  check('TK. ... the free picture they made goes into the take, with its description in the recipe', r.status === 200 && (await pubOf(t4)).picture.source === 'own-scene' && (await pubOf(t4)).picture.sha256 === made.sha256);

  // The cards: one take a person a speech, newest first.
  const d5 = await draft(GARANCE, 'natural-way-v2');
  await enter(GARANCE, d5, { source: 'set', id: 'crowd-wide' });
  const st = (await (await statusRoute.GET(as(NATE))).json()) as { takes: Record<string, { id: string; performer: string | null }[]> };
  check('TK. the cards: each speech\'s live takes, at most one a person, newest first', st.takes['doing-fine-v2']?.length === 1 && st.takes['doing-fine-v2'][0].id === t2 && st.takes['natural-way-v2']?.length === 2 && st.takes['natural-way-v2'][0].id !== t3, JSON.stringify(st.takes));

  // Report and hide, with the picture.
  r = await report.POST(as(GARANCE, { method: 'POST', body: JSON.stringify({ reason: 'spam' }) }), { params: Promise.resolve({ id: t3 }) });
  check('TK. a take can be reported (#225\'s report, extended to takes)', r.status === 200);
  const d6 = await draft(GARANCE, 'doing-fine-v2');
  const t6 = String(((await (await enter(GARANCE, d6, { source: 'own', id: setPic.version })).json()) as { id: string }).id);
  const before = (await pubOf(t6)).files as { key: string }[];
  await hideReachesTakes(sql, ownPic.element, NATE, 'moderator', moderationDeps());
  await hideReachesTakes(sql, setPic.element, NATE, 'moderator', moderationDeps());
  check('TK. hiding a picture hides the takes that copied it, and moves their files to the private bucket', (await pubOf(t3)).hidden_at !== null && (await pubOf(t6)).hidden_at !== null && before.every((f) => !existsSync(path.join(STORE, 'public', f.key)) && existsSync(path.join(STORE, 'voice-hidden', f.key))));
  await unhideReachesTakes(sql, setPic.element, NATE, 'moderator', moderationDeps());
  await unhideReachesTakes(sql, ownPic.element, NATE, 'moderator', moderationDeps());
  check('TK. unhiding the picture brings back the take hidden only because of it, files back; the one with its own report stays hidden', (await pubOf(t6)).hidden_at === null && before.every((f) => existsSync(path.join(STORE, 'public', f.key))) && (await pubOf(t3)).hidden_at !== null);

  // TH. Takes follow the picture (the follow-up to #255, 2026-11-27): a maker's own hide and unhide, and a moderator's
  // image unhide (0057_takes_hide_owner.sql; src/lib/images/unhide.ts).
  {
    const { unhideImage } = await import(path.join(ROOT, 'src/lib/images/unhide.ts'));
    const { keyFor } = await import(path.join(ROOT, 'src/lib/images/store.ts'));
    // NATE's take of the book's speech with GARANCE's picture (the approved one, by its version), and t6 (GARANCE's own
    // take with it) reported for itself.
    const d7 = await draft(NATE, 'ephelion-c13-b64');
    const t7 = String(((await (await enter(NATE, d7, { source: 'set', id: SET0.id })).json()) as { id: string }).id);
    await report.POST(as(NATE, { method: 'POST', body: JSON.stringify({ reason: 'spam' }) }), { params: Promise.resolve({ id: t6 }) });
    // The refusal is a Postgres error on the one shared PGlite session; expectRefusal settles the connection after it
    // (scripts/lib/pglite-refusal.ts; before #262 the check read an empty answer here, 2026-11-28).
    const { refused } = await expectRefusal(sql, () => hideReachesTakes(sql, setPic.element, NATE, 'author', moderationDeps()));
    check('TH. someone who didn\'t make the picture can\'t hide its takes as its maker', refused && (await pubOf(t7))?.hidden_at === null);
    const t7files = (await pubOf(t7)).files as { key: string }[];
    await hideReachesTakes(sql, setPic.element, GARANCE, 'author', moderationDeps());
    check('TH. the maker\'s own hide hides every take that copied the picture, another person\'s too, files to the private bucket',
      (await pubOf(t7)).hidden_at !== null && (await pubOf(t6)).hidden_at !== null && t7files.every((f) => !existsSync(path.join(STORE, 'public', f.key)) && existsSync(path.join(STORE, 'voice-hidden', f.key))));
    const [log] = await sql`select role, by_fid::int as by from studio.voice_publication_log where publication_id = ${t7} and step = 'hidden' order by at desc limit 1`;
    check('TH. ... logged as the author\'s, with their number', log?.role === 'author' && log?.by === GARANCE, JSON.stringify(log));
    await unhideReachesTakes(sql, setPic.element, GARANCE, 'author', moderationDeps());
    check('TH. the maker\'s unhide brings back the take hidden only because of it, files back; the one with its own report stays hidden',
      (await pubOf(t7)).hidden_at === null && t7files.every((f) => existsSync(path.join(STORE, 'public', f.key))) && (await pubOf(t6)).hidden_at !== null);
    // A moderator's image unhide: the picture hidden by a moderator (and its takes with it), then put back byte for byte.
    await sql`update studio.elements set status = 'hidden' where id = ${setPic.element}`;
    await sql`insert into studio.removal_log ${sql({ element_id: setPic.element, step: 'hidden', by_fid: NATE, role: 'moderator' })}`;
    await hideReachesTakes(sql, setPic.element, NATE, 'moderator', moderationDeps());
    const el = { elementId: setPic.element, type: 'image' as const, status: 'hidden', byFid: GARANCE, files: [sha(pics['set.jpg'])] };
    const restored: string[] = [];
    const wrong = await unhideImage(sql, el, NATE, { getPrivate: async () => Buffer.from('not the picture'), restorePublic: async (x: string) => void restored.push(x) });
    check('TH. a moderator\'s unhide refuses a kept copy that isn\'t the published picture, and changes nothing',
      !wrong.ok && wrong.status === 409 && restored.length === 0 && (await sql`select status from studio.elements where id = ${setPic.element}`)[0].status === 'hidden' && (await pubOf(t7)).hidden_at !== null);
    const seen: string[] = [];
    const ok = await unhideImage(sql, el, NATE, { getPrivate: async (k: string) => (seen.push(k), pics['set.jpg']), restorePublic: async (x: string) => void restored.push(x) });
    check('TH. a moderator\'s unhide puts the picture back byte for byte, publishes it again, and brings back the take hidden only because of it',
      ok.ok && seen[0] === keyFor(sha(pics['set.jpg'])) && restored[0] === sha(pics['set.jpg']) && (await sql`select status from studio.elements where id = ${setPic.element}`)[0].status === 'published' && (await pubOf(t7)).hidden_at === null && (await pubOf(t6)).hidden_at !== null);
    const [ul] = await sql`select role from studio.removal_log where element_id = ${setPic.element} and step = 'unhidden' order by at desc limit 1`;
    check('TH. ... logged as the moderator\'s unhide', ul?.role === 'moderator');
    // A maker's own hide is theirs to undo: a moderator can't unhide it.
    await sql`update studio.elements set status = 'hidden' where id = ${ownPic.element}`;
    await sql`insert into studio.removal_log ${sql({ element_id: ownPic.element, step: 'hidden', by_fid: NATE, role: 'author' })}`;
    const own = await unhideImage(sql, { elementId: ownPic.element, type: 'image', status: 'hidden', byFid: NATE, files: [sha(pics['own.jpg'])] }, GARANCE, { getPrivate: async () => pics['own.jpg'], restorePublic: async () => undefined });
    check('TH. a moderator can\'t unhide a picture its maker hid', !own.ok && own.status === 403 && (await sql`select status from studio.elements where id = ${ownPic.element}`)[0].status === 'hidden');
    await sql`update studio.elements set status = 'published' where id = ${ownPic.element}`;
    await sql`insert into studio.removal_log ${sql({ element_id: ownPic.element, step: 'unhidden', by_fid: NATE, role: 'author' })}`;
    // The code: the image's own Hide reaches the takes; /moderate offers Unhide for a picture, for moderators only.
    const { readFileSync } = await import('node:fs');
    const hideRoute = readFileSync(path.join(ROOT, 'src/app/api/images/[id]/hide/route.ts'), 'utf8');
    const modRoute = readFileSync(path.join(ROOT, 'src/app/api/moderate/route.ts'), 'utf8');
    check('TH. the image\'s own Hide and Unhide reach the takes, as its maker', /hideReachesTakes\(sql, el\.elementId, fid, 'author'\)/.test(hideRoute) && /unhideReachesTakes\(sql, el\.elementId, fid, 'author'\)/.test(hideRoute));
    check('TH. /moderate\'s image Unhide is for moderators only and goes through unhideImage', /if \(!MODERATOR_FIDS\.includes\(fid\)\) return NextResponse\.json\(\{ error: 'Moderators only' \}, \{ status: 403 \}\);[\s\S]*action === 'unhide'\) \{[\s\S]*unhideImage\(sql, el, fid\)/.test(modRoute));
  }

  // Take-down.
  r = await take.DELETE(as(GARANCE, { method: 'DELETE' }), { params: Promise.resolve({ id: t2 }) });
  check('TK. someone else can\'t take a take down', r.status === 404 && (await pubOf(t2)).taken_down_at === null);
  const files2 = (await pubOf(t2)).files as { key: string }[];
  r = await take.DELETE(as(NATE, { method: 'DELETE' }), { params: Promise.resolve({ id: t2 }) });
  check('TK. its performer takes it down: its files go, and its draft is a draft again', r.status === 200 && (await pubOf(t2)).taken_down_at !== null && files2.every((f) => !existsSync(path.join(STORE, 'public', f.key))) && (await sql`select published_at from studio.voice_drafts where id = ${d2}`)[0].published_at === null);

  // The code: the free picture counts in the free daily budget; Nate's lines on screen; the description box labelled.
  const fs = await import('node:fs');
  const free = fs.readFileSync(path.join(ROOT, 'src/lib/voice/free-scene.ts'), 'utf8');
  const entry = fs.readFileSync(path.join(ROOT, 'src/components/ephelion-entry.tsx'), 'utf8');
  check('TK. the free picture is paid in the scene pool, GPT Image only', /reserveUsd: worst, pool: 'scene' \}/.test(free) && /export const GPT_IMAGE = 'gpt-image-2\.5-sunburst'/.test(free));
  // Nate, 2026-11-27: only the site's free daily image budget, never the person's own daily count.
  const L = await import(path.join(ROOT, 'src/lib/images/limits.ts'));
  const { imagesDailySpendCapUsd } = await import(path.join(ROOT, 'src/lib/config.ts'));
  const freeToday = async () => Number((await sql`select coalesce(sum(cost_usd), 0)::float8 usd from studio.image_costs where day = (now() at time zone 'utc')::date and funded = 'free'`)[0].usd);
  const sceneSpend = (usd: number) => ({ model: { id: 'gpt-image-2.5-sunburst', host: 'ai-gateway.vercel.sh' }, reserveUsd: usd, pool: 'scene' as const });
  const someone = 424242;
  const leftBefore = await L.generationsLeft(sql, someone);
  const asksBefore = (await sql`select count(*)::int n from studio.image_asks where fid = ${someone}`)[0].n;
  const usdBefore = await freeToday();
  const res = await L.reserve(sql, someone, sceneSpend(0.25));
  check('TK. the free picture counts in the site\'s free daily budget (funded free, reserved)', res.ok && Math.abs((await freeToday()) - usdBefore - 0.25) < 1e-9);
  check('TK. ... and not in the person\'s own daily count', (await L.generationsLeft(sql, someone)) === leftBefore && (await sql`select count(*)::int n from studio.image_asks where fid = ${someone}`)[0].n === asksBefore, `${leftBefore}`);
  await L.settle(sql, {}, sceneSpend(0.25), 'free');
  for (let i = 0; i < leftBefore; i++) await sql`insert into studio.image_asks (fid) values (${someone})`;
  check('TK. ... someone who has used today\'s free pictures still gets it', (await L.generationsLeft(sql, someone)) === 0 && (await L.reserve(sql, someone, sceneSpend(0.25))).ok);
  await L.settle(sql, {}, sceneSpend(0.25), 'free');
  const over = await L.reserve(sql, someone, sceneSpend(imagesDailySpendCapUsd() + 1));
  check('TK. ... refused when the site\'s free daily budget would be passed', !over.ok && over.refusal === 'spend' && Math.abs((await freeToday()) - usdBefore) < 1e-9);
  check('TK. the entry step shows Nate\'s lines and the description box shows the publication line (PublishedTextField: the description is sent to make the picture and published in the take\'s recipe)', /W\.underButton/.test(entry) && /W\.used/.test(entry) && /<PublishedTextField id="er-scene"/.test(entry) && !/LocalTextField/.test(entry) && W.underButton === 'One free picture per account. If it’s refused or doesn’t come back, it isn’t used. If it comes out differently than you hoped, it is.');
  // Privacy §3 (Nate, 2026-11-27): the free picture is kept on the device until it's entered or removed, and says so.
  const legal = fs.readFileSync(path.join(ROOT, 'src/lib/legal.ts'), 'utf8');
  check('TK. Privacy §3 lists the free picture kept on the device, until it is entered or removed', legal.includes('the picture of your own scene for the Ephelion challenge, with its signed record, until you enter it or remove it'));
  check('TK. the entry step says "Kept on this device only until you enter it." under the picture, and can remove it (picture and record)', W.keptHere === 'Kept on this device only until you enter it.' && /W\.keptHere/.test(entry) && /const removeScene = async/.test(entry) && /removeTake\(fid, SCENE_SLOT\)[\s\S]{0,120}localStorage\.removeItem\(ticketKey\(fid\)\)/.test(entry.slice(entry.indexOf('const removeScene'))));
  // The admins' reset (Nate, 2026-11-27): admins only, on the server; the person can make one again; logged.
  const reset = settlingRoutes(sql, await import(path.join(ROOT, 'src/app/api/voice/free-scene-reset/route.ts')));
  const resetAs = (fid: number | null, person: unknown) => reset.POST(as(fid, { method: 'POST', body: JSON.stringify({ person }) }));
  r = await resetAs(STRANGER, String(NATE));
  check('TK. reset: someone who isn\'t an admin gets a 404, and nothing is reset', r.status === 404 && (await row(NATE))?.made_at != null);
  r = await resetAs(null, String(NATE));
  check('TK. ... signed out: 401', r.status === 401);
  r = await resetAs(NATE, '0');
  const r2 = await resetAs(NATE, '12a');
  check('TK. ... a number that isn\'t a person is refused', r.status === 400 && r2.status === 400);
  r = await resetAs(NATE, String(NATE));
  check('TK. ... an admin resets a made free picture: the row goes, logged with who and when', r.status === 200 && (await r.json()).done === 'reset' && !(await row(NATE)) && (await sql`select count(*)::int n from studio.ephelion_scene_resets where person = ${NATE} and by_fid = ${NATE} and was_made and at > now() - interval '1 minute'`)[0].n === 1);
  r = await make(NATE, 'A dark coat, in a hall of mirrors');
  check('TK. ... and they can make one again', r.status === 200 && (await row(NATE))?.made_at != null);
  r = await resetAs(NATE, String(STRANGER));
  check('TK. ... nothing to reset: said so, nothing logged', r.status === 200 && (await r.json()).done === 'nothing' && (await sql`select count(*)::int n from studio.ephelion_scene_resets where person = ${STRANGER}`)[0].n === 0);
}
