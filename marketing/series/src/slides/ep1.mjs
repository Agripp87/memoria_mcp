// Episode 1: every slide, in script order. `cap` names the capture a terminal's lines come from.
const read = 'Read on 31 December 2026';
const PLATFORM = 'platform.claude.com, Working with messages', WINDOW = 'platform.claude.com, Context windows', CC = 'code.claude.com, Memory';
const box = (x, y, w, h, t, s, o = {}) => `<g${o.at !== undefined ? ` data-s="${o.at}"` : ''}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="#161722" stroke="${o.c || '#303146'}" stroke-width="${o.c ? 3 : 2}"/><text x="${x + w / 2}" y="${y + h / 2 - (s ? 8 : -14)}" text-anchor="middle" font-size="${o.fs || 40}" font-weight="700" fill="#edecf6" style="font-family:'Inter Display'">${t}</text>${s ? `<text x="${x + w / 2}" y="${y + h / 2 + 38}" text-anchor="middle" font-size="27" fill="#9c9cb4">${s}</text>` : ''}</g>`;
const arrow = (x1, y1, x2, y2, t, at, tx, ty, anchor = 'middle') => { const a = Math.atan2(y2 - y1, x2 - x1), h = 20; return `<g data-s="${at}"><line x1="${x1}" y1="${y1}" x2="${x2 - Math.cos(a) * 14}" y2="${y2 - Math.sin(a) * 14}" stroke="#a7a2ff" stroke-width="5"/><path d="M${x2} ${y2} L${x2 - h * Math.cos(a - 0.45)} ${y2 - h * Math.sin(a - 0.45)} L${x2 - h * Math.cos(a + 0.45)} ${y2 - h * Math.sin(a + 0.45)} Z" fill="#a7a2ff"/><text x="${tx ?? (x1 + x2) / 2}" y="${ty ?? y1 - 24}" text-anchor="${anchor}" font-size="30" font-weight="600" fill="#a7a2ff">${t}</text></g>`; };

