"""DRAFT. Builds plan.json for the first image pass of Episode 1 after the cold open: Scene A (after the wall), Scene H
(home), Scene Q (the quarterfinal). Same pipeline and style as the cold open pass (../../cold-open-v3/storyboard).

Written by the coding agent (Claude, a closed model by Anthropic), 2026-12-01, from Nate's beats sheet
("Snowmoon Episode 1, after the cold open: storyboard beats", made with Claude from his voice notes of 1 December). The
story beats are Nate's; the staging is invented; book facts are cited by block. This file holds the design frames,
made first and picked by Nate before any scene frame (the brief: "make ONE design frame for each … and wait for my
pick"). The scene frames are added once the designs are picked.

No model is called here. ../../cold-open-v3/storyboard/make.ts --pass=adaptations/episode-1/after-cold-open/storyboard
runs the jobs.
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
S = json.loads((HERE.parents[1] / 'cold-open-v3/storyboard/style.json').read_text())  # the cold open's style, unchanged

ZEI_MJ = 'adaptations/episode-1/cold-open-v3/storyboard/sent/zei-at-the-railing.png'
# Bai (Nate, 2026-12-01: "Midjourney bai isn't too bad. Probably darker skinned than that", then, sending two pictures:
# "Bai between these two looks"): his Midjourney "Bai at the workbench" (2026-11-27, version a360632a, copied unchanged,
# sha256 3608676b…; the first picture he sent is the same file) and the picture of Bai with Zei at a railing he sent
# (fsdedz-vqczwr.jpeg, 2576 x 1438, copied unchanged, sha256 faa0ffa6…; its maker and recipe are not yet recorded).
BAI_MJ = 'adaptations/episode-1/after-cold-open/storyboard/sent/bai-at-the-workbench.png'
BAI_RAIL = 'adaptations/episode-1/after-cold-open/storyboard/sent/bai-with-zei-at-the-railing.jpg'

SHEET_TAIL = S['style'] + ' ' + S['no_text'] + ' Draw it as a finished comic design sheet: inked outlines, painted flat colour.'
INK = 'in exactly the drawing style of Picture 1: its raw, scratchy ink line, textured hatching, bold shapes and colour treatment, at the same level of finish'

jobs = []
jobs.append({
    'id': 'D5-min', 'stage': 'design', 'round': 1, 'crop': None, 'invented': True,
    'refs': [{'file': ZEI_MJ, 'what': 'Zei at the railing (Nate\'s Midjourney picture), for the family resemblance and the drawing style'}],
    'prompt': ' '.join([
        'A character reference sheet for one person, on a plain flat warm-grey background: the same woman drawn three times at the same scale, side by side: a full-body front view, a full-body three-quarter view, and a head-and-shoulders close-up with a warm, tired, guarded expression, her mouth closed; neutral standing poses, even light, the face drawn in full in every view.',
        'She is the young man\'s mother, a woman of about forty-five: white, with pale skin, dark, nearly black hair, practical and tied back, a few loose strands; she clearly looks related to him: his dark eyes, his strong brows, the shape of his face.',
        'Plain, practical, comfortable clothes of an unfamiliar far-future cut in muted warm colours, the clothes of someone who works hard; nothing flashy.',
        'Draw her ' + INK + '. Picture 1 is her son: copy only the family resemblance in his face and the drawing style, never his hair colour, skin, clothes, pose or background. Every view is the same woman.',
        SHEET_TAIL,
    ]),
    'book': ['c4-b73 (Zei wants the prize money to buy a compute box for his mom)'],
    'notes': 'Min, Zei\'s mother. The book names her and never describes her: her look is invented (Nate: white, dark hair, clearly related to Zei). Used by H02 to H04.',
})
jobs.append({
    'id': 'D6-medics', 'stage': 'design', 'round': 1, 'crop': None, 'invented': True, 'refs': [],
    'prompt': ' '.join([
        'A design sheet on a plain flat light-grey background: the emergency medics of this world. Two medics drawn full-body, front and three-quarter, and beside them, drawn larger, their kit: a mask, a hand scanner and an arm splint.',
        'Their uniforms are of an unfamiliar far-future design, otherworldly but practical: close-fitting layered suits in pale stone-grey with broad bands of bright teal, padded at the shoulders and knees, many sealed pockets; soft, close-fitting masks that cover the nose and mouth with two round filters at the cheeks, against smoke and dust, and clear visors that fold up; gloves.',
        'Their tools: a slim hand scanner that glows teal along its edge; a soft splint that wraps around an arm and stiffens into a shell, with a faint glow at its seams; a small hovering kit case.',
        'No crosses, no crescents, no symbols, no insignia, no badges.',
        SHEET_TAIL,
    ]),
    'book': [],
    'notes': 'Not in the book (Nate\'s voice notes: "emergency medics with their own otherworldly look"). Used by A04 to A06.',
})
jobs.append({
    'id': 'D7-vehicle', 'stage': 'design', 'round': 1, 'crop': None, 'invented': True, 'refs': [],
    'prompt': ' '.join([
        'A design sheet for one vehicle, on a plain flat light-grey background: the same emergency vehicle drawn three times at the same scale: from the side, from the back three-quarter with its rear ramp lowered, and from the front.',
        'It is an emergency vehicle unlike anything on our roads: long, low and smoothly rounded, like a polished river stone, riding on a ring of soft, wide, glowing rings instead of ordinary wheels; pale stone-grey with broad bands of bright teal, a strip of soft teal light along its roof; a wide rear ramp that folds down into a step, the inside a bright, clean treatment bay.',
        'No crosses, no symbols, no insignia, no lettering, no numbers. No people.',
        SHEET_TAIL,
    ]),
    'book': [],
    'notes': 'Not in the book (Nate: "Emergency vehicles … a design unlike anything on our roads"). Its ramp is where the professor can stand in A07. Used by A04, A06, A07.',
})
jobs.append({
    'id': 'D8-bai', 'stage': 'design', 'round': 1, 'crop': None,
    'refs': [{'file': BAI_MJ, 'what': 'Bai at the workbench (Nate\'s Midjourney picture, 2026-11-27)'},
             {'file': BAI_RAIL, 'what': 'Bai with Zei at a railing (the picture Nate sent, 2026-12-01; Bai is on the right)'}],
    'prompt': ' '.join([
        'A character reference sheet for one person, on a plain flat warm-grey background: the same young woman drawn three times at the same scale, side by side: a full-body front view, a full-body three-quarter view, and a head-and-shoulders close-up with a confident, sly closed-mouth smile; neutral standing poses, even light, the face drawn in full in every view.',
        'Pictures 1 and 2 are two earlier drawings of her; in Picture 2 she is the young woman on the right, and the young man beside her is not part of this sheet. Draw her as a look between the two: her face shaped between them, sharp-eyed and sly; the darker brown skin of Picture 2; her hair between the two, shaved at the sides, a long, full ponytail in magenta and violet; long dangly earrings; her arms covered in sleeve tattoos as in both; she is about eighteen, wiry and athletic.',
        'Her clothes between the two: a lime-green vest over a fitted dark top, black wide gathered trousers, chunky black boots, a small hip pouch.',
        'Draw her in the drawing style of Picture 1: its raw, scratchy ink line, textured hatching, bold shapes and colour treatment. Copy only her from Pictures 1 and 2, never their layouts, poses or backgrounds. Every view is the same young woman.',
        SHEET_TAIL,
    ]),
    # Nate, 2026-12-01, after g1 was sent: "Actually midjourney one is pretty good. Just a bit darker skin." g2 is his
    # Midjourney picture redrawn with only her skin changed (g1, the look between his two pictures, stays as an alternate).
    'takes': {'g2': {
        'refs': [{'file': BAI_MJ, 'what': 'Bai at the workbench (Nate\'s Midjourney picture, 2026-11-27)'}],
        'prompt': ' '.join([
            'Picture 1 is this young woman as she should look. Redraw Picture 1 exactly: the same pose, face, expression, purple-and-magenta hair, earrings, sleeve tattoos, green vest, purple top, bracelets, workbench, cables, background, light and drawing style, with its raw, scratchy ink line and textured hatching.',
            'Change one thing only: her skin is a bit darker, a deeper warm brown.',
            'The picture is landscape: keep her the same size and in the same place, and extend the workshop background at the left and right edges to fill the frame.',
            S['no_text'],
        ]),
    }},
    'book': ['c4-b70 (a young woman about Zei\'s age)', 'c4-b72 (she has beaten him three times out of three)'],
    'notes': 'Bai Jahen. The book does not describe her looks; a look between the two pictures Nate sent (his Midjourney Bai and Bai with Zei at the railing) is his direction. Used by Q05 to Q07, Q12.',
})
jobs.append({
    'id': 'D9-hall', 'stage': 'design', 'round': 1, 'crop': '16:9', 'invented': True, 'refs': [],
    'prompt': ' '.join([
        S['open'],
        'Extreme wide shot (EWS) of one place, a design frame: the Minpentai quarterfinal hall, deep inside a mountain that has been refurbished as a great stone pyramid. A giant hall carved from the mountain\'s rock, its walls polished stone, tiers of seats rising on every side, filled with more than a thousand spectators, small and varied, in plain clothes. The hall is dark. Across the dark floor, a lit path leads to four giant game consoles, each with a single chair, two on each side of the floor, far apart. High above the floor, filling the hall\'s great open space, the faint glowing outline of a huge, empty holographic stage, a square field of fine lines waiting for the game.',
        'Dim, dramatic light: the glow of the path, the consoles and the waiting stage on the faces of the crowd.',
        S['style'], S['signs'], S['no_text'], 'Draw it as a finished comic panel: inked outlines, painted flat colour, glowing lights.', S['tail'],
    ]),
    'book': ['c4-b48, c4-b49 (the half-kilometre pyramid at the southern edge of Pafogai Du is a refurbished mountain)', 'c4-b78 (a giant room, over a thousand people watching, a path that lights up to a giant game console with a chair)', 'c4-b80 (three other players in the distance; too dark to see who)'],
    'notes': 'The hall. The book gives its size, the crowd, the dark, the lit path and the consoles; the holographic stage above it (what the audience sees) is this edition\'s. Used by Q03, Q04, Q07, Q09, Q10.',
})
jobs.append({
    'id': 'D10-station', 'stage': 'design', 'round': 1, 'crop': None, 'refs': [],
    'prompt': ' '.join([
        'A design sheet for one object, on a plain flat light-grey background, drawn three times at the same scale: a player\'s station for a strategy game played in a great dark hall.',
        'It is a giant game console of an unfamiliar far-future design, a heavy curved desk of dark polished stone and metal with a single deep, high-backed chair; a tray slides out from under it, holding a pair of glasses on a long cable. First, the station from the front, empty; second, from the side, the tray out and the glasses on it; third, from behind the chair, as the player would sit, the glasses\' cable running behind the chair.',
        'No people. No screens with pictures: any surface that glows shows only a plain dark grid.',
        SHEET_TAIL,
    ]),
    'book': ['c4-b78 (a giant game console with a chair)', 'c4-b81 (drones scan each player for devices)', 'c4-b82 (a tray slides out with glasses on a long cable; he puts them on)', 'c4-b93 (the game field appears completely black at first)'],
    'notes': 'The book\'s player station, not the beats sheet\'s "sealed pods" (principle 8: Minpentai matches the book): waiting for Nate\'s answer. Used by Q09.',
})

# ---- Nate's picks and notes on the designs (2026-12-01) --------------------------------------------------------------
# "I think the medics, medvans, even the minpentai arrangement looks pretty cool" (D6, D7, D9 picked; the hall's consoles,
# the book's arrangement, so no sealed pods and no separate station design). "Mother looks too young … should be older
# … overall, the look seems reasonable" (D5 g2, older). "I like being able to show the two versions of [Bai]" (both kept;
# her frames use g2, and Q05 is made in both looks). Then the 24 scene frames ("let's make those follow up").
BY = {j['id']: j for j in jobs}
BY['D5-min']['takes'] = {'g2': {
    'refs': [{'job': 'D5-min', 'take': 'g1', 'what': 'Min, take g1 (Nate: "the look seems reasonable", but too young)'}],
    'prompt': ' '.join([
        'Picture 1 is this woman\'s reference sheet. Redraw it with the same three views, layout, clothes, background and drawing style, and the same face and features, but older: she is about fifty-eight, with grey threaded through her dark hair, deeper lines at her eyes and mouth, a more tired, weathered face, the same strong brows and dark eyes. Still the same woman, just older.',
        S['no_text'],
    ]),
}}

ZEI = 'the slim young man with spiky black hair with one blue streak and dark brown eyes, in an orange cropped zip jacket over a black top, with wide grey trousers'
ZEI_SENT = 'Picture {n} is {who}: copy only that person\'s face, hair, skin and clothes, never the picture\'s pose, head tilt, grin, background or light. His head is held upright and level, not tilted to the side, and his expression is only what this shot describes.'
FIN = 'the stocky, shorter young man with a shaggy mop of sandy brown hair and freckles, in a cherry-red hooded poncho-shell with glowing yellow seams, with a rounded backpack'
MIN = 'the woman of about fifty-eight with dark hair threaded with grey and a tired, weathered face, in plain, practical clothes'
BAI = 'the wiry young woman with dark brown skin, purple-and-magenta hair, long geometric earrings, sleeve tattoos and a green vest'
PROF = 'the instructor, an older man with grey hair and glasses, in plain dark clothes'
Z, F = 'the slim young man', 'the stocky young man'
CO = 'images-out/ep1-cold-open-v3/'
REF = {
    'zei': ({'file': ZEI_MJ, 'what': 'Zei at the railing (Nate\'s Midjourney picture)'}, lambda n: ZEI_SENT.format(n=n, who=ZEI)),
    'fin': ({'file': CO + 'raw/D0-fin-g2.png', 'what': 'Fin\'s card (the cold open\'s D0-fin g2, Nate\'s pick)'}, lambda n: S['person_ref'].format(n=n, who=FIN)),
    'min': ({'job': 'D5-min', 'take': 'g2', 'what': 'Min, older (D5-min g2)'}, lambda n: S['person_ref'].format(n=n, who=MIN)),
    'bai': ({'job': 'D8-bai', 'take': 'g2', 'what': 'Bai: Nate\'s Midjourney Bai (D8-bai g2)'}, lambda n: f'Picture {n} is {BAI}: copy only that person\'s face, hair, skin, tattoos and clothes, never the picture\'s pose, background or light.'),
    'bai1': ({'job': 'D8-bai', 'take': 'g1', 'what': 'Bai: between Nate\'s two pictures (D8-bai g1)'}, lambda n: S['person_ref'].format(n=n, who=BAI)),
    'prof': ({'file': CO + 'frames/F21-g1.png', 'what': 'the cold open\'s frame 21, for the instructor\'s look'}, lambda n: f'Picture {n} shows the classroom earlier: the older man standing by the lectern is {PROF}; copy only his look, nothing else from it.'),
    'room': ({'file': CO + 'frames/P-B-g4.png', 'what': 'the cold open\'s lit classroom (P-B g4, Nate\'s pick)'}, lambda n: f'Picture {n} shows how this classroom looks: take its layout, desks, walls, colours and light; it has nobody in it.'),
    'building': ({'file': CO + 'frames/F18-g1.png', 'what': 'the cold open\'s frame 18, for the university building'}, lambda n: f'Picture {n} shows the street earlier, with the university building at its end: copy only the building\'s look, nothing else from it.'),
    'medics': ({'job': 'D6-medics', 'what': 'the medics (D6-medics, Nate\'s pick)'}, lambda n: f'Picture {n} is the design of the emergency medics: copy their uniforms, masks and tools exactly, never the sheet\'s layout or background.'),
    'van': ({'job': 'D7-vehicle', 'what': 'the medical van (D7-vehicle, Nate\'s pick)'}, lambda n: f'Picture {n} is the design of the medical van: copy its shape, colours, glowing rings and ramp exactly, never the sheet\'s layout or background.'),
    'hall': ({'job': 'D9-hall', 'what': 'the quarterfinal hall (D9-hall, Nate\'s pick)'}, lambda n: f'Picture {n} shows the quarterfinal hall: take its stone, tiers, crowd, consoles, lit paths, the holographic stage above and its dark, glowing light.'),
}
HUMAN = 'Every person in the crowd is an ordinary human being, of many kinds, in plain clothes.'
ARM = 'His LEFT arm is the injured one.'


def nf(fid, scene, title, shot, refs, light, people=0, faces=True, lines=None, book=None, notes=None, invented=True, crop='16:9', street=False):
    parts = [S['open'], shot, light]
    if people and faces:
        parts.append(S['faces'])
    parts += [REF[r][1](i) for i, r in enumerate(refs, start=1)]
    if people:
        parts += [S['count'][str(people)] if str(people) in S['count'] else '', S['others'], S['ground']]
    parts += [S['style'], S['signs_street'] if street else S['signs'], S['no_text'], S['close'], S['tail']]
    jobs.append({'id': fid, 'stage': 'frame', 'round': 2, 'crop': crop, 'scene': scene, 'title': title,
                 'refs': [REF[r][0] for r in refs], 'prompt': ' '.join(p for p in parts if p),
                 'book': book or [], 'notes': notes, 'invented': invented})


# Scene A: after the wall ("minutes after the blast: dust on everyone, the professor scuffed")
nf('A01', 'A', 'The lit classroom full of smoke; students tapping their wrists to silence their watch alarms',
   'Wide shot (WS) of the lit classroom minutes after the blast: thick grey smoke fills the room, broken stone on the floor and desks, part of a wall down; the students, dusty and shaken, sit up or stand among the desks, each tapping the small watch on their wrist to silence its alarm, the little screens glowing.',
   ['room'], 'The room\'s light dimmed and hazy, cut by the smoke.', book=['c2-b108 (smoke fills the room; every watch beeps; the students tap them quiet)'], invented=False)
jobs[-1]['prompt'] = jobs[-1]['prompt'].replace(S['others'], 'Every person is an ordinary student in plain, muted everyday clothes, dusty.')
nf('A02', 'A', 'Fin hauling Zei up from the floor, Zei\'s left arm hanging',
   'Medium shot (MS) in the dusty, smoky classroom: ' + F + ', unhurt, grabs ' + Z + ' with both arms and pulls him up off the floor toward a chair; ' + Z + '\'s left arm hangs limp at his side, his face stunned. ' + ARM,
   ['zei', 'fin', 'room'], 'Smoky, dim light; dust everywhere.', people=2, faces=False, book=['c2-b106 (his arm does not respond)', 'c2-b107 (Fin pulls him up off the ground and onto a chair, completely uninjured)'], invented=False)
nf('A03', 'A', 'Students coming out of the university building into daylight, dust on their clothes',
   'Wide shot (WS) from outside: students stream out of the university building\'s doors and down its steps into bright daylight, dust on their clothes and in their hair, some helping others, some coughing; among them ' + F + ' steadies ' + Z + ', who holds his left arm. ' + ARM,
   ['zei', 'fin', 'building'], 'Bright daylight after the dark; a haze of dust drifting from the doors.', people=2, faces=False, street=True)
nf('A04', 'A', 'Emergency vehicles pulled up outside: a design unlike anything on our roads',
   'Wide establishing shot (WS) of the street in front of the university building: three of the medical vans pulled up at angles, their teal roof lights glowing, rear ramps down; medics hurrying out; dusty students on the steps and the pavement.',
   ['van', 'building', 'medics'], 'Daylight; the teal glow of the vans\' lights.', street=True)
nf('A05', 'A', 'The medics at work, caring for people',
   'Medium shot (MS) at the foot of a medical van\'s lowered ramp: the medics at work caring for the hurt students, one shining a hand scanner over a girl\'s cut forehead, one fitting a mask on a coughing boy, one kneeling to wrap a student\'s ankle in a glowing splint; dusty students sitting on the ramp and the kerb waiting their turn.',
   ['medics', 'van'], 'Daylight; the teal glow of the tools.', notes='Nate: "I\'d want to see a scene where the medics are caring for people."')
nf('A06', 'A', 'A medic fitting a brace or wrap to Zei\'s left arm; Zei watching something off screen',
   'Close shot (CS): a masked medic fits the soft glowing splint around ' + Z + '\'s LEFT forearm as it stiffens into a shell; ' + Z + ' isn\'t looking at it: his eyes are on something off screen to one side, still dazed. ' + ARM,
   ['zei', 'medics'], 'Daylight; the splint\'s faint glow on his arm.', people=1, faces=False)
nf('A07', 'A', 'The professor, scuffed and dusty, standing on a vehicle ramp, speaking to the students',
   'Low-angle shot (LA) looking up at ' + PROF + ', his clothes torn and grey with dust, a scrape on his cheek, his glasses cracked: he stands on the lowered ramp of a medical van and speaks to the gathered students below him, one hand raised, steady and grim, giving a speech.',
   ['prof', 'van'], 'Daylight behind him; the van\'s teal light at his feet.', people=1, faces=False,
   book=['c2-b127 (the instructor says what the Arctics want)'], notes='Nate: "the professor is standing up and giving a speech". His words are not chosen yet (the book\'s instructor line, c2-b127, or Nate\'s own).')
nf('A08', 'A', 'Zei listening, arm braced, Fin beside him; the first time his face is serious',
   'Close two-shot: ' + Z + ' and ' + F + ' stand side by side in the crowd of dusty students, listening to the speech off screen; ' + Z + '\'s LEFT forearm is in the glowing splint; for the first time his face is completely serious, no smirk at all; ' + F + ' glances at him. ' + ARM,
   ['zei', 'fin', 'medics'], 'Daylight; dust in the air.', people=2, faces=False)
jobs[-1]['prompt'] = jobs[-1]['prompt'].replace(REF['medics'][1](3), 'Picture 3 shows the medics\' kit: copy only the soft glowing arm splint from it, nothing else.')

# Scene H: home ("a scene in their living room with mom caring for him")
nf('H01', 'H', 'A small private home in Pafogai Du, evening light',
   'Establishing shot (WS): a small private home in Pafogai Du at evening, a low dwelling of an unfamiliar design tucked among trees and other low buildings, warm light in its windows, the sky turning to dusk.',
   [], 'Evening light, warm windows, the first lamps on the street.', street=True)
nf('H02', 'H', 'Min, Zei\'s mother, unwrapping the bandage from his arm in their living room',
   'Medium two-shot in their small living room at evening: ' + MIN + ' sits beside ' + Z + ' on a low couch, carefully unwrapping the bandage and splint from his LEFT forearm, her hands gentle, her face concentrated; he watches her. Lived-in room: cushions, a lamp, shelves, small belongings, all of an unfamiliar design. ' + ARM,
   ['zei', 'min'], 'Warm lamplight, the window dark blue with evening.', people=2, notes='Nate: "a scene in their living room with mom caring for him".')
nf('H03', 'H', 'Min\'s face as she looks at the arm',
   'Close-up (CU) of ' + MIN + ', looking down at her son\'s arm out of frame: worried, quiet, holding it in.',
   ['min'], 'Warm lamplight from one side.', people=1)
nf('H04', 'H', 'Zei opening and closing his fingers to show her it\'s fine; she isn\'t convinced',
   'Close shot on ' + Z + '\'s LEFT hand in the foreground, opening and closing his fingers to show it works; behind it, soft, ' + MIN + '\'s face, not convinced. ' + ARM,
   ['zei', 'min'], 'Warm lamplight.', people=2, faces=False, book=['c4-b51 (he opens and closes each finger on his injured arm)'], invented=False)

# Scene Q: the quarterfinal (players at the book's consoles; the 3D battle is what the audience sees)
nf('Q01', 'Q', 'The mountain pyramid at the edge of the city',
   'Extreme wide shot (EWS): at the southern edge of Pafogai Du, a half-kilometre-tall pyramid of smooth, clad stone with a square base, like something built by a great civilisation a thousand years ago; two rows of trees run up a path from its foot to a point halfway to the top, and another row of trees goes around it at exactly the halfway height. In the foreground, the low-rise city among its trees.',
   [], 'Late afternoon light on the stone.', book=['c4-b48 (the half-kilometre pyramid, its square base, the rows of trees)', 'c4-b49 (a refurbished mountain)'], invented=False, street=True)
nf('Q02', 'Q', 'An elevator pod with a tray; Zei setting his watch on it',
   'Close shot (CS) inside a small elevator pod descending: a tray has slid out of its wall; ' + Z + '\'s hands set his watch and his hand device on the tray. His left arm is healed: no brace.',
   ['zei'], 'Soft, clean light inside the pod.', people=1, faces=False, book=['c4-b77 (an elevator pod; a tray asks for every electronic device; he puts his hand device and watch on it)'], invented=False)
nf('Q03', 'Q', 'The hall: more than a thousand people, a huge hologram stage',
   'Extreme wide shot (EWS) of the quarterfinal hall from high in the tiers: more than a thousand people filling the seats, the dark floor far below with its four consoles on lit paths, and above them the huge holographic stage, a vast square field of fine glowing lines. ' + HUMAN,
   ['hall'], 'Dark, with the glow of the stage and the paths.', book=['c4-b78 (over a thousand people watching)'], invented=False)
nf('Q04', 'Q', 'Zei flexing his left hand, the crowd cheering behind him',
   'Close-up (CU), shallow focus: ' + Z + ' on the lit path to his console, opening and closing the fingers of his LEFT hand, healed, no brace; behind him, out of focus, the crowd in the tiers cheering. ' + HUMAN,
   ['zei', 'hall'], 'The glow of the path from below; the hall dark behind.', people=1, book=['c4-b51 (his arm felt fully healed)'], invented=False)
nf('Q05', 'Q', 'Bai arriving: her first frame in the series',
   'Medium shot (MS): ' + BAI + ' walks in, confident, a sly closed-mouth smile, at the edge of the hall\'s floor; people turn to look. ' + HUMAN,
   ['bai', 'hall'], 'Dark hall, the glow of the paths on her.', people=1, book=['c4-b70 (another woman walked in, about Zei\'s age)'], invented=False)
nf('Q06', 'Q', 'Bai and Zei face to face before the match; she is enjoying it, he isn\'t',
   'Two-shot: ' + BAI + ' stands close to ' + Z + ', her hand on his shoulder, enjoying herself, a sly closed-mouth smile; he has turned half away from her, frowning, his fists clenched.',
   ['zei', 'bai', 'hall'], 'Dark hall, warm glow from the paths.', people=2, book=['c4-b72 (he frowns and turns away)', 'c4-b73 (she puts her hand on his shoulder)', 'c4-b74 (he clenches his fists)'], invented=False)
nf('Q07', 'Q', 'The four players on stage, two teams of two; Zei and Bai side by side, not looking at each other',
   'Wide shot (WS) of the hall\'s floor: four players at the four consoles, two teams of two; ' + Z + ' and ' + BAI + ' stand side by side at their team\'s pair of consoles, not looking at each other; the other team\'s two players far across the floor, in shadow; the crowd above. ' + HUMAN,
   ['zei', 'bai', 'hall'], 'Spotlit paths on a dark floor.', people=2, book=['c4-b80 (three other players in the distance)', 'c4-b90 (team Zau: Zei Leimin and Bai Jahen)'], invented=False)
jobs[-1]['prompt'] = jobs[-1]['prompt'].replace(S['count']['2'], 'Exactly two main people, each appearing once; the other team\'s two players are ordinary figures in shadow.')
nf('Q08', 'Q', 'Zei frozen as the teams are announced',
   'Close-up (CU) of ' + Z + ' at his console, frozen, eyes wide, mouth closed, as he hears the teams announced.',
   ['zei', 'hall'], 'The cold glow of the console from below; the dark hall behind.', people=1, book=['c4-b91 (Zei froze)'], invented=False)
nf('Q09', 'Q', 'The players at their consoles, each staring at a plain grid',
   'Wide shot (WS) of the dark floor of the hall: the four players sit at their four consoles, far apart, each wearing glasses on a long cable that runs behind their chair, each staring at a plain dark grid glowing faintly on the console in front of them; above them, the holographic stage is still empty. The players see only their plain grid.',
   ['hall'], 'Almost dark: the faint grids, the paths.', book=['c4-b82 (glasses on a long cable)', 'c4-b93 (the game field appears completely black at first)'], invented=False,
   notes='Nate\'s pick: the book\'s console arrangement in the hall design, not sealed pods.')
nf('Q10', 'Q', 'What the audience sees: the battle in 3D above the hall',
   'Wide shot (WS), the spectacle: above the dark hall the game is in full play as a giant hologram for the audience: two teams\' territories, blue and orange, walls of light cubes building, streams of gliders streaking on light trails, ships, rock formations, flashes where they meet; the crowd below lit by it, faces upturned. ' + HUMAN,
   ['hall'], 'The hologram\'s blue and orange light on everything.', book=['c4-b84 (walls, gliders, rocks)', 'c4-b95 (walls and glider factories)'], notes='Nate: "I would want to see the game active too." The 3D view is the audience\'s; the players see only their grid.')
nf('Q11', 'Q', 'A single ship crashing deep into enemy territory',
   'Close on the hologram: a single small glowing ship crashes deep into the enemy\'s orange territory, against the last intact wall of their home base, and bursts into fluttering, chaotic shapes of light.',
   ['hall'], 'Glowing hologram light against the dark.', book=['c4-b131 (Zei\'s ship crashes against the remaining wall of Pan\'s home base and flutters into chaotic shapes)'], invented=False)
nf('Q12', 'Q', 'For one turn, the chaos forms Bai\'s symbol; her face lit by it',
   'Two frames side by side, split down the middle: on the left, in the hologram, the chaotic shapes of light come together for one moment into a simple symbol, a PLACEHOLDER: a plain ring of six glowing dots around a seventh; on the right, close on ' + BAI + ' at her console, glasses on, her face lit by its glow, her lips parted in surprise.',
   ['bai', 'hall'], 'Hologram light.', people=1, faces=False, book=['c4-b132 (for one turn the chaos forms a symbol)', 'c4-b133 (Bai\'s symbol)'],
   notes='The symbol is a PLACEHOLDER (a ring of six dots around a seventh): Bai\'s symbol is not decided.')

# Q05 in Bai's other look (Nate: "I like both of those and want to show both to people")
BY = {j['id']: j for j in jobs}
q5 = BY['Q05']
q5['takes'] = {'g2': {'refs': [REF['bai1'][0], REF['hall'][0]], 'prompt': q5['prompt'].replace(REF['bai'][1](1), REF['bai1'][1](1))}}

# Fixes after checking the scene frames (coding agent, 2026-12-01): A08 put the splint on Zei's right forearm (the brief:
# LEFT arm in every frame); H03 and H04 left the living room for a busy public place (Nate: "a scene in their living
# room"); H04 shows the wrong hand; A01 has non-human students. New takes; the first ones stay.
ONLY_HUMAN = 'Every person is an ordinary human being: human skin tones only, no green, blue or grey skin, no horns, no pointed ears, no creatures.'
ROOM_H = {'job': 'H02', 'take': 'g1', 'what': 'frame H02, take g1, for the living room'}
ROOM_H_SENT = 'Picture {n} shows their living room earlier this evening: this shot is in the same small room, with its couch, cushions, lamp, shelves and dark blue window; nobody else is there.'


def fix(fid, take, prompt_from, refs_add=None, sent_add=None, replace=()):
    j = BY[fid]
    prompt = j['prompt']
    for a, b in replace:
        assert a in prompt, (fid, a[:60])
        prompt = prompt.replace(a, b)
    refs = list(j['refs'])
    if refs_add:
        refs.append(refs_add)
        prompt = prompt.replace(S['style'], sent_add.format(n=len(refs)) + ' ' + S['style'], 1)
    j.setdefault('takes', {})[take] = {'refs': refs, 'prompt': prompt, 'why': prompt_from}


fix('A01', 'g2', 'non-human students in g1', replace=[(S['style'], 'Every person is an ordinary student in plain, muted everyday clothes, dusty. ' + ONLY_HUMAN + ' ' + S['style'])])
fix('A08', 'g2', 'the splint was on his right forearm in g1', replace=[(
    Z + '\'s LEFT forearm is in the glowing splint;',
    Z + '\'s LEFT forearm is in the glowing splint: he faces us, so the splinted arm is the one on the RIGHT side of the picture, and his other arm, on the left side of the picture, is bare;')])
fix('H03', 'g2', 'g1 left the living room', refs_add=ROOM_H, sent_add=ROOM_H_SENT, replace=[(
    'looking down at her son\'s arm out of frame: worried, quiet, holding it in.',
    'in their small living room at evening, alone with her son, looking down at his arm out of frame: worried, quiet, holding it in. No one else is in the room.')])
fix('H04', 'g2', 'g1 left the living room and showed the wrong hand', refs_add=ROOM_H, sent_add=ROOM_H_SENT, replace=[(
    'Close shot on ' + Z + '\'s LEFT hand in the foreground, opening and closing his fingers to show it works; behind it, soft, ' + MIN + '\'s face, not convinced.',
    'Close shot in their small living room at evening: ' + Z + ', facing us, holds up his LEFT hand, the one on the RIGHT side of the picture, the hand of the arm that was broken, in the foreground, opening and closing his fingers to show it works; behind it, soft, ' + MIN + '\'s face, not convinced. No one else is in the room.')])

# A08 g2 gave Fin a splint too; he is unhurt (c2-b107). g3: only Zei wears one.
BY['A08']['takes']['g3'] = {'refs': BY['A08']['takes']['g2']['refs'], 'why': 'g2 gave Fin a splint too',
    'prompt': BY['A08']['takes']['g2']['prompt'].replace('his other arm, on the left side of the picture, is bare;',
        'his other arm, on the left side of the picture, is bare; only he wears a splint: ' + F + ' is completely unhurt, no splint, no bandage, both his arms bare inside his poncho\'s sleeves;')}
assert 'completely unhurt' in BY['A08']['takes']['g3']['prompt']

# Round 4 (the review of 2 December and Nate's answers): Bai and Min. New takes; nothing deleted.
BY['D8-bai']['takes']['g3'] = {'refs': [{'job': 'D8-bai', 'take': 'g1', 'what': 'Bai, between the two pictures (g1)'}, {'job': 'D5-min', 'take': 'g2', 'what': 'Min, for her boots'}],
    'why': 'Nate and Garance: the between version, darker skin, less buff (smoother arms, legs and stomach), shoes closer to the foot like Min\'s, her hair kept.',
    'prompt': ' '.join(['Picture 1 is this young woman\'s reference sheet. Redraw it exactly: the same three views, layout, hair (keep her hair just as it is), face, earrings, tattoos, vest, trousers, background and drawing style.',
        'Change only: her skin is darker, a deep brown; she is less muscular, athletic but not cut, with smoother, softer arms, legs and stomach; her boots are lower and closer to the foot, plain worn leather like the boots in Picture 2, not chunky with heavy treads. Picture 2 is a different person: copy only the kind of boots.', S['no_text']])}
BY['D5-min']['takes']['g3'] = {'refs': [{'job': 'D5-min', 'take': 'g2', 'what': 'Min, older (g2)'}],
    'why': 'Nate: "something kind of in between… a little heavier, not quite as thin, and a little smoother skin, but still clearly middle-aged"; agreed: she feels too depressive.',
    'prompt': ' '.join(['Picture 1 is this woman\'s reference sheet. Redraw it with the same three views, layout, clothes, hair, background and drawing style, and the same face.',
        'Change only: she is a little heavier and fuller in the face and body, not as thin; her skin is smoother, with fewer wrinkles and no dark bags under her eyes; she looks tired but warm, not worn out or depressed; still clearly middle-aged, about fifty.', S['no_text']])}
BY['Q05']['takes']['g3'] = {'refs': [{'job': 'Q05', 'take': 'g2', 'what': 'Q05 with Bai between the two pictures'}, {'job': 'D8-bai', 'take': 'g3', 'what': 'Bai, darker and softer (D8 g3)'}],
    'why': 'Bai as in D8 g3.',
    'prompt': ' '.join(['Picture 1 is this frame. Redraw it with the same place, framing, light, crowd and drawing style.',
        'Change only the young woman: she looks as in Picture 2, darker skin, softer and less muscular, lower boots, the same hair. Every person is an ordinary human being.', S['no_text'], S['tail']])}

# Round 5: Min, three variations (Nate, 2 December: "less dishevelled… more comfortable, cozy mom look… a little stylish…
# still middle-aged… let's try some different things"). From D5 g3.
MIN_BASE = ('Picture 1 is this woman\'s reference sheet. Redraw it with the same three views, layout, background and drawing style, and the same face, about fifty, a little full in the face. '
            'Make her tidy and a little stylish, warm and comfortable, not dishevelled and not utilitarian: her eyes bright and rested, no dark circles; her hair neat, no loose strands. ')
for take, look in (('g4', 'Her clothes: a long, soft knitted cardigan over a simple fitted top, comfortable wide trousers, soft low slip-on shoes, a few small earrings; her hair in a neat low bun.'),
                   ('g5', 'Her clothes: a well-cut long coat of soft warm fabric over a simple top, a patterned scarf, slim comfortable trousers, low ankle boots of soft leather; her hair neatly pinned up with a clip.'),
                   ('g6', 'Her clothes: a soft wrap top in a warm colour, loose comfortable trousers, soft woven shoes, a thin bracelet; her hair in a neat braid over one shoulder.')):
    BY['D5-min']['takes'][take] = {'refs': [{'job': 'D5-min', 'take': 'g3', 'what': 'Min, take g3'}], 'why': 'Nate: cozy, comfortable, a little stylish, tidy; try different things.',
                                   'prompt': MIN_BASE + look + ' ' + S['no_text']}

# Round 6 (Nate on the three Mins, 2 December, night): g6, the wrap, is his favourite so far ("this might be right… her eyes
# still seem kind of dark, but maybe that's okay"); g4 and g5 "look like Earth… make it a little otherworldly, a little
# solarpunk". One light touch on g6; g6 stays.
BY['D5-min']['takes']['g7'] = {'refs': [{'job': 'D5-min', 'take': 'g6', 'what': 'Min, take g6 (the wrap), Nate\'s favourite'}],
    'why': 'Nate: g6 "might be right"; eyes still a little dark; the clothes a little otherworldly, solarpunk.',
    'prompt': ('Picture 1 is this woman\'s reference sheet. Redraw it with the same three views, layout, background and drawing style, the same face, hair and braid, '
               'and the same clothes and warm colours, changing only this: her eyes bright and rested, no dark shadows under or around them; and give her clothes a quiet touch '
               'of a far-future world, so they belong to no culture of today\'s Earth: the wrap top\'s edges and the shawl woven with a fine pattern of tiny leaves and circles, '
               'a hand-made clasp of polished wood and green glass holding the wrap, a softly asymmetric hem. Keep it understated. ' + S['no_text'])}

for j in jobs:
    j['draft'] = True
    j.setdefault('frame', None)
    j['assist'] = 'Prompt drafted by the coding agent (Claude, a closed model by Anthropic), 2026-12-01, from Nate\'s beats sheet and direction; designs marked invented are this edition\'s.'
(HERE / 'plan.json').write_text(json.dumps({
    'about': 'DRAFT. Episode 1 after the cold open: the design frames (made first) and the 24 scene frames A01-A08, H01-H04, Q01-Q12. Built by build_plan.py; run by the cold open\'s make.ts with --pass.',
    'model': 'gpt-image-2.5-sunburst (GPT Image 2.5 Sunburst, OpenAI, a closed model), through scripts/lib/batch-model.ts',
    'images_out': 'images-out/ep1-after-cold-open',
    'cap_usd': 4,
    'jobs': jobs,
}, indent=1, ensure_ascii=False) + '\n')
print(len(jobs), 'jobs:', ' '.join(j['id'] for j in jobs))
