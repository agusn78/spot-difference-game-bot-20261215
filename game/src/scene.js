// Scene painter for The Brass Orrery.
//
// drawScene paints one 600x600 planetarium panel. It is called twice per
// frame with the same timestamp: once for the original (variant 0) and once
// for the altered copy (variant 1). Every animated element derives its pose
// from that shared timestamp, so the two panels can never drift apart — the
// only differences on screen are the deliberate ones from levels.js, each
// drawn by checking whether this panel is the altered one.

import { SCENE_SIZE, differenceOfKind } from './levels.js';

// Small deterministic PRNG so both panels scatter identical stars.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, x, y, r, stroke, width) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

// A four-point sparkle star, the house style for bright stars.
function sparkle(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}

function paintSky(ctx, level, t) {
  const p = level.palette;
  const sky = ctx.createLinearGradient(0, 0, 0, SCENE_SIZE);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(0.55, p.skyMid);
  sky.addColorStop(1, p.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SCENE_SIZE, SCENE_SIZE);

  // Nebula washes, fixed in place so they match panel to panel.
  for (const [x, y, r, color] of [
    [150, 150, 190, p.nebulaA], [470, 260, 210, p.nebulaB],
    [300, 500, 230, p.nebulaA], [520, 90, 130, p.nebulaA],
  ]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Star field: seeded, so identical in both panels; twinkle from t.
  const rand = mulberry32(level.seed);
  for (let i = 0; i < 190; i++) {
    const x = rand() * SCENE_SIZE;
    const y = rand() * 520;
    const r = 0.7 + rand() * 1.7;
    const phase = rand() * Math.PI * 2;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + phase);
    ctx.globalAlpha = 0.35 + 0.6 * tw;
    circle(ctx, x, y, r, i % 9 === 0 ? p.accent : '#ffffff');
  }
  ctx.globalAlpha = 1;
  const bright = mulberry32(level.seed + 77);
  for (let i = 0; i < 16; i++) {
    const x = 30 + bright() * 540;
    const y = 30 + bright() * 430;
    const phase = bright() * Math.PI * 2;
    sparkle(ctx, x, y, 7 + bright() * 6, '#fff6d8', 0.5 + 0.4 * Math.sin(t * 2.1 + phase));
  }
}

// Concentric brass orbit rings with tick marks and roman numerals.
function paintOrbits(ctx, level, t) {
  const p = level.palette;
  const { x: cx, y: cy } = level.sun;
  const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  ctx.save();
  ctx.translate(cx, cy);
  for (const [rx, ry, alpha] of [[118, 104, 0.85], [182, 160, 0.65], [252, 222, 0.5]]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, -0.12, 0, Math.PI * 2);
    ctx.strokeStyle = p.brass;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 7, ry - 7, -0.12, 0, Math.PI * 2);
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = p.brassLight;
  ctx.font = '600 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + t * 0.01;
    const x = Math.cos(a) * 252;
    const y = Math.sin(a) * 222;
    ctx.fillText(numerals[i], x, y);
    const tx = Math.cos(a) * 236;
    const ty = Math.sin(a) * 207;
    circle(ctx, tx, ty, 2.2, p.brassLight);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// The central sun: rotating rays, a serene face — or, altered, a crescent.
