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
  /** This edition's invention, not the book's (Nate, 2026-12-11: W2, the north, is labelled Invented). */
  invented?: true;
  /** Where its bytes are: a published picture's public address, or the private bucket's key (with its sha256). */
  src: { public: string } | { key: string; sha256: string };
};
export type PartBScene = { id: string; title: string; pictures: LibraryPicture[] };
/**
 * A Part B choice: `speechId` is the choice's own key (boards, publications and entries are kept per person per key), the
 * take's publication, and, for a choice that isn't one of the speeches as Part B offers them (Part A's winning take,
 * 2026-12-15), `speech`: the speech its take was recorded on, and `line: 'transcript'`: its card's line is its own
 * transcript's opening sentence (the first that isn't its title), not the speech's text.
 */
export type PartBTake = { speechId: string; publicationId: string; speech?: string; line?: 'transcript'; winner?: true };

const priv = (id: string, sha256: string): LibraryPicture['src'] => ({ key: `voice-library/part-b/${id}-${sha256}.jpg`, sha256 });
/**
 * Published by Nate on 2026-12-11 ("Option 3: publish the library now"): the library's pictures at a permanent public
 * address on the media host, each checked against its sha256 when published. The private key form (priv) stays for a
 * later library kept private until it is published.
 */
const lib = (id: string, sha256: string): LibraryPicture['src'] => ({ public: `https://media.snowmoon.party/library/part-b/${id}-${sha256}.jpg` });
/** Each library picture's recipe, as made (prompt, references, model, cost): the file in the public repository. */
const VERSIONS: Record<string, string> = { 'study-ecu': 'v2', 'study-profile-medium': 'v2', 'study-profile-close': 'v2', 'study-34-left-medium': 'v2', 'study-34-right-close': 'v2', 'study-low': 'v2', 'study-high': 'v2', 'study-eyes': 'v2', 'study-mouth': 'v2', 'commercial-wide': 'v1', 'commercial-ecu': 'v1', 'commercial-profile-medium': 'v2', 'commercial-profile-close': 'v2', 'commercial-34-left-medium': 'v1', 'commercial-34-right-close': 'v1', 'commercial-low': 'v1', 'commercial-high': 'v1', 'commercial-eyes': 'v1', 'commercial-mouth': 'v1', 'cut-natural-way-dishes': 'v4', 'cut-natural-way-table': 'v2', 'cut-natural-way-clinic': 'v5', 'cut-natural-way-north': 'v4' , 'cut-doing-fine-friend': 'v2', 'cut-doing-fine-desk': 'v2', 'cut-doing-fine-winner': 'v2', 'cut-last-five-years-tower': 'v2', 'cut-last-five-years-rocket': 'v2', 'cut-last-five-years-gardens': 'v2', 'cut-last-five-years-build': 'v1' , 'crowd-wide': 'v3', 'crowd-medium': 'v3', 'crowd-close': 'v1', 'crowd-ecu': 'v1', 'crowd-profile-medium': 'v4', 'crowd-profile-close': 'v2', 'crowd-34-left-medium': 'v3', 'crowd-34-right-close': 'v2', 'crowd-low': 'v3', 'crowd-high': 'v3', 'crowd-eyes': 'v1', 'crowd-mouth': 'v1' };
export const recipeUrl = (id: string): string | null => {
  const ready: Record<string, string> = { 'study-wide': 'ede704e0-9d1e-44bc-b51b-fbb78740cae7', 'study-medium': '6e971900-b014-4a3b-9d3b-91a4609f4935', 'study-close': '4c6ef8cf-4322-4447-9edf-e8e557d0f33c', 'commercial-medium': '0c840caa-c9ae-488d-aebd-f8b31624e027', 'commercial-close': '7e62ff23-f601-42a4-a3c6-fd0ccae18761' };
  if (ready[id]) return `/image/${ready[id]}`;
  return VERSIONS[id] ? `https://github.com/We-Are-Lum/snowmoon/blob/main/adaptations/ephelion/part-b-libraries/recipes/${id}-${VERSIONS[id]}.recipe.json` : null;
};
const pub = (hex: string): LibraryPicture['src'] => ({ public: `https://pictures.snowmoon.party/images/readers/${hex}.jpg` });

