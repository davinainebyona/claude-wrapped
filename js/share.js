// The summary as a 1080 x 1920 image, sized for a story post.

import { drawYear } from './plot.js';
import { PALETTES, fmt } from './slides.js';

const W = 1080;
const H = 1920;

function fit(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

export async function makeShareImage(s) {
  await document.fonts.ready;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const p = PALETTES.orange;
  const display = (size) => `condensed 800 ${size}px "Archivo", system-ui, sans-serif`;
  const body = (size, weight = 500) => `${weight} ${size}px "Archivo", system-ui, sans-serif`;

  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);

  // Rings, echoing the intro slide
  ctx.strokeStyle = p.shape;
  ctx.lineWidth = 18;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(W - 40, 180, 120 + i * 70, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = p.ink;
  ctx.textBaseline = 'alphabetic';
  ctx.font = body(40, 600);
  ctx.fillText(`My ${s.year} with`, 80, 150);
  ctx.font = display(190);
  ctx.fillText('Claude', 72, 320);
  ctx.fillText('Wrapped', 72, 480);

  // The year plot as its own block
  const plotY = 560;
  const plotH = 440;
  const night = PALETTES.night;
  ctx.fillStyle = night.bg;
  ctx.fillRect(80, plotY, W - 160, plotH);
  drawYear(ctx, {
    x: 104, y: plotY + 24, w: W - 208, h: plotH - 48, year: s.year, place: s.place, marks: s.marks,
    daysElapsed: s.daysElapsed, labels: true, labelColor: 'rgba(243,240,234,0.7)', font: body(20),
    colors: { night: '#0f1628', day: '#d9dce2', lamp: '#f0915f', ink: '#16213d', future: 'rgba(15,22,40,0.7)' },
  });

  const colX = [80, 580];
  const listY = 1090;
  ctx.fillStyle = p.ink;
  ctx.font = body(30, 600);
  ctx.fillText('Top conversations', colX[0], listY);
  ctx.fillText('Top topics', colX[1], listY);
  ctx.font = body(38, 500);
  s.topConvs.slice(0, 5).forEach((cv, i) => ctx.fillText(fit(ctx, `${i + 1}  ${cv.title}`, 460), colX[0], listY + 70 + i * 58));
  (s.topics.length ? s.topics : [{ word: '—' }]).slice(0, 5).forEach((t, i) => ctx.fillText(fit(ctx, `${i + 1}  ${t.word}`, 420), colX[1], listY + 70 + i * 58));

  const statY = 1500;
  ctx.font = body(30, 600);
  ctx.fillText('Messages', colX[0], statY);
  ctx.fillText('After dark', colX[1], statY);
  ctx.font = display(120);
  ctx.fillText(fmt(s.total), colX[0], statY + 120);
  ctx.fillText(`${Math.round(s.afterDarkShare * 100)}%`, colX[1], statY + 120);

  ctx.font = body(30, 600);
  ctx.fillText('Personality', colX[0], statY + 200);
  ctx.font = display(76);
  ctx.fillText(fit(ctx, s.personality.name, W - 160), colX[0], statY + 280);

  ctx.globalAlpha = 0.75;
  ctx.font = body(24, 500);
  ctx.fillText('Claude Wrapped · an unofficial fan project, made from my own data export', 80, H - 50);
  ctx.globalAlpha = 1;

  return new Promise((res) => c.toBlob(res, 'image/png'));
}

export async function shareOrSave(s) {
  const blob = await makeShareImage(s);
  const file = new File([blob], `claude-wrapped-${s.year}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], title: `My ${s.year} with Claude` }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
