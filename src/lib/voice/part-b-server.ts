import 'server-only';
import type postgres from 'postgres';
import { saveBoard } from './board-store';
import type { Timeline } from './board';
import { libraryFor, recipeUrl, PART_B, partBScene, partBTake, checkBoard, placementsFromCuts, type Placement } from './part-b';
import { takePublication } from './takes';
import { voiceTestOn, voiceTestPerson } from './flag';
import { NextResponse } from 'next/server';
import { getPerson } from '../auth';
import { voicePerson } from './server';

type Sql = postgres.Sql;

/**
 * Part B's server side (Nate, 2026-12-10): the team's chosen take for a speech (its public audio, its spoken sentences
 * and its timed words), and a person's own board on it, saved as versions in studio.voice_boards under the take's draft,
 * marked scene.partB so it never mixes with a Phase 2 storyboard on the same take. The take itself is never changed.
 */
export async function partBSource(sql: Sql, speechId: string) {
  const choice = partBTake(speechId);
  if (!choice) return null;
  // The local screenshots only (the voice test switch, never on Vercel; VOICE_TEST_PART_B_LATEST=1): the newest live take
  // of the speech stands in for the team's chosen one, which only exists in production.
  let publicationId = choice.publicationId;
  if (voiceTestOn() && process.env.VOICE_TEST_PART_B_LATEST === '1') {
    const [t] = await sql`select id from studio.voice_publications where kind = 'take' and speech_id = ${speechId} and taken_down_at is null order by published_at desc limit 1`;
    if (t) publicationId = String(t.id);
  }
  const p = await takePublication(sql, publicationId);
  if (!p || p.hidden || p.speechId !== speechId) return null;
  const [row] = await sql`select draft_id from studio.voice_publications where id = ${p.id}`;
  const [d] = await sql`select recipe->'timeline' as timeline from studio.voice_drafts where id = ${row.draft_id}`;
  const timeline = (d?.timeline ?? null) as Timeline | null;
  const audio = p.files.filter((f) => f.role === 'audio');
  if (!timeline || audio.length !== 1) return null;
  const r = p.recipe as { performer?: { name?: string | null }; voice?: { preset?: { name?: string } }; speech?: { title?: string }; spoken?: { sentences?: { n: number; text: string }[]; kind?: string } };
  return {
    draftId: String(row.draft_id),
    take: {
      id: p.id,
      href: `/ephelion/take/${p.id}`,
      title: r.speech?.title ?? speechId,
      performer: r.performer?.name ?? null,
      voice: r.voice?.preset?.name ?? null,
      improvised: r.spoken?.kind === 'improvised',
      audio: audio[0].url,
      sentences: (r.spoken?.sentences ?? []).map((x) => ({ n: x.n, text: x.text })),
      // The words along the strip, where the cuts snap (Nate, 2026-12-11): the take's own timed words.
      timeline: { seconds: timeline.seconds, words: timeline.words.map((w) => ({ text: w.text, start: w.start, end: w.end })), sentences: timeline.sentences },
    },
  };
}

export async function latestPartB(sql: Sql, draftId: string, fid: number) {
  const [b] = await sql`select version, cuts, shots, scene from studio.voice_boards where draft_id = ${draftId} and fid = ${fid} and scene->>'partB' is not null order by version desc limit 1`;
  return b ? { version: b.version as number, cuts: b.cuts as number[], shots: b.shots as Placement[], sceneId: String((b.scene as { partB: string }).partB) } : null;
}

/** A first board: one shot over the whole take, no picture yet, no cuts (Nate, 2026-12-11: "No shortcuts"). */
export function startingBoard(seconds: number, sceneId: string) {
  void sceneId;
  return { cuts: [] as number[], shots: placementsFromCuts(seconds, [], [], '', false) };
}

export async function savePartB(sql: Sql, fid: number, speechId: string, raw: { scene?: unknown; cuts?: unknown; shots?: unknown }) {
  const src = await partBSource(sql, speechId);
  if (!src) return { status: 404, json: { error: 'Not found' } };
  const sceneId = String(raw.scene ?? '');
  if (!partBScene(sceneId)) return { status: 400, json: { error: 'Choose a scene.' } };
  const b = checkBoard(src.take.timeline.seconds, sceneId, speechId, raw);
  if ('error' in b) return { status: 400, json: { error: b.error } };
  // shotsFromCuts' Shot type isn't Part B's: the rows keep Part B's own placements (scene.partB marks them).
  const version = await saveBoard(sql, fid, src.draftId, b.cuts, b.shots as never, null, { setting: '', kept: null, partB: sceneId } as never);
  return { status: 200, json: { version, cuts: b.cuts, shots: b.shots } };
}