function paintSun(ctx, level, altered, t) {
  const p = level.palette;
  const { x, y } = level.sun;
  const changed = altered && differenceOfKind(level, 'sunFace');
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 118);
  glow.addColorStop(0, 'rgba(255,205,90,0.55)');
  glow.addColorStop(1, 'rgba(255,205,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-118, -118, 236, 236);
  // Rays, slowly turning; the altered sun turns the other way is too subtle,
  // so the face itself carries the difference (below).
  ctx.rotate(t * 0.03);
  ctx.fillStyle = changed ? '#f2d492' : p.brass;
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i / 12) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(-7, -46);
    ctx.lineTo(0, i % 2 ? -78 : -92);
    ctx.lineTo(7, -46);
    ctx.closePath();
    ctx.globalAlpha = i % 2 ? 0.75 : 1;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  const body = ctx.createRadialGradient(-14, -16, 6, 0, 0, 52);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.6, changed ? '#f6dfae' : '#f7bd4a');
  body.addColorStop(1, changed ? '#d9b877' : '#d98a26');
  circle(ctx, 0, 0, 50, body);
  ring(ctx, 0, 0, 50, p.brassDark, 3);
  ring(ctx, 0, 0, 42, 'rgba(138,95,29,0.55)', 1.5);
  ctx.strokeStyle = '#7a4d12';
  ctx.fillStyle = '#7a4d12';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (changed) {
    // Altered: wide awake eyes and an open round mouth.
    circle(ctx, -16, -8, 4.5, '#7a4d12');
    circle(ctx, 16, -8, 4.5, '#7a4d12');
    ctx.beginPath();
    ctx.arc(0, 14, 9, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Original: closed contented eyes and a gentle smile.
    for (const ex of [-16, 16]) {
      ctx.beginPath();
      ctx.arc(ex, -10, 8, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 6, 16, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  }
  circle(ctx, -27, 8, 6, 'rgba(232,120,70,0.45)');
  circle(ctx, 27, 8, 6, 'rgba(232,120,70,0.45)');
  ctx.restore();
}

// A shaded planet with optional bands, spot and ring.
function paintPlanet(ctx, x, y, r, colors, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (opts.ring) {
    ctx.beginPath();
    ctx.ellipse(0, 4, r * 1.85, r * 0.52, -0.28, Math.PI, Math.PI * 2);
    ctx.strokeStyle = opts.ringColor ?? '#e8cf96';
    ctx.lineWidth = r * 0.34;
    ctx.globalAlpha = 0.9;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const g = ctx.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.15, 0, 0, r * 1.05);
  g.addColorStop(0, colors[0]);
  g.addColorStop(0.65, colors[1]);
  g.addColorStop(1, colors[2]);
  circle(ctx, 0, 0, r, g);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  if (opts.bands) {
    ctx.fillStyle = opts.bandColor ?? 'rgba(255,255,255,0.28)';
    const n = opts.bands;
    for (let i = 0; i < n; i++) {
      const by = -r + ((i + 0.7) / (n + 0.4)) * r * 2;
      ctx.beginPath();
      ctx.ellipse(0, by, r * 1.02, r * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (opts.spot) circle(ctx, r * 0.34, r * 0.3, r * 0.24, opts.spot);
  if (opts.craters) {
    for (const [cx, cy, cr] of [[-0.3, -0.2, 0.18], [0.25, 0.35, 0.14], [0.4, -0.35, 0.11]]) {
      circle(ctx, cx * r, cy * r, cr * r, 'rgba(0,0,0,0.16)');
    }
  }
  // Night side shading.
  const shade = ctx.createLinearGradient(-r, 0, r, 0);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(4,6,24,0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  if (opts.ring) {
    ctx.beginPath();
    ctx.ellipse(0, 4, r * 1.85, r * 0.52, -0.28, 0, Math.PI);
    ctx.strokeStyle = opts.ringColor ?? '#e8cf96';
    ctx.lineWidth = r * 0.34;
    ctx.globalAlpha = 0.95;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// All the planets: three carry differences, the rest are shared decoration.
function paintPlanets(ctx, level, altered, t) {
  const bob = (phase) => Math.sin(t * 0.9 + phase) * 1.6;

  const ringed = differenceOfKind(level, 'ringedPlanet') ?? { x: 448, y: 196 };
  paintPlanet(ctx, ringed.x, ringed.y + bob(1), 30,
    ['#ffb59d', '#e2603f', '#8f2f1d'],
    { ring: !(altered && differenceOfKind(level, 'ringedPlanet')), ringColor: '#f0d9a0', bands: 2, bandColor: 'rgba(255,220,180,0.35)' });

  const moon = differenceOfKind(level, 'moon') ?? { x: 168, y: 208 };
  const tealX = moon.x + 42;
  const tealY = moon.y + 30 + bob(2.4);
  paintPlanet(ctx, tealX, tealY, 34, ['#a8f0e2', '#2fa8a0', '#14555e'], { bands: 3, bandColor: 'rgba(220,255,248,0.30)' });
  if (!(altered && differenceOfKind(level, 'moon'))) {
    paintPlanet(ctx, moon.x, moon.y + bob(3.1), 15, ['#ffffff', '#cfd6e8', '#7d87a8'], { craters: true });
  }

  const banded = differenceOfKind(level, 'bandedPlanet') ?? { x: 238, y: 462 };
  const extraBand = altered && differenceOfKind(level, 'bandedPlanet');
  paintPlanet(ctx, banded.x, banded.y + bob(4.2), 36,
    ['#d9b8ff', '#8a5fd6', '#452a7d'],
    { bands: extraBand ? 4 : 2, bandColor: 'rgba(255,235,255,0.38)', spot: 'rgba(255,190,230,0.55)' });

  // Shared small worlds, identical in both panels.
  paintPlanet(ctx, 392, 118 + bob(0.4), 17, ['#ffe9a8', '#e8b64c', '#96681f'], { craters: true });
  paintPlanet(ctx, 128, 352 + bob(5.3), 21, ['#b8e6ff', '#4a90d9', '#234a7d'], { bands: 2 });
  paintPlanet(ctx, 486, 398 + bob(2.9), 24, ['#ffc4d6', '#e26a92', '#7d2a4a'], { spot: 'rgba(255,255,255,0.5)' });
  paintPlanet(ctx, 332, 512 + bob(1.7), 15, ['#c8ffd8', '#4fbf7d', '#1f5e3d'], { bands: 2 });
}

// Comet with a streaming tail — or, altered, a bare little rock.
function paintComet(ctx, level, altered, t) {
  const d = differenceOfKind(level, 'comet') ?? { x: 478, y: 92 };
  const bare = altered && differenceOfKind(level, 'comet');
  ctx.save();
  ctx.translate(d.x, d.y);
  if (!bare) {
    for (let i = 0; i < 26; i++) {
      const f = i / 26;
      const tx = 14 + f * 108;
      const ty = -6 - f * 52 + Math.sin(t * 3 + i) * 2.5 * f;
      ctx.globalAlpha = 0.75 * (1 - f);
      circle(ctx, tx, ty, 9 * (1 - f) + 1.5, i % 3 ? '#aee6ff' : '#ffffff');
    }
    ctx.globalAlpha = 1;
  }
  const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 17);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.6, '#bfe9ff');
  g.addColorStop(1, '#5d94c4');
  circle(ctx, 0, 0, 15, g);
  circle(ctx, -4, 3, 4, 'rgba(70,110,160,0.5)');
  circle(ctx, 5, -4, 3, 'rgba(70,110,160,0.45)');
  sparkle(ctx, -14, -13, 9, '#ffffff', 0.65 + 0.3 * Math.sin(t * 4));
  ctx.restore();
}

// Hanging lantern on a chain, swaying gently; altered, its flame is out.
function paintLantern(ctx, level, altered, t) {
  const p = level.palette;
  const d = differenceOfKind(level, 'lantern') ?? { x: 78, y: 104 };
  const dark = altered && differenceOfKind(level, 'lantern');
  ctx.save();
  ctx.translate(d.x, 0);
  ctx.rotate(Math.sin(t * 1.1) * 0.035);
  ctx.strokeStyle = p.brassDark;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, d.y - 34);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(0, d.y);
  if (!dark) {
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 74);
    glow.addColorStop(0, 'rgba(255,190,80,0.65)');
    glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-74, -74, 148, 148);
  }
  ctx.fillStyle = p.brassDark;
  ctx.beginPath();
  ctx.moveTo(-19, -22);
  ctx.lineTo(0, -38);
  ctx.lineTo(19, -22);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-19, 20, 38, 7);
  const glass = ctx.createLinearGradient(0, -22, 0, 22);
  if (dark) {
    glass.addColorStop(0, '#33405e');
    glass.addColorStop(1, '#1c2742');
  } else {
    glass.addColorStop(0, '#fff0b8');
    glass.addColorStop(1, '#f59b2e');
  }
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-15, -22);
  ctx.lineTo(15, -22);
  ctx.lineTo(11, 20);
  ctx.lineTo(-11, 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = p.brassDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(0, 20);
  ctx.stroke();
  if (!dark) {
    const flicker = 1 + Math.sin(t * 9) * 0.12;
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.ellipse(0, 4, 5.5, 10 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  circle(ctx, 0, 33, 4.5, p.brass);
  ctx.restore();
}

// Heraldic banner on a pole; altered, its sigil swaps star for crescent.
function paintBanner(ctx, level, altered, t) {
  const d = differenceOfKind(level, 'banner');
  if (!d) return;
  const p = level.palette;
  const swapped = altered;
  const wave = Math.sin(t * 2.2) * 3;
  ctx.save();
  // The difference point is the sigil; the pole stands 24px to its left.
  ctx.translate(d.x - 24, d.y);
  ctx.fillStyle = p.brassDark;
  ctx.fillRect(-2.5, -86, 5, 172);
  circle(ctx, 0, -92, 6, p.brass);
  ctx.fillStyle = p.banner;
  ctx.beginPath();
  ctx.moveTo(3, -78);
  ctx.quadraticCurveTo(34, -72 + wave, 44, -58);
  ctx.lineTo(44, 34 + wave);
  ctx.lineTo(24, 18);
  ctx.lineTo(3, 34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = p.bannerTrim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.save();
  ctx.translate(24, -22 + wave * 0.5);
  if (swapped) {
    // Crescent: a gold disc with a banner-coloured disc bitten out of it.
    circle(ctx, 0, 0, 13, p.bannerTrim);
    circle(ctx, 6, -3, 11, p.banner);
  } else {
    sparkle(ctx, 0, 0, 16, p.bannerTrim, 1);
    circle(ctx, 0, 0, 3.5, p.banner);
  }
  ctx.restore();
  ctx.restore();
}

// A named constellation; altered, one extra star joins it.
function paintConstellation(ctx, level, altered, t) {
  const d = differenceOfKind(level, 'constellation') ?? { x: 118, y: 438 };
  const pts = [[-52, 18], [-26, -14], [2, 4], [28, -26], [54, -6]];
  const extra = [38, 30];
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.strokeStyle = 'rgba(190,225,255,0.75)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (altered && differenceOfKind(level, 'constellation')) ctx.lineTo(extra[0], extra[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  pts.forEach(([x, y], i) => {
    sparkle(ctx, x, y, 10, '#eaf6ff', 0.75 + 0.25 * Math.sin(t * 2.4 + i * 1.7));
    circle(ctx, x, y, 2.6, '#ffffff');
  });
  if (altered && differenceOfKind(level, 'constellation')) {
    sparkle(ctx, extra[0], extra[1], 12, '#ffe9a8', 0.95);
    circle(ctx, extra[0], extra[1], 3.2, '#ffffff');
  }
  ctx.restore();
}

// A toothed brass gear, turning slowly; altered, cast in copper instead.
function paintGear(ctx, level, altered, t) {
  const p = level.palette;
  // Default gear sits opposite the clock so the two never overlap.
  const clockDiff = differenceOfKind(level, 'clockHand');
  const d = differenceOfKind(level, 'gear') ??
    (clockDiff && clockDiff.x > 300 ? { x: 96, y: 512 } : { x: 508, y: 512 });
  const copper = altered && differenceOfKind(level, 'gear');
  const body = copper ? '#c96a45' : p.brass;
  const dark = copper ? '#7d3d24' : p.brassDark;
  const light = copper ? '#f0a37d' : p.brassLight;
  const drawGear = (x, y, r, teeth, angle, fill, edge) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const step = (Math.PI * 2) / teeth;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + step * 0.32) * r, Math.sin(a + step * 0.32) * r);
      ctx.lineTo(Math.cos(a + step * 0.5) * r * 0.82, Math.sin(a + step * 0.5) * r * 0.82);
      ctx.lineTo(Math.cos(a + step * 0.82) * r * 0.82, Math.sin(a + step * 0.82) * r * 0.82);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ring(ctx, 0, 0, r * 0.62, edge, 3);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      circle(ctx, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.13, 'rgba(10,12,30,0.55)');
    }
    circle(ctx, 0, 0, r * 0.2, light);
    ring(ctx, 0, 0, r * 0.2, edge, 2.5);
    ctx.restore();
  };
  drawGear(d.x, d.y, 46, 12, t * 0.12, body, dark);
  drawGear(d.x - 62, d.y + 34, 28, 10, -t * 0.19 + 0.4, p.brass, p.brassDark);
  drawGear(d.x + 40, d.y - 58, 22, 9, -t * 0.24, p.brass, p.brassDark);
}

