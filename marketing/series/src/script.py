"""Reads an episode script.

# Title            == id | chapter title | clip      starts a section, "clip" if it is also cut out on its own
C: / B:            a turn by Clara or Ben
{slide} {+} {id:2} show a slide, its next step, or one of its steps
{~1.5}             hold for 1.5 seconds, so viewers can read the screen
[A1, B2]           rows of facts.md behind the sentence. Not spoken
<shown|spoken>     a word that is read out differently from how it is written

python3 script.py ep1.txt          lists the blocks a full recording would have
python3 script.py ep1.txt 0 4      prints the text of blocks 0 and 4
"""
import re, sys, json
FACT = re.compile(r'\s*\[([A-H]\d+(?:, ?[A-H]\d+)*)\]')
TAG = re.compile(r'\[\[([^\]]+)\]\]\s*')
def smart(s):
    s = re.sub(r'^([(\[]*)"', r'\1“', s); return s.replace('"', '”').replace("'", '’')
def load(path):
    title = None; sections = []; turns = []; pend = []
    for raw in open(path, encoding='utf-8'):
        line = raw.strip()
        if line.startswith('# '): title = line[2:]
        elif line.startswith('=='):
            f = [x.strip() for x in line.strip('= ').split('|')]
            sections.append(dict(id=f[0], title=f[1], clip='clip' in f[2:], lead=pend)); pend = []
        elif re.match(r'^(\{[^}]*\})+$', line): pend += re.findall(r'\{([^}]*)\}', line)
        elif re.match(r'^[CB]: ', line):
            t = dict(n=len(turns), sec=sections[-1]['id'], who=line[0], facts=[x.strip() for g in FACT.findall(line) for x in g.split(',')])
            body = FACT.sub('', line[3:]); toks = []; cues = [dict(cue=c, at=0) for c in pend]; pend = []
            # tokens: {cue} | <shown|spoken> | [[voice tag]] | word
            for m in re.finditer(r'\{([^}]*)\}|<([^|>]*)\|([^>]*)>(\S*)|\[\[([^\]]+)\]\]|(\S+?)(?=\{|\s|$)', body):
                if m[1] is not None: cues.append(dict(cue=m[1], at=len(toks)))
                elif m[2] is not None: toks.append(dict(show=m[2] + m[4], say=m[3] + m[4]))
                elif m[5]: toks.append(dict(show='', say='[' + m[5] + ']', tag=True))
                else: toks.append(dict(show=m[6], say=m[6]))
            t.update(toks=toks, cues=cues, say=' '.join(k['say'] for k in toks), show=' '.join(smart(k['show']) for k in toks if k['show']))
            turns.append(t)
    return dict(title=title, sections=sections, turns=turns)
def blocks(ep, size=1750, only=None):
    """Turns of one speaker, put together until a block is about as long as one recording should be. `only`: turn numbers to keep."""
    out = []
    for who in 'CB':
        cur = []
        for t in (t for t in ep['turns'] if t['who'] == who and (only is None or t['n'] in only)):
            n = sum(len(x['say']) + 20 for x in cur)
            if cur and (n + len(t['say']) > size or (n > size * .72 and t['sec'] != cur[-1]['sec'])): out.append((who, cur)); cur = []
            cur.append(t)
        if cur: out.append((who, cur))
    return out
if __name__ == '__main__':
    ep = load(sys.argv[1]); bl = blocks(ep)
    if len(sys.argv) > 2:
        for i in sys.argv[2:]:
            who, ts = bl[int(i)]; print(f'##### block {i} {who} turns {[t["n"] for t in ts]}'); print('\n\n[long pause]\n\n'.join(t['say'] for t in ts)); print()
    else:
        for i, (w, ts) in enumerate(bl): print(i, w, len(ts), 'turns', sum(len(t['say']) + 16 for t in ts), 'chars', ts[0]['sec'], '->', ts[-1]['sec'])
