/**
 * Lord Ephelion's profile and three shared scenes, as drafts (owner, 2026-11-25). Nothing here is published: the
 * pictures and the ledger go to a local folder, and the owner publishes.
 *
 * - Face and build from @garance's poster (/challenge/p/70762e34-5d10-4c73-96cd-dba19ef956c6, published 18 Nov).
 * - The black suit is the idea of @garance (25 Nov call), described in this edition's own words.
 * - Profile, 10 pictures: master front (black suit), three-quarter, profile, three expressions, sweater front and
 *   three-quarter, ice-blue coat front and three-quarter. Every one after the master uses the master front as its
 *   reference, so the face stays the same.
 * - Scenes, 9 pictures: study (sweater), TV commercial set (black suit), speech to a crowd (ice-blue coat), each at
 *   wide, medium and close. All three scenes are this edition's inventions.
 * - Model: GPT Image 2.5 Sunburst (a closed model by OpenAI), only through the Vercel AI Gateway
 *   (scripts/lib/batch-model.ts: provider pinned to openai, no prompt training, endpoint list read before each call).
 * - Cap: $2 for the whole run, counted from the ledger. Each call reserves the worst case ($0.08) before it is sent.
 * - No real person's likeness: the prompts describe the look only, and name no one.
 *
 * Usage (reads the gateway key from the main checkout's .env.local in place; never printed):
 *   npx tsx --env-file=/Users/nathan/snowmoon/.env.local scripts/ephelion-profile.ts --out=<folder> [--ids=a,b] [--go]
 * Without --go it prints the plan and the prompts and sends nothing.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLOSED_IMAGE_MODELS, assertGatewayOptions, closedImage, closedImageRequest, retentionCheck } from './lib/batch-model';

const MODEL = 'gpt-image-2.5-sunburst' as const;
const CAP_USD = 2;
const WORST_USD = CLOSED_IMAGE_MODELS[MODEL].worstUsd;
// The owner's chosen look (2026-11-29): his published Midjourney sheet "Lord Ephelion, welcoming" (deb30fee), its front.
const WELCOMING = { url: 'https://pictures.snowmoon.party/images/readers/8d73529d2602118177ae368ce43783df.jpg', page: 'https://snowmoon.party/references/designs/deb30fee-5adc-4df8-9c0e-f8db12b50467', by: '@naaate' };
// @garance's four podium and crowd pictures (shared by the owner, 2026-11-29; Garance agreed to clean-shaven versions,
// 2026-11-30). Each is the reference for its own remake, credited to him in the recipe; not yet published on the site.
const GARANCE: Record<string, { path: string; what: string }> = {
  'garance-hall': { path: '/Users/nathan/.claude/uploads/b065ecb5-ae9b-5616-b62f-ffe127e10e19/0a42b96b-image.jpg', what: "@garance's picture of Lord Ephelion welcoming in a grand hall (Ephelion.jpeg), used with his agreement" },
  'garance-podium-pyramid': { path: '/Users/nathan/.claude/uploads/b065ecb5-ae9b-5616-b62f-ffe127e10e19/c4b474b5-image.jpg', what: "@garance's picture of Lord Ephelion at the podium, the mountain city behind (Ephelion_4.jpeg), used with his agreement" },
  'garance-podium-black': { path: '/Users/nathan/.claude/uploads/b065ecb5-ae9b-5616-b62f-ffe127e10e19/6117cd39-image.jpg', what: "@garance's picture of Lord Ephelion at the podium in a black suit (ephelion_3.jpeg), used with his agreement" },
  'garance-podium-close': { path: '/Users/nathan/.claude/uploads/b065ecb5-ae9b-5616-b62f-ffe127e10e19/6c04d5c0-image.jpg', what: "@garance's picture of Lord Ephelion speaking at the podium, closer (ephelion_2.jpeg), used with his agreement" },
};
const POSTER = { url: 'https://pictures.snowmoon.party/images/readers/13c311ffca167d12a348cf4bc4ee7516.jpg', page: 'https://snowmoon.party/challenge/p/70762e34-5d10-4c73-96cd-dba19ef956c6', by: '@garance' };

const STYLE = 'Same illustrated animated-series style as the reference: clean line art, soft cel shading, muted natural colours.';
const HIM = 'the same man as in the reference picture: a tall, composed man in his fifties with a lean build and broad shoulders, short dark hair greying at the temples and swept back, a lined clean-shaven face with a strong jaw, thin wire-rimmed glasses and dark eyes';
const KEEP = 'Keep his face, hair, glasses, age and build exactly as in the reference.';
const SHEET = 'Character reference picture on a plain flat off-white background with no scenery, no props, no words, letters or logos anywhere, even lighting.';
const SUIT = 'a tailored black suit: a single-breasted black jacket, a crisp white shirt, a plain dark tie, black trousers and polished black shoes';
const SWEATER = 'a comfortable but well-made soft grey wool crewneck sweater over a white collared shirt, dark charcoal trousers and brown leather shoes';
const COAT = 'a long ice-blue coat with a high standing collar, silver-grey trim along the front edges and cuffs and a small silver four-petal pin on the collar, over a pale grey buttoned waistcoat and white shirt, dark trousers and black shoes';
const NO_WORDS = 'No words, letters, numbers or logos anywhere in the picture.';
// For the ready pictures (owner, 2026-11-29): the poster's own drawing, and less purple than the current set.
const STYLE_G = 'Same illustrated style as the reference poster: clean line art, soft painterly shading.';
const PALETTE = 'A muted, natural colour palette of warm neutrals, soft blues and lamp-lit ambers; no purple, violet or magenta tints in the light or the shadows.';
// The owner's look (2026-11-29: "Use deb30fee, moustache, black suit, less purple").
const HIM_W = 'the same man as in the reference picture: a distinguished man in his fifties with warm tan skin, dark hair neatly combed back and greying at the temples, round gold-rimmed glasses, a neat grey moustache with light stubble, a lined, kindly face with sharp, intelligent eyes';
const KEEP_W = 'Keep his face, glasses, moustache, hair, age and build exactly as in the reference.';
const STYLE_W = 'Same raw, scratchy ink graphic-novel style as the reference: textured hatching and bold line work.';
const SUIT_W = 'a tailored black three-piece suit: a black jacket and waistcoat, a crisp white shirt, a plain dark tie and a small lilac flower on the lapel';
const PALETTE_W = 'A muted, natural colour palette of warm neutrals, slate blues and lamp-lit ambers; no purple, violet or magenta in the light, the rim light or the shadows.';
// Owner, 2026-11-29: "invented emblems only, no real-world maps or globes".
const NO_MAPS = 'No globes, maps, atlases or charts anywhere, and no flags or emblems.';
// His broadcast and formal wear (owner, 2026-11-29): a clean, light solarpunk look, never a modern business suit.
const SUIT_SP = 'a light solarpunk formal suit: a long ivory high-collared coat of natural linen and raw silk with soft curved lines and small warm gold details, over an ivory shirt with no tie, a small lilac flower at the collar';
const SET_SP = 'a bright staged set of curved pale architecture, soft daylight, hanging greenery and potted plants, light and airy';
// Grooming (owner, 2026-11-30): a close shave, a perfect haircut, always ready for the camera. deb30fee stays the face
// reference, but its stubble and loose hair are overridden here.
const FACE_G = 'a distinguished man in his fifties with warm tan skin, round gold-rimmed glasses, a lined, kindly face with sharp, intelligent eyes';
const GROOM = 'He is perfectly groomed: a close, clean shave with no stubble at all, and a precise haircut, his dark hair combed back neatly and greying at the temples, with no loose strands on his forehead; the clean, self-confident look of a man always ready for the camera.';
const KEEP_G = 'Keep his face shape, eyes, glasses, age and build exactly as in the reference, but not its stubble or its loose strands of hair.';
const MOUSTACHE = { trimmed: 'He wears a neatly trimmed grey moustache.', none: 'He has no moustache and no beard: his upper lip and chin are clean-shaven.' };
// His on-camera look (owner, 2026-11-30: "Moustache: none … a little younger: late forties"): every ready picture is his
// public self. deb30fee stays the face reference; its moustache, stubble, loose hair and some of its years are overridden.
const FACE_Y = 'a distinguished man in his late forties with warm tan skin, round gold-rimmed glasses, a kind face with only a few fine lines and sharp, intelligent eyes';
const KEEP_Y = 'Keep his face shape, eyes, glasses and build as in the reference, but make him a few years younger, and leave out its moustache, its stubble and its loose strands of hair.';
const CLEAN = `${'He is perfectly groomed: a close, clean shave with no stubble at all, and a precise haircut, his dark hair combed back neatly and greying at the temples, with no loose strands on his forehead; the clean, self-confident look of a man always ready for the camera.'} He has no moustache and no beard: his upper lip and chin are clean-shaven.`;
// Garance's compositions, in the on-camera look (owner, 2026-11-30).
const REDRAW = 'Redraw this picture by @garance, keeping its composition, setting, framing, pose, gesture and crowd exactly as they are, in the same illustrated style, with only these changes.';
const CALM = 'Tone the purple down: banners, drapes and fabrics in deep navy, slate blue and ivory with gold details, only a touch of lilac in the flowers; no purple or magenta light.';
const EMBLEM = 'Any emblem is invented: a simple gold mark of a rising line within a circle, never a globe, a map or a flag of the real world.';
// The redo (owner, 2026-11-30): two references, his picture for the composition and deb30fee for the face; the
// Arctic Empire's invented snowflake emblem; no armillary sphere.
const TWO = 'Two pictures are given. The first, by @garance, gives the composition: keep its setting, framing, pose, gesture and crowd exactly as they are, in its illustrated style. The second gives only the man\'s face: his face shape, eyes and round gold-rimmed glasses, made a few years younger, without its moustache, stubble or loose strands of hair.';
const SNOW = 'Any emblem is invented: a stylised six-pointed snowflake inside a gold circle, the Arctic Empire\'s mark; never a globe, a map, a flag of the real world, or a chart.';
// The emblem (owner, 2026-12-01: "bottom left logo from the old images is my favorite … the snowflake is too cheesy"):
// @garance's own mark from his closer podium picture, kept as he drew it.
const MARK = 'Every emblem is @garance\'s mark from the first picture, drawn as he drew it: three tall, narrow gold spires like shards of ice, the middle one longest, rising through a flat elliptical gold ring, all inside a thin gold circle. Never a snowflake, a globe, a map, a flag of the real world, or a chart.';
const SWEATER_G = 'a comfortable but well-made soft oatmeal wool crewneck sweater over a white collared shirt';

type Ref = 'poster' | 'welcoming' | string; // 'poster', or the id of an earlier picture in this run
// face: a second reference, for the face only (owner, 2026-11-30: two references, each recorded with what it was used for).
interface Shot { id: string; group: 'profile' | 'scene'; ref: Ref; face?: Ref; aspect: '2:3' | '3:2'; prompt: string }

export const SHOTS: Shot[] = [
  // Profile: the master front comes from the poster; everything after it from the master front.
  { id: 'master-front', group: 'profile', ref: 'poster', aspect: '2:3', prompt: `Draw ${HIM}. ${KEEP} ${SHEET} Full-body front view, standing straight and facing the viewer, arms relaxed at his sides, a calm, neutral expression. He wears ${SUIT}. ${STYLE}` },
  { id: 'suit-three-quarter', group: 'profile', ref: 'master-front', aspect: '2:3', prompt: `Draw ${HIM}, in the same black suit. ${KEEP} ${SHEET} Full-body three-quarter view, turned about 45 degrees to his left, standing straight, arms relaxed, a calm, neutral expression. ${STYLE}` },
  { id: 'suit-profile', group: 'profile', ref: 'master-front', aspect: '2:3', prompt: `Draw ${HIM}, in the same black suit. ${KEEP} ${SHEET} Full-body side view in profile, facing left, standing straight, arms relaxed, a calm, neutral expression. ${STYLE}` },
  { id: 'expression-warm-smile', group: 'profile', ref: 'master-front', aspect: '2:3', prompt: `Draw ${HIM}, in the same black suit. ${KEEP} ${SHEET} Head-and-shoulders portrait facing the viewer, a warm, reassuring smile that reaches his eyes. ${STYLE}` },
  { id: 'expression-mid-speech', group: 'profile', ref: 'master-front', aspect: '2:3', prompt: `Draw ${HIM}, in the same black suit. ${KEEP} ${SHEET} Waist-up portrait facing the viewer, mid-speech: mouth open as he speaks, one hand raised at chest height, palm open, an earnest, persuasive look. ${STYLE}` },
  { id: 'expression-stern', group: 'profile', ref: 'master-front', aspect: '2:3', prompt: `Draw ${HIM}, in the same black suit. ${KEEP} ${SHEET} Head-and-shoulders portrait facing the viewer, a stern, unsmiling expression, brows lowered slightly, eyes steady. ${STYLE}` },
  { id: 'sweater-front', group: 'profile', ref: 'master-front', aspect: '2:3', prompt: `Draw ${HIM}. ${KEEP} ${SHEET} Full-body front view, standing relaxed and facing the viewer, a calm, friendly expression. He wears ${SWEATER}. ${STYLE}` },
  { id: 'sweater-three-quarter', group: 'profile', ref: 'master-front', aspect: '2:3', prompt: `Draw ${HIM}. ${KEEP} ${SHEET} Full-body three-quarter view, turned about 45 degrees to his left, standing relaxed, a calm, friendly expression. He wears ${SWEATER}. ${STYLE}` },
  { id: 'coat-front', group: 'profile', ref: 'master-front', aspect: '2:3', prompt: `Draw ${HIM}. ${KEEP} ${SHEET} Full-body front view, standing straight and facing the viewer, a composed, dignified expression. He wears ${COAT}. ${STYLE}` },
  { id: 'coat-three-quarter', group: 'profile', ref: 'master-front', aspect: '2:3', prompt: `Draw ${HIM}. ${KEEP} ${SHEET} Full-body three-quarter view, turned about 45 degrees to his left, standing straight, a composed, dignified expression. He wears ${COAT}. ${STYLE}` },

  // Scenes (this edition's inventions): each from its outfit's front.
  { id: 'study-wide', group: 'scene', ref: 'sweater-front', aspect: '3:2', prompt: `Draw ${HIM}, in the same grey sweater. ${KEEP} Wide shot of his private study in the evening: tall bookshelves, a large wooden desk, a deep leather armchair, a window onto a snowy night, warm lamp light. He sits in the armchair sipping tea from a porcelain cup, relaxed and thoughtful. ${NO_WORDS} ${STYLE}` },
  { id: 'study-medium', group: 'scene', ref: 'sweater-front', aspect: '3:2', prompt: `Draw ${HIM}, in the same grey sweater. ${KEEP} Medium shot, waist up, in his book-lined study in warm lamp light: he holds a porcelain teacup and saucer and lifts the cup to sip, eyes half-closed, at ease. ${NO_WORDS} ${STYLE}` },
  { id: 'study-close', group: 'scene', ref: 'sweater-front', aspect: '3:2', prompt: `Draw ${HIM}, in the same grey sweater. ${KEEP} Close-up of his face and hands as he sips tea from a porcelain cup, steam rising past his glasses, warm lamp light, softly blurred bookshelves behind. ${NO_WORDS} ${STYLE}` },
  { id: 'commercial-wide', group: 'scene', ref: 'master-front', aspect: '3:2', prompt: `Draw ${HIM}, in the same black suit. ${KEEP} Wide shot of a television commercial being filmed in a studio: he stands on a clean, softly lit set with a pale backdrop, facing a large studio camera; around the edges of the frame are light stands, softboxes and a boom microphone, and a small crew watches from the shadows. ${NO_WORDS} ${STYLE}` },
  { id: 'commercial-medium', group: 'scene', ref: 'master-front', aspect: '3:2', prompt: `Draw ${HIM}, in the same black suit. ${KEEP} Medium shot, waist up, as seen through the studio camera on a television commercial set: soft key light, a pale clean backdrop, he looks straight into the lens with a confident, welcoming smile, one hand open toward the viewer. ${NO_WORDS} ${STYLE}` },
  { id: 'commercial-close', group: 'scene', ref: 'master-front', aspect: '3:2', prompt: `Draw ${HIM}, in the same black suit. ${KEEP} Close-up of his face on a television commercial set, looking straight into the camera lens with calm assurance, polished studio lighting with a soft rim light, a pale blurred backdrop. ${NO_WORDS} ${STYLE}` },
  { id: 'speech-wide', group: 'scene', ref: 'coat-front', aspect: '3:2', prompt: `Draw ${HIM}, in the same ice-blue coat. ${KEEP} Wide shot from behind a large crowd: he stands on a raised stone platform in a city square under a pale winter sky, one hand raised as he speaks; the crowd fills the foreground, seen from behind, ordinary people in winter clothes. No flags or banners with symbols. ${NO_WORDS} ${STYLE}` },
  { id: 'speech-medium', group: 'scene', ref: 'coat-front', aspect: '3:2', prompt: `Draw ${HIM}, in the same ice-blue coat. ${KEEP} Medium shot from a low angle, waist up, as he speaks from a raised platform, one hand raised mid-speech, an earnest, commanding expression; behind him a pale winter sky, and the backs of heads of the crowd softly blurred along the bottom of the frame. ${NO_WORDS} ${STYLE}` },
  { id: 'speech-close', group: 'scene', ref: 'coat-front', aspect: '3:2', prompt: `Draw ${HIM}, in the same ice-blue coat. ${KEEP} Close-up of his face as he speaks to a crowd, mouth open mid-word, eyes intent, cold daylight, the high collar of his coat framing his jaw, a soft blur of the crowd behind. ${NO_WORDS} ${STYLE}` },

  // The ready pictures for the Ephelion challenge (owner, 2026-11-29): two scenes straight from @garance's poster, his
  // look of Lord Ephelion; Garance's own podium and crowd pictures cover the third. "A little less purple than the
  // current set": a muted, natural palette. This edition's inventions (Invented, Draft until the owner publishes).
  { id: 'g-study-wide', group: 'scene', ref: 'poster', aspect: '3:2', prompt: `Draw ${HIM}. ${KEEP} Wide shot of his private study in the evening: tall bookshelves, a wooden desk, a deep armchair, a window onto a snowy night, warm lamp light. He sits in the armchair in ${SWEATER_G}, sipping tea from a porcelain cup, relaxed and thoughtful. ${PALETTE} ${NO_WORDS} ${STYLE_G}` },
  { id: 'g-study-medium', group: 'scene', ref: 'poster', aspect: '3:2', prompt: `Draw ${HIM}. ${KEEP} Medium shot, waist up, in his book-lined study in warm lamp light, wearing ${SWEATER_G}: he holds a porcelain teacup and saucer and lifts the cup to sip, eyes half-closed, at ease. ${PALETTE} ${NO_WORDS} ${STYLE_G}` },
  { id: 'g-study-close', group: 'scene', ref: 'poster', aspect: '3:2', prompt: `Draw ${HIM}. ${KEEP} Close-up of his face and hands as he sips tea from a porcelain cup, steam rising past his glasses, the collar of ${SWEATER_G} at the bottom of the frame, warm lamp light, softly blurred bookshelves behind. ${PALETTE} ${NO_WORDS} ${STYLE_G}` },
  { id: 'g-commercial-wide', group: 'scene', ref: 'poster', aspect: '3:2', prompt: `Draw ${HIM}, in ${SUIT}. ${KEEP} Wide shot of a television commercial being filmed in a studio: he stands on a clean, softly lit set with a pale backdrop, facing a large studio camera; light stands, softboxes and a boom microphone at the edges of the frame, a small crew watching from the shadows. ${PALETTE} ${NO_WORDS} ${STYLE_G}` },
  { id: 'g-commercial-medium', group: 'scene', ref: 'poster', aspect: '3:2', prompt: `Draw ${HIM}, in ${SUIT}. ${KEEP} Medium shot, waist up, as seen through the studio camera on a television commercial set: soft key light, a pale clean backdrop, he looks straight into the lens with a confident, welcoming smile, one hand open toward the viewer. ${PALETTE} ${NO_WORDS} ${STYLE_G}` },
  { id: 'g-commercial-close', group: 'scene', ref: 'poster', aspect: '3:2', prompt: `Draw ${HIM}, in ${SUIT}. ${KEEP} Close-up of his face on a television commercial set, looking straight into the camera lens with calm assurance, polished studio lighting with a soft rim light, a pale blurred backdrop. ${PALETTE} ${NO_WORDS} ${STYLE_G}` },

  // The ready pictures again, in the owner's chosen look (2026-11-29): from his "Lord Ephelion, welcoming" (deb30fee).
  { id: 'w-study-wide', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}. ${KEEP_W} Wide shot of his private study in the evening: tall bookshelves, a wooden desk, a deep armchair, a window onto a snowy night, warm lamp light. He sits in the armchair in ${SWEATER_G}, sipping tea from a porcelain cup, relaxed and thoughtful. ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'w-study-medium', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}. ${KEEP_W} Medium shot, waist up, in his book-lined study in warm lamp light, wearing ${SWEATER_G}: he holds a porcelain teacup and saucer and lifts the cup to sip, eyes half-closed, at ease. ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'w-study-close', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}. ${KEEP_W} Close-up of his face and hands as he sips tea from a porcelain cup, steam rising past his glasses, the collar of ${SWEATER_G} at the bottom of the frame, warm lamp light, softly blurred bookshelves behind. ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'w-commercial-wide', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}, in ${SUIT_W}. ${KEEP_W} Wide shot of a television commercial being filmed in a studio: he stands on a clean, softly lit set with a pale backdrop, facing a large studio camera; light stands, softboxes and a boom microphone at the edges of the frame, a small crew watching from the shadows. ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'w-commercial-medium', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}, in ${SUIT_W}. ${KEEP_W} Medium shot, waist up, as seen through the studio camera on a television commercial set: soft key light, a pale clean backdrop, he looks straight into the lens with a confident, welcoming smile, one hand open toward the viewer. ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'w-commercial-close', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}, in ${SUIT_W}. ${KEEP_W} Close-up of his face on a television commercial set, looking straight into the camera lens with calm assurance, polished studio lighting with a soft warm rim light, a pale blurred backdrop. ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },

  // The study again (owner, 2026-11-29): the first w- study shots had a desk globe and framed maps.
  { id: 'w2-study-wide', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}. ${KEEP_W} Wide shot of his private study in the evening: tall bookshelves, a wooden desk, a deep armchair, a window onto a snowy night, warm lamp light, framed ink drawings of mountains on the wall. He sits in the armchair in ${SWEATER_G}, sipping tea from a porcelain cup, relaxed and thoughtful. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'w2-study-medium', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}. ${KEEP_W} Medium shot, waist up, in his book-lined study in warm lamp light, wearing ${SWEATER_G}: he holds a porcelain teacup and saucer and lifts the cup to sip, eyes half-closed, at ease. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'w2-study-close', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}. ${KEEP_W} Close-up of his face and hands as he sips tea from a porcelain cup, steam rising past his glasses, the collar of ${SWEATER_G} at the bottom of the frame, warm lamp light, softly blurred bookshelves behind. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },

  // The TV commercial again (owner, 2026-11-29): what the camera sees, in his light solarpunk suit, and one shot off script.
  { id: 's-onair-medium', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}, in ${SUIT_SP}. ${KEEP_W} Medium shot, waist up: the polished broadcast frame of a television commercial, exactly what the camera sees. He addresses the lens with a confident, welcoming smile, one hand open toward the viewer, on ${SET_SP}. No crew, cameras, lights, microphones or screens anywhere in the picture. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 's-onair-close', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}, in ${SUIT_SP}. ${KEEP_W} Close-up of his face and shoulders: the polished broadcast frame of a television commercial, exactly what the camera sees. He speaks to the lens with calm assurance, ${SET_SP} softly blurred behind him. No crew, cameras, lights, microphones or screens anywhere in the picture. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 's-offscript', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw ${HIM_W}, in ${SUIT_SP}. ${KEEP_W} Medium shot, "off script": he has stepped off the bright set toward the camera, candid and warm, a relaxed half-smile as if speaking off the record, one hand loosely raised. Behind him the studio shows: softbox lights on stands, a large broadcast camera, cables on the floor, and the edge of ${SET_SP}. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },

  // The moustache test (owner, 2026-11-30): one close-up both ways, the same prompt, so he can pick.
  ...(['trimmed', 'none'] as const).map((m) => ({ id: `t-close-${m}`, group: 'scene' as const, ref: 'welcoming', aspect: '3:2' as const, prompt: `Draw the same man as in the reference picture: ${FACE_G}, in ${SUIT_SP}. ${KEEP_G} ${GROOM} ${MOUSTACHE[m]} Close-up of his face and shoulders: the polished broadcast frame of a television commercial, exactly what the camera sees. He speaks to the lens with calm assurance, ${SET_SP} softly blurred behind him. No crew, cameras, lights, microphones or screens anywhere in the picture. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` })),

  // The ready set in his final on-camera look (owner, 2026-11-30): clean-shaven, late forties, a perfect haircut.
  { id: 'y-study-wide', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw the same man as in the reference picture: ${FACE_Y}. ${KEEP_Y} ${CLEAN} Wide shot of his private study in the evening: tall bookshelves, a wooden desk, a deep armchair, a window onto a snowy night, warm lamp light, framed ink drawings of mountains on the wall. He sits in the armchair in ${SWEATER_G}, sipping tea from a porcelain cup, relaxed and thoughtful. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'y-study-medium', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw the same man as in the reference picture: ${FACE_Y}. ${KEEP_Y} ${CLEAN} Medium shot, waist up, in his book-lined study in warm lamp light, wearing ${SWEATER_G}: he holds a porcelain teacup and saucer and lifts the cup to sip, eyes half-closed, at ease. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'y-study-close', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw the same man as in the reference picture: ${FACE_Y}. ${KEEP_Y} ${CLEAN} Close-up of his face and hands as he sips tea from a porcelain cup, steam rising past his glasses, the collar of ${SWEATER_G} at the bottom of the frame, warm lamp light, softly blurred bookshelves behind. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'y-onair-medium', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw the same man as in the reference picture: ${FACE_Y}, in ${SUIT_SP}. ${KEEP_Y} ${CLEAN} Medium shot, waist up: the polished broadcast frame of a television commercial, exactly what the camera sees. He addresses the lens with a confident, welcoming smile, one hand open toward the viewer, on ${SET_SP}. No crew, cameras, lights, microphones or screens anywhere in the picture. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'y-onair-close', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw the same man as in the reference picture: ${FACE_Y}, in ${SUIT_SP}. ${KEEP_Y} ${CLEAN} Close-up of his face and shoulders: the polished broadcast frame of a television commercial, exactly what the camera sees. He speaks to the lens with calm assurance, ${SET_SP} softly blurred behind him. No crew, cameras, lights, microphones or screens anywhere in the picture. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },
  { id: 'y-offscript', group: 'scene', ref: 'welcoming', aspect: '3:2', prompt: `Draw the same man as in the reference picture: ${FACE_Y}, in ${SUIT_SP}. ${KEEP_Y} ${CLEAN} Medium shot, "off script": he has stepped off the bright set toward the camera, candid and warm, a relaxed half-smile as if speaking off the record, one hand loosely raised. Behind him the studio shows: softbox lights on stands, a large broadcast camera, cables on the floor, and the edge of ${SET_SP}. ${NO_MAPS} ${PALETTE_W} ${NO_WORDS} ${STYLE_W}` },

  // @garance's podium and crowd pictures, clean-shaven in the on-camera look (owner, 2026-11-30), each from his own picture.
  { id: 'gc-hall', group: 'scene', ref: 'garance-hall', aspect: '3:2', prompt: `${REDRAW} The man at the centre is ${FACE_Y}. ${CLEAN} He wears his official dress: a long navy coat with a high standing collar and gold trim, a small lilac flower at the collar, over a white waistcoat and shirt, with no purple panels. ${CALM} ${EMBLEM} ${NO_WORDS}` },
  { id: 'gc-podium-pyramid', group: 'scene', ref: 'garance-podium-pyramid', aspect: '3:2', prompt: `${REDRAW} The man at the centre is ${FACE_Y}. ${CLEAN} His suit is deep navy, over an ivory waistcoat, a white shirt and a navy tie, with a small lilac flower on the lapel. ${CALM} ${EMBLEM} ${NO_WORDS}` },
  { id: 'gc-podium-black', group: 'scene', ref: 'garance-podium-black', aspect: '3:2', prompt: `${REDRAW} The man at the centre is ${FACE_Y}. ${CLEAN} He keeps his black three-piece suit, white shirt and dark tie, with a small lilac flower on the lapel. The round emblem on the banners, the flag and the lectern becomes the invented gold mark. ${CALM} ${EMBLEM} ${NO_WORDS}` },
  { id: 'gc-podium-close', group: 'scene', ref: 'garance-podium-close', aspect: '3:2', prompt: `${REDRAW} The man at the centre is ${FACE_Y}. ${CLEAN} His suit is deep navy, over an ivory waistcoat, a white shirt and a navy tie, with a small lilac flower on the lapel. ${CALM} ${EMBLEM} ${NO_WORDS}` },

  // @garance's four again (owner, 2026-11-30), each from two references: his picture, then deb30fee for the face.
  { id: 'gd-hall', group: 'scene', ref: 'garance-hall', face: 'welcoming', aspect: '3:2', prompt: `${TWO} The man at the centre is ${FACE_Y}. ${CLEAN} He wears his official dress: a long navy coat with a high standing collar and gold trim, a small lilac flower at the collar, over a white waistcoat and shirt, with no purple panels. Every banner carries the snowflake emblem. ${CALM} ${SNOW} ${NO_WORDS}` },
  { id: 'gd-podium-pyramid', group: 'scene', ref: 'garance-podium-pyramid', face: 'welcoming', aspect: '3:2', prompt: `${TWO} The man at the centre is ${FACE_Y}. ${CLEAN} His suit is deep navy, over an ivory waistcoat, a white shirt and a navy tie, with a small lilac flower on the lapel. The banners and the lectern carry the snowflake emblem. ${CALM} ${SNOW} ${NO_WORDS}` },
  { id: 'gd-podium-black', group: 'scene', ref: 'garance-podium-black', face: 'welcoming', aspect: '3:2', prompt: `${TWO} The man at the centre is ${FACE_Y}. ${CLEAN} He keeps his black three-piece suit, white shirt and dark tie, with a small lilac flower on the lapel. The banners, the flag and the lectern carry the snowflake emblem in place of the globe. ${CALM} ${SNOW} ${NO_WORDS}` },
  { id: 'gd-podium-close', group: 'scene', ref: 'garance-podium-close', face: 'welcoming', aspect: '3:2', prompt: `${TWO} The man at the centre is ${FACE_Y}. ${CLEAN} His suit is deep navy, over an ivory waistcoat, a white shirt and a navy tie, with a small lilac flower on the lapel. The banners and the lectern carry the snowflake emblem. Leave out the gold armillary sphere at the right edge: a tall potted plant stands there instead. ${CALM} ${SNOW} ${NO_WORDS}` },

  // @garance's four once more (owner, 2026-12-01): his own emblem in place of the snowflake.
  { id: 'ge-hall', group: 'scene', ref: 'garance-hall', face: 'welcoming', aspect: '3:2', prompt: `${TWO} The man at the centre is ${FACE_Y}. ${CLEAN} He wears his official dress: a long navy coat with a high standing collar and gold trim, a small lilac flower at the collar, over a white waistcoat and shirt, with no purple panels. Every banner carries the emblem. ${CALM} ${MARK} ${NO_WORDS}` },
  { id: 'ge-podium-pyramid', group: 'scene', ref: 'garance-podium-pyramid', face: 'welcoming', aspect: '3:2', prompt: `${TWO} The man at the centre is ${FACE_Y}. ${CLEAN} His suit is deep navy, over an ivory waistcoat, a white shirt and a navy tie, with a small lilac flower on the lapel. The banners and the lectern carry the emblem. ${CALM} ${MARK} ${NO_WORDS}` },
  { id: 'ge-podium-black', group: 'scene', ref: 'garance-podium-black', face: 'welcoming', aspect: '3:2', prompt: `${TWO} The man at the centre is ${FACE_Y}. ${CLEAN} He keeps his black three-piece suit, white shirt and dark tie, with a small lilac flower on the lapel. The banners, the flag and the lectern carry the emblem in place of the globe. ${CALM} ${MARK} ${NO_WORDS}` },
  { id: 'ge-podium-close', group: 'scene', ref: 'garance-podium-close', face: 'welcoming', aspect: '3:2', prompt: `${TWO} The man at the centre is ${FACE_Y}. ${CLEAN} His suit is deep navy, over an ivory waistcoat, a white shirt and a navy tie, with a small lilac flower on the lapel. The banners and the lectern carry the emblem, as in the first picture. Leave out the gold armillary sphere at the right edge: a tall potted plant stands there instead. ${CALM} ${MARK} ${NO_WORDS}` },
];

/**
 * One picture from two references, through the gateway as closedImage does (the endpoint list read first; the gateway
 * options asserted on the body): GPT Image's edits take several pictures, in order.
 */
