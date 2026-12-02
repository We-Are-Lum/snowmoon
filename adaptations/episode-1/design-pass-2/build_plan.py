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

# The cap: $10, raised to $12 by Nate, 2 December ("$12 cap is ok").
plan = {'about': "DRAFT. Episode 1 design pass 2 (owner's notes of 1-2 December 2026): designs (round 1, takes g1 and g2) and frames (round 2, take g1 from the g1 designs, g2 from the g2 designs). Written by the coding agent (Claude, a closed model by Anthropic).",
        'model': 'gpt-image-2.5-sunburst', 'images_out': 'images-out/ep1-design-pass-2', 'cap_usd': 12, 'jobs': jobs}
json.dump(plan, open(os.path.join(HERE, 'plan.json'), 'w'), indent=1, ensure_ascii=False)
print(len(jobs), 'jobs:', sum(1 for j in jobs if j['round'] == 1), 'designs,', sum(1 for j in jobs if j['round'] == 2), 'frames')
