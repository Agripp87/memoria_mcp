// Takes the screenshots: one per slide and step, in one layout.
// node shots.mjs <plan.json> <out dir>
// plan: { layout: 'l'|'v', slides: 'slides/ep1.mjs', items: [{ id, step, chrome: {ep, chapter, clip, stamp} }], captions?: [...] }
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const [planFile, out] = process.argv.slice(2);
const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
const slides = (await import(pathToFileURL(path.resolve(here, plan.slides)))).default;
fs.mkdirSync(out, { recursive: true });
const v = plan.layout === 'v', [W, H] = v ? [1080, 1920] : [1920, 1080];
const LANES = plan.lanes ?? 3, browser = await chromium.launch(), meta = {}, bad = [];
// Items of one slide stay together, because showing a slide lays it out once.
const groups = []; for (const it of plan.items) { const g = groups.at(-1); if (g && g[0].id === it.id && JSON.stringify(g[0].chrome) === JSON.stringify(it.chrome)) g.push(it); else groups.push([it]); }
await Promise.all(Array.from({ length: LANES }, async () => {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => bad.push(String(e)));
  await page.goto(pathToFileURL(path.join(here, 'slides.html')).href);
  await page.evaluate((x) => { document.body.classList.toggle('v', x); document.documentElement.classList.toggle('v', x); return document.fonts.ready; }, v);
  // A slide's svg is a function, so the slide is imported inside the page as well.
  const code = fs.readFileSync(path.resolve(here, plan.slides), 'utf8').replace(/export default/, 'window.SLIDES =');
  await page.addScriptTag({ content: `(() => { ${code} })()` });
  for (let g; (g = groups.shift()); ) {
    if (!slides[g[0].id]) { bad.push(`no slide ${g[0].id}`); continue; }
    const info = await page.evaluate(([id, c]) => window.show(window.SLIDES[id], c), [g[0].id, g[0].chrome]);
    await page.evaluate(() => document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => 0)))));
    if (info.overflow) bad.push(`${g[0].id} does not fit`);
    for (const it of g) {
      const key = it.key ?? `${it.id}-${it.step}`;
      const m = await page.evaluate((n) => window.stageAt(n), it.step);
      await page.screenshot({ path: path.join(out, key + '.png') });
      meta[key] = { ...info, ...m };
      // The same step before its command is typed: film.py uncovers it letter by letter.
      if (m.typed.length) { await page.evaluate((n) => window.stageAt(n, true), it.step); await page.screenshot({ path: path.join(out, key + '-wait.png') }); }
    }
  }
}));
if (plan.blank || plan.captions) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(here, 'slides.html')).href);
  await page.evaluate((x) => { document.body.classList.toggle('v', x); document.documentElement.classList.toggle('v', x); document.body.classList.add('blank'); return document.fonts.ready; }, v);
  await page.screenshot({ path: path.join(out, 'blank.png') });
  if (plan.captions) {
    // One sheet with every caption in white, and one in the speaker's colour. film.py copies the spoken word from the second.
    await page.setViewportSize({ width: W, height: 200 * plan.captions.length });
    const rects = await page.evaluate((c) => window.captionSheet(c), plan.captions);
    fs.writeFileSync(path.join(out, 'captions.json'), JSON.stringify(rects));
    await page.screenshot({ path: path.join(out, 'captions-a.png'), omitBackground: true });
    await page.evaluate(() => document.body.classList.add('lit'));
    await page.screenshot({ path: path.join(out, 'captions-b.png'), omitBackground: true });
  }
}
await browser.close();
fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta));
const small = Object.entries(meta).filter(([, m]) => m.k < 0.8).map(([k, m]) => `${k} ${m.k}`);
console.log(`${Object.keys(meta).length} screenshots (${plan.layout})`, small.length ? `shrunk below 80%: ${small.join(', ')}` : '', bad.length ? `\nPROBLEMS: ${bad.join('; ')}` : '');
process.exitCode = bad.length ? 1 : 0;
