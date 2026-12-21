/**
 * 全视口极简线条瞬态特效层（pointer-events: none）
 * 用于：购买生成器时向弦室发射能量丝线、高连击边缘微脉、转生径向冲击波。
 * 平时完全透明静默，只在爽点瞬间点亮。
 */
import { store } from '../core/state.js';
import { getPalette } from './canvas.js';

const beams = [];
const screenWaves = [];

let canvas = null;
let ctx = null;

export function initFxOverlay() {
  canvas = document.getElementById('fx-overlay');
  if (!canvas) return;
  ctx = canvas.getContext('2d');
  resizeFxOverlay();
  window.addEventListener('resize', resizeFxOverlay);
}

export function resizeFxOverlay() {
  if (!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
  canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/** 从购买按钮射向弦室中心的细能量弧线 */
export function emitEnergyArc(fromEl, accent = false) {
  if (store.state.reduceMotion || !fromEl) return;
  const stage = document.getElementById('canvas-stage');
  if (!stage) return;
  const r1 = fromEl.getBoundingClientRect();
  const r2 = stage.getBoundingClientRect();
  if (r2.width <= 0 || r2.height <= 0) return;
  const sx = r1.left + r1.width * 0.5;
  const sy = r1.top + r1.height * 0.5;
  const ex = r2.left + r2.width * (0.25 + Math.random() * 0.5);
  const ey = r2.top + r2.height * 0.5;
  const side = Math.random() > 0.5 ? 1 : -1;
  beams.push({
    sx, sy, ex, ey,
    cx: (sx + ex) * 0.5 + side * (40 + Math.random() * 80),
    cy: (sy + ey) * 0.5 - 20 - Math.random() * 45,
    t: 0,
    dur: 0.34,
    accent,
  });
}

/** 触发全屏极细圆环冲击波（转生 / 过载 / 高连击） */
export function emitScreenWave(x, y, accent = true, heavy = false) {
  if (store.state.reduceMotion) return;
  screenWaves.push({
    x: x ?? window.innerWidth * 0.5,
    y: y ?? window.innerHeight * 0.35,
    r: 12,
    maxR: Math.hypot(window.innerWidth, window.innerHeight) * (heavy ? 0.95 : 0.45),
    alpha: heavy ? 0.72 : 0.38,
    heavy,
    accent,
  });
}

export function renderFxOverlay(dtReal) {
  if (!canvas || !ctx) return;
  if (beams.length === 0 && screenWaves.length === 0) {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    return;
  }
  const pal = getPalette();
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 能量弧线
  for (let i = beams.length - 1; i >= 0; i--) {
    const b = beams[i];
    b.t += dtReal / b.dur;
    if (b.t >= 1) { beams.splice(i, 1); continue; }
    const p = b.t;
    const head = Math.min(1, p * 1.45);
    const tail = Math.max(0, (p - 0.25) * 1.35);
    const col = b.accent ? pal.accent : pal.ink;

    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = (1 - p) * 0.85;
    ctx.beginPath();
    const steps = 18;
    for (let k = 0; k <= steps; k++) {
      const u = tail + ((head - tail) * k) / steps;
      const mu = 1 - u;
      const x = mu * mu * b.sx + 2 * mu * u * b.cx + u * u * b.ex;
      const y = mu * mu * b.sy + 2 * mu * u * b.cy + u * u * b.ey;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 弧头光点
    const mh = 1 - head;
    const hx = mh * mh * b.sx + 2 * mh * head * b.cx + head * head * b.ex;
    const hy = mh * mh * b.sy + 2 * mh * head * b.cy + head * head * b.ey;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(hx, hy, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // 全屏细环冲击波
  for (let i = screenWaves.length - 1; i >= 0; i--) {
    const sw = screenWaves[i];
    sw.r += (sw.heavy ? 1850 : 980) * dtReal;
    sw.alpha *= Math.pow(0.06, dtReal);
    if (sw.alpha <= 0.01 || sw.r >= sw.maxR) { screenWaves.splice(i, 1); continue; }
    ctx.strokeStyle = sw.accent ? pal.accent : pal.ink;
    ctx.globalAlpha = sw.alpha;
    ctx.lineWidth = sw.heavy ? 2.0 : 1.1;
    ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
    if (sw.heavy) {
      ctx.globalAlpha = sw.alpha * 0.42;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r * 0.86, 0, Math.PI * 2); ctx.stroke();
    }
  }

  ctx.restore();
}
