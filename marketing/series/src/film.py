"""Draws the video for a timeline and adds the sound.

python3 film.py <n> <work dir> l                 the episode, 1920x1080
python3 film.py <n> <work dir> v <section id>    one clip, 1080x1920, captions burned in
Optional: --still 12.5,40 writes single frames instead (to look at), --lanes 4
"""
import argparse, json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); FPS = 30; SR = 48000
COL = dict(C=(167, 162, 255), B=(127, 224, 164)); DIM = (62, 63, 86); TRACK = (32, 33, 46)
STAMP = 'Memoria 0.3.3 · run on 31 Dec 2026'
def yuv(c):
    r, g, b = [x / 255 for x in c]; y = .2126 * r + .7152 * g + .0722 * b
    return 16 + 219 * y, 128 + 224 * (b - y) / 1.8556, 128 + 224 * (r - y) / 1.5748
def planes(img):
    a = np.asarray(img.convert('RGB'), np.float32) / 255; y = a @ np.array([.2126, .7152, .0722], np.float32); n = np.random.default_rng(1).uniform(-.5, .5, y.shape).astype(np.float32) * .8
    u = (a[..., 2] - y) / 1.8556; v = (a[..., 0] - y) / 1.5748; half = lambda p: (p[::2, ::2] + p[1::2, ::2] + p[::2, 1::2] + p[1::2, 1::2]) / 4
    return [np.clip(16 + 219 * y + n + .5, 0, 255).astype(np.uint8), np.clip(128 + 224 * half(u) + .5, 0, 255).astype(np.uint8), np.clip(128 + 224 * half(v) + .5, 0, 255).astype(np.uint8)]
