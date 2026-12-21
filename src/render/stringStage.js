/**
 * 主弦室渲染器：极简单色激光干涉 / 磷光余晖驻波示波器
 * 平时保持克制静谧，仅在共振击中、泛音过载与异常波捕获瞬间释放锐利光效。
 */
import { MANIFOLD_SPECS } from '../data/config.js';
import { store } from '../core/state.js';
import {
  getEffectiveAlpha, getMaxResonance, getUnlockedBraneCount, isThreeGenResonance,
} from '../game/formulas.js';
import { isSweetWindow } from '../game/actions.js';
import { fx } from '../ui/effects.js';
import { drawTesseract } from './canvas.js';

const TRAIL_LEN = 5;
const trailHistory = []; // 保存近几帧波形做丝滑余晖拖尾

export function renderStringStage(stage, ctx, dtReal, t, pal) {
  const s = store.state;
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  if (w <= 0 || h <= 0) return;

  const omega = 2.4 / Math.pow(getEffectiveAlpha(), 0.35);
  fx.wavePhase += dtReal * omega;
  fx.waveAmp = Math.max(0.22, fx.waveAmp - dtReal * 0.42);
  fx.flash = Math.max(0, fx.flash - dtReal * 2.4);
  fx.shake = Math.max(0, fx.shake - dtReal * 13);

  const sweet = isSweetWindow();
  const od = s.odTimer > 0;
  const hot = od || sweet || fx.flash > 0.14;
  const activeCol = hot ? pal.accent : pal.ink;

  stage.classList.toggle('sweet', sweet || od);

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (fx.shake > 0.1 && !s.reduceMotion) {
    ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  }

  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w * 0.28, h * 0.39);
  const padX = 28;
  const spanX = w - padX * 2;

  // 1. 极克制的背景几何演化（低透明度纯细线，绝不抢主弦视觉）
  if (s.t1Unlocked) {
    ctx.save();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.75;
    ctx.globalAlpha = 0.11;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + t * 0.06;
      const on = i < s.smUnlocked.length;
      ctx.globalAlpha = on ? 0.38 : 0.08;
      ctx.strokeStyle = on ? pal.accent : pal.ink;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * R * 0.90, cy + Math.sin(ang) * R * 0.90);
      ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (s.t2Unlocked) {
    const u = getUnlockedBraneCount();
    ctx.save();
    ctx.lineWidth = 0.75;
    for (let i = 0; i < u; i++) {
      const bx = 42 + ((i + 1) / (u + 1)) * (w - 84);
      ctx.strokeStyle = s.braneAlloc[i] > 0 ? pal.ok : pal.ink;
      ctx.globalAlpha = s.braneAlloc[i] > 0 ? 0.16 : 0.06;
      ctx.beginPath(); ctx.moveTo(bx, 22); ctx.lineTo(bx, h - 22); ctx.stroke();
    }
    ctx.restore();
  }

  if (s.t3Unlocked && !s.t5Unlocked) {
    const n = MANIFOLD_SPECS[s.activeManifold]?.n || 5;
    ctx.save();
    ctx.strokeStyle = isThreeGenResonance() ? pal.accent : pal.ink;
    ctx.globalAlpha = isThreeGenResonance() ? 0.22 : 0.10;
    ctx.lineWidth = 0.75;
    for (let k = 0; k < n; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 36; i++) {
        const u = (i / 36) * Math.PI * 2;
        const ph = (2 * Math.PI * k) / n;
        const r1 = Math.pow(Math.abs(Math.cos(u)), 2 / n) * (Math.cos(u) >= 0 ? 1 : -1);
        const r2 = Math.pow(Math.abs(Math.sin(u)), 2 / n) * (Math.sin(u) >= 0 ? 1 : -1);
        const px = cx + R * 0.92 * (r1 * Math.cos(ph + t * 0.24) - r2 * Math.sin(ph - t * 0.18));
        const py = cy + R * 0.62 * (r1 * Math.sin(ph + t * 0.24) + r2 * Math.cos(ph + t * 0.14));
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  if (s.t4Unlocked) {
    ctx.save();
    ctx.strokeStyle = s.uBurstTimer > 0 ? pal.accent : pal.ink;
    ctx.globalAlpha = s.uBurstTimer > 0 ? 0.34 : 0.12;
    ctx.setLineDash([3, 6]);
    ctx.lineWidth = 0.85;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.22);
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.18, R * 0.48, 0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-t * 0.28);
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.18, R * 0.48, -0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  if (s.t5Unlocked) {
    drawTesseract(ctx, cx, cy, R * 0.66, t, s.mProtocols[1] ? pal.accent : pal.ink, s.mProtocols[1] ? 0.26 : 0.15);
  }

  // 2. 精密基线刻度（LIGO 式极细标尺）
  ctx.save();
  ctx.strokeStyle = pal.muted;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 0.75;
  ctx.beginPath(); ctx.moveTo(padX, cy); ctx.lineTo(padX + spanX, cy); ctx.stroke();
  for (let i = 1; i < 8; i++) {
    const tx = padX + (i / 8) * spanX;
    ctx.beginPath(); ctx.moveTo(tx, cy - 3); ctx.lineTo(tx, cy + 3); ctx.stroke();
  }
  ctx.restore();

  // 3. 中心极简相位环（精确预判 ×3 共振窗口）
  const phR = Math.min(h * 0.32, 66);
  const halfArc = Math.acos(0.72);
  ctx.save();
  ctx.strokeStyle = pal.muted;
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = 0.75;
  ctx.beginPath(); ctx.arc(cx, cy, phR, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = sweet || od ? 2.0 : 1.4;
  ctx.globalAlpha = sweet || od ? 0.85 : 0.38;
  ctx.beginPath(); ctx.arc(cx, cy, phR, -halfArc, halfArc); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, phR, Math.PI - halfArc, Math.PI + halfArc); ctx.stroke();

  const bx = cx + Math.cos(fx.wavePhase) * phR;
  const by = cy + Math.sin(fx.wavePhase) * phR;
  ctx.fillStyle = hot ? pal.accent : pal.ink;
  ctx.globalAlpha = 0.95;
  ctx.beginPath(); ctx.arc(bx, by, hot ? 3.2 : 2.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 4. 计算主驻波与磷光余晖轨迹
  const harmonics = Math.max(1, Math.min(8, Math.floor(s.resLevel) + 1));
  const baseAmp = h * 0.29 * fx.waveAmp * (od ? 1.15 : 1.0);
  const steps = 150;
  const curPts = [];
  const ghostPts = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = padX + u * spanX;
    let y1 = 0, y2 = 0;
    for (let k = 1; k <= harmonics; k++) {
      const env = (1 / Math.pow(k, 0.72)) * Math.sin(k * Math.PI * u);
      y1 += env * Math.cos(k * fx.wavePhase);
      y2 += env * Math.sin(k * fx.wavePhase);
    }
    curPts.push([x, cy - y1 * baseAmp]);
    ghostPts.push([x, cy - y2 * baseAmp * 0.68]);
  }

  trailHistory.unshift({ pts: curPts, accent: hot });
  if (trailHistory.length > TRAIL_LEN) trailHistory.pop();

  // 历史余晖拖尾（磷光衰减感）
  for (let tr = trailHistory.length - 1; tr >= 1; tr--) {
    const entry = trailHistory[tr];
    const fade = (1 - tr / TRAIL_LEN) * 0.20;
    ctx.save();
    ctx.strokeStyle = entry.accent ? pal.accent : pal.ink;
    ctx.globalAlpha = fade;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    entry.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.stroke();
    ctx.restore();
  }

  // 共轭相位虚波
  ctx.save();
  ctx.strokeStyle = activeCol;
  ctx.globalAlpha = od ? 0.36 : 0.16;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ghostPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.stroke();
  ctx.restore();

  // 极轻微的共振晕影（仅在共振瞬间出现，绝不常驻霓虹）
  if (fx.flash > 0.05 || od) {
    ctx.save();
    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = od ? 0.24 : fx.flash * 0.28;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    curPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.stroke();
    ctx.restore();
  }

  // 锐利主弦核心
  ctx.save();
  ctx.strokeStyle = activeCol;
  ctx.lineWidth = hot ? 1.85 : 1.4;
  ctx.beginPath();
  curPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.stroke();
  ctx.restore();

  // 谐波节点与弦端点
  ctx.save();
  ctx.fillStyle = activeCol;
  for (let n = 1; n < harmonics; n++) {
    ctx.globalAlpha = 0.52;
    ctx.beginPath(); ctx.arc(padX + (n / harmonics) * spanX, cy, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 0.95;
  ctx.beginPath(); ctx.arc(padX, cy, 2.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(padX + spanX, cy, 2.7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 5. 鼠标瞄准细线（只在悬停弦面时显现）
  if (fx.cursorX >= padX && fx.cursorX <= padX + spanX && fx.cursorY >= 0 && fx.cursorY <= h) {
    ctx.save();
    ctx.strokeStyle = activeCol;
    ctx.globalAlpha = 0.20;
    ctx.setLineDash([2, 4]);
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(fx.cursorX, 18); ctx.lineTo(fx.cursorX, h - 18); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.52;
    ctx.beginPath(); ctx.arc(fx.cursorX, cy, 4, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // 6. 扩束波纹
  for (let i = fx.ripples.length - 1; i >= 0; i--) {
    const rp = fx.ripples[i];
    rp.r += dtReal * (rp.double ? 150 : 115);
    rp.alpha -= dtReal * 1.45;
    if (rp.alpha <= 0) { fx.ripples.splice(i, 1); continue; }
    ctx.save();
    ctx.strokeStyle = rp.accent ? pal.accent : pal.ink;
    ctx.globalAlpha = Math.max(0, rp.alpha * 0.6);
    ctx.lineWidth = rp.accent ? 1.2 : 0.85;
    ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke();
    if (rp.double) {
      ctx.globalAlpha = Math.max(0, rp.alpha * 0.28);
      ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r * 0.58, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // 7. 极细十字火花
  for (let i = fx.sparks.length - 1; i >= 0; i--) {
    const sp = fx.sparks[i];
    sp.x += sp.vx * dtReal;
    sp.y += sp.vy * dtReal;
    sp.vx *= 1 - dtReal * 2.4;
    sp.vy *= 1 - dtReal * 2.4;
    sp.alpha -= dtReal / (sp.life || 0.5);
    if (sp.alpha <= 0) { fx.sparks.splice(i, 1); continue; }
    ctx.save();
    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = Math.max(0, sp.alpha * 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sp.x - 3, sp.y); ctx.lineTo(sp.x + 3, sp.y);
    ctx.moveTo(sp.x, sp.y - 3); ctx.lineTo(sp.x, sp.y + 3);
    ctx.stroke();
    ctx.restore();
  }

  // 8. 游离量子涨落奇点（极简菱标 + 倒计时弧）
  if (fx.anomaly) {
    const a = fx.anomaly;
    const pulse = 1 + 0.14 * Math.sin(t * 7);
    const r = 11 * pulse;
    const frac = Math.max(0, a.life / a.maxLife);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(0, 0, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); ctx.stroke();
    ctx.rotate(t * 1.4);
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(0, r); ctx.lineTo(-r, 0); ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.accent;
    ctx.fillText(window.matchMedia?.('(pointer: coarse)').matches ? '◇' : '◇ F', a.x, a.y - r - 9);
    ctx.restore();
  }

  // 9. 漂浮数值
  ctx.textAlign = 'center';
  ctx.font = '500 11.5px "JetBrains Mono", monospace';
  for (let i = fx.floaters.length - 1; i >= 0; i--) {
    const fl = fx.floaters[i];
    fl.y -= dtReal * 34;
    fl.alpha -= dtReal * 1.1;
    if (fl.alpha <= 0) { fx.floaters.splice(i, 1); continue; }
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fl.alpha));
    ctx.fillStyle = fl.accent ? pal.accent : pal.ink;
    ctx.fillText(fl.text, fl.x, fl.y);
    ctx.restore();
  }

  ctx.restore();

  // 更新舞台极简角标
  const era = s.t5Unlocked ? 'T5' : s.t4Unlocked ? 'T4' : s.t3Unlocked ? 'T3' : s.t2Unlocked ? 'T2' : s.t1Unlocked ? 'T1' : 'T0';
  const hEl = document.getElementById('hud-harmonic');
  if (hEl) hEl.textContent = `${era} · 谐波 ${Math.floor(s.resLevel)} / ${getMaxResonance()}`;
  const wEl = document.getElementById('hud-window');
  if (wEl) {
    if (od) { wEl.textContent = `泛音过载 ×4 · ${Math.ceil(s.odTimer)}s`; wEl.classList.add('hot'); }
    else if (s.phaseLockTimer > 0) { wEl.textContent = `锁相 ×3 · ${Math.ceil(s.phaseLockTimer)}s`; wEl.classList.add('hot'); }
    else if (sweet) { wEl.textContent = s.combo >= 2 ? `共振 ×3 · 连击 ${s.combo}` : '共振窗 ×3'; wEl.classList.add('hot'); }
    else { wEl.textContent = ''; wEl.classList.remove('hot'); }
  }
}
