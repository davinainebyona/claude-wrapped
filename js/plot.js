// The year as a picture: date across, time of day down, real daylight behind,
// one mark per message you sent.

import { sunTimes } from './sun.js';

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export function drawYear(ctx, { x, y, w, h, year, place, marks, daysElapsed, colors, labels = true, labelColor, font }) {
  const night = hex(colors.night);
  const day = hex(colors.day);
  const days = Math.round((new Date(year + 1, 0, 1) - new Date(year, 0, 1)) / 864e5);
  const left = labels ? 30 : 0;
  const bottom = labels ? 20 : 0;
  const pw = w - left;
  const ph = h - bottom;
  const px = x + left;
  const colW = pw / days;
  const yOf = (hours) => y + (hours / 24) * ph;

  for (let d = 0; d < days; d++) {
    const date = new Date(year, 0, 1 + d);
    const sun = sunTimes(year, date.getMonth(), date.getDate(), place);
    const g = ctx.createLinearGradient(0, y, 0, y + ph);
    const f = 0.6 / 24; // twilight, about 35 minutes each side
    const stop = (pos, c) => g.addColorStop(Math.min(1, Math.max(0, pos)), rgb(c));
    if (sun.polar) {
      stop(0, sun.polar === 'day' ? day : night); stop(1, sun.polar === 'day' ? day : night);
    } else {
      const r = sun.rise / 24;
      const s = sun.set / 24;
      stop(0, night); stop(r - f, night); stop(r + f, day); stop(s - f, day); stop(s + f, night); stop(1, night);
    }
    ctx.fillStyle = g;
    ctx.fillRect(px + d * colW, y, colW + 0.6, ph);
  }

  if (daysElapsed < days) {
    ctx.fillStyle = colors.future;
    ctx.fillRect(px + daysElapsed * colW, y, pw - daysElapsed * colW, ph);
  }

  const size = Math.max(1.6, Math.min(3.2, colW * 1.25));
  for (const m of marks) {
    // a stable nudge inside the day's column so marks on one day don't stack in a line
    const j = ((m.t / 1000) % 997) / 997;
    ctx.fillStyle = m.dark ? colors.lamp : colors.ink;
    ctx.fillRect(px + (m.day + 0.15 + j * 0.7) * colW - size / 2, yOf(m.h) - size / 2, size, size);
  }

  if (!labels) return;
  ctx.fillStyle = labelColor;
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (const hr of [0, 6, 12, 18]) ctx.fillText(String(hr).padStart(2, '0'), x, yOf(hr) + (hr === 0 ? 7 : 0));
  ctx.textBaseline = 'alphabetic';
  const names = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  for (let mo = 0; mo < 12; mo++) {
    const d = Math.round((new Date(year, mo, 1) - new Date(year, 0, 1)) / 864e5);
    ctx.fillText(names[mo], px + d * colW, y + h - 4);
  }
}

export function renderYearCanvas(canvas, opts) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  drawYear(ctx, { x: 0, y: 0, w: rect.width, h: rect.height, ...opts });
}