def mix(dst, box, cov, col):
    """Paints colour through a coverage map (0..1) onto the planes. box is x, y with even numbers, cov has even sides."""
    x, y = box; h, w = cov.shape; c = yuv(col); r = dst[0][y:y + h, x:x + w]; r[:] = np.clip(r + (c[0] - r) * cov + .5, 0, 255)
    s = (cov[::2, ::2] + cov[1::2, ::2] + cov[::2, 1::2] + cov[1::2, 1::2]) / 4
    for i in (1, 2): r = dst[i][y // 2:(y + h) // 2, x // 2:(x + w) // 2]; r[:] = np.clip(r + (c[i] - r) * s + .5, 0, 255)
def ease(x): x = min(1, max(0, x)); return 1 - (1 - x) ** 3
def bands(audio, n, bars):
    """Loudness per frame in `bars` bands, low notes in the middle, for the voice meters."""
    N = 2048; win = np.hanning(N); f = np.fft.rfftfreq(N, 1 / SR); e = np.geomspace(110, 6500, bars // 2 + 1); idx = [(f >= a) & (f < b) if ((f >= a) & (f < b)).any() else np.arange(len(f)) == np.argmin(abs(f - a)) for a, b in zip(e, e[1:])]
    pad = np.concatenate([np.zeros(N // 2), audio, np.zeros(N)]); out = np.zeros((n, bars // 2), np.float32)
    for i in range(n): s = np.abs(np.fft.rfft(pad[int(i * SR / FPS):int(i * SR / FPS) + N] * win)); out[i] = [s[k].mean() for k in idx]
    out = np.log10(out + 1e-3); hi = np.percentile(out, 98, axis=0); lo = hi - 1.7; out = np.clip((out - lo) / (hi - lo), 0, 1) ** 1.3
    for i in range(1, n): out[i] = np.where(out[i] > out[i - 1], out[i - 1] * .35 + out[i] * .65, out[i - 1] * .74 + out[i] * .26)
    return np.concatenate([out[:, ::-1], out], axis=1)
def meter(dst, cx, cy, wide, high, vals, col, live):
    """A row of rounded bars around cy. `live` 0..1 fades between resting dots and the moving meter."""
    n = len(vals); step = wide / n; bw = max(4, step * .5); w = int(wide) // 2 * 2 + 4; h = int(high) // 2 * 2 + 4; x0 = int(cx - w / 2) // 2 * 2; y0 = int(cy - h / 2) // 2 * 2
    xs = np.arange(w) + .5 + x0; ys = np.arange(h) + .5 + y0; cov = np.zeros((h, w), np.float32)
    for i, v in enumerate(vals):
        bx = cx - wide / 2 + (i + .5) * step; hh = max(bw, bw + (high - bw) * v * live) / 2; r = bw / 2
        ax = np.abs(xs - bx); m = ax < bw / 2 + 1; dy = np.maximum(0, np.abs(ys - cy) - (hh - r)); d = np.hypot(np.broadcast_to(ax[m], (h, m.sum())), dy[:, None]); cov[:, m] = np.maximum(cov[:, m], np.clip(r - d + .5, 0, 1))
    c = tuple(DIM[k] + (col[k] - DIM[k]) * live for k in range(3)); mix(dst, (x0, y0), cov, c)
def captions(turns, t0, t1, limit=44):
    """Groups words into captions of at most two lines: whole sentences where they fit, otherwise parts of about the same length."""
    out = []; size = lambda ws: sum(len(x[0]) + 1 for x in ws) - 1
    for t in turns:
        runs = [[]]
        for w in t['words']:
            if w[1] < t0 - .05 or w[2] > t1 + .4: continue
            if runs[-1] and (w[1] - runs[-1][-1][2] > .6 or re.search(r'[.?!]["”’]*$', runs[-1][-1][0])): runs.append([])
            runs[-1].append(w)
        merged = []
        for r in filter(None, runs):                            # "Every single time?" may share a caption with its neighbour
            if merged and size(merged[-1]) + size(r) < limit * .8 and r[0][1] - merged[-1][-1][2] < .6: merged[-1] += r
            else: merged.append(list(r))
        for r in merged:
            while r:
                n = -(-size(r) // limit)
                if n <= 1: out.append((t['who'], r)); break
                want = size(r) / n; best = min(range(1, len(r)), key=lambda k: abs(size(r[:k]) - want) - (9 if re.search(r'[,:;]["”’]*$', r[k - 1][0]) else 0) + (99 if size(r[:k]) > limit else 0) + (6 if r[k - 1][0].lower() in ('a', 'the', 'of', 'to', 'and', 'in', 'is', 'on', 'for', 'with', 'it’s') else 0))
                out.append((t['who'], r[:best])); r = r[best:]
    return out
class Film:
    def __init__(s, n, work, layout, section=None):
        s.n, s.work, s.v = n, work, layout == 'v'; s.dir = f'{work}/ep{n}'; tl = s.tl = json.load(open(f'{s.dir}/timeline.json')); s.W, s.H = (1080, 1920) if s.v else (1920, 1080); s.t0, s.t1, s.sec = 0, tl['dur'], None
        if s.v:
            i = next(i for i, x in enumerate(tl['sections']) if x['id'] == section); s.sec = tl['sections'][i]; tt = [t for t in tl['turns'] if t['sec'] == section]; s.t0, s.t1 = tt[0]['t'] - 1.0, tt[-1]['end'] + 1.0
        s.name = f"clip-{section}" if s.v else 'episode'; s.shots = f'{s.dir}/shots-{s.name}'; s.nf = int(round((s.t1 - s.t0) * FPS))
        # The slide states in order. In a clip the first slide is there from the first frame.
        ch = lambda t: next(x for x in reversed(tl['sections']) if x['t'] <= t + 1e-6)
        show = [c for c in tl['show'] if (not s.v or s.sec['speech'] - .9 <= c['t'] <= s.t1 - .5)]; s.states = []
        for c in show:
            st = dict(t=max(0, c['t'] - s.t0), id=c['id'], step=c['step'], chap=ch(c['t'])['title'])
            if s.states and st['t'] - s.states[-1]['t'] < .02:
                if st['id'] == s.states[-1]['id'] and st['step'] == s.states[-1]['step'] + 1 and not (s.v and len(s.states) == 1): st['t'] += .45     # the slide first, then its first line, so commands can type themselves in
                else: s.states[-1] = st | dict(t=s.states[-1]['t']); continue
            if s.states and st['t'] <= s.states[-1]['t']: st['t'] = s.states[-1]['t'] + .05
            s.states.append(st)
        if s.v: s.states[0]['t'] = 0
        for st in s.states: st['key'] = f"{st['id']}-{st['step']}" + ('' if s.v else '-' + re.sub(r'\W+', '', st['chap'])[:12])
    def shoot(s):
        items = {}
        for st in s.states: items.setdefault(st['key'], dict(id=st['id'], step=st['step'], key=st['key'], chrome=dict(ep=s.n, chapter=st['chap'], clip=s.sec['title'] if s.v else None, stamp=STAMP)))
        plan = dict(layout='v' if s.v else 'l', slides=f'slides/ep{s.n}.mjs', items=list(items.values()), blank=True, lanes=4)
        if s.v: plan['captions'] = [[w, [x[0] for x in ws]] for w, ws in captions([t for t in s.tl['turns'] if t['sec'] == s.sec['id']], s.t0, s.t1)]
        os.makedirs(s.shots, exist_ok=True); json.dump(plan, open(f'{s.shots}/plan.json', 'w'), ensure_ascii=False)
        r = subprocess.run(['node', f'{HERE}/shots.mjs', f'{s.shots}/plan.json', s.shots], capture_output=True, text=True); print(f'  {s.name}: {r.stdout.strip()}{r.stderr.strip()[-1500:]}')
        if r.returncode: sys.exit(1)
        # Every step of a slide should be used: count them against the script.
        meta = json.load(open(f'{s.shots}/meta.json')); top = {}
        for st in s.states: top[st['id']] = max(top.get(st['id'], 0), st['step']); assert st['step'] < meta[st['key']]['steps'], f"{st['id']} has no step {st['step']}"
        left = [f"{i} stops at step {k} of {meta[next(x['key'] for x in s.states if x['id'] == i)]['steps'] - 1}" for i, k in top.items() if k < meta[next(x['key'] for x in s.states if x['id'] == i)]['steps'] - 1]
        if left: print('  unused steps: ' + '; '.join(left))
        # Nobody should look at an empty screen while someone talks.
        top, bot = (268, 1228) if s.v else (90, 940); blank = np.asarray(Image.open(f'{s.shots}/blank.png').convert('L'), np.int16)[top:bot]; seen = {}
        for i, st in enumerate(s.states):
            end = s.states[i + 1]['t'] if i + 1 < len(s.states) else s.t1 - s.t0; k = st['key']
            if k not in seen: seen[k] = float((np.abs(np.asarray(Image.open(f'{s.shots}/{k}.png').convert('L'), np.int16)[top:bot] - blank) > 24).mean())
            if seen[k] < .0015 and end - st['t'] > .7: print(f"  nothing on screen for {end - st['t']:.1f} s at {int(st['t'] // 60)}:{st['t'] % 60:04.1f}: {k}")
    def load(s):
        s.meta = json.load(open(f'{s.shots}/meta.json')); s.img = {}; s.blank = planes(Image.open(f'{s.shots}/blank.png'))
        a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(max(0, s.t0)), '-t', str(s.t1 - s.t0), '-i', f'{s.dir}/audio.wav', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32)
        s.bars = bands(a, s.nf, 24); talk = np.zeros((2, s.nf), np.float32)
        for t in s.tl['turns']: i, j = [int((x - s.t0) * FPS) for x in (t['t'] - .08, t['end'] - .05)]; talk['CB'.index(t['who']), max(0, i):max(0, j)] = 1
        k = np.ones(7) / 7; s.talk = np.stack([np.convolve(x, k, 'same') for x in talk])
        if s.v:
            s.caps = captions([t for t in s.tl['turns'] if t['sec'] == s.sec['id']], s.t0, s.t1); s.ci = [s.sheet(k) for k in 'ab']; s.cm = json.load(open(f'{s.shots}/captions.json'))
    def sheet(s, k):
        im = Image.open(f'{s.shots}/captions-{k}.png').convert('RGBA'); strip = Image.open(f'{s.shots}/blank.png').convert('RGBA').crop((0, 1240, 1080, 1440)); base = Image.new('RGBA', im.size)
        for i in range(im.height // 200): base.paste(strip, (0, 200 * i))
        return planes(Image.alpha_composite(base, im))
    def get(s, key):
        if key not in s.img:
            if len(s.img) > 5: s.img.pop(next(iter(s.img)))
            s.img[key] = planes(Image.open(f'{s.shots}/{key}.png'))
        return s.img[key]
    def frame(s, f, buf):
        t = f / FPS; i = max((k for k, x in enumerate(s.states) if x['t'] <= t), default=0); st = s.states[i]; cur = s.get(st['key']); d = t - st['t']; m = s.meta[st['key']]; prev = s.states[i - 1] if i else None
        same = prev is not None and prev['id'] == st['id']; fade = .2 if same else .34; tag = (st['key'], 1)
        if prev is not None and d < fade and prev['key'] != st['key']:
            a = ease(d / fade); p = s.get(prev['key']); dy = 0 if same else int((1 - a) * 9) * 2; top = 0 if s.v else 90; bot = s.H - (0 if s.v else 136)
            for k in range(3):
                q = 1 if k == 0 else 2; c = cur[k]
                if dy: c = c.copy(); c[(top + dy) // q:bot // q] = cur[k][top // q:(bot - dy) // q]
                buf[k][:] = (p[k] + (c.astype(np.int16) - p[k]) * a + .5).astype(np.uint8)
            tag = None
        elif s.last != tag:
            for k in range(3): buf[k][:] = cur[k]
        typed = m['typed'] if same and st['step'] == prev['step'] + 1 else []
        if typed:                                               # the command appears letter by letter, and its output when it is finished
            L = len(typed); T = min(1.9, .024 * L); n = int(L * min(1, d / T)); wait = [r[:4] for r in m['held'] if d < T * r[4] / L + (.2 if r[4] == L else 0)]
            if n < L or wait:
                p = s.get(prev['key']); w = s.get(st['key'] + '-wait'); a = ease(min(1, d / fade))
                for x0, y0, x1, y1 in wait + typed[n:]:
                    x0 -= x0 % 2; y0 -= y0 % 2; x1 += x1 % 2; y1 += y1 % 2
                    for k in range(3): q = 1 if k == 0 else 2; sl = np.s_[y0 // q:y1 // q, x0 // q:x1 // q]; buf[k][sl] = w[k][sl] if a == 1 else (p[k][sl] + (w[k][sl].astype(np.int16) - p[k][sl]) * a + .5).astype(np.uint8)
                x0, y0, x1, y1 = typed[n] if n < L else [typed[-1][2], typed[-1][1], 0, typed[-1][3]]; mix(buf, (x0 - x0 % 2, y0 - y0 % 2), np.ones((((y1 - y0) // 2) * 2, 14), np.float32) * .9, COL['C']); tag = None
        s.last = tag
        for h, who in enumerate('CB'):                          # the two voice meters
            lv = float(s.talk[h, min(f, s.nf - 1)]); vals = s.bars[min(f, s.nf - 1)]
            if s.v: X, Y, W, Hh = (60, 560)[h], 1462, 460, 104; cx, cy, wd, hg = X + 105, Y + 52, 176, 84
            else: X, Y, W, Hh = (96, 466)[h], 974, 360, 72; cx, cy, wd, hg = X + 100, Y + 36, 180, 62
            for k in range(3):
                q = 1 if k == 0 else 2; sl = np.s_[Y // q:(Y + Hh) // q, X // q:(X + W) // q]; b = s.blank[k][sl].astype(np.float32); buf[k][sl] = b + (cur[k][sl] - b) * (.42 + .58 * lv) + .5
            meter(buf, cx, cy, wd, hg, vals, COL[who], lv)
            o = m['orbs'].get(who)
            if o:
                R = 230
                if tag is not None:
                    for k in range(3): q = 1 if k == 0 else 2; sl = np.s_[(o[1] - 150) // 2 * 2 // q:(o[1] + 150) // 2 * 2 // q, (o[0] - R) // 2 * 2 // q:(o[0] + R) // 2 * 2 // q]; buf[k][sl] = cur[k][sl]
                    meter(buf, o[0], o[1], 420, 260, vals, COL[who], lv)
        if s.v: s.caption(t, buf)
        else:                                                   # progress line, with a gap between chapters
            x = np.arange(s.W) + .5; done = np.clip((t / s.t1) * s.W - x + .5, 0, 1); gaps = np.ones(s.W, np.float32)
            for q in s.tl['sections'][1:]: g = q['t'] / s.t1 * s.W; gaps *= np.clip(np.abs(x - g) - 1.5, 0, 1)
            full = np.broadcast_to(gaps.astype(np.float32), (6, s.W)); mix(buf, (0, s.H - 6), full, TRACK); mix(buf, (0, s.H - 6), full * done.astype(np.float32), COL['C'])
    def caption(s, t, buf):
        Y, Hh = 1240, 200; tt = t + s.t0; i = next((k for k in range(len(s.caps)) if s.caps[k][1][0][1] - .06 <= tt and (tt < s.caps[k + 1][1][0][1] - .06 if k + 1 < len(s.caps) else True)), None)
        if i is not None and tt > s.caps[i][1][-1][2] + .6: i = None
        for k in range(3): q = 1 if k == 0 else 2; buf[k][Y // q:(Y + Hh) // q] = s.blank[k][Y // q:(Y + Hh) // q] if i is None else s.ci[0][k][i * 200 // q:(i + 1) * 200 // q]
        if i is None: return
        ws = s.caps[i][1]; j = max((k for k in range(len(ws)) if ws[k][1] - .04 <= tt), default=0); x0, y0, x1, y1 = s.cm[i][j]; x0 -= x0 % 2; y0 -= y0 % 2; x1 += x1 % 2; y1 += y1 % 2
        for k in range(3): q = 1 if k == 0 else 2; buf[k][(Y + y0 - i * 200) // q:(Y + y1 - i * 200) // q, x0 // q:x1 // q] = s.ci[1][k][y0 // q:y1 // q, x0 // q:x1 // q]
    def new(s): s.last = 'none'; return [np.zeros((s.H, s.W), np.uint8), np.zeros((s.H // 2, s.W // 2), np.uint8), np.zeros((s.H // 2, s.W // 2), np.uint8)]
def part(job):
    a, f0, f1, out = job; s = Film(*a); s.load(); buf = s.new()
    e = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', f'{s.W}x{s.H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-tune', 'animation', '-x264-params', 'aq-mode=3:keyint=300', '-threads', '2', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', out], stdin=subprocess.PIPE)
    for f in range(f0, f1):
        s.frame(f, buf)
        for p in buf: e.stdin.write(p.tobytes())
    e.stdin.close(); assert e.wait() == 0; return out
def main():
    p = argparse.ArgumentParser(); p.add_argument('n', type=int); p.add_argument('work'); p.add_argument('layout', choices='lv'); p.add_argument('section', nargs='?'); p.add_argument('--still'); p.add_argument('--lanes', type=int, default=4); p.add_argument('--keep', action='store_true', help='use the screenshots that are there'); a = p.parse_args()
    args = (a.n, a.work, a.layout, a.section); s = Film(*args)
    if not a.keep: s.shoot()
    if a.still:
        s.load()
        for t in a.still.split(','):
            f = int(float(t) * FPS); buf = s.new(); s.frame(f, buf); y, u, v = [x.astype(np.float32) for x in buf]; u, v = [x.repeat(2, 0).repeat(2, 1) - 128 for x in (u, v)]; y = (y - 16) / 219; r = y + v / 224 * 1.5748; b = y + u / 224 * 1.8556; g = (y - .2126 * r - .0722 * b) / .7152
            Image.fromarray((np.clip(np.stack([r, g, b], -1), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{s.dir}/still-{s.name}-{t}.png')
        return
    n = max(1, min(a.lanes, s.nf // 300)); cuts = [round(i * s.nf / n) for i in range(n + 1)]; jobs = [(args, x, y, f'{s.dir}/part-{s.name}-{i}.mp4') for i, (x, y) in enumerate(zip(cuts, cuts[1:]))]
    with ProcessPoolExecutor(n) as ex: parts = list(ex.map(part, jobs))
    lst = f'{s.dir}/parts-{s.name}.txt'; open(lst, 'w').write(''.join(f"file '{x}'\n" for x in parts)); out = f'{s.dir}/{s.name}.mp4'
    fade = [] if not s.v else ['-af', f'afade=t=in:d=0.05,afade=t=out:st={s.t1 - s.t0 - .4:.2f}:d=0.4']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-ss', f'{s.t0:.4f}', '-t', f'{s.nf / FPS:.4f}', '-i', f'{s.dir}/audio.wav', '-map', '0:v', '-map', '1:a', *fade, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', '-metadata', f"title={s.sec['title'] if s.v else s.tl['title']}", '-metadata', 'artist=Memoria', out], check=True)
    for x in parts + [lst]: os.remove(x)
    print(f'  {out}: {s.nf / FPS:.1f} s, {os.path.getsize(out) / 1e6:.1f} MB')
if __name__ == '__main__': main()
