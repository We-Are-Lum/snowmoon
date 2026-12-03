"""
DRAFT. Builds plan.json for Episode 1's design pass 2 (the owner's notes of 1-2 December 2026, frame by frame).
Written by the coding agent (Claude, a closed model by Anthropic), 2026-12-02. Run make.ts with
--pass=adaptations/episode-1/design-pass-2. Round 1 is the designs (two takes each, g1 and g2); round 2 the frames,
made once from the g1 designs and once from the g2 designs (picks.json switched between the two runs), so the team can
compare two consistent directions.

Book facts behind the choices (quoted word for word, block ids): see README.md. Everything not in the book is this
edition's invention and is labelled so in README.md.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
CO = 'images-out/ep1-cold-open-v3'
AC = 'images-out/ep1-after-cold-open'

OPEN = "A hand-drawn science fiction comic book panel, ink linework and flat cel-shaded colour, not a 3D render, not a photograph."
FACES = "Faces stay soft and natural: smiles and laughs are closed-mouthed, never open-mouthed grins, no teeth showing."
# The style line, CHANGED for this pass (owner, 2026-12-01/02: older, pieced together, overgrown, not clean white
# organic arches and spires, which read as the Arctic Empire; the book's Pafogai Du, c2-b3, c18-b70, c18-b78).
STYLE = ("Detailed science fiction comic art: precise fine uniform linework, cel-shaded flat color, crisp silhouettes, clear readable faces and hands. "
         "A lived-in far future, not the Earth we know: everything here has been built, patched and rebuilt over decades: weathered concrete and old brick, "
         "mismatched panels of different ages, exposed cables and conduit, hand-made neon beside worn factory-made fittings, dust, rust and water stains; "
         "trees and plants everywhere, vines and weeds climbing walls and through railings; cool, inventive technology that is old, scuffed and repaired. "
         "Ordinary things (chairs, desks, doors, lamps, benches, watches) have unfamiliar designs but look used. Never pristine: no clean white sculpted arches, "
         "no gleaming spires, no polished marble, nothing brand new.")
OTHERS = ("Every other person is an ordinary background figure of this world in practical, layered, mended clothes with real but faded colour "
          "(ochre, rust, faded teal, oxblood, olive, slate): unfamiliar cuts, patched elbows, odd hand-made accessories; never today's Earth fashion "
          "(no logo hoodies, no jeans or sneakers that look like ours); nobody wears an orange jacket or a cherry-red poncho or looks like the main people.")
GROUND = "Everyone stands on the ground or sits on a chair at their real size: nobody floats, nobody sits or stands on a table."
SIGNS = "No signs with letters anywhere: shop fronts carry at most one plain glowing pictogram. Screens show only what the shot describes, or are blank and softly glowing. No letters, words, digits or numbers anywhere."
NOTEXT = "No text, no lettering, no writing, no logos, no numbers. No cartoon animals except where this shot describes them, simple and original, nothing that resembles a known character."
CLOSE = "Draw it as a finished comic panel: inked outlines, painted flat colour."
TAIL = "The picture is 16:9, landscape: keep everything that matters inside the middle of the frame, away from the top and bottom edges."
SHEET_TAIL = "Draw it as a clean design sheet: inked outlines, painted flat colour, plain flat light-grey background, no text, no labels, no numbers."

ZEI = ("Picture {n} is the slim young man with spiky black hair with one blue streak and dark brown eyes, in an orange cropped zip jacket over a black top, "
       "with wide grey trousers: copy only that person's face, hair, skin and clothes, never the picture's pose, head tilt, grin, background or light. "
       "His head is held upright and level, not tilted to the side, and his expression is only what this shot describes.")
FIN = ("Picture {n} is the stocky, shorter young man with a shaggy mop of sandy brown hair and freckles, in a cherry-red hooded poncho-shell with "
       "yellow seams, with a rounded backpack: copy only that person's face, hair, skin and clothes, never the sheet's layout, poses or grey background.")
BAI = ("Picture {n} is the wiry young woman with dark brown skin, purple-and-magenta hair, long geometric earrings, sleeve tattoos and a green vest: "
       "copy only that person's face, hair, skin, tattoos and clothes, never the picture's pose, background or light.")
MIN = ("Picture {n} is the woman of about fifty-eight with dark hair threaded with grey and a tired, weathered face, in plain, practical clothes: "
       "copy only her face, hair and clothes, never the sheet's layout or background.")

F_ZEI = {'file': 'adaptations/episode-1/cold-open-v3/storyboard/sent/zei-at-the-railing.png', 'what': "Zei at the railing (the owner's Midjourney picture, 2026-11-27; version 69026c8f)"}
F_FIN = {'file': f'{CO}/raw/D0-fin-g2.png', 'what': "Fin's card (cold open design D0-fin, take g2, the owner's pick)"}
F_BAI = {'file': f'{AC}/raw/D8-bai-g2.png', 'what': "Bai's card (D8-bai take g2, the owner's Midjourney Bai)"}
F_MIN = {'file': f'{AC}/raw/D5-min-g2.png', 'what': "Min's card (D5-min take g2, the owner's pick)"}
F_DRONE = {'file': f'{CO}/raw/D1-drone-g4.png', 'what': "the Arctic drone's design (D1-drone take g4, the owner's pick)"}
F_GUARD = {'file': f'{CO}/raw/D2-mask-g4.png', 'what': "the guard's design (D2-mask take g4, the owner's pick)"}
F_CITY = {'file': f'{CO}/frames/F14-g2.png', 'what': "frame F14 take g2, the street the owner called the right vibe for the city"}
F_PA = {'file': f'{CO}/frames/P-A-g2.png', 'what': "the dark classroom of pass 1 (P-A take g2), for its camera and layout only"}
F_MED = {'file': f'{AC}/raw/D6-medics-g1.png', 'what': "the medics' design (D6-medics take g1, the owner's pick)"}
F_VAN = {'file': f'{AC}/raw/D7-vehicle-g1.png', 'what': "the medical van's design (D7-vehicle take g1, the owner's pick)"}
F_LIVING = {'file': f'{AC}/frames/H02-g1.png', 'what': "frame H02 take g1, the living room the owner liked"}
F_A06 = {'file': f'{AC}/frames/A06-g1.png', 'what': "frame A06 take g1, the splint the owner liked"}
F_F24 = {'file': f'{CO}/frames/F24-g2.png', 'what': "frame F24 take g2, the ducking postures and wall pieces the owner liked"}
F_A07 = {'file': f'{AC}/frames/A07-g1.png', 'what': "frame A07 take g1, the instructor standing up, which the owner liked"}
F_F07 = {'file': f'{CO}/frames/F07-g3.png', 'what': "frame F07 take g3, the shot and the civilian drone the owner liked"}
F_F13 = {'file': f'{CO}/frames/F13-g1.png', 'what': "frame F13 take g1, the watch shot the owner liked"}
F_Q12 = {'file': f'{AC}/frames/Q12-g1.png', 'what': "frame Q12 take g1, Bai's expression the owner liked"}

def J(id, stage, rnd, refs, body, persons=(), count=None, crop='16:9', poster=False, street=False, frame=None, notes=None, book=()):
    """A job: refs is a list of ref dicts (file or job); persons maps refs that are people to their template."""
    parts = [OPEN, body]
    if persons: parts.append(FACES)
    for n, tmpl in persons: parts.append(tmpl.format(n=n))
    if count: parts.append(count)
    if stage != 'design':
        parts += [OTHERS, GROUND]
    parts.append(STYLE)
    parts.append(SIGNS)
    parts.append(NOTEXT if not poster else "No text, no lettering, no writing, no logos, no numbers. The only cartoon animals are the poster's and the inflated pig and hamster this shot describes, simple and original, nothing that resembles a known character.")
    parts.append(CLOSE if stage != 'design' else SHEET_TAIL)
    if crop: parts.append(TAIL)
    return {'id': id, 'frame': frame, 'stage': stage, 'round': rnd, 'crop': crop, 'refs': refs, 'prompt': ' '.join(p for p in parts if p),
            'lettering': None, 'book': list(book), 'notes': notes, 'draft': True,
            'assist': "Prompt drafted by the coding agent (Claude, a closed model by Anthropic), 2026-12-02, from the owner's notes of 1-2 December and his script; staging invented, book facts cited by block."}

def job(id, what):
    return {'job': id, 'what': what, 'provisional': True}

TWO = "Exactly two main people, each appearing once."
ONE = "Exactly one main person, appearing once."
jobs = []

# ---------------- Round 1: designs (two takes each) ----------------
jobs.append(J('X1-street', 'design', 1, [F_CITY], "Extreme wide shot (EWS), a design frame for the look of the city: a street of Pafogai Du in late-morning daylight, the same world as Picture 1, which shows the right feel. "
  "Low buildings of one or two storeys of different ages, built onto each other: weathered concrete, old brick, a newer storey on an older one, mismatched panels; tiny workshops and factories behind roll-up doors; "
  "stairways leading underground on every block; hanging cables; big street trees, planters, vines climbing walls and weeds in the cracks; some shop signs polished and others hand-bent neon; cartoon animals painted on a few shop walls, faded. "
  "Far in the distance, only one tall thing: a huge smooth stone pyramid with rows of trees on it. A few ordinary people on the sidewalk. Picture 1 is the street the owner called right: take its mood, age and greenery, not its exact buildings.",
  crop='16:9', street=True, book=['c2-b3', 'c18-b70', 'c18-b78', 'c4-b48']))
jobs.append(J('X2-du-entrance', 'design', 1, [F_CITY], "Wide shot (WS), a design frame: a street of the Decentralized University's neighbourhood in Pafogai Du, late morning. A row of small one- and two-storey workshop buildings among street trees; "
  "beside one of them, an unmarked stairway leads down to a basement, its railing worn, a little dusty; above the stair hangs an old faded sign painted with cute cartoon animals playing with electronic gadgets and chemistry lab glassware against green trees and a blue sky, and nothing written on it. "
  "Nothing grand: no steps, no columns, no campus; the building looks like its neighbours. Picture 1 shows the right look for the city: take its age, patching and greenery.",
  crop='16:9', poster=True, book=['c18-b70', 'c18-b71', 'c2-b34', 'c2-b3']))
jobs.append(J('X3-room-dark', 'design', 1, [F_PA], "Wide shot (WS), low, at desk-top height from the back left corner, close beside the left wall: the empty basement classroom two floors underground, in near darkness, the same camera and layout as Picture 1. "
  "Rebuild the room as old and pieced together: bare stone walls covered with a thick, hastily put-up layer of anti-transmission foil, its seams taped and re-taped, crumpled at the corners, dulled and smudged; "
  "on the foil, faded paintings of cute cartoon animals with gadgets and lab glassware against green trees and blue sky, scuffed and peeling; rows of chairs at tables, mismatched, some newer, some old and mended; "
  "a low ceiling of exposed pipes and a boxy air-filter unit; a projector on a shelf at the back. At the front, an old inflated cartoon pig on the left holding a calculator and an inflated hamster on the right holding a vial of green liquid, a little saggy, one patched with tape, holding a curled, sun-faded poster between them, its writing unreadable. "
  "Cold grey light leaking from a small grille; deep shadows; still eerie. Nobody in the room. Picture 1 is the room of the earlier pass: keep its camera, framing and the eerie low angle, not its clean surfaces.",
  poster=True, book=['c2-b38', 'c2-b100', 'c2-b115', 'c2-b94', 'c2-b37']))
jobs.append(J('X4-room-lit', 'design', 1, [job('X3-room-dark', "the dark classroom (this pass's X3), for its layout")], "Wide shot (WS), the same camera, framing, walls, tables, chairs, ceiling, poster and inflatables as Picture 1, but this is the room one floor up, floor -1, with the lights on: "
  "a cool, even light from old mismatched ceiling strips, one flickering; the same aged, hastily taped foil with faded painted animals; mismatched chairs at tables; the projector's beam on the front wall. Nobody in the room.",
  poster=True, book=['c2-b35', 'c2-b38', 'c2-b54']))
jobs.append(J('X5-foil-poster', 'design', 1, [], "A material study in one picture: a section of a basement wall of bare stone covered with thick anti-transmission foil, put up hastily years ago in overlapping sheets, seams taped and re-taped with different tapes, crumpled, dulled, smudged with handprints and dust, a dull metallic sheen; "
  "painted on the foil, faded cute cartoon animals playing with electronic gadgets and lab glassware against green trees and blue sky, scuffed and peeling; and an old inflated cartoon pig holding a calculator, a little saggy, a tape patch on its side, beside the curled corner of a sun-faded poster held up by pins.",
  crop=None, poster=True, book=['c2-b38', 'c2-b4']))
jobs.append(J('X6-green', 'design', 1, [F_CITY], "Wide shot (WS), a design frame: a small neighbourhood green in Pafogai Du, tucked between workshops, late morning. Big old street trees, uneven grass, weeds in the cracks of a patched concrete path, an old concrete table with two benches, mended; "
  "behind it, the back walls of low workshops with old neon, vines and hanging cables; far off between the trees, the huge stone pyramid. Lived-in and a little worn, still lush. No grand arches or spires. Picture 1 shows the right look for the city.",
  street=True, book=['c4-b2', 'c10-b156', 'c18-b78']))
case = ("A design sheet for one object, an invented portable two-player game console for the strategy game Minpentai, drawn three times at the same scale on a plain flat light-grey background: "
  "first, closed: a flat slab the size of a closed laptop, scuffed, with a faint seam of light along its edge; second, unfolding: it opens along a middle hinge like a book and both halves lie flat; "
  "third, open: from the middle hinge a thin dark panel, the veil, slides up like a low wall; above each half floats that player's own holographic board, glowing toward its own player only, so the veil's other side stays dark; "
  "on each player's board his own pieces glow clearly, while the far part of the board, the opponent's side, is hidden under drifting dark cloud, with only two or three of the opponent's pieces showing through near the middle. "
  "It looks used: worn corners, stickers scraped off, a mended hinge.")
jobs.append(J('X7-case', 'design', 1, [], case, crop=None, book=['c4-b93', 'c4-b94', 'c10-b162']))
jobs.append(J('X8-instructor', 'design', 1, [], "A character design sheet for one man, drawn three times at the same scale: full-body front, full-body three-quarter, and head-and-shoulders. He is a university instructor of this world, about sixty-five, grey hair, glasses worn low on his nose, a patient, dry look; "
  "he wears a long, collarless work coat of heavy faded cotton in dusty olive, many pockets, a stylus case in one, over a knitted vest and a plain shirt; worn boots; a small watch. Practical, mended, nothing from a modern office.",
  crop=None, book=['c2-b54']))
jobs.append(J('X9-students', 'design', 1, [], "A design sheet of six university students of this world, about eighteen to twenty-two, standing side by side, full body, evenly lit: varied faces and builds, all ordinary people; "
  "each in practical, layered, mended clothes with real but faded colour (ochre, rust, faded teal, oxblood, olive, slate): unfamiliar cuts, a quilted vest, a wrap skirt over trousers, a patched jacket, a knitted hood, small hand-made gadgets clipped on, watches on every wrist; "
  "never today's Earth fashion; none wears orange or cherry red.", crop=None))
jobs.append(J('X10-corridor', 'design', 1, [F_GUARD], "Medium wide shot, a design frame: the corridor at the bottom of the somewhat dusty stairs of a university building in Pafogai Du, one floor underground: poured concrete walls, patched, an old water stain, a cable run taped along the wall, mismatched light fittings, one flickering, foil showing around a door. "
  "The guard of Picture 1 stands back against the wall beside a door, still and watchful, out of the way. Picture 1 is the guard's design: copy his hood, goggles, face covering and patched clothes exactly, never the sheet's layout or background.",
  book=['c2-b34', 'c2-b35']))
jobs.append(J('X11-medics', 'design', 1, [F_MED], "A design sheet on a plain flat light-grey background: the emergency medics of this world, the same design as Picture 1, made much older and used: two medics full-body, front and three-quarter, and beside them their kit (a mask, a hand scanner, an arm splint). "
  "Their uniforms are scuffed, faded, mended and stained, patches sewn on, reflective strips cracked; the kit chipped and taped. Keep the design's shapes and colours, just worn hard.", crop=None))
jobs.append(J('X12-van', 'design', 1, [F_VAN], "A design sheet for one vehicle on a plain flat light-grey background: the same medical van as Picture 1, drawn from the side and from the back three-quarter with its rear ramp lowered, made much older and heavily used: dents, scratches, mismatched replacement panels, faded paint, a cracked roof light, mud on the lower body, a mended ramp. Keep its shape and design.",
  crop=None))
jobs.append(J('X13-home', 'design', 1, [F_CITY], "Wide shot (WS), a design frame at evening: the apartment block where Zei and his mother live in Pafogai Du: a plain four-storey block of small box-like flats, weathered concrete, small balconies crowded with plants, laundry and old air-filter boxes, mismatched window frames, one warm window lit; "
  "low workshops and street trees around it, hanging cables, a stairway down at the corner. Modest, worn, lived-in. Picture 1 shows the right look for the city.", book=['c4-b73', 'c7-b138']))
jobs.append(J('X14-pyramid', 'design', 1, [F_CITY], "Extreme wide shot (EWS) at night: at the southern edge of Pafogai Du, a half-kilometre-tall pyramid of smooth clad stone with a square base, like something built by a great civilisation long ago, refurbished from a mountain; "
  "two rows of trees climb a straight path from the street to halfway up, and another row of trees rings it at half height. The stone is weathered and streaked, patched in places, lit from below by the city's glow; small lit doors and vents; "
  "below it, the low city of concrete roofs, trees, flickering shop lights, neon and haze, a dense, dirty, glowing night. No water, no lake. Picture 1 shows the right look for the city.",
  street=True, book=['c4-b48', 'c4-b49', 'c4-b53']))
jobs.append(J('X15-security', 'design', 1, [], "Wide shot (WS), a design frame: the players' security check deep inside the mountain pyramid before the tournament hall: a windowless corridor of polished old stone with a round-topped ceiling; a row of narrow elevator pods in the wall; "
  "a worn scanning arch with small hand-sized drones hovering around it; a counter with trays for hand devices and watches; patched cables, old lights; one plain-clothed attendant. Calm, procedural, like going through a check before boarding.",
  book=['c4-b59', 'c4-b77', 'c4-b81']))
jobs.append(J('X16-hall', 'design', 1, [], "Extreme wide shot (EWS), a design frame at night: the Minpentai tournament hall carved inside the mountain, a giant dark cavern of old stone. Steep tiers of seats in shadow packed with over a thousand people, faint and barely visible; "
  "far apart across the dark floor, four separate player stations, each a single heavy console with one chair on a small lit platform, a lit path leading to each; "
  "a huge flat screen hangs high above showing the game as a flat map: a dark field with glowing patches of light and small bright marks. The cavern is dirty and grand: soot on the stone, cables and old rigging, haze in the light beams, neon along the tiers. Cool and big, but not clean.",
  book=['c4-b78', 'c4-b80', 'c4-b114', 'c7-b86', 'c7-b100']))
jobs.append(J('X17-station', 'design', 1, [], "A design sheet for one object on a plain flat light-grey background, drawn twice: a player's station for the Minpentai tournament: a heavy curved console of old dark metal and stone with a single worn chair, a tray sliding out from under it holding a pair of glasses on a long cable; "
  "and the same station from behind with a player's silhouette seated, wearing the glasses, the cable running back behind the chair. Open, not a sealed pod. Used, scuffed, repaired.", crop=None, book=['c4-b82', 'c4-b78']))
jobs.append(J('X18-board', 'design', 1, [], "A design frame, straight on: the Minpentai game as the audience sees it on the hall's big screen: a flat top-down map of a huge dark field of small cells; most of it black; glowing regions of light where each player can see, around their symbols (little patterns of dots); "
  "trails of small glowing gliders crossing the dark, thin bright walls, scattered debris; four player colours (pale blue, lilac, cyan, green). Abstract, beautiful and readable, not a 3D landscape.",
  book=['c4-b93', 'c4-b94', 'c4-b108', 'c4-b114', 'c12-b150']))
# Take g2 of some designs varies on purpose.
takes_g2 = {
  'X6-green': "Wide shot (WS), a design frame: an outdoor courtyard of Pafogai Du with a few tables, enclosed by low workshops and a tea shop, late morning; big trees overhead, vines on the walls, old neon, cracked paving with weeds, mended tables; the huge stone pyramid glimpsed far off over the roofs. Lived-in and lush. Picture 1 shows the right look for the city.",
  'X7-case': case.replace('a thin dark panel, the veil, slides up like a low wall', 'two thin dark panels slide up back to back like a low wall'),
}
for j in jobs:
    if j['id'] == 'X6-green':
        j['takes'] = {'g2': {'prompt': J('X6-green', 'design', 1, j['refs'], takes_g2['X6-green'])['prompt']}}
    if j['id'] == 'X7-case':
        j['takes'] = {'g2': {'prompt': j['prompt'].replace(case, takes_g2['X7-case'])}}

D = lambda i, w=None: job(i, w or f"this pass's design {i}")

# ---------------- Round 2: frames ----------------
F = []
F.append(J('F01', 'frame', 2, [D('X3-room-dark')], "Low-angle shot (LA) from the floor of the aisle between the rows of empty tables and chairs, looking toward the front wall: the nearest table legs loom dark in the foreground; deep shadow; the faded inflatables and poster faint at the far end. The same room as Picture 1, empty, eerie, cold. Nobody in the room.", poster=True, frame=1))
F.append(J('F02', 'frame', 2, [D('X5-foil-poster'), D('X3-room-dark')], "Close-up (CU) of the top right corner of the old poster on the front wall of the dark, empty classroom: its sun-faded corner curls away from the wall, and behind it the old, dulled, crumpled foil shows, taped and re-taped, dusty. Faint cold grey light catches the foil. Picture 1 shows the foil and poster; Picture 2 the room.", poster=True, frame=2))
F.append(J('F05', 'frame', 2, [F_ZEI, F_FIN, D('X7-case'), D('X6-green')], "Wide shot (WS): two young men of about eighteen, best friends, sit facing each other at the old concrete table, hunched over the open game console between them: from its middle hinge the dark veil rises like a low wall; over each player's half floats his own small glowing holographic board, facing him only; from the other side nothing glows. "
  "The slim young man (left) stares at his board, locked in, fingers moving; the stocky young man (right) glances up at him. Late-morning sunlight through big trees. Picture 3 is the game console's design: copy it exactly, never the sheet's layout; it appears once. Picture 4 is the place: take its table, trees, walls and mood.",
  persons=[(1, ZEI), (2, FIN)], count=TWO, frame=5))
F.append(J('F06', 'frame', 2, [F_ZEI, D('X7-case')], "Close-up (CU) of the slim young man, locked in: eyes down on his own board below the frame, intense focus, mouth closed; his face lit from below only by the cyan glow of his own hologram; no light at all comes from the far side of the veil; sunlight and trees soft behind him. Picture 2 shows the console's hologram light.",
  persons=[(1, ZEI)], count=ONE, frame=6))
F.append(J('F06b', 'frame', 2, [D('X7-case')], "Point-of-view insert over the slim young man's shoulder, looking down at his half of the open game console: his own holographic board in front of him, his glowing pieces clear and sharp; toward the dark veil in the middle, the board turns to drifting dark cloud, with two of the opponent's pieces just showing through near the middle; beyond the veil, nothing glows. Picture 1 is the console's design: copy it exactly.",
  frame=6, notes='New insert: what one player sees (owner: own side clear, part of the other side in cloud, some opponent pieces revealed).'))
F.append(J('F07', 'frame', 2, [F_F07, F_ZEI, F_FIN, D('X6-green')], "Low-angle wide shot from the grass, the same angle and composition as Picture 1: looking up past the two young men at the table, bent over the open game console, toward a bright sky; low over the trees, the same slow, boxy civilian rotor drone as in Picture 1 passes. "
  "Picture 1 is the earlier frame the owner liked: keep its camera, angle and the drone, but the place is Picture 4: older, overgrown, lived-in. The console is a closed-veil game box, its glow faint in daylight.",
  persons=[(2, ZEI), (3, FIN)], count=TWO, frame=7))
F.append(J('F08', 'frame', 2, [F_FIN, D('X7-case')], "Insert, close from above at a slant: the open game console on the old concrete table; the stocky young man's hand, in a cherry-red sleeve, presses down on the top edge of the dark veil, which is sliding down into the middle hinge; the holograms fold away toward the hinge as the two halves begin to close like a book. Nothing else in his hand. Picture 2 is the console's design.",
  persons=[(1, FIN)], frame=8))
F.append(J('F09', 'frame', 2, [F_ZEI, D('X6-green')], "Close-up (CU) of the slim young man giving a small, confident smirk, mouth closed, one corner of it up. Warm late-morning sunlight on his face; behind him, soft and out of focus, the old, overgrown green of Picture 2: big trees, vines on worn walls, old neon.",
  persons=[(1, ZEI)], count=ONE, frame=9))
F.append(J('F10', 'frame', 2, [D('X3-room-dark')], "Low shot, the camera pressed close against the right-hand wall near the door, the old taped foil of the wall running away beside the camera into the dark: the rows of mismatched empty tables and chairs recede at a steep angle; the faded inflatables small at the far end. The same room as Picture 1, empty. Nobody in the room.", poster=True, frame=10))
F.append(J('F10b', 'frame', 2, [D('X5-foil-poster')], "Close-up (CU) in the dark: the old inflated cartoon pig with its calculator fills the frame, a little saggy, a tape patch on its side, its colours faded and dulled in the gloom, its painted smile eerie in the empty room; behind it the curled, faded poster. Picture 1 shows the pig and the foil. Nobody anywhere.", poster=True, frame=10))
F.append(J('F03', 'frame', 2, [F_DRONE], "Extreme wide shot (EWS), very high: an endless grey ocean far below under thin high cloud. Very small in the frame, high above the water, the Arctic drone flies fast toward the right of the frame; its thin white vapour trails stream out BEHIND it, to the left, the opposite way to its flight. Cold, flat daylight. Picture 1 is the drone's design: copy its shape exactly, never the sheet's layout.", frame=3,
  notes='Owner: the white streaks should trail backward, the way it flies from. (Shown as the second drone shot, as in pass 1.)'))
F.append(J('F11', 'frame', 2, [F_DRONE], "High wide shot: the Arctic drone, small, crossing from sea to land, flying toward the right of the frame: grey water meeting a pale shore below, then green hills and fields. Its thin white vapour trails stream out BEHIND it, to the left, the opposite way to its flight. Cold, clear daylight. Picture 1 is the drone's design: copy its shape exactly, never the sheet's layout.", frame=11))
F.append(J('F12', 'frame', 2, [D('X10-corridor'), F_GUARD], "Medium shot (MS) in the patched concrete corridor one floor underground: the guard stands back against the wall beside a door, out of the way, hooded, goggled and his face covered, watchful. Cool, uneven light from mismatched fittings. Picture 1 is the corridor; Picture 2 the guard's design: copy him exactly.", frame=12))
F.append(J('F13', 'frame', 2, [F_F13, D('X10-corridor'), F_GUARD], "Close shot (CS), the same framing as Picture 1: the guard, leaning against the corridor wall, raises his left wrist to read a small watch whose screen glows softly, blank; his goggled eyes turned down toward it. Picture 1 is the shot the owner liked: keep its framing; the place is Picture 2's old patched corridor. Picture 3 is the guard's design.", frame=13))
F.append(J('F18', 'frame', 2, [F_ZEI, F_FIN, D('X2-du-entrance')], "Wide shot from behind: the slim young man and the stocky young man sprint away down the street, the backpack bouncing, toward the unmarked stairway leading down beside a small two-storey workshop building under its faded cartoon sign. Low buildings and trees on both sides. Late-morning daylight. Picture 3 is the place: take it.",
  persons=[(1, ZEI), (2, FIN)], count=TWO, poster=True, frame=18))
F.append(J('F19', 'frame', 2, [F_DRONE], "Straight overhead shot, looking down: the Arctic drone, small, flies inland away from the sea, over farmland, then a road, then the edge of a city of low concrete roofs and trees laid out in a perfectly regular grid of streets. Its vapour trails stream behind it. Cold daylight. Picture 1 is the drone's design.", frame=19, book=['c4-b53'],
  notes='Owner: the drone should be going toward land; a straight overhead shot could be cool.'))
F.append(J('F19b', 'frame', 2, [F_DRONE], "High wide shot, the fastest of the drone shots: the Arctic drone, small, streaks inland away from the sea toward a low city of concrete roofs, trees and courtyards, its vapour trails streaming behind it. Cold daylight. Picture 1 is the drone's design.", frame=19))
F.append(J('F20', 'frame', 2, [D('X4-room-lit'), F_ZEI, F_FIN, D('X9-students')], "Wide shot from the front of the lit classroom, looking back toward the door: the door has just opened, and the slim young man and the stocky young man slip in at the back, out of breath. About twenty students sit in the rows of mismatched chairs at tables, facing the camera and the front of the room, a few glancing back. "
  "Picture 1 is the room. Picture 4 shows how students here dress: dress every student that way, varied.", persons=[(2, ZEI), (3, FIN)], count=TWO, poster=True, frame=20))
F.append(J('F21', 'frame', 2, [D('X4-room-lit'), D('X8-instructor')], "Medium shot (MS) at the front of the lit classroom: the instructor stands by an old lectern and looks over the top of his glasses toward the back of the room, a long pause; the projector's beam on the front wall. Picture 1 is the room; Picture 2 is the instructor's design: copy his face, coat and glasses exactly.", poster=True, frame=21))
F.append(J('F22', 'frame', 2, [F_ZEI, D('X4-room-lit'), D('X9-students')], "Close-up (CU) of the slim young man sitting in the back row of the lit classroom, leaning back in an old chair with a self-satisfied look, a small closed-mouth smile; other students soft and out of focus in front of him, dressed as in Picture 3. Picture 2 is the room.",
  persons=[(1, ZEI)], count=ONE, frame=22))
F.append(J('F23a', 'frame', 2, [D('X3-room-dark')], "Wide shot (WS), the same camera as Picture 1: the whole dark, empty classroom again, utterly still, the faded inflatables at the front, the foil walls, the rows of empty chairs. The calm before. Nobody in the room.", poster=True, frame=23,
  notes='New: owner, "before we show the blown up classroom, show the empty classroom again".'))
F.append(J('F23', 'frame', 2, [D('X3-room-dark')], "Wide shot, the same camera as Picture 1: the dark, empty classroom at the instant its far wall bursts inward: chunks of stone and dust blasting toward the camera, the old poster tearing apart, the foil behind it flashing and shredding, the inflatables thrown; chairs flying. Nobody anywhere. The blast's orange-white light.", poster=True, frame=23))
F.append(J('F24', 'frame', 2, [F_F24, D('X4-room-lit'), D('X9-students'), F_ZEI], "Wide shot, the same composition as Picture 1: the lit classroom shakes; part of the side wall and the floor come down in a burst of stone and dust; dust pours from the ceiling; the students grip their tables and chairs, ducking and covering, each looking after themselves; among them, in the back row, the slim young man. "
  "Picture 1 is the frame the owner liked for its postures and falling wall: keep them; the room is Picture 2; the students dress as in Picture 3.", persons=[(4, ZEI)], poster=True, frame=24))
F.append(J('F25', 'frame', 2, [F_ZEI, D('X4-room-lit')], "Low shot at floor level: the slim young man on the dusty classroom floor beside his knocked-over chair, trying to push himself up with his right arm, wincing, his LEFT arm held against him, hurting; thick dust hangs in the projector's beam; broken stone around. Behind him, out of focus, the other students crouch and cough, each worried about themselves, nobody looking at him. No blood. Picture 2 is the room.",
  persons=[(1, ZEI)], count=ONE, frame=25, book=['c2-b102', 'c2-b106']))
F.append(J('F26', 'frame', 2, [F_FIN, D('X4-room-lit')], "Close-up (CU), soft focus, from the slim young man's point of view on the floor: the stocky young man's worried face emerging through thick dust, leaning down toward the camera, his mouth open mid-word, calling out. Dust lit by the projector's beam; the wrecked room behind.", persons=[(1, FIN)], count=ONE, frame=26))
F.append(J('F27', 'frame', 2, [D('X4-room-lit'), D('X9-students')], "Medium wide shot in the smoky classroom just after the blast: several students raise their wrists and tap their small watches, which glow with a soft warning light, blank; dust in the air; the old air-filter unit in the ceiling starting to roar. The room is Picture 1; the students dress as in Picture 2.", frame=27, book=['c2-b108'],
  notes='The title card lettering is added in code later, never drawn.'))
F.append(J('A01', 'frame', 2, [D('X4-room-lit'), D('X9-students')], "Wide shot (WS) of the lit classroom minutes after the blast: smoke thinning as the air filters roar, broken stone on the floor and tables, part of a wall and the floor down; the students, dusty and shaken, help each other up; the instructor walks among them asking if they are all right. Picture 1 is the room; Picture 2 shows how students dress.", poster=True, book=['c2-b108', 'c2-b114', 'c2-b115']))
F.append(J('A02', 'frame', 2, [F_ZEI, F_FIN, D('X4-room-lit')], "Medium shot (MS) in the dusty classroom: the slim young man gets to his feet by himself, pushing off a table with his right hand, limping, clutching his LEFT forearm to his chest, wincing; the stocky young man beside him with a steadying hand at his back, ready to help, not carrying him. Smoky light. Picture 3 is the room.",
  persons=[(1, ZEI), (2, FIN)], count=TWO, book=['c2-b116']))
F.append(J('A03', 'frame', 2, [F_ZEI, F_FIN, D('X2-du-entrance'), D('X9-students')], "Wide shot (WS) outside: students come up out of the unmarked stairway beside the small workshop building into daylight, dust on their clothes and in their hair, some helping each other; among them the slim young man clutching his LEFT arm to his chest, limping, the stocky young man at his side helping him along. "
  "Picture 3 is the place; Picture 4 shows how students dress.", persons=[(1, ZEI), (2, FIN)], count=TWO, poster=True))
F.append(J('A04', 'frame', 2, [D('X12-van'), D('X11-medics'), D('X1-street')], "Wide establishing shot (WS) of the street in front of the university building: three old, battered medical vans pulled up at angles, their roof lights glowing, rear ramps down; worn medics in scuffed uniforms helping dusty students; people watching from doorways. Picture 1 is the van; Picture 2 the medics; Picture 3 the street."))
F.append(J('A05', 'frame', 2, [D('X12-van'), D('X11-medics'), D('X1-street')], "Medium shot (MS) at the foot of a battered medical van's lowered ramp: the worn medics at work caring for the hurt students, one shining a chipped hand scanner over a girl's cut forehead, one fitting a mask on a coughing boy; behind, the old, overgrown street of Picture 3. Picture 1 is the van; Picture 2 the medics."))
F.append(J('A06', 'frame', 2, [F_A06, F_ZEI, D('X11-medics')], "Close shot (CS), the same framing as Picture 1: a masked medic in a scuffed, worn uniform fits the soft glowing splint around the slim young man's LEFT forearm as it stiffens into a shell; he isn't looking at it, his eyes on something off screen. Picture 1 is the frame the owner liked for its splint: keep the splint; behind them, the old overgrown street. Picture 3 shows the medics.",
  persons=[(2, ZEI)]))
F.append(J('A07', 'frame', 2, [F_A07, D('X8-instructor'), D('X12-van'), D('X1-street')], "Low-angle shot (LA), the same composition as Picture 1: looking up at the instructor standing on the battered van's lowered ramp, speaking to the students, his work coat torn and grey with dust, a scrape on his cheek; behind him the old, overgrown street and sky. Picture 2 is his design; Picture 3 the van.", book=['c2-b127', 'c2-b128']))
F.append(J('A08', 'frame', 2, [F_ZEI, F_FIN, D('X9-students'), D('X1-street')], "Close two-shot: the slim young man and the stocky young man stand side by side in the crowd of dusty students, all of them facing the same way, toward the instructor off screen, listening; the slim young man's LEFT forearm in a splint held against him. The students dress as in Picture 3; the old street of Picture 4 behind.",
  persons=[(1, ZEI), (2, FIN)], count=TWO))
F.append(J('H01', 'frame', 2, [D('X13-home')], "Establishing shot (WS) at evening: the plain four-storey block of small box-like flats where Zei and his mother live, worn concrete, balconies crowded with plants and laundry, one warm window lit; the low street and trees around it. Picture 1 is the place."))
F.append(J('Q01', 'frame', 2, [D('X14-pyramid')], "Extreme wide shot (EWS) at night: the huge weathered stone pyramid at the southern edge of Pafogai Du, its rows of trees climbing a straight path to halfway up and ringing it at half height; the low, hazy, glowing city below; a straight tree-lined path climbing toward its door. Picture 1 is the design: keep it. No water.", book=['c4-b48', 'c4-b50']))
F.append(J('Q02', 'frame', 2, [F_ZEI, D('X15-security')], "Medium shot (MS) at the players' security check inside the pyramid: the slim young man stands with his arms out while a worn scanning arch and a few hand-sized drones hum around him and an attendant pats down his sides; his hand device and watch already lie in a tray on the counter. His LEFT arm healed, no splint. Picture 2 is the place.",
  persons=[(1, ZEI)], count=ONE, book=['c4-b77', 'c4-b81'], notes='The pat-down is invented (the book has a tray in the elevator and scanning drones at the console); the owner asked for an airport-like check.'))
F.append(J('Q03', 'frame', 2, [D('X16-hall')], "Extreme wide shot (EWS) of the tournament hall from high in the dark tiers: over a thousand people faintly seen; the dark floor far below with its four separate stations on small lit platforms; the huge flat screen above with the dark map and glowing patches. Picture 1 is the hall's design: keep it."))
F.append(J('Q04', 'frame', 2, [F_ZEI, D('X15-security')], "Close-up (CU), shallow focus: the slim young man in the players' waiting area beyond the security check, opening and closing the fingers of his LEFT hand, healed, no brace, testing it; behind him, out of focus, the old stone corridor and the elevator pods. Picture 2 is the place.", persons=[(1, ZEI)], count=ONE, book=['c4-b51']))
F.append(J('Q05', 'frame', 2, [F_BAI, D('X15-security')], "Medium shot (MS): in the players' waiting area by the elevator pods, the wiry young woman walks in, confident, a sly closed-mouth smile. Picture 2 is the place.", persons=[(1, BAI)], count=ONE, book=['c4-b70']))
F.append(J('Q06', 'frame', 2, [F_ZEI, F_BAI, D('X15-security')], "Two-shot in the players' waiting area by the elevator pods: the wiry young woman stands close beside the slim young man and puts her hand on his shoulder, amused; he frowns, fists clenched at his sides, not looking at her. Picture 3 is the place.",
  persons=[(1, ZEI), (2, BAI)], count=TWO, book=['c4-b72', 'c4-b73', 'c4-b74']))
F.append(J('Q07', 'frame', 2, [F_ZEI, D('X16-hall'), D('X17-station')], "Wide shot (WS) of the dark hall's floor: the slim young man walks along a lit path toward his own station, a single console with one chair on a small lit platform; far across the floor, three other players walk toward their own separate stations, only silhouettes in the dark; above, the faint crowd and the big screen. Picture 2 is the hall; Picture 3 the station.",
  persons=[(1, ZEI)], count=ONE, book=['c4-b78', 'c4-b80']))
F.append(J('Q08', 'frame', 2, [F_ZEI, D('X17-station')], "Close-up (CU) of the slim young man seated at his station, the cabled glasses in his hand, frozen, eyes wide, mouth closed, as he hears the teams announced; the cold glow of the console from below; the dark hall behind him, only faint points of light. Picture 2 is the station.",
  persons=[(1, ZEI)], count=ONE, book=['c4-b90', 'c4-b91']))
F.append(J('Q09', 'frame', 2, [D('X16-hall'), D('X17-station')], "Wide shot (WS) of the dark floor of the hall: the four players sit at their four stations far apart, each wearing glasses on a long cable that runs behind the chair, each alone in a small pool of light, seeing only their own display; above them the huge screen shows the whole map to the faint crowd. Picture 1 is the hall; Picture 2 the station.", book=['c4-b82', 'c4-b114', 'c14-b51']))
F.append(J('Q10', 'frame', 2, [D('X18-board'), D('X16-hall')], "Wide shot (WS), the spectacle: the hall's huge flat screen fills most of the frame above the dark tiers, showing the game as the audience sees it: the flat dark map, glowing regions spreading where players can see, streams of small glowing gliders crossing the black, bright walls, debris; the crowd's silhouettes below. Picture 1 is how the map looks: copy it; Picture 2 is the hall.", book=['c4-b108', 'c4-b114', 'c7-b86']))
F.append(J('Q11', 'frame', 2, [D('X18-board')], "Close on the big screen's map: a single small glowing spaceship of cells cuts diagonally across the dark field deep into the far player's lit region and smashes into a bright wall, scattering into debris. Flat, top-down, as in Picture 1, not a 3D landscape.", book=['c4-b125', 'c4-b140']))
F.append(J('Q12', 'frame', 2, [F_Q12, F_BAI, D('X17-station')], "Close-up (CU) of the wiry young woman at her station in the dark, wearing the glasses on their long cable, the cold glow of her display on her face, a sharp, pleased closed-mouth smile; the dark hall behind her, only faint points of light, no crowd close by. Picture 1 is the frame the owner liked for her expression: keep it. Picture 3 is the station.",
  persons=[(2, BAI)], count=ONE, book=['c4-b82', 'c4-b135']))
jobs += F

# ---- Round 3 (Nate's notes of 2 December, "Episode 1 storyboard, round 3"; coding agent, 2026-12-02) ------------------
# Each redo is take g3: an edit of the take Nate preferred (Picture 1), changing only what his note asks. Nothing deleted.
BYJ = {j['id']: j for j in jobs}
R3_KEEP = 'Picture 1 is this frame as drawn before. Redraw it with the same drawing style, colours, light, people, clothes, place and framing, changing only what follows.'
R3_HUMAN = 'Every person is an ordinary human being: human skin tones only, no green, blue or grey skin, no horns, no pointed ears, no creatures.'
R3_TAIL = 'No text, no lettering, no writing, no logos, no numbers. The picture is 16:9, landscape: keep everything that matters inside the middle of the frame.'
R3_ARENA = ('The arena: each of the four players sits on a small round platform on the dark floor, facing OUTWARD toward the audience in the tiers, inside a tall concave shell that curves around the back and sides of the seat like a half-open egg, so the player cannot see anything behind them; in the middle of the floor, behind the players and hidden from them by their shells, the game floats as a large three-dimensional hologram of glowing light, not a screen, which only the audience can see. There is no big screen anywhere.')
ARENA_REF = {'job': 'Q03', 'take': 'g3', 'what': 'the arena as redrawn in round 3 (Q03 g3)'}
ARENA_SENT = 'Picture {n} shows the arena as it now is: copy its layout, shells, platforms, hologram and light.'


def r3(fid, base, change, extra=(), note=''):
    refs = [{'job': fid, 'take': base, 'what': f'{fid} take {base} (Nate\'s preferred version)'}]
    sents = []
    for ref, sent in extra:
        refs.append(ref)
        sents.append(sent.format(n=len(refs)))
    BYJ[fid].setdefault('takes', {})['g3'] = {'refs': refs, 'why': note,
        'prompt': ' '.join([R3_KEEP, change] + sents + [R3_HUMAN, R3_TAIL])}


r3('F05', 'g1', 'Change only the two game holograms: they show the SAME battlefield, the same square of terrain with the same pieces in the same places, seen from each player\'s side. On each player\'s half his own pieces show clearly; most of his opponent\'s side is hidden under drifting cloud, with only a few of the opponent\'s pieces showing where they have been scouted. So blue and orange appear on both holograms, in matching places: mostly blue with a little orange on one, mostly orange with a little blue on the other.',
   note='Nate: "The boards need to be the same board, just with different parts obscured."')
r3('F06', 'g1', 'Change only the hologram on the young man\'s side of the case: seen from this side it cannot be read at all: only a faint buzzing, flickering static of broken, scrambled light, like interference, with nothing readable in it.',
   note='Nate: "you would see a faint buzzing, some sort of static … the hologram would be scrambled" (he prefers direction A).')
r3('F07', 'g1', 'Change only the small retro hover drone: make it bigger in the frame and clearly visible, flying low over the park, as large and as clear as it is in Picture 2.',
   extra=[({'file': 'images-out/ep1-cold-open-v3/frames/F07-g1.png', 'what': 'the earliest frame 07, for its hover drone'}, 'Picture {n} is an earlier drawing of this moment: copy only its hover drone, at that size and clarity.')],
   note='Nate: "It would be cool to see that drone a little bit more, like before."')
r3('F03', 'g1', 'Change only the drone\'s vapour trails: two thin white trails start at its two wingtips and stream straight back behind it, the way it came, narrowing and fading into the distance behind it; nothing comes out of its sides.',
   note='Shown at slide F11. Nate: "They should be diminishing towards the back, coming from the wingtips."')
BYJ['F19b'].setdefault('takes', {})['g3'] = {'refs': [{'job': 'F19', 'take': 'g2', 'what': 'frame 19, direction B (Nate\'s pick), for the drone and the look'}],
    'why': 'Nate: "It should be flying high at this point, not over towns. It\'s coming in trying to be undetected, to bomb."',
    'prompt': ' '.join(['Picture 1 shows this drone earlier on its way: copy the drone exactly and the drawing style. Extreme wide shot (EWS), very high: the drone, small in the frame, flies very high above a thin layer of broken cloud, over open hills and fields far below; no town below it, only, far ahead on the horizon, the faint edge of a low city. It is coming in high and quiet to stay unseen. No ice mountains, no icebergs.', R3_TAIL])}
r3('F21', 'g1', 'Change only the front wall behind the instructor: a screen has come down from the ceiling behind him, a pale pull-down projection screen hanging on its rods, and the projector\'s beam shines onto it from the ceiling in front of him, lighting a simple diagram of dots with short arrows on it; no projector beam falls anywhere else. The room may differ subtly from the other classroom: it is a different room, similar but not the same.',
   note='Nate: "it\'s shining on a screen that\'s dropping down from the ceiling behind him … some sort of screen that has revealed itself."')
r3('F25', 'g2', 'Change only this: no projector beam shines on him. He sits up on the floor among the rubble, holding his injured LEFT arm with his right hand, the arm on the right side of the picture as he faces us; he is not holding his side.',
   note='Nate: "there shouldn\'t be a projector shining on him … Sitting up and clutching his arm."')
r3('F27', 'g1', 'Change only the room: the wall has just collapsed. A wide gap is torn in the wall on the left, broken stone and rubble are strewn across the floor and the desks, dust hangs in the air.',
   note='Nate: "the wall is still intact. There\'s no rubble." (A01\'s direction A has the wall collapsed from the left.)')
r3('A02', 'g1', 'Change only this: the wall on the left has collapsed, rubble across the floor; the stocky young man helps the slim young man step over the rubble toward the door, his arm around him; the slim young man holds his injured LEFT arm with his right hand, not his side.',
   note='Nate: "clutching his side again instead of his arm … the wall isn\'t collapsed … stepping over rubble, or going through the door."')
r3('A03', 'g1', 'Change only the street: it is an emergency a minute after a bomb. Dust billows from the building\'s doorway behind them; dusty, coughing students stumble out; people from the street run toward them to help, some kneeling by the hurt, some calling out; nobody strolls by casually.',
   note='Nate: "It should be an emergency situation. The street looks casual, when a bomb just went off."')
r3('A08', 'g1', 'Change only the splint: it is on his LEFT forearm, the arm on the right side of the picture as he faces us; his other arm, on the left side of the picture, is bare. The stocky young man has no splint and no bandage.',
   note='Nate: "it\'s the wrong arm. It\'s his right arm … switch the arm that\'s bandaged. But I like new direction A."')
r3('Q03', 'g1', 'Change the floor of the hall to the new arena. ' + R3_ARENA,
   note='Nate: "the players are facing outward, towards the audience, with a shield around their backs, like a concave thing … it should be a hologram, not a screen."')
r3('Q07', 'g1', 'Change only the floor: the four players rise up out of the floor on their round platforms into their seats, each already facing outward toward the audience inside its concave shell; no walkways, no elevators to walk into. The slim young man is one of them.',
   extra=[(ARENA_REF, ARENA_SENT)], note='Nate: "have them rise up from the ground into their chairs … facing away, with a concave cover behind them."')
r3('Q08', 'g1', 'Change only the setting: he sits in his seat in the arena, the tall concave shell curving behind and around him, the dark audience in the tiers in front of him; no screens anywhere around him. He has the cabled glasses in his hands, frozen, eyes wide, as he hears the teams announced.',
   extra=[(ARENA_REF, ARENA_SENT)], note='Nate: "He should be in his pod in the arena … he\'s frozen as the teams are announced."')
r3('Q09', 'g1', 'Change the arena: ' + R3_ARENA + ' The four players sit in their shells, glasses on, each lit only by their own display.',
   extra=[(ARENA_REF, ARENA_SENT)], note='Nate: "the arena needs to be redone a bit, with the hologram and the covers."')
r3('Q10', 'g1', 'Change the spectacle: the game is a huge three-dimensional hologram of glowing light floating in the middle of the arena, not a screen: dark ground revealed in glowing patches, streams of small glowing gliders, bright walls, debris; around it, the four players in their shells face outward toward the audience and cannot see it; the crowd in the tiers watches it.',
   extra=[(ARENA_REF, ARENA_SENT)], note='Nate: "Holograms instead of a big screen, I think, is better."')
r3('Q11', 'g1', 'Show instead the audience in the arena watching: in the foreground the backs and heads of the crowd in the tiers; beyond them, in the middle of the arena, the floating hologram, where a single small glowing ship cuts deep into the far player\'s territory and smashes into a bright wall, scattering into debris.',
   extra=[(ARENA_REF, ARENA_SENT)], note='Nate: "It should be the audience in the arena. And there are aliens again."')
r3('Q12', 'g1', 'Change only the setting: she sits in her seat in the arena, the tall concave shell curving behind her, the dark audience in the tiers before her, wearing the glasses on their long cable, her face lit by her display.',
   extra=[(ARENA_REF, ARENA_SENT)], note='Nate: "Looks good, but she\'s not in the arena."')

# ---- Round 4 (Nate and Garance's review of 2 December, notes in ~/snowmoon-notes; coding agent, 2026-12-02) ------------
# Only the clear directions. Each is a new take, an edit of the stated picture; nothing is deleted.
CO4, AC4 = 'images-out/ep1-cold-open-v3/frames/', 'images-out/ep1-after-cold-open/frames/'  # round 4's own names (they shadowed CO and AC before)
STREET16 = ({'file': CO4 + 'F16-g2.png', 'what': 'frame 16, the shop street Nate and Garance liked'}, 'Picture {n} is the street they liked: lived-in, clean but a little old, stone, small shops and cafés with awnings, trees; take the look of its street for the background.')
CLOTHES = 'Everyone\'s clothes are of this world: simple and well kept, in varied colours; not corporate suits, not shabby or stitched together, not all brown and grey, not heavy work clothes.'


def r4(fid, tag, base, change, extra=(), note=''):
    refs = [base[0]]
    sents = [base[1].format(n=1)]
    for ref, sent in extra:
        refs.append(ref)
        sents.append(sent.format(n=len(refs)))
    BYJ[fid].setdefault('takes', {})[tag] = {'refs': refs, 'why': note, 'prompt': ' '.join(sents + [change, R3_HUMAN, R3_TAIL])}


def own(fid, take, what='the version picked or discussed'):
    return ({'job': fid, 'take': take, 'what': f'{fid} take {take} ({what})'}, R3_KEEP)


def earlier(path, what):
    return ({'file': path, 'what': what}, R3_KEEP)


r4('Q12', 'g4', own('Q12', 'g3'), 'Change the setting: she sits in her own seat on the arena floor, inside its tall concave shell, glasses on, her face lit by her display; right beside her, in the next shell, sits the slim young man, her teammate, also playing; the audience is far off in the dark tiers in front of them. The big hologram is not in the shot.',
   extra=[(ARENA_REF, ARENA_SENT), ({'file': 'adaptations/episode-1/cold-open-v3/storyboard/sent/zei-at-the-railing.png', 'what': 'Zei'}, 'Picture {n} is the slim young man with spiky black hair with one blue streak, in an orange jacket: copy only his face, hair and clothes.')],
   note='Nate, 2 December: "why is she in the audience? She should be either in the waiting room or playing in a pod with Zei on her team … the 3D hologram image is not right."')
r4('A08', 'g4', own('A08', 'g3'), 'Change only their ages: the stocky young man looks older, about nineteen, his face and build a little more mature; the slim young man looks eighteen, not younger. The splint stays on the slim young man\'s LEFT forearm.',
   note='Nate (0:29:05): "he changes to be younger sometimes, and we need Fin to be older."')
r4('F21', 'g4', own('F21', 'g3', 'round 3; Nate liked this professor'), 'Keep the instructor, the pull-down screen and the projector. Change the room and the students: a cleaner, bunker-like basement classroom with the moulded desks of Picture 2, no grime and no weeds, not extreme. ' + CLOTHES,
   extra=[({'file': CO4 + 'F21-g1.png', 'what': 'the first pass\'s frame 21, for its desks'}, 'Picture {n} is the classroom drawn earlier: take only the design of its desks and chairs.')],
   note='Nate and Garance (0:21:36 to 0:22:36): the new professor; "they are all dressed like corporate"; "these cool desks… a little bit like a bunker… not so shabby"; "too extreme".')
r4('Q03', 'g4', own('Q03', 'g3'), 'Make the arena cleaner: less dirt and grime, fewer and neater plants, a little trimmed vegetation only. Above the floor, for the audience, add a large glowing hologram of each player\'s face, one above each player\'s shell, showing their expressions. Keep the shells, the platforms and the battlefield hologram as they are.',
   note='Garance (0:36:43): "Just a bit cleaner"; both (0:37:38): "the vegetation inside, but a little leaner"; Nate (0:34:54): "a blown-up hologram of the players\' faces".')
r4('Q10', 'g4', own('Q10', 'g3'), 'Make the arena cleaner: less dirt and grime, fewer and neater plants. Above the floor, add a large glowing hologram of each player\'s face, showing their expressions to the crowd. Keep the battlefield hologram and the shells as they are.',
   note='As Q03.')
r4('A04', 'g3', own('A04', 'g1', 'direction A, Nate\'s pick'), 'Make it cleaner and less sad: the medical vans and the medics\' suits are clean and well kept, not dirty; the street lived-in but clean. Keep the university building with its steps, the vans and the people where they are. ' + CLOTHES,
   note='Garance (0:25:14): "I like the university here… a bit too dirty and sad"; both: the medic pods and suits too dirty.')
r4('A05', 'g3', earlier(AC4 + 'A05-g1.png', 'the first pass\'s A05, its clean medics'), 'Keep the medics, their clean suits and the van as they are. Change the background to a lived-in street of this world, clean but a little old, as in Picture 2, not gleaming white towers. ' + CLOTHES,
   extra=[STREET16], note='Nate (0:27:26): "why is the background so beautiful"; Garance (0:27:38): "change only the background, but their clothes also… all brown and grey".')
r4('A06', 'g3', own('A06', 'g1', 'direction A'), 'Change only this: the medic\'s uniform is cleaner and a little slimmer-fitting, less bulky; the background is the lived-in street of Picture 2.',
   extra=[STREET16], note='Garance (0:28:03): "the uniform of the girl could be cleaner, a bit thinner"; (0:28:20) "change just to the city background".')
r4('A07', 'g3', earlier(AC4 + 'A07-g1.png', 'the first pass\'s A07, for its foreground'), 'Keep Picture 1\'s foreground: the instructor on the van\'s ramp and the students before him, their poses, and the van. Take the background, the buildings and street behind, from Picture 2. ' + CLOTHES,
   extra=[({'job': 'A07', 'take': 'g2', 'what': 'A07 direction B (Nate\'s pick), for its background'}, 'Picture {n} is another drawing of this moment: take only its background.')],
   note='Garance (0:28:44): "keep the background of the other one and the foreground of this one"; Nate (0:28:51): "not the corporate clothes… not such sturdy clothes".')
r4('Q02', 'g3', own('Q02', 'g1', 'direction A, Nate\'s pick'), 'No one pats him down: remove the attendant touching him. Instead a few small hand-sized robot drones hover around him, scanning him with thin beams of light, and his hand device and watch lie in a tray he has just set down. A quick, calm, orderly check, clean and well lit, not dystopian; no guards.',
   note='Garance and Nate (0:33:02): "too dystopian"; Nate: "I don\'t think we need a human patting down… scanned by some robots… just a quick scan."')
r4('Q04', 'g3', own('Q04', 'g1', 'direction A'), 'Change only the people in the background: every one of them is an ordinary human being; remove the alien.',
   note='Nate and Garance (0:35:09): the Star Wars-like alien; "this world doesn\'t have aliens".')
r4('F18', 'g3', own('F18', 'g1', 'direction A'), 'Change the end of the street: there is no cathedral and no grand steps. The street ends among ordinary low one- and two-storey buildings, and the university is reached by an unmarked staircase going down to a basement, under a small hand-made sign panel with cartoon animals and no letters. Clean the street up a little: fewer weeds, less dirt. Keep the shops, the people and the two running boys.',
   note='Nate (0:19:38): "this cathedral is not the Decentralized University… they go down some stairs"; Garance (0:20:56): "clean up a little bit this one".', )
r4('H01', 'g3', earlier(AC4 + 'H01-g1.png', 'the first pass\'s H01, its house pods'), 'Keep the rounded house pods and the path. Make it in between: modest homes of ordinary people, not a resort; lived-in but clean and cared for, small gardens, a few hand-made touches, solar panels and plants; not dirty, not luxurious.',
   note='Nate (0:29:35): "this feels like luxury… something in between… I do like these house pod things"; Garance (0:30:29): "solarpunk… cleaner houses".')
r4('Q01', 'g3', own('Q01', 'g1', 'direction A'), 'Change only the surroundings: less crowded, fewer buildings and people in the foreground, more trees and greenery; the pyramid itself unchanged.',
   note='Garance (0:31:51): "too crowded… more vegetation".')

# ---- Round 5 designs (Nate's notes of 2 December, evening; ~/snowmoon-notes/ep1-notes-round5-dec2.md) -----------------
# Designs first; Nate picks before any frame uses them. Coding agent, 2026-12-02.
INK = 'Detailed comic art in the storyboard\'s drawing style: inked outlines, flat painted colour, clear shapes.'
F_BAI3 = {'file': f'{AC}/raw/D8-bai-g3.png', 'what': "Bai's card (D8-bai take g3: darker, softer; Nate: \"the right design\")"}


def X(id, refs, sents, body, crop=None, notes=''):
    jobs.append({'id': id, 'frame': None, 'stage': 'design', 'round': 5, 'crop': crop, 'refs': refs, 'draft': True, 'invented': True,
                 'prompt': ' '.join(sents + [body, INK, R3_HUMAN, R3_TAIL if crop else 'No text, no lettering, no writing, no logos, no numbers.']),
                 'assist': 'Prompt drafted by the coding agent (Claude, a closed model by Anthropic), 2026-12-02, from Nate\'s notes.', 'notes': notes})


X('X19-clothes', [F_ZEI, F_FIN, F_BAI3],
  ['Pictures 1, 2 and 3 are three young people of this world: their clothes set the style.'],
  'A design sheet on a plain flat warm-grey background: eight ordinary people of Pafogai Du standing side by side, full body: students about eighteen, a teacher, a shopkeeper, an older man, a mother with a small child. Their clothes share the design language of Pictures 1 to 3, a distinct far-future fashion of this world: asymmetric cuts, cropped jackets and long tunics, wrapped panels, ponchos and short capes, layered collars, segmented or gathered trousers, soft boots and wrapped shoes, a thin line of glowing seam here and there, in varied colours (ochre, teal, rust, plum, moss, cream). Practical, clean and well kept. Nothing from today\'s Earth: no hoodies, no jeans, no T-shirts with prints, no sneakers of our world, no Earth backpacks, no suits and ties. Copy only the style of clothes from Pictures 1 to 3, never those people.',
  notes='Nate: "we need to figure out a clothing system… take a look at Zei, Bai and Fin\'s clothing… styles that are more unique and fitting."')
X('X20-map', [], [],
  'A design picture, seen from above at a steep angle: the Minpentai battlefield as the audience sees it, a large hologram of glowing light floating in a dark hall. One continuous square of land, not islands: a flat dark ground faintly gridded in squares; low rock formations as clusters of glowing crystal outcrops scattered across it; at the four home bases, near the corners (two at the bottom, two at the top), fortifications of glowing walls in rings and lines; streams of small gliders crossing the land as moving points of light with short trails, and one larger slow spaceship. Each of the four players has a colour (blue and violet for the two at the bottom, amber and red for the two at the top), and each colour glows in soft pools over exactly the parts of the land that player can see, around small dot-pattern symbols; everything no one can see stays dark.',
  crop='16:9', notes='Nate: "continuous land with fortifications… each person\'s colour glowing over what part they see… research Minpentai." The book: a field black at first, sight within thirty squares of each symbol (c4-b93), rocks, walls, glider factories, gliders, spaceships, home bases (c4-b108, b121, b125); the audience sees "a large detailed map" (c4-b114). Its hologram form is this edition\'s.')
X('X21-pod', [{'job': 'Q12', 'take': 'g4', 'what': 'Q12 take g4, for the rounded pods Nate liked'}],
  ['Picture 1 shows the rounded pods: keep their rounded shell shape and materials.'],
  'A design sheet on a plain flat grey background, the same player pod drawn three times: from the front, from the side, and from above. A rounded shell like a half-open egg that fully encloses one deep seat and its controls, built into the shell, no ordinary desk; its only opening faces forward, out toward the audience. Inside, the player wears electronic glasses on a long cable, sleek, with a faint glow on their inner lenses, and a slim headset with a microphone; a small glowing hologram of a teammate\'s head floats beside the player at eye level. Above the pod, a large floating hologram of the player\'s face. The player seen inside is an ordinary young person of this world.',
  notes='Nate: "encased within the pod… openings facing outward towards the audience… electronic glasses… they talk to each other through headsets, and a little hologram of each other appears."')
X('X22-arena', [{'job': 'Q03', 'take': 'g4', 'what': 'Q03 take g4, for the hall with banners and tidy plants Nate prefers'}],
  ['Picture 1 shows the hall: keep its stone, tiers, banners, tidy plants and light; no ice crystals or icicle shapes anywhere.'],
  'Extreme wide shot (EWS) of the arena in a new layout: in the middle of the floor, a round centre circle with lit paths running out from it, where a round platform has just risen up out of the floor carrying four young players standing together; around the floor, four rounded pods, each opening facing OUTWARD toward the audience in the tiers, none facing the middle; above each pod, a large glowing hologram of a face; in the middle, above the centre circle, the battlefield hologram appearing, hidden from the pods behind their shells. The crowd in the tiers cheering.',
  crop='16:9', notes='Nate\'s new staging: "all four contestants come up in the middle… in the centre circle… they walk to their pods… facing away into the audience… a hologram of their face appears above… the hologram of the board appears in between, where none of the players can see." This edition\'s staging; in the book the players walk lit paths in the dark to their consoles (c4-b78 to b80).')
X('X23-classroom-lit', [{'job': 'F21', 'take': 'g4', 'what': 'F21 take g4, the lit classroom Nate liked'}],
  ['Picture 1 is the lit classroom: keep its room, desks, bunker feeling, light and screen.'],
  'The same classroom, empty, seen from the back toward the front: at the front, the pull-down screen; around it, the walls are covered with a thick, hastily applied layer of shimmering anti-transmission foil, with colourful posters of cute cartoon animals playing with electronic gadgets and chemistry lab equipment against green trees and blue skies stuck on top of the foil; at the front, an inflated cartoon-style pig on the left and a hamster on the right, together holding up a blank banner. No people.',
  crop='16:9', notes='Nate: the lit classroom "also needs the animal posters and the privacy foil". The book: foil with cartoon animals; an inflated pig and hamster holding a poster with the university\'s motto (c2-b38); the motto is not drawn (no text in pictures).')

# ---- Round 6 (Nate's notes on the round 5 designs, 2 December, night; ~/snowmoon-notes/ep1-notes-round5-dec2.md) -------
# Second takes of four designs, and the frames restaged with them (his new quarterfinal staging). New takes only; nothing
# deleted. X23 (lit classroom) is set aside: Nate, "I don't like this classroom… stick more of the ones you've done before".
# Coding agent, 2026-12-02.
BYJ = {j['id']: j for j in jobs}
FACES6 = 'Faces stay soft and natural: smiles are closed-mouthed, no teeth showing.'
ZEI6 = ZEI
BAI6 = "Picture {n} is the young woman's card (Bai): copy only her face, hair, skin and clothes, never the sheet's layout, poses or background."
WORLD = ("clothes of this world in the style of Picture {n}'s design sheet: cloaks, hoods and short capes of different cuts, wrapped panels, "
         "asymmetric jackets, varied trousers and shoes, varied colours; neat hair; a wide range of skin tones; no hoodies, no jeans, no T-shirts, no modern backpacks")


def d(id, tag, what):
    return {'job': id, 'take': tag, 'what': what}


X19b, X20b, X21b, X22b = (d('X19-clothes', 'g2', 'the clothing sheet, take g2'), d('X20-map', 'g2', 'the audience map, take g2'),
                          d('X21-pod', 'g2', 'the player pod, take g2'), d('X22-arena', 'g2', 'the arena, take g2 (the moment the four rise)'))


def r6(fid, tag, refs, sents, change, why, edit=True):
    """A take: refs and their sentences ({n} is the picture's number), then the change. edit=False adds the drawing style."""
    out = [s.format(n=i + 1) for i, s in enumerate(sents)]
    tail = [change] + ([] if edit else [INK, FACES6]) + [R3_HUMAN, R3_TAIL if BYJ[fid]['crop'] else 'No text, no lettering, no writing, no logos, no numbers.']
    BYJ[fid].setdefault('takes', {})[tag] = {'refs': refs, 'why': why, 'prompt': ' '.join(out + tail)}


# Designs, take g2 (edits of g1)
r6('X19-clothes', 'g2', [d('X19-clothes', 'g1', 'the clothing sheet, take g1')],
   ['Picture {n} is this design sheet as drawn before. Redraw it with the same layout of eight people side by side, the same background and drawing style, and the same kinds of clothes: cloaks, hoods, ponchos and short capes in different styles, asymmetric cuts, wrapped panels.'],
   'Change only this. A wide range of skin tones: most of the eight are brown or dark-skinned, from deep dark brown to olive and tan, a few lighter, with faces and features of many different backgrounds. Neat, clean hair: tidy, well-groomed styles, some short and close-cropped, some tied back, braids, a neat bun, a shaved head; no messy or windswept hair. Varied shoes: soft wrapped cloth shoes, low woven slippers, sandals with ankle wraps, soft leather boots, plain low boots; only one or two pairs have a thin glowing seam, the rest have no light at all. Varied trousers: not all baggy cargo trousers; some slim wrapped trousers, a long wrapped skirt, loose straight trousers, a long tunic over leggings.',
   'Nate: "more color… not so many white people… hair all really messy… not all their shoes need to be light up… more variety… cloaked, hooded in different styles."')
r6('X20-map', 'g2', [d('X20-map', 'g1', 'the audience map, take g1')],
   ["Picture {n} shows the battlefield's land as drawn before: keep its look: one continuous dark land faintly gridded in squares, clusters of glowing crystal rock outcrops, glowing walls, gliders as moving points of light with short trails, one larger spaceship, and the four players' colours, blue, violet, amber and red."],
   "Change the setting and the pieces. The setting: no table, no room, no one standing around it: the battlefield is a huge hologram of light floating high above the middle of a dark arena, seen from the tiers, at a slight angle, with the heads of the crowd dark in the foreground, looking up at it. The pieces: each player has several symbols, small glowing dot patterns, spread across their part of the land, not just one; some symbols are ringed by walls, some half-walled, some open; wall lines of different shapes and lengths; streams of gliders heading out from several places; rocks scattered between. Each player's colour glows in soft pools over exactly the parts of the land that player can see, around their symbols; everything no one can see stays dark.",
   'Nate: "more options… multiple places where your symbol is… this can be kind of like what the hologram floating over the crowd looks like"; the table setting "doesn\'t seem right". The book: sight within thirty squares of each symbol (c4-b93); the hologram is this edition\'s.')
r6('X21-pod', 'g2', [d('X21-pod', 'g1', 'the player pod, take g1, its shape Nate likes'), F_ZEI, F_BAI3],
   ['Picture {n} is the design sheet of the player pod as drawn before. Keep its egg-shaped shell, materials, glowing rim, seat, the built-in controls and screen, and its three views: from the front, from the side and from above. Draw the front view largest, on the left.',
    ZEI6, BAI6],
   "Change only this. The same pod in every view: a low curved front panel of the shell always closes over the player's knees and legs, in the front, side and top views alike; only his upper body shows in the opening. The player in the pod is the slim young man of Picture 2, in his own clothes, with sleek electronic glasses, a faint glow in their lenses, and a slim headset with a microphone. Above the pod, his big hologram for the audience is in full natural colour, not blue: his head, shoulders, torso and both hands, large, taller than the pod, showing his expression and his gestures. The teammate's hologram is small and in colour: the head of the young woman of Picture 3, the size of a fist, floating just above the top edge of his screen, in front of him.",
   'Nate: "I like the pod shape… some he has wall in front of his knees, and some he doesn\'t… hologram above his head to be in color… bigger… a big face and his whole torso, including his hands… the little hologram of Bai and Zei… little… floating above the screen… I\'d like to see Zei in this."')
r6('X22-arena', 'g2', [d('X22-arena', 'g1', 'the arena, take g1, which Nate likes'), d('X21-pod', 'g1', "the pod's shape")],
   ['Picture {n} is the arena as drawn before. Keep the hall, its stone, tiers, banners, tidy plants and light, the cheering crowd, the round centre circle with lit paths running out from it, the round platform risen from the floor carrying four young players standing together, and the large colour player cards with faces glowing above each pod.',
    "Picture {n} shows the pods' egg shape."],
   "Change only this. No battlefield hologram anywhere: the game has not started, the air above the centre circle is empty. The four pods are empty: no people in them, no desks. Each pod is the egg-shaped shell of Picture 2, its opening facing OUTWARD, away from the centre, toward the tiers right behind it: the two near pods open toward us and we see into them, empty; the two far pods show us only their closed, rounded backs. A lit path runs from the centre circle out to each pod.",
   'Nate: "I like… the 4 coming up in the center platform… we shouldn\'t actually see the hologram… there also shouldn\'t be people sitting in the booths yet… pods should be opening towards the audience… the colored faces… pop up as they\'re like a card."')

# Frames
SEE = {'zei': (F_ZEI, ZEI6), 'bai': (F_BAI3, BAI6)}
ARENA6 = (X22b, 'Picture {n} is the arena at this moment: take its hall, light, crowd, pods and player cards.')
POD6 = (X21b, "Picture {n} is the player pod: copy its egg-shaped shell, the low front panel over the knees, the built-in screen, the glasses and headset, and its holograms.")
MAP6 = (X20b, 'Picture {n} is the battlefield hologram: copy its land, symbols, walls, gliders and colour pools.')
CLOTHES6 = (X19b, "Picture {n} is the design sheet for this world's clothes.")


def frame6(fid, tag, pairs, change, why, edit=False):
    r6(fid, tag, [p[0] for p in pairs], [p[1] for p in pairs], change, why, edit)


frame6('Q03', 'g5', [ARENA6, POD6],
       'Extreme wide shot (EWS) of the same moment from high in the dark tiers at the back, looking down across the hall: in the foreground the backs and heads of the crowd in the upper tiers, cheering, arms raised; far below, the round platform risen in the centre circle with the four small players standing on it; the four empty egg-shaped pods around the floor, each opening facing outward toward the tiers nearest it; above each pod a large glowing colour player card with a face. No battlefield hologram yet.',
       'Nate\'s new staging: "all four contestants come up in the middle… cheering crowds"; the player cards pop up as they rise.')
frame6('Q04', 'g4', [SEE['zei'], ARENA6],
       'Close-up (CU): the slim young man of Picture 1 stands on the risen platform in the centre circle, opening and closing the fingers of his LEFT hand, healed, no brace, testing it, eyes on it, quiet focus and anticipation; behind him, out of focus, the cheering crowd in the tiers, the hall\'s lights and a glowing colour player card. The moment before the match, tense.',
       'Nate: the moment "when he\'s getting ready to play, with anticipation"; new staging, "Zei flexing his hand" in the centre circle.')
frame6('Q05', 'g3', [SEE['zei'], SEE['bai'], ARENA6],
       'Medium two-shot (MS) on the risen platform in the centre circle: the young woman of Picture 2 steps up close beside the slim young man of Picture 1 and puts her hand on his shoulder, teasing him, a sly closed-mouth smile; he frowns, fists clenched at his sides, not looking at her. Behind them the two other players on the platform, the crowd cheering in the tiers, colour player cards glowing above the pods.',
       'Nate\'s new staging: "Bai messing with him about the compute box and his mom" in the centre circle; replaces Q05 and Q06 in the waiting room.')
frame6('Q07', 'g4', [SEE['zei'], ARENA6, POD6],
       'Wide shot (WS) of the arena floor from the centre circle: the four players walk out along the lit paths, each toward their own pod; in the foreground, seen from behind, the slim young man of Picture 1 walks toward his pod, whose opening faces away from the centre, toward the tiers beyond it, so we see its closed rounded back and he walks around to its front; the other three walk to theirs; the crowd cheering; colour player cards above the pods. No battlefield hologram yet.',
       'Nate: "then they walk to their pods, all facing away into the audience."')
frame6('Q08', 'g4', [SEE['zei'], POD6],
       'Medium shot (MS) from in front of his pod, from the audience\'s side: the slim young man of Picture 1 sits inside his egg-shaped pod, encased, its low front panel over his knees, the cabled glasses in his hands, frozen, eyes wide, mouth closed, as he hears the teams announced; above the pod his big hologram in full colour, head, torso and hands, shows the same frozen face to the crowd. Around, the dark hall and the faint lights of the tiers.',
       'Nate: "a hologram of each face appears above the pods… that\'s where they\'re announced on the same team."')
frame6('Q10', 'g5', [MAP6, ARENA6, POD6],
       'Wide shot (WS), the spectacle, from among the audience in the tiers: in the foreground the backs and heads of the crowd, looking up; above the middle of the arena floats the battlefield hologram of Picture 1, big and bright; around the floor the four egg-shaped pods, each opening facing outward toward the tiers, a player encased in each, and above each pod that player\'s big colour hologram, head, torso and hands. The battlefield hangs where none of the players can see it; only the audience can.',
       'Nate: "the hologram of the board appears in between, where none of the players can see"; the board is the round 5 map.')
frame6('Q12', 'g5', [SEE['bai'], POD6, SEE['zei']],
       'Close-up (CU) from in front of her pod: the young woman of Picture 1 sits in her own egg-shaped pod, encased, its low front panel over her knees, wearing sleek electronic glasses on a long cable with a faint glow in their lenses and a slim headset with a microphone, the glow of her screen on her face, a sharp, pleased closed-mouth smile; just above her screen floats a small colour hologram of the head of the slim young man of Picture 3, the size of a fist. Around her the curved inner shell; no one beside her.',
       'Nate: "separate pods… talking over intercoms… electronic glasses… the new Bai: darker skin, less cut… rounded pods."')

# Q08b, a new frame: the teammates see each other (Nate's new staging).
jobs.append({'id': 'Q08b', 'frame': None, 'stage': 'frame', 'round': 6, 'crop': '16:9', 'refs': [F_ZEI, F_BAI3, X21b], 'draft': True, 'invented': True, 'lettering': None, 'book': [],
             'prompt': ' '.join([ZEI6.format(n=1), BAI6.format(n=2), POD6[1].format(n=3),
                                 "Close-up (CU) inside the pod, over the slim young man's shoulder: he wears the electronic glasses, a faint glow in their lenses, and a slim headset with a microphone; just above the top edge of his screen floats a small hologram of the young woman of Picture 2's head, in colour, the size of a fist, smiling slyly at him; he looks at it, wary. The curved inner wall of the pod around them.",
                                 INK, FACES6, R3_HUMAN, R3_TAIL]),
             'assist': "Prompt drafted by the coding agent (Claude, a closed model by Anthropic), 2026-12-02, from Nate's notes.",
             'notes': 'Nate: "they talk through headsets, and a little hologram of each other appears for them to look at." This edition\'s staging.'})
BYJ['Q08b'] = jobs[-1]

# The other frames: edits of the version discussed.
r6('F21', 'g5', [d('F21', 'g4', 'F21 take g4, which Nate called pretty good'), X19b], [R3_KEEP, CLOTHES6[1]],
   'Change only the students\' clothes: ' + WORLD.format(n=2) + '. Keep the instructor, the room, the screen and the projector; the slim young man and the stocky young man, where they appear, keep their own faces and clothes.',
   'Nate: "the students\' clothes look modern, of our world."')
r6('A04', 'g4', [d('A04', 'g3', 'A04 take g3'), d('A05', 'g3', 'A05 take g3, whose medics have the right gear'), X19b],
   [R3_KEEP, "Picture {n} shows the medics' full gear.", CLOTHES6[1]],
   'Change the medics: every medic wears the full gear of the medics in Picture 2, the same suits and equipment, not ordinary face masks, not backpacks of different colours. Change everyone else, the students being helped, the people watching and those on the steps, to ' + WORLD.format(n=3) + '. Keep the university building, its steps, the vans, the street and where everyone is.',
   'Nate: the medics "don\'t have the full gear"; everyone else wears modern Earth clothes.')
r6('A05', 'g4', [d('A05', 'g3', 'A05 take g3'), X19b], [R3_KEEP, CLOTHES6[1]],
   'Keep the medics, their gear and the van exactly as they are. Change only the students\' and bystanders\' clothes to ' + WORLD.format(n=2) + '.',
   'Nate: "students again in hoodies and modern backpacks."')
r6('A07', 'g4', [d('A07', 'g3', 'A07 take g3'), d('X8-instructor', 'g2', "direction B's instructor, for his trench coat and boots"), X19b],
   [R3_KEEP, 'Picture {n} shows a long trench coat and boots.', CLOTHES6[1]],
   "Change the instructor's clothes: a long trench coat and boots like the man's in Picture 2, but clean and well kept, well cut, no patches, no stains, nothing stuffed in the pockets; he keeps his own face from Picture 1. Frame the shot so his whole head is in the picture, nothing cut off at the top. Change the students' clothes to " + WORLD.format(n=3) + '. Keep the street behind and the van.',
   'Nate: "something like direction B\'s trench coat and boots, but cleaner… show his head… students need different clothes."')
r6('Q02', 'g4', [d('Q02', 'g3', 'Q02 take g3, the scanning bots Nate likes'), {'file': AC4 + 'Q02-g1.png', 'what': "the first pass's Q02, its cleanness"}],
   [R3_KEEP, 'Picture {n} is the first version: take its cleanliness and calm order.'],
   'Change this: clean and orderly like Picture 2, no grime. He sets his hand device and watch into a drawer-tray on a clean counter while the small robot drones hover around him, scanning him with thin beams of light. The people in the background clearly have something to do: two attendants at a counter checking in another player, a player waiting on a bench. The plants are neat and tidy in planters, trimmed, not growing everywhere.',
   'Nate: "too dirty… more like the first pass… unclear what the people in the background are doing… plants… neat and tidy."')
r6('F18', 'g4', [d('F18', 'g3', 'F18 take g3')], [R3_KEEP],
   'Change only this: the plants are neat and tidy, trimmed, in planters and beds, nothing growing wild; no weeds in the cracks of the pavement; no exposed pipes, cables or wiring on the outsides of buildings, the walls clean. Keep the street, the shops, the people, the two running boys and the stairway down.',
   'Nate: "if you have robots cleaning up all the plants… pipes and wiring inside walls."')
r6('H01', 'g4', [d('H01', 'g3', 'H01 take g3')], [R3_KEEP],
   'Change only the distant buildings rising from the water on the right: make them varied and distinct, not all the same spires: towers of different shapes, heights and materials, some stepped, some rounded, some with gardens on their terraces, some of old stone, some of glass and metal, still striking as they rise from the water. Keep everything else as it is: the house, the gardens, the gardener, the laundry, the path, the people, the sunset and the water.',
   'Nate: "the buildings rising from the water should feel more unique… not all the same, but still cool."')
r6('A08', 'g5', [d('A08', 'g4', 'A08 take g4'), F_FIN], [R3_KEEP, "Picture {n} is the stocky young man's card."],
   "Change only the stocky young man's face, so he looks clearly different from the slim young man: a broader, rounder face, a wider, rounder nose, freckles, a heavier jaw, sandy brown hair, as in Picture 2; keep his age (about nineteen), his clothes and his pose. The slim young man stays as he is, the splint on his LEFT forearm.",
   'Nate: Fin "a little too similar to Zei".')

# Round 6 fix (coding agent, my miss): the pods still opened toward the middle in X22 g2 and Q07 g4 (and Q03 g5, Q10 g5).
# Edits of those pictures that turn each pod around; nothing deleted.
TURN = ('Each pod is turned around where it stands, so its opening faces away from the centre circle, toward the tiers behind it, '
        'and its smooth, closed back faces the centre circle.')
r6('X22-arena', 'g3', [d('X22-arena', 'g2', 'the arena, take g2')], [R3_KEEP.replace('changing only what follows', 'changing only the four pods')],
   TURN + ' From where we look: the two pods nearest us open toward us and we see their empty seats; the two pods on the far side of the floor open toward the far tiers, away from us, so we see only their smooth, closed, rounded backs: no opening, no seat and no light inside visible. Everything else stays as it is: the four players on the risen platform, the player cards, the crowd, no battlefield hologram.',
   'Fix: g2\'s pods still opened toward the middle (Nate: "the pods should be opening towards the audience, not towards the middle").')
r6('Q07', 'g5', [d('Q07', 'g4', 'Q07 take g4')], [R3_KEEP.replace('changing only what follows', 'changing only the pods')],
   TURN + ' We look out from the centre circle, so we see only the smooth, closed, rounded backs of the pods: no opening, no seat and no light inside visible on any of them. Each player walks toward the side of their pod, to go around it to the opening on its far side. Everything else stays as it is.',
   'Fix: g4\'s pods opened toward the middle.')
r6('Q03', 'g6', [d('Q03', 'g5', 'Q03 take g5')], [R3_KEEP.replace('changing only what follows', 'changing only the pods')],
   TURN + ' We look down from the back tiers: the two pods nearest us, at the bottom of the picture, open toward us and the tiers below us, and we see their empty seats; the two far pods open toward the far tiers, so we see only their smooth, closed, rounded backs. Everything else stays as it is.',
   'Fix: g5\'s pods opened toward the middle.')
r6('Q10', 'g6', [d('Q10', 'g5', 'Q10 take g5')], [R3_KEEP.replace('changing only what follows', 'changing only the pods')],
   TURN + ' From among the audience: the two pods nearest us open toward us and we see the players inside; the two far pods open toward the far tiers, so we see only their smooth, closed, rounded backs, the players inside hidden from us. Everything else stays as it is: the battlefield hologram, the big player holograms above the pods, the crowd.',
   'Fix: g5\'s far pods opened toward the middle.')

# Round 7 (Nate, 2 December, night): "Let's just have the holograms only showing their head and shoulders only" (no hand
# gestures); "the front pods are facing inward still when they should be facing straight out towards the audience".
# Edits of the last take; nothing deleted. Designs first; Q03, Q08 and Q10 wait for a cap above $12.
HEADS = ('The big hologram above each pod shows only the player\'s head and shoulders, large, in full colour, glowing: '
         'no arms, no hands, no gestures.')
FRONT = ('The two pods nearest us face straight out toward the audience in front of them: each opening points directly at us, '
         'or turned slightly away from the centre circle, never toward it; we look straight into each of them.')
ONLY = lambda what: [R3_KEEP.replace('changing only what follows', 'changing only ' + what)]
r6('X21-pod', 'g3', [d('X21-pod', 'g2', 'the player pod, take g2')], ONLY('the big hologram above the pod'),
   HEADS + ' Everything else stays as it is: the pod, the young man in it, his glasses and headset, the small hologram by his screen.',
   'Nate: holograms "only showing their like head and shoulders only".')
r6('X22-arena', 'g4', [d('X22-arena', 'g3', 'the arena, take g3')], ONLY('the two pods nearest us'),
   FRONT + ' The two far pods stay as they are, their closed backs to us. Everything else stays as it is.',
   'Nate: "the front pods are facing inward still when they should be facing straight out towards the audience."')
r6('Q03', 'g7', [d('Q03', 'g6', 'Q03 take g6')], ONLY('the two pods nearest us'),
   FRONT + ' The two far pods stay as they are, their closed backs to us. Everything else stays as it is.',
   'Nate: front pods straight out toward the audience.')
r6('Q08', 'g5', [d('Q08', 'g4', 'Q08 take g4')], ONLY('the big hologram above the pod'),
   HEADS + ' It shows the same frozen face, eyes wide. Everything else stays as it is.',
   'Nate: holograms head and shoulders only.')
r6('Q10', 'g7', [d('Q10', 'g6', 'Q10 take g6')], ONLY('the two pods nearest us and the big holograms above the pods'),
   FRONT + ' ' + HEADS + ' The far pods stay as they are, their closed backs to us. Everything else stays as it is: the battlefield hologram and the crowd.',
   'Nate: front pods straight out; holograms head and shoulders only.')

# ---- Round 8 (Nate's notes on round 6, 2 December, night; ~/snowmoon-notes/ep1-notes-round5-dec2.md) -------------------
# One arena layout for every shot: the elevator platform in the middle; the four pods at the four corners of the floor,
# each opening facing straight out to the tiers behind it; during play the battlefield lies FLAT on the floor between the
# pods, under the crowd who sit high and look down; above each pod a translucent head-and-shoulders hologram mirroring
# the player. Step 1: the layout and pod designs, and the frames that do not hang on the layout. Step 2 (after Nate looks
# at X20 g3): Q03 g7, Q07 g6, Q10 g7. This block replaces round 7's unmade Q03 g7, Q08 g5 and Q10 g7. Nothing deleted.
LIVE = ('a translucent, glowing, see-through hologram of the player\'s head and shoulders only, large, mirroring exactly what the player '
        'is doing at this moment: no arms, no hands, no gestures')
SMALL_FACING = ('a small translucent, faintly glowing, see-through hologram of {who}\'s head, the size of a fist, floating just above '
                'the top edge of the screen and facing the player, looking at them across the screen')
STREET_OK = (STREET16[0], 'Picture {n} is a street Nate and Garance liked: take the look of its street, buildings and shops.')
UNI = ({'job': 'A04', 'take': 'g4', 'what': 'A04 take g4, the university building Nate chose ("this is the university")'},
       'Picture {n} shows the university building: two storeys, with steps, a few modest pillars and planters.')
ZEI_C, BAI_C = SEE['zei'], SEE['bai']

# Step 1: designs
r6('X20-map', 'g3', [d('X20-map', 'g2', "the battlefield's look, take g2"), d('X22-arena', 'g4', 'the arena and its pods, take g4')],
   ["Picture {n} shows the battlefield's look: keep its land, crystal outcrops, walls, several symbols per player, gliders and the four colour pools.",
    'Picture {n} shows the arena hall, its tiers and crowd, and the egg-shaped pods.'],
   'A design picture of the arena during play, seen from high in the tiers, looking down at a steep angle across the whole floor. The floor is a square; '
   'the four egg-shaped pods stand at its four corners, each with its opening facing straight out, away from the middle, toward the tiers behind it: '
   'the two nearest pods face us and we see the players inside; the two far pods show us their closed backs. Between the pods the battlefield hologram '
   'of Picture 1 lies flat along the floor, covering it like a glowing map laid on the ground, a hand\'s breadth above it; the players in their pods face '
   'away from it and cannot see it. Above each pod floats ' + LIVE + '. The crowd fills the tiers all around, high above the floor, looking down at the battlefield.',
   'Nate: "everybody is sitting high and looking down… on a flat hologram along the floor, and the pods are facing away on the corners so that they can\'t see the hologram."', edit=False)
r6('X21-pod', 'g4', [d('X21-pod', 'g3', 'the player pod, take g3')], ONLY('the two holograms'),
   'The big hologram above the pod is ' + LIVE + ': his face in it is the same as his face in the pod. The small hologram of the young woman\'s head is translucent '
   'and see-through, and it faces him, looking at him across the top of his screen: in the front view we see the back of her head and her hair, not her face; '
   'in the side view we see her profile facing his. Everything else stays as it is.',
   'Nate: Bai\'s hologram "translucent… facing toward him… when we\'re seeing Zei\'s front of his face, we should just be seeing the back of Bai\'s head"; above the pod "a translucent glowing hologram" of his head and shoulders.')
r6('X22-arena', 'g5', [d('X22-arena', 'g4', 'the arena, take g4'), ZEI_C[0], BAI_C[0]],
   [R3_KEEP.replace('changing only what follows', 'changing only the faces on the glowing player cards'), ZEI_C[1], BAI_C[1]],
   'Two of the four player cards show the faces of the slim young man of Picture 2 and the young woman of Picture 3; the other two show two other young players. Everything else stays as it is.',
   'Nate: "these 4 images to actually have Bai and Zei as 2 of the pictures."')

# Step 1: frames that do not hang on the layout
r6('Q05', 'g4', [d('Q05', 'g3', 'Q05 take g3, the posture Nate likes')], ONLY('the setting'),
   'They are in the elevator beneath the arena, before the four come out: they stand on a round lift platform rising up a narrow round shaft, with the two other players behind them; '
   'the shaft\'s wall close around them, a ring of light opening above their heads, the glow of the arena spilling down; no crowd, no pods, no cards. '
   'Keep the two of them exactly: her hand on his shoulder, teasing him, her sly closed-mouth smile; his frown, fists clenched, not looking at her.',
   'Nate: "I like the posture of them. I want them in the elevator while she\'s doing this."')
jobs.append({'id': 'Q03b', 'frame': None, 'stage': 'frame', 'round': 8, 'crop': '16:9', 'refs': [F_ZEI, F_BAI3, d('X22-arena', 'g4', 'the arena, take g4')],
             'draft': True, 'invented': True, 'lettering': None, 'book': [],
             'prompt': ' '.join([ZEI6.format(n=1), BAI6.format(n=2), 'Picture 3 is the arena: take its hall, tiers, crowd and light.',
                                 'Low-angle wide shot (LA, WS) from the arena floor: the round platform rises up out of a round opening in the floor of the centre circle, '
                                 'carrying the four young players, standing; light pours up around its rim; the cheering crowd in the high tiers all around. '
                                 'The slim young man of Picture 1 and the young woman of Picture 2 stand side by side among the four.',
                                 INK, FACES6, R3_HUMAN, R3_TAIL]),
             'assist': "Prompt drafted by the coding agent (Claude, a closed model by Anthropic), 2026-12-02, from Nate's notes.",
             'notes': 'Nate: "a shot of them rising through the elevator… and coming onto the platform." This edition\'s staging.'})
BYJ['Q03b'] = jobs[-1]
r6('Q04', 'g5', [d('Q04', 'g4', 'Q04 take g4, which Nate likes'), BAI_C[0]], ONLY('the glowing player card behind him') + [BAI_C[1]],
   'The card shows the face of the young woman of Picture 2. Everything else stays as it is: his hand, his face, the crowd.',
   'Nate: "maybe we could have Bai as the hologram over his shoulder while he\'s flexing."')
r6('Q08', 'g5', [d('Q08', 'g4', 'Q08 take g4')], ONLY('the big hologram above the pod'),
   'It is ' + LIVE + ': the same frozen face as his in the pod, eyes wide, the glasses in his hands below the frame of the hologram. Everything else stays as it is.',
   'Nate: "a hologram of his current face… mirroring, blown up, his head and shoulders, exactly what he\'s doing right now."')
r6('Q08b', 'g2', [d('Q08b', 'g1', 'Q08b take g1, which Nate called good')], ONLY("the small hologram of the young woman's head"),
   'It is translucent, faintly glowing and see-through, and it faces him, looking at him across the top of his screen: from where we look, we see the back of her head and her hair, not her face. Everything else stays as it is.',
   'Nate: "she should be facing him… we\'d see the back of her head."')
r6('Q12', 'g6', [d('Q12', 'g5', 'Q12 take g5, which Nate called good')], ONLY("the small hologram of the young man's head"),
   'It is translucent, faintly glowing and see-through, and it faces her, looking at her across the top of her screen: from where we look, we see the back of his head and his spiky hair, not his face. Everything else stays as it is.',
   'Nate: "he should be translucent and facing her. So from this perspective, we see the back of his head."')
jobs.append({'id': 'Q12b', 'frame': None, 'stage': 'frame', 'round': 8, 'crop': '16:9',
             'refs': [F_BAI3, F_ZEI, d('Q12', 'g5', 'Q12 take g5, her pod')], 'draft': True, 'invented': True, 'lettering': None, 'book': ['c4-b93'],
             'prompt': ' '.join([BAI6.format(n=1), ZEI6.format(n=2), 'Picture 3 shows her pod: copy its shell, seat, controls and screen.',
                                 'Over-the-shoulder shot (OTS) from behind the young woman of Picture 1, seated in her pod: we see her shoulder, her magenta hair and the side of her glasses; '
                                 'just above the top edge of her screen floats ' + SMALL_FACING.format(who='the slim young man of Picture 2') + ', so we see his face, wary. '
                                 'On her screen, her own view of the game: a dark battlefield faintly gridded in squares, most of it black and unknown, a few soft glowing patches in her colour '
                                 'around her small dot-pattern symbols where she can see, short walls, a stream of tiny gliders heading out. No letters or numbers on the screen.',
                                 INK, FACES6, R3_HUMAN, R3_TAIL]),
             'assist': "Prompt drafted by the coding agent (Claude, a closed model by Anthropic), 2026-12-02, from Nate's notes.",
             'notes': 'Nate: "look from Bai\'s perspective and see his little head floating over top of her screen. And then see her gameplay on the screen." The book: each player sees within thirty squares of their symbols (c4-b93); the screen\'s look is this edition\'s.'})
BYJ['Q12b'] = jobs[-1]
r6('F18', 'g5', [d('F18', 'g4', 'F18 take g4'), STREET_OK[0], UNI[0]], [R3_KEEP, STREET_OK[1], UNI[1]],
   'Change the street and the stairway. The street looks like Picture 2\'s, of this world, not of today\'s Earth: its buildings, shop fronts and paving, tidy, with neat planters. '
   'The stairway down is at the side of the university building of Picture 3: the same two-storey building, seen from its side, with a stairway going down to a lower entrance, '
   'a different part of the school, under the small sign panel with cartoon animals. Keep the two boys running toward it, as they are.',
   'Nate: "a little bit too much like Earth… some of the street designs were better… this side going downstairs to look like the side of the school."')
r6('Q01', 'g4', [d('Q01', 'g3', 'Q01 take g3')], ONLY('the city below the pyramid'),
   'It is clearly a city: rooftops, streets and squares, buildings of varied shapes and heights, warm windows and street lights; trees only in neat rows along the streets and in a few small parks; '
   'no vines on the walls, no hedges, no maze, nothing overgrown or repeated. Keep the pyramid, the two young men in the foreground and the night sky.',
   'Nate: "way too many trees and plants… it doesn\'t look as much like a city… a park with a maze… the vines look too messy."')
r6('A07', 'g5', [{'file': 'images-out/ep1-design-pass-2/frames/A07-g4-top.png', 'what': 'A07 take g4, the top crop Nate saw'}], ONLY("the instructor's clothes"),
   'Give him a long coat of this world instead of a trench coat: a long, well-cut coat with an asymmetric wrapped front and a high soft collar, of a muted fabric, closed with a few hand-made clasps; '
   'under it a plain long tunic and straight trousers, no belt over a sweater; soft, clean boots. Clean and well kept. His face, pose and everything else stay as they are.',
   'Nate: "maybe change the professor\'s clothing a little… I\'ve seen that trench coat before… belt and trousers and sweater… a little bit too Earth-like."')

# Step 2 (after Nate looks at X20 g3): on the one layout.
LAYOUT = (d('X20-map', 'g3', 'the arena during play, take g3 (the layout)'), 'Picture {n} shows the arena\'s layout: the four pods at the corners of the floor, each opening facing straight out to the tiers, the battlefield flat on the floor between them.')
# X22 g5 came out wrong (cards inside the pods, far pods cut off), so step 2 takes the cards' faces from the characters' own cards.
r6('Q03', 'g7', [d('Q03', 'g6', 'Q03 take g6'), LAYOUT[0], ZEI_C[0], BAI_C[0]],
   [R3_KEEP.replace('changing only what follows', 'changing only the pods and the player cards'), LAYOUT[1], ZEI_C[1], BAI_C[1]],
   'The four pods stand at the four corners of the floor as in Picture 2, each opening facing straight out to the tiers behind it: the two nearest us face us and are empty; the two far ones show their closed backs. '
   'Of the glowing player cards above the pods, two show the faces of the slim young man of Picture 3 and the young woman of Picture 4. No battlefield yet. Everything else stays as it is.',
   'Nate: front pods "turned facing straight out at the audience… I want to see Bai and Zei in those pictures."')
r6('Q07', 'g6', [LAYOUT[0], ZEI_C[0], BAI_C[0]], [LAYOUT[1], ZEI_C[1], BAI_C[1]],
   'High wide shot (HA, WS) from above the centre circle, looking down: the four players walk outward from the round platform in the middle along the lit paths, each toward their own pod at a corner of the floor; '
   'every pod opens straight out to the tiers behind it, so the players walk toward its closed back and will go around it; above each pod a glowing player card with a face; the two cards above the pods the slim young man of Picture 2 and the young woman of Picture 3 walk to show their faces; the two of them are among the four walking. '
   'No battlefield yet. The crowd cheering in the high tiers.',
   'Nate: "all walking outward from the center elevator to their 4 pods… Zei and Bai should be on the picture of 2 of them… the pods should be open outward towards the audience."', edit=False)
r6('Q10', 'g7', [LAYOUT[0]], ['Picture {n} is the arena during play: copy its layout exactly: the four pods at the corners, each opening straight out, the battlefield flat on the floor between them, the holograms above the pods.'],
   'Wide shot (WS), the spectacle, from among the audience high in the tiers on one side: in the foreground the backs and heads of the crowd, leaning forward, looking down; below them the battlefield glowing flat along the whole floor, '
   'gliders streaming across it, colour pools spreading; the four pods at the corners facing out, the two nearest us open toward us with the players inside, each with a translucent head-and-shoulders hologram above it mirroring the player.',
   'Nate: "the whole crowd is looking out on the flat ground, which has the gameplay that they\'re looking down on."', edit=False)

# ---- Round 9 (Nate's feedback on round 8, 2 December, night) ------------------------------------------------------------
# A fixed schematic drawn in code (schematic.ts: plan + side view; the model gets the copy with no lettering), then only
# frames 1, 2, 3, 12 and 14 of the round 8 page: X20 g4, X21 g5, X22 g6, Q08 g6, Q10 g8. Everything else is "keep".
SCHEM = ({'file': 'images-out/ep1-design-pass-2/schematic/arena-schematic-ref.png', 'what': "the arena's schematic, drawn in code (schematic.ts), no lettering"},
         "Picture {n} is a plain diagram of the arena: on the left, seen from directly above: the lift in the middle; the square game between the four pods; "
         "each pod a C-shaped shell at a corner of the floor, its open side and its player facing OUT toward the crowd, as the arrows show. On the right, a side view: "
         "the crowd sits high in steep tiers, looking down; each player sits facing the crowd, the shell curving up behind and over him; his head-and-shoulders hologram "
         "floats above the pod with clear space between; the game hovers just above the floor. Follow its layout, proportions and directions exactly, but draw a real arena, "
         "never the diagram itself, its dots or its lines.")
POD9 = (d('X21-pod', 'g4', 'the player pod, take g4'), "Picture {n} shows the pod: a tall egg-shaped shell, open across its front, a seat and controls inside.")
HOLO9 = (d('Q08b', 'g2', "Q08b take g2, the hologram Nate called about right"), "Picture {n} shows how a hologram looks here: see-through, glowing softly, made of light.")
PODS9 = ('The pods follow Picture {s} exactly: one at each of the four corners of the floor; each is the shell of Picture {p}, a tall half-egg much bigger than a person, '
         'open across its front; its open front faces straight OUT toward the crowd in the tiers behind it and its closed, curved back faces the middle of the floor. '
         'The two pods nearest us open toward us; the two far pods show us only their closed, rounded backs.')

r6('X20-map', 'g4', [d('X20-map', 'g3', 'the arena during play, take g3'), SCHEM[0], POD9[0], HOLO9[0]],
   [R3_KEEP.replace('changing only what follows', 'changing only what follows; keep its hall, crowd, tiers, light, camera and the battlefield\'s design: land, crystal outcrops, walls, symbols, gliders and colour pools'),
    SCHEM[1], POD9[1], HOLO9[1]],
   'The battlefield reads clearly as a hologram: made of light, see-through, with faint scan lines and a soft glow, the floor showing through it; it hovers a little off the floor, '
   'a thin band of shadow under it; its raised lands, rocks and crystal outcrops are slightly translucent. ' + PODS9.format(s=2, p=3) + ' In the two near pods each player sits '
   'small, at a real person\'s size inside the big shell, facing us. Above each pod, with clear empty space between, floats that player\'s hologram: head and shoulders only, '
   'see-through and glowing like Picture 4, facing the same way as the player.',
   'Nate: lands "slightly translucent and hover a little off the ground"; the board "should read more clearly as a hologram"; pods wrong, people too big: "fix with the schematic".')
r6('X21-pod', 'g5', [d('X21-pod', 'g4', 'the player pod, take g4')], ONLY('the big hologram above the pod'),
   'It floats higher, above the top of the pod, with clear empty space between the hologram and the shell; it keeps its size. In the view from above, we look down through the '
   'see-through hologram and see, beneath it, the top of the player\'s head inside the pod. Everything else stays as it is.',
   'Nate: "the hologram should float above the top of the pod, with clear space between them… in the overhead view, we should look down through the hologram to the top of the player\'s head."')
r6('X22-arena', 'g6', [d('X22-arena', 'g5', 'the arena, take g5'), SCHEM[0], POD9[0], ZEI_C[0], BAI_C[0]],
   ['Picture {n} shows the arena at this moment: keep its hall, banners and light, and the round lift platform in the middle of the floor, risen, carrying the four young players standing together.',
    SCHEM[1], POD9[1], ZEI_C[1], BAI_C[1]],
   'Draw the arena with this layout, seen from high in the front tiers: the floor round; the crowd cheering, sitting high in steep tiers all around, looking down onto the floor. '
   + PODS9.format(s=2, p=3) + ' The pods are empty. Above each pod, with clear space between, a large glowing player card with a face; two of the cards show the faces of the '
   'slim young man of Picture 4 and the young woman of Picture 5. No battlefield yet: the game has not started.',
   'Nate: "keep the risers and the players coming up to the middle platform. The arena and crowd aren\'t quite right yet."', edit=False)
r6('Q08', 'g6', [d('Q08', 'g5', 'Q08 take g5')], ONLY('what follows'),
   'His hologram floats a little higher, with clear empty space between it and the top of the pod. There are no other pods beside his: he is alone in his corner of the arena; '
   'around his pod, only the floor and the tiers. Everything else stays as it is.',
   'Nate: "his hovering face/hologram should sit a little higher… no pods right next to him. He should be alone in his corner." The tall arena: flagged, left for now.')
r6('Q10', 'g8', [d('X20-map', 'g4', 'the arena during play, take g4'), SCHEM[0]],
   ['Picture {n} is the arena during play: copy its hall, crowd, pods, holograms and the battlefield hologram exactly.', SCHEM[1]],
   'Wide shot (WS) from among the crowd, lower and closer than Picture 1: over the heads and shoulders of spectators leaning on the railing of the front row, looking down onto one corner of the floor. '
   'Right below us stands one pod, facing straight out toward us, the player inside small and lit by his screen, his head-and-shoulders hologram floating above it with clear space between; '
   'the pod\'s closed back is toward the middle. Beyond it the battlefield hologram spreads across the floor, hovering, see-through, gliders streaming across it, colour pools spreading; '
   'on the far side, the far pods\' closed backs and the crowd in the far tiers.',
   'Nate: "pods are weird, same comment as 1/16. This may be the same image as 1/16": a closer shot from the crowd, not the layout picture again.', edit=False)

# Round 9, second try (coding agent): X20 g4, X22 g6 and Q10 g8 kept the old dome pods, because the old arena was Picture
# 1. X20 g5 is drawn from the schematic and the pod design, the old arena only for the battlefield's and hall's look.
POD9b = (d('X21-pod', 'g5', 'the player pod, take g5'), "Picture {n} shows the pod: copy its shell exactly: a tall egg-shaped shell, open across its whole front, a seat and controls inside, a glowing rim.")
r6('X20-map', 'g5', [SCHEM[0], POD9b[0], HOLO9[0], d('X20-map', 'g3', 'the arena during play, take g3, for the battlefield and the hall only')],
   [SCHEM[1], POD9b[1], HOLO9[1], "Picture {n} shows the battlefield's design and the hall's style (stone tiers, banners, warm lights, the crowd): take only those, never its pods or holograms."],
   'A design picture of the arena during play, seen from high in the tiers on one side, looking down at a steep angle across the whole floor, laid out as in Picture 1. The floor is round; '
   'the crowd sits high in steep tiers all around it. At each of the four corners of the floor stands one pod exactly like Picture 2, about twice a person\'s height, its open front facing '
   'straight out toward the tiers behind it and its closed, curved back toward the middle of the floor. The two pods nearest us, at the bottom left and bottom right, open toward us: we see '
   'each player seated inside, small, at a real person\'s size, facing us and the crowd. The two far pods, at the top left and top right, face away toward the far tiers: we see only their '
   'smooth, closed, rounded backs, no opening. Between the four pods the battlefield hologram of Picture 4 lies flat over the floor, hovering a little above it with a band of shadow '
   'beneath: made of light, see-through, faint scan lines, its raised lands and crystal outcrops slightly translucent. Above each pod, with clear empty space between, floats a see-through, '
   'glowing hologram of that player\'s head and shoulders, like Picture 3, facing the same way as the player: over the near pods we see their faces; over the far pods, the backs of their heads.',
   'Second try at Nate\'s 1/16 notes: X20 g4 kept the old dome pods.', edit=False)

# Round 9, third step (coding agent): X20 g5 follows the schematic; the rise (X22 g7) and Q10 (g9) are made from it.
ARENA9 = (d('X20-map', 'g5', 'the arena during play, take g5 (follows the schematic)'), 'Picture {n} is the arena: copy its hall, crowd, tiers, and its four pods exactly: where they stand, their shape, which way each opens.')
r6('X22-arena', 'g7', [ARENA9[0], ZEI_C[0], BAI_C[0]], [ARENA9[1], ZEI_C[1], BAI_C[1]],
   'The same arena, from the same place, a few minutes before play. No battlefield: the floor is bare, with lit paths running from the middle out to each pod. In the middle of the floor a round lift '
   'platform has just risen, carrying the four young players standing together. The pods are empty. Above each pod, with clear empty space between, floats a large glowing player card with a face, '
   'turned the same way as its pod: the two near cards face us and show the slim young man of Picture 2 and the young woman of Picture 3; the far cards face away. The crowd cheering.',
   'Nate: "keep the risers and the players coming up to the middle platform. The arena and crowd aren\'t quite right yet"; on the one layout.', edit=False)
r6('Q10', 'g9', [ARENA9[0], SCHEM[0]], [ARENA9[1] + ' Also copy its battlefield hologram and the players\' holograms.', SCHEM[1]],
   'Wide shot (WS) from among the crowd, lower and closer than Picture 1: over the heads and shoulders of spectators leaning on the railing of the front row, looking down onto one corner of the floor. '
   'Right below us stands one pod, facing straight out toward us, the player inside small and lit by his screen, his see-through head-and-shoulders hologram floating above it with clear space between; '
   'the pod\'s closed back is toward the middle. Beyond it the battlefield hologram spreads across the floor, hovering, see-through, gliders streaming across it, colour pools spreading; '
   'on the far side, the far pods\' closed backs, the backs of their holograms\' heads, and the crowd in the far tiers.',
   'Nate on 14/16: pods weird, maybe the same as 1/16; a closer shot from the crowd on the one layout.', edit=False)

# ---- Round 10: the clothing sheet with a street touch (Nate, 2 December night, for Garance) -----------------------------
# "Garance likes it but thinks perhaps we could combine it with a more modern touch. Zei's hoodie is interesting in this
# regard… Maybe we add a bit more 'dzego street fashion' influence too? At least for some of the younger people."
# The book: "a classic aesthetic of Dzego: pictures of cute cartoon animals playing with electronic gadgets and chemistry
# lab equipment, with a backdrop of green trees and blue skies" (c2-b38); privacy robes are common in Dzego (c5-b68).
STREET_KEEP = ('Picture {n} is this design sheet as drawn before. Redraw it with the same eight people, faces, skin tones, hair, poses, layout, background and drawing style. '
               'The older people (the bearded man in green, the bald old man with the cane) and the young mother keep their clothes exactly.')
ZEI_JACKET = (F_ZEI, "Picture {n} shows the slim young man's cropped orange zip jacket with its hood over a dark top: the modern street touch to take from, never his face.")
STREET_WORDS = ('Dzego street fashion: cropped zip jackets with hoods, hoodies cut short or worn under a short cape, layered tees under ponchos, utility straps, '
                'soft chunky street shoes of this world, patches and small prints in the classic Dzego style of cute cartoon animals playing with gadgets and lab equipment '
                '(no letters or words on them); bright accents in their own colours.')
r6('X19-clothes', 'g3', [d('X19-clothes', 'g2', 'the clothing sheet, take g2, which Nate and Garance like'), ZEI_JACKET[0]], [STREET_KEEP, ZEI_JACKET[1]],
   'Change only the five young people\'s clothes, a mix of the two: each keeps the cape, poncho or wrap of Picture 1 but wears one or two modern street pieces with it, in the spirit of Picture 2 and of ' + STREET_WORDS,
   'Nate for Garance: "combine it with a more modern touch… Zei\'s hoodie… a bit more Dzego street fashion… for some of the younger people." A balanced mix.')
r6('X19-clothes', 'g4', [d('X19-clothes', 'g2', 'the clothing sheet, take g2, which Nate and Garance like'), ZEI_JACKET[0]], [STREET_KEEP, ZEI_JACKET[1]],
   'Change only the five young people\'s clothes, leaning further into the street: each now wears mostly modern street clothes, in the spirit of Picture 2 and of ' + STREET_WORDS + ' Each still keeps one piece from Picture 1, a hood, a short cape, a wrapped panel or a sash, so they belong with the older people.',
   'The same note; a stronger street lean, to compare with g3.')

# ---- Round 11: the clothing sheet, take 1's street look for the young (Nate, 3 December morning) ------------------------
# On X19 g1: "This feels good for young people. And it's ok if the street style has some small animals. But not so many as
# the last take." Take 2's people (skin tones, neat hair) in take 1's young street clothes; animals few and small (c2-b38).
r6('X19-clothes', 'g5', [d('X19-clothes', 'g2', 'the clothing sheet, take g2: its people'), d('X19-clothes', 'g1', "the clothing sheet, take g1: its young people's clothes")],
   ['Picture {n} is this design sheet: keep its eight people exactly, their faces, skin tones, neat hair, poses, layout, background and drawing style; '
    'the bearded man in green and the bald old man with the cane keep their clothes exactly.',
    "Picture {n} is an earlier sheet: take from it only the young people's clothes, never their faces, skin or hair."],
   'Dress everyone else, the young people, in the style of the young people of Picture 2: cropped hooded ponchos and short capes with thin glowing seams, layered tops, '
   'cargo trousers with straps and buckles, shoulder bags and satchels, chunky street boots, some with a glowing trim and some plain. Each young person\'s outfit is different, '
   'in their own colours. In the whole sheet, only two or three small patches in the classic Dzego style of cute cartoon animals playing with gadgets and lab equipment: small, '
   'few, no letters or words.',
   'Nate on take 1: "This feels good for young people… ok if the street style has some small animals. But not so many as the last take."')
r6('X19-clothes', 'g6', [d('X19-clothes', 'g5', 'the clothing sheet, take g5')], [R3_KEEP.replace('changing only what follows', 'changing only the animals')],
   'Remove the two cartoon animals standing on the floor: no animals on the floor at all, only the plain background. Instead, on the clothes, put two or three small embroidered patches, '
   'each the size of a palm, on a sleeve, a bag or a hood: in the classic Dzego style of a cute cartoon animal holding a little gadget or a lab flask; no letters or words. Everything else stays as it is.',
   'Fix (coding agent): g5 drew the animals as animals on the floor, not as patches.')

# ---- Round 12: the clothing sheet as a mix (Nate, 3 December morning) ---------------------------------------------------
# "The new one looks good. Take 4, the more street… some people can be more street like that. There's way too many
# animals… It's okay if like half the girls have a little animal and an occasional guy has a little animal."
r6('X19-clothes', 'g7', [d('X19-clothes', 'g6', 'the clothing sheet, take g6, which Nate likes'), d('X19-clothes', 'g4', 'the clothing sheet, take g4, the more street one')],
   ['Picture {n} is this design sheet as drawn before: keep its eight people, faces, skin tones, hair, poses, layout, background, drawing style and clothes, changing only what follows.',
    'Picture {n} is the same eight people in more street clothes.'],
   'The young man in red (third from the left) and the young woman in purple (fourth from the left) wear the more street clothes they wear in Picture 2 instead. '
   'Cartoon-animal patches: keep only three in the whole sheet, each small, the size of a palm: one on the young woman in teal (second from the left), one on the young woman in purple, '
   'and one on the young man in yellow (first on the left); remove every other animal patch, from the clothes and the bags. No letters or words. Everything else stays as it is.',
   'Nate: some people more street (take 4); animals on about half the girls and an occasional guy, never many.')

# ---- Round 13: iterations on Garance's two pictures (Nate, 3 December: "Garance made a more futuristic clothing style.
# And did a change of pants color. Maybe you can do some iterations of all of these?") ---------------------------------
# Her pictures are kept locally in images-out/ep1-design-pass-2/sent/ (not in git); each recipe names them as hers.
G1 = {'file': 'images-out/ep1-design-pass-2/sent/garance-dzego-look-2.png', 'what': "Garance's clothing sheet 'Dzego look 2' (made by Garance; sent by Nate, 2026-12-03)"}
G2 = {'file': 'images-out/ep1-design-pass-2/sent/garance-minpentai-contest-2.png', 'what': "Garance's picture 'Minpentai contest 2', the four on the platform with new trouser colours (made by Garance; sent by Nate, 2026-12-03)"}
G1_KEEP = ('Picture {n} is a clothing design sheet: keep its eight people, faces, skin tones, hair, poses, layout, background and drawing style, and its futuristic touches: '
           'the embroidered leaves, the thin cyan glowing tech seams and the small cyan wearable devices.')
r6('X19-clothes', 'g8', [G1, d('X19-clothes', 'g7', "the clothing sheet, take g7 (Nate's mix)")], [G1_KEEP, 'Picture {n} is the same eight people in an earlier sheet.'],
   "Change only this, following Nate's rules: the young man in red (third from the left) and the young woman in purple (fourth from the left) wear more street clothes, as they do in Picture 2 "
   "(a cropped hooded jacket, cargo trousers with straps, chunky boots), with Picture 1's leaves and cyan seams on them too. Exactly three small cartoon-animal patches in the whole sheet, each the size of a palm: "
   "one on the young woman in teal, one on the young woman in purple, one on the young man in yellow. Everything else stays as in Picture 1.",
   "Iteration A: Garance's look with Nate's mix (two people more street, three small patches).")
r6('X19-clothes', 'g9', [G1, d('X19-clothes', 'g1', "the clothing sheet, take g1 (Nate: \"feels good for young people\")"), F_FIN],
   [G1_KEEP, "Picture {n} is an earlier sheet: take from it only its young people's street clothes, never their faces, skin or hair.", "Picture {n} is the stocky young man's card: take only the glowing yellow seams of his poncho."],
   "Dress the six young people in the street style of Picture 2's young people: cropped hooded ponchos and short capes edged with thin glowing seams like Picture 3's, layered tops, cargo trousers with "
   "straps and buckles, chunky street boots, some with a glowing trim; each in their own colours, keeping Picture 1's embroidered leaves and cyan tech details. The bearded man in green and the bald old "
   "man with the cane keep their clothes exactly as in Picture 1. At most two small cartoon-animal patches in the whole sheet.",
   "Iteration B: Garance's look with take 1's young street style and Fin's glowing seams.")
r6('X19-clothes', 'g10', [G1], [G1_KEEP],
   'Push the clothes one step further into the future, still cloth, practical and lived-in, never armour or costume: fine light-emitting threads woven into the fabric in soft patterns, '
   'living plant accents (a small sprig of real leaves tucked in a buttonhole or a hat band), slim wrist devices and ear pieces, clasps of polished wood and green glass. Each person keeps the '
   'cut and colours of their clothes. No cartoon-animal patches.',
   "Iteration C: Garance's look, a step further into a solarpunk future.")
r6('Q03b', 'g2', [G2, G1], ["Picture {n} is Garance's picture of the four players on the risen platform: keep its camera, composition, the four people, their poses, faces and trouser colours exactly.",
                            'Picture {n} is the clothing sheet of this world: its embroidered leaves, cyan glowing seams and small wearable devices.'],
   "Change only this. The two other players (the young man in blue on the left and the young woman in yellow on the right) wear clothes in the look of Picture 2, with its leaves and cyan seams. "
   "The slim young man in orange and the young woman in the lime vest keep their own clothes, with Picture 1's trousers. The arena is clean and well kept: no rust, no stains, no grime; a little old at most.",
   "Iteration D: Garance's platform picture; the other two players in her new look; the arena not grimy (Nate).")
SHOTS_TEXT = json.load(open(os.path.join(HERE, '..', '..', '..', 'images-out', 'ep1-arena-design', 'previs', 'shots.json')))
r6('Q03b', 'g3', [{'file': 'images-out/ep1-arena-design/previs/rise-low.png', 'what': 'the blocking render "rise-low", version 2 (arena-design/arena3d.ts)'}, G2,
                  {'file': 'images-out/ep1-arena-design/raw/P1-pod-sheet-g2.png', 'what': 'the pod design sheet, take g2'}],
   ['Picture {n} is a plain 3D blocking render of the arena from this exact camera. Follow it exactly: the same viewpoint, height, lens, horizon and perspective, the lift, the pod and which way it opens '
    '(a pod showing only plain stone is turned away from us), the spinning hologram head above it, the people where they stand. Replace its plain shapes with the finished arena; never copy its flat colours or dots.',
    "Picture {n} is Garance's picture of the four players: copy the four people, their faces, clothes and trouser colours, and its drawing style.",
    'Picture {n} is the design of the pod: copy its shell, materials and glowing rim; never its sheet layout.'],
   'Low-angle wide shot (LA, WS) from the arena floor: the round lift platform has risen out of the floor, carrying the four young players standing together, as in Picture 1. '
   'Where everything is: ' + SHOTS_TEXT['rise-low']['text'] + ' The spinning head is a see-through hologram made of light, in that player\'s colours. '
   'The hall: a clean, well-kept arena of pale stone, steep tiers with warm lights and hanging banners, the crowd cheering; a little old, never grimy.',
   "Iteration E: Garance's four over the v2 blocking render, so the pod and spinning head match the arena design.", edit=False)

# The cap: $10, raised to $12 by Nate, 2 December ("$12 cap is ok"), then to $20 ("I'm fine with going up to 20").
plan = {'about': "DRAFT. Episode 1 design pass 2 (owner's notes of 1-2 December 2026): designs (round 1, takes g1 and g2) and frames (round 2, take g1 from the g1 designs, g2 from the g2 designs). Written by the coding agent (Claude, a closed model by Anthropic).",
        'model': 'gpt-image-2.5-sunburst', 'images_out': 'images-out/ep1-design-pass-2', 'cap_usd': 20, 'jobs': jobs}
json.dump(plan, open(os.path.join(HERE, 'plan.json'), 'w'), indent=1, ensure_ascii=False)
print(len(jobs), 'jobs:', sum(1 for j in jobs if j['round'] == 1), 'designs,', sum(1 for j in jobs if j['round'] == 2), 'frames')
