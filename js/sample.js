// A made-up year, shaped like a real export, so the sample goes through the
// same parser as real data. Nothing here belongs to a real person.

import { addConversations, addCodeLog } from './parse.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TITLES = [
  'Integration by parts, step by step', 'Why does my React effect run twice', 'Cover letter for the summer placement',
  'Photoelectric effect explained simply', 'Lisbon in August on a budget', 'Python script to rename holiday photos',
  'Sourdough starter not rising', 'Mechanics: projectile on a slope', 'Revision timetable for May',
  'Rewrite this email so it sounds less cross', 'Binomial expansion edge cases', 'Football club newsletter draft',
  'SQL join returning duplicates', 'Explain eigenvalues without the jargon', 'Gift ideas for my sister turning 16',
  'Personal statement opening paragraph', 'Fixing a slow Raspberry Pi', 'Differential equations practice set',
  'How compound interest actually works', 'Budget spreadsheet formulas', 'Chess opening for beginners',
  'Proof by induction checks', 'Spanish oral exam practice', 'CSS grid layout for the portfolio',
  'Thermal physics past paper marking', 'Weekend trip by train, what to pack', 'Curry for eight people, scaled up',
  'Summarise this article on battery recycling', 'Bike gears slipping', 'Logarithm rules refresher',
  'Debug the Discord bot', 'Interview prep: tell me about yourself', 'Vectors in 3D, lines and planes',
  'Shortlist of laptops under 700', 'What is a p-value really', 'Story idea about a lighthouse keeper',
  'Git rebase went wrong', 'Circular motion problem', 'Plan for the charity bake sale', 'Speech for the debate club',
];

const CODE_PROJECTS = ['budget-app', 'portfolio', 'discord-bot', 'revision-cards'];
const CODE_PROMPTS = [
  'add an offline cache for the transactions list', 'why is the build failing on CI', 'write tests for the parser',
  'make the chart responsive on mobile', 'rename the components folder and fix imports', 'the login form loses its state on refresh',
  'add dark mode that follows the system setting', 'profile this function, it is slow', 'set up the deploy to GitHub Pages',
];
const MODELS = ['claude-opus-4-6', 'claude-sonnet-4-6', 'claude-sonnet-4-5', 'claude-haiku-4-5'];

export function loadSample(data, year = new Date().getFullYear(), now = new Date()) {
  const r = rng(20261203);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const end = now.getFullYear() === year ? now : new Date(year, 11, 31, 23);
  const startDay = new Date(year, 0, 1);
  const days = Math.floor((end - startDay) / 864e5);

  // Busy in exam season and autumn term, quiet in late summer
  const seasonal = (d) => {
    const m = d.getMonth();
    return [0.8, 0.9, 1.0, 1.2, 1.7, 1.5, 0.7, 0.35, 0.9, 1.2, 1.3, 1.0][m];
  };
  // Hour weights: a long tail into the night
  const hourW = [0.9, 0.6, 0.35, 0.15, 0.05, 0.05, 0.1, 0.3, 0.6, 0.9, 1.0, 0.9, 0.7, 0.8, 1.0, 1.1, 1.2, 1.1, 1.0, 1.2, 1.6, 1.9, 1.9, 1.4];
  const hourSum = hourW.reduce((a, b) => a + b, 0);
  const sampleHour = () => {
    let x = r() * hourSum;
    for (let h = 0; h < 24; h++) { x -= hourW[h]; if (x <= 0) return h; }
    return 21;
  };

  const convs = [];
  const iso = (t) => new Date(t).toISOString();
  const words = (n) => Array.from({ length: n }, () => 'word').join(' ');
  let id = 0;

  const makeConv = (title, startT, count, gapMin, spreadDays = 0) => {
    const msgs = [];
    let t = startT;
    for (let i = 0; i < count; i++) {
      if (spreadDays && i > 0 && r() < spreadDays / count) {
        const d = new Date(t + (1 + Math.floor(r() * 2)) * 864e5);
        d.setHours(sampleHour(), Math.floor(r() * 60));
        t = d.getTime();
      }
      if (t > end.getTime()) break;
      msgs.push({ uuid: `s${id}-${i}h`, sender: 'human', created_at: iso(t), text: i === 0 ? `Can you help with this: ${title.toLowerCase()}?` : words(6 + Math.floor(r() * 50)) });
      t += (20 + r() * 70) * 1000;
      msgs.push({ uuid: `s${id}-${i}a`, sender: 'assistant', created_at: iso(t), text: words(90 + Math.floor(r() * 520)) });
      t += gapMin * (0.5 + r()) * 60000;
    }
    if (msgs.length) convs.push({ uuid: `sample-${id++}`, name: title, created_at: msgs[0].created_at, chat_messages: msgs });
  };

  for (let d = 0; d <= days; d++) {
    const day = new Date(year, 0, 1 + d);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const expected = 0.95 * seasonal(day) * (weekend ? 0.7 : 1);
    let n = 0;
    let x = r();
    while (x < expected && n < 4) { n++; x += r(); }
    for (let k = 0; k < n; k++) {
      const s = new Date(day);
      s.setHours(sampleHour(), Math.floor(r() * 60), Math.floor(r() * 60));
      makeConv(pick(TITLES), s.getTime(), 1 + Math.floor(-Math.log(1 - r()) * 5), 3);
    }
  }

  // One long build over late September, and a revision marathon in May
  makeConv('Making the budget app work offline', new Date(year, 8, 19, 20, 10).getTime(), 78, 6, 9);
  const marathon = new Date(year, 4, 13, 9, 30).getTime();
  for (const [i, title] of ['Mechanics: projectile on a slope', 'Differential equations practice set', 'Thermal physics past paper marking', 'Proof by induction checks'].entries()) {
    makeConv(title, marathon + i * 3.2 * 3600e3, 14 + i * 3, 4);
  }

  addConversations(data, convs);

  // Claude Code from October on
  const lines = [];
  let mid = 0;
  for (let s = 0; s < 38; s++) {
    const day = new Date(year, 9, 1 + Math.floor(r() * 62));
    if (day > end) continue;
    day.setHours([10, 14, 19, 21, 22, 23][Math.floor(r() * 6)], Math.floor(r() * 60));
    let t = day.getTime();
    const project = pick(CODE_PROJECTS);
    const model = r() < 0.55 ? MODELS[1] : r() < 0.6 ? MODELS[0] : pick(MODELS);
    const turns = 4 + Math.floor(r() * 14);
    for (let i = 0; i < turns; i++) {
      lines.push(JSON.stringify({ type: 'user', sessionId: `cs${s}`, cwd: `/home/me/code/${project}`, timestamp: iso(t), message: { role: 'user', content: pick(CODE_PROMPTS) } }));
      t += 40000 + r() * 200000;
      lines.push(JSON.stringify({ type: 'assistant', sessionId: `cs${s}`, cwd: `/home/me/code/${project}`, timestamp: iso(t),
        message: { id: `m${mid++}`, role: 'assistant', model, content: [{ type: 'text', text: words(40 + Math.floor(r() * 200)) }],
          usage: { input_tokens: 800 + Math.floor(r() * 4000), cache_read_input_tokens: 20000 + Math.floor(r() * 90000), output_tokens: 400 + Math.floor(r() * 3800) } } }));
      t += 60000 + r() * 400000;
    }
  }
  addCodeLog(data, lines.join('\n'));
  data.sample = true;
  return data;
}
