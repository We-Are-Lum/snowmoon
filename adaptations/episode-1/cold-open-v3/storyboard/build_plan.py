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
# Owner, 2026-11-30, on D0-fin g1: "Fin, ok. Maybe sandy brown hair?" This pass only; fin.json is not changed.
assert 'a shaggy mop of copper-red hair' in FIN_DESC
FIN_DESC = FIN_DESC.replace('a shaggy mop of copper-red hair', 'a shaggy mop of sandy brown hair')

# Short descriptions used in prompts, as Fifteen Days v2 named people by their look, never by name. Zei's is the
# Midjourney recipe's own text; the trousers (not in his picture) are from content/snowmoon/designs/characters/zei.json.
ZEI = 'the slim young man with spiky black hair with one blue streak and dark brown eyes, in an orange cropped zip jacket over a black top, with wide grey trousers'
ZEI_SENT = 'Picture {n} is {who}: copy only that person\'s face, hair, skin and clothes, never the picture\'s pose, head tilt, grin, background or light. His head is held upright and level, not tilted to the side, and his expression is only what this shot describes.'
FIN = 'the stocky, shorter young man with a shaggy mop of sandy brown hair and freckles, in a cherry-red hooded poncho-shell with glowing yellow seams, with a rounded backpack'
Z = 'the slim young man'
F = 'the stocky young man'

