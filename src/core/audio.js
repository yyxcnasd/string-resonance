/**
 * 高冲击力 Web Audio 合成引擎（五声音阶 + 瞬态拨击 + 低频冲击 + 转生和弦）
 * 保持零外部依赖，通过击打感包络与泛音分层放大“爽感”。
 */
import { store } from './state.js';

const PENTATONIC_HZ = [
  220, 247.5, 293.3, 330, 391.1, 440, 523.3, 587.3,
  659.3, 784, 880, 1046.5, 1174.7, 1318.5, 1568, 1760,
];

let audioCtx = null;
let noiseBuf = null;

function ensureAudio() {
  if (!store.state.audioEnabled) return null;
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
      const len = Math.floor(audioCtx.sampleRate * 0.25);
      noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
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
  const shift = combo >= 10 ? 3 : combo >= 5 ? 2 : combo >= 3 ? 1 : 0;
  const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, Math.floor(harmonicIdx) + shift));
  const freq = PENTATONIC_HZ[idx];

  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(isSweet ? 4200 : 1800, now);
  filter.frequency.exponentialRampToValueAtTime(isSweet ? 780 : 460, now + 0.42);
  filter.Q.setValueAtTime(isSweet ? 2.4 : 1.0, now);
  filter.connect(ac.destination);

  // 锐利拨弦泛音层
  const voices = isSweet
    ? [[freq, 0.13, 'sawtooth'], [freq * 1.5, 0.065, 'triangle'], [freq * 2, 0.04, 'sine']]
    : [[freq, 0.075, 'triangle'], [freq * 2, 0.02, 'sine']];

  for (const [f, peak, type] of voices) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f * (isSweet ? 1.015 : 1.004), now);
    osc.frequency.exponentialRampToValueAtTime(f, now + 0.032);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (isSweet ? 0.48 : 0.28));
    osc.connect(gain);
    gain.connect(filter);
    osc.start(now);
    osc.stop(now + 0.50);
  }

  // 共振命中时的清脆低频重击（Sub-kick punch）
  if (isSweet) {
    const sub = ac.createOscillator();
    const sg = ac.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(combo >= 5 ? 148 : 118, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(combo >= 5 ? 0.16 : 0.11, now + 0.006);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.20);
    sub.connect(sg);
    sg.connect(ac.destination);
    sub.start(now);
    sub.stop(now + 0.22);

    // 5 连击里程碑八度闪音
    if (combo > 0 && combo % 5 === 0) {
      playChime([freq * 2, freq * 3]);
    }
  }
}

export function playTick() {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(640, now);
  osc.frequency.exponentialRampToValueAtTime(1180, now + 0.045);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.048, now + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}

export function playChime(notes = [440, 554.37, 659.25]) {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;
  notes.forEach((f, i) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(f, now + i * 0.055);
    gain.gain.setValueAtTime(0.0001, now + i * 0.055);
    gain.gain.linearRampToValueAtTime(0.075, now + i * 0.055 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.52);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now + i * 0.055);
    osc.stop(now + i * 0.055 + 0.56);
  });
}

export function playWarpChord() {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime;

  // 深空低频冲击 + 气浪扫描
  const sub = ac.createOscillator();
  const sg = ac.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(135, now);
  sub.frequency.exponentialRampToValueAtTime(32, now + 0.55);
  sg.gain.setValueAtTime(0.0001, now);
  sg.gain.linearRampToValueAtTime(0.22, now + 0.012);
  sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
  sub.connect(sg);
  sg.connect(ac.destination);
  sub.start(now);
  sub.stop(now + 0.75);

  if (noiseBuf) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(280, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + 0.22);
    bp.Q.value = 1.6;
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.08, now + 0.03);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    src.connect(bp); bp.connect(ng); ng.connect(ac.destination);
    src.start(now);
  }

  playChime([220, 330, 440, 554.37, 659.25, 880]);
}

export const playAnomalyPing = (caught = false) =>
  playChime(caught ? [587.3, 880, 1174.7, 1760] : [880, 1318.5]);
