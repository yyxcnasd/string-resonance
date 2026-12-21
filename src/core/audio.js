/**
 * 克制型 Web Audio 五声音阶合成器（零外部依赖）
 */
import { store } from './state.js';

const PENTATONIC_HZ = [
  220, 247.5, 293.3, 330, 391.1, 440, 523.3, 587.3,
  659.3, 784, 880, 1046.5, 1174.7, 1318.5, 1568, 1760,
];

let audioCtx = null;

function ensureAudio() {
  if (!store.state.audioEnabled) return null;
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

export function playPluck(harmonicIdx, isSweet, combo = 0) {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, Math.floor(harmonicIdx) + (combo > 8 ? 2 : 0)));
  const freq = PENTATONIC_HZ[idx];

  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(isSweet ? 2600 : 1200, now);
  filter.frequency.exponentialRampToValueAtTime(isSweet ? 720 : 420, now + 0.36);
  filter.connect(ac.destination);

  const voices = isSweet
    ? [[freq, 0.10, 'triangle'], [freq * 1.5, 0.045, 'sine']]
    : [[freq, 0.06, 'sine']];

  for (const [f, peak, type] of voices) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (isSweet ? 0.42 : 0.26));
    osc.connect(gain);
    gain.connect(filter);
    osc.start(now);
    osc.stop(now + 0.45);
  }
}

export function playTick() {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(760, now + 0.035);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.028, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.06);
}

export function playChime(notes = [440, 554.37, 659.25]) {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  notes.forEach((f, i) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(f, now + i * 0.06);
    gain.gain.setValueAtTime(0.0001, now + i * 0.06);
    gain.gain.linearRampToValueAtTime(0.065, now + i * 0.06 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.48);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now + i * 0.06);
    osc.stop(now + i * 0.06 + 0.52);
  });
}

export const playWarpChord = () => playChime([220, 330, 440, 554.37, 659.25]);
export const playAnomalyPing = (caught = false) => playChime(caught ? [587.3, 880, 1174.7] : [880, 1318.5]);