DESIGN_SENT = {
    'D1-drone': 'Picture {n} is the design of the drone: copy its shape, proportions, colours and details exactly, never the sheet\'s layout, background or number of views; the drone appears exactly once.',
    'D2-mask': 'Picture {n} is the design of the guard: copy his face covering, eyes, clothes and watch exactly, never the sheet\'s layout, background or number of views; he appears exactly once.',
    'D3-minpentai': 'Picture {n} is the design of the two-player game case and its holograms: copy the case, its two screens standing back to back, and the holograms\' look exactly, never the sheet\'s layout, background or number of views; the case appears exactly once.',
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


DRONE_SHEET = 'A design sheet for one aircraft, on a plain flat light-grey background: the same unmanned Arctic drone drawn three times at the same scale, a view from above, a side view, and a three-quarter view from the front and below, evenly lit. It is built for very high altitude and great speed.'
DRONE_TAIL = 'No cockpit, no windows. Its design is strange and otherworldly, not any real aircraft. No markings, no insignia, no flags. No people. ' + S['style'] + ' ' + S['no_text'] + ' Draw it as a finished comic design sheet: inked outlines, painted flat colour.'
GUARD_SHEET = 'A design sheet for one character, on a plain flat light-grey background: the same man drawn three times from the waist up, a front view, a three-quarter view and a profile, in a neutral pose, evenly lit. He is a security guard who looks like a rebel trying to pass unnoticed: nondescript on purpose.'
GUARD_CLOTHES = 'Layered, practical, worn clothes in muted greys, dull olive and faded charcoal: a short utility jacket of an unfamiliar future cut over a hooded top, a plain cross-body strap, fingerless gloves, a small watch of an unfamiliar design on his left wrist; patched and mismatched, nothing that marks him out: no badges, no insignia, no logos, no bright colours, no patterns.'
GUARD_TAIL = S['style'] + ' ' + S['no_text'] + ' Draw it as a finished comic design sheet: inked outlines, painted flat colour.'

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
    # Owner on g1, 2026-11-30: "Fin, ok. Maybe sandy brown hair?" g2 is g1 with only the hair changed.
    'takes': {'g2': {
        'refs': [{'job': 'D0-fin', 'take': 'g1', 'what': 'Fin\'s card, take g1 (the owner\'s "Fin, ok")'}],
        'prompt': ' '.join([
            'Picture 1 is this character\'s reference sheet. Redraw it exactly: the same three views, layout, poses, face, freckles, expression, clothes, backpack, shoes, background and drawing style, with its raw, scratchy ink line and textured hatching.',
            'Change one thing only: his hair is sandy brown, a light, warm, sun-bleached brown, in the same shaggy mop as before.',
            'No text, no lettering, no writing, no logos, no numbers.',
        ]),
    }},
    'book': ['c2-b2 (Fin is Zei\'s friend)', 'c4-b27 (his backpack)'],
    'notes': 'There is no Fin card and no Midjourney Fin (owner, 2026-11-30). His look is the invented starting point in content/snowmoon/designs/characters/fin.json ("The book does not describe his appearance"), drawn in the style of the Midjourney Zei so the two boys match; sandy brown hair from take g2 (owner). Not cropped: a card.',
})
jobs.append({
    'id': 'D1-drone', 'frame': None, 'stage': 'design', 'round': 1, 'crop': None, 'refs': [],
    # Owner on g1, 2026-11-30: "Drone should have cool weird design. More arctic. Maybe like the bomber jets with flat
    # surfaces and angles. Snowflake. But doesn't have to have a pilot. So can be more weird shaped. And icicle missile
    # snowflake?" Two answers to pick from: g2 (this prompt) the snowflake, g3 (takes) the angular bomber.
    'prompt': ' '.join([
        DRONE_SHEET,
        'It has no pilot, so its shape is strange: seen from above it is a giant six-pointed snowflake. Six long, flat, angular arms radiate from a faceted central hub, each arm built of flat planes and sharp angles, like a faceted stealth aircraft, with smaller angular side-branches like a snowflake\'s.',
        'Its skin is matte white and pale ice-blue, frosted and crystalline, with thin frost along every edge. Electric turbines sit flush in the hub, glowing cold blue. Under each arm hangs a long, slender missile shaped like an icicle, translucent pale blue, tapering to a sharp point.',
        DRONE_TAIL,
    ]),
    'takes': {'g3': {'prompt': ' '.join([
        DRONE_SHEET,
        'It has no pilot, so its shape can be strange: a wide, low flying wing like a heavy bomber, built entirely of large flat faceted planes and sharp angles, its outline jagged like broken ice, with a six-pointed snowflake pattern cut into its upper surface.',
        'Its skin is matte ice-white and pale blue-grey, frosted, with crystalline edges. Electric turbines sit in angular intakes, glowing cold blue. Underneath, a weapons bay holds a cluster of icicle-shaped missiles, translucent pale blue, arranged in a six-pointed snowflake.',
        DRONE_TAIL,
    ])},
        # Owner on g2/g3, 2026-12-01: "The ship one feels better … the cargo bay opening … with the icicles underneath looks
        # cool. The very clear snowflake design on the top I don't want. I just would prefer the clean, smooth edges on the
        # top. It needs to be aerodynamic … the sort of B-2 bomber style is the best." g4 is g3 with a smooth, clean top.
        'g4': {'refs': [{'job': 'D1-drone', 'take': 'g3', 'what': 'the drone, take g3 (the owner\'s choice of the two)'}], 'prompt': ' '.join([
            'Picture 1 is this drone\'s design sheet. Redraw it with the same three views, layout and scale, the same frosted ice-white and pale blue-grey skin, the same glowing cold-blue intakes, and the same open bay underneath holding its cluster of long icicle-shaped pods, translucent pale blue, arranged in a six-pointed snowflake, exactly as they are.',
            'Change only its upper surface and its outline: the top is smooth, clean and aerodynamic, one continuous sleek surface with no snowflake pattern, no cut-outs and no jagged pieces; its edges are clean, long, straight and sharp: a smooth, flat flying wing, built for great speed at very high altitude.',
            DRONE_TAIL,
        ])}},
    'book': [], 'notes': 'The Arctic drone. Used by F03, F04, F11, F19. The Arctics are never shown.',
})
jobs.append({
    'id': 'D2-mask', 'frame': None, 'stage': 'design', 'round': 1, 'crop': None, 'refs': [],
    # Owner on g1, 2026-11-30: "Guards see their eyes. Or have googles. More rebel look. But trying to be nondesicript."
    # Two answers to pick from: g2 (this prompt) eyes showing over a face wrap, g3 (takes) goggles.
    'prompt': ' '.join([
        GUARD_SHEET,
        'His face is covered from the nose down by a wrapped, faded grey scarf, and a plain charcoal hood is pulled low over his brow, so only his eyes show: sharp, dark, watchful.',
        GUARD_CLOTHES, GUARD_TAIL,
    ]),
    'takes': {'g3': {'prompt': ' '.join([
        GUARD_SHEET,
        'He wears a close-fitting dark cap and smoky wraparound goggles with thin dull-metal frames over his eyes, his eyes faintly visible through the tinted lenses, and a matte grey cloth face covering over his nose and mouth.',
        GUARD_CLOTHES, GUARD_TAIL,
    ])},
        # Owner on g2/g3, 2026-12-01: "The second one is better. The baseball cap isn't right … it could have a hood on
        # instead … the sunglasses also look modern … The security guard really [needs] something that gives more of this
        # other world." g4 is g3 with a hood, otherworldly goggles and less present-day clothes.
        'g4': {'refs': [{'job': 'D2-mask', 'take': 'g3', 'what': 'the guard, take g3 (the owner\'s choice of the two)'}], 'prompt': ' '.join([
            'Picture 1 is this guard\'s design sheet. Redraw it with the same three views, layout and pose, the same grey cloth covering over his nose and mouth, and the same layered, patched, nondescript look in muted greys, dull olive and faded charcoal.',
            'Change: no cap: a soft, deep hood of an unfamiliar woven fabric is pulled up over his head. No sunglasses: instead, strange goggles of an otherworldly design, two round lenses of dark amber glass, faceted and layered, set in a curved frame of pale ceramic and dull bronze that fits close around his eyes, with small hinged extra lenses at the sides; his eyes are just visible through the lenses.',
            'His clothes take on unfamiliar far-future cuts, seams and materials, still plain, worn and unmarked, so that he clearly belongs to another world while trying to pass unnoticed: no badges, no insignia, no logos, no bright colours, no patterns.',
            GUARD_TAIL,
        ])}},
    'book': [], 'notes': 'The guard (the script: "A security-guard-like figure, masked"). Used by F12, F13.',
})
jobs.append({
    'id': 'D3-minpentai', 'frame': None, 'stage': 'design', 'round': 1, 'crop': None, 'refs': [],
    'prompt': ' '.join([
        'A design sheet for one object, on a plain flat light-grey background, drawn three times at the same scale.',
        # Owner on g1, 2026-11-30: "Minpentai should unfold with screens facing away from each other. Like battleship game."
        'First, closed: a flat portable case of an unfamiliar future design, about the size of a closed laptop, with rounded corners and a softly glowing seam around its edge.',
        'Second, unfolding: like a two-player guessing game in a carrying case, its lid splits along the middle and both halves swing up to stand upright back to back in the centre, a low wall of two screens facing away from each other, one toward each player, so that neither player can see the other\'s screen; each player\'s half of the case lies flat in front of his own screen.',
        'Third, in play, seen from the side: over each half, in front of its screen, floats that player\'s own small glowing 3D holographic battlefield, a square of strange terrain with tiny gliders streaking on light trails, walls of light cubes and slim towers, cyan pieces on one side of the wall and amber on the other; drifting clouds and darkness hide the far parts of each player\'s land. The screens show only abstract glowing shapes.',
        'No people, no hands.',
        S['style'], S['no_text'], 'Draw it as a finished comic design sheet: inked outlines, painted flat colour, glowing lights.',
    ]),
    # Owner on g2, 2026-12-01: "It needs a sharper barrier between the two … to protect each other's view … if you look at
    # your partners, you see nothing. On the side, observer can see both … I overall like the design as is."
    'takes': {'g3': {'refs': [{'job': 'D3-minpentai', 'take': 'g2', 'what': 'the game case, take g2 (the owner: "I overall like the design as is")'}], 'prompt': ' '.join([
        'Picture 1 is this two-player game case\'s design sheet. Keep the case itself, its colours, glowing seams, the screens standing back to back in the middle, and the two holographic battlefields (cyan on one side, amber on the other) as they are.',
        'Redraw the sheet as three views at the same scale. First, closed, as in Picture 1. Second, from one player\'s seat, looking over his own half: the barrier in the middle is taller and sharper, the two back-to-back screens edged with a thin, opaque, sharp-edged fin that rises well above the holograms, so neither player can see past it; in front of him his own battlefield floats bright and fully three-dimensional, in rich detail; of his partner\'s side, nothing at all shows beyond the barrier.',
        'Third, from the side, as an onlooker standing beside the table sees it: the tall, sharp barrier in the middle and both battlefields, one on each side of it, both visible.',
        'The screens show only abstract glowing shapes. No people, no hands.',
        S['style'], S['no_text'], 'Draw it as a finished comic design sheet: inked outlines, painted flat colour, glowing lights.',
    ])},
        # Owner on g3, 2026-12-01: "the minpentai holographic tech obscures the view of the opponents board, even if you look
        # over the barrier from your side." g4 is g3 with the opponent's side scrambled from a player's seat.
        'g4': {'refs': [{'job': 'D3-minpentai', 'take': 'g3', 'what': 'the game case, take g3'}], 'prompt': ' '.join([
            'Picture 1 is this game case\'s design sheet. Redraw it exactly: the same three views, layout, case, barrier, colours, holograms and setting.',
            'Change one thing: the hologram technology hides each player\'s battlefield from his opponent. In the second view, from one player\'s seat, his own battlefield in front of him stays bright, clear and fully three-dimensional; above and beyond the barrier, where his opponent\'s battlefield is, there is only a shimmering, unreadable haze of scrambled light, like frosted glass full of static, so that nothing of it can be made out, even looking over the top of the barrier. In the third view, from the side, the onlooker still sees both battlefields clearly.',
            S['no_text'], 'Draw it as a finished comic design sheet: inked outlines, painted flat colour, glowing lights.',
        ])}},
    'book': [], 'notes': 'The portable Minpentai box: screens back to back, a hologram over each half (owner, 2026-11-30). Cyan and amber, gliders, walls and towers as in Fifteen Days\' hall. Used by F05 to F08.',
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

# Owner on P-A g1, 2026-11-30: "More Erie empty classroom. Shot from Lowe angles close to walls and desks. Sense of
# perspective. More closeups too". The poster's animals are named ordinary animals (the book's pig and hamster, c2-b38,
# and others): g1's came out as invented creatures too close to a monster-collecting look.
POSTER = 'a big, colourful poster: cute cartoon animals playing with electronic gadgets and chemistry lab equipment, with a backdrop of green trees and blue skies (a round pink pig with a calculator, a hamster holding a vial of green liquid, a rabbit with a little robot, an owl with a magnifying glass), drawn simply, round and friendly, ordinary animals and not creatures or monsters, talking in empty speech bubbles'
ROOM = 'rows of sleek desks of an unfamiliar future design, each joined to its seat, moulded from a pale grey composite with softly rounded, organic edges, in rows with an aisle down the middle; a low ceiling of ribbed, curving stone-grey panels with dark recessed light strips and a ceiling-mounted projector; side walls of smooth poured stone with shallow curving ribs; a closed door in the right-hand wall near the back, with a narrow vertical window'
EERIE = 'Eerie, abandoned stillness: no sound, nothing moving, the room waiting. The lights are off. The only light is a faint cold blue-grey glow through the door\'s narrow window and a thin, dim emergency strip along the floor, throwing long shadows across the desks; a little dust hangs in the air.'
jobs.append({
    'id': 'P-A', 'frame': None, 'stage': 'plate', 'round': 1, 'crop': '16:9', 'refs': [],
    'prompt': ' '.join([
        S['open'],
        'Wide shot (WS), low, at the height of the desk tops, from the back left corner, the camera close beside the left wall so that the wall runs away into the room along the left edge of the frame, with strong perspective: an empty basement classroom two floors underground: ' + ROOM + '.',
        'On the front wall, ' + POSTER + '. At the poster\'s edges, shimmering metallic foil shows on the wall behind it.',
        EERIE, 'No people anywhere.',
        S['style'], S['signs'], S['no_text_poster'], S['close'], S['tail'],
    ]),
    'book': ['c2-b38 (the poster\'s look: the book\'s words for the classroom wall pictures, and its pig and hamster)'],
    'notes': 'The dark room (floor -2), the plate: reused by F01, F01b, F02, F10, F10b, F23, and by P-B for the shared layout. The poster\'s place (the empty room, not the class) is the owner\'s script; its look is the book\'s (c2-b38). Take g1 was a level wide shot; g2 is low and close to the wall (owner).',
})
jobs.append({
    'id': 'P-B', 'frame': None, 'stage': 'plate', 'round': 1, 'crop': '16:9',
    'refs': [{'job': 'P-A', 'what': 'the dark room, for the shared layout', 'provisional': True}],
    'prompt': ' '.join([
        S['open'],
        'Picture 1 is the room on the floor below. This is a different room with the same layout: keep Picture 1\'s camera, framing, desks, aisle, ceiling, projector, walls and door exactly where they are there.',
        'What is different here: the lights are on, a cool, even white light from the ceiling strips; there is no poster and no foil showing: the front wall is plain and pale; the projector is on, its beam crossing the room to a pale screen on the front wall, which shows a simple abstract diagram of small dots with short arrows and nothing else; a lectern of an unfamiliar design stands at the front.',
        'No people anywhere.',
        S['style'], S['signs'], S['no_text'], S['close'], S['tail'],
    ]),
    'book': ['c2-b35, c2-b37 (the class meets in the opposite room on floor -1)'],
    # Owner on g2, 2026-12-01: "The projector is shining in the wrong direction … it looks too clear … It's losing the
    # texture when the lights are on." g3 is drawn from P-A g2 again with both fixed.
    'takes': {'g3': {'prompt': ' '.join([
        S['open'],
        'Picture 1 is the room on the floor below. This is a different room with the same layout: keep Picture 1\'s camera, framing, desks, aisle, ceiling, walls and door exactly where they are there, and keep all of its texture: the grain, cracks and curving ribs of the stone, the worn desk surfaces, the ink hatching, and the depth of its shadows.',
        'What is different here: the lights are on, but the light is not flat or clean: a warm, uneven light from the ceiling strips, with soft pools of light and real shadows under the desks and along the walls, and a little haze in the air. There is no poster and no foil: the front wall is plain.',
        'The projector hangs from the ceiling facing the front wall; its beam, visible in the haze, travels forward, away from the camera, from the projector to a pale screen on the front wall, which shows a simple abstract diagram of small dots with short arrows and nothing else. A lectern of an unfamiliar design stands at the front.',
        'No people anywhere.',
        S['style'], S['signs'], S['no_text'], S['close'], S['tail'],
    ])},
        'g4': {'refs': [{'job': 'P-B', 'take': 'g3', 'what': 'the lit room, take g3'}], 'prompt': ' '.join([
            'Picture 1 is this room. Redraw it exactly: the same camera, framing, desks, walls, ceiling, door, screen, light, haze, texture and drawing.',
            'Change one thing only: the projector hanging from the ceiling is turned around to face the front wall, its lens pointing at the screen, away from the camera, so that we see its back and side; a faint beam of light in the haze runs from its lens forward to the screen.',
            'No people anywhere.', S['no_text'], S['tail'],
        ])}},
    'notes': 'The lit room (floor -1), empty. Made from P-A\'s newest take (provisional), so the layout matches; if the owner replaces P-A, P-B is redrawn. Reused by F20 to F26.',
})
# Frame 01, no longer the plate itself (owner: low angles, close to the desks, a sense of perspective).
jobs.append(frame('F01', 1, 1,
    'Low-angle shot (LA) from the floor of the aisle, the camera just above the floor beside the first desk\'s base, looking along the aisle between the rows of empty desks toward the front wall: the nearest desks loom huge and dark in the foreground and the rows shrink away with strong perspective to the poster, small and colourful, on the far wall. The same room as Picture 1: keep its desks, ceiling, walls, door and poster as they are there. ' + EERIE + ' No people anywhere.',
    ['P-A'], '', poster=True))
jobs[-1]['refs'][0]['provisional'] = True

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
    'Wide shot (WS) in a park in Pafogai Du. Two young men of about eighteen, best friends, sit astride a long park bench facing each other, hunched over the open game case set between them on the bench: its two screens stand back to back in the middle like a low wall, each facing its own player, so neither can see the other\'s; over each player\'s half floats his own small glowing holographic battlefield, clouds and darkness hiding the land ahead; from either player\'s side, the other\'s battlefield shows only as a shimmering haze of scrambled light. ' + Z[0].upper() + Z[1:] + ' (on the left) stares at the board, locked in, fingers moving; ' + F + ' (on the right) glances up at him. Any other people in the park are small and far away.',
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
    'Insert, close on the open game case from above at a slant, its two screens standing back to back: in the hologram on one side, one player\'s small glowing pieces have swung into a line, closing in for the kill; a hand in a cherry-red sleeve with glowing yellow seams is pushing the screens down to fold the case shut, the holograms flickering out. Only that one hand and sleeve of a person show.',
    ['fin', 'D3-minpentai'], 'Sunlight on the box.', faces=False))
