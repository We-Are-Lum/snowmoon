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
for j in jobs:
    j['draft'] = True
    j['frame'] = None
    j['assist'] = 'Prompt drafted by the coding agent (Claude, a closed model by Anthropic), 2026-12-01, from Nate\'s beats sheet and direction; designs marked invented are this edition\'s.'
(HERE / 'plan.json').write_text(json.dumps({
    'about': 'DRAFT. Episode 1 after the cold open: the design frames, made first. Built by build_plan.py; run by the cold open\'s make.ts with --pass.',
    'model': 'gpt-image-2.5-sunburst (GPT Image 2.5 Sunburst, OpenAI, a closed model), through scripts/lib/batch-model.ts',
    'images_out': 'images-out/ep1-after-cold-open',
    'cap_usd': 4,
    'jobs': jobs,
}, indent=1, ensure_ascii=False) + '\n')
print(len(jobs), 'design jobs:', [j['id'] for j in jobs])
