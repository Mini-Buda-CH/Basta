// Sonidos generados con Web Audio y vibración del celular.

let audio;

let muted = (() => {
  try {
    return localStorage.getItem('basta.mute') === '1';
  } catch {
    return false;
  }
})();

export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;

  try {
    localStorage.setItem('basta.mute', muted ? '1' : '0');
  } catch {}

  return muted;
}

function tone(frequency, duration, { type = 'square', volume = 0.08, delay = 0 } = {}) {
  audio ??= new (window.AudioContext || window.webkitAudioContext)();

  if (audio.state === 'suspended') {
    audio.resume();
  }

  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

const SOUNDS = {
  tick() {
    tone(880, 0.06, { volume: 0.05 });
  },

  pick() {
    tone(520, 0.08);
    tone(780, 0.1, { delay: 0.07 });
  },

  turn() {
    tone(660, 0.12, { type: 'triangle', volume: 0.1 });
  },

  buzz() {
    tone(110, 0.5, { type: 'sawtooth', volume: 0.12 });
  },

  win() {
    [523, 659, 784, 1047].forEach((frequency, index) => {
      tone(frequency, 0.18, { type: 'triangle', volume: 0.1, delay: index * 0.12 });
    });
  },
};

export function sfx(name) {
  if (muted) {
    return;
  }

  try {
    SOUNDS[name]?.();
  } catch {}
}

export function buzz(pattern) {
  navigator.vibrate?.(pattern);
}
