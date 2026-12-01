"""DRAFT. Builds plan.json for the first storyboard pass of the Episode 1 cold open (draft 3, 30 November 2026).

Written by the coding agent (Claude, a closed model by Anthropic), 2026-11-30, from the owner's script
(snowmoon-ep1-first-minute-v3.fountain) and his beats sheet (snowmoon-ep1-cold-open-v3-storyboard-beats.md, made with
Claude from his draft): 27 frames, key moments only. The frame list and the story beats are the owner's; every shot
description below is invented staging, as the beats sheet says of its own. Book facts are cited by block.

No model is called here. make.ts runs the jobs.

Jobs:
  D0-fin                      Fin's card (there is none: Fin is not in Fifteen Days; drawn from content/snowmoon/designs/characters/fin.json)
  D1-drone D2-mask D3-minpentai D4-foil   the four things with no design yet (one design frame each; the owner picks)
  P-A P-B                     the two room plates (dark room, floor -2; lit room, floor -1; same layout)
  F02 … F26                   the frames. F01 is P-A itself. F27 is the title card, made in code.
A frame that uses a design or a plate waits until picks.json names the picked take (make.ts refuses it before).
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
S = json.loads((HERE / 'style.json').read_text())

# Zei's base (owner, 2026-11-30: "Choose some of the cooler midjourney generated versions of the characters as base
# images"): "Zei at the railing", the owner's Midjourney v7 picture of 2026-11-27 (a closed model; recipe self-reported in
# /Users/nathan/starting-points-2026-11-27/01-zei.json; published as version 69026c8f-5843-45b1-84a2-763d68a4bf15), copied
# unchanged (sha256 bdafd4f0…). Chosen over his other Midjourney Zei, "Zei with Mu in the snow" (70c0a8c3…), which has Mu
# in it and a winter parka. There is no Midjourney Fin (owner, same message), so D0-fin draws one in this picture's style.
ZEI_CARD = 'adaptations/episode-1/cold-open-v3/storyboard/sent/zei-at-the-railing.png'
FIN_DESC = json.loads((HERE.parents[3] / 'content/snowmoon/designs/characters/fin.json').read_text())['descriptor']

# Short descriptions used in prompts, as Fifteen Days v2 named people by their look, never by name. Zei's is the
# Midjourney recipe's own text; the trousers (not in his picture) are from content/snowmoon/designs/characters/zei.json.
ZEI = 'the slim young man with spiky black hair with one blue streak and dark brown eyes, in an orange cropped zip jacket over a black top, with wide grey trousers'
ZEI_SENT = 'Picture {n} is {who}: copy only that person\'s face, hair, skin and clothes, never the picture\'s pose, background or light.'
FIN = 'the stocky, shorter young man with a shaggy mop of copper-red hair and freckles, in a cherry-red hooded poncho-shell with glowing yellow seams, with a rounded backpack'
Z = 'the slim young man'
F = 'the stocky young man'

DESIGN_SENT = {
    'D1-drone': 'Picture {n} is the design of the drone: copy its shape, proportions, colours and details exactly, never the sheet\'s layout, background or number of views; the drone appears exactly once.',
    'D2-mask': 'Picture {n} is the design of the masked security guard: copy his uniform, mask and watch exactly, never the sheet\'s layout, background or number of views; he appears exactly once.',
    'D3-minpentai': 'Picture {n} is the design of the two-sided game box and its hologram: copy the box, its two lids and the hologram\'s look exactly, never the sheet\'s layout, background or number of views; the box appears exactly once.',
    'D4-foil': 'Picture {n} is the design of the foil: copy its surface, sheen, seams and its band of blank printed rectangles exactly; the rectangles stay empty.',
}
PLATE_SENT = 'Picture {n} shows how the place looks: take its layout, colours, materials and light; it has nobody in it.'
PLATE_SAME_CAMERA = 'Picture {n} is this room from this exact camera: keep its framing, chairs, aisle, ceiling, projector, walls and door exactly where they are there; it has nobody in it.'


def person(n: int, ref: str) -> str:
    # Zei's base is a picture, not a sheet; Fin's (D0-fin) is a sheet, sent with v2's own sentence.
    return ZEI_SENT.format(n=n, who=ZEI) if ref == 'zei' else S['person_ref'].format(n=n, who=FIN)


def frame(fid, frame_no, round_no, shot, refs, light, *, people=0, poster=False, street=False, faces=True,
          plate_mode='look', notes=None, lettering=None, book=None):
    """refs: ordered list of 'zei', 'fin', a design id, 'P-A' or 'P-B'."""
    parts = [S['open'], shot, light]
    if people and faces:
        parts.append(S['faces'])
    sent = []
    for i, r in enumerate(refs, start=1):
        if r in ('zei', 'fin'):
            sent.append(person(i, r))
        elif r in DESIGN_SENT:
            sent.append(DESIGN_SENT[r].format(n=i))
        elif r in ('P-A', 'P-B'):
            sent.append((PLATE_SAME_CAMERA if plate_mode == 'same' else PLATE_SENT).format(n=i))
    parts += sent
    if people:
        parts += [S['count'][str(people)], S['others'], S['ground']]
    parts.append(S['style'])
    parts.append(S['signs_street'] if street else S['signs'])
    parts.append(S['no_text_poster'] if poster else S['no_text'])
    parts += [S['close'], S['tail']]
    return {
        'id': fid, 'frame': frame_no, 'stage': 'frame', 'round': round_no, 'crop': '16:9', 'refs': [ref_of(r) for r in refs],
        'prompt': ' '.join(p for p in parts if p), 'lettering': lettering, 'book': book or [], 'notes': notes,
    }


def ref_of(r: str) -> dict:
    if r == 'zei':
        return {'file': ZEI_CARD, 'what': "Zei at the railing (the owner's Midjourney picture, 2026-11-27; version 69026c8f)"}
    if r == 'fin':
        return {'job': 'D0-fin', 'what': "Fin's card (this pass's design D0-fin, the owner's pick)"}
    return {'job': r, 'what': f'{r}, the owner\'s pick'}


jobs = []

# ---- Round 1: Fin's card, the four designs, the two plates ----------------------------------------------------------
jobs.append({
    'id': 'D0-fin', 'frame': None, 'stage': 'design', 'round': 1, 'crop': None,
    'refs': [{'file': ZEI_CARD, 'what': "Zei at the railing (the owner's Midjourney picture), for its drawing style only"}],
    'prompt': ' '.join([
        'A character reference sheet for one person, on a plain flat warm-grey background: the same young man drawn three times at the same scale, side by side: a full-body front view, a full-body three-quarter view, and a head-and-shoulders close-up with a friendly closed-mouth smile; neutral standing poses, even light, the face drawn in full in every view.',
        'He is ' + FIN_DESC + '.',
        'Picture 1 shows the drawing style of this story: draw him in exactly that style, with its raw, scratchy ink line, textured hatching, bold shapes and colour treatment, at the same level of finish. Picture 1 is a different person: copy only its drawing style, never his face, hair, skin, clothes, pose, background or light. Every view is the same person.',
        'No text, no lettering, no writing, no logos, no numbers.',
    ]),
    'book': ['c2-b2 (Fin is Zei\'s friend)', 'c4-b27 (his backpack)'],
    'notes': 'There is no Fin card and no Midjourney Fin (owner, 2026-11-30). His look is the invented starting point in content/snowmoon/designs/characters/fin.json ("The book does not describe his appearance"), drawn in the style of the Midjourney Zei so the two boys match. Not cropped: a card.',
})
jobs.append({
    'id': 'D1-drone', 'frame': None, 'stage': 'design', 'round': 1, 'crop': None, 'refs': [],
    'prompt': ' '.join([
        'A design sheet for one aircraft, on a plain flat light-grey background: the same unmanned drone drawn three times at the same scale, a side view, a view from above, and a three-quarter view from the front and below, evenly lit.',
        'It is sleek and windowless, built for very high altitude and great speed: a long, narrow blended body with swept wings, two electric turbines in smooth ducted housings with a faint cold blue glow at their intakes, matte pale grey-white skin with darker grey panel lines, no cockpit and no windows.',
        'Its design is unfamiliar, not any real aircraft. No markings, no insignia, no flags. No people.',
        S['style'], S['no_text'], 'Draw it as a finished comic design sheet: inked outlines, painted flat colour.',
    ]),
    'book': [], 'notes': 'The Arctic drone. Used by F03, F04, F11, F19. The Arctics are never shown.',
})
jobs.append({
    'id': 'D2-mask', 'frame': None, 'stage': 'design', 'round': 1, 'crop': None, 'refs': [],
    'prompt': ' '.join([
        'A design sheet for one character, on a plain flat light-grey background: the same security guard drawn three times from the waist up, a front view, a three-quarter view and a profile, in a neutral pose, evenly lit.',
        'He wears a plain dark grey security uniform with a high collar and a small watch on his left wrist, and a smooth full-face mask in matte charcoal grey that covers his whole head and face, with two narrow horizontal eye slits and nothing else: no mouth, no nose, no other openings; nothing of him shows but a glint of eyes in the slits\' shadow.',
        'No badges, no insignia, no logos.',
        S['style'], S['no_text'], 'Draw it as a finished comic design sheet: inked outlines, painted flat colour.',
    ]),
    'book': [], 'notes': 'The guard\'s mask. Used by F12, F13.',
})
jobs.append({
    'id': 'D3-minpentai', 'frame': None, 'stage': 'design', 'round': 1, 'crop': None, 'refs': [],
    'prompt': ' '.join([
        'A design sheet for one object, on a plain flat light-grey background, drawn three times at the same scale.',
        'First, closed: a flat portable box with rounded corners, about the size of a closed laptop, matte warm grey with a softly glowing seam around its edge.',
        'Second, open: it opens both ways, like a laptop with two lids, one hinged on each long edge, each lid tilted up toward a different side, so that two players would sit facing each other across it, each looking at his own lid; the lids show only abstract glowing shapes.',
        'Third, open and in play, seen from the side: above the box floats a glowing 3D holographic battlefield, a small square of terrain with hills, tiny glowing units, walls and towers in two colours, cyan for one side and amber for the other, and drifting clouds and darkness hiding the far half of the land.',
        'No people, no hands.',
        S['style'], S['no_text'], 'Draw it as a finished comic design sheet: inked outlines, painted flat colour, glowing lights.',
    ]),
    'book': [], 'notes': 'The portable Minpentai box and its hologram. Cyan and amber as in Fifteen Days\' hall. Used by F05 to F08.',
})
jobs.append({
    'id': 'D4-foil', 'frame': None, 'stage': 'design', 'round': 1, 'crop': None, 'refs': [],
    'prompt': ' '.join([
        'A material study in one picture: a section of a bare concrete wall covered with thick anti-transmission foil, a material that blocks wireless signals, hastily applied in overlapping sheets taped at the seams, slightly crinkled, with a shimmering metallic surface and a faint rainbow sheen where the light catches it.',
        'Running across each sheet, a printed repeating band of plain empty rectangles, the kind where a maker\'s name is printed along a roll, left completely blank.',
        'In the top right corner, the corner of a colourful painted poster stuck on top of the foil peels away, curling forward, showing the foil behind it.',
        'Even, neutral light.',
        S['style'], S['no_text_poster'], 'Draw it as a finished comic panel: inked outlines, painted flat colour.',
    ]),
    'book': ['c2-b4 (anti-transmission foil blocks wireless signals)', 'c2-b38 (a thick, hastily organized layer of it on the classroom walls)'],
    'notes': 'The privacy foil. The blank rectangles are where "PRIVACY FOIL" (the script\'s words) is lettered in code on F02. Used by F02, F23.',
})

POSTER = 'a big, colourful poster: cute cartoon animals playing with electronic gadgets and chemistry lab equipment, with a backdrop of green trees and blue skies, the animals talking in empty speech bubbles'
ROOM = 'five rows of plain chairs with small fold-down writing tablets and an aisle down the middle, a low concrete ceiling with a ceiling-mounted projector and flat light panels, bare concrete side walls, and a closed door at the back of the right-hand wall with a narrow window'
jobs.append({
    'id': 'P-A', 'frame': 1, 'stage': 'plate', 'round': 1, 'crop': '16:9', 'refs': [],
    'prompt': ' '.join([
        S['open'],
        'Wide shot (WS) from the back of the room at sitting height, looking toward the front wall. An empty basement classroom two floors underground, with the lights off, silent and still: ' + ROOM + '.',
        'On the front wall, ' + POSTER + '. At the poster\'s edges, shimmering metallic foil shows on the wall behind it.',
        'The only light is a faint cold grey light from the door\'s narrow window: deep soft shadows, the poster\'s colours muted in the dark. No people anywhere.',
        S['style'], S['signs'], S['no_text_poster'], S['close'], S['tail'],
    ]),
    'book': ['c2-b38 (the poster\'s look: the book\'s words for the classroom wall pictures)'],
    'notes': 'The dark room (floor -2). Frame 01 is this plate. Reused by F02, F10, F23, and by P-B for the shared layout. The poster\'s place (the empty room, not the class) is the owner\'s script; its look is the book\'s (c2-b38).',
})
jobs.append({
    'id': 'P-B', 'frame': None, 'stage': 'plate', 'round': 1, 'crop': '16:9',
    'refs': [{'job': 'P-A', 'what': 'the dark room, for the shared layout', 'provisional': True}],
    'prompt': ' '.join([
        S['open'],
        'Picture 1 is the room on the floor below. This is a different room with the same layout: keep Picture 1\'s camera, framing, chairs, aisle, ceiling, projector, side walls and door exactly where they are there.',
        'What is different here: the lights are on, flat warm-white light from the ceiling panels; there is no poster and no foil showing: the front wall is plain pale grey; the projector is on, its beam crossing the room to a pale screen on the front wall, which shows a simple abstract diagram of small dots with short arrows and nothing else; a plain lectern stands at the front left.',
        'No people anywhere.',
        S['style'], S['signs'], S['no_text'], S['close'], S['tail'],
    ]),
    'book': ['c2-b35, c2-b37 (the class meets in the opposite room on floor -1)'],
    'notes': 'The lit room (floor -1), empty. Made from P-A\'s first take in round 1 (provisional), so the layout matches; if the owner replaces P-A, P-B is redrawn. Reused by F20 to F26.',
})

# ---- Round 1: the two Zei-only frames that need no design and no plate ---------------------------------------------
jobs.append(frame('F09', 9, 1,
    'Close-up (CU) of ' + Z + ' giving a small, confident smirk, his mouth closed, one corner of it up.',
    ['zei'], 'Warm late-morning sunlight on his face; the park with its trees soft and out of focus behind him.', people=1))
jobs.append(frame('F15', 15, 1,
    'Close shot (CS) through a shop window: on display behind the glass, a small compute box, a compact dark machine with a softly glowing seam, on a plain stand; on the glass, the faint reflection of ' + Z + ', looking at it, lingering.',
    ['zei'], 'Daylight from the street behind him; the shop inside is dim.', people=1, street=True,
    book=['c2-b3 (low-rise electronics shops and tiny factories)']))

# ---- Round 2: everything that uses a design, Fin's card or a plate ----------------------------------------------------
jobs.append(frame('F02', 2, 2,
    'Close-up (CU) of the top right corner of the poster on the front wall of the dark, empty classroom: the poster\'s corner peels away from the wall, curling forward, and shimmering metallic foil shows behind it.',
    ['P-A', 'D4-foil'], 'Faint cold grey light from the side catches the foil\'s sheen.', poster=True,
    lettering='"PRIVACY FOIL" (the script\'s words), printed in repeat in the foil\'s blank rectangles, in code.'))
jobs.append(frame('F03', 3, 2,
    'Extreme wide shot (EWS), very high: an endless grey ocean far below under thin high cloud. Very small in the frame, high above the water, the drone flies fast.',
    ['D1-drone'], 'Cold, flat daylight.', notes='No land, no ships, no people.'))
jobs.append(frame('F04', 4, 2,
    'Close shot (CS), in the air beside it: the drone, flying very fast, fills most of the frame, seen three-quarter from the front and below; its electric turbines glow faint blue at the intakes; motion blur on the streaked cloud behind it. No people.',
    ['D1-drone'], 'Cold grey sky.'))
jobs.append(frame('F05', 5, 2,
    'Wide shot (WS) in a park in Pafogai Du. Two young men of about eighteen, best friends, sit astride a long park bench facing each other, hunched over the open two-sided game box set between them on the bench; above it floats its glowing holographic battlefield, clouds and darkness hiding the land ahead. ' + Z[0].upper() + Z[1:] + ' (on the left) stares at the board, locked in, fingers moving; ' + F + ' (on the right) glances up at him. Any other people in the park are small and far away.',
    ['zei', 'fin', 'D3-minpentai'], 'Warm late-morning sunlight through the trees, dappled light on the grass.', people=2))
jobs.append(frame('F06', 6, 2,
    'Close-up (CU) of ' + Z + ', locked in: eyes down on the board below the frame, barely blinking, intense focus, his mouth closed.',
    ['zei', 'D3-minpentai'], 'His face lit from below by the cyan and amber glow of the hologram; sunlight and trees soft behind him.', people=1))
jobs.append(frame('F07', 7, 2,
    'Low-angle wide shot from the grass, looking up past the two young men astride the bench, bent over the glowing game box, toward a bright sky. Low over the park, a slow, ordinary civilian rotor drone passes: boxy, with four exposed propellers on short arms, a scuffed white and yellow plastic body and a small cargo pod underneath, clumsy and slow, nothing sleek and nothing military. Neither young man looks up.',
    ['zei', 'fin', 'D3-minpentai'], 'Sunny sky, warm daylight.', people=2,
    notes='The rotor drone must look nothing like the Arctic drone, so D1-drone is not sent here.',
    book=['c2-b10 (a friendly security drone overhead)']))
jobs.append(frame('F08', 8, 2,
    'Insert, close on the open game box from above at a slant: in the hologram above it, one side\'s small glowing units have swung into a line, closing in for the kill on the other\'s; a hand in a cherry-red sleeve with glowing yellow seams is pushing a lid down to close the box, the hologram flickering out. Only that one hand and sleeve of a person show.',
    ['fin', 'D3-minpentai'], 'Sunlight on the box.', faces=False))
jobs.append(frame('F10', 10, 2,
    'Wide shot from the back right corner of the room, by the door, at standing height: the same dark, empty classroom, seen from another place; the rows of chairs run away diagonally; the poster is small on the far wall. Silent and still. Keep every chair, wall, the ceiling, the door and the poster exactly as they are in Picture 1: only the camera moves. No people.',
    ['P-A'], 'Faint cold grey light from the door\'s narrow window.', poster=True))
jobs.append(frame('F11', 11, 2,
    'High wide shot: the drone, small, crossing from sea to land: grey water meeting a pale shore below, then green hills and fields. No people, no town close up.',
    ['D1-drone'], 'Cold, clear daylight.'))
jobs.append(frame('F12', 12, 2,
    'Medium shot (MS) in a bare concrete corridor in a university basement, a closed door or two along the wall: the masked security guard stands still, facing the camera; only the narrow eye slits of the mask show anything of him.',
    ['D2-mask'], 'Cool fluorescent light from strips in the ceiling.', people=1, faces=False))
jobs.append(frame('F13', 13, 2,
    'Close shot (CS) on the masked security guard in the concrete corridor: he raises his left wrist close to the mask to read a small watch whose screen glows softly, blank; the mask\'s eye slits are turned down toward it.',
    ['D2-mask'], 'Cool fluorescent light.', people=1, faces=False,
    lettering='None yet: the script gives the guard\'s watch no words. Lettered only if the owner writes them.'))
jobs.append(frame('F14', 14, 2,
    'Wide moving shot down a narrow street in Pafogai Du: low-rise buildings with tiny electronics workshops and small factories, glowing shopfronts, stairways leading underground, hanging cables, trees shading the sidewalks; ' + Z + ' and ' + F + ' hurry along the sidewalk toward the camera, mid-stride. A few other people far down the street.',
    ['zei', 'fin'], 'Late-morning daylight, patches of shade under the trees.', people=2, street=True,
    book=['c2-b3 (electronics shops, tiny factories, stairways underground)', 'c2-b9 (trees shade the sidewalks)']))
jobs.append(frame('F16', 16, 2,
    'Medium two-shot on the shop street, walking: ' + F + ' looks at ' + Z + ' with a teasing question on his face; ' + Z + ' looks away, not answering, his mouth closed.',
    ['zei', 'fin'], 'Daylight; glowing shopfronts and trees soft behind them.', people=2, street=True))
jobs.append(frame('F17', 17, 2,
    'Insert: two wrists side by side, raised: on the left, the slim young man\'s wrist (a black cuff under an orange jacket sleeve), on the right, the stocky young man\'s wrist (a cherry-red sleeve with glowing yellow seams); each wears a small watch whose screen lights up at the same moment, blank and glowing. Only the two hands and sleeves show.',
    ['zei', 'fin'], 'Daylight; the street soft behind.', faces=False, street=True,
    lettering='"ROOM CHANGE. ROOM NUMBER DECRYPTING..." (the script\'s words) on both watch screens, in code.'))
jobs.append(frame('F18', 18, 2,
    'Wide shot from behind: ' + Z + ' and ' + F + ' sprint away down the street toward a large, plain university building at its end, the backpack bouncing.',
    ['zei', 'fin'], 'Late-morning daylight.', people=2, street=True))
jobs.append(frame('F19', 19, 2,
    'High wide shot, the fastest of the drone shots: the drone, small, streaks above dense city rooftops and courtyards: low-rise buildings, rooftop gardens, trees, a few taller blocks. No people visible.',
    ['D1-drone'], 'Cold daylight.', notes='Still open 3 in the script: keep or cut this shot.'))
jobs.append(frame('F20', 20, 2,
    'Wide shot from the front of the lit classroom, looking back toward the door: the door has just opened, and ' + Z + ' and ' + F + ' slip in at the back, out of breath. About twenty students sit in the rows, facing the camera and the front of the room, a few glancing back. On the wall by the door, a small blank room plate. Picture 1 shows this room from the back; this shot looks the other way.',
    ['P-B', 'zei', 'fin'], 'Flat warm-white light from the ceiling panels; the projector beam overhead.', people=2,
    lettering='Optional: "-1" on the room plate (the script\'s words), in code.'))
jobs.append(frame('F21', 21, 2,
    'Medium shot (MS) at the front of the lit classroom: the instructor, an older man with grey hair and glasses low on his nose, in plain dark clothes, stands by the lectern and looks over the top of his glasses toward the back of the room, a long pause; the projector\'s beam and the pale screen with its dots and arrows behind him.',
    ['P-B'], 'Flat warm-white classroom light and the projector\'s glow.', people=1,
    notes='The instructor has no card; his look here is invented for this frame.'))
jobs.append(frame('F22', 22, 2,
    'Close-up (CU) of ' + Z + ' sitting in a chair in the lit classroom, leaning back with a self-satisfied look, a small closed-mouth smile; other students soft and out of focus around him.',
    ['zei', 'P-B'], 'Flat warm-white classroom light.', people=1))
jobs.append(frame('F23', 23, 2,
    'Wide shot, the same camera as Picture 1: the dark, empty classroom at the instant its far wall bursts inward: chunks of concrete and dust blasting toward the camera, the poster tearing apart, the foil behind it flashing and shredding; chairs thrown. No people anywhere.',
    ['P-A', 'D4-foil'], 'The blast\'s orange-white light against the dark.', poster=True, plate_mode='same',
    book=['c2-b98, c2-b99 (a nearby room; part of the wall and the floor come down)']))
jobs.append(frame('F24', 24, 2,
    'Wide shot, the same camera as Picture 1: the lit classroom shakes; part of the side wall comes down in a burst of concrete and dust; dust pours from the ceiling; the students grip their desks and chairs, ducking; among them, in a row near the back, ' + Z + ' and ' + F + '.',
    ['P-B', 'zei', 'fin'], 'The lights flicker; dust hangs in the projector beam.', people=2, faces=False, plate_mode='same',
    book=['c2-b98, c2-b99']))
jobs.append(frame('F25', 25, 2,
    'Low, still shot at floor level: ' + Z + ' lies on the classroom floor beside his overturned chair, stunned, his left arm lying limp on the dusty floor; thick dust hangs in the projector\'s beam above him; broken concrete around. Very still. No blood.',
    ['zei', 'P-B'], 'The projector\'s beam through the dust; the room\'s light dimmed.', people=1, faces=False,
    book=['c2-b100 (a fragment of stone hits his arm)']))
jobs.append(frame('F26', 26, 2,
    'Close-up (CU), soft focus: ' + F + '\'s worried face emerging through thick dust, leaning down toward the camera, his mouth open mid-word, calling out.',
    ['fin'], 'Dust lit by the projector\'s beam.', people=1, faces=False,
    book=['c2-b107 (Fin, uninjured, finds him)']))

for j in jobs:
    j['draft'] = True
    j['assist'] = 'Prompt drafted by the coding agent (Claude, a closed model by Anthropic), 2026-11-30, from the owner\'s script and beats sheet; shot descriptions are invented staging.'
(HERE / 'plan.json').write_text(json.dumps({
    'about': 'DRAFT. Episode 1 cold open, draft 3: first storyboard pass. Built by build_plan.py; run by make.ts. F01 is P-A; F27 is a title card made in code.',
    'model': 'gpt-image-2.5-sunburst (GPT Image 2.5 Sunburst, OpenAI, a closed model), through scripts/lib/batch-model.ts',
    'jobs': jobs,
}, indent=1, ensure_ascii=False) + '\n')
r1 = [j['id'] for j in jobs if j['round'] == 1]
r2 = [j['id'] for j in jobs if j['round'] == 2]
print(len(jobs), 'jobs;', 'round 1:', len(r1), r1, '; round 2:', len(r2))
