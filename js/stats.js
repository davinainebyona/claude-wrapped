import { sunTimes, isDark } from './sun.js';

const STOP = new Set(('a an and the of to in on for with from by about at as is are be how what why when which who ' +
  'my your our me i you it its this that these those vs v using use into over under via new help need can could ' +
  'should would make making get getting do does doing not no yes or but if than then there their them they ' +
  'chat untitled conversation request question questions quick some more best way ways good one two up out').split(' '));

export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hoursOf = (d) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
export const dayOfYear = (d) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / 864e5);

export function yearsIn(data) {
  const counts = new Map();
  for (const m of data.messages) if (m.human) {
    const y = new Date(m.t).getFullYear();
    counts.set(y, (counts.get(y) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[0] - a[0]);
}

export function prettyModel(id) {
  const s = id.toLowerCase();
  let m = s.match(/claude-(opus|sonnet|haiku|fable)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/);
  if (m) return `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}${m[3] ? '.' + m[3] : ''}`;
  m = s.match(/claude-(\d+)(?:-(\d))?-(opus|sonnet|haiku)/);
  if (m) return `${m[3][0].toUpperCase()}${m[3].slice(1)} ${m[1]}${m[2] ? '.' + m[2] : ''}`;
  return id;
}

export function computeStats(data, year, place, now = new Date()) {
  const inYear = data.messages.filter((m) => new Date(m.t).getFullYear() === year).sort((a, b) => a.t - b.t);
  const human = inYear.filter((m) => m.human);
  const yearEnd = new Date(year + 1, 0, 1);
  const lastDay = now < yearEnd && now.getFullYear() === year ? now : new Date(year, 11, 31);
  const daysElapsed = dayOfYear(lastDay) + 1;
  const daysInYear = dayOfYear(new Date(year, 11, 31)) + 1;

  const sunCache = new Map();
  const sunFor = (d) => {
    const k = dayKey(d);
    if (!sunCache.has(k)) sunCache.set(k, sunTimes(d.getFullYear(), d.getMonth(), d.getDate(), place));
    return sunCache.get(k);
  };

  const hours = new Array(24).fill(0);
  const weekdays = new Array(7).fill(0); // Monday first
  const months = new Array(12).fill(0);
  const perDay = new Map();
  const perConv = new Map();
  let humanWords = 0;
  let aiWords = 0;
  let afterDark = 0;
  let early = 0;
  let latest = null;
  let latestScore = -1;
  const marks = [];

  for (const m of inYear) {
    const d = new Date(m.t);
    let c = perConv.get(m.conv);
    if (!c) { c = { key: m.conv, total: 0, human: 0, aiWords: 0, first: m.t, last: m.t, days: new Set() }; perConv.set(m.conv, c); }
    c.total++;
    c.last = m.t;
    c.days.add(dayKey(d));
    if (!m.human) { aiWords += m.words; c.aiWords += m.words; continue; }
    c.human++;
    humanWords += m.words;
    const h = hoursOf(d);
    hours[d.getHours()]++;
    weekdays[(d.getDay() + 6) % 7]++;
    months[d.getMonth()]++;
    const k = dayKey(d);
    perDay.set(k, (perDay.get(k) || 0) + 1);
    const dark = isDark(h, sunFor(d));
    if (dark) afterDark++;
    if (h >= 5 && h < 9) early++;
    const score = h < 5 ? h + 24 : h;
    if (score > latestScore) { latestScore = score; latest = m; }
    marks.push({ day: dayOfYear(d), h, dark, source: m.source, conv: m.conv, t: m.t });
  }

  const convTitle = (key) => (data.convs.get(key) || { title: 'Untitled chat' }).title;
  const convSource = (key) => (data.convs.get(key) || { source: 'chat' }).source;

  const convList = [...perConv.values()].filter((c) => c.human > 0);
  const topConvs = convList
    .sort((a, b) => b.total - a.total || b.aiWords - a.aiWords)
    .slice(0, 5)
    .map((c) => ({ ...c, title: convTitle(c.key), source: convSource(c.key), dayCount: c.days.size }));

  let busiest = null;
  for (const [k, n] of perDay) if (!busiest || n > busiest.count) busiest = { key: k, count: n };
  if (busiest) {
    const [y, mo, da] = busiest.key.split('-').map(Number);
    busiest.date = new Date(y, mo - 1, da);
    const onDay = new Map();
    for (const m of human) if (dayKey(new Date(m.t)) === busiest.key) onDay.set(m.conv, (onDay.get(m.conv) || 0) + 1);
    busiest.titles = [...onDay.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => ({ title: convTitle(k), n }));
  }

  // Longest run of consecutive active days
  const keys = [...perDay.keys()].sort();
  let streak = { len: 0 };
  let run = 0;
  let runStart = null;
  let prev = null;
  for (const k of keys) {
    const d = new Date(k + 'T12:00:00');
    if (prev && Math.round((d - prev) / 864e5) === 1) run++;
    else { run = 1; runStart = d; }
    if (run > streak.len) streak = { len: run, start: runStart, end: d };
    prev = d;
  }

  // Words that recur in conversation titles, counted once per conversation
  const wordCount = new Map();
  for (const c of convList) {
    const seen = new Set();
    for (const w of convTitle(c.key).toLowerCase().split(/[^\p{L}\p{N}+#]+/u)) {
      if (w.length < 3 || STOP.has(w) || /^\d+$/.test(w) || seen.has(w)) continue;
      seen.add(w);
      wordCount.set(w, (wordCount.get(w) || 0) + 1);
    }
  }
  const topics = [...wordCount.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([w, n]) => ({ word: w, n }));

  // Claude Code
  const usage = data.usage.filter((u) => new Date(u.t).getFullYear() === year);
  const codePrompts = human.filter((m) => m.source === 'code').length;
  let code = null;
  if (usage.length || codePrompts) {
    const models = new Map();
    let inTok = 0;
    let outTok = 0;
    const sessions = new Set();
    const projects = new Map();
    for (const u of usage) {
      inTok += u.inTok;
      outTok += u.outTok;
      sessions.add(u.session);
      projects.set(u.project, (projects.get(u.project) || 0) + u.outTok);
      const name = prettyModel(u.model);
      models.set(name, (models.get(name) || 0) + u.outTok);
    }
    code = {
      prompts: codePrompts,
      sessions: sessions.size,
      inTok,
      outTok,
      models: [...models.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, tok]) => ({ name, tok })),
      projects: [...projects.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, tok]) => ({ name, tok })),
      projectCount: projects.size,
    };
  }

  const total = human.length;
  const first = human[0] ? { ...human[0], title: convTitle(human[0].conv) } : null;
  const peakHour = hours.indexOf(Math.max(...hours));
  const topWeekday = weekdays.indexOf(Math.max(...weekdays));
  const topMonth = months.indexOf(Math.max(...months));
  const avgPerConv = convList.length ? convList.reduce((s, c) => s + c.total, 0) / convList.length : 0;
  const avgWords = total ? humanWords / total : 0;

  const s = {
    year, place, total, convs: convList.length, activeDays: perDay.size, daysElapsed, daysInYear,
    humanWords, aiWords, hours, weekdays, months, peakHour, topWeekday, topMonth,
    afterDark, afterDarkShare: total ? afterDark / total : 0, earlyShare: total ? early / total : 0,
    latest: latest ? { ...latest, title: convTitle(latest.conv) } : null,
    busiest, streak, topConvs, topics, code, first, marks, avgPerConv, avgWords,
    weekendShare: total ? (weekdays[5] + weekdays[6]) / total : 0,
    codeShare: total ? codePrompts / total : 0,
  };
  s.personality = personality(s);
  return s;
}

