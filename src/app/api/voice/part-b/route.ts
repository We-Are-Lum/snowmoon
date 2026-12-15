import { NextResponse } from 'next/server';
import { db } from '~/lib/db';
import { noStore } from '~/lib/voice/server';
import { PART_B, partBScene } from '~/lib/voice/part-b';
import { entriesOn, entryFor, latestPartB, libraryOut, partBSource, publicationFor, publishingOn, savePartB, scenesOut, startingBoard, partBPerson } from '~/lib/voice/part-b-server';
import { speechById } from '~/lib/voice/speech';
import { PART_B_CHOICE } from '~/lib/voice/part-b-words';

/**
 * Part B (Nate, 2026-12-10, DRAFT): set the library's pictures to a chosen take. Open to whom the voice pages are open
 * (admins and testers while VOICE.open is off). GET: the chosen takes; with ?speech=<id>, that take (public audio, its
 * spoken sentences, its timed words), the scenes, the library for ?scene= (or the saved board's scene, or the first),
 * and this person's latest saved board (or a first one: the whole take on the scene's wide). POST {speech, scene, cuts,
 * shots}: save a new version.
 */
export async function GET(request: Request) {
  const who = await partBPerson(request);
  if (who instanceof NextResponse) return who;
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  const q = new URL(request.url).searchParams;
  const speechId = q.get('speech');
  // The Speech step (Nate, 2026-12-12): each chosen take with its title, its audio for a short listen, its length and
  // performer; the Setting step's scenes with their covers.
  if (!speechId) {
    const takes = await Promise.all(PART_B.takes.map(async (t) => {
      const src = await partBSource(sql, t.speechId).catch(() => null);
      // The card's line (Nate, 2026-12-12): the speech's own opening sentence, word for word from its text.
      const speech = speechById(t.speechId);
      if (t.line === 'transcript' && src) {
        // Part A's winner (2026-12-15): its take's own title, and its transcript's first sentence that isn't the title.
        const plain = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        const line = src.take.sentences.find((x) => plain(x.text) !== plain(src.take.title))?.text ?? null;
        return { speechId: t.speechId, title: src.take.title, line, audio: src.take.audio, credit: t.winner && src.take.performer ? PART_B_CHOICE.winner(src.take.performer) : null };
      }
      return { speechId: t.speechId, title: speech?.title ?? t.speechId, line: speech?.sentences[0]?.text ?? null, audio: src?.take.audio ?? null };
    }));
    return NextResponse.json({ takes: takes.filter((t) => t.audio), scenes: scenesOut() }, { headers: noStore });
  }
  const src = await partBSource(sql, speechId);
  if (!src) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const saved = await latestPartB(sql, src.draftId, who.fid);
  const asked = q.get('scene');
  const sceneId = asked && partBScene(asked) ? asked : (saved?.sceneId ?? PART_B.scenes[0].id);
  const board = saved && saved.sceneId === sceneId ? saved : { version: 0, ...startingBoard(src.take.timeline.seconds, sceneId) };
  return NextResponse.json({ speechId, take: src.take, scenes: scenesOut(), scene: sceneId, library: libraryOut(sceneId, speechId), board, entries: entriesOn() && !publishingOn(), entered: await entryFor(sql, who.fid, speechId), publishing: publishingOn(), published: await publicationFor(sql, who.fid, speechId), limits: { maxShots: PART_B.maxShots, minShot: PART_B.minShot } }, { headers: noStore });
}

export async function POST(request: Request) {
  const who = await partBPerson(request);
  if (who instanceof NextResponse) return who;
  const sql = db();
  if (!sql) return NextResponse.json({ error: 'Not available right now' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { speech?: unknown; scene?: unknown; cuts?: unknown; shots?: unknown };
  const r = await savePartB(sql, who.fid, String(body.speech ?? ''), body);
  return NextResponse.json(r.json, { status: r.status, headers: noStore });
}
