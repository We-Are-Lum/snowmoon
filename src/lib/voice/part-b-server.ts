import 'server-only';
import type postgres from 'postgres';
import { saveBoard } from './board-store';
import type { Timeline } from './board';
import { libraryFor, PART_B, partBScene, partBTake, checkBoard, placementsFromCuts, type Placement } from './part-b';
import { takePublication } from './takes';

type Sql = postgres.Sql;

/**
 * Part B's server side (Nate, 2026-12-10): the team's chosen take for a speech (its public audio, its spoken sentences
 * and its timed words), and a person's own board on it, saved as versions in studio.voice_boards under the take's draft,
 * marked scene.partB so it never mixes with a Phase 2 storyboard on the same take. The take itself is never changed.
 */
export async function partBSource(sql: Sql, speechId: string) {
  const choice = partBTake(speechId);
  if (!choice) return null;
  const p = await takePublication(sql, choice.publicationId);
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
      timeline: { seconds: timeline.seconds, words: timeline.words.map((w) => ({ start: w.start, end: w.end })), sentences: timeline.sentences },
    },
  };
}

export async function latestPartB(sql: Sql, draftId: string, fid: number) {
  const [b] = await sql`select version, cuts, shots, scene from studio.voice_boards where draft_id = ${draftId} and fid = ${fid} and scene->>'partB' is not null order by version desc limit 1`;
  return b ? { version: b.version as number, cuts: b.cuts as number[], shots: b.shots as Placement[], sceneId: String((b.scene as { partB: string }).partB) } : null;
}

/** A first board: the whole take on the scene's first picture (its wide). */
export function startingBoard(seconds: number, sceneId: string) {
  const first = partBScene(sceneId)?.pictures[0]?.id ?? '';
  return { cuts: [] as number[], shots: placementsFromCuts(seconds, [], [], first) };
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
  libraryFor(sceneId, speechId).map((p) => ({ id: p.id, label: p.label, kind: p.kind, url: 'public' in p.src ? p.src.public : `/api/voice/part-b/library/${p.id}` }));

export const scenesOut = () => PART_B.scenes.map((s) => ({ id: s.id, title: s.title, cover: libraryOut(s.id, '')[0]?.url ?? null }));