export const PART_B = {
  /** The team's chosen take per speech (Nate, 2026-12-10). Only Nate's own so far, so no performer's yes is needed. */
  // Nate, 2026-12-12: Part B's speeches are "The last five years" and "Doing fine", each with his own take; "The natural
  // way of things" is out (its pictures stay published).
  takes: [
    { speechId: 'last-five-years-v3', publicationId: 'a745aac8-ab04-4d1e-8acf-901523502a49' },
    // Nate's new take, recorded 2026-12-12 for Part B (52.3 s), replacing his 8.5 s one.
    { speechId: 'doing-fine-v2', publicationId: 'c5a62a0a-45bf-42dd-8a9b-fbc473a94e67' },
    // Back in (Nate, 2026-12-12): a third speech, his take, with its published world shots.
    { speechId: 'natural-way-v2', publicationId: '9e5f7952-c825-4945-bd75-cc1017c57677' },
    // Part A's winning take (Nate, 2026-12-15): "The Dead Hand of Egalitarianism, and the Path of Strength", improvised on
    // the book's speech (c13-b64) by andryaoe.eth. Its own key, so it never mixes with that speech; the three settings'
    // libraries, no cutaways (none are listed under its key). Used under its GPL-3.0 licence, credited (Nate, 2026-12-15:
    // Terms §6h says so).
    { speechId: 'dead-hand-winner', publicationId: 'd22c4b6a-68a1-4a14-9c23-8b2b4bbf2f69', speech: 'ephelion-c13-b64', line: 'transcript', winner: true },
  ] as readonly PartBTake[],
  /** The study and the commercial (Nate, 2026-12-11); the speech to a crowd is left out (its style isn't the study's ink). The eyes and mouth shots go last (Nate: "weird to me, but could still be worth having"). */
  scenes: [
    {
      id: 'study',
      title: 'In his study',
      pictures: [
        { id: 'study-wide', label: 'Wide', kind: 'him', src: pub('e88a11cd3b74084e39c9825c095c930c') },
        { id: 'study-medium', label: 'Medium', kind: 'him', src: pub('3bd1688e62cf6433c763e84955e0d791') },
        { id: 'study-close', label: 'Close-up', kind: 'him', src: pub('b2a641ab16acd023b13b6a575903ec86') },
        { id: 'study-ecu', label: 'Extreme close-up', kind: 'him', src: lib('study-ecu', '6deb6116d17f6634c688c8e8c8eeafa1b7a29f2f376eee9e1e8abfa226678e50') },

        { id: 'study-profile-medium', label: 'Profile, medium', kind: 'him', src: lib('study-profile-medium', '07881e1a68b05ac0ba6c1ffdef47e14f3677d3461d2fefe64f9a4c5f3c27fcac') },
        { id: 'study-profile-close', label: 'Profile, close-up', kind: 'him', src: lib('study-profile-close', '200eee59e62f1643c584b4e69e81f694428ddd38ab144b35adbe802ea821e77f') },
        { id: 'study-34-left-medium', label: 'From his left, medium', kind: 'him', src: lib('study-34-left-medium', 'eaeb0a692299144820dc35f7fe60eb364d447de52342052e2923afc9abc99704') },
        { id: 'study-34-right-close', label: 'From his right, close-up', kind: 'him', src: lib('study-34-right-close', '0d8dd9501c72d0021ea437aa0839a5ce00c96fa4e71ed8d1180f9f9ed43a0adc') },
        { id: 'study-low', label: 'Low angle', kind: 'him', src: lib('study-low', 'b6191a9f73447eae62f29f7bfca8144bdc24ce278ba66d386588fde99c8feefc') },
        { id: 'study-high', label: 'High angle', kind: 'him', src: lib('study-high', '2158f4a9b3310c923148e04e0c7556022b569e774796bcdc470ebbd0e69bba42') },
        { id: 'study-eyes', label: 'Eyes', kind: 'him', src: lib('study-eyes', 'e82fcb137e85941b176b026aa701ed71f0275b9650a286d102218dbb14046f51') },
        { id: 'study-mouth', label: 'Mouth', kind: 'him', src: lib('study-mouth', '9814c6167e700dcab00bae4a2e76c21470a082aa35e8a6d820e01531ca100ec5') },
      ],
    },
    {
      id: 'commercial',
      title: 'On a TV commercial',
      pictures: [
        { id: 'commercial-wide', label: 'Wide', kind: 'him', src: lib('commercial-wide', '1048209c5d58b1468fb701a8dd782fda6361c8c839559f0e471f1fe78ab099ee') },
        { id: 'commercial-medium', label: 'Medium', kind: 'him', src: pub('9b6aedcafaf9fbc8cd3a24c2e2864c83') },
        { id: 'commercial-close', label: 'Close-up', kind: 'him', src: pub('6560767b1c5c3735558d80902b8b3425') },
        { id: 'commercial-ecu', label: 'Extreme close-up', kind: 'him', src: lib('commercial-ecu', 'ea2b7530a1d4af2f82c86d0cc3cf937f2a8009d82dc0e448ec7d046a0a75c4f4') },
        { id: 'commercial-profile-medium', label: 'Profile, medium', kind: 'him', src: lib('commercial-profile-medium', '7231c4cd105b21731cda510af168873a08faa13fa54bedd380e0cf365cf4f8dc') },
        { id: 'commercial-profile-close', label: 'Profile, close-up', kind: 'him', src: lib('commercial-profile-close', '5b4165454e75838209c058f39eb7e51bc80e42a861d73a9db80f7afcadc46f65') },
        { id: 'commercial-34-left-medium', label: 'From his left, medium', kind: 'him', src: lib('commercial-34-left-medium', '70c1aa8657d36901ef9786f2721c98d7e78b20f73000ccf5d4e255fb1ec40108') },
        { id: 'commercial-34-right-close', label: 'From his right, close-up', kind: 'him', src: lib('commercial-34-right-close', '6838648b63bd24297b3ce6d0e3eedf3ee244b3e5c2e7628809005195068cd5ce') },
        { id: 'commercial-low', label: 'Low angle', kind: 'him', src: lib('commercial-low', '8835fd7c34aa3f287d0be798d06e950a4e47227e132862adde234fc516220b96') },
        { id: 'commercial-high', label: 'High angle', kind: 'him', src: lib('commercial-high', 'd3358a5c6901e2e025c20cc053f1f815cb0c8a5202b0e9122473865d4e82e78a') },
        { id: 'commercial-eyes', label: 'Eyes', kind: 'him', src: lib('commercial-eyes', '406e939cb738b051638ebff0929d7554da738270e013b4585accb0e4af94efe3') },
        { id: 'commercial-mouth', label: 'Mouth', kind: 'him', src: lib('commercial-mouth', '2964371c7eeab1cda9384f265b75e2cdced6e15d529e5c02b8459c1ebf42bb61') },
      ],
    },
    // The speech to a crowd (Nate, 2026-12-12: OK'd): redrawn in the study's ink style from the published crowd picture,
    // one room plan in every prompt, the crowd as Veridians in plain shirts (c1-b46), the guards in Arctic uniform.
    {
      id: 'crowd',
      title: 'Giving a speech to a crowd',
      pictures: [
        { id: 'crowd-wide', label: 'Wide', kind: 'him', src: lib('crowd-wide', '891b63075ca231c70914abfa7a7d2154490b6a7ec9b4a5e178ffbc87e25493c3') },
        { id: 'crowd-medium', label: 'Medium', kind: 'him', src: lib('crowd-medium', '90a7a8d4591e7b9f83c72c70210c10ab9ed253c23faca8a68daddaf97848e2de') },
        { id: 'crowd-close', label: 'Close-up', kind: 'him', src: lib('crowd-close', '23fdb1e2ccce74123bf704499c769e0029e4a9f2e2b76ccc038e389ebd48c048') },
        { id: 'crowd-ecu', label: 'Extreme close-up', kind: 'him', src: lib('crowd-ecu', '0a0446bf608025190f6c47d1adb12040e24337a3319f08ed68707a05b9430d2c') },
        { id: 'crowd-profile-medium', label: 'Profile, medium', kind: 'him', src: lib('crowd-profile-medium', 'b94e513737ee1dc21a68b24ad4ad5c4dee25bf85163c1646da4baad738d4221f') },
        { id: 'crowd-profile-close', label: 'Profile, close-up', kind: 'him', src: lib('crowd-profile-close', '3a4f9ca9f64bb5cca373bd13e52b4042b7ef5c67ea376cdb21eb0b3c679e5d6b') },
        { id: 'crowd-34-left-medium', label: 'From his left, medium', kind: 'him', src: lib('crowd-34-left-medium', 'bc7512b2b4e21a32d7d38ed3697f48f1b7aedc360664f4d7caef2184bf6bf753') },
        { id: 'crowd-34-right-close', label: 'From his right, close-up', kind: 'him', src: lib('crowd-34-right-close', '4bee782043b568ca7192bf055fcc2f513554350cefa61ec6b415549705f3c9c5') },
        { id: 'crowd-low', label: 'Low angle', kind: 'him', src: lib('crowd-low', 'c17dab93cf9a1c6d7d767d810090ebff19e4c92eb9560714b040e8ab6eba72c7') },
        { id: 'crowd-high', label: 'High angle', kind: 'him', src: lib('crowd-high', '5f21eb20bec85b64a400c648646b9735c87d8ba142197a3c3e057ae4e528ae0d') },
        { id: 'crowd-eyes', label: 'Eyes', kind: 'him', src: lib('crowd-eyes', 'd563ed16a1cdb252e76c747a373706d563e02ba0e49fe81511eb46428014a334') },
        { id: 'crowd-mouth', label: 'Mouth', kind: 'him', src: lib('crowd-mouth', '80487e9d3df9dc6ca9ebf17c27ec8824efaeb71c1bae261ceefa7d2ca464a4a8') },
      ],
    },
  ] as readonly PartBScene[],
  /** Cutaways (world shots) per speech, shared by every scene (Nate, 2026-12-10). */
  cutaways: {
    // Remade 2026-12-11 from the world references Nate's notes picked (Meldan B, Glasscrown C), in the study's ink style.
    // The neighbours (v4: the person at the door no longer looks like him), the clinic (v5) and Glasscrown (v4) remade
    // warm and lived in (Nate, 2026-12-11: "a utopia for those privileged enough to benefit from it"). (Held dishes v3: 72cc249a…).
    'natural-way-v2': [
      { id: 'cut-natural-way-dishes', label: 'Neighbours bring food', kind: 'cutaway', src: lib('cut-natural-way-dishes', '974778aa9c05cba29ada5f4ed8813ce3e95ccec13098e12544787beca9d1f695') },
      { id: 'cut-natural-way-table', label: 'The untouched table', kind: 'cutaway', src: lib('cut-natural-way-table', '01762e255fef1f5080b6287f66fffb8447ef9f4f31f57fc84187804ccc199aea') },
      { id: 'cut-natural-way-clinic', label: 'A clinic in the north', kind: 'cutaway', invented: true, src: lib('cut-natural-way-clinic', '4a05aa1a5ff5cf7921c2c172626e7ea376c46419420bc3e2ca9ada3ec7dc306c') },
      { id: 'cut-natural-way-north', label: 'Glasscrown', kind: 'cutaway', invented: true, src: lib('cut-natural-way-north', '2b0c27881b2f067b5f69a83d4537d0a3b5360dda31511b1399b978732494390a') },
    ],
    // Nate, 2026-12-12: from Meldan B and Glasscrown warm and lived in, in the study's ink style.
    'doing-fine-v2': [
      { id: 'cut-doing-fine-friend', label: 'A kind pat on the shoulder', kind: 'cutaway', src: lib('cut-doing-fine-friend', '2db139434adc475ee4b50fbc71261daafafb352fc63e5f7c3b54dc379419507b') },
      { id: 'cut-doing-fine-desk', label: 'Alone at a desk, late', kind: 'cutaway', src: lib('cut-doing-fine-desk', '793f44860cc67831ee19fc0eaf41352b0432b84c56f7b4f48645eb1f3f2314b3') },
      { id: 'cut-doing-fine-winner', label: 'Friends cheer a winner', kind: 'cutaway', src: lib('cut-doing-fine-winner', 'fe06e2a6019fcfa40cb1ea044bd9522f06aaa51dff9694547c0c4dca0cf2e383') },
    ],
    'last-five-years-v3': [
      { id: 'cut-last-five-years-tower', label: 'Veridia’s tallest building', kind: 'cutaway', src: lib('cut-last-five-years-tower', 'b2382198084c44dbba5d0b9a609de558bdd63ce1ac873eb794ed8a975a9dda01') },
      { id: 'cut-last-five-years-rocket', label: 'Veridia’s last rocket', kind: 'cutaway', src: lib('cut-last-five-years-rocket', '5763276e0191631a7a2f3449f4112631f336c2e0852c61b8efb155ccc31a5c4a') },
      { id: 'cut-last-five-years-gardens', label: 'Gardens and quiet streets', kind: 'cutaway', src: lib('cut-last-five-years-gardens', '353b4873bb3e01eed006d0a510018f7bdfbd4e1e801173cb8f6153080887902b') },
      { id: 'cut-last-five-years-build', label: 'Building in the north', kind: 'cutaway', invented: true, src: lib('cut-last-five-years-build', '668ac8abe8d77444ec3af3fbbf4145ea16f2664eecd5481f0095ce2b6d7494cf') },
    ],
  } as Readonly<Record<string, readonly LibraryPicture[]>>,
  /**
   * Entering a saved board (studio.part_b_entries, supabase/migrations/0065_part_b_entries.sql): off on the site until
   * Nate has applied that migration; the local tests turn it on with the voice test switch.
   */
  // On (Nate, 2026-12-11: "I applied 0065 … Switch entering on (still admins and testers only)").
  entries: true,
  /**
   * Publishing a saved board at a public page, /ephelion/storyboard/<id> (Nate, 2026-12-15; studio.part_b_publications,
   * supabase/migrations/0067_part_b_publications.sql): off on the site until Nate has applied that migration; the local
   * tests turn it on with the voice test switch. While it is on, the board offers Publish in place of Enter.
   */
  // On (Nate, 2026-12-15: 0067 applied, A, B and C with Success; "Once C passes, turn PART_B.publishing on").
  publishing: true,
  /**
   * Who Part B is open to: off, the voice pages' own people (admins and testers, while VOICE.open is off); on, everyone
   * signed in. On only on Nate's word, after Part A closes (2026-12-11, 11:59 pm Pacific).
   */
  // On (Nate, 2026-12-13: "Make the one-line PR to open Part B to everyone signed in (PART_B.open), merge it").
  open: true,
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
export function placementsFromCuts(seconds: number, cuts: number[], previous: Placement[], fallbackPick: string, inherit = true): Placement[] {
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
    } else out.push({ key: newKey(out.map((x) => x.key).concat(previous.map((x) => x.key))), pick: inherit ? (out[out.length - 1]?.pick ?? fallbackPick) : fallbackPick, start, end });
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

/**
 * Reorder (Nate, 2026-12-11: "drag shots to reorder"): the picture of shot `from` moves to place `to`, the pictures
 * between shift along, and every shot keeps its time, so the cuts stay where they were. Keys travel with their pictures.
 */
export function movePick(shots: Placement[], from: number, to: number): Placement[] {
  if (from === to || from < 0 || to < 0 || from >= shots.length || to >= shots.length) return shots;
  const order = shots.map((s) => ({ key: s.key, pick: s.pick }));
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);
  return shots.map((s, i) => ({ ...s, key: order[i].key, pick: order[i].pick }));
}