jobs.append(frame('F01b', 1, 2,
    'Close-up (CU), low, across the top of an empty desk: its pale, rounded surface fills the near foreground, a thin film of dust on it; beyond it, out of focus, the rows of empty desks fall away into the dark and the poster\'s colours glow faintly on the far wall. The same room as Picture 1. No people anywhere.',
    ['P-A'], 'Eerie stillness; faint cold blue-grey light grazing the desk top.', poster=True,
    notes='Added (owner, 2026-11-30: "More closeups too"). Between frames 01 and 02.'))
jobs.append(frame('F10', 10, 2,
    'Low shot, the camera pressed close against the right-hand wall near the door, the wall running away beside the camera into the dark: the rows of empty desks recede at a steep angle; the poster is small at the far end. Shorter, still. Keep every desk, wall, the ceiling, the door and the poster exactly as they are in Picture 1: only the camera moves. No people.',
    ['P-A'], 'Eerie stillness; faint cold blue-grey light from the door\'s narrow window.', poster=True))
jobs.append(frame('F10b', 10, 2,
    'Close-up (CU) of the poster in the dark: one of its cheerful cartoon animals, the round pink pig with its calculator, and an empty speech bubble fill the frame, its bright colours dulled and cold in the gloom, its smile eerie in the empty room. The same poster as in Picture 1. No people anywhere.',
    ['P-A'], 'Only a faint cold blue-grey light on it.', poster=True,
    notes='Added (owner, 2026-11-30: "More closeups too"). After frame 10.'))