async function closedImageTwo(prompt: string, first: { bytes: Buffer; contentType: string }, second: { bytes: Buffer; contentType: string }, aspect: string) {
  const key = process.env.AI_GATEWAY_API_KEY;
  if (!key) throw new Error('no AI_GATEWAY_API_KEY');
  const { refusal, retention } = await retentionCheck(MODEL);
  if (refusal || !retention) throw new Error(refusal ?? 'no retention recorded; not calling');
  const req = closedImageRequest(MODEL, prompt, first, aspect);
  (req.body as { images: { image_url: string }[] }).images.push({ image_url: `data:${second.contentType};base64,${second.bytes.toString('base64')}` });
  assertGatewayOptions(MODEL, req.body);
  const res = await fetch(req.url, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(req.body) });
  const body = (await res.json().catch(() => ({}))) as any;
  if (!res.ok || !body.data?.[0]?.b64_json) throw new Error(`${MODEL} ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
  return { bytes: Buffer.from(body.data[0].b64_json, 'base64'), requestId: body.providerMetadata?.gateway?.generationId ?? null,
    costUsd: Number(body.providerMetadata?.gateway?.cost ?? WORST_USD), settings: { ...req.settings, images_in: 2, retention } as Record<string, unknown> };
}

function arg(name: string): string | undefined {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
}

interface LedgerRow { id: string; at: string; costUsd: number; requestId: string | null; sha256: string; file: string; ref: { from: string; sha256: string }; refs?: { from: string; sha256: string; used_for: string }[]; prompt: string; model: string; settings: Record<string, unknown> }

function readLedger(path: string): LedgerRow[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as LedgerRow);
}

async function refBytes(ref: Ref, out: string, ledger: LedgerRow[]): Promise<{ bytes: Buffer; contentType: string; from: string }> {
  if (GARANCE[ref]) {
    return { bytes: readFileSync(GARANCE[ref].path), contentType: 'image/jpeg', from: GARANCE[ref].what };
  }
  if (ref === 'poster' || ref === 'welcoming') {
    const src = ref === 'poster' ? POSTER : WELCOMING;
    const res = await fetch(src.url);
    if (!res.ok) throw new Error(`${ref} ${res.status}`);
    return { bytes: Buffer.from(await res.arrayBuffer()), contentType: 'image/jpeg', from: src.page };
  }
  // The latest kept picture of that id (a redo replaces it by being the newer row).
  const row = [...ledger].reverse().find((r) => r.id === ref);
  if (!row) throw new Error(`${ref} hasn't been made yet; make it first`);
  return { bytes: readFileSync(join(out, row.file)), contentType: 'image/png', from: row.file };
}

