// Sonidos sintetizados con Web Audio (sin archivos) y vibración.
let ctx;
let muted = (() => { try { return localStorage.getItem('basta.mute') === '1'; } catch { return false; } })();

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('basta.mute', muted ? '1' : '0'); } catch {}
  return muted;
}

function tone(freq, dur, { type = 'square', vol = 0.08, at = 0 } = {}) {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur);
}

const SOUNDS = {
  tick: () => tone(880, 0.06, { vol: 0.05 }),
  pick: () => { tone(520, 0.08); tone(780, 0.1, { at: 0.07 }); },
  turn: () => tone(660, 0.12, { type: 'triangle', vol: 0.1 }),
  buzz: () => tone(110, 0.5, { type: 'sawtooth', vol: 0.12 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.1, at: i * 0.12 })),
};

export function sfx(name) {
  if (muted) return;
  try { SOUNDS[name]?.(); } catch {}
}

export const buzz = (pattern) => navigator.vibrate?.(pattern);