jobs.append(frame('F11', 11, 2,
    'High wide shot: the drone, small, crossing from sea to land: grey water meeting a pale shore below, then green hills and fields. No people, no town close up.',
    ['D1-drone'], 'Cold, clear daylight.'))
jobs.append(frame('F12', 12, 2,
    'Medium shot (MS) in a bare corridor of smooth poured stone in a university basement, a closed door or two along the wall: the guard stands still, facing the camera, hooded, goggled and his face covered as in his design, watchful.',
    ['D2-mask'], 'Cool fluorescent light from strips in the ceiling.', people=1, faces=False))
jobs.append(frame('F13', 13, 2,
    'Close shot (CS) on the guard in the stone corridor: he raises his left wrist to read a small watch whose screen glows softly, blank; his goggled eyes are turned down toward it.',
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
# Owner, 2026-12-01, on F17 lettered: "Watch text is bad" (the script's words, nine pixels high on a small amber face).
# F17 keeps the two wrists lighting up, with no words; F17b is the script's INSERT - THEIR WATCHES: one face, close, with a
# dark glass screen that the words are set on in code, large and glowing.
jobs.append(frame('F17b', 17, 2,
    'Insert, extreme close-up, seen straight on: the face of the slim young man\'s watch from Picture 1 (the dark one with amber edges, on the wrist with the black cuff under the orange sleeve) fills most of the frame. Its octagonal screen is dark, glossy glass, switched on but blank: only a faint amber glow along its inner edge and a soft reflection of the sky, nothing else on it. A little of the wrist and the orange sleeve at the edges; the street far behind, soft and out of focus.',
    [], 'Daylight.', faces=False, street=True,
    lettering='"ROOM CHANGE. ROOM NUMBER DECRYPTING..." (the script\'s words, line 103), set large and glowing on the dark screen, in code.'))
jobs[-1]['refs'] = [{'job': 'F17', 'take': 'g1', 'what': 'frame 17, take g1, for the watch\'s design'}]
jobs[-1]['prompt'] = jobs[-1]['prompt'].replace('Detailed science fiction comic art', 'Picture 1 shows the two watches lighting up; this is a close-up of the one on the left. Detailed science fiction comic art', 1)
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
    ['fin', 'P-B'], 'Dust lit by the projector\'s beam; the wrecked classroom around him.', people=1, faces=False,
    book=['c2-b107 (Fin, uninjured, finds him)']))


