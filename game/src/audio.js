// Tiny WebAudio synth for The Brass Orrery: glassy chimes for finds, a soft
// wooden knock for mistakes, a harp gliss for victory. No audio files, so the
// game stays fully offline. The context is created on the first user gesture.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

// One bell-like note: sine fundamental plus a quiet octave shimmer.
function bell(freq, start, duration, gain) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + start;
  for (const [mult, level] of [[1, 1], [2, 0.35], [3.01, 0.12]]) {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq * mult;
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain * level, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }
}

const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];

// A find chimes higher as the combo grows.
export function playFind(combo) {
  const note = SCALE[Math.min(combo, SCALE.length - 1)];
  bell(note, 0, 0.7, 0.16);
  bell(note * 1.5, 0.07, 0.55, 0.08);
}

// A mistake is a low, dull knock — felt, not punishing.
export function playMistake() {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(160, t0);
  osc.frequency.exponentialRampToValueAtTime(82, t0 + 0.18);
  amp.gain.setValueAtTime(0.14, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + 0.25);
}

// Hint: a questioning two-note shimmer.
export function playHint() {
  bell(987.77, 0, 0.5, 0.1);
  bell(1318.51, 0.14, 0.65, 0.1);
}

// Victory glissando up the scale, then a warm chord.
export function playVictory() {
  SCALE.forEach((note, i) => bell(note, i * 0.09, 0.9, 0.12));
  bell(523.25, 0.95, 1.6, 0.12);
  bell(659.25, 0.95, 1.6, 0.1);
  bell(783.99, 0.95, 1.6, 0.1);
}

// Soft tick for buttons and level changes.
export function playTick() {
  bell(739.99, 0, 0.25, 0.06);
}
