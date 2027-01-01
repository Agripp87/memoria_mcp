"""Compares the cues of a script with its slides, before anything is recorded or drawn.

python3 cues.py <n> <folder for pictures>
Finds: a step the slide does not have, a step nobody calls, a slide nobody shows, a slide that does not fit.
Leaves one picture per slide with every step visible, wide and (for clips) tall, so they can be looked at.
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from script import load
HERE = os.path.dirname(os.path.abspath(__file__)); n, out = sys.argv[1:3]; ep = load(f'{HERE}/../scripts/ep{n}.txt')
clips = {s['id'] for s in ep['sections'] if s['clip']}; lead = {c for s in ep['sections'] for c in s['lead']}; top = {}; tall = set(); now = None; step = 0; prev = None
for t in ep['turns']:
    if t['sec'] in clips and t['sec'] != prev and not (t['cues'] and t['cues'][0]['at'] == 0 and re.match(r'[a-z]', t['cues'][0]['cue'])): print(f"  clip {t['sec']} does not start with a slide of its own")
    prev = t['sec']
    for c in (c['cue'] for c in t['cues']):
        if c[0] == '~': continue
        if c == '+': step += 1
        else: now, _, k = c.partition(':'); step = int(k or 0)
        top[now] = max(top.get(now, 0), step); t['sec'] in clips and tall.add(now)
every = json.loads(subprocess.run(['node', '-e', f"import('{HERE}/slides/ep{n}.mjs').then((m) => console.log(JSON.stringify(Object.keys(m.default))))"], capture_output=True, text=True, check=True).stdout)
def shoot(v):
    ids = [i for i in top if not v or i in tall]; d = f"{out}/ep{n}{'v' if v else 'l'}"; os.makedirs(d, exist_ok=True)
    json.dump(dict(layout='v' if v else 'l', slides=f'slides/ep{n}.mjs', lanes=2, items=[dict(id=i, step=99, key=i, chrome=dict(ep=int(n), chapter='', clip='The title of the clip', stamp='')) for i in ids if i in every]), open(f'{d}/plan.json', 'w'))
    r = subprocess.run(['node', f'{HERE}/shots.mjs', f'{d}/plan.json', d], capture_output=True, text=True); print(' ', r.stdout.strip(), r.stderr.strip()[-800:]); meta = json.load(open(f'{d}/meta.json'))
    return [f"{i}: the script goes to step {top[i]}, the slide has {meta[i]['steps'] - 1}" for i in ids if i in meta and meta[i]['steps'] - 1 != top[i]]
with ThreadPoolExecutor() as ex: wide, high = ex.map(shoot, (False, True))
bad = [f'no slide {i}' for i in top if i not in every] + wide + [x + ' (tall)' for x in high if x not in wide] + [f'nobody shows {i}' for i in every if i not in top and i not in lead]
print(f'episode {n}: {len(top)} slides in the script', '\n  ' + '\n  '.join(bad) if bad else ', every cue has its step'); sys.exit(bool(bad))