# ---- Round 2 of notes (Nate, 2026-12-01: "Storyboard pass, round 2: notes from Nate") --------------------------------
# "Nothing gets deleted. Where I ask for a change, make a new version and keep the old one as an alternate." Each change
# below is a new take of the same job; the old takes stay, and the slideshow shows both.
BY = {j['id']: j for j in jobs}


def alt(fid, take, frame_job, refs_take=None, extra_ref=None, extra_sentence=None, insert_before='Detailed science fiction comic art'):
    """Attach frame_job's prompt and references as take `take` of job fid. refs_take pins plate references to a take."""
    refs = frame_job['refs']
    if refs_take:
        refs = [({**r, 'take': refs_take[r['job']]} if r.get('job') in refs_take else r) for r in refs]
    prompt = frame_job['prompt']
    if extra_ref:
        refs = refs + [extra_ref]
        prompt = prompt.replace(insert_before, extra_sentence + ' ' + insert_before, 1)
    BY[fid].setdefault('takes', {})[take] = {'prompt': prompt, 'refs': refs, 'why': frame_job.get('notes')}


# The game board rule: "The boys sit on opposite sides of the board, facing each other. From Fin's side, looking at Zei's
# face: you see only orange. Over Zei's shoulder: you see only blue. Side-on profile of both boys: you see both colours."
# "Make the bench and table clear in the redos." "Remove the floating islands from the sky in every park frame."
TABLE = ('a park table of an unfamiliar future design, its top one smooth slab on a sculpted base, with a long bench on each side of it; '
         + Z + ' and ' + F + ' sit on opposite benches, facing each other across the table, and the open game case lies flat on the table between them, its two screens standing back to back in the middle like a low wall. '
         + Z[0].upper() + Z[1:] + '\'s battlefield is blue and floats over his half; ' + F + '\'s is orange and floats over his.')
