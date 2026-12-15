// The Brass Orrery — a spot-the-difference game.
//
// Two near-identical planetarium panels sit side by side; the right one hides
// a handful of alterations. Click a difference on either panel (or move the
// brass cursor with the arrow keys and press Enter) to ring it on both. Find
// them all before mistakes and hints eat your score. Three observatories of
// rising subtlety, combo chimes, a cooldown hint, and a star-rated victory.

import { LEVELS, SCENE_SIZE } from './levels.js';
import { drawScene } from './scene.js';
import { playFind, playMistake, playHint, playVictory, playTick, setMuted, isMuted } from './audio.js';

const VIEW_W = 1280;
const VIEW_H = 720;
const PANEL = 552;
const PANEL_Y = 104;
const PANEL_X = [36, 692];
const SCALE = PANEL / SCENE_SIZE;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const state = {
  levelIndex: 0,
  found: new Set(),
  score: 0,
  combo: 0,
  bestCombo: 0,
  mistakes: 0,
  hintsLeft: 3,
  hintsUsed: 0,
  hintCooldownUntil: 0,
  hintTarget: -1,
  hintUntil: 0,
  elapsed: 0,
  mode: 'playing', // playing | paused | victory
  toast: '',
  toastUntil: 0,
  shake: 0,
  shakePanel: 0,
  particles: [],
  ripples: [],
  mouse: { x: -99, y: -99, panel: -1 },
  cursor: { panel: 0, x: 300, y: 300, active: false },
  buttons: [],
  startedAt: performance.now(),
};

function level() {
  return LEVELS[state.levelIndex];
}

function remaining() {
  return level().differences.length - state.found.size;
}

function announce(text) {
  statusEl.textContent = text;
}

function toast(text, seconds = 2.6) {
  state.toast = text;
  state.toastUntil = now() + seconds;
  announce(text);
}

// Game clock in seconds; screenshot modes freeze it for a stable render.
function now() {
  if (shotMode) return 12.34;
  return (performance.now() - state.startedAt) / 1000;
}

function startLevel(index) {
  state.levelIndex = index;
  state.found = new Set();
  state.score = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.mistakes = 0;
  state.hintsLeft = 3;
  state.hintsUsed = 0;
  state.hintCooldownUntil = 0;
  state.hintTarget = -1;
  state.elapsed = 0;
  state.mode = 'playing';
  state.particles = [];
  state.ripples = [];
  state.cursor = { panel: 0, x: 300, y: 300, active: false };
  toast(`${level().name} — ${level().tagline}`, 3.2);
}

// Scene-space point of a difference on a given panel, in view coordinates.
function panelPoint(panel, x, y) {
  return { x: PANEL_X[panel] + x * SCALE, y: PANEL_Y + y * SCALE };
}

function burst(panel, x, y, color) {
  const c = panelPoint(panel, x, y);
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 150;
    state.particles.push({
      x: c.x, y: c.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 40,
      life: 0.9, age: 0, color, r: 2 + Math.random() * 3,
    });
  }
  state.ripples.push({ panel, x, y, age: 0, color });
}

// A guess at scene coordinates (x, y) made on either panel.
function guess(panel, x, y) {
  if (state.mode !== 'playing') return;
  const diffs = level().differences;
  let best = -1;
  let bestDist = Infinity;
  diffs.forEach((d, i) => {
    if (state.found.has(i)) return;
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist < d.r && dist < bestDist) {
      best = i;
      bestDist = dist;
    }
  });
  if (best >= 0) {
    const d = diffs[best];
    state.found.add(best);
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const gained = 100 + (state.combo - 1) * 25;
    state.score += gained;
    if (state.hintTarget === best) state.hintTarget = -1;
    burst(0, d.x, d.y, '#ffd98f');
    burst(1, d.x, d.y, '#7df0e8');
    playFind(state.combo - 1);
    if (remaining() === 0) {
      winLevel();
    } else {
      toast(`Found! ${d.label}. +${gained} · ${remaining()} to go`, 2.8);
    }
  } else {
    state.mistakes += 1;
    state.combo = 0;
    state.score = Math.max(0, state.score - 40);
    state.elapsed += 5;
    state.shake = 1;
    state.shakePanel = panel;
    state.ripples.push({ panel, x, y, age: 0, color: '#ff7d6b', cross: true });
    playMistake();
    toast('Nothing differs there. −40 points, +5 seconds.', 2.2);
  }
}

