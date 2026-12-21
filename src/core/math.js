/**
 * Log10 大数运算与出版级科学记数/数学符号排印工具
 */

export const NEG_INF = -1e300;

export const logAdd = (a, b) => {
  if (a <= NEG_INF / 2) return b;
  if (b <= NEG_INF / 2) return a;
  if (a < b) { const t = a; a = b; b = t; }
  const diff = b - a;
  if (diff < -16) return a;
  return a + Math.log10(1 + Math.pow(10, diff));
};

export const logSub = (a, b) => {
  if (b <= NEG_INF / 2) return a;
  if (a <= b) return NEG_INF;
  const diff = b - a;
  if (diff < -16) return a;
  const v = 1 - Math.pow(10, diff);
  return v > 0 ? a + Math.log10(v) : NEG_INF;
};

export const logSoftcap = (lx, lx0, p) => (lx <= lx0 ? lx : lx0 + (lx - lx0) * p);

const SUP_MAP = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '-': '⁻', '−': '⁻', '.': '·', ',': '˒',
};

export const toSup = (s) => String(s).split('').map((c) => SUP_MAP[c] || c).join('');

function splitSci(lx) {
  let e = Math.floor(lx);
  let m = Math.pow(10, lx - e);
  if (m >= 9.995) { m = 1; e += 1; }
  return { m, e };
}

/** 格式化小数（去无意义的 .0） */
function fmtCompact(val, dec = 1) {
  if (Math.abs(val - Math.round(val)) < 0.05) return String(Math.round(val));
  return val.toFixed(dec);
}

/** 纯文本科学计数（用于 Canvas 漂浮字与日志） */
export function fmtLog(lx) {
  if (lx <= NEG_INF / 2 || !Number.isFinite(lx)) return '0';
  if (lx < 0) {
    const v = Math.pow(10, lx);
    return v < 0.01 ? v.toExponential(1).replace('-', '−') : v.toFixed(2);
  }
  if (lx < 1) return fmtCompact(Math.pow(10, lx), 1);
  if (lx < 6) return Math.floor(Math.pow(10, lx) + 1e-9).toLocaleString('en-US');
  if (lx >= 1000) {
    const eStr = lx.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return `10${toSup(eStr)}`;
  }
  const { m, e } = splitSci(lx);
  const mStr = Math.abs(m - 1) < 0.005 ? '' : `${m.toFixed(2)} × `;
  return `${mStr}10${toSup(e)}`;
}

/** HTML 光学对齐科学计数（TeX 基线） */
export function fmtLogHTML(lx) {
  if (lx <= NEG_INF / 2 || !Number.isFinite(lx)) return '0';
  if (lx < 0) {
    const v = Math.pow(10, lx);
    return v < 0.01
      ? `<span class="num-sci">${v.toFixed(3)}</span>`
      : `<span class="num-sci">${v.toFixed(2)}</span>`;
  }
  if (lx < 1) return `<span class="num-sci">${fmtCompact(Math.pow(10, lx), 1)}</span>`;
  if (lx < 6) {
    const n = Math.floor(Math.pow(10, lx) + 1e-9).toLocaleString('en-US');
    return `<span class="num-sci">${n}</span>`;
  }
  if (lx >= 1000) {
    const eStr = lx.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return `<span class="num-sci">10<span class="num-exp">${eStr}</span></span>`;
  }
  const { m, e } = splitSci(lx);
  const mStr = m.toFixed(2);
  if (mStr === '1.00') {
    return `<span class="num-sci">10<span class="num-exp">${e}</span></span>`;
  }
  return `<span class="num-sci"><span class="num-base">${mStr}</span><span class="num-mul">×</span>10<span class="num-exp">${e}</span></span>`;
}

/** 整数次幂显示：pow10HTML(12) -> 10¹² */
export const pow10HTML = (exp) =>
  `<span class="num-sci">10<span class="num-exp">${String(exp).replace('-', '−')}</span></span>`;

/** 倍率格式化（输入为 log10 值） */
export function fmtMultHTML(logMult) {
  if (!Number.isFinite(logMult) || logMult <= NEG_INF / 2) return '1×';
  if (logMult < 2) {
    const v = Math.pow(10, logMult);
    if (v < 10) return `${v.toFixed(2)}×`;
    return `${v.toFixed(1)}×`;
  }
  if (logMult < 4) return `${Math.floor(Math.pow(10, logMult)).toLocaleString('en-US')}×`;
  return `${fmtLogHTML(logMult)}×`;
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${r}s`;
  return `${r}s`;
}

/** 统一物理符号 HTML 字典 */
export const SYM = {
  Ep:    '<span class="math-var">E<sub>P</sub></span>',
  Q:     '<span class="math-var">Q</span>',
  B:     '<span class="math-var">B</span>',
  T:     '<span class="math-var">T</span>',
  G:     '<span class="math-var">G</span>',
  R:     '<span class="math-var">R</span>',
  SD:    '<span class="math-var">S<sub>D</sub></span>',
  Sholo: '<span class="math-var">S<sub>holo</sub></span>',
  LM:    '<span class="math-up">Λ<sub>M</sub></span>',
  alpha: '<span class="math-var">α′</span>',
  gs:    '<span class="math-var">g<sub>s</sub></span>',
  h11:   '<span class="math-var">h<sup>1,1</sup></span>',
  h21:   '<span class="math-var">h<sup>2,1</sup></span>',
  chi:   '<span class="math-var">χ</span>',
  E8:    '<span class="math-up">E<sub>8</sub>×E<sub>8</sub></span>',
  nuE:   'ν<sub>e</sub>',
  nuMu:  'ν<sub>μ</sub>',
};