export const libraryOut = (sceneId: string, speechId: string) =>
  libraryFor(sceneId, speechId).map((p) => ({ id: p.id, label: p.label, kind: p.kind, invented: p.invented === true, recipe: recipeUrl(p.id), url: 'public' in p.src ? p.src.public : `/api/voice/part-b/library/${p.id}` }));

export const scenesOut = () => PART_B.scenes.map((s) => ({ id: s.id, title: s.title, cover: libraryOut(s.id, '')[0]?.url ?? null }));

/** Whether entering is on: PART_B.entries (after the migration), or the local voice test switch. */
export const entriesOn = () => PART_B.entries || voiceTestOn();

export async function entryFor(sql: Sql, fid: number, speechId: string) {
  if (!entriesOn()) return null;
  const [e] = await sql`select board_version as version, scene, entered_at::text as at from studio.part_b_entries where fid = ${fid} and speech_id = ${speechId} and withdrawn_at is null`;
  return e ? { version: Number(e.version), scene: String(e.scene), at: String(e.at) } : null;
}

/** Enter one of this person's saved Part B board versions on this speech's take, withdrawing the one before. */
export async function enterPartB(sql: Sql, fid: number, raw: { speech?: unknown; version?: unknown }) {
  if (!entriesOn()) return { status: 403, json: { error: 'Entering isn’t open yet.' } };
  const speechId = String(raw.speech ?? '');
  const src = await partBSource(sql, speechId);
  if (!src) return { status: 404, json: { error: 'Not found' } };
  const version = Number(raw.version);
  const [b] = Number.isInteger(version) ? await sql`select scene->>'partB' as scene, shots from studio.voice_boards where draft_id = ${src.draftId} and fid = ${fid} and version = ${version} and scene->>'partB' is not null` : [];
  if (!b) return { status: 400, json: { error: 'Save the storyboard first, then enter it.' } };
  // No entering with gaps (Nate, 2026-12-11): every shot needs a picture. DRAFT wording.
  const empty = (b.shots as Placement[]).filter((s) => !s.pick).length;
  if (empty) return { status: 400, json: { error: `Every shot needs a picture before you enter: ${empty} ${empty === 1 ? 'is' : 'are'} empty.`, reason: 'empty' } };
  try {
    await sql.begin(async (tx) => {
      await tx`update studio.part_b_entries set withdrawn_at = now() where fid = ${fid} and speech_id = ${speechId} and withdrawn_at is null`;
      await tx`insert into studio.part_b_entries (fid, speech_id, scene, draft_id, board_version) values (${fid}, ${speechId}, ${String(b.scene)}, ${src.draftId}, ${version})`;
    });
  } catch (e) {
    // Two taps at once: the other one entered first (the database allows one live entry). Its entry stands.
    if ((e as { code?: string }).code !== '23505') throw e;
  }
  return { status: 200, json: { entered: await entryFor(sql, fid, speechId) } };
}

export async function withdrawPartB(sql: Sql, fid: number, speechId: string) {
  if (!entriesOn()) return { status: 403, json: { error: 'Entering isn’t open yet.' } };
  const r = await sql`update studio.part_b_entries set withdrawn_at = now() where fid = ${fid} and speech_id = ${speechId} and withdrawn_at is null returning id`;
  return r.length ? { status: 200, json: { withdrawn: true } } : { status: 404, json: { error: 'Not entered' } };
}

/** The person Part B is for: anyone signed in once PART_B.open is on; before that, whom the voice pages are open to. */
export async function partBPerson(request: Request): Promise<{ fid: number } | NextResponse> {
  if (!PART_B.open) return voicePerson(request);
  const fid = voiceTestPerson(request) ?? (await getPerson(request));
  if (fid === null) return NextResponse.json({ error: 'Sign in' }, { status: 401 });
  return { fid };
}
