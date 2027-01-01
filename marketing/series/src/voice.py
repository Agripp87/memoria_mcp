"""Turns the recorded blocks of one episode into one audio track and a timeline.

python3 voice.py <n> <work dir> need   lists the lines that are not recorded yet, as blocks for the voice generator
python3 voice.py <n> <work dir>        expects <work>/tts/ep<n>/<block>.mp3, writes <work>/ep<n>/audio.wav and timeline.json

<block>.turns.json says which lines a recording has, word for word. A line that
changes in the script no longer matches, so only that line is recorded again.

Every block is transcribed again by a local speech recogniser. That gives the
time of each word, and shows where a voice said something else than the script.
"""
import difflib, glob, hashlib, json, os, re, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from script import load, blocks, smart
SR = 48000
GAP, SECTION, LEAD, HEAD, TAIL = 0.42, 1.5, 3.1, 0.8, 3.2
def pcm(path, sr=SR):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ar', str(sr), '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
SAME = dict(cloud='claude', clod='claude', claud='claude', memorial='memoria', memorials='memorias', to='2', too='2', two='2', right='write', get='git', alright='allright', assistance='assistants')   # sounds alike: not a slip of the voice
NUM = {w: str(i) for i, w in enumerate('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split())}
def norm(w):
    w = re.sub(r"[^a-z0-9.%]", '', w.lower().replace('’', "'")).strip('.')
    return SAME.get(w, NUM.get(w, w))
def split(tok): return [x for x in (norm(p) for p in re.split(r'[\s\-–—/_=]+', tok)) if x]
def hear(paths, model_dir):
    from faster_whisper import WhisperModel
    m = WhisperModel(model_dir, device='cpu', compute_type='int8', cpu_threads=4)
    for p in paths:
        out = p.rsplit('.', 1)[0] + '.words.json'
        if os.path.exists(out) and os.path.getmtime(out) > os.path.getmtime(p): continue
        segs, _ = m.transcribe(pcm(p, 16000), language='en', word_timestamps=True, beam_size=1, condition_on_previous_text=False)
        json.dump([[w.word.strip(), round(w.start, 3), round(w.end, 3)] for s in segs for w in s.words], open(out, 'w'))
def again(clips, model_dir, store):
    """A second, larger model listens to the turns in which the first one heard something else. Returns what it heard. Slow, so the answers are kept."""
    if not clips or not os.path.isdir(model_dir): return {}
    kept = json.load(open(store)) if os.path.exists(store) else {}; key = {n: hashlib.sha1(x.tobytes()).hexdigest()[:16] for n, x in clips.items()}; out = {n: kept[k] for n, k in key.items() if k in kept}; m = None
    for n, x in clips.items():
        if n in out: continue
        if m is None:
            from faster_whisper import WhisperModel
            m = WhisperModel(model_dir, device='cpu', compute_type='int8', cpu_threads=4)
        y = np.interp(np.arange(0, len(x), 3), np.arange(len(x)), x).astype(np.float32); segs, _ = m.transcribe(np.concatenate([np.zeros(4800, np.float32), y, np.zeros(4800, np.float32)]), language='en', beam_size=5, condition_on_previous_text=False)
        out[n] = kept[key[n]] = ' '.join(s.text.strip() for s in segs); json.dump(kept, open(store, 'w'))
    return out
def align(turn, heard):
    """Start and end time for the words of one turn, and the places where the recording says something else."""
    a = [(j, s) for j, k in enumerate(turn['toks']) if not k.get('tag') for s in split(k['say'])]; b = [(n, s) for n, (w, *_x) in enumerate(heard) for s in split(w)]
    sm = difflib.SequenceMatcher(None, [x[1] for x in a], [x[1] for x in b], autojunk=False); times = {}; diff = []
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        if op == 'equal':
            for x, y in zip(a[a0:a1], b[b0:b1]): s, e = heard[y[0]][1:]; k = x[0]; times[k] = (min(s, times[k][0]), max(e, times[k][1])) if k in times else (s, e)
        else:
            p, q = ' '.join(x[1] for x in a[a0:a1]), ' '.join(x[1] for x in b[b0:b1])
            if p.replace(' ', '').replace('.', '') != q.replace(' ', '').replace('.', ''): diff.append((p, q))
    return times, diff
def quiet(x, thr=10 ** (-46 / 20), win=480):
    """True for each 10 ms step that is silent."""
    n = len(x) // win; return np.sqrt((x[:n * win].reshape(n, win) ** 2).mean(1)) < thr
def takes(d):
    """The recorded blocks, oldest first: name and lines."""
    f = [x[:-11] for x in glob.glob(d + '/*.turns.json')]; return [(x, json.load(open(x + '.turns.json'))) for x in sorted((x for x in f if os.path.exists(x + '.mp3')), key=lambda x: int(os.path.basename(x)))]
def choose(ep, d):
    """For each turn the newest recording of exactly these words by this speaker: {turn: (block, place in it)}. A line said twice uses its own two recordings."""
    have = {}; out = {}; used = {}
    for name, b in takes(d):
        for i, s in enumerate(b['say']): have.setdefault((b['who'], s), []).append((name, i))
    twice = {}
    for t in ep['turns']: twice[(t['who'], t['say'])] = twice.get((t['who'], t['say']), 0) + 1
    for t in ep['turns']:
        k = (t['who'], t['say'])
        if k in have: j = used.get(k, 0); used[k] = j + 1; own = have[k][-twice[k]:]; out[t['n']] = own[min(j, len(own) - 1)]
    return out
def need(n, work):
    """Writes <block>.turns.json for every block that is still to be recorded, and prints its text."""
    ep = load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scripts', f'ep{n}.txt')); d = f'{work}/tts/ep{n}'; os.makedirs(d, exist_ok=True)
    for f in glob.glob(d + '/*.turns.json'):
        if not os.path.exists(f[:-11] + '.mp3'): os.remove(f)
    have = choose(ep, d); first = max([int(os.path.basename(x)) for x, _ in takes(d)], default=-1) + 1; total = 0
    for i, (who, ts) in enumerate(blocks(ep, only={t['n'] for t in ep['turns'] if t['n'] not in have}), first):
        json.dump(dict(who=who, say=[t['say'] for t in ts]), open(f'{d}/{i}.turns.json', 'w'), ensure_ascii=False, indent=0); text = '\n\n[long pause]\n\n'.join(t['say'] for t in ts); total += len(text)
        print(f'##### block {i} {who}, {len(ts)} lines, {len(text)} characters\n{text}\n')
    print(f'{total} characters to record')
def between(turns, heard, runs):
    """The turn changes by what was said: one pause for each change, in order, between the last word of one turn and the first word of the next, and together as long as possible."""
    a = [(i, s) for i, t in enumerate(turns) for s in split(t)]; b = [(n, s) for n, (w, *_x) in enumerate(heard) for s in split(w)]; first, last = {}, {}; m = len(turns)
    for op, a0, a1, b0, b1 in difflib.SequenceMatcher(None, [v[1] for v in a], [v[1] for v in b], autojunk=False).get_opcodes():
        if op == 'equal':
            for (i, _), (n, _) in zip(a[a0:a1], b[b0:b1]): first.setdefault(i, heard[n][1]); last[i] = heard[n][2]
    lo = [max([last[k] for k in range(i + 1) if k in last], default=0) - .3 for i in range(m - 1)]; hi = [min([first[k] for k in range(i + 1, m) if k in first], default=1e9) + .3 for i in range(m - 1)]; runs = sorted(runs)
    best = [(0, [])] + [None] * (m - 1)                       # best[i]: the first i changes placed in the pauses seen so far
    for r in runs:
        for i in range(m - 1, 0, -1):
            if best[i - 1] and r[1] > lo[i - 1] and r[0] < hi[i - 1]:
                c = (best[i - 1][0] + r[1] - r[0], best[i - 1][1] + [r])
                if not best[i] or c[0] > best[i][0]: best[i] = c
    return best[m - 1][1] if best[m - 1] else None
def cut(x, turns, heard):
    """Where each turn starts and ends. The script asks for a long pause between turns, so the longest pauses are the turn changes. Where that is close, the words have to agree."""
    q = quiet(x); runs = []; i = 0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]: j += 1
            runs.append((i * .01, j * .01)); i = j
        i += 1
    n = len(turns); inner = sorted([r for r in runs if r[0] > .05 and r[1] < len(q) * .01 - .05], key=lambda r: r[0] - r[1]); edges = sorted(inner[:n - 1]); a = min((r[1] - r[0] for r in edges), default=9); b = inner[n - 1][1] - inner[n - 1][0] if len(inner) >= n else 0
    if a < 1.25 * b and between(turns, heard, inner) != edges: sys.exit(f'turn changes are not clear: shortest {a:.2f} s, longest pause inside a turn {b:.2f} s, and the words say something else, near "{turns[0][:40]}"')
    start = [next((r[1] for r in runs if r[0] < .02), 0)] + [e[1] for e in edges]; end = [e[0] for e in edges] + [next((r[0] for r in runs[::-1] if r[1] > len(q) * .01 - .03), len(x) / SR)]
    return [(max(0, s - .04), min(len(x) / SR, e + .10)) for s, e in zip(start, end)]
def lufs(path):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', err)[-1])
def sting(kind='open'):
    """The sound under the title card: a few soft notes, made here, so there is nothing to license."""
    t = np.arange(int(SR * 3.4)) / SR; x = np.zeros_like(t)
    for f, at, a in ([(220, 0, .5), (329.63, .0, .35), (440, .16, .42), (554.37, .32, .34), (659.25, .48, .3), (880, .66, .16)] if kind == 'open' else [(440, 0, .36), (329.63, .18, .34), (220, .36, .42)]):
        d = np.clip(t - at, 0, None); env = (1 - np.exp(-d / .012)) * np.exp(-d / .85) * (t >= at)
        x += a * env * (np.sin(2 * np.pi * f * d) + .22 * np.sin(4 * np.pi * f * d) * np.exp(-d / .3) + .06 * np.sin(6 * np.pi * f * d) * np.exp(-d / .15))
    x *= np.minimum(1, (t[-1] - t) / .5); return (.085 * x / np.abs(x).max() * 1.6).astype(np.float32)
def main(n, work, model):
    here = os.path.dirname(os.path.abspath(__file__)); ep = load(os.path.join(here, '..', 'scripts', f'ep{n}.txt')); d = f'{work}/tts/ep{n}'; use = choose(ep, d)
    missing = [t for t in ep['turns'] if t['n'] not in use]
    if missing: sys.exit(f'{len(missing)} lines are not recorded yet, the first is: {missing[0]["say"][:80]}')
    files = [(x + '.mp3', b) for x, b in takes(d) if any(v[0] == x for v in use.values())]; hear([f for f, _ in files], model); clip = {}; doubt = {}
    for f, b in files:
        x = pcm(f); heard = json.load(open(f.rsplit('.', 1)[0] + '.words.json')); g = 10 ** ((-20 - lufs(f)) / 20); part = cut(x, b['say'], heard)
        for t in (t for t in ep['turns'] if use[t['n']][0] == f[:-4]):
            s, e = part[use[t['n']][1]]
            mine = [[w, max(a, s), min(b, e)] for w, a, b in heard if s - .1 < (a + b) / 2 < e + .1]; times, diff = align(t, mine); words = []; m = len(t['toks'])
            for j in range(m): w = times.get(j); words.append([w[0] - s, w[1] - s] if w else None)
            known = [j for j in range(m) if words[j]]            # a word the recogniser missed gets its share of the gap around it
            for j in range(m):
                if words[j] is None:
                    p = max([q for q in known if q < j], default=None); r = min([q for q in known if q > j], default=None)
                    lo = words[p][1] if p is not None else 0; hi = words[r][0] if r is not None else e - s; a, b = (p if p is not None else -1), (r if r is not None else m); st = max(0, hi - lo) / (b - a - 1); words[j] = [lo + (j - a - 1) * st, lo + (j - a) * st]
            clip[t['n']] = dict(x=(x[int(s * SR):int(e * SR)] * g).copy(), words=words)
            if diff: doubt[t['n']] = (t, diff)
    both = again({k: clip[k]['x'] for k in doubt}, os.path.join(os.path.dirname(model.rstrip('/')), 'whisper-small.en'), d + '/again.json'); worst = 0
    for k, (t, first) in doubt.items():                       # printed only where the second listener does not hear the script either
        for a, b in align(t, [[w, 0, 0] for w in both[k].split()])[1] if k in both else first: worst += 1; print(f'  turn {k} {t["who"]}: script "{a}" / heard "{b}"')
    # Put the conversation together.
    out = []; at = HEAD; line = []; cues = []; turns = []; stings = []; prev = None; sec = {s['id']: s for s in ep['sections']}; secs = []
    parts = [(np.zeros(int(HEAD * SR), np.float32))]
    def silence(sx): parts.append(np.zeros(int(round(sx * SR)), np.float32)); return int(round(sx * SR)) / SR
    for t in ep['turns']:
        new = prev is None or prev['sec'] != t['sec']; s = sec[t['sec']]
        if new and prev is not None:
            gap = SECTION + (LEAD if s['lead'] else 0)
            if s['lead']: cues += [dict(t=round(at + .3, 3), cue=c) for c in s['lead']]; stings.append(at + .35)
            at += silence(gap)
        elif prev is not None:
            short = len(t['toks']) < 7; at += silence(GAP - (.06 if prev['say'].endswith('?') else 0) - (.08 if short else 0))
        c = clip[t['n']]; x = c['x']; w = [list(v) for v in c['words']]; f = int(.008 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
        if new: secs.append(dict(id=s['id'], title=s['title'], clip=s['clip'], t=round(max(0, at - (.75 if prev is not None else HEAD)), 3), speech=round(at, 3)))
        # Holds open the pause in front of a word.
        q = quiet(x); pos = 0; shift = 0; seg = []
        for h in [q2 for q2 in t['cues'] if q2['cue'].startswith('~')]:
            k = h['at']; lo = w[k - 1][1] - .15 if k else 0; hi = w[k][0] + .15 if k < len(w) else len(x) / SR
            idx = [i for i in range(int(lo * 100), min(len(q), int(hi * 100) + 1)) if q[i]] or [int((lo + hi) * 50)]; p = int(np.median(idx) * .01 * SR); seg.append((p, float(h['cue'][1:]), k))
        pieces = []
        for p, sec_, k in seg: pieces += [x[pos:p], np.zeros(int(sec_ * SR), np.float32)]; pos = p; w = [[a + (sec_ if j >= k else 0), b + (sec_ if j >= k else 0)] for j, (a, b) in enumerate(w)]
        pieces.append(x[pos:]); x = np.concatenate(pieces); parts.append(x)
        for h in t['cues']:
            if h['cue'].startswith('~'): continue
            k = h['at']; when = (at - (.7 if new and prev is not None else .2) if k == 0 else at + (w[k][0] - .16 if k < len(w) else w[-1][1] + .05)); cues.append(dict(t=round(max(0, when), 3), cue=h['cue']))
        turns.append(dict(n=t['n'], who=t['who'], sec=t['sec'], t=round(at, 3), end=round(at + len(x) / SR, 3), words=[[smart(k['show']), round(at + a, 3), round(at + b, 3)] for k, (a, b) in zip(t['toks'], w) if k['show']]))
        at += len(x) / SR; prev = t
    speech_end = at; silence(TAIL); y = np.concatenate(parts)
    for s in stings: g = sting(); i = int(s * SR); y[i:i + len(g)] += g
    g = sting('close'); i = int((speech_end + .25) * SR); m = min(len(g), len(y) - i); y[i:i + m] += g[:m] * np.linspace(1, 0, m) ** .5
    od = f'{work}/ep{n}'; os.makedirs(od, exist_ok=True); raw = f'{od}/raw.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s24le', raw], input=y.astype(np.float32).tobytes(), check=True)
    L = 'loudnorm=I=-16:TP=-1.5:LRA=11'; err = subprocess.run(['ffmpeg', '-hide_banner', '-i', raw, '-af', L + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; j = json.loads(err[err.rindex('{'):err.rindex('}') + 1])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', f"{L}:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true", '-ar', str(SR), '-c:a', 'pcm_s16le', f'{od}/audio.wav'], check=True); os.remove(raw)
    # Resolve {+} and {id:n} into slides and steps.
    cur = None; k = 0; show = []
    for c in cues:
        if c['cue'] == '+': k += 1
        elif ':' in c['cue']: cur, k = c['cue'].split(':'); k = int(k)
        else: cur, k = c['cue'], 0
        show.append(dict(t=c['t'], id=cur, step=k))
    dur = len(y) / SR; json.dump(dict(ep=n, title=ep['title'], dur=round(dur, 3), sections=secs, turns=turns, show=show), open(f'{od}/timeline.json', 'w'), ensure_ascii=False)
    wc = sum(len(t['words']) for t in turns); talk = sum(t['end'] - t['t'] for t in turns); print(f'episode {n}: {dur / 60:.2f} min, {wc} words at {wc / talk * 60:.0f} a minute, {worst} differences between script and recording')
    for i, s in enumerate(secs): e = secs[i + 1]['t'] if i + 1 < len(secs) else dur; print(f"  {s['id']:5} {int(s['t'] // 60)}:{s['t'] % 60:04.1f}  {e - s['t']:6.1f} s  {'clip ' if s['clip'] else ''}{s['title']}")
if __name__ == '__main__': need(int(sys.argv[1]), sys.argv[2]) if sys.argv[3:] == ['need'] else main(int(sys.argv[1]), sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else os.path.join(sys.argv[2], 'whisper-base.en'))
