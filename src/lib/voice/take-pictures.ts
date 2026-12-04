import 'server-only';
import sharp from 'sharp';
import { voiceTestOn } from './flag';

/**
 * The ready pictures a take can use (Nate, 2026-11-26: "Presets become ready-made pictures … listed under 'Choose' with
 * the approved set, free and instant"). Two lists, in config here so the approved set can be dropped in by changing this
 * file only:
 * - SET: the three ready-made scenes (Nate, 2026-12-02: the study in a sweater, the TV commercial, the speech to a
 *   crowd), each one published picture of the new, clean-shaven Lord Ephelion on the site by its version id (the
 *   database checks it is of him: studio.picture_is_of). Picked by Nate, 2026-12-02, published by him the same day (each checked read-only: picture_is_of): y-study-*, y-onair-medium and -close, and
 *   ge-podium-* (the images session's drafts; the podium ones from @garance's pictures, with his agreement). An entry
 *   whose version id is null isn't published yet: it isn't offered, and `placeholder` stays on.
 * - SCENES: drawn placeholder cards ("Picture to come"), no model and no cost. Empty now the scenes are real pictures;
 *   the code stays for a scene with no picture yet.
 */
type Framing = 'wide' | 'medium' | 'close';
type SetPicture = { id: string; scene: string; framing: Framing; versionId: string | null; title: string; by: string; placeholder: boolean };
/**
 * Each scene in up to three framings (Nate, 2026-12-02: "they choose one of the three, and then they could choose a wider
 * or a close-up image after that"), the first listed shown on the scene's tile. No commercial with the cameras in
 * the background (y-offscript), so the commercial has a medium and a close-up only.
 */
const scene = (id: string, title: string, by: string, shots: [Framing, string | null][]) =>
  shots.map(([framing, versionId]) => ({ id: `${id}-${framing}`, scene: id, framing, versionId, title, by, placeholder: false }));
const SET: readonly SetPicture[] = [
  // y-study-medium, y-study-wide, y-study-close
  ...scene('study', 'In his study, in a nice sweater, sipping tea', '@naaate', [['medium', '6e971900-b014-4a3b-9d3b-91a4609f4935'], ['wide', 'ede704e0-9d1e-44bc-b51b-fbb78740cae7'], ['close', '4c6ef8cf-4322-4447-9edf-e8e557d0f33c']]),
  // y-onair-medium, y-onair-close
  ...scene('commercial', 'In formal wear, on a TV commercial', '@naaate', [['medium', '0c840caa-c9ae-488d-aebd-f8b31624e027'], ['close', '7e62ff23-f601-42a4-a3c6-fd0ccae18761']]),
  // ge-podium-close, ge-podium-pyramid (wide), ge-podium-black (medium): from @garance's pictures, with his agreement
  ...scene('crowd', 'Giving a speech in front of a crowd', '@naaate, from @garance’s picture', [['close', '4fb6bf5d-ee5a-45d2-b3b3-aee6113e2a0f'], ['wide', 'b403ac5f-9572-4bb7-abc0-136cf2e5735f'], ['medium', '2e1d067d-58bc-4858-9988-da0c9b407bd4']]),
];
type Scene = { id: string; title: string; placeholder: boolean };
const SCENES: readonly Scene[] = [];
const offered = SET.filter((s): s is SetPicture & { versionId: string } => s.versionId !== null);
/**
 * People's own published pictures of Lord Ephelion are not offered (Nate, 2026-12-04: "we're only doing the new version
 * of Ephelion"): they show his earlier looks. Off, the entry step has no "Your pictures" and the server refuses 'own'.
 */
export const OWN_PICTURES_OFFERED = false;
/** Whether they are offered now: the switch, or test:voice's own-picture flows (the local voice test switch only, never on Vercel). */
export const ownPicturesOffered = () => OWN_PICTURES_OFFERED || (voiceTestOn() && process.env.VOICE_TEST_OWN_PICTURES === '1');
/**
 * "Describe your own" draws from this sheet only (Nate, 2026-12-04: "only render based on the new Lord Ephelion
 * reference pictures"): "Lord Ephelion, on camera" (83322960), its front the clean-shaven face. Pinned, so a newer
 * sheet of him published by anyone never becomes the reference.
 */
export const FREE_SCENE_SHEET = '83322960-fde8-46ab-acab-4b83af9d1eb0';
export const TAKE_PICTURES = {
  /** True while a ready picture isn't published yet: the entry step says so. */
  placeholder: offered.length < SET.length || SCENES.some((s) => s.placeholder),
  set: offered,
  scenes: SCENES,
} as const;
export type SceneId = string;
export const sceneById = (id: string) => TAKE_PICTURES.scenes.find((s) => s.id === id) ?? null;
export const setById = (id: string) => TAKE_PICTURES.set.find((s) => s.id === id || s.versionId === id) ?? null;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** A ready-made scene's placeholder card (1536 x 1024, jpg: 3:2, as embeds show it), the same bytes every time for the same scene. */
export async function scenePlaceholder(id: string): Promise<Buffer | null> {
  const s = sceneById(id);
  if (!s) return null;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024">
  <rect width="100%" height="100%" fill="#060608"/>
  <rect x="48" y="48" width="1440" height="928" fill="none" stroke="#6A675F" stroke-width="3" stroke-dasharray="18 12"/>
  <text x="96" y="150" font-family="Helvetica, Arial, sans-serif" font-size="34" fill="#B4B3BA" letter-spacing="4">PICTURE TO COME · A READY-MADE SCENE</text>
  <text x="96" y="500" font-family="Georgia, serif" font-size="56" fill="#E7E4DD">${esc(s.title)}</text>
  <text x="96" y="920" font-family="Helvetica, Arial, sans-serif" font-size="26" fill="#B4B3BA">A placeholder card until the scene pictures are approved: no model was called.</text>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}
