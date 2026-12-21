/**
 * 共享 Canvas 工具：高分屏 DPR 适配、主题色读取、4D 超立方体线框
 */

export function fitCanvas(canvas, ctx) {
  if (!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

export function clearCanvas(ctx) {
  const c = ctx?.canvas;
  if (!c) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.restore();
}

export function getPalette() {
  const cs = getComputedStyle(document.documentElement);
  return {
    bg:     cs.getPropertyValue('--stage-bg').trim() || '#080809',
    ink:    cs.getPropertyValue('--canvas-ink').trim() || '#ECEAE4',
    muted:  cs.getPropertyValue('--canvas-muted').trim() || '#55555A',
    accent: cs.getPropertyValue('--canvas-accent').trim() || '#E2A856',
    ok:     cs.getPropertyValue('--canvas-ok').trim() || '#9BC4A6',
  };
}

const TESS_VERTS = [];
for (let i = 0; i < 16; i++) {
  TESS_VERTS.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
}
const TESS_EDGES = [];
for (let i = 0; i < 16; i++) {
  for (let b = 0; b < 4; b++) {
    const j = i ^ (1 << b);
    if (j > i) TESS_EDGES.push([i, j]);
  }
}

export function drawTesseract(ctx, cx, cy, scale, t, color, alpha, lineWidth = 0.85) {
  const ca = Math.cos(t * 0.42), sa = Math.sin(t * 0.42);
  const cb = Math.cos(t * 0.27), sb = Math.sin(t * 0.27);
  const proj = TESS_VERTS.map(([x, y, z, w]) => {
    const x1 = x * ca - w * sa, w1 = x * sa + w * ca;
    const y1 = y * cb - z * sb, z1 = y * sb + z * cb;
    const d4 = 2.9 / (3.4 - w1);
    const d3 = 2.6 / (3.6 - z1 * d4);
    return [cx + x1 * d4 * d3 * scale, cy + y1 * d4 * d3 * scale];
  });
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (const [i, j] of TESS_EDGES) {
    ctx.moveTo(proj[i][0], proj[i][1]);
    ctx.lineTo(proj[j][0], proj[j][1]);
  }
  ctx.stroke();
  ctx.restore();
}
