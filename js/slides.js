// Every slide is a function of the stats. Each returns null when the data
// doesn't support it, so a light year gets a shorter story, not empty slides.

import { PLACES } from './sun.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat(undefined);
const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
export const fmt = (n) => nf.format(Math.round(n));
export const hhmm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const longDate = (d) => new Date(d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const monthName = (i) => new Date(2026, i, 1).toLocaleDateString(undefined, { month: 'long' });
const weekdayName = (i) => new Date(2026, 0, 5 + i).toLocaleDateString(undefined, { weekday: 'long' });

// Claude-style orange and warm greys, with dark navy as the accent.
// Night takes its colours from the plot: dark sky and lamp light.
export const PALETTES = {
  orange: { bg: '#d97757', ink: '#1f1e1d', shape: '#f5d5c4' },
  charcoal: { bg: '#1f1e1d', ink: '#f3f0ea', shape: '#d97757' },
  stone: { bg: '#e4e1db', ink: '#1f1e1d', shape: '#d97757' },
  navy: { bg: '#16213d', ink: '#f3f0ea', shape: '#d97757' },
  ember: { bg: '#c2552f', ink: '#fbeee6', shape: '#1f1e1d' },
  night: { bg: '#0f1628', ink: '#f3f0ea', shape: '#e8875f' },
  slate: { bg: '#3d3c39', ink: '#f3f0ea', shape: '#e8875f' },
  graphite: { bg: '#2a2927', ink: '#f5c9b2', shape: '#d97757' },
  mist: { bg: '#cfccc5', ink: '#16213d', shape: '#c2552f' },
  deep: { bg: '#121a2e', ink: '#f3f0ea', shape: '#d97757' },
};

const count = (n, extra = '') => `<span class="count" data-to="${Math.round(n)}"${extra}>${fmt(n)}</span>`;
const rise = (i) => `data-r style="--i:${i}"`;

export function buildSlides(s, data, years) {
  const yearDone = s.daysElapsed >= s.daysInYear;
  const list = [];
  const add = (id, palette, html, opts = {}) => list.push({ id, palette, html, ...opts });

  // Intro
  const yearPicker = years.length > 1
    ? `<label class="picker no-tap" ${rise(3)}><span>Year</span><select data-action="year">${years.map(([y]) => `<option value="${y}"${y === s.year ? ' selected' : ''}>${y}</option>`).join('')}</select></label>`
    : '';
  add('intro', 'orange', `
    <div class="shape shape-rings" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="slide-body at-bottom">
      <p class="kicker" ${rise(0)}>${data.sample ? 'Sample year' : 'Your'} ${s.year}</p>
      <h1 class="mega" ${rise(1)}>Claude<br>Wrapped</h1>
      <p class="lede" ${rise(2)}>${yearDone ? `Here's your ${s.year} with Claude.` : `${s.year} isn't over yet, but there's plenty to look back on.`} Tap the right side to go on, hold anywhere to pause.</p>
      ${yearPicker}
    </div>`);

  // Messages, with the months as a bar skyline behind
  const maxM = Math.max(1, ...s.months);
  add('messages', 'charcoal', `
    <div class="shape shape-months" aria-hidden="true">${s.months.map((m, i) => `<i style="--h:${(m / maxM).toFixed(3)};--i:${i}"></i>`).join('')}</div>
    <div class="slide-body">
      <p class="kicker" ${rise(0)}>You sent Claude</p>
      <p class="giant" ${rise(1)}>${count(s.total)}</p>
      <p class="kicker" ${rise(2)}>messages</p>
      <p class="lede" ${rise(3)}>Across ${fmt(s.convs)} conversations on ${fmt(s.activeDays)} different days. ${monthName(s.topMonth)} was the busiest month, with ${fmt(s.months[s.topMonth])}.</p>
    </div>`);

  // Words
  if (s.aiWords > 0) {
    const pages = s.aiWords / 300;
    const ratio = s.humanWords ? s.aiWords / s.humanWords : 0;
    add('words', 'ember', `
      <div class="shape shape-pages" aria-hidden="true">${Array.from({ length: Math.min(14, Math.max(3, Math.round(Math.log2(pages + 1) * 1.6))) }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
      <div class="slide-body">
        <p class="kicker" ${rise(0)}>Claude wrote you</p>
        <p class="giant" ${rise(1)}>${count(s.aiWords)}</p>
        <p class="kicker" ${rise(2)}>words</p>
        <p class="lede" ${rise(3)}>Roughly ${fmt(pages)} printed pages. ${ratio >= 1.5 ? `That's ${ratio.toFixed(ratio < 10 ? 1 : 0)} words back for every word you typed, and you typed ${fmt(s.humanWords)}.` : `You typed ${fmt(s.humanWords)} words yourself.`}</p>
      </div>`);
  }

  // Topics
  if (s.topics.length >= 3) {
    add('topics', 'stone', `
      <div class="slide-body">
        <p class="kicker" ${rise(0)}>Your top topics</p>
        <ol class="ranked big">${s.topics.map((t, i) => `<li ${rise(i + 1)}><span class="rank">${i + 1}</span><span class="name">${esc(t.word)}</span><span class="meta">${t.n} chats</span></li>`).join('')}</ol>
        <p class="lede small" ${rise(7)}>Pulled from the titles of your conversations.</p>
      </div>`);
  }

  // Number one conversation
  const top = s.topConvs[0];
  if (top) {
    add('top1', 'navy', `
      <div class="shape shape-number" aria-hidden="true">1</div>
      <div class="slide-body at-bottom">
        <p class="kicker" ${rise(0)}>Your top conversation</p>
        <h2 class="title-xl" ${rise(1)}>${esc(top.title)}</h2>
        <p class="lede" ${rise(2)}>${fmt(top.total)} messages over ${top.dayCount === 1 ? 'a single day' : `${top.dayCount} days`}, from ${shortDate(top.first)} to ${shortDate(top.last)}. Claude wrote ${fmt(top.aiWords)} words in it.</p>
        ${top.source === 'code' ? `<p class="tag" ${rise(3)}>Claude Code</p>` : ''}
      </div>`);
  }

  // Top five
  if (s.topConvs.length >= 3) {
    add('top5', 'slate', `
      <div class="slide-body">
        <p class="kicker" ${rise(0)}>Your top conversations</p>
        <ol class="ranked">${s.topConvs.map((c, i) => `<li ${rise(i + 1)}><span class="rank">${i + 1}</span><span class="name">${esc(c.title)}</span><span class="meta">${fmt(c.total)} msgs</span></li>`).join('')}</ol>
      </div>`);
  }

  // Busiest day
  if (s.busiest && s.busiest.count >= 3) {
    const avg = s.total / Math.max(1, s.activeDays);
    add('busiest', 'mist', `
      <div class="shape shape-number date" aria-hidden="true">${s.busiest.date.getDate()}</div>
      <div class="slide-body at-bottom">
        <p class="kicker" ${rise(0)}>Your biggest day</p>
        <h2 class="title-xl" ${rise(1)}>${esc(longDate(s.busiest.date))}</h2>
        <p class="lede" ${rise(2)}>${fmt(s.busiest.count)} messages, about ${Math.round(s.busiest.count / avg)} times a normal day. Mostly:</p>
        <ul class="plain" ${rise(3)}>${s.busiest.titles.map((t) => `<li>${esc(t.title)}</li>`).join('')}</ul>
      </div>`);
  }

  // Clock
  const maxH = Math.max(1, ...s.hours);
  const peak = String(s.peakHour).padStart(2, '0');
  add('clock', 'graphite', `
    <div class="clock" aria-hidden="true">${s.hours.map((n, i) => `<i style="--a:${i * 15}deg;--h:${(n / maxH).toFixed(3)};--i:${i}"${i === s.peakHour ? ' class="peak"' : ''}></i>`).join('')}<b>${peak}</b></div>
    <div class="slide-body at-bottom">
      <p class="kicker" ${rise(0)}>Your Claude hour</p>
      <h2 class="title-xl" ${rise(1)}>${peak}:00 to ${String((s.peakHour + 1) % 24).padStart(2, '0')}:00</h2>
      <p class="lede" ${rise(2)}>${fmt(s.hours[s.peakHour])} messages landed in that hour. ${weekdayName(s.topWeekday)} was your busiest day of the week.</p>
    </div>`);

  // After dark, over the daylight plot
  add('night', 'night', `
    <div class="slide-body at-top">
      <p class="kicker" ${rise(0)}>After dark</p>
      <p class="giant" ${rise(1)}>${count(Math.round(s.afterDarkShare * 100))}<span class="unit">%</span></p>
      <p class="lede" ${rise(2)}>of your messages went out after sunset.${s.latest ? ` The latest one: ${hhmm(s.latest.t)} on ${shortDate(s.latest.t)}, “${esc(s.latest.title)}”.` : ''}</p>
    </div>
    <figure class="year-plot" ${rise(3)}>
      <canvas data-plot aria-label="Every message you sent in ${s.year}, by date and time of day, over the daylight hours"></canvas>
      <figcaption class="no-tap">One mark per message, by date and time. The pale band is daylight in
        <select data-action="place" aria-label="Place used for sunrise and sunset">${PLACES.map((p) => `<option value="${p.id}"${p.id === s.place.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></figcaption>
    </figure>`, { plot: true });

  // Streak
  if (s.streak.len >= 3) {
    add('streak', 'orange', `
      <div class="slide-body">
        <p class="kicker" ${rise(0)}>Longest streak</p>
        <p class="giant" ${rise(1)}>${count(s.streak.len)}</p>
        <p class="kicker" ${rise(2)}>days in a row</p>
        <div class="dots" ${rise(3)} aria-hidden="true">${Array.from({ length: Math.min(s.streak.len, 120) }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
        <p class="lede" ${rise(4)}>From ${shortDate(s.streak.start)} to ${shortDate(s.streak.end)}, not a day missed.</p>
      </div>`);
  }

  // Claude Code
  if (s.code && (s.code.outTok > 0 || s.code.prompts > 0)) {
    const c = s.code;
    add('code', 'deep', `
      <div class="slide-body">
        <p class="kicker" ${rise(0)}>In Claude Code</p>
        <p class="giant" ${rise(1)}>${compact.format(c.outTok)}</p>
        <p class="kicker" ${rise(2)}>tokens written for you</p>
        <p class="lede" ${rise(3)}>${fmt(c.prompts)} prompts over ${fmt(c.sessions)} sessions in ${fmt(c.projectCount)} ${c.projectCount === 1 ? 'project' : 'projects'}, with ${compact.format(c.inTok)} tokens of context read along the way.</p>
        ${c.models.length ? `<ol class="ranked compact" ${rise(4)}>${c.models.slice(0, 3).map((m, i) => `<li><span class="rank">${i + 1}</span><span class="name">${esc(m.name)}</span><span class="meta">${compact.format(m.tok)}</span></li>`).join('')}</ol>` : ''}
      </div>`);
  }

  // Personality
  add('persona', 'ember', `
    <div class="shape shape-persona tone-${s.personality.tone}" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="slide-body at-bottom">
      <p class="kicker" ${rise(0)}>Your Claude personality</p>
      <h2 class="mega" ${rise(1)}>${esc(s.personality.name)}</h2>
      <p class="lede" ${rise(2)}>${esc(s.personality.why)}</p>
    </div>`);

  // Summary
  add('summary', 'orange', `
    <div class="summary">
      <div class="summary-card" ${rise(0)}>
        <p class="summary-title">My ${s.year} with Claude</p>
        <div class="summary-cols">
          <div><p class="label">Top conversations</p><ol>${s.topConvs.slice(0, 5).map((c) => `<li>${esc(c.title)}</li>`).join('')}</ol></div>
          <div><p class="label">Top topics</p><ol>${(s.topics.length ? s.topics : [{ word: '—' }]).slice(0, 5).map((t) => `<li>${esc(t.word)}</li>`).join('')}</ol></div>
        </div>
        <div class="summary-cols">
          <div><p class="label">Messages</p><p class="figure">${fmt(s.total)}</p></div>
          <div><p class="label">Personality</p><p class="figure small">${esc(s.personality.name.replace(/^The /, ''))}</p></div>
        </div>
      </div>
      <div class="summary-actions no-tap" ${rise(1)}>
        <button class="btn btn-primary" data-action="share">Save image</button>
        <button class="btn btn-quiet" data-action="replay">Watch again</button>
        <button class="btn btn-quiet" data-action="close">Load other data</button>
      </div>
    </div>`, { hold: true });

  return list;
}
