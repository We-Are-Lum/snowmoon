/**
 * Part B (Nate, 2026-12-10): the simplest storyboard experiment, setting pictures to the words. One take per speech,
 * chosen by the team; Ephelion's look fixed; three ready scenes, each with a ready library of shots of him, and cutaways
 * per speech shared by all three. A person drags shots onto the take, moves and swaps them, sets when each starts and
 * ends, and plays it through. No cuts forced to sentence ends.
 *
 * This file: the config (which takes, which library pictures) and the pure rules for placing shots, shared by the page
 * and the server. A board is the cuts (seconds) and one placement between each pair of cuts, each naming a library
 * picture; a placement runs until the next one starts, so there are no gaps.
 *
 * The library's new pictures are kept private (the private bucket, key `voice-library/part-b/<id>-<sha256>.jpg`) and
 * served only to the people Part B is open to, until Nate publishes them. The three study pictures already published
 * are read from the public picture host. Made with GPT Image 2.5 Sunburst (OpenAI, closed model); recipes in
 * adaptations/ephelion/part-b-libraries/. Shot words: Nate's approved list (2026-12-10). The study's shots are v2 (2026-12-11): the same younger Ephelion as the ready scenes. Coding agent (Claude, Anthropic).
 */

export type LibraryPicture = {
  id: string;
  /** The label on its tile (DRAFT wording, for Nate's reread). */
  label: string;
  kind: 'him' | 'cutaway';
  /** Where its bytes are: a published picture's public address, or the private bucket's key (with its sha256). */
  src: { public: string } | { key: string; sha256: string };
};
export type PartBScene = { id: string; title: string; pictures: LibraryPicture[] };
export type PartBTake = { speechId: string; publicationId: string };

const priv = (id: string, sha256: string): LibraryPicture['src'] => ({ key: `voice-library/part-b/${id}-${sha256}.jpg`, sha256 });
const pub = (hex: string): LibraryPicture['src'] => ({ public: `https://pictures.snowmoon.party/images/readers/${hex}.jpg` });

export const PART_B = {
  /** The team's chosen take per speech (Nate, 2026-12-10). Only Nate's own so far, so no performer's yes is needed. */
  takes: [{ speechId: 'natural-way-v2', publicationId: '9e5f7952-c825-4945-bd75-cc1017c57677' }] as readonly PartBTake[],
  /** The study first (Nate: "one scene first"); the commercial and the speech follow once he has tried it. */
  scenes: [
    {
      id: 'study',
      title: 'In his study',
      pictures: [
        { id: 'study-wide', label: 'Wide', kind: 'him', src: pub('e88a11cd3b74084e39c9825c095c930c') },
        { id: 'study-medium', label: 'Medium', kind: 'him', src: pub('3bd1688e62cf6433c763e84955e0d791') },
        { id: 'study-close', label: 'Close-up', kind: 'him', src: pub('b2a641ab16acd023b13b6a575903ec86') },
        { id: 'study-ecu', label: 'Extreme close-up', kind: 'him', src: priv('study-ecu', '6deb6116d17f6634c688c8e8c8eeafa1b7a29f2f376eee9e1e8abfa226678e50') },
        { id: 'study-eyes', label: 'Eyes', kind: 'him', src: priv('study-eyes', 'e82fcb137e85941b176b026aa701ed71f0275b9650a286d102218dbb14046f51') },
        { id: 'study-mouth', label: 'Mouth', kind: 'him', src: priv('study-mouth', '9814c6167e700dcab00bae4a2e76c21470a082aa35e8a6d820e01531ca100ec5') },
        { id: 'study-profile-medium', label: 'Profile, medium', kind: 'him', src: priv('study-profile-medium', '07881e1a68b05ac0ba6c1ffdef47e14f3677d3461d2fefe64f9a4c5f3c27fcac') },
        { id: 'study-profile-close', label: 'Profile, close-up', kind: 'him', src: priv('study-profile-close', '200eee59e62f1643c584b4e69e81f694428ddd38ab144b35adbe802ea821e77f') },
        { id: 'study-34-left-medium', label: 'From his left, medium', kind: 'him', src: priv('study-34-left-medium', 'eaeb0a692299144820dc35f7fe60eb364d447de52342052e2923afc9abc99704') },
        { id: 'study-34-right-close', label: 'From his right, close-up', kind: 'him', src: priv('study-34-right-close', '0d8dd9501c72d0021ea437aa0839a5ce00c96fa4e71ed8d1180f9f9ed43a0adc') },
        { id: 'study-low', label: 'Low angle', kind: 'him', src: priv('study-low', 'b6191a9f73447eae62f29f7bfca8144bdc24ce278ba66d386588fde99c8feefc') },
        { id: 'study-high', label: 'High angle', kind: 'him', src: priv('study-high', '2158f4a9b3310c923148e04e0c7556022b569e774796bcdc470ebbd0e69bba42') },
      ],
    },
  ] as readonly PartBScene[],
  /** Cutaways per speech, shared by every scene (Nate, 2026-12-10). */
  cutaways: {
    'natural-way-v2': [
      { id: 'cut-natural-way-dishes', label: 'Neighbours bring food', kind: 'cutaway', src: priv('cut-natural-way-dishes', '3cdd2522ed1f68b653c3733e6c3027484df5f87bf2919e652871800cb5034290') },
      { id: 'cut-natural-way-table', label: 'The untouched table', kind: 'cutaway', src: priv('cut-natural-way-table', 'b6fc792336c6e0f973ac3c9054fbd25d6a2d24b449b6a077be38825da16fed0d') },
      { id: 'cut-natural-way-clinic', label: 'A clinic in the north', kind: 'cutaway', src: priv('cut-natural-way-clinic', 'f59123c707abcee7be30bb173b500102738ee49acfa99d7dfd5f5f9f4153ad9b') },
    ],
  } as Readonly<Record<string, readonly LibraryPicture[]>>,
  /**
   * Entering a saved board (studio.part_b_entries, supabase/migrations/NEXT_part_b_entries.sql): off on the site until
   * Nate has applied that migration; the local tests turn it on with the voice test switch.
   */
  entries: false,
  /** At most this many shots on one board. */
  maxShots: 40,
  /** No shot shorter than this (seconds), as the board's drag allows. */
  minShot: 0.3,
} as const;

