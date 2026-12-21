/**
 * 叙事日志、静默通知、跃迁光缝与瞬态视觉信号总线
 * 将游戏逻辑与 Canvas 解耦：actions 写入 fx，renderer 消费并衰减。
 */
import { store } from '../core/state.js';

export const logEntries = [];

export const fx = {
  wavePhase: 0,
  waveAmp: 0.28,
  flash: 0,
  flare: 0,
  hitstop: 0,
  shake: 0,
  cyAngle: 0,
  braneFlash: 0,
  dualFlash: 0,
  mShockwave: 0,
  ripples: [],
  sparks: [],
  streaks: [],
  pulses: [],
  floaters: [],
  anomaly: null,
  anomalyCooldown: 16,
  cursorX: -1,
  cursorY: -1,
};

export function addLog(html) {
  if (logEntries[0] === html) return;
  logEntries.unshift(html);
  if (logEntries.length > 6) logEntries.pop();
  const ul = document.getElementById('log-list');
  if (!ul) return;
  ul.innerHTML = logEntries.map((t) => `<li class="log-item">${t}</li>`).join('');
}

export function clearLogs() {
  logEntries.length = 0;
}

export function showToast(kicker, body) {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span class="toast-k">${kicker}</span>${body}`;
  stack.appendChild(el);
  while (stack.children.length > 3) stack.removeChild(stack.firstChild);
  setTimeout(() => el.remove(), 3300);
}

export function playWarp(en, zh) {
  if (store.state.reduceMotion) return;
  const ov = document.getElementById('warp-overlay');
  if (!ov) return;
  document.getElementById('warp-en').textContent = en;
  document.getElementById('warp-zh').textContent = zh;
  ov.classList.remove('play');
  void ov.offsetWidth;
  ov.classList.add('play');
}

export function flashRow(idx) {
  const row = document.getElementById(`gen-row-${idx}`);
  if (!row) return;
  row.classList.remove('flash');
  void row.offsetWidth;
  row.classList.add('flash');
}
