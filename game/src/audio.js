// Tiny WebAudio synth: soft plucks for selection, a thock for hits,
// a warm chord for victory. No files, no network, starts on first input.

let ctx = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain || 0.08, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.09, 'triangle', 0.05, 880); },
  move() { tone(330, 0.12, 'sine', 0.04, 440); },
  hit() { tone(180, 0.16, 'square', 0.07, 90); tone(520, 0.08, 'triangle', 0.05); },
  crit() { tone(220, 0.22, 'square', 0.09, 70); tone(990, 0.18, 'triangle', 0.07, 1320); },
  miss() { tone(900, 0.14, 'sine', 0.04, 500); },
  heal() { tone(523, 0.2, 'sine', 0.06); setTimeout(() => tone(784, 0.26, 'sine', 0.06), 90); },
  ability() { tone(440, 0.16, 'triangle', 0.07, 880); },
  fall() { tone(300, 0.4, 'sawtooth', 0.05, 60); },
  turn() { tone(392, 0.14, 'triangle', 0.06); setTimeout(() => tone(587, 0.2, 'triangle', 0.06), 110); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.08), i * 130)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.36, 'sine', 0.07), i * 160)); },
};