SKY = 'The sky is open and clear: no floating islands, no floating rocks, nothing in the air but clouds.'
PARK_LIGHT = 'Warm late-morning sunlight through the trees, dappled light on the grass.'
alt('F05', 'g2', frame('F05', 5, 2,
    'Wide shot (WS), side-on, both young men in profile, in a park in Pafogai Du: ' + TABLE + ' From this side both battlefields show, blue on one half and orange on the other. ' + Z[0].upper() + Z[1:] + ' stares at his board, locked in, fingers moving; ' + F + ' glances up at him. The table, the benches and how the two sit are clearly visible. Any other people in the park are small and far away. ' + SKY,
    ['zei', 'fin', 'D3-minpentai'], PARK_LIGHT, people=2, notes='Nate: "looks good, but I can\'t tell how they\'re sitting or what the board is resting on"; no floating islands.'))
alt('F06', 'g2', frame('F06', 6, 2,
    'Close-up (CU) from ' + F + '\'s side of the park table, past his orange battlefield floating in the near foreground and across the low wall of the two back-to-back screens, onto the face of ' + Z + ', who sits opposite, facing the camera: locked in, eyes down on his own board below the frame, barely blinking, intense, his mouth closed. From this side only orange shows: his own blue battlefield, behind the screens, is hidden, nothing of it but a faint shimmering haze; his face is lit blue from below by its glow. ' + SKY,
    ['zei', 'D3-minpentai'], 'Sunlight and trees soft behind him.', people=1,
    notes='Nate: "Zei is looking at the board from the side. Redo it from one of the two correct angles": here, from Fin\'s side, only orange.'))