function starRating() {
  let stars = 3;
  if (state.mistakes >= 2 || state.hintsUsed >= 1) stars = 2;
  if (state.mistakes >= 5 || state.hintsUsed >= 3) stars = 1;
  if (state.elapsed > level().par * 1.8 && stars > 1) stars -= 1;
  return stars;
}

function winLevel() {
  state.mode = 'victory';
  const timeBonus = Math.max(0, Math.round((level().par - state.elapsed) * 2));
  state.score += timeBonus;
  state.timeBonus = timeBonus;
  playVictory();
  announce(`Level complete. ${starRating()} stars. Score ${state.score}.`);
}

function useHint() {
  if (state.mode !== 'playing') return;
  const t = now();
  if (state.hintsLeft <= 0) {
    toast('No hints left in this observatory.', 2);
    return;
  }
  if (t < state.hintCooldownUntil) {
    toast(`The lens is recharging… ${Math.ceil(state.hintCooldownUntil - t)}s`, 1.6);
    return;
  }
  const open = level().differences.map((d, i) => i).filter((i) => !state.found.has(i));
  if (!open.length) return;
  state.hintTarget = open[Math.floor(Math.random() * open.length)];
  state.hintUntil = t + 2.8;
  state.hintCooldownUntil = t + 9;
  state.hintsLeft -= 1;
  state.hintsUsed += 1;
  state.score = Math.max(0, state.score - 75);
  playHint();
  toast('The lens glimmers over one difference… −75 points.', 2.4);
}

function togglePause() {
  if (state.mode === 'playing') state.mode = 'paused';
  else if (state.mode === 'paused') state.mode = 'playing';
  playTick();
}

// ---------- rendering ----------

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(str, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// A brass button; registers its click rectangle for the input handler.
function button(id, label, x, y, w, opts = {}) {
  const h = 38;
  const hovered = state.mouse.x >= x && state.mouse.x <= x + w &&
    state.mouse.y >= y && state.mouse.y <= y + h;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (opts.disabled) {
    grad.addColorStop(0, '#2a2f4a');
    grad.addColorStop(1, '#1b1f36');
  } else if (opts.active) {
    grad.addColorStop(0, '#f4cf7d');
    grad.addColorStop(1, '#c9973f');
  } else {
    grad.addColorStop(0, hovered ? '#3d4a7d' : '#2c3763');
    grad.addColorStop(1, hovered ? '#2c3763' : '#1d2547');
  }
  roundRect(x, y, w, h, 10);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = opts.active ? '#ffe9b0' : 'rgba(217,164,65,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, '600 16px Georgia, serif',
    opts.disabled ? '#7d84a8' : opts.active ? '#3a2a08' : '#f2e7c8', 'center');
  if (!opts.disabled) state.buttons.push({ id, x, y, w, h });
}

function drawHeader(t) {
  text('THE BRASS ORRERY', 36, 34, '700 27px Georgia, serif', '#f4cf7d');
  text('spot the difference', 38, 62, 'italic 16px Georgia, serif', '#9fb4e8');
  text(level().name, 352, 36, '600 19px Georgia, serif', '#e9e2c8');
  text(level().tagline, 352, 62, '14px Georgia, serif', '#8fa3d9');

  // Level tabs.
  LEVELS.forEach((lv, i) => {
    button(`level-${i}`, ['I', 'II', 'III'][i], 742 + i * 52, 22, 44,
      { active: i === state.levelIndex });
  });
  text('SCORE', 934, 26, '700 12px Georgia, serif', '#8fa3d9');
  text(String(state.score), 934, 52, '700 27px Georgia, serif', '#ffffff');
  text('TIME', 1042, 26, '700 12px Georgia, serif', '#8fa3d9');
  const overPar = state.elapsed > level().par;
  text(formatTime(state.elapsed), 1042, 52, '700 27px Georgia, serif',
    overPar ? '#ffb37d' : '#ffffff');
  text('COMBO', 1148, 26, '700 12px Georgia, serif', '#8fa3d9');
  const flame = state.combo >= 2 ? `×${state.combo} 🔥` : `×${state.combo}`;
  text(flame, 1148, 52, '700 27px Georgia, serif',
    state.combo >= 2 ? '#ffd98f' : '#ffffff');
  void t;
}

