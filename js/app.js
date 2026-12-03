import { emptyData, ingestFiles, filesFromDrop } from './parse.js';
import { loadSample } from './sample.js';
import { computeStats, yearsIn } from './stats.js';
import { buildSlides, PALETTES } from './slides.js';
import { renderYearCanvas } from './plot.js';
import { shareOrSave } from './share.js';
import { guessPlace, PLACES } from './sun.js';

const $ = (sel, el = document) => el.querySelector(sel);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const state = { data: null, years: [], year: null, place: guessPlace(), stats: null, slides: [], index: 0 };

// ---------- Landing ----------

const statusEl = $('#status');
const setStatus = (msg, kind = '') => {
  statusEl.textContent = msg;
  statusEl.dataset.kind = kind;
};

async function handleFiles(files) {
  if (!files.length) return;
  const data = state.data && !state.data.sample ? state.data : emptyData();
  setStatus('Reading your files…', 'busy');
  try {
    await ingestFiles(data, files, (m) => setStatus(m + '…', 'busy'));
  } catch (e) {
    setStatus(e.message || 'Something went wrong reading that file.', 'error');
    return;
  }
  const years = yearsIn(data);
  if (!years.length) {
    setStatus("No messages found. Use the .zip from claude.ai's data export, its conversations.json, or Claude Code .jsonl logs.", 'error');
    return;
  }
  setStatus('');
  open(data);
}

function open(data, year) {
  state.data = data;
  state.years = yearsIn(data);
  state.year = year || state.years[0][0];
  rebuild();
  showStory(0);
}

$('#pick-file').addEventListener('click', () => $('#file-input').click());
$('#pick-folder').addEventListener('click', () => $('#folder-input').click());
$('#file-input').addEventListener('change', (e) => { handleFiles([...e.target.files]); e.target.value = ''; });
$('#folder-input').addEventListener('change', (e) => { handleFiles([...e.target.files]); e.target.value = ''; });
$('#try-sample').addEventListener('click', () => open(loadSample(emptyData())));

// Drop anywhere
const drop = $('#drop');
let dragDepth = 0;
addEventListener('dragenter', (e) => { if (!e.dataTransfer?.types?.includes('Files')) return; dragDepth++; drop.hidden = false; });
addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) drop.hidden = true; });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => {
  e.preventDefault();
  dragDepth = 0;
  drop.hidden = true;
  handleFiles(await filesFromDrop(e.dataTransfer));
});

// ---------- Story player ----------

const story = $('#story');
const frame = $('#frame');
const slidesEl = $('#slides');
const barsEl = $('#bars');
const pauseBtn = $('#pause');

const DURATION = { intro: 6000, top5: 8500, topics: 7500, busiest: 7500, night: 9500, code: 8000 };
let startedAt = 0;
let elapsed = 0;
let paused = false;
let raf = 0;

function rebuild() {
  state.stats = computeStats(state.data, state.year, state.place);
  state.slides = buildSlides(state.stats, state.data, state.years);
  barsEl.innerHTML = state.slides.map(() => '<span><i></i></span>').join('');
}

function showStory(i) {
  document.body.classList.add('story-open');
  story.hidden = false;
  go(i, true);
  frame.focus({ preventScroll: true });
}

function closeStory() {
  cancelAnimationFrame(raf);
  story.hidden = true;
  document.body.classList.remove('story-open');
  slidesEl.innerHTML = '';
  $('#pick-file').focus();
}

function go(i, instant = false) {
  i = Math.max(0, Math.min(state.slides.length - 1, i));
  const dir = i >= state.index ? 1 : -1;
  state.index = i;
  const def = state.slides[i];
  const pal = PALETTES[def.palette];

  const old = [...slidesEl.children];
  for (const o of old) {
    o.classList.add('leaving');
    o.style.setProperty('--dir', dir);
    setTimeout(() => o.remove(), instant ? 0 : 320);
  }

  const el = document.createElement('section');
  el.className = `slide slide-${def.id}`;
  el.setAttribute('aria-roledescription', 'slide');
  el.setAttribute('aria-label', `${i + 1} of ${state.slides.length}`);
  el.style.setProperty('--bg', pal.bg);
  el.style.setProperty('--ink', pal.ink);
  el.style.setProperty('--shape', pal.shape);
  el.style.setProperty('--dir', dir);
  el.innerHTML = def.html;
  // Big figures shrink with their digit count so 1,062,388 fits as well as 87
  for (const g of el.querySelectorAll('.giant')) {
    const len = g.textContent.trim().length;
    g.style.fontSize = `${Math.min(g.classList.contains('fit-sm') ? 28 : 31, 158 / Math.max(1, len))}cqw`;
  }
  slidesEl.appendChild(el);
  frame.style.setProperty('--frame-ink', pal.ink);
  story.style.setProperty('--stage-tint', pal.bg);

  requestAnimationFrame(() => {
    el.classList.add('in');
    if (def.plot) drawPlot(el);
    countUp(el);
  });

  [...barsEl.children].forEach((b, k) => b.firstChild.style.transform = `scaleX(${k < i ? 1 : 0})`);
  elapsed = 0;
  startedAt = performance.now();
  if (def.hold) setPaused(false, true);
  tick();
}