async function main() {
  const out = arg('out');
  if (!out) throw new Error('--out=<folder> is required');
  const ids = arg('ids')?.split(',').filter(Boolean);
  const go = process.argv.includes('--go');
  const shots = ids ? SHOTS.filter((s) => ids.includes(s.id)) : SHOTS;
  if (ids && shots.length !== ids.length) throw new Error(`unknown id in --ids (known: ${SHOTS.map((s) => s.id).join(', ')})`);
  mkdirSync(out, { recursive: true });
  const ledgerPath = join(out, 'ledger.jsonl');
  const spent = () => readLedger(ledgerPath).reduce((t, r) => t + r.costUsd, 0);
  console.log(`${shots.length} picture(s); spent so far $${spent().toFixed(3)} of the $${CAP_USD} cap; worst case $${(shots.length * WORST_USD).toFixed(2)}`);
  if (!go) {
    for (const s of shots) console.log(`\n[${s.id}] ref ${s.ref}, ${s.aspect}\n${s.prompt}`);
    console.log('\nDry run: nothing sent. Add --go to make them.');
    return;
  }
  for (const s of shots) {
    if (spent() + WORST_USD > CAP_USD) { console.log(`stop: ${s.id} would pass the $${CAP_USD} cap`); break; }
    const ref = await refBytes(s.ref, out, readLedger(ledgerPath));
    const face = s.face ? await refBytes(s.face, out, readLedger(ledgerPath)) : null;
    const made = face ? await closedImageTwo(s.prompt, ref, face, s.aspect) : await closedImage(MODEL, s.prompt, ref, { aspect: s.aspect });
    const sha = createHash('sha256').update(made.bytes).digest('hex');
    const n = readLedger(ledgerPath).filter((r) => r.id === s.id).length + 1;
    const file = `${s.id}${n > 1 ? `-${n}` : ''}.png`;
    writeFileSync(join(out, file), made.bytes);
    const row: LedgerRow = { id: s.id, at: new Date().toISOString(), costUsd: made.costUsd, requestId: made.requestId, sha256: sha, file,
      ref: { from: ref.from, sha256: createHash('sha256').update(ref.bytes).digest('hex') },
      ...(face ? { refs: [
        { from: ref.from, sha256: createHash('sha256').update(ref.bytes).digest('hex'), used_for: 'the composition: setting, framing, pose, gesture and crowd, and the illustrated style' },
        { from: face.from, sha256: createHash('sha256').update(face.bytes).digest('hex'), used_for: 'the face only: its shape, eyes and glasses' },
      ] } : {}),
      prompt: s.prompt,
      model: 'GPT Image 2.5 Sunburst, a closed model by OpenAI', settings: made.settings };
    appendFileSync(ledgerPath, JSON.stringify(row) + '\n');
    console.log(`${file}  $${made.costUsd.toFixed(4)}  (total $${spent().toFixed(3)})`);
  }
}

main().catch((e) => { console.error(String(e?.message ?? e)); process.exit(1); });