export const partBTake = (speechId: string) => PART_B.takes.find((t) => t.speechId === speechId) ?? null;
export const partBScene = (id: string) => PART_B.scenes.find((s) => s.id === id) ?? null;
/** The pictures a board on this speech, in this scene, may use: the scene's shots of him, then the speech's cutaways. */
export const libraryFor = (sceneId: string, speechId: string): LibraryPicture[] => [...(partBScene(sceneId)?.pictures ?? []), ...(PART_B.cutaways[speechId] ?? [])];
export const libraryPicture = (id: string) => [...PART_B.scenes.flatMap((s) => s.pictures), ...Object.values(PART_B.cutaways).flat()].find((p) => p.id === id) ?? null;

export type Placement = { key: string; pick: string; start: number; end: number };
const round = (x: number) => Math.round(x * 100) / 100;

/** The placements between the cuts, each keeping the pick of the previous placement it overlaps most (keys stay). */
export function placementsFromCuts(seconds: number, cuts: number[], previous: Placement[], fallbackPick: string): Placement[] {
  const edges = [0, ...[...new Set(cuts.map(round))].filter((c) => c > 0 && c < seconds).sort((a, b) => a - b), round(seconds)];
  const used = new Set<string>();
  const out: Placement[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const [start, end] = [edges[i], edges[i + 1]];
    let best: Placement | null = null;
    let most = 0;
    for (const p of previous) {
      if (used.has(p.key)) continue;
      const o = Math.min(end, p.end) - Math.max(start, p.start);
      if (o > most) [best, most] = [p, o];
    }
    if (best && most >= (end - start) / 2) {
      used.add(best.key);
      out.push({ key: best.key, pick: best.pick, start, end });
    } else out.push({ key: newKey(out.map((x) => x.key).concat(previous.map((x) => x.key))), pick: out[out.length - 1]?.pick ?? fallbackPick, start, end });
  }
  return out;
}

/** A short key no other placement has. */
export function newKey(taken: string[]): string {
  for (let n = taken.length + 1; ; n++) {
    const k = `p${n.toString(36)}`;
    if (!taken.includes(k)) return k;
  }
}

/**
 * Put a library picture on the take at a time: a new shot starts there and runs until the next one starts. Too close to
 * a cut or an end (within the shortest shot), the shot already there takes the picture instead.
 */
