import 'server-only';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type postgres from 'postgres';
import { ImageResponse } from 'next/og';
import { after } from 'next/server';
import { createElement as h } from 'react';
import { captionsFor, segmentsFor, videoKey, type Caption, type VideoInput } from './video-plan';
import { VIDEO_CREDIT, VIDEO_LABEL } from './video-wording';
import { takePublication } from './takes';
import { publishedPartB } from './part-b-server';
import { PART_B } from './part-b';
import { deletePublic, headPublic, listPublic, publicUrl, putPublic } from './public-store';

type Sql = postgres.Sql;

/**
 * A published take's or Part B storyboard's video (Nate, 2026-12-15): made once, on the site's own servers (Vercel),
 * right after it is published, and kept beside its other public files until it is taken down, hidden or unpublished.
 * The pictures cut over the take as published (a take: its one picture held), 3:2 at 1536 × 1024; the take's own words
 * burned in as subtitles, timed from its transcript; a small label on every frame (as the older browser-made video's,
 * src/lib/voice/video.ts); a short credit at the end. MP4: H.264 (High, yuv420p) and AAC, faststart, as Farcaster and X
 * take it. Each frame is drawn with next/og in the site's own fonts; ffmpeg (the ffmpeg-static package's program,
 * GPL-3.0) joins the stills over the audio. Nothing is sent to any other service.
 */
const W = 1536;
const H = 1024;
const exec = promisify(execFile);
const FONT_DIR = path.join(process.cwd(), 'node_modules/@fontsource');
const font = (pkg: string, file: string) => readFileSync(path.join(FONT_DIR, pkg, 'files', file));
const ffmpeg = () => process.env.FFMPEG_PATH || path.join(process.cwd(), 'node_modules/ffmpeg-static/ffmpeg');
/** How long the credit card shows after the take (seconds). */
export const CREDIT_SECONDS = 3.5;