function drawPlot(el) {
  const canvas = $('canvas[data-plot]', el);
  if (!canvas) return;
  const s = state.stats;
  renderYearCanvas(canvas, {
    year: s.year, place: s.place, marks: s.marks, daysElapsed: s.daysElapsed,
    colors: { night: '#0d1430', day: '#cfdcea', lamp: '#ffd06b', ink: '#18203a', future: 'rgba(10,15,36,0.72)' },
    labelColor: 'rgba(255,240,210,0.66)', font: '500 11px Archivo, system-ui, sans-serif',
  });
}

function countUp(el) {
  for (const c of el.querySelectorAll('.count')) {
    const to = Number(c.dataset.to);
    if (reduced.matches || !Number.isFinite(to)) continue;
    const nf = new Intl.NumberFormat(undefined);
    const t0 = performance.now() + 250;
    const dur = 1100;
    const step = (now) => {
      const p = Math.min(1, Math.max(0, (now - t0) / dur));
      const e = 1 - Math.pow(1 - p, 4);
      c.textContent = nf.format(Math.round(to * e));
      if (p < 1 && c.isConnected) requestAnimationFrame(step);
    };
    c.textContent = '0';
    requestAnimationFrame(step);
  }
}

function tick() {
  cancelAnimationFrame(raf);
  const def = state.slides[state.index];
  const bar = barsEl.children[state.index]?.firstChild;
  const total = DURATION[def.id] || 6500;
  const loop = (now) => {
    const t = paused ? elapsed : elapsed + (now - startedAt);
    const p = def.hold ? 1 : Math.min(1, t / total);
    if (bar) bar.style.transform = `scaleX(${p})`;
    if (!def.hold && p >= 1) {
      if (state.index < state.slides.length - 1) { go(state.index + 1); return; }
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}

function setPaused(v, silent = false) {
  if (v === paused) return;
  const now = performance.now();
  if (v) elapsed += now - startedAt;
  else startedAt = now;
  paused = v;
  story.classList.toggle('paused', v);
  pauseBtn.setAttribute('aria-label', v ? 'Play' : 'Pause');
  pauseBtn.setAttribute('aria-pressed', String(v));
  if (!silent) frame.dataset.paused = v ? '1' : '';
}

// Press responds on the way down: the story freezes the instant you touch it.
// A short tap then moves; a long press just holds.
let press = null;
const interactive = (t) => t.closest('button, select, a, label, input, .no-tap');

frame.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || interactive(e.target)) return;
  press = { x: e.clientX, y: e.clientY, t: performance.now(), wasPaused: paused, id: e.pointerId };
  frame.setPointerCapture(e.pointerId);
  setPaused(true, true);
  press.timer = setTimeout(() => story.classList.add('holding'), 220);
});

frame.addEventListener('pointerup', (e) => {
  if (!press || e.pointerId !== press.id) return;
  clearTimeout(press.timer);
  story.classList.remove('holding');
  const held = performance.now() - press.t;
  const dx = e.clientX - press.x;
  const wasPaused = press.wasPaused;
  press = null;
  if (held < 260 || Math.abs(dx) > 40) {
    if (!wasPaused) setPaused(false, true);
    if (Math.abs(dx) > 40) go(state.index + (dx < 0 ? 1 : -1));
    else {
      const r = frame.getBoundingClientRect();
      go(state.index + (e.clientX - r.left < r.width * 0.3 ? -1 : 1));
    }
  } else if (!wasPaused) setPaused(false, true);
});

frame.addEventListener('pointercancel', () => {
  if (!press) return;
  clearTimeout(press.timer);
  story.classList.remove('holding');
  if (!press.wasPaused) setPaused(false, true);
  press = null;
});

$('#prev').addEventListener('click', () => go(state.index - 1));
$('#next').addEventListener('click', () => go(state.index + 1));
$('#close').addEventListener('click', closeStory);
pauseBtn.addEventListener('click', () => setPaused(!paused));

addEventListener('keydown', (e) => {
  if (story.hidden) return;
  if (e.target.closest('select')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); go(state.index + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); go(state.index - 1); }
  else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); setPaused(!paused); }
  else if (e.key === 'Escape') closeStory();
});

let hiddenPause = false;
document.addEventListener('visibilitychange', () => {
  if (story.hidden) return;
  if (document.hidden && !paused) { hiddenPause = true; setPaused(true, true); }
  else if (!document.hidden && hiddenPause) { hiddenPause = false; setPaused(false, true); }
});

slidesEl.addEventListener('change', (e) => {
  const a = e.target.dataset.action;
  if (a === 'year') {
    state.year = Number(e.target.value);
    rebuild();
    go(0, true);
  } else if (a === 'place') {
    state.place = PLACES.find((p) => p.id === e.target.value) || state.place;
    rebuild();
    go(state.slides.findIndex((s) => s.id === 'night'), true);
  }
});

slidesEl.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const a = btn.dataset.action;
  if (a === 'replay') go(0);
  else if (a === 'close') closeStory();
  else if (a === 'share') {
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = 'Making image…';
    try { await shareOrSave(state.stats); } finally { btn.disabled = false; btn.textContent = label; }
  }
});

addEventListener('resize', () => {
  if (story.hidden) return;
  const el = slidesEl.lastElementChild;
  if (el && state.slides[state.index].plot) drawPlot(el);
});

$('.hero-year').textContent = String(new Date().getFullYear());

if (location.hash === '#sample') open(loadSample(emptyData()));