// Astrolabe clock on a stand; altered, its hands point elsewhere.
function paintClock(ctx, level, altered, t) {
  const p = level.palette;
  // Default clock sits opposite the gear so the two never overlap.
  const gearDiff = differenceOfKind(level, 'gear');
  const d = differenceOfKind(level, 'clockHand') ??
    (gearDiff && gearDiff.x < 300 ? { x: 500, y: 528 } : { x: 104, y: 528 });
  const wrong = altered && differenceOfKind(level, 'clockHand');
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.fillStyle = p.brassDark;
  ctx.beginPath();
  ctx.moveTo(-8, 26);
  ctx.lineTo(8, 26);
  ctx.lineTo(20, 58);
  ctx.lineTo(-20, 58);
  ctx.closePath();
  ctx.fill();
  const face = ctx.createRadialGradient(-8, -10, 4, 0, 0, 38);
  face.addColorStop(0, '#fff6da');
  face.addColorStop(1, '#e3c98d');
  circle(ctx, 0, 0, 37, face);
  ring(ctx, 0, 0, 37, p.brassDark, 5);
  ring(ctx, 0, 0, 29, 'rgba(138,95,29,0.6)', 1.5);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circle(ctx, Math.cos(a) * 29, Math.sin(a) * 29, i % 3 ? 1.6 : 2.8, p.brassDark);
  }
  const hourA = wrong ? Math.PI * 0.72 : -Math.PI * 0.62;
  const minA = wrong ? -Math.PI * 0.08 : Math.PI * 0.28;
  ctx.strokeStyle = '#4a3410';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(hourA) * 18, Math.sin(hourA) * 18);
  ctx.stroke();
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(minA) * 27, Math.sin(minA) * 27);
  ctx.stroke();
  // Second hand sweeps identically in both panels.
  const secA = t * (Math.PI * 2 / 60) - Math.PI / 2;
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(secA) * 29, Math.sin(secA) * 29);
  ctx.stroke();
  circle(ctx, 0, 0, 4, p.brassDark);
  ctx.restore();
}

