// How sure is a difference between two settings? A paired bootstrap over the questions of the test, from results.json.
// node intervals.mjs            prints the differences the series talks about, each with its 95% interval
// node intervals.mjs --slides   prints the numbers behind the two pictures in episode 3: one draw, and three histograms of 10,000 draws
import fs from 'node:fs';
const { questions: Q } = JSON.parse(fs.readFileSync(new URL('./results.json', import.meta.url), 'utf8'));
// Draw as many questions as there are, with repeats, and take the mean difference. 10,000 times, always with the same random numbers.
const random = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
export const bootstrap = (a, b, which = () => true, rounds = 10000) => {
  const d = Q.filter(which).map((q) => 100 * (q[a] - q[b])), rnd = random(2026), out = new Float64Array(rounds);
  for (let r = 0; r < rounds; r++) { let t = 0; for (let i = 0; i < d.length; i++) t += d[Math.floor(rnd() * d.length)]; out[r] = t / d.length; }
  out.sort(); return { n: d.length, diff: d.reduce((s, x) => s + x, 0) / d.length, low: out[Math.floor(rounds * 0.025)], high: out[Math.floor(rounds * 0.975)], all: out };
};
const kind = (k) => (q) => q.kind === k;
export const PAIRS = [
  ['D6', 'both off', 'old weights'], ['D6', 'default', 'both off'], ['D6', 'old weights', 'keywords'], ['D7', 'default', 'both off', kind('temporal'), 'replaced notes'],
  ['D10', 'both off', 'both off, old pieces', (q) => q.log, 'answered by a log entry'], ['D10', 'default', 'default, old pieces', (q) => q.log, 'answered by a log entry'],
  ['D11', 'default', 'default, old pieces', (q) => !q.log, 'answered by a note'], ['D11', 'both off', 'both off, old pieces', (q) => !q.log, 'answered by a note'],
  ['D12', 'default', 'vectors', kind('exact-term'), 'exact names and numbers'], ['D14', 'default', 'vectors'], ['D14', 'default', 'vectors', kind('paraphrase'), 'reworded'], ['D14', 'default', 'default at 100% vectors'],
  ['D21', 'importance only', 'default'], ['D21', 'default', 'importance only', kind('temporal'), 'replaced notes'], ['D27', 'default at 80% vectors', 'default'],
];
if (process.argv[2] === '--slides') {
  const rnd = random(2026), one = Q.map(() => 0); for (let i = 0; i < Q.length; i++) one[Math.floor(rnd() * Q.length)]++;
  console.log(`const DRAW = '${one.join('')}';`);
  const rows = [bootstrap('both off', 'old weights'), bootstrap('default', 'vectors'), bootstrap('default', 'both off', kind('temporal'))];
  console.log(`const DRAWS = ${JSON.stringify(rows.map((r) => ({ diff: +r.diff.toFixed(1), low: +r.low.toFixed(1), high: +r.high.toFixed(1), n: [...r.all].reduce((h, x) => { const b = Math.floor((x + 15) / 0.75); h[b] = (h[b] ?? 0) + 1; return h; }, Array(72).fill(0)) })))};`);
} else if (process.argv[1] === new URL(import.meta.url).pathname) for (const [id, a, b, which, name] of PAIRS) {
  const r = bootstrap(a, b, which), f = (x) => (x > 0 ? '+' : '') + x.toFixed(1);
  console.log(`${id.padEnd(4)}${`${a} − ${b}`.padEnd(46)}${(name ?? 'all').padEnd(26)}n=${String(r.n).padStart(3)}  ${f(r.diff).padStart(6)}  [${f(r.low)}, ${f(r.high)}]${r.low <= 0 && r.high >= 0 ? '  could be chance' : ''}`);
}
