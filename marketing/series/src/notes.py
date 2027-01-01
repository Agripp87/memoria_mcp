"""Makes the page and the caption files that go with a finished episode.

python3 notes.py <n> <work dir>    writes ../episodes/episode-<n>.md, .srt, and one .srt for each clip
The times come from <work dir>/ep<n>/timeline.json, which voice.py leaves behind.
"""
import json, os, re, sys
from film import captions
from script import load, smart
HERE = os.path.dirname(os.path.abspath(__file__)); n, work = int(sys.argv[1]), sys.argv[2]; out = f'{HERE}/../episodes'; os.makedirs(out, exist_ok=True)
src = f'{HERE}/../scripts/ep{n}.txt'; ep = load(src); tl = json.load(open(f'{work}/ep{n}/timeline.json')); REPO = 'https://github.com/Agripp87/memoria_mcp'; TREE = f'{REPO}/blob/main/marketing/series'
about = re.search(r'^about: (.*)$', open(src, encoding='utf-8').read(), re.M)[1]; name = ep['title'].split('|')[1].strip()
mmss = lambda t: f'{int(t // 60)}:{int(t % 60):02}'
assert [t['show'] for t in ep['turns']] == [' '.join(w[0] for w in t['words']) for t in tl['turns']], 'the script has changed since the recording'
def srt(path, turns, t0, t1):
    ends = lambda t: f'{int(t // 3600):02}:{int(t // 60 % 60):02}:{int(t % 60):02},{int(t * 1000 % 1000):03}'; caps = captions(turns, t0, t1, 80); rows = []
    for i, (who, ws) in enumerate(caps):
        a = ws[0][1]; b = ws[-1][2] + .5; b = min(b, caps[i + 1][1][0][1] - .04) if i + 1 < len(caps) else b; text = ' '.join(w[0] for w in ws)
        if len(text) > 42: k = min((m.start() for m in re.finditer(' ', text)), key=lambda k: abs(k - len(text) / 2) - (6 if text[k - 1] in ',.:;?' else 0)); text = text[:k] + '\n' + text[k + 1:]
        if i == 0 or caps[i - 1][0] != who: text = f"{dict(C='Clara', B='Ben')[who]}: {text}"
        rows.append(f'{i + 1}\n{ends(a - t0)} --> {ends(b - t0)}\n{text}\n')
    open(path, 'w', encoding='utf-8').write('\n'.join(rows))
S = tl['sections']; clips = [s for s in S if s['clip']]
srt(f'{out}/episode-{n}.srt', tl['turns'], 0, tl['dur'])
for c in clips: tt = [t for t in tl['turns'] if t['sec'] == c['id']]; c['t0'], c['t1'] = tt[0]['t'] - 1, tt[-1]['end'] + 1; c['first'] = ' '.join(w[0] for w in tt[0]['words']); srt(f"{out}/clip-{c['id']}.srt", tt, c['t0'], c['t1'])
# The sources: the rows behind the episode's lines, and the pages those rows name.
rows = {m[1]: m[2] for m in re.finditer(r'^\| ([A-H]\d+) \| .* \| (.*) \| [^|]* \|$', open(f'{HERE}/../facts.md', encoding='utf-8').read(), re.M)}; used = sorted({f for t in ep['turns'] for f in t['facts']}, key=lambda x: (x[0], int(x[1:]))); links = {}
for f in used:
    r = rows[f]
    if r in ('Same page', 'Same docs'): r = rows[f[0] + str(int(f[1:]) - 1)]
    if (m := re.match(r'Same page as ([A-H]\d+)', r)): r = rows[m[1]]
    for m in re.finditer(r'\[([^\]]+)\]\((https?://[^)]+)\)', r): links[m[2]] = m[1].replace('`', '')
text = f"""{about}

Episode {n} of 5. Clara and Ben are AI voices, reading a script. The Memoria project makes this series, and it shows its own server: Memoria 0.3.3, run on 31 December 2026.

Every claim has a line in the fact sheet, with its source or the command that was run:
{TREE}/facts.md
Transcript:
{TREE}/episodes/episode-{n}.md
Memoria, open source:
{REPO}

Chapters
""" + '\n'.join(f"{mmss(s['t'])} {s['title']}" for s in S) + ('\n\nPages quoted\n' + '\n'.join(f'{v}: {k}' for k, v in links.items()) if links else '')
assert len(text) < 5000, len(text)
md = [f'# Episode {n}: {name}', '', f"Length: {mmss(tl['dur'])}. Captions: [`episode-{n}.srt`](episode-{n}.srt).", '', '## Text for under the video', '', '```text', text, '```', '', '## Clips', '', '| Clip | Title | Length | In the episode | First line |', '|------|-------|--------|----------------|------------|']
md += [f"| {c['id']} | {c['title']} | {mmss(c['t1'] - c['t0'])} | {mmss(c['t'])} | {c['first']} |" for c in clips] + ['', '## Transcript', '', 'A code such as [C3] is a row of the [fact sheet](../facts.md).']
where = {t['n']: t['t'] for t in tl['turns']}
for s in ep['sections']:
    md += ['', f"### {mmss(next(x['t'] for x in S if x['id'] == s['id']))} {s['title']}"]
    for t in (t for t in ep['turns'] if t['sec'] == s['id']): md += ['', f"**{dict(C='Clara', B='Ben')[t['who']]}:** {t['show']}" + (f" [{', '.join(dict.fromkeys(t['facts']))}]" if t['facts'] else '')]
open(f'{out}/episode-{n}.md', 'w', encoding='utf-8').write('\n'.join(md) + '\n'); print(f'episode {n}: {len(text)} characters of description, {len(used)} fact rows, {len(links)} pages, {len(clips)} clips')