// Floorboards, a telescope, books and the arched window frame: shared set
// dressing that makes the room feel inhabited in both panels.
function paintRoom(ctx, level, t) {
  const p = level.palette;
  ctx.fillStyle = p.floor;
  ctx.fillRect(0, 548, SCENE_SIZE, 52);
  ctx.strokeStyle = p.floorLine;
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 75 - 30, 600);
    ctx.lineTo(i * 75 + 12, 548);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 548);
  ctx.lineTo(SCENE_SIZE, 548);
  ctx.strokeStyle = p.brass;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Rug under the orrery.
  ctx.beginPath();
  ctx.ellipse(300, 572, 170, 20, 0, 0, Math.PI * 2);
  ctx.fillStyle = p.banner;
  ctx.globalAlpha = 0.75;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.ellipse(300, 572, 140, 14, 0, 0, Math.PI * 2);
  ctx.strokeStyle = p.bannerTrim;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Telescope on a tripod, aimed at the comet side of the sky.
  ctx.save();
  ctx.translate(428, 520);
  ctx.strokeStyle = p.brassDark;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const dx of [-26, 0, 26]) {
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(dx, 52);
    ctx.stroke();
  }
  ctx.rotate(-0.62);
  const tube = ctx.createLinearGradient(0, -13, 0, 13);
  tube.addColorStop(0, p.brassLight);
  tube.addColorStop(0.5, p.brass);
  tube.addColorStop(1, p.brassDark);
  ctx.fillStyle = tube;
  ctx.beginPath();
  ctx.moveTo(-46, -9);
  ctx.lineTo(52, -14);
  ctx.lineTo(52, 14);
  ctx.lineTo(-46, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.brassDark;
  ctx.fillRect(44, -16, 10, 32);
  ctx.fillRect(-58, -6, 13, 12);
  circle(ctx, 49, 0, 8, '#bfe9ff');
  ctx.restore();

  // Stack of star atlases.
  const books = [['#7c2340', 64], ['#1d4e6e', 56], ['#2e6e4e', 48]];
  let by = 548;
  books.forEach(([color, w], i) => {
    by -= 15;
    ctx.fillStyle = color;
    ctx.fillRect(196 - w / 2 + (i % 2) * 5, by, w, 14);
    ctx.fillStyle = 'rgba(255,244,200,0.85)';
    ctx.fillRect(196 - w / 2 + (i % 2) * 5 + 5, by + 3, w - 12, 3);
    ctx.fillStyle = p.brassLight;
    ctx.fillRect(196 - w / 2 + (i % 2) * 5, by, 5, 14);
  });

  // Arched window frame with mullions and corner rosettes.
  ctx.strokeStyle = p.brassDark;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, SCENE_SIZE - 10, SCENE_SIZE - 10);
  ctx.strokeStyle = p.brass;
  ctx.lineWidth = 3;
  ctx.strokeRect(13, 13, SCENE_SIZE - 26, SCENE_SIZE - 26);
  ctx.beginPath();
  ctx.arc(300, 300, 284, Math.PI, Math.PI * 2);
  ctx.strokeStyle = 'rgba(217,164,65,0.35)';
  ctx.lineWidth = 5;
  ctx.stroke();
  for (const [x, y] of [[26, 26], [574, 26], [26, 574], [574, 574]]) {
    circle(ctx, x, y, 11, p.brass);
    sparkle(ctx, x, y, 8, p.brassDark, 1);
  }
  // Hanging star charms along the top rail.
  for (let i = 0; i < 7; i++) {
    const x = 90 + i * 70;
    const sway = Math.sin(t * 1.4 + i * 1.3) * 3;
    ctx.strokeStyle = 'rgba(217,164,65,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x + sway, 40);
    ctx.stroke();
    sparkle(ctx, x + sway, 47, 7, p.brassLight, 0.9);
  }
}

// Paint one panel. variant 0 is the original, variant 1 the altered copy;
// both must be given the same t so every animation stays in lockstep.
export function drawScene(ctx, level, variant, t) {
  const altered = variant === 1;
  paintSky(ctx, level, t);
  paintOrbits(ctx, level, t);
  paintConstellation(ctx, level, altered, t);
  paintComet(ctx, level, altered, t);
  paintPlanets(ctx, level, altered, t);
  paintSun(ctx, level, altered, t);
  paintBanner(ctx, level, altered, t);
  paintLantern(ctx, level, altered, t);
  paintRoom(ctx, level, t);
  paintGear(ctx, level, altered, t);
  paintClock(ctx, level, altered, t);
  // Soft vignette to seat the scene in its frame.
  const v = ctx.createRadialGradient(300, 290, 240, 300, 300, 460);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(2,3,12,0.38)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, SCENE_SIZE, SCENE_SIZE);
}