function drawPanel(panel, t) {
  const shakeX = state.shake > 0 && state.shakePanel === panel
    ? Math.sin(t * 70) * 5 * state.shake : 0;
  ctx.save();
  ctx.translate(PANEL_X[panel] + shakeX, PANEL_Y);
  // Drop shadow + brass frame.
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  roundRect(-6, -6, PANEL + 12, PANEL + 12, 14);
  ctx.fillStyle = '#8a5f1d';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  const frame = ctx.createLinearGradient(0, -6, PANEL, PANEL);
  frame.addColorStop(0, '#f4cf7d');
  frame.addColorStop(0.5, '#b9832f');
  frame.addColorStop(1, '#8a5f1d');
  roundRect(-6, -6, PANEL + 12, PANEL + 12, 14);
  ctx.strokeStyle = frame;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.save();
  roundRect(0, 0, PANEL, PANEL, 9);
  ctx.clip();
  ctx.scale(SCALE, SCALE);
  drawScene(ctx, level(), panel, t);
  ctx.restore();
  ctx.restore();

  // Panel caption.
  text(panel === 0 ? 'ORIGINAL' : 'ALTERED COPY',
    PANEL_X[panel] + PANEL / 2, PANEL_Y - 16,
    '700 13px Georgia, serif', panel === 0 ? '#9fb4e8' : '#ffb37d', 'center');
}

// Gold rings on every found difference, on both panels at once.
function drawMarkers(t) {
  level().differences.forEach((d, i) => {
    if (!state.found.has(i)) return;
    for (let panel = 0; panel < 2; panel++) {
      const c = panelPoint(panel, d.x, d.y);
      const r = Math.max(27, d.r * SCALE * 0.78);
      ctx.save();
      ctx.shadowColor = 'rgba(255,205,90,0.9)';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r + 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,240,190,0.85)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 6]);
      ctx.lineDashOffset = -t * 14;
      ctx.stroke();
      ctx.setLineDash([]);
      // Check badge at the ring's shoulder.
      const bx = c.x + r * 0.72;
      const by = c.y - r * 0.72;
      ctx.beginPath();
      ctx.arc(bx, by, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#2e9e5b';
      ctx.fill();
      ctx.strokeStyle = '#eafff0';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 5, by);
      ctx.lineTo(bx - 1.5, by + 4);
      ctx.lineTo(bx + 5.5, by - 4.5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }
  });

  // Hint: a pulsing lens ring over one unfound difference, both panels.
  if (state.hintTarget >= 0 && t < state.hintUntil) {
    const d = level().differences[state.hintTarget];
    for (let panel = 0; panel < 2; panel++) {
      const c = panelPoint(panel, d.x, d.y);
      const pulse = 1 + Math.sin(t * 7) * 0.14;
      ctx.save();
      ctx.shadowColor = 'rgba(125,240,232,0.95)';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 52 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = '#7df0e8';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c.x, c.y, 66 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(125,240,232,0.45)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }
}

