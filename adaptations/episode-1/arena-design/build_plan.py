"""
DRAFT. Builds plan.json for the Minpentai arena design pass (Episode 1), overnight 2-3 December 2026. Written by the
coding agent (Claude, a closed model by Anthropic) from Nate's note: "a longer run with schematics of the arena and
working out perspective and a clear design for the pods, player space and tools, and the 3d holograms. You can spend up
to $10 overnight". Run make.ts with --pass=adaptations/episode-1/arena-design.

Every picture here is drawn over a reference made in code (no model): the schematics (pod-schematic.ts and
design-pass-2/schematic.ts) and the grey-box blocking renders from each shot's camera (arena3d.ts). Pictures are kept
whole (no 16:9 crop): Nate, "we don't need to crop things. Show full picture always for now".
The arena, the pods and the holograms are this edition's invention; the book's details are cited in README.md.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
PV = 'images-out/ep1-arena-design/previs/'
SC = 'images-out/ep1-arena-design/schematic/'
D2 = 'images-out/ep1-design-pass-2/raw/'

def f(path, what):
    return {'file': path, 'what': what}

POD_REF = (f(SC + 'pod-ref.png', 'the pod diagram, drawn in code (pod-schematic.ts), no lettering'),
           'Picture {n} is a plain diagram of the player pod: front (as the crowd sees it), side, and from above. Follow its proportions and every part in it exactly, '
           'but draw a finished design, never the diagram\'s flat shapes.')
HOLO_REF = (f(SC + 'holograms-ref.png', 'the hologram diagram, drawn in code (pod-schematic.ts), no lettering'),
            'Picture {n} is a plain diagram of the holograms: top left, a player\'s head-and-shoulders hologram over a pod\'s top, from the front, the side and behind; '
            'top right, a teammate\'s small hologram head over a screen; along the bottom, the battlefield hologram seen side-on, hovering over the floor. Follow its layout.')
POD_LOOK = (f(D2 + 'X21-pod-g5.png', "the pod design Nate liked (design pass 2, X21 take g5)"),
            'Picture {n} shows the look of the pod: its egg-shaped shell, materials, glowing rim and built-in controls.')
HALL_LOOK = (f(D2 + 'X20-map-g5.png', 'the arena during play (design pass 2, X20 take g5), for the hall\'s and the battlefield\'s look only'),
             'Picture {n} shows the look of the hall (stone tiers, banners, warm lights, the crowd) and of the battlefield hologram (dark gridded land, crystal outcrops, walls, '
             'symbols, gliders, colour pools): take only their look, never its layout or its pods.')
HOLO_LOOK = (f(D2 + 'Q08b-g2.png', 'Q08b take g2, the hologram Nate called a good reference'),
             'Picture {n} shows how a hologram looks in this world: see-through, glowing softly, made of light.')
ZEI = (f('adaptations/episode-1/cold-open-v3/storyboard/sent/zei-at-the-railing.png', "Zei at the railing (the owner's Midjourney picture, 2026-11-27)"),
       'Picture {n} is the slim young man (Zei): copy only his face, hair, skin and clothes, never the picture\'s pose, background or light. His head is upright and level.')
BAI = (f('images-out/ep1-after-cold-open/raw/D8-bai-g3.png', "Bai's card (D8-bai take g3, Nate: \"the right design\")"),
       'Picture {n} is the young woman (Bai): copy only her face, hair, skin and clothes, never the sheet\'s layout or background.')

def previs(shot, what):
    return (f(PV + shot + '.png', f'the grey-box blocking render "{shot}" (arena3d.ts): {what}'),
            'Picture {n} is a plain grey 3D blocking render of the arena from this exact camera. Follow its camera exactly: the same viewpoint, height, lens, horizon and '
            'perspective, and the same position, size and direction of everything in it: the floor, the tiers, every pod and which way it opens, the people, the holograms. '
            'Replace its grey shapes with the finished arena; never copy its flat colours, its dots or its plainness.')

INK = 'Detailed comic art: inked outlines, flat painted colour, clear shapes; a lived-in far future, built, patched and kept clean.'
FACES = 'Faces stay soft and natural: smiles are closed-mouthed, no teeth showing.'
HUMAN = 'Every person is an ordinary human being: human skin tones only, no green, blue or grey skin, no horns, no pointed ears, no creatures.'
NOTEXT = 'No text, no lettering, no writing, no logos, no numbers, no labels, no measurement lines, no arrows.'
POD_WORDS = ('Each pod is a tall egg-shaped shell about twice a person\'s height, open across its whole front; the player sits inside on a chair facing out through the opening, '
             'behind a low console whose screen, at lap height, tilts up toward him, so his face and chest show above it; he wears glasses on a long cable and a slim headset.')
HOLO_WORDS = ('Above each pod, with clear empty space between, floats that player\'s hologram: head and shoulders only, about twice life size, see-through, glowing, in colour, '
              'with faint scan lines, facing the same way as the player; over the near pods we see faces, over the far pods the backs of heads.')
BOARD_WORDS = ('The battlefield hologram lies over the floor between the pods, hovering a hand\'s breadth above it: made of light, see-through, faint scan lines, its raised lands and '
               'crystal outcrops slightly translucent, small points of light streaming across it, each player\'s colour glowing in pools where that player can see.')

jobs = []
def job(id, stage, refs, body, notes, persons=False):
    sents = [s.format(n=i + 1) for i, (_, s) in enumerate(refs)]
    parts = sents + [body, INK] + ([FACES] if persons else []) + [HUMAN, NOTEXT]
    jobs.append({'id': id, 'frame': None, 'stage': stage, 'round': 1, 'crop': None, 'refs': [r for r, _ in refs], 'prompt': ' '.join(parts),
                 'draft': True, 'invented': True, 'lettering': None, 'book': [], 'notes': notes,
                 'assist': "Prompt drafted by the coding agent (Claude, a closed model by Anthropic), 2026-12-02 night, from Nate's notes; references drawn in code."})

# ---- Designs ---------------------------------------------------------------------------------------------------------
job('P1-pod-sheet', 'design', [POD_REF, POD_LOOK, ZEI, BAI],
    'A design sheet of the player pod on a plain light-grey background, in three views laid out as in Picture 1: the front as the crowd sees it, the side, and from above; '
    'drawn in the look of Picture 2. In it, as in Picture 1: the shell rises behind the player and over his head and is open toward the crowd; a chair; a low console in front of him '
    'with a screen at lap height tilted up to him, so his face and chest show above it; glasses on a long cable, the cable running under and behind his arm to rest behind him; '
    'a slim headset with a microphone; a tray under the console; a glowing emitter ring on the top of the shell. Above the pod, with clear empty space between, his hologram: '
    'head and shoulders only, about twice life size, see-through, glowing, in colour, with faint scan lines, facing the same way as he does. Just above the screen, a fist-sized '
    'see-through hologram of the young woman of Picture 4\'s head, facing him: in the front view we see the back of her head. The player is the slim young man of Picture 3, '
    'in his own clothes. In the view from above we look down through his hologram to the top of his head.',
    'Nate: "a clear design for the pods, player space and tools". The console, chair, glasses on a long cable and tray are the book\'s (c4-b78, c4-b82); the rest is this edition\'s.', persons=True)
job('P2-holo-sheet', 'design', [HOLO_REF, HOLO_LOOK, ZEI, BAI, HALL_LOOK],
    'A design sheet of the holograms on a dark background, laid out as in Picture 1. Top left: the slim young man of Picture 3\'s hologram floating above the top of a pod, '
    'three times: from the front, from the side, from behind; head and shoulders only, about twice life size, see-through and glowing like Picture 2, in colour, with faint scan '
    'lines, no arms or hands. Top right: a low screen seen from behind a seated player\'s head, and just above the screen a fist-sized see-through hologram of the young woman of '
    'Picture 4\'s head, facing him. Along the bottom: a side-on strip of the battlefield hologram of Picture 5 hovering a hand\'s breadth above a dark floor, light rising from the '
    'floor beneath it, its raised lands and crystal outcrops see-through, points of light streaming across it.',
    'Nate: "a clear design for… the 3d holograms". This edition\'s.', persons=True)

# ---- Key shots, each drawn over its blocking render ----------------------------------------------------------------
job('K1-wide-play', 'frame', [previs('wide-play', 'the arena during play from the back row of the south tiers'), POD_LOOK, HALL_LOOK, HOLO_LOOK],
    'Extreme wide shot (EWS) of the Minpentai arena during play, from the back row of the tiers, looking down across the whole floor. The crowd sits high in steep tiers all around, '
    'looking down. ' + POD_WORDS + ' The four pods stand at the four corners of the floor, as in Picture 1: each opens straight out to the tiers behind it, its closed back toward the middle. '
    + BOARD_WORDS + ' ' + HOLO_WORDS,
    'The layout picture every arena shot follows (X20).')
job('K2-wide-rise', 'frame', [previs('wide-rise', 'the four rise, from the back row of the south tiers'), POD_LOOK, HALL_LOOK, ZEI, BAI],
    'Extreme wide shot (EWS) of the arena a few minutes before play, from the back row of the tiers: in the middle of the bare floor a round lift platform has just risen, carrying the '
    'four young players standing together, among them the slim young man of Picture 4 and the young woman of Picture 5; lit paths run from it out to the four empty pods at the corners, '
    'each opening straight out to the tiers behind it, as in Picture 1. Above each pod, with clear space between, a large glowing player card with a face, turned the way its pod opens: '
    'the two near cards face us and show the faces of the young man of Picture 4 and the young woman of Picture 5. No battlefield yet. The crowd cheering, high in the tiers.',
    'X22 / Q03: the four rise.', persons=True)
job('K3-rise-low', 'frame', [previs('rise-low', 'the lift rising, from the floor'), HALL_LOOK, ZEI, BAI],
    'Low-angle wide shot (LA, WS) from the arena floor: the round lift platform has risen out of the floor, carrying the four young players standing together; the slim young man of '
    'Picture 3 and the young woman of Picture 4 stand side by side among them; light rises around the platform\'s rim; behind them the crowd in the high tiers, cheering; a pod and its '
    'glowing player card at one side, as in Picture 1.',
    'Q03b: the rise.', persons=True)
job('K4-walk-overhead', 'frame', [previs('walk-overhead', 'walking out to the pods, from high above the middle'), POD_LOOK, HALL_LOOK, ZEI, BAI],
    'High-angle wide shot (HA, WS) from high above the middle of the arena, looking down: the four players walk out from the round lift platform in the middle along four lit paths, '
    'each toward their own pod at a corner of the floor, as in Picture 1; each pod opens straight out to the tiers behind it, so the players walk toward its closed back and will go '
    'around it; above each pod a glowing player card. The two walking toward the near pods are the slim young man of Picture 4 and the young woman of Picture 5. The crowd fills the '
    'tiers all around. No battlefield yet.',
    'Q07: walking out to the pods.', persons=True)
job('K5-zei-pod-front', 'frame', [previs('zei-pod-front', "Zei in his pod, from the front row in front of it"), POD_LOOK, HOLO_LOOK, ZEI],
    'Medium shot (MS) from the front row of the crowd, looking at the slim young man of Picture 4 in his pod right in front of us, as in Picture 1: he sits inside the open egg-shaped '
    'shell facing us, behind his low console, its screen at lap height tilted up to him, so we see his face and chest; the cabled glasses in his hands, frozen, eyes wide, mouth closed, '
    'as he hears the teams announced. Above the pod, with clear empty space between, his hologram: head and shoulders only, about twice life size, see-through and glowing like '
    'Picture 3, in colour, showing the same frozen face to the crowd. Behind his pod, the floor, the battlefield hologram and the far side of the arena, as in Picture 1.',
    'Q08: Zei frozen at the announcement.', persons=True)
job('K6-zei-front-row', 'frame', [previs('zei-front-row', "the game from the fourth row, over Zei's pod"), POD_LOOK, HALL_LOOK, HOLO_LOOK],
    'Wide shot (WS) from the fourth row of the crowd, over the heads of the spectators in front, looking down onto the arena: right below us a pod opens toward us, its player seated '
    'inside, lit by his screen, his see-through head-and-shoulders hologram floating above it with clear space between; beyond it the battlefield hologram spreads over the floor. '
    + BOARD_WORDS + ' On the far side, the far pods\' closed backs and the backs of their holograms\' heads, and the crowd in the far tiers. As in Picture 1.',
    'Q10: the game from the crowd.')
job('K7-bai-pod-front', 'frame', [previs('bai-pod-front', 'Bai in her pod, from the front row in front of it'), POD_LOOK, HOLO_LOOK, BAI, ZEI],
    'Medium shot (MS) from the front row of the crowd, looking at the young woman of Picture 4 in her pod right in front of us, as in Picture 1: she sits inside the open egg-shaped shell '
    'facing us, behind her low console, its screen at lap height tilted up to her, wearing sleek glasses on a long cable and a slim headset, a sharp, pleased closed-mouth smile; just '
    'above her screen a fist-sized see-through hologram of the slim young man of Picture 5\'s head, facing her, so we see the back of his head. Above the pod, with clear space between, '
    'her own head-and-shoulders hologram, see-through, glowing, in colour, showing the crowd the same smile. Behind the pod, the floor and the far side of the arena.',
    'Q12: Bai in her pod.', persons=True)

# ---- Second takes (coding agent, same night) -------------------------------------------------------------------------
# K5 and K7: the blocking hologram was a round lens that read as a glowing disc; it is now a flat bust, and the camera
# tilts up so the hologram's head is in frame. K3: the pod at the rise must be empty. P1: drawn without the old pod
# picture, which pulled the screen back up to chest height.
BY = {j['id']: j for j in jobs}
def take(id, tag, refs, body, why, persons=True):
    sents = [s.format(n=i + 1) for i, (_, s) in enumerate(refs)]
    BY[id].setdefault('takes', {})[tag] = {'refs': [r for r, _ in refs], 'why': why,
        'prompt': ' '.join(sents + [body, INK] + ([FACES] if persons else []) + [HUMAN, NOTEXT])}
POD_MATERIAL = ('The shell is built of riveted, worn stone-like panels with a glowing orange rim around its opening and its base, a deep padded chair inside.')
take('P1-pod-sheet', 'g2', [POD_REF, ZEI, BAI, HOLO_LOOK],
     'A design sheet of the player pod on a plain light-grey background, in three views laid out exactly as in Picture 1: the front as the crowd sees it, the side, and from above. '
     + POD_MATERIAL + ' Follow Picture 1\'s parts and heights: the shell rises behind the player and over his head and is open across its whole front toward the crowd; the chair; '
     'a LOW console in front of him, its screen at lap height tilted up toward his face, so his face, shoulders and chest show above it from the front; glasses on a long cable, the cable '
     'running under and behind his arm to rest behind him; a slim headset with a microphone; a tray under the console; a glowing emitter ring on top of the shell. Above the pod, with clear '
     'empty space between, his hologram: head and shoulders only, about twice life size, see-through and glowing like Picture 4, in colour, facing the same way as he does. Just above the '
     'screen, a fist-sized see-through hologram of the young woman of Picture 3\'s head, facing him, so in the front view we see the back of her head. The player is the slim young man '
     'of Picture 2, in his own clothes.',
     'Second try: g1 copied the old pod and its chest-high screen.')
take('K5-zei-pod-front', 'g2', K5_REFS := [previs('zei-pod-front', "Zei in his pod, from the front row in front of it (bust hologram)"), POD_LOOK, HOLO_LOOK, ZEI],
     BY['K5-zei-pod-front']['prompt'].split('Medium shot (MS)')[1].split(INK)[0].join(['Medium shot (MS)', '']).strip()
     + ' The hologram is a bust, head and shoulders, never a ring or a disc.',
     'Second try: g1 drew the blocking\'s round lens as a glowing disc.')
take('K7-bai-pod-front', 'g2', [previs('bai-pod-front', 'Bai in her pod, from the front row in front of it (bust hologram)'), POD_LOOK, HOLO_LOOK, BAI, ZEI],
     'Medium shot (MS)' + BY['K7-bai-pod-front']['prompt'].split('Medium shot (MS)')[1].split(INK)[0].rstrip() + ' The hologram is a bust, head and shoulders, never a ring or a disc.',
     'Second try: g1 drew the blocking\'s round lens as a glowing disc.')
take('K3-rise-low', 'g2', [previs('rise-low', 'the lift rising, from the floor'), HALL_LOOK, ZEI, BAI],
     'Low-angle wide shot (LA, WS)' + BY['K3-rise-low']['prompt'].split('Low-angle wide shot (LA, WS)')[1].split(INK)[0].rstrip() + ' The pod is EMPTY: no one sits in it yet.',
     'Second try: g1 put a player in the pod before play.')

# ---- Third takes (3 December, Nate's notes on the overnight page) ------------------------------------------------------
# The model still turned pods, put Zei in the crowd and walked people the wrong way. Now: the v2 blocking render (lit pod
# interiors, glowing rims, players and holograms in their colours with eyes, spinning heads at the rise, one fixed
# board); the layout written from the geometry (previs/shots.json); fewer pictures (no older arena picture: its pods were
# copied); the hall's look in words (clean, a little old, never grimy).
SHOTS_TEXT = json.load(open(os.path.join(HERE, '..', '..', '..', 'images-out', 'ep1-arena-design', 'previs', 'shots.json')))
POD_SHEET = (f('images-out/ep1-arena-design/raw/P1-pod-sheet-g2.png', 'the pod design sheet, take g2 (Nate: "the new one looks the best")'),
             'Picture {n} is the design of the pod: copy its shell, materials, glowing rim, chair, low console and screen, glasses and headset, and the emitter ring on top; never its sheet layout.')
def previs2(shot):
    return (f(PV + shot + '.png', f'the blocking render "{shot}", version 2 (arena3d.ts)'),
            'Picture {n} is a plain 3D blocking render of the arena from this exact camera. Follow it exactly: the same viewpoint, height, lens, horizon and perspective; every pod where it stands, '
            'and which way it opens: an open pod shows its warm lit inside and its glowing orange rim; a pod showing only plain stone is turned away from us. The people, each in their own colours, '
            'stand and face as their eyes show. Replace its plain shapes with the finished arena; never copy its flat colours, its dots or its plainness.')
HALL = ('The hall: a clean, well-kept arena of pale stone, steep tiers of seats with warm lights and hanging banners, a few tidy plants; a little old, never grimy, no dirt, no stains.')
HOLO2 = ('Every hologram is made of light: see-through, glowing softly, with faint scan lines, in the colours of the person it shows; each player\'s hologram floats above that player\'s own pod with '
         'clear empty space between, beamed up from the glowing ring on the pod\'s top. Zei and Bai are two of the four players; Dza and Pan are two other young players, and their holograms show them, not Zei or Bai.')
BOARD2 = ('The battlefield hologram lies over the floor between the pods, hovering a hand\'s breadth above it: one continuous dark land, faintly gridded, see-through; in each player\'s colour, walls of many '
          'shapes (broken rings round the home bases, L-shapes, zigzags, arcs); clusters of crystal rocks; small dot-pattern symbols; gliders as points of light with short trails; one larger spaceship; '
          'soft pools of each player\'s colour where that player can see.')
SIZE = 'Each pod is the design of Picture 2, about twice a person\'s height; the people are at real human size.'
def take3(id, shot, refs_extra, body):
    refs = [previs2(shot), POD_SHEET] + refs_extra
    sents = [s.format(n=i + 1) for i, (_, s) in enumerate(refs)]
    BY[id].setdefault('takes', {})['g3'] = {'refs': [r for r, _ in refs], 'why': 'Third take: v2 blocking render, layout written from the geometry, fewer pictures.',
        'prompt': ' '.join(sents + [body, 'Where everything is: ' + SHOTS_TEXT[shot]['text'], SIZE, HALL, INK, FACES, HUMAN, NOTEXT])}
take3('K1-wide-play', 'wide-play', [],
      'Extreme wide shot (EWS) of the Minpentai arena during play, from the back row of the tiers, looking down across the whole floor. ' + BOARD2 + ' ' + HOLO2)
take3('K2-wide-rise', 'wide-rise', [ZEI, BAI],
      'Extreme wide shot (EWS) of the arena a few minutes before play, from the back row of the tiers. In the middle of the bare floor the round lift platform has just risen, carrying the four young players '
      'standing together, among them the slim young man of Picture 3 (Zei) and the young woman of Picture 4 (Bai). Lit paths run from the lift out to the four empty pods. Above each pod, a large '
      'see-through hologram of that player\'s head, slowly spinning, caught facing us, so the whole crowd sees whose pod it is; no flat cards, no frames. No battlefield yet. The crowd cheering.')
take3('K4-walk-overhead', 'walk-overhead', [ZEI, BAI],
      'High-angle wide shot (HA, WS) from high above the middle of the arena, looking down: the four players walk out from the round lift platform in the middle along the four lit paths, each '
      'straight toward their own pod at a corner of the floor. Zei (Picture 3) and Bai (Picture 4) are two of them. Above each pod, the spinning hologram of that player\'s head. No battlefield yet.')
take3('K6-zei-front-row', 'zei-front-row', [ZEI],
      'Wide shot (WS) from high in the tiers, over the heads of the spectators, looking down onto the arena floor: below us, at the foot of the tiers, Zei\'s pod opens toward us, Zei (Picture 3) seated '
      'inside facing us and the crowd, lit by his low screen; his head-and-shoulders hologram floats above his pod. Beyond, over the floor, the game. ' + BOARD2 + ' ' + HOLO2)
take3('K7-bai-pod-front', 'bai-pod-front', [BAI, ZEI],
      'Medium wide shot (MWS) from the second row of the crowd, looking down at Bai (Picture 3) in her pod in front of us: she sits inside, facing us, behind her low console, wearing sleek glasses on a long '
      'cable and a slim headset, a sharp, pleased closed-mouth smile. A tiny see-through hologram of Zei\'s head (Picture 4), no bigger than a fist, floats above and to the side of her screen, facing '
      'her, not in front of her face. Above her pod, with clear space between, her own head-and-shoulders hologram, showing the crowd the same smile. Beyond, the floor and the game. ' + BOARD2 + ' ' + HOLO2)

plan = {'about': "DRAFT. The Minpentai arena design pass (Episode 1), overnight 2-3 December 2026: design sheets drawn over code-drawn schematics, and key shots drawn over grey-box "
                 "blocking renders. Written by the coding agent (Claude, a closed model by Anthropic). Pictures kept whole (no crop).",
        'model': 'gpt-image-2.5-sunburst', 'images_out': 'images-out/ep1-arena-design', 'cap_usd': 10, 'jobs': jobs}
# The cap: Nate, 2 December night, "You can spend up to $10 overnight if you want, but don't have to".
json.dump(plan, open(os.path.join(HERE, 'plan.json'), 'w'), indent=1, ensure_ascii=False)
print(len(jobs), 'jobs')
