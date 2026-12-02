import 'server-only';
import sharp from 'sharp';

/**
 * The ready pictures a take can use (Nate, 2026-11-26: "Presets become ready-made pictures … listed under 'Choose' with
 * the approved set, free and instant"). Two lists, in config here so the approved set can be dropped in by changing this
 * file only:
 * - SET: the three ready-made scenes (Nate, 2026-12-02: the study in a sweater, the TV commercial, the speech to a
 *   crowd), each one published picture of the new, clean-shaven Lord Ephelion on the site by its version id (the
 *   database checks it is of him: studio.picture_is_of). Picked by Nate, 2026-12-02: y-study-medium, y-onair-medium and
 *   ge-podium-close (the images session's drafts; the podium one from @garance's picture, with his agreement). An entry
 *   whose version id is null isn't published yet: it isn't offered, and `placeholder` stays on.
 * - SCENES: drawn placeholder cards ("Picture to come"), no model and no cost. Empty now the scenes are real pictures;
 *   the code stays for a scene with no picture yet.
 */
type SetPicture = { id: string; versionId: string | null; title: string; by: string; placeholder: boolean };
const SET: readonly SetPicture[] = [
  { id: 'study', versionId: null, title: 'In his study, in a nice sweater, sipping tea', by: '@naaate', placeholder: false },
  { id: 'commercial', versionId: null, title: 'In formal wear, on a TV commercial', by: '@naaate', placeholder: false },
  { id: 'crowd', versionId: null, title: 'Giving a speech in front of a crowd', by: '@naaate, from @garance’s picture', placeholder: false },
];
type Scene = { id: string; title: string; placeholder: boolean };
const SCENES: readonly Scene[] = [];
const offered = SET.filter((s): s is SetPicture & { versionId: string } => s.versionId !== null);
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