alt('F07', 'g2', frame('F07', 7, 2,
    'Low-angle wide shot from the grass at the end of the park table, side-on, looking up past the two young men, who sit on opposite benches facing each other across the table, bent over the glowing game case between them (from this side both battlefields show, blue and orange), toward a bright, open sky. Low over the park passes the small retro hover drone. Neither young man looks up. ' + SKY,
    ['zei', 'fin', 'D3-minpentai'], 'Sunny sky, warm daylight.', people=2,
    notes='Nate: "Put them on opposite sides. Keep the little retro hover drone exactly as it is; I like it."'),
    extra_ref={'job': 'F07', 'take': 'g1', 'what': 'frame 07, take g1, for its hover drone only'},
    extra_sentence='Picture 4 is this moment drawn before: copy only its small retro hover drone, exactly as it is there (its boxy yellow-and-white body, its four propellers on short arms, its little cargo pod), and nothing else from it: not the people\'s places, not the bench, not the sky.')
alt('F08', 'g2', frame('F08', 8, 2,
    'Insert, close on the open game case on the park table, from ' + Z + '\'s side at a slant: in his blue battlefield on the near half, his small glowing pieces have swung into a line, closing in for the kill. Beyond the screens, a hand in a cherry-red sleeve with glowing yellow seams folds the far half shut: that half\'s screen swings down on its own hinge and lies flat over its own half of the case, like closing one cover of a book. Each half of the case folds down separately and cleanly on its own hinge; nothing bends, squashes or crumples. Only that one hand and sleeve of a person show.',
    ['fin', 'D3-minpentai'], 'Sunlight on the case.', faces=False,
    notes='Nate: "the closing looks like he\'s squashing plastic. Each side of the case should fold down on its own."'))

# The drone's new order: 11's picture first, 03's second, and a new third shot in place of 19.
alt('F19', 'g2', frame('F19', 19, 2,
    'Extreme wide shot (EWS), very high: far, far below, a new coastline, grey sea meeting land, and just inland the first faint signs of a settlement: a few thin roads, small fields and a tiny cluster of low buildings, all tiny and far off. Very small in the frame, high above, the drone is just coming over the land. It still feels far away from any city. No spires, no towers. No people visible.',
    ['D1-drone'], 'Thin high cloud, cold daylight.',
    notes='Nate: "No drone over the city; that one is too low … the drone very high, a new coastline far below, just coming over land, the first signs of a settlement. It should still feel far off."'))

# The classrooms: "I expect a classroom shot to look towards the front, where the teacher stands. The screen belongs at
# the front and the door at the back." A new dark-room plate (P-A g3) with that layout, from P-A g2 for its look; the
# empty-room alternates of 01 and 10 from it; the lit room (P-B g5) from it; alternates of 22 and 24 in that lit room.
BY['P-A'].setdefault('takes', {})['g3'] = {
    'refs': [{'job': 'P-A', 'take': 'g2', 'what': 'the dark room, take g2 (Nate: "The vibe is right"), for its look'}],
    'prompt': ' '.join([
        S['open'],
        'Picture 1 is this room as drawn before: keep its look exactly, the materials, the curving stone ribs, the moulded desks, the dark, the cold blue-grey glow and the eerie stillness. Change how the room is laid out and where the camera stands:',
        'Wide shot (WS), low, at the height of the desk tops, from the back of the room close beside the side wall, looking toward the FRONT of the room, where a teacher would stand: the rows of empty desks all face the front.',
        'At the front: a large dark projection screen, switched off, in the middle of the front wall; a lectern of an unfamiliar design beside it; and ' + POSTER + ', on the front wall beside the screen, shimmering metallic foil showing at its edges.',
        'There is no door at the front: the room\'s only door is in the back wall, behind the camera, out of the shot.',
        EERIE, 'No people anywhere.',
        S['style'], S['signs'], S['no_text_poster'], S['close'], S['tail'],
    ]),
    'why': 'Nate: "The screen belongs at the front and the door at the back"; this is the plate the "towards the front" alternates are drawn from.',
}
# F01 g3 uses F01's own prompt with P-A's take made in the same run (g3); F10 g2 pins P-A g3.
alt('F01', 'g3', BY['F01'], refs_take={'P-A': 'g3'})
BY['F01']['takes']['g3']['prompt'] = BY['F01']['takes']['g3']['prompt'].replace(
    'shrink away with strong perspective to the poster, small and colourful, on the far wall. The same room as Picture 1: keep its desks, ceiling, walls, door and poster as they are there.',
    'shrink away with strong perspective to the front of the room: the dark screen, the lectern and the poster, small and colourful, on the front wall. The same room as Picture 1: keep its desks, ceiling, walls, screen, lectern and poster as they are there.')