// The centre medallion: how many differences remain, and found dots.
function drawMedallion(t) {
  const cx = VIEW_W / 2;
  const cy = PANEL_Y + PANEL / 2 - 46;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  const g = ctx.createRadialGradient(cx - 16, cy - 20, 8, cx, cy, 58);
  g.addColorStop(0, '#f7dc9a');
  g.addColorStop(0.65, '#d9a441');
  g.addColorStop(1, '#8a5f1d');
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.beginPath();
  ctx.arc(cx, cy, 47, 0, Math.PI * 2);
  ctx.fillStyle = '#101a3e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,207,125,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Rotating tick ring.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + t * 0.15;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 51.5, cy + Math.sin(a) * 51.5, 1.7, 0, Math.PI * 2);
    ctx.fillStyle = '#3a2a08';
    ctx.fill();
  }
  text(String(remaining()), cx, cy - 12, '700 46px Georgia, serif', '#ffd98f', 'center');
  text(remaining() === 1 ? 'DIFFERENCE LEFT' : 'DIFFERENCES LEFT',
    cx, cy + 22, '700 10.5px Georgia, serif', '#9fb4e8', 'center');
  ctx.restore();

  // Found dots under the medallion.
  const total = level().differences.length;
  const startY = cy + 80;
  for (let i = 0; i < total; i++) {
    const y = startY + i * 21;
    ctx.beginPath();
    ctx.arc(cx, y, 8, 0, Math.PI * 2);
    if (state.found.has(i)) {
      ctx.fillStyle = '#ffd23e';
      ctx.fill();
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(30,40,80,0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(159,180,232,0.7)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  text(`${state.found.size} / ${total} FOUND`, cx, startY + total * 21 + 6,
    '700 12px Georgia, serif', '#9fb4e8', 'center');
}

function drawBottomBar(t) {
  text('Click a difference on either panel · Arrows + Enter · H hint · P pause · R restart · M mute',
    36, 692, '15px Georgia, serif', '#8fa3d9');
  const cooldown = Math.max(0, Math.ceil(state.hintCooldownUntil - t));
  const hintLabel = state.hintsLeft <= 0
    ? '🔍 Hint · none left'
    : cooldown > 0
      ? `🔍 Hint · ${cooldown}s`
      : `🔍 Hint (H) · ${state.hintsLeft} left`;
  button('hint', hintLabel, 856, 672, 168, { disabled: state.hintsLeft <= 0 || cooldown > 0 });
  button('pause', state.mode === 'paused' ? '▶ Resume' : '⏸ Pause', 1036, 672, 104);
  button('restart', '↺ Restart', 1152, 672, 92);
}

function drawToast(t) {
  if (!state.toast || t > state.toastUntil) return;
  ctx.font = '600 18px Georgia, serif';
  const w = ctx.measureText(state.toast).width + 44;
  const x = (VIEW_W - w) / 2;
  const y = 616;
  roundRect(x, y, w, 42, 21);
  ctx.fillStyle = 'rgba(10,16,44,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,207,125,0.9)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  text(state.toast, VIEW_W / 2, y + 22, '600 18px Georgia, serif', '#ffeec2', 'center');
}

function drawCursorAndHover() {
  // Mouse magnifier ring inside a panel.
  if (state.mouse.panel >= 0 && state.mode === 'playing') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(state.mouse.x, state.mouse.y, 30, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(244,207,125,0.95)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(state.mouse.x, state.mouse.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#f4cf7d';
    ctx.fill();
    for (const [dx, dy] of [[0, -40], [0, 40], [-40, 0], [40, 0]]) {
      ctx.beginPath();
      ctx.moveTo(state.mouse.x + dx * 0.8, state.mouse.y + dy * 0.8);
      ctx.lineTo(state.mouse.x + dx, state.mouse.y + dy);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Keyboard cursor: a cyan reticle.
  if (state.cursor.active && state.mode === 'playing') {
    const c = panelPoint(state.cursor.panel, state.cursor.x, state.cursor.y);
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.x, c.y, 34, 0, Math.PI * 2);
    ctx.strokeStyle = '#7df0e8';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(c.x, c.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#7df0e8';
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(dt) {
  state.particles = state.particles.filter((p) => (p.age += dt) < p.life);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt;
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  state.ripples = state.ripples.filter((r) => (r.age += dt) < 0.65);
  for (const r of state.ripples) {
    const c = panelPoint(r.panel, r.x, r.y);
    const f = r.age / 0.65;
    ctx.save();
    ctx.globalAlpha = 1 - f;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 14 + f * 52, 0, Math.PI * 2);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 4 - f * 2.5;
    ctx.stroke();
    if (r.cross) {
      const s = 15;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c.x - s, c.y - s);
      ctx.lineTo(c.x + s, c.y + s);
      ctx.moveTo(c.x + s, c.y - s);
      ctx.lineTo(c.x - s, c.y + s);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawOverlay() {
  if (state.mode === 'playing') return;
  ctx.fillStyle = 'rgba(4,6,20,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 500;
  const h = state.mode === 'victory' ? 392 : 240;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  roundRect(x, y, w, h, 20);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#1c2a5e');
  g.addColorStop(1, '#101a3e');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#f4cf7d';
  ctx.lineWidth = 3;
  ctx.stroke();
  if (state.mode === 'paused') {
    text('⏸ PAUSED', VIEW_W / 2, y + 72, '700 40px Georgia, serif', '#ffd98f', 'center');
    text('The orrery holds its breath.', VIEW_W / 2, y + 118,
      'italic 18px Georgia, serif', '#c8d4f5', 'center');
    button('resume', '▶ Resume (P)', VIEW_W / 2 - 110, y + 152, 220);
    return;
  }
  // Victory.
  text('✦ OBSERVATORY RESTORED ✦', VIEW_W / 2, y + 52,
    '700 30px Georgia, serif', '#ffd98f', 'center');
  const stars = starRating();
  for (let i = 0; i < 3; i++) {
    text(i < stars ? '★' : '☆', VIEW_W / 2 + (i - 1) * 74, y + 112,
      '64px Georgia, serif', i < stars ? '#ffd23e' : '#4a5680', 'center');
  }
  const rows = [
    ['Time', `${formatTime(state.elapsed)}  (par ${formatTime(level().par)})`],
    ['Mistakes', String(state.mistakes)],
    ['Hints used', String(state.hintsUsed)],
    ['Best combo', `×${state.bestCombo}`],
    ['Time bonus', `+${state.timeBonus ?? 0}`],
    ['Final score', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 168 + i * 30;
    text(label, x + 90, ry, '17px Georgia, serif', '#9fb4e8');
    text(value, x + w - 90, ry, '700 18px Georgia, serif', '#ffffff', 'right');
  });
  const hasNext = state.levelIndex < LEVELS.length - 1;
  if (hasNext) button('next', 'Next observatory →', VIEW_W / 2 - 232, y + h - 62, 224, { active: true });
  button('again', '↺ Play again', hasNext ? VIEW_W / 2 + 8 : VIEW_W / 2 - 112,
    y + h - 62, 224);
}

function draw(t, dt) {
  state.buttons = [];
  const bg = ctx.createRadialGradient(640, 330, 120, 640, 380, 820);
  bg.addColorStop(0, '#16225a');
  bg.addColorStop(0.6, '#0b1338');
  bg.addColorStop(1, '#05081c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHeader(t);
  drawPanel(0, t);
  drawPanel(1, t);
  drawMarkers(t);
  drawMedallion(t);
  drawBottomBar(t);
  drawParticles(dt);
  drawCursorAndHover();
  drawToast(t);
  drawOverlay();
}

// ---------- input ----------

let viewScale = 1;
let viewOffsetX = 0;
let viewOffsetY = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  viewScale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  viewOffsetX = (canvas.width - VIEW_W * viewScale) / 2;
  viewOffsetY = (canvas.height - VIEW_H * viewScale) / 2;
}
window.addEventListener('resize', resize);
resize();

function toView(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - viewOffsetX) / viewScale, y: (py - viewOffsetY) / viewScale };
}

function panelAt(x, y) {
  for (let panel = 0; panel < 2; panel++) {
    if (x >= PANEL_X[panel] && x <= PANEL_X[panel] + PANEL &&
        y >= PANEL_Y && y <= PANEL_Y + PANEL) return panel;
  }
  return -1;
}

canvas.addEventListener('pointermove', (event) => {
  const p = toView(event);
  state.mouse = { x: p.x, y: p.y, panel: panelAt(p.x, p.y) };
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toView(event);
  state.mouse = { x: p.x, y: p.y, panel: panelAt(p.x, p.y) };
  for (const b of state.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      activate(b.id);
      return;
    }
  }
  const panel = panelAt(p.x, p.y);
  if (panel >= 0) {
    state.cursor.active = false;
    guess(panel, (p.x - PANEL_X[panel]) / SCALE, (p.y - PANEL_Y) / SCALE);
  }
});

function activate(id) {
  if (id === 'hint') useHint();
  else if (id === 'pause' || id === 'resume') togglePause();
  else if (id === 'restart' || id === 'again') { playTick(); startLevel(state.levelIndex); }
  else if (id === 'next') { playTick(); startLevel(Math.min(state.levelIndex + 1, LEVELS.length - 1)); }
  else if (id.startsWith('level-')) { playTick(); startLevel(Number(id.slice(6))); }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  const step = event.shiftKey ? 52 : 19;
  const move = (dx, dy) => {
    state.cursor.active = true;
    state.cursor.x = Math.max(12, Math.min(SCENE_SIZE - 12, state.cursor.x + dx));
    state.cursor.y = Math.max(12, Math.min(SCENE_SIZE - 12, state.cursor.y + dy));
    event.preventDefault();
  };
  if (key === 'arrowleft' || key === 'a') move(-step, 0);
  else if (key === 'arrowright' || key === 'd') move(step, 0);
  else if (key === 'arrowup' || key === 'w') move(0, -step);
  else if (key === 'arrowdown' || key === 's') move(0, step);
  else if (key === 'tab') {
    state.cursor.active = true;
    state.cursor.panel = 1 - state.cursor.panel;
    event.preventDefault();
  } else if (key === 'enter' || key === ' ') {
    if (state.mode === 'victory') activate(state.levelIndex < LEVELS.length - 1 ? 'next' : 'again');
    else if (state.mode === 'paused') togglePause();
    else {
      state.cursor.active = true;
      guess(state.cursor.panel, state.cursor.x, state.cursor.y);
    }
    event.preventDefault();
  } else if (key === 'h') useHint();
  else if (key === 'p' || key === 'escape') togglePause();
  else if (key === 'r') startLevel(state.levelIndex);
  else if (key === 'm') {
    setMuted(!isMuted());
    toast(isMuted() ? 'Sound off.' : 'Sound on.', 1.4);
  } else if (key >= '1' && key <= '3') startLevel(Number(key) - 1);
});

// ---------- screenshot presets ----------
// ?shot=cover|pristine|hint|victory renders a deterministic, representative
// moment of real gameplay (the clock is frozen in now()) for screenshots.
function applyShotPreset() {
  if (!shotMode) return;
  if (shotMode === 'cover') {
    startLevel(0);
    [0, 2, 4, 7].forEach((i) => state.found.add(i));
    state.score = 550;
    state.combo = 4;
    state.bestCombo = 4;
    state.elapsed = 74;
    state.toast = 'Found! The violet planet grew a band. +175 · 6 to go';
    state.toastUntil = now() + 99;
    state.mouse = { x: -99, y: -99, panel: -1 };
  } else if (shotMode === 'pristine') {
    startLevel(1);
    state.elapsed = 9;
    state.toast = '';
    state.toastUntil = 0;
  } else if (shotMode === 'hint') {
    startLevel(0);
    [0, 5].forEach((i) => state.found.add(i));
    state.score = 225;
    state.combo = 2;
    state.bestCombo = 2;
    state.elapsed = 96;
    state.hintsLeft = 2;
    state.hintsUsed = 1;
    state.hintTarget = 1;
    state.hintUntil = now() + 99;
    state.hintCooldownUntil = now() + 6;
    state.toast = 'The lens glimmers over one difference… −75 points.';
    state.toastUntil = now() + 99;
  } else if (shotMode === 'victory') {
    startLevel(0);
    level().differences.forEach((d, i) => state.found.add(i));
    state.score = 1625;
    state.combo = 10;
    state.bestCombo = 7;
    state.mistakes = 1;
    state.elapsed = 118;
    state.timeBonus = 64;
    state.mode = 'victory';
    state.toast = '';
    state.toastUntil = 0;
  }
}

// ---------- main loop ----------

let lastFrame = performance.now();
function frame() {
  const t = now();
  const dt = shotMode ? 0 : Math.min(0.05, (performance.now() - lastFrame) / 1000);
  lastFrame = performance.now();
  if (state.mode === 'playing' && !shotMode) state.elapsed += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.6);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05081c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(viewScale, 0, 0, viewScale, viewOffsetX, viewOffsetY);
  draw(t, dt);
  requestAnimationFrame(frame);
}

startLevel(0);
applyShotPreset();
requestAnimationFrame(frame);
