"""DRAFT. Writes slideshow3.json from slideshow2.json for Nate's round 3 notes (coding agent, 2026-12-02).

- Each slide opens on the version Nate chose (direction A, direction B, or the earlier one); every other version stays as
  an alternate. Nothing is removed.
- Round 3 redos (take g3) open their slides, with the version they were made from next.
- The title card goes back right after frame 26 ("After frame 26, put in the Snowmoon title"); the watch-checking frame
  (made as F27) is the first slide after it.
- F06b goes to the extras at the end ("I don't know if we need this shot").
"""
import copy
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
NEW = os.path.join(HERE, '../../../images-out/ep1-design-pass-2')
s = json.load(open(os.path.join(HERE, 'slideshow2.json')))

# Slide id -> the job it shows (pass 1 swapped the two drone pictures; the watch frame was made as F27).
SHOT = {'F03': 'F11', 'F11': 'F03'}
PICK = {  # Nate's choices: which version opens the slide
    'F03': 'Earlier', 'F13': 'B', 'F19': 'B', 'F20': 'A', 'F22': 'B', 'F23': 'B', 'F24': 'B', 'F26': 'A',
    'A01': 'A', 'A04': 'A', 'A07': 'B', 'H01': 'B', 'Q02': 'A',
}
R3 = {'F05': 'A', 'F06': 'A', 'F07': 'A', 'F11': 'A', 'F19b': 'B (frame 19)', 'F21': 'A', 'F25': 'B', 'F27': 'A',
      'A02': 'A', 'A03': 'A', 'A08': 'A', 'Q03': 'A', 'Q07': 'A', 'Q08': 'A', 'Q09': 'A', 'Q10': 'A', 'Q11': 'A', 'Q12': 'A'}


def versions(sl):
    return [{'label': sl.get('label', ''), 'image': sl['image']}] + sl.get('alternates', [])


def set_versions(sl, vs):
    sl['image'], sl['label'] = vs[0]['image'], vs[0]['label']
    sl['alternates'] = vs[1:]


def opens_on(sl, which):
    vs = versions(sl)
    if which == 'Earlier':
        k = next(i for i, v in enumerate(vs) if v['label'].startswith('Earlier'))
    else:
        k = next(i for i, v in enumerate(vs) if v['label'].endswith('direction ' + which))
    set_versions(sl, [vs[k]] + vs[:k] + vs[k + 1:])
    sl['label'] = vs[k]['label'] + ' · Nate\'s pick'


def add_r3(sl, job, made_from):
    img = f'../ep1-design-pass-2/frames/{job}-g3.png'
    if not os.path.exists(os.path.join(NEW, 'frames', f'{job}-g3.png')):
        print('round 3 picture missing:', job)
        return
    set_versions(sl, [{'label': f'Round 3 · from direction {made_from}', 'image': img}] + versions(sl))


slides, extras = [], copy.deepcopy(s.get('out_of_sequence', []))
for sl in copy.deepcopy(s['slides']):
    sid = sl['id']
    if sid == 'F06b':
        sl['why'] = 'Out of the sequence (Nate, 2 December): "I don\'t know if we need this shot. If we do, we would need Fin and Zei in the shot."'
        extras.insert(0, sl)
        continue
    if sid == 'F27':
        vs = versions(sl)
        title = next(v for v in vs if v['image'].endswith('lettered/F27.png'))
        kids = [v for v in vs if v is not title]
        slides.append({'id': 'Title', 'image': title['image'], 'label': 'Title card', 'lines': sl.get('lines', [])})
        watch = {'id': 'F27', 'image': kids[0]['image'], 'label': kids[0]['label'], 'alternates': kids[1:], 'lines': [],
                 'note': 'The first frame after the title (Nate, 2 December): the students checking their watches.'}
        add_r3(watch, 'F27', R3['F27'])
        slides.append(watch)
        continue
    if sid in PICK:
        opens_on(sl, PICK[sid])
    if sid in R3:
        add_r3(sl, SHOT.get(sid, sid), R3[sid])
    slides.append(sl)

out = {'about': 'DRAFT. The slideshow after Nate\'s round 3 notes (coding agent, 2026-12-02): his picks open each slide, round 3 redos first where made, the title after frame 26, everything else kept as alternates or extras.',
       'script': s['script'], 'slides': slides, 'out_of_sequence': extras}
json.dump(out, open(os.path.join(HERE, 'slideshow3.json'), 'w'), indent=1, ensure_ascii=False)
print(len(slides), 'slides;', len(extras), 'extras; order around the title:', [x['id'] for x in slides if x['id'] in ('F25', 'F26', 'Title', 'F27', 'A01')])
