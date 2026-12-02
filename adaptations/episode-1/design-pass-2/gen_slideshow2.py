"""DRAFT. Writes slideshow2.json from the pass-1 slideshow (coding agent, 2026-12-02): every remade slide opens on this
pass's direction A, then B, then the earlier versions; new slides F06b, F19b, F23a; this pass's designs at the end.
Pass 1 swapped the drone pictures (slide F03 shows the picture made as F11, slide F11 the one made as F03), so each
slide takes the new picture of the shot it shows."""
import json, os, copy
HERE = os.path.dirname(os.path.abspath(__file__))
s = json.load(open(os.path.join(HERE, '../cold-open-v3/storyboard/slideshow.json')))
NEWDIR = os.path.join(HERE, '../../../images-out/ep1-design-pass-2')
plan = json.load(open(os.path.join(HERE, 'plan.json')))
pj = {j['id']: j for j in plan['jobs']}
SHOT = {'F03': 'F11', 'F11': 'F03'}
def new(id):
    v = []
    for t, lab in (('g1', 'New · direction A'), ('g2', 'New · direction B')):
        sub = 'frames' if os.path.exists(f'{NEWDIR}/frames/{id}-{t}.png') else 'raw'
        if os.path.exists(f'{NEWDIR}/{sub}/{id}-{t}.png'): v.append({'label': lab, 'image': f'../ep1-design-pass-2/{sub}/{id}-{t}.png'})
    return v
def slot(id, nv, note):
    return {'id': id, 'image': nv[0]['image'], 'label': nv[0]['label'], 'alternates': nv[1:], 'lines': [], 'note': note}
slides = []
for sl in s['slides']:
    sl = copy.deepcopy(sl); shot = SHOT.get(sl['id'], sl['id']); nv = new(shot)
    if nv:
        old = [{'label': 'Earlier' + (f" · {sl['label']}" if sl.get('label') else ''), 'image': sl['image']}] + sl.get('alternates', [])
        sl['image'] = nv[0]['image']; sl['label'] = nv[0]['label']
        sl['alternates'] = nv[1:] + [{**a, 'label': a['label'] if a['label'].startswith('Earlier') else 'Earlier · ' + a['label']} for a in old]
        n = pj[shot].get('notes')
        if n: sl['note'] = n
    slides.append(sl)
    if sl['id'] == 'F06': slides.append(slot('F06b', new('F06b'), pj['F06b']['notes']))
    if sl['id'] == 'F19': slides.append(slot('F19b', new('F19b'), 'New in design pass 2: a second fast shot, inland over the city.'))
i = [k for k, x in enumerate(slides) if x['id'] == 'F23'][0]
slides.insert(i, slot('F23a', new('F23a'), pj['F23a']['notes']))
oos = copy.deepcopy(s.get('out_of_sequence', []))
for j in plan['jobs']:
    if j['round'] == 1 and new(j['id']):
        nv = new(j['id'])
        oos.append({'id': 'Design: ' + j['id'], 'image': nv[0]['image'], 'label': 'take g1', 'alternates': [{'label': 'take g2', 'image': x['image']} for x in nv[1:]], 'lines': [],
                    'why': 'Design pass 2 design (extras): direction A uses take g1, direction B take g2.'})
out = {'about': "DRAFT. The slideshow for Episode 1 design pass 2 (coding agent, 2026-12-02).", 'script': s['script'], 'slides': slides, 'out_of_sequence': oos}
json.dump(out, open(os.path.join(HERE, 'slideshow2.json'), 'w'), indent=1, ensure_ascii=False)
print(len(slides), 'slides;', sum(1 for x in slides if x.get('label', '').startswith('New')), 'open on new versions;', len(oos), 'extras')
