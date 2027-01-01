// Checks one episode's slides: every terminal line must be in the capture it names, and output must not appear before its command.
// node check.mjs <n> [folder with captures as <id>.json]   With a folder, the captures used are also copied to captures.json.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), [n, dir] = process.argv.slice(2), store = path.join(here, 'captures.json');
const caps = fs.existsSync(store) ? JSON.parse(fs.readFileSync(store, 'utf8')) : {};
const slides = (await import(`./slides/ep${n}.mjs`)).default, bad = []; let seen = 0;
const cap = (id) => { if (dir && fs.existsSync(path.join(dir, id + '.json'))) { const { cmd, out } = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8')); caps[id] = { cmd, out }; } return caps[id]; };
const norm = (s) => s.replace(/\s+/g, ' ').trim();
for (const [id, slide] of Object.entries(slides)) for (const s of [slide, slide.v ? { ...slide, ...slide.v } : null].filter(Boolean)) {
  for (const w of [s.lines && s, s.a?.lines && s.a, s.b?.lines && s.b, ...(s.wins ?? [])].filter(Boolean)) {
    if (!w.cap) { if (w.lines.some((l) => l.cmd !== undefined)) bad.push(`${id}: a command without a capture`); continue; }
    const ids = [].concat(w.cap), found = ids.map(cap); if (found.some((c) => !c)) { bad.push(`${id}: no capture ${ids}`); continue; }
    const out = found.flatMap((c) => c.out.split('\n')).map(norm), cmd = found.map((c) => norm(c.cmd));
    let step = w.from ?? w.at ?? 0, top = step, typed = false;
    for (const l of w.lines) {
      if (typeof l !== 'string') { step = l.at ?? step; typed ||= l.cmd !== undefined; }   // steps are counted as in slides.html
      if (typed && step < top) bad.push(`${id}: on screen before the line above it: ${l.cmd ?? l.out ?? l.cut ?? l}`); top = Math.max(top, step);
      if (l.cut !== undefined) continue; seen++;
      if (l.cmd !== undefined) { if (!cmd.some((c) => c.includes(norm(l.cmd)))) bad.push(`${id}: command not as run: ${l.cmd}`); continue; }
      const t = norm(typeof l === 'string' ? l : l.out); if (t && !out.some((o) => (l.part ? o.includes(t) : o === t))) bad.push(`${id}: line not in ${ids}: ${t}`);
    }
  }
}
if (dir) fs.writeFileSync(store, JSON.stringify(Object.fromEntries(Object.entries(caps).sort()), null, 1) + '\n');
console.log(`episode ${n}: ${Object.keys(slides).length} slides, ${seen} terminal lines checked`, bad.length ? `\n${bad.join('\n')}` : 'all as captured'); process.exitCode = bad.length ? 1 : 0;