function personality(s) {
  const pct = (x) => `${Math.round(x * 100)}%`;
  const types = [
    { name: 'The Night Shift', score: s.afterDarkShare / 0.4, why: `${pct(s.afterDarkShare)} of your messages went out after sunset.`, tone: 'night' },
    { name: 'The Early Draft', score: s.earlyShare / 0.2, why: `${pct(s.earlyShare)} of your messages arrived between 5 and 9 in the morning.`, tone: 'dawn' },
    { name: 'The Deep Diver', score: s.avgPerConv / 14, why: `Your conversations ran to ${Math.round(s.avgPerConv)} messages on average. You stay with a problem.`, tone: 'deep' },
    { name: 'The Rapid Fire', score: s.convs >= 40 && s.avgPerConv > 0 ? 4 / s.avgPerConv : 0, why: `${s.convs} conversations, most of them a few messages long. Ask, get it, move on.`, tone: 'fast' },
    { name: 'The Builder', score: s.codeShare / 0.3, why: `${pct(s.codeShare)} of what you sent went to Claude Code.`, tone: 'build' },
    { name: 'The Daily Regular', score: Math.max(s.streak.len / 21, (s.activeDays / s.daysElapsed) / 0.6), why: `You showed up on ${s.activeDays} of ${s.daysElapsed} days, and ${s.streak.len} of them in a row.`, tone: 'daily' },
    { name: 'The Weekend Thinker', score: s.weekendShare / 0.4, why: `${pct(s.weekendShare)} of your messages landed on a Saturday or Sunday.`, tone: 'weekend' },
    { name: 'The Essayist', score: s.avgWords / 80, why: `Your messages averaged ${Math.round(s.avgWords)} words. You give Claude the whole picture.`, tone: 'essay' },
  ];
  types.sort((a, b) => b.score - a.score);
  return types[0].score >= 1 ? types[0] : { name: 'The All-Rounder', why: 'No single habit took over. Mornings, nights, quick questions and long ones.', tone: 'all' };
}
