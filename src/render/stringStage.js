/**
 * 主弦室渲染器：极简单色激光干涉 + 爆裂爽感物理驻波
 * 核心升级：
 * - 白炽核心叠加发光（additive 'lighter'）
 * - 行波脉冲沿弦面真实往返反射（点击位置即波源！）
 * - 极细垂直频谱针（FFT-like 谐波能量柱）
 * - 高速拉伸火花针 + 径向速度线 + 瞬态色差分裂环 + 水平光针耀斑
 */
import { MANIFOLD_SPECS } from '../data/config.js';
import { store } from '../core/state.js';
import {
  getEffectiveAlpha, getMaxResonance, getUnlockedBraneCount, isThreeGenResonance,
} from '../game/formulas.js';
import { isSweetWindow } from '../game/actions.js';
import { fx } from '../ui/effects.js';
import { drawTesseract, clearCanvas } from './canvas.js';

const TRAIL_LEN = 7;
const trailHistory = [];
const specLevels = new Float32Array(28);
const CANVAS_FONT_FAMILY = '"Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", -apple-system, sans-serif';

export function renderStringStage(stage, ctx, dtReal, t, pal) {
  const s = store.state;
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  if (w <= 0 || h <= 0) return;

  // Hitstop 微微顿帧带来刀锋般的打击感
  if (fx.hitstop > 0) {
    fx.hitstop = Math.max(0, fx.hitstop - dtReal);
    dtReal *= 0.14;
  }

  const omega = 2.5 / Math.pow(getEffectiveAlpha(), 0.35);
  fx.wavePhase += dtReal * omega;
  fx.waveAmp = Math.max(0.24, fx.waveAmp - dtReal * 0.44);
  fx.flash = Math.max(0, fx.flash - dtReal * 2.5);
  fx.flare = Math.max(0, fx.flare - dtReal * 3.8);
  fx.shake = Math.max(0, fx.shake - dtReal * 18);

  const sweet = isSweetWindow();
  const od = s.odTimer > 0;
  const hot = od || sweet || fx.flash > 0.14;
  const activeCol = hot ? pal.accent : pal.ink;
  const isDark = s.theme !== 'light';

  stage.classList.toggle('sweet', sweet || od);

  clearCanvas(ctx);
  ctx.save();
  if (fx.shake > 0.08 && !s.reduceMotion) {
    ctx.translate((Math.random() - 0.5) * fx.shake * 1.4, (Math.random() - 0.5) * fx.shake * 1.4);
  }

  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w * 0.28, h * 0.39);
  const padX = 24;
  const spanX = w - padX * 2;
  const harmonics = Math.max(1, Math.min(8, Math.floor(s.resLevel) + 1));

  // 1. 瞬态中心光脉冲（仅在击中/过载时炸开，静默时保持纯粹黑底）
  if (fx.flash > 0.03 || od) {
    const rad = Math.max(w, h) * 0.48;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    const alpha = Math.min(0.22, (od ? 0.11 : 0) + fx.flash * 0.16);
    g.addColorStop(0, isDark ? `rgba(226,168,86,${alpha})` : `rgba(162,96,18,${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // 2. 极克制的背景几何演化（随纪元无缝叠加）
  if (s.t1Unlocked) {
    ctx.save();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = 0.12;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + t * 0.08;
      const on = i < s.smUnlocked.length;
      ctx.globalAlpha = on ? 0.48 : 0.08;
      ctx.strokeStyle = on ? pal.accent : pal.ink;
      ctx.lineWidth = on ? 1.5 : 0.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * R * 0.88, cy + Math.sin(ang) * R * 0.88);
      ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (s.t2Unlocked) {
    const u = getUnlockedBraneCount();
    ctx.save();
    ctx.lineWidth = 0.8;
    for (let i = 0; i < u; i++) {
      const bx = 42 + ((i + 1) / (u + 1)) * (w - 84);
      ctx.strokeStyle = s.braneAlloc[i] > 0 ? pal.ok : pal.ink;
      ctx.globalAlpha = s.braneAlloc[i] > 0 ? 0.22 : 0.07;
      ctx.beginPath(); ctx.moveTo(bx, 18); ctx.lineTo(bx, h - 18); ctx.stroke();
    }
    ctx.restore();
  }
  if (s.t3Unlocked && !s.t5Unlocked) {
    const n = MANIFOLD_SPECS[s.activeManifold]?.n || 5;
    ctx.save();
    ctx.strokeStyle = isThreeGenResonance() ? pal.accent : pal.ink;
    ctx.globalAlpha = isThreeGenResonance() ? 0.28 : 0.12;
    ctx.lineWidth = 0.8;
    for (let k = 0; k < n; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 36; i++) {
        const u = (i / 36) * Math.PI * 2, ph = (2 * Math.PI * k) / n;
        const r1 = Math.pow(Math.abs(Math.cos(u)), 2 / n) * (Math.cos(u) >= 0 ? 1 : -1);
        const r2 = Math.pow(Math.abs(Math.sin(u)), 2 / n) * (Math.sin(u) >= 0 ? 1 : -1);
        const px = cx + R * 0.92 * (r1 * Math.cos(ph + t * 0.26) - r2 * Math.sin(ph - t * 0.2));
        const py = cy + R * 0.62 * (r1 * Math.sin(ph + t * 0.26) + r2 * Math.cos(ph + t * 0.15));
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (s.t4Unlocked) {
    ctx.save();
    ctx.strokeStyle = s.uBurstTimer > 0 ? pal.accent : pal.ink;
    ctx.globalAlpha = s.uBurstTimer > 0 ? 0.40 : 0.14;
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 0.9;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.24);
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.18, R * 0.48, 0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-t * 0.30);
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.18, R * 0.48, -0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  if (s.t5Unlocked) {
    drawTesseract(ctx, cx, cy, R * 0.66, t, s.mProtocols[1] ? pal.accent : pal.ink, s.mProtocols[1] ? 0.32 : 0.18);
  }

  // 3. 极细垂直频谱针（沿基线律动，极简精密示波器灵魂！）
  ctx.save();
  const nBars = specLevels.length;
  for (let i = 0; i < nBars; i++) {
    const u = (i + 0.5) / nBars;
    const dist = Math.sin(Math.PI * u);
    const target = (0.06 + fx.flash * 0.82 + (od ? 0.42 : 0) + (fx.waveAmp - 0.22) * 0.65)
      * dist * (0.45 + 0.55 * Math.abs(Math.sin(t * 6.5 + i * 0.92 + fx.wavePhase * 1.4)));
    specLevels[i] += (target - specLevels[i]) * Math.min(1, dtReal * 14);
    const bh = Math.max(2, specLevels[i] * h * 0.24);
    const bx = padX + u * spanX;
    ctx.strokeStyle = hot ? pal.accent : pal.muted;
    ctx.globalAlpha = hot ? 0.30 : 0.22;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(bx, cy - bh); ctx.lineTo(bx, cy + bh); ctx.stroke();
  }
  ctx.restore();

  // 基线刻度
  ctx.save();
  ctx.strokeStyle = pal.muted;
  ctx.globalAlpha = 0.48;
  ctx.lineWidth = 0.75;
  ctx.beginPath(); ctx.moveTo(padX, cy); ctx.lineTo(padX + spanX, cy); ctx.stroke();
  ctx.restore();

  // 4. 中心精密相位环（高连击时外圈加速并浮现刻度脉冲）
  const phR = Math.min(h * 0.32, 68) + fx.flash * 4;
  const halfArc = Math.acos(0.72);
  ctx.save();
  ctx.strokeStyle = pal.muted;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(cx, cy, phR, 0, Math.PI * 2); ctx.stroke();

  if (s.combo >= 2 || od) {
    const ticks = Math.min(24, 6 + s.combo * 2);
    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = Math.min(0.65, 0.2 + s.combo * 0.05);
    ctx.lineWidth = 1;
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2 + t * 0.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (phR + 5), cy + Math.sin(a) * (phR + 5));
      ctx.lineTo(cx + Math.cos(a) * (phR + 9 + fx.flash * 4), cy + Math.sin(a) * (phR + 9 + fx.flash * 4));
      ctx.stroke();
    }
  }

  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = sweet || od ? 2.4 : 1.5;
  ctx.globalAlpha = sweet || od ? 0.95 : 0.42;
  ctx.beginPath(); ctx.arc(cx, cy, phR, -halfArc, halfArc); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, phR, Math.PI - halfArc, Math.PI + halfArc); ctx.stroke();

  const bx = cx + Math.cos(fx.wavePhase) * phR;
  const by = cy + Math.sin(fx.wavePhase) * phR;
  ctx.fillStyle = hot ? '#FFFFFF' : pal.ink;
  ctx.beginPath(); ctx.arc(bx, by, hot ? 3.8 : 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 5. 更新行波脉冲（真实弹射到两端反射！）
  for (let i = fx.pulses.length - 1; i >= 0; i--) {
    const p = fx.pulses[i];
    p.u += p.dir * p.speed * dtReal;
    p.amp *= Math.pow(0.09, dtReal);
    if (p.u <= 0) { p.u = 0; p.dir = 1; p.bounces--; }
    if (p.u >= 1) { p.u = 1; p.dir = -1; p.bounces--; }
    if (p.bounces < 0 || p.amp < 0.03) fx.pulses.splice(i, 1);
  }

  // 6. 计算高张力多谐波主驻波 + 3 条流动丝带副波
  const baseAmp = h * 0.30 * fx.waveAmp * (od ? 1.2 : 1.0);
  const steps = 160;
  const curPts = [];
  const ghostPts = [];
  const silkPts = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = padX + u * spanX;
    let y1 = 0, y2 = 0, y3 = 0;
    for (let k = 1; k <= harmonics; k++) {
      const env = (1 / Math.pow(k, 0.7)) * Math.sin(k * Math.PI * u);
      y1 += env * Math.cos(k * fx.wavePhase);
      y2 += env * Math.sin(k * fx.wavePhase);
      y3 += env * Math.cos(k * fx.wavePhase + 0.9);
    }
    // 叠加局部拨弦行波脉冲
    let pulseSum = 0;
    for (const p of fx.pulses) {
      const d = u - p.u;
      pulseSum += p.amp * Math.exp(-d * d / 0.0028) * Math.sin(Math.PI * u);
    }
    curPts.push([x, cy - (y1 * baseAmp + pulseSum * h * 0.36)]);
    ghostPts.push([x, cy - y2 * baseAmp * 0.70]);
    silkPts.push([x, cy - y3 * baseAmp * 0.48]);
  }

  trailHistory.unshift({ pts: curPts, accent: hot });
  if (trailHistory.length > TRAIL_LEN) trailHistory.pop();

  ctx.save();
  if (isDark) ctx.globalCompositeOperation = 'lighter';

  // 磷光余晖拖尾
  for (let tr = trailHistory.length - 1; tr >= 1; tr--) {
    const entry = trailHistory[tr];
    const fade = (1 - tr / TRAIL_LEN) * (hot ? 0.30 : 0.18);
    ctx.strokeStyle = entry.accent ? pal.accent : pal.ink;
    ctx.globalAlpha = fade;
    ctx.lineWidth = tr === 1 ? 1.4 : 0.9;
    ctx.beginPath();
    entry.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.stroke();
  }

  // 共轭虚波与副谐波丝带
  ctx.strokeStyle = activeCol;
  ctx.globalAlpha = od ? 0.42 : 0.18;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ghostPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.stroke();

  if (harmonics >= 2 || od || fx.flash > 0.1) {
    ctx.globalAlpha = od ? 0.28 : 0.12;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    silkPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.stroke();
  }

  // 瞬态激光外晕（additive 叠出电影白炽感）
  if (isDark) {
    ctx.strokeStyle = activeCol;
    ctx.globalAlpha = hot ? 0.34 : 0.16;
    ctx.lineWidth = hot ? 8 : 5;
    ctx.beginPath();
    curPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.stroke();
    ctx.globalAlpha = hot ? 0.55 : 0.28;
    ctx.lineWidth = hot ? 3.4 : 2.4;
    ctx.stroke();
  }

  // 白炽锐利核心线
  ctx.globalAlpha = 1;
  ctx.strokeStyle = isDark ? (hot ? '#FFFDF5' : pal.ink) : activeCol;
  ctx.lineWidth = hot ? 1.8 : 1.45;
  ctx.beginPath();
  curPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.stroke();

  // 瞬态横向变形光针耀斑（Anamorphic Laser Flare，击中共振瞬间爆闪）
  if (fx.flare > 0.04) {
    const fy = cy;
    const fx0 = cx - spanX * 0.52 * fx.flare;
    const fx1 = cx + spanX * 0.52 * fx.flare;
    const fg = ctx.createLinearGradient(fx0, fy, fx1, fy);
    fg.addColorStop(0, 'rgba(226,168,86,0)');
    fg.addColorStop(0.5, isDark ? `rgba(255,248,220,${fx.flare * 0.85})` : `rgba(162,96,18,${fx.flare * 0.65})`);
    fg.addColorStop(1, 'rgba(226,168,86,0)');
    ctx.strokeStyle = fg;
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(fx0, fy); ctx.lineTo(fx1, fy); ctx.stroke();
  }

  // 7. 径向速度线（高连击 / 共振击中爆发）
  for (let i = fx.streaks.length - 1; i >= 0; i--) {
    const st = fx.streaks[i];
    st.r += st.speed * dtReal;
    st.alpha -= dtReal * 2.8;
    if (st.alpha <= 0) { fx.streaks.splice(i, 1); continue; }
    const x0 = st.x + Math.cos(st.ang) * st.r;
    const y0 = st.y + Math.sin(st.ang) * st.r;
    const x1 = x0 + Math.cos(st.ang) * st.len;
    const y1 = y0 + Math.sin(st.ang) * st.len;
    ctx.strokeStyle = st.accent ? pal.accent : pal.ink;
    ctx.globalAlpha = Math.max(0, st.alpha);
    ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }

  // 8. 扩束双层冲击波纹（含极克制的瞬态色差分裂环）
  for (let i = fx.ripples.length - 1; i >= 0; i--) {
    const rp = fx.ripples[i];
    rp.r += dtReal * (rp.double ? 210 : 140);
    rp.alpha -= dtReal * 1.55;
    if (rp.alpha <= 0) { fx.ripples.splice(i, 1); continue; }
    ctx.strokeStyle = rp.accent ? pal.accent : pal.ink;
    ctx.globalAlpha = Math.max(0, rp.alpha * 0.78);
    ctx.lineWidth = rp.accent ? 1.5 : 0.9;
    ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke();
    if (rp.double) {
      ctx.strokeStyle = pal.ink;
      ctx.globalAlpha = Math.max(0, rp.alpha * 0.42);
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(rp.x + 2, rp.y, rp.r * 0.66, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // 9. 高速拉伸火花针
  for (let i = fx.sparks.length - 1; i >= 0; i--) {
    const sp = fx.sparks[i];
    const px = sp.x, py = sp.y;
    sp.x += sp.vx * dtReal;
    sp.y += sp.vy * dtReal;
    sp.vx *= Math.pow(0.08, dtReal);
    sp.vy *= Math.pow(0.08, dtReal);
    sp.alpha -= dtReal / (sp.life || 0.55);
    if (sp.alpha <= 0) { fx.sparks.splice(i, 1); continue; }
    ctx.strokeStyle = sp.white ? '#FFFFFF' : pal.accent;
    ctx.globalAlpha = Math.max(0, sp.alpha * 0.95);
    ctx.lineWidth = sp.white ? 1.4 : 1.1;
    ctx.beginPath();
    ctx.moveTo(px - sp.vx * 0.032, py - sp.vy * 0.032);
    ctx.lineTo(sp.x, sp.y);
    ctx.stroke();
  }

  // 谐波节点与两端点
  ctx.fillStyle = isDark ? (hot ? '#FFFDF5' : pal.ink) : activeCol;
  for (let n = 1; n < harmonics; n++) {
    ctx.globalAlpha = 0.68;
    ctx.beginPath(); ctx.arc(padX + (n / harmonics) * spanX, cy, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(padX, cy, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(padX + spanX, cy, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 10. 鼠标瞄准细线
  if (fx.cursorX >= padX && fx.cursorX <= padX + spanX && fx.cursorY >= 0 && fx.cursorY <= h) {
    ctx.save();
    ctx.strokeStyle = activeCol;
    ctx.globalAlpha = 0.22;
    ctx.setLineDash([2, 4]);
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(fx.cursorX, 16); ctx.lineTo(fx.cursorX, h - 16); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.56;
    ctx.beginPath(); ctx.arc(fx.cursorX, cy, 4.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // 11. 游离量子涨落奇点
  if (fx.anomaly) {
    const a = fx.anomaly;
    const pulse = 1 + 0.16 * Math.sin(t * 7.5);
    const r = 12 * pulse;
    const frac = Math.max(0, a.life / a.maxLife);
    ctx.save();
    ctx.translate(a.x, a.y);
    if (isDark) ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(0, 0, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); ctx.stroke();
    ctx.rotate(t * 1.6);
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(0, r); ctx.lineTo(-r, 0); ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.font = `500 10px ${CANVAS_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.accent;
    ctx.fillText(window.matchMedia?.('(pointer: coarse)').matches ? '◇' : '◇ F', a.x, a.y - r - 10);
    ctx.restore();
  }

  // 12. 漂浮数值（微放大弹跳）
  ctx.textAlign = 'center';
  for (let i = fx.floaters.length - 1; i >= 0; i--) {
    const fl = fx.floaters[i];
    fl.y -= dtReal * (fl.accent ? 44 : 34);
    fl.alpha -= dtReal * 1.05;
    if (fl.alpha <= 0) { fx.floaters.splice(i, 1); continue; }
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fl.alpha));
    ctx.font = fl.accent ? `600 13px ${CANVAS_FONT_FAMILY}` : `500 11.5px ${CANVAS_FONT_FAMILY}`;
    ctx.fillStyle = fl.accent ? (isDark ? '#FDE68A' : pal.accent) : pal.ink;
    ctx.fillText(fl.text, fl.x, fl.y);
    ctx.restore();
  }

  ctx.restore();

  // 角标更新
  const era = s.t5Unlocked ? 'T5' : s.t4Unlocked ? 'T4' : s.t3Unlocked ? 'T3' : s.t2Unlocked ? 'T2' : s.t1Unlocked ? 'T1' : 'T0';
  const hEl = document.getElementById('hud-harmonic');
  if (hEl) hEl.textContent = `${era} · 谐波 ${Math.floor(s.resLevel)} / ${getMaxResonance()}`;
  const wEl = document.getElementById('hud-window');
  if (wEl) {
    if (od) { wEl.textContent = `泛音过载 ×4 · ${Math.ceil(s.odTimer)}s`; wEl.classList.add('hot'); }
    else if (s.phaseLockTimer > 0) { wEl.textContent = `锁相 ×3 · ${Math.ceil(s.phaseLockTimer)}s`; wEl.classList.add('hot'); }
    else if (sweet) { wEl.textContent = s.combo >= 2 ? `共振 ×3 · ${s.combo} 连击` : '共振窗 ×3'; wEl.classList.add('hot'); }
    else { wEl.textContent = ''; wEl.classList.remove('hot'); }
  }
}
