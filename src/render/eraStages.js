/**
 * 高纪元单色精密观测画布（T2 D-膜、T3 卡拉比-丘、T4 对偶、T5 11D 奇点）
 */
import { BRANE_SPECS, MANIFOLD_SPECS } from '../data/config.js';
import { store } from '../core/state.js';
import { isBraneUnlocked, isThreeGenResonance } from '../game/formulas.js';
import { fx } from '../ui/effects.js';
import { drawTesseract, clearCanvas } from './canvas.js';

const CANVAS_FONT_FAMILY = '"Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", -apple-system, sans-serif';

export function renderEraStages(canvases, dtReal, t, pal) {
  const s = store.state;
  const isDark = s.theme !== 'light';

  // T2 D-膜开弦投影
  if (canvases.brane && canvases.braneCtx && s.t2Unlocked) {
    const c = canvases.braneCtx;
    const w = canvases.brane.parentElement.clientWidth;
    const h = canvases.brane.parentElement.clientHeight;
    if (w > 0 && h > 0) {
      clearCanvas(c);
      const pad = 42;
      const xs = BRANE_SPECS.map((_, i) => pad + (i / 6) * (w - pad * 2));

      for (let i = 0; i < 6; i++) {
        const pair = isBraneUnlocked(i) && isBraneUnlocked(i + 1) && s.braneAlloc[i] > 0 && s.braneAlloc[i + 1] > 0;
        if (!pair) continue;
        const strands = Math.min(4, Math.min(s.braneAlloc[i], s.braneAlloc[i + 1]));
        for (let k = 0; k < strands; k++) {
          const y0 = h * 0.34 + k * 18 + Math.sin(t * 2.8 + i + k) * 2.5;
          const arch = -14 + k * 10 + Math.sin(t * 4.5 + i * 2 + k) * 5;
          c.save();
          c.strokeStyle = pal.ok;
          c.globalAlpha = 0.56;
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(xs[i], y0);
          c.quadraticCurveTo((xs[i] + xs[i + 1]) / 2, y0 + arch, xs[i + 1], y0);
          c.stroke();
          c.restore();
        }
      }

      BRANE_SPECS.forEach((b, i) => {
        const unl = isBraneUnlocked(i);
        const alloc = s.braneAlloc[i];
        c.save();
        c.strokeStyle = unl ? (alloc > 0 ? pal.ok : pal.ink) : pal.muted;
        c.globalAlpha = unl ? (alloc > 0 ? 0.85 : 0.28) : 0.22;
        c.lineWidth = alloc > 0 ? 1.5 : 0.8;
        c.beginPath(); c.moveTo(xs[i], 30); c.lineTo(xs[i], h - 26); c.stroke();
        c.font = `500 10px ${CANVAS_FONT_FAMILY}`;
        c.textAlign = 'center';
        c.fillStyle = unl ? (alloc > 0 ? pal.ok : pal.ink) : pal.muted;
        c.fillText(b.code, xs[i], h - 10);
        if (alloc > 0) {
          c.fillStyle = pal.accent;
          c.fillText(String(alloc), xs[i], 24);
        }
        c.restore();
      });

      if (fx.braneFlash > 0) {
        fx.braneFlash = Math.max(0, fx.braneFlash - dtReal * 1.4);
        c.save();
        c.fillStyle = pal.accent;
        c.globalAlpha = fx.braneFlash * 0.14;
        c.fillRect(0, 0, w, h);
        c.restore();
      }
    }
  }

  // T3 卡拉比-丘参数流形
  if (canvases.cy && canvases.cyCtx && s.t3Unlocked) {
    const c = canvases.cyCtx;
    const w = canvases.cy.parentElement.clientWidth;
    const h = canvases.cy.parentElement.clientHeight;
    if (w > 0 && h > 0) {
      fx.cyAngle += dtReal * 0.40;
      clearCanvas(c);
      const n = MANIFOLD_SPECS[s.activeManifold]?.n || 5;
      const cx = w / 2, cy = h / 2 + 4, R = Math.min(w, h) * 0.36;
      const hRatio = Math.max(0.35, Math.min(0.86, 0.46 + 0.03 * (s.h11 - s.h21)));
      const res3 = isThreeGenResonance();

      c.save();
      c.strokeStyle = pal.muted; c.globalAlpha = 0.35; c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(cx - R * 1.2, cy); c.lineTo(cx + R * 1.2, cy);
      c.moveTo(cx, cy - R * 0.9); c.lineTo(cx, cy + R * 0.9);
      c.stroke();
      c.restore();

      c.save();
      if (isDark) c.globalCompositeOperation = 'lighter';
      c.strokeStyle = res3 ? pal.accent : pal.ink;
      c.globalAlpha = res3 ? 0.85 : 0.62;
      c.lineWidth = res3 ? 1.4 : 0.95;
      for (let k = 0; k < n; k++) {
        c.beginPath();
        for (let i = 0; i <= 56; i++) {
          const u = (i / 56) * Math.PI * 2, ph = (2 * Math.PI * k) / n;
          const r1 = Math.pow(Math.abs(Math.cos(u)), 2 / n) * (Math.cos(u) >= 0 ? 1 : -1);
          const r2 = Math.pow(Math.abs(Math.sin(u)), 2 / n) * (Math.sin(u) >= 0 ? 1 : -1);
          const px = cx + R * (r1 * Math.cos(ph + fx.cyAngle) - r2 * Math.sin(ph - fx.cyAngle * 0.7));
          const py = cy + R * hRatio * (r1 * Math.sin(ph + fx.cyAngle) + r2 * Math.cos(ph + fx.cyAngle * 0.5));
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();
      }
      c.restore();

      for (let f = 0; f < 2; f++) {
        const ang = t * (f === 0 ? 1.1 : -0.95) + f * Math.PI;
        const rad = R * (0.95 + (f === 0 ? s.fluxRatio : 1 - s.fluxRatio) * 0.34);
        c.save();
        c.fillStyle = f === 0 ? pal.accent : pal.ink;
        c.beginPath(); c.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.6, 2.2, 0, Math.PI * 2); c.fill();
        c.restore();
      }
    }
  }

  // T4 对偶相环
  if (canvases.dual && canvases.dualCtx && s.t4Unlocked) {
    const c = canvases.dualCtx;
    const w = canvases.dual.parentElement.clientWidth;
    const h = canvases.dual.parentElement.clientHeight;
    if (w > 0 && h > 0) {
      c.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2 + 4;
      const rPx = 22 + Math.min(1, Math.max(0.2, s.logRadius / 6)) * 36;
      const gPx = 22 + (1 - Math.min(1, Math.max(0.1, s.gs / 3.0)) * 0.45) * 32;
      const hot = s.uBurstTimer > 0 || s.tFlipWindow > 0;

      c.save();
      c.strokeStyle = pal.ink; c.lineWidth = 1.1;
      c.beginPath(); c.ellipse(cx - w * 0.16, cy, rPx, rPx * 0.6, 0.16, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = hot ? pal.accent : pal.ink;
      c.setLineDash([3, 4]);
      c.beginPath(); c.arc(cx + w * 0.16, cy, gPx, t, t + Math.PI * 2); c.stroke();
      c.setLineDash([]);
      c.strokeStyle = hot ? pal.accent : pal.muted;
      c.lineWidth = hot ? 1.4 : 0.85;
      c.beginPath();
      c.moveTo(cx - w * 0.16 + rPx, cy);
      c.quadraticCurveTo(cx, cy + Math.sin(t * 3.8) * (hot ? 16 : 5), cx + w * 0.16 - gPx, cy);
      c.stroke();

      c.font = `500 10px ${CANVAS_FONT_FAMILY}`;
      c.textAlign = 'center';
      c.fillStyle = pal.ink;
      c.fillText(`R = 10^${s.logRadius.toFixed(1)}`, cx - w * 0.16, h - 12);
      c.fillStyle = hot ? pal.accent : pal.ink;
      c.fillText(`gₛ = ${s.gs.toFixed(2)}`, cx + w * 0.16, h - 12);
      c.restore();

      if (fx.dualFlash > 0) {
        fx.dualFlash = Math.max(0, fx.dualFlash - dtReal * 1.5);
        c.save(); c.fillStyle = pal.accent; c.globalAlpha = fx.dualFlash * 0.12; c.fillRect(0, 0, w, h); c.restore();
      }
    }
  }

  // T5 11D 超立方体奇点与 4 子宇宙轨道
  if (canvases.m && canvases.mCtx && s.t5Unlocked) {
    const c = canvases.mCtx;
    const w = canvases.m.parentElement.clientWidth;
    const h = canvases.m.parentElement.clientHeight;
    if (w > 0 && h > 0) {
      c.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2 + 4;
      const p1 = s.mProtocols[0], p2 = s.mProtocols[1], p3 = s.mProtocols[2];
      drawTesseract(c, cx, cy, Math.min(w, h) * 0.17, t * 1.15, p2 ? pal.accent : pal.ink, p2 ? 0.8 : 0.45, 1.0);

      if (p1) {
        c.save();
        c.strokeStyle = pal.accent;
        c.lineWidth = 0.8;
        for (let r = 0; r < 2; r++) {
          c.globalAlpha = 0.28 - r * 0.1;
          c.beginPath(); c.arc(cx, cy, 34 + r * 12 + Math.sin(t * 1.8 + r) * 2, 0, Math.PI * 2); c.stroke();
        }
        c.restore();
      }

      for (let i = 0; i < 4; i++) {
        const rx = Math.min(w * 0.41, 118 + i * 26);
        const ry = Math.min(h * 0.36, 28 + i * 9);
        c.save();
        c.strokeStyle = pal.muted; c.globalAlpha = 0.45; c.lineWidth = 0.75;
        c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.stroke();

        const ang = t * (0.42 - i * 0.06) + i * 1.57;
        const sx = cx + Math.cos(ang) * rx;
        const sy = cy + Math.sin(ang) * ry;
        const prog = Math.min(1, Math.max(0, (s.uniLogEp[i] - 100) / 200));

        c.globalAlpha = 0.18; c.strokeStyle = pal.accent;
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(sx, sy); c.stroke();

        c.globalAlpha = 0.92;
        c.fillStyle = (p3 || prog >= 0.99) ? pal.accent : pal.ink;
        c.beginPath(); c.arc(sx, sy, 2.5 + prog * 2.4, 0, Math.PI * 2); c.fill();
        c.restore();
      }

      if (fx.mShockwave > 0) {
        fx.mShockwave = Math.max(0, fx.mShockwave - dtReal * 0.85);
        c.save();
        c.strokeStyle = pal.accent; c.globalAlpha = fx.mShockwave * 0.75; c.lineWidth = 1.4;
        c.beginPath(); c.arc(cx, cy, (1 - fx.mShockwave) * Math.max(w, h) * 0.54, 0, Math.PI * 2); c.stroke();
        c.restore();
      }
    }
  }
}