/** How many shots have no picture yet (Part B's three steps, 2026-12-11: a slot can be empty until it is entered). */
export const emptySlots = (shots: Placement[]) => shots.filter((s) => !s.pick).length;

/**
 * Step 1, Cuts (Nate, 2026-12-11: "tap where a new shot starts … Tapping a cut again removes it. No shortcuts"): a cut at a
 * word's end goes in, or comes out if one is already there. Refused (with the reason) closer than the shortest shot to
 * another cut or to the take's ends. The shots are rebuilt from the cuts: each keeps its picture where it overlaps most,
 * a new shot starts empty.
 */
export function toggleCut(seconds: number, cuts: number[], shots: Placement[], at: number): { cuts: number[]; shots: Placement[]; added: boolean } | { error: string } {
  const t = round(at);
  const there = cuts.find((c) => Math.abs(c - t) < 0.05);
  if (there !== undefined) {
    const next = cuts.filter((c) => c !== there);
    return { cuts: next, shots: placementsFromCuts(seconds, next, shots, '', false), added: false };
  }
  if (t < PART_B.minShot || t > seconds - PART_B.minShot || cuts.some((c) => Math.abs(c - t) < PART_B.minShot)) return { error: 'Too close to another cut.' };
  if (cuts.length + 1 >= PART_B.maxShots) return { error: `At most ${PART_B.maxShots} shots.` };
  const next = [...cuts, t].sort((a, b) => a - b);
  return { cuts: next, shots: placementsFromCuts(seconds, next, shots, '', false), added: true };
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
  // A shot may be empty while the person works (""); entering refuses empty shots (enterPartB).
  if (given.length !== raw.shots.length || given.some((s) => s.pick !== '' && !lib.has(s.pick!))) return { error: 'A shot uses a picture that isn’t in this library.' };
  const shots = placementsFromCuts(seconds, cuts, given.map((s) => ({ key: s.key!, pick: s.pick!, start: Number(s.start) || 0, end: Number(s.end) || 0 })), '', false);
  return { cuts, shots };
}
