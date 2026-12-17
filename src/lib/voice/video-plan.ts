import { createHash } from 'node:crypto';

/**
 * The plan of a published take's or Part B storyboard's video (Nate, 2026-12-15), pure so the tests can check it: the
 * subtitles (the take's own transcribed words, in chunks of at most two short lines, each shown from its first word until
 * the next chunk starts), where the picture or the subtitle changes, and the video's address, worked out from everything
 * that goes into it, so the site can find a video without keeping a record of it.
 */
export type TimedWord = { text: string; start: number; end: number };
export type TimedSentence = { n: number; start: number; end: number };
export type VideoShot = { start: number; end: number; url: string };
export type VideoAudio = { url: string; sha256: string; part: string; replaces: [number, number] | null };
export type VideoInput = {
  kind: 'take' | 'part-b';
  /** The take's or the Part B publication's id: the video lives beside its public files. */
  id: string;
  audio: VideoAudio[];
  seconds: number;
  words: TimedWord[];
  sentences: TimedSentence[];
  shots: VideoShot[];
  /** The credit card's lines, last one the address. */
  credit: string[];
  /** The small label on every frame. */
  label: string;
};
export type Caption = { start: number; end: number; lines: string[] };

/** Bump when the video's look changes: every video then has a new address (and old ones are made again on publish). */
export const VIDEO_VERSION = 1;
/** At most this many characters on a subtitle line (two lines a chunk), so a phone shows them large. */
export const LINE = 34;

/** The subtitles: each sentence's words, in chunks of at most two lines of LINE characters, timed by their words. */
export function captionsFor(words: TimedWord[], sentences: TimedSentence[]): Caption[] {
  const out: { start: number; lastEnd: number; lines: string[] }[] = [];
  const bySentence = sentences.length
    ? sentences.map((s, i) => words.filter((w) => w.start >= s.start - 0.05 && (i === sentences.length - 1 ? true : w.start < sentences[i + 1].start - 0.05)))
    : [words];
  for (const ws of bySentence) {
    let cur: { start: number; lastEnd: number; lines: string[] } | null = null;
    for (const w of ws) {
      const t = w.text.trim();
      if (!t) continue;
      if (!cur) cur = { start: w.start, lastEnd: w.end, lines: [t] };
      else {
        const last = cur.lines[cur.lines.length - 1];
        if (`${last} ${t}`.length <= LINE) cur.lines[cur.lines.length - 1] = `${last} ${t}`;
        else if (cur.lines.length < 2) cur.lines.push(t);
        else {
          out.push(cur);
          cur = { start: w.start, lastEnd: w.end, lines: [t] };
          continue;
        }
        cur.lastEnd = w.end;
      }
    }
    if (cur) out.push(cur);
  }
  // Each chunk shows until the next starts, or, after a pause of more than 1.2 s, until 0.6 s after its last word.
  return out.map((c, i) => {
    const next = out[i + 1]?.start ?? Infinity;
    const end = next - c.lastEnd > 1.2 ? c.lastEnd + 0.6 : next === Infinity ? c.lastEnd + 0.6 : next;
    return { start: round(c.start), end: round(end), lines: c.lines };
  });
}

/** Where the picture or the subtitle changes: each span's shot and subtitle (-1 for none), joined where both stay. */
export function segmentsFor(shots: VideoShot[], captions: Caption[], seconds: number): { start: number; end: number; shot: number; caption: number }[] {
  const edges = new Set<number>([0, round(seconds)]);
  for (const s of shots) [s.start, s.end].forEach((x) => x > 0 && x < seconds && edges.add(round(x)));
  for (const c of captions) [c.start, c.end].forEach((x) => x > 0 && x < seconds && edges.add(round(x)));
  const at = [...edges].sort((a, b) => a - b);
  const out: { start: number; end: number; shot: number; caption: number }[] = [];
  for (let i = 0; i < at.length - 1; i++) {
    const [a, b] = [at[i], at[i + 1]];
    if (b - a < 0.01) continue;
    const mid = (a + b) / 2;
    let shot = shots.findIndex((s) => mid >= s.start && mid < s.end);
    if (shot < 0) shot = mid < (shots[0]?.start ?? 0) ? 0 : shots.length - 1;
    const caption = captions.findIndex((c) => mid >= c.start && mid < c.end);
    const last = out[out.length - 1];
    if (last && last.shot === shot && last.caption === caption) last.end = b;
    else out.push({ start: a, end: b, shot, caption });
  }
  return out;
}

/** The video's public key: beside the take's or the publication's files, named by a fingerprint of all that goes in. */
export function videoKey(v: VideoInput): string {
  const sum = createHash('sha256').update(JSON.stringify({ v: VIDEO_VERSION, ...v })).digest('hex');
  return `${v.kind === 'take' ? 'takes' : 'part-b'}/${v.id}/video-${sum}.mp4`;
}

const round = (x: number) => Math.round(x * 1000) / 1000;