BY['F01']['takes']['g3']['refs'] = [{'job': 'P-A', 'take': 'g3', 'what': 'the dark room, take g3 (looking toward the front)'}]
alt('F10', 'g2', BY['F10'], refs_take={'P-A': 'g3'})
BY['F10']['takes']['g2']['prompt'] = BY['F10']['takes']['g2']['prompt'].replace(
    'the camera pressed close against the right-hand wall near the door, the wall running away beside the camera into the dark: the rows of empty desks recede at a steep angle; the poster is small at the far end.',
    'the camera pressed close against the side wall near the back of the room, the wall running away beside the camera into the dark toward the front: the rows of empty desks recede at a steep angle toward the dark screen and the poster, small at the far end, at the front of the room.')
BY['P-B'].setdefault('takes', {})['g5'] = {
    'refs': [{'job': 'P-A', 'take': 'g3', 'what': 'the dark room, take g3 (looking toward the front), for the shared layout'}],
    'prompt': BY['P-B']['takes']['g3']['prompt'].replace(
        'There is no poster and no foil: the front wall is plain.',
        'There is no poster and no foil: the front wall is plain apart from the screen. The screen and the lectern are at the front of the room, where the camera looks; the door is in the back wall, behind the camera, out of the shot.'),
    'why': 'The lit room in the new layout (screen at the front, door at the back), with g3\'s texture and light.',
}
alt('F22', 'g2', frame('F22', 22, 2,
    'Close-up (CU) from the front of the lit classroom, looking toward the back: ' + Z + ' sits in the back row, leaning back in his chair with a self-satisfied look, a small closed-mouth smile; behind him, the plain back wall of the room, blank; a few other students sit in the rows in front of him, nearer the camera, seen from behind or turned slightly, soft and out of focus.',
    ['zei', 'P-B'], 'Warm, uneven classroom light.', people=1,
    notes='Nate: "the pose is good, but his back is to the front of the room … an alternate with him at the back of the class, a blank wall behind him, and maybe other students in front of him."'),
    refs_take={'P-B': 'g5'})
alt('F24', 'g2', BY['F24'], refs_take={'P-B': 'g5'})


# Fixes after checking round 2's takes (coding agent, 2026-12-01): g2 of F06 put the barrier front to back with the
# orange board on Zei's side; g2 of F07 sat both boys facing the camera; g2 of F10 put a door near the front. Same notes
# from Nate, the layout spelled out.
alt('F06', 'g3', frame('F06', 6, 2,
    'Close-up (CU) from ' + F + '\'s seat at the park table, looking straight across the table at ' + Z + ', who sits opposite, facing the camera. The low wall of the game case\'s two back-to-back screens runs straight across the frame from left to right, between the camera and him. In the near foreground, on the camera\'s side of that wall, ' + F + '\'s orange battlefield floats, bright, its top edge low in the frame. Beyond the wall, ' + Z + '\'s head and shoulders rise above it: locked in, eyes down on his own board behind the wall, barely blinking, intense, his mouth closed. His own board cannot be seen from this side: only a faint blue shimmer rising above the wall, and blue light on his face from below. From this side only orange shows. ' + SKY,
    ['zei', 'D3-minpentai'], 'Sunlight and trees soft behind him.', people=1,
    notes='Nate: "Redo it from one of the two correct angles": from Fin\'s side, only orange. g3 spells out where the barrier runs.'))
alt('F07', 'g3', frame('F07', 7, 2,
    'Low-angle wide shot from the grass beside the long side of the park table, looking up. The table runs from left to right across the frame. ' + Z[0].upper() + Z[1:] + ' sits at the left end, turned to the right; ' + F + ' sits at the right end, turned to the left: they face each other across the table, both seen in profile, bent over the glowing game case between them, whose low wall of back-to-back screens stands between them; from this side both battlefields show, blue on the left, orange on the right. Above them, a bright, open sky. Low over the park passes the small retro hover drone. Neither young man looks up; neither looks at the camera. ' + SKY,
    ['zei', 'fin', 'D3-minpentai'], 'Sunny sky, warm daylight.', people=2,
    notes='Nate: "Put them on opposite sides. Keep the little retro hover drone exactly as it is." g3 spells out who sits where and which way each faces.'),
    extra_ref={'job': 'F07', 'take': 'g1', 'what': 'frame 07, take g1, for its hover drone only'},
    extra_sentence='Picture 4 is this moment drawn before: copy only its small retro hover drone, exactly as it is there (its boxy yellow-and-white body, its four propellers on short arms, its little cargo pod), and nothing else from it: not the people\'s places, not the bench, not the sky.')
alt('F10', 'g3', BY['F10'], refs_take={'P-A': 'g3'})
BY['F10']['takes']['g3']['prompt'] = BY['F10']['takes']['g2']['prompt'].replace(
    'Keep every desk, wall, the ceiling, the door and the poster exactly as they are in Picture 1: only the camera moves.',
    'Keep every desk, wall, the ceiling, the screen, the lectern and the poster exactly as they are in Picture 1: only the camera moves. There is no door anywhere in this shot: the side walls are plain stone all the way to the front; the room\'s only door is in the back wall, behind the camera.')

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