export function addAt(seconds: number, cuts: number[], shots: Placement[], at: number, pick: string): { cuts: number[]; shots: Placement[]; index: number } {
  const t = round(at);
  const near = t < PART_B.minShot || t > seconds - PART_B.minShot || cuts.some((c) => Math.abs(c - t) < PART_B.minShot);
  if (near || shots.length >= PART_B.maxShots) {
    const found = shots.findIndex((s) => t >= s.start - 0.001 && t < s.end);
    const j = found >= 0 ? found : shots.length - 1;
    return { cuts, shots: shots.map((s, k) => (k === j ? { ...s, pick } : s)), index: j };
  }
  const nextCuts = [...cuts, t].sort((a, b) => a - b);
  const key = newKey(shots.map((s) => s.key));
  const next: Placement[] = [];
  for (const s of shots) {
    if (t > s.start && t < s.end) next.push({ ...s, end: t }, { key, pick, start: t, end: s.end });
    else next.push(s);
  }
  return { cuts: nextCuts, shots: next, index: next.findIndex((s) => s.key === key) };
}

/** Remove shot i: the shot before it (or after it, for the first) runs on over its time. The last shot stays. */
export function removeAt(cuts: number[], shots: Placement[], i: number): { cuts: number[]; shots: Placement[] } {
  if (shots.length <= 1 || i < 0 || i >= shots.length) return { cuts, shots };
  const cut = i > 0 ? shots[i].start : shots[0].end;
  const merged = shots.flatMap((s, k) => (k === i ? [] : k === i - 1 ? [{ ...s, end: shots[i].end }] : i === 0 && k === 1 ? [{ ...s, start: 0 }] : [s]));
  return { cuts: cuts.filter((c) => Math.abs(c - cut) > 0.001), shots: merged };
}

/** Swap the pictures of two shots, each keeping its time (as Phase 2's swapShots). */
export function swapPicks(shots: Placement[], i: number, j: number): Placement[] {
  if (i === j || i < 0 || j < 0 || i >= shots.length || j >= shots.length) return shots;
  const out = shots.slice();
  out[i] = { ...shots[j], start: shots[i].start, end: shots[i].end };
  out[j] = { ...shots[i], start: shots[j].start, end: shots[j].end };
  return out;
}

/** The shot showing at a time. */
export const placementAt = (shots: Placement[], at: number) => shots.find((s) => at >= s.start && at < s.end) ?? shots[shots.length - 1] ?? null;

/**
 * A saved board as sent, checked: the cuts inside the take, at least the shortest shot apart, at most maxShots shots,
 * each shot a picture of this scene's library (or this speech's cutaways). Rebuilt from the cuts so the times match.
 */
export function checkBoard(seconds: number, sceneId: string, speechId: string, raw: { cuts?: unknown; shots?: unknown }): { cuts: number[]; shots: Placement[] } | { error: string } {
  if (!partBScene(sceneId)) return { error: 'Not a scene of Part B.' };
  const lib = new Set(libraryFor(sceneId, speechId).map((p) => p.id));
  if (!Array.isArray(raw.cuts) || !Array.isArray(raw.shots)) return { error: 'Send the cuts and the shots.' };
  const cuts = [...new Set(raw.cuts.filter((c): c is number => typeof c === 'number' && Number.isFinite(c)).map(round))].sort((a, b) => a - b);
  if (cuts.length !== raw.cuts.length || cuts.some((c, i) => c < PART_B.minShot || c > seconds - PART_B.minShot || (i > 0 && c - cuts[i - 1] < PART_B.minShot))) return { error: 'The cuts are too close together or outside the take.' };
  if (cuts.length + 1 > PART_B.maxShots) return { error: `At most ${PART_B.maxShots} shots.` };
  const given = (raw.shots as Partial<Placement>[]).filter((s) => s && typeof s.key === 'string' && /^[a-z0-9]{1,16}$/.test(s.key) && typeof s.pick === 'string');
  if (given.length !== raw.shots.length || given.some((s) => !lib.has(s.pick!))) return { error: 'A shot uses a picture that isn’t in this library.' };
  const shots = placementsFromCuts(seconds, cuts, given.map((s) => ({ key: s.key!, pick: s.pick!, start: Number(s.start) || 0, end: Number(s.end) || 0 })), [...lib][0]);
  return { cuts, shots };
}