export default {
  cold: { type: 'term', h: '“What do we use for the job queue?”', wins: [
    { kind: 'laptop', title: 'laptop', at: 0, cap: '1.d-lap-after', lines: [{ out: '**1. decisions/job-queue.md** (lines 7-8)', at: 1 }, { out: '   Score: 0.622 (relevance: 0.58, importance: 0.6, recency: 1.00)', at: 1, c: 'c' }, { out: '   The job queue moves to Postgres too, so there is one database to run and back up.', at: 1, hl: 'The job queue moves to Postgres too' }] },
    { kind: 'desktop', title: 'desktop', at: 0, cap: '1.d-desk-before-body', lines: [{ out: '**1. daily/2026-12-16.md** (lines 15-22)', at: 2 }, { out: '   Score: 0.325 (relevance: 0.22, importance: 0.8, recency: 0.71)', at: 2, c: 'c' }, { out: '1:1 with Priya', at: 2 }, { out: '> Calendar: Work | Location: Coffee, Praça do Comércio', at: 2, hl: 'Coffee' }] }], note: 'First result on each machine, shortened.', noteAt: 1 },
  title: { type: 'title', k: 'Episode 1 of 5', t: 'Why does my assistant forget?' },
  duo: { type: 'duo', o: [{ w: 'C', n: 'Clara', t: 'asks what a tech lead would ask\n*AI voice*' }, { w: 'B', n: 'Ben', t: 'answers from the code and from test runs\n*AI voice*' }] },
  five: { type: 'list', h: 'Five questions for any AI memory', it: [
    { t: 'Why does my assistant forget?', s: 'Where does the memory live, and what puts it back in front of the model?' },
    { t: 'Who owns the memory?', s: 'Can I read it, correct it and leave with it?' },
    { t: 'Does it find the right thing?', s: 'What does it score, on whose data, against what?' },
    { t: 'Which assistants can use it?', s: 'Which clients were tested, how, and on which protocol revision?' },
    { t: 'What if someone else writes to it?', s: 'Who can write to it, and how would I find out?' }] },
  one: { type: 'say', p: ['Why does my assistant forget?'] },

  calls: { type: 'two', stamp: 'An example, not a recording', h: 'Two calls to the same model', a: { title: 'first call', at: 0, from: 1, lines: ['"messages": [', '  { "role": "user",', { out: '    "content": "We use Postgres', hl: 'We use Postgres' }, { out: '      for the Atlas API." }', hl: 'for the Atlas API.' }, ']'] }, b: { title: 'second call', at: 0, from: 2, lines: ['"messages": [', '  { "role": "user",', '    "content": "Which database', '      do we use?" }', ']'] }, note: 'Request bodies, shortened: only the messages are shown.', noteAt: 1 },
  stateless: { type: 'quote', q: ['“By default, the Messages API is *stateless*, so you send the full conversation history with each request.”'], src: `${PLATFORM}. ${read}.` },
  resend: { type: 'reqs', h: 'What the app sends, message by message', r: [
    { at: 0, c: '1st message', m: [{ me: 1, t: 'We use Postgres for the Atlas API.' }] },
    { at: 1, c: '2nd message', m: [{ me: 1, t: 'We use Postgres for the Atlas API.' }, { t: 'Noted.' }, { me: 1, t: 'Do we need a cache?' }] },
    { at: 2, c: '3rd message', m: [{ me: 1, t: 'We use Postgres for the Atlas API.' }, { t: 'Noted.' }, { me: 1, t: 'Do we need a cache?' }, { t: 'Not yet. Measure first.' }, { me: 1, t: 'Which database do we use?' }] }] },
  stored: { type: 'list', plain: true, h: 'Where the conversation can be kept', it: [
    { t: 'By your app', s: 'The default in Claude’s API: you send the whole history each time.' },
    { t: 'By the provider', s: 'OpenAI’s Responses API can store a response, and the next call points back to it with `previous_response_id`.' },
    { t: 'By the product', s: 'Memory features added on top of the model.' }], note: '*Stored outside the model*, every time.', noteAt: 2 },
  written: { type: 'say', p: ['“It remembers you.”', { t: '*Where is that written down?*', at: 0 }] },

  million: { type: 'stats', n: [{ n: '1M', u: 'tokens', t: '“Most Claude models have a 1M-token context window.”', hi: 1 }], note: `${WINDOW}. ${read}.` },
  window: { type: 'fill', h: 'The context window', d: '“… all the text a language model can reference when generating a response, including the response itself.”', seg: [{ t: 'Your instructions', w: 1 }, { t: 'The conversation so far', w: 1.5 }, { t: 'Files it opened, results from tools', w: 2.6 }, { t: 'The answer it is writing', w: 1, hi: 1 }] },
  desk: { type: 'quote', q: ['“Each Claude Code session begins with a *fresh context window*.”'], src: `${CC}. ${read}.` },
  rot: { type: 'quote', q: ['“As token count grows, accuracy and recall degrade, a phenomenon known as *context rot*.”', '“This makes curating what’s in context just as important as how much space is available.”'], src: `${WINDOW}. ${read}.` },
  jobs: { type: 'two', a: { at: 0, tAt: 1, k: 'The window', t: 'What the model can read now', li: ['Has a size', 'Fresh at every new session'] }, b: { at: 0, tAt: 2, k: 'Memory', t: 'What is still there tomorrow', li: ['Has a place', 'Has to be put back into the window'] } },

  places: { type: 'table', h: 'Four places a memory can live', cols: ['Place', 'Who writes it', 'When it is read', 'Fixing a mistake'], rows: [
    { r: ['The weights', 'The model’s maker, in training', 'Always', 'With a hosted model, you cannot correct one fact'], at: 1 },
    { r: ['The context window', 'You and your tools', 'On every turn, until the session ends', 'Say so'], at: 2 },
    { r: ['An instruction file', 'A person', 'When a session starts', 'Edit the file'], at: 3 },
    { r: [{ t: 'An outside store', m: 'Memoria', at: 5 }, 'You, or the assistant', 'When something searches it', 'Edit the entry'], at: 4 }] },
  mixed: { type: 'two', h: 'Claude Code’s built-in memory is two of them', a: { k: 'Like an instruction file', t: 'The index', li: ['Loaded when a session starts: “up to the first 200 lines or 25KB”'] }, b: { k: 'Like an outside store', t: 'The other files', li: ['“Claude reads them on demand using its standard file tools when it needs the information.”'] }, note: `${CC}. ${read}.` },
  lives: { type: 'say', p: ['Where it lives tells you *how big* it can get, and *who can fix* a mistake in it.'] },

  rules: { type: 'term', title: 'CLAUDE.md, an example', lines: ['# Working in this repository', '', '- Run the tests before you commit.', '- We use tabs.', '- Ask before you add a dependency.'], note: '“target under 200 lines per CLAUDE.md file” · ' + CC },
  split: { type: 'two', a: { at: 0, k: 'Rules', t: 'Read every time', li: ['Run the tests before you commit.', 'We use tabs.', 'Ask before you add a dependency.'] }, b: { at: 1, k: 'Decisions', t: 'Looked up when they matter', li: ['Why Postgres and not Mongo', 'What we gave up', 'What would change our minds'] } },
  store: { type: 'term', title: '~/memoria-demo/memories', right: '29 files', cap: 'store-tree', size: 29, lines: [
    { out: 'decisions/', at: 1, c: 'b' }, { out: '  monorepo.md', at: 1 }, { out: '  postgres-over-mongo.md', at: 1 },
    { out: 'feedback/', at: 2, c: 'b' }, { out: '  terse-responses.md', at: 2 }, { out: '  test-first.md', at: 2 },
    { out: 'project/', at: 3, c: 'b' }, { out: '  atlas-api.md', at: 3 }, { cut: 'two more', at: 3 }, { out: 'references/', at: 3, c: 'b' }, { out: 'daily/', at: 3, c: 'b' }, { out: '  2026-12-16.md', at: 3 }, { cut: 'fifteen more, one for each day. Two smaller folders are left out.', at: 3 }] },

  dont: { type: 'say', p: [{ t: 'When *not* to install Memoria', at: 0 }, { s: 'An open-source memory server for AI assistants', at: 0 }] },
  noinstall: { type: 'list', plain: true, h: 'One repository, one machine, one assistant?', it: [
    { t: 'What you have is probably enough.', at: 0 },
    { t: 'Claude Code keeps its own notes', s: 'On by default in local sessions, and kept per repository', at: 1 },
    { t: 'In a folder on that machine', s: '`~/.claude/projects/<project>/memory/`', at: 2 },
    { t: 'So does claude.ai, in your account', s: 'On by default on Free, Pro, Max and Ultra', at: 3 }], note: `${CC}, and support.claude.com. Read on 30 and 31 December 2026.` },
  three: { type: 'list', h: 'When a separate store earns its place', from: 1, it: [{ t: 'Several machines', s: 'They should know the same things.' }, { t: 'Several assistants', s: 'They should share one memory.' }, { t: 'You want a history', s: 'What changed, when, and a way to undo it.' }] },
  keep: { type: 'say', p: ['None of those three?', '*Keep what you have.*'].map((t) => ({ t, at: 0 })) },

  hub: { type: 'svg', h: 'One decision, two machines', svg: (v) => (v ? '' : `<svg viewBox="0 0 1700 360">${box(0, 90, 460, 180, 'Laptop', '~/memoria-demo', { c: '#a7a2ff' })}${box(1240, 90, 460, 180, 'Desktop', '~/memoria-desktop', { c: '#7fe0a4' })}</svg>`), note: 'Both ran on one computer, as two copies of the made-up demo store.' },
  d1: { type: 'term', kind: 'laptop', title: 'laptop', cap: '1.d-why', lines: [
    { cmd: 'mem memory_search --tool-arg query="why did we choose Postgres over Mongo"', at: 1 },
    { out: '**1. decisions/postgres-over-mongo.md** (lines 15-29)', at: 2, hl: 'decisions/postgres-over-mongo.md', hlAt: 3 },
    { out: '   Score: 0.604 (relevance: 0.63, importance: 0.6, recency: 0.40)', at: 2 },
    { out: '   ## Decision: Postgres over Mongo (for [[Atlas API]])', at: 2 }, { out: '', at: 2 },
    { out: '   **Context:** needed relational integrity for shared notebooks + sync cursors.', at: 2 }, { cut: 'nine more results', at: 2 }] },
  d1file: { type: 'term', title: 'decisions/postgres-over-mongo.md', cap: '2.0-file', size: 28, lines: [
    '---', 'name: Postgres over Mongo', 'description: Chose Postgres for Atlas API', 'type: decision', 'importance: 6', 'created: 2026-11-21', 'tags: [architecture, database]', { cut: 'seven more header lines' }, '---',
    '## Decision: Postgres over Mongo (for [[Atlas API]])', '',
    '**Decision:** Postgres. Mongo\'s flexible schema wasn\'t worth losing transactions', 'and joins for the sync model.', { cut: 'context and trade-offs' },
    { out: 'Revisit if write volume 100×\'s.', hl: 'Revisit if write volume 100×\'s.', hlAt: 3 }].map((l, i) => ({ ...(typeof l === 'string' ? { out: l } : l), at: 0, dimAt: i < 9 ? '2-9' : '1-1' })) },
  d2: { type: 'term', kind: 'laptop', title: 'laptop', cap: '1.d-write', lines: [
    { cmd: 'mem memory_write --tool-arg file=decisions/job-queue.md --tool-arg content="$(cat queue.md)"', at: 1 },
    { out: 'Written: decisions/job-queue.md (1 chunks indexed)', at: 2 }] },
  d3: { type: 'term', kind: 'desktop', title: 'desktop', cap: '1.d-desk-before-body', lines: [
    { cmd: 'mem memory_search --tool-arg query="what do we use for the job queue?"', at: 1 },
    { out: '**1. daily/2026-12-16.md** (lines 15-22)', at: 2 },
    { out: '   Score: 0.325 (relevance: 0.22, importance: 0.8, recency: 0.71)', at: 2, hl: 'relevance: 0.22', hlAt: 3 },
    { out: '   ## 9:00 AM — Calendar', at: 2 }, { out: '', at: 2 }, { out: '1:1 with Priya', at: 2 }, { out: '', at: 2 }, { out: '> Calendar: Work | Location: Coffee, Praça do Comércio', at: 2 }, { cut: 'nine more results', at: 2 }] },
  sync: { type: 'svg', h: 'How the desktop finds out', svg: (v) => (v ? '' : `<svg viewBox="0 0 1700 420">${box(0, 120, 400, 180, 'Laptop', 'commits the new file', { c: '#a7a2ff' })}${box(650, 120, 400, 180, 'Git repository', 'your remote')}${box(1300, 120, 400, 180, 'Desktop', 'merges it', { c: '#7fe0a4' })}${arrow(414, 210, 636, 210, 'push', 1)}${arrow(1064, 210, 1286, 210, 'pull', 2)}</svg>`), note: 'With the Claude Code plugin: pull when a session starts, push after the assistant stops, by default at most once every 15 minutes.', noteAt: 3 },
  d4: { type: 'term', kind: 'desktop', title: 'desktop, after the pull', cap: '1.d-desk-after', lines: [
    { cmd: 'mem memory_search --tool-arg query="what do we use for the job queue?"', at: 1 },
    { out: '**1. decisions/job-queue.md** (lines 7-8)', at: 2, hl: 'decisions/job-queue.md' },
    { out: '   Score: 0.622 (relevance: 0.58, importance: 0.6, recency: 1.00)', at: 2 },
    { out: '   The job queue moves to Postgres too, so there is one database to run and back up.', at: 2 }, { cut: 'nine more results', at: 2 }] },
  d4file: { type: 'term', kind: 'desktop', title: '~/memoria-desktop/memories/decisions/job-queue.md', cap: '1.d-file', lines: ['---', 'name: Job queue on Postgres', 'description: What the Atlas job queue runs on', 'type: decision', 'importance: 6', '---', '', 'The job queue moves to Postgres too, so there is one database to run and back up.'].map((out) => ({ out, at: 0 })) },
  read: { type: 'two', h: 'Today’s question, answered twice', a: { at: 0, k: 'Where does it live?', t: 'In a file', li: ['`decisions/job-queue.md`'] }, b: { at: 0, k: 'What puts it in front of the model?', t: 'A search result', li: ['A few lines of text, which the model still has to read'] } },

  limits: { type: 'list', h: 'What this does not fix', from: 1, it: [{ t: 'The model has to decide to search.' }, { t: 'It can ignore what it finds.' }, { t: 'The search can be wrong.', s: 'Episode 3' }, { t: 'Someone else can write to it.', s: 'Episode 5' }, { t: 'The model has learned nothing.', s: 'It is the same model with better text in front of it.' }] },
  tradeoff: { type: 'two', a: { at: 1, k: 'Loaded at the start', t: 'Always there', li: ['So it has to stay small'] }, b: { at: 2, k: 'Searched when needed', t: 'Can be large', li: ['And it can be missed'] } },
  monday: { type: 'list', h: 'What to do on Monday', from: 1, it: [{ t: 'Look at what you already have', s: 'Claude Code, by default: `~/.claude/projects/<project>/memory/`' }, { t: 'Find one decision you explained twice', s: 'Would a rule in the instruction file have covered it?' }, { t: 'Check the three cases', s: 'Several machines, several assistants, or a history you can undo' }] },
  question: { type: 'two', h: 'Where does the memory live, and what puts it back in front of the model?', a: { at: 1, k: 'Memoria: where', t: 'Markdown files on your disk' }, b: { at: 1, k: 'Memoria: what puts it back', t: 'A search the model has to ask for' } },
  next: { type: 'title', k: 'Next: episode 2', t: 'Who owns the memory?', d: 'Fact sheet, commands and transcript: github.com/Agripp87/memoria_mcp, in marketing/series' },
};