export type VideoDeps = { fetchBytes: (url: string) => Promise<Uint8Array> };
const fetchBytes = async (url: string) => {
  // A local test copy's public files are served by the site itself (/api/voice/public/…).
  const abs = url.startsWith('/') ? `${process.env.VOICE_TEST_BASE_URL ?? 'http://127.0.0.1:3000'}${url}` : url;
  const r = await fetch(abs, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`could not fetch ${abs}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};

const dataUrl = (bytes: Uint8Array) => `data:${bytes[0] === 0x89 ? 'image/png' : 'image/jpeg'};base64,${Buffer.from(bytes).toString('base64')}`;

async function png(node: React.ReactElement): Promise<Buffer> {
  const r = new ImageResponse(node, {
    width: W,
    height: H,
    fonts: [
      { name: 'Crimson Pro', data: font('crimson-pro', 'crimson-pro-latin-600-normal.woff'), weight: 600, style: 'normal' },
      { name: 'DM Mono', data: font('dm-mono', 'dm-mono-latin-400-normal.woff'), weight: 400, style: 'normal' },
    ],
  });
  return Buffer.from(await r.arrayBuffer());
}

/** One frame: the picture, full frame; the subtitle in a dark box near the bottom, large for a phone; the label. */
function frame(picture: string, caption: Caption | null, label: string) {
  return h('div', { style: { width: W, height: H, display: 'flex', position: 'relative', background: '#000' } },
    h('img', { src: picture, width: W, height: H, style: { position: 'absolute', left: 0, top: 0, width: W, height: H, objectFit: 'cover' } }),
    h('div', { style: { position: 'absolute', right: 20, top: 16, display: 'flex', padding: '4px 10px', borderRadius: 6, background: 'rgba(8,8,10,0.6)', color: '#f4f2ed', fontFamily: 'DM Mono', fontSize: 20 } }, label),
    caption
      ? h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: 52, display: 'flex', justifyContent: 'center' } },
          h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', maxWidth: 1420, padding: '12px 34px 18px', borderRadius: 14, background: 'rgba(8,8,10,0.76)', color: '#fff', fontFamily: 'Crimson Pro', fontWeight: 600, fontSize: 70, lineHeight: 1.16 } },
            ...caption.lines.map((l, i) => h('div', { key: i, style: { display: 'flex' } }, l))))
      : null);
}

/** The credit card: its lines centred on the site's paper colour, the address last, in the label font. */
function credit(lines: string[]) {
  return h('div', { style: { width: W, height: H, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f4f2ed', color: '#1c1c1c', gap: 26 } },
    ...lines.map((l, i) => {
      const last = i === lines.length - 1;
      return h('div', { key: i, style: { display: 'flex', fontFamily: last ? 'DM Mono' : 'Crimson Pro', fontWeight: last ? 400 : 600, fontSize: last ? 48 : 64 } }, l);
    }));
}

/** The take's audio as one track: the take with each redone sentence in place of [start, end), as the page joins it. */
async function joinedAudio(dir: string, input: VideoInput, deps: VideoDeps): Promise<string> {
  const main = input.audio.find((a) => a.part === 'take') ?? input.audio[0];
  const redos = input.audio.filter((a) => a.part === 'redo' && a.replaces).sort((a, b) => a.replaces![0] - b.replaces![0]);
  const mainFile = path.join(dir, 'take.mp3');
  writeFileSync(mainFile, await deps.fetchBytes(main.url));
  if (!redos.length) return mainFile;
  const args = ['-v', 'error', '-y', '-i', mainFile];
  const filters: string[] = [];
  const parts: string[] = [];
  let cursor = 0;
  for (const [i, r] of redos.entries()) {
    const f = path.join(dir, `redo-${i}.mp3`);
    writeFileSync(f, await deps.fetchBytes(r.url));
    args.push('-i', f);
    const [s, e] = r.replaces!;
    if (s < cursor) continue;
    filters.push(`[0:a]atrim=start=${cursor}:end=${s},asetpts=N/SR/TB,aformat=channel_layouts=mono[m${i}]`, `[${i + 1}:a]asetpts=N/SR/TB,aformat=channel_layouts=mono[r${i}]`);
    parts.push(`[m${i}]`, `[r${i}]`);
    cursor = Math.max(s, e);
  }
  filters.push(`[0:a]atrim=start=${cursor},asetpts=N/SR/TB,aformat=channel_layouts=mono[tail]`);
  parts.push('[tail]');
  filters.push(`${parts.join('')}concat=n=${parts.length}:v=0:a=1[out]`);
  const out = path.join(dir, 'joined.wav');
  await exec(ffmpeg(), [...args, '-filter_complex', filters.join(';'), '-map', '[out]', out], { maxBuffer: 16 << 20 });
  return out;
}

/** Make the video: its bytes. */
export async function makeVideo(input: VideoInput, deps: VideoDeps = { fetchBytes }): Promise<Uint8Array> {
  const dir = mkdtempSync(path.join(tmpdir(), 'video-'));
  try {
    const audio = await joinedAudio(dir, input, deps);
    const pictures = new Map<string, string>();
    for (const s of input.shots) if (!pictures.has(s.url)) pictures.set(s.url, dataUrl(await deps.fetchBytes(s.url)));
    const captions = captionsFor(input.words, input.sentences);
    const segments = segmentsFor(input.shots, captions, input.seconds);
    const drawn = new Map<string, string>();
    const list: string[] = [];
    for (const seg of segments) {
      const key = `${seg.shot}:${seg.caption}`;
      let f = drawn.get(key);
      if (!f) {
        f = path.join(dir, `f${drawn.size}.png`);
        writeFileSync(f, await png(frame(pictures.get(input.shots[seg.shot].url)!, seg.caption >= 0 ? captions[seg.caption] : null, input.label)));
        drawn.set(key, f);
      }
      list.push(`file '${f}'`, `duration ${(seg.end - seg.start).toFixed(3)}`);
    }
    const end = path.join(dir, 'credit.png');
    writeFileSync(end, await png(credit(input.credit)));
    list.push(`file '${end}'`, `duration ${CREDIT_SECONDS}`, `file '${end}'`);
    writeFileSync(path.join(dir, 'list.txt'), list.join('\n'));
    const out = path.join(dir, 'video.mp4');
    const total = input.seconds + CREDIT_SECONDS;
    await exec(ffmpeg(), [
      '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-i', audio,
      '-filter_complex', `[0:v]fps=24,scale=${W}:${H},format=yuv420p[v];[1:a]apad=whole_dur=${total.toFixed(3)}[a]`, '-map', '[v]', '-map', '[a]',
      '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '22', '-g', '240',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-t', total.toFixed(3), '-movflags', '+faststart', out,
    ], { maxBuffer: 16 << 20 });
    return new Uint8Array(readFileSync(out));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

type Timeline = { seconds: number; words: { text: string; start: number; end: number }[]; sentences: { n: number; start: number; end: number }[] };

/** A live, shown take's video plan: its picture held over its (joined) audio, its words from its draft's timeline. */
export async function takeVideoInput(sql: Sql, id: string): Promise<VideoInput | null> {
  const t = await takePublication(sql, id);
  if (!t || t.hidden) return null;
  const [d] = await sql`select d.recipe->'timeline' as timeline from studio.voice_publications p join studio.voice_drafts d on d.id = p.draft_id where p.id = ${id}`;
  const tl = (d?.timeline ?? null) as Timeline | null;
  const pic = t.files.find((f) => f.role === 'picture');
  const audio = t.files.filter((f) => f.role === 'audio').map((f) => ({ url: f.url, sha256: f.sha256, part: String(f.part ?? 'take'), replaces: (f.replaces ?? null) as [number, number] | null }));
  if (!tl || !pic || !audio.length) return null;
  const performer = (t.recipe.performer as { name?: string | null } | undefined)?.name ?? null;
  return { kind: 'take', id: t.id, audio, seconds: tl.seconds, words: tl.words, sentences: tl.sentences ?? [], shots: [{ start: 0, end: tl.seconds, url: pic.url }], credit: VIDEO_CREDIT.take(performer), label: VIDEO_LABEL };
}

/** A live Part B publication's video plan: its pictures cut as published over the team's take. */
export async function partBVideoInput(sql: Sql, id: string): Promise<VideoInput | null> {
  const p = await publishedPartB(sql, id);
  if (!p) return null;
  const take = await takePublication(sql, p.take.href.split('/').pop()!);
  if (!take || take.hidden) return null;
  const audio = take.files.filter((f) => f.role === 'audio').map((f) => ({ url: f.url, sha256: f.sha256, part: String(f.part ?? 'take'), replaces: (f.replaces ?? null) as [number, number] | null }));
  return { kind: 'part-b', id: p.id, audio, seconds: p.take.seconds, words: p.take.timeline.words, sentences: p.take.timeline.sentences, shots: p.shots.map((s) => ({ start: s.start, end: s.end, url: s.url })), credit: VIDEO_CREDIT.partB(p.name, p.take.performer), label: VIDEO_LABEL };
}

/** Its video's public address if it has been made, else null. */
export async function videoFor(input: VideoInput | null): Promise<string | null> {
  if (!input) return null;
  const key = videoKey(input);
  return (await headPublic(key)) ? publicUrl(key) : null;
}

/** Make its video if it isn't there yet (once: a video already made is never made again). */
export async function ensureVideo(input: VideoInput | null): Promise<string | null> {
  if (!input) return null;
  const key = videoKey(input);
  if (await headPublic(key)) return publicUrl(key);
  const bytes = await makeVideo(input);
  await putPublic(key, bytes);
  return publicUrl(key);
}

/** Remove every video of this take or publication (its current one and any made before a change of look). */
export async function deleteVideos(kind: 'take' | 'part-b', id: string): Promise<number> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return 0;
  const keys = (await listPublic(`${kind === 'take' ? 'takes' : 'part-b'}/${id}/video-`)).filter((k) => k.endsWith('.mp4'));
  for (const k of keys) await deletePublic(k);
  return keys.length;
}

/**
 * Run video work after the response is sent (Next's after(), so publishing isn't kept waiting); outside a request (a
 * test, a script) it simply runs. A failure is logged, never thrown: the page offers "Make the video" again.
 */
export function later(task: () => Promise<unknown>) {
  // The unit tests switch background video work off (they make one video directly); the site never sets this.
  if (process.env.VOICE_VIDEO_OFF === '1') return;
  const run = () => task().catch((e) => console.error('video', e instanceof Error ? e.message : e));
  try {
    after(run);
  } catch {
    void run();
  }
}

/** A take's or publication's live owner, or null: who may ask for its video to be made again. */
export async function videoOwner(sql: Sql, kind: 'take' | 'part-b', id: string): Promise<number | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [r] = kind === 'take'
    ? await sql`select fid from studio.voice_publications where id = ${id} and kind = 'take' and taken_down_at is null and hidden_at is null`
    : await sql`select fid from studio.part_b_publications where id = ${id} and unpublished_at is null`;
  return r ? Number(r.fid) : null;
}

/** The live Part B publications built on this take (a team's chosen take): their pages, and videos, stand on it. */
async function partBOnTake(sql: Sql, takeId: string): Promise<string[]> {
  const keys = PART_B.takes.filter((t) => t.publicationId === takeId).map((t) => t.speechId);
  if (!keys.length) return [];
  return (await sql`select id::text from studio.part_b_publications where speech_id = any(${keys}) and unpublished_at is null`).map((r) => String(r.id));
}

/** A take hidden or taken down: its video goes, and the videos of the Part B storyboards made on it. */
export async function takeGone(sql: Sql, takeId: string) {
  await deleteVideos('take', takeId).catch(() => {});
  for (const id of await partBOnTake(sql, takeId).catch(() => [] as string[])) await deleteVideos('part-b', id).catch(() => {});
}

/** A take shown again: its video, and its Part B storyboards' videos, are made again after the response. */
export function takeBack(sql: Sql, takeId: string) {
  later(async () => {
    await ensureVideo(await takeVideoInput(sql, takeId));
    for (const id of await partBOnTake(sql, takeId)) await ensureVideo(await partBVideoInput(sql, id));
  });
}
