/**
 * 纯数值公式层（T0–T5，无 DOM 副作用）
 */
import { NEG_INF, logAdd, logSub, logSoftcap } from '../core/math.js';
import {
  GEN_SPECS, BRANE_SPECS, SM_ROWS, COLLIDER_CHALLENGES,
  MANIFOLD_SPECS, TOPO_CHALLENGES, SUPERSTRING_THEORIES, ACH_ROWS, GLOBAL_PACE,
} from '../data/config.js';
import { store, hasSM, hasCh, hasTC, hasAch } from '../core/state.js';

export const getEffectiveAlpha = () => (store.state.activeChallenge === 1 ? 1.0 : store.state.alphaPrime);
export const getMaxResonance = () => (hasSM('mu') ? 16 : 12);
export const getWorldsheetCount = () => store.state.worldsheetBought.filter(Boolean).length;

export const isBraneUnlocked = (idx) =>
  store.state.t2Unlocked && store.state.logTotalB >= BRANE_SPECS[idx].reqLogB;

export function getUnlockedBraneCount() {
  let c = 0;
  for (let i = 0; i < BRANE_SPECS.length; i++) if (isBraneUnlocked(i)) c++;
  return c;
}

export function getBraneQuota() {
  const u = getUnlockedBraneCount();
  return u === 0 ? 0 : Math.min(20, 6 + (u - 1) * 2);
}

export const getAssignedStrings = () => store.state.braneAlloc.reduce((a, b) => a + b, 0);

export function getCrossBranePairs() {
  let pairs = 0;
  for (let i = 0; i < BRANE_SPECS.length - 1; i++) {
    if (isBraneUnlocked(i) && isBraneUnlocked(i + 1) && store.state.braneAlloc[i] > 0 && store.state.braneAlloc[i + 1] > 0) {
      pairs++;
    }
  }
  return pairs;
}

export function getUnlockedManifoldCount() {
  let c = 0;
  for (const m of MANIFOLD_SPECS) if (store.state.compactCount >= m.reqCy) c++;
  return c;
}

export const getModuliTotal = () =>
  10 + Math.floor(6 * Math.log10(Math.max(1, store.state.logBestEp - 99)));

export function getFluxStability() {
  if (store.state.activeChallenge === 10) return 0.60;
  const maxStab = hasTC(0) ? 1.05 : 1.00;
  return Math.max(0.75, maxStab - Math.abs(store.state.fluxRatio - 0.5) * 0.6);
}

export function getEffectiveHodge() {
  const s = store.state;
  let h11 = s.h11;
  let h21 = s.activeChallenge === 11 ? 0 : s.h21;
  if (s.mirrorInertia > 0) { h11 += s.h21 * 0.5; h21 += s.h11 * 0.5; }
  if (s.activeManifold === 1) {
    const b11 = h11, b21 = h21;
    h11 += b21 * 0.15; h21 += b11 * 0.15;
  }
  return { h11, h21 };
}

export const isThreeGenResonance = () =>
  store.state.t3Unlocked && store.state.activeChallenge !== 21 && Math.abs(store.state.h11 - store.state.h21) === 3;

export const isAchRowDone = (rIdx) => ACH_ROWS[rIdx].items.every((it) => hasAch(it.id));

export function getTickspeedBase() {
  const s = store.state;
  let base = 1.11 + 0.012 * s.harmonicOdLv + 0.015 * getWorldsheetCount();
  if (hasSM('tau')) base += 0.018;
  if (isBraneUnlocked(3) && s.braneAlloc[3] > 0) base += 0.028;
  return base;
}

export function getTickspeedLog() {
  const s = store.state;
  if (s.activeChallenge === 3) return 0;
  const cap = (hasSM('photon') && hasSM('gluon') && hasSM('W') && hasSM('Z')) ? 6.5 : 5.5;
  return logSoftcap(s.tickspeedBought * Math.log10(getTickspeedBase()), cap, 0.42);
}

export const getTickspeedCostLog = () => {
  const n = store.state.tickspeedBought;
  return 2.6 + n * 1.08 + 0.018 * n * n;
};

/* ---------- 随进度递增的能力上限与超线性（二次）造价曲线 ---------- */
export function getDimBoostCap() {
  const s = store.state;
  return 4 + (s.t1Unlocked ? 4 : 0) + Math.floor(s.challengesDone.length / 2)
    + (s.t2Unlocked ? 4 : 0) + (s.t3Unlocked ? 4 : 0) + (s.t4Unlocked ? 4 : 0) + (s.t5Unlocked ? 6 : 0);
}
export const getDimBoostReq = () => {
  const lv = store.state.dimBoosts;
  return 3 + lv * 3 + Math.floor(lv * lv * 0.4);
};

export function getQcdCap() {
  const s = store.state;
  return 8 + s.challengesDone.length * 3 + (s.t2Unlocked ? 6 : 0) + (s.t3Unlocked ? 6 : 0) + (s.t4Unlocked ? 8 : 0);
}
export const getQcdCostLog = (lv = store.state.qcdAmpLv) =>
  Math.log10(3) + lv * 0.52 + 0.045 * lv * lv;

export function getHarmonicOdCap() {
  const s = store.state;
  return Math.min(16, 6 + s.challengesDone.length * 2 + (s.t2Unlocked ? 2 : 0));
}
export const getHarmonicOdCostLog = (lv = store.state.harmonicOdLv) =>
  Math.log10(5) + lv * 0.65 + 0.04 * lv * lv;

export const getRgFlowCap = () => 12;
export const getRgFlowCostLog = (lv = store.state.rgFlowLv) =>
  2.0 + lv * 0.85 + 0.06 * lv * lv;

export function getBTensionCap() {
  const s = store.state;
  return 6 + Math.max(0, getUnlockedBraneCount() - 1) * 2 + (s.t3Unlocked ? 6 : 0) + (s.t4Unlocked ? 6 : 0);
}
export const getBTensionCostLog = (lv = store.state.bTensionLv) =>
  Math.log10(2) + lv * 0.62 + 0.055 * lv * lv;

export function getGPumpCap() {
  const s = store.state;
  return 5 + Math.max(0, getUnlockedBraneCount() - 2) * 2 + (s.t3Unlocked ? 5 : 0) + (s.t4Unlocked ? 5 : 0);
}
export const getGPumpCostLog = (lv = store.state.gPumpLv) =>
  Math.log10(5) + lv * 0.72 + 0.06 * lv * lv;

export function getTopoAmpCap() {
  const s = store.state;
  return 5 + s.topoChallengesDone.length * 3 + Math.max(0, getUnlockedManifoldCount() - 1) * 2 + (s.t4Unlocked ? 6 : 0);
}
export const getTopoAmpCostLog = (lv = store.state.topoAmpLv) =>
  Math.log10(2) + lv * 0.72 + 0.068 * lv * lv;

export function getUCoreCap() {
  const s = store.state;
  return 5 + s.ssTiers.reduce((a, b) => a + b, 0) + (s.t5Unlocked ? 10 : 0);
}

export function getCompletedSMRows() {
  let count = 0;
  for (const row of SM_ROWS) if (row.nodes.every((n) => hasSM(n.id))) count++;
  return count;
}

export const getResonanceMult = () => 1 + 0.25 * Math.pow(store.state.resLevel, 1.30);

export function getActiveTempMultLog() {
  let lm = 0;
  if (store.state.odTimer > 0) lm += Math.log10(4.0);
  if (store.state.surgeTimer > 0) lm += Math.log10(3.0);
  return lm;
}

export function getAllTierMultLog() {
  const s = store.state;
  let lm = 0;
  lm += getWorldsheetCount() * Math.log10(1.70);
  lm += s.dimBoosts * Math.log10(2.00);
  lm += s.smUnlocked.length * Math.log10(1.22);
  lm += getCompletedSMRows() * Math.log10(1.65);
  if (hasSM('photon') && s.logQ > 0) lm += logSoftcap(0.22 * s.logQ, 6.0, 0.50);
  lm += s.qcdAmpLv * Math.log10(1.25);
  lm += s.challengesDone.length * Math.log10(2.1);

  if (s.t2Unlocked) {
    if (s.logTotalB > 0) lm += logSoftcap(0.32 * s.logTotalB, 10.0, 0.50);
    lm += getCrossBranePairs() * Math.log10(2.2);
    if (s.logHolo > 0) lm += logSoftcap(0.52 * s.logHolo, 18.0, 0.45);
    lm += s.bTensionLv * Math.log10(1.50);
    if (isBraneUnlocked(6) && s.braneAlloc[6] > 0) {
      const tot = Math.max(1, getAssignedStrings());
      lm += Math.log10(tot * tot);
    }
  }

  if (s.t3Unlocked) {
    const { h11 } = getEffectiveHodge();
    const stab = getFluxStability();
    const manScale = 1 + 0.12 * getUnlockedManifoldCount();
    lm += logSoftcap(h11 * 0.34 * stab * manScale, 18.0, 0.52);
    if (isThreeGenResonance()) lm += Math.log10(s.activeManifold === 3 ? 81 : 27);
    else if (s.ssTiers[1] >= 3) lm += Math.log10(1 + 2 * Math.abs(s.h11 - s.h21));
    lm += s.topoAmpLv * Math.log10(2.20);
    lm += s.topoChallengesDone.length * Math.log10(6.0);
  }

  if (s.t4Unlocked) {
    lm += s.logWinding;
    if (s.logSD > 0) lm += logSoftcap(0.45 * s.logSD, 18.0, 0.50);
    lm += s.uCores * Math.log10(2.80);
    if (s.uBurstTimer > 0) lm += 2.6;
    if (s.gs > 2.0) lm -= 1.5 * Math.log10(s.gs / 2.0);
  }

  if (s.t5Unlocked && s.logTotalM > 0) lm += logSoftcap(1.0 * s.logTotalM, 24.0, 0.50);
  if (s.ascensions > 0) lm += s.ascensions;

  lm += s.achDone.length * Math.log10(1.05);
  if (isAchRowDone(0)) lm += Math.log10(1.3);
  return lm;
}

export function getD1ExtraMultAndExp() {
  const s = store.state;
  let lm = Math.log10(getResonanceMult()) + getTickspeedLog() + getActiveTempMultLog();
  let exp = 1.0;
  if (hasSM('higgs')) exp += 0.03;
  if (isBraneUnlocked(0)) exp += 0.012 * s.braneAlloc[0];
  if (s.ssTiers[0] > 0) exp += 0.010 * s.ssTiers[0];
  if (s.mProtocols[1]) exp += 0.04;

  if (s.activeChallenge >= 0 && s.activeChallenge < 4) {
    exp *= COLLIDER_CHALLENGES[s.activeChallenge].debuffExp;
  } else if (s.activeChallenge >= 10 && s.activeChallenge < 13) {
    exp *= TOPO_CHALLENGES[s.activeChallenge - 10].debuffExp;
  } else if (s.activeChallenge >= 20) {
    const idx = s.activeChallenge - 20;
    exp *= SUPERSTRING_THEORIES[idx].exps[Math.min(2, s.ssTiers[idx])];
  }
  return { lm, exp };
}

export function getGenCostLog(idx, offset = 0) {
  const s = store.state;
  const sp = GEN_SPECS[idx];
  let c0 = sp.logC0;
  if (hasSM('b') && idx >= 4) c0 -= 2.0;
  let rFactor = Math.max(0.76, 1.0 - 0.008 * s.rgFlowLv);
  if (isBraneUnlocked(3) && s.braneAlloc[3] > 0) rFactor *= 0.92;
  if (s.ssTiers[3] >= 3) rFactor *= 0.95;
  let logR = sp.logR * rFactor;
  if (s.activeChallenge === 23) logR += 0.08;
  const n = s.genBought[idx] + offset;
  const over = Math.max(0, n - 40);
  return c0 + n * logR + 0.0022 * over * over - 0.15 * Math.log10(getEffectiveAlpha());
}

export function calcBatchBuy(idx, mode) {
  const s = store.state;
  const desired = mode === '1' ? 1 : mode === '10' ? 10 : mode === 'to10' ? (10 - (s.genBought[idx] % 10)) : 50;
  let total = NEG_INF;
  let affordable = 0;
  let remain = s.logEp;
  for (let k = 0; k < desired; k++) {
    const c = getGenCostLog(idx, k);
    if (remain + 1e-12 >= c) {
      remain = logSub(remain, c);
      total = logAdd(total, c);
      affordable++;
    } else {
      if (mode !== 'max' && affordable === 0) {
        let full = c;
        for (let m = k + 1; m < desired; m++) full = logAdd(full, getGenCostLog(idx, m));
        return { count: desired, affordable: 0, costLog: full };
      }
      break;
    }
  }
  if (affordable === 0) return { count: 1, affordable: 0, costLog: getGenCostLog(idx, 0) };
  return { count: affordable, affordable, costLog: total };
}

export function getGenMultLog(idx) {
  const s = store.state;
  let jumpBase = 1.85;
  if (s.logBestEp >= 20) jumpBase = 2.10;
  if (hasSM('higgs')) jumpBase = 2.65 + 0.015 * Math.min(s.condenseCount, 20);
  const logJump = logSoftcap(Math.floor(s.genBought[idx] / 10) * Math.log10(jumpBase), 12.0, 0.55);

  let logGluon = 0;
  if (hasSM('gluon') && s.activeChallenge !== 0 && idx < 7 && s.genBought[idx + 1] > 0) {
    logGluon = Math.log10(1 + (hasCh(0) ? 0.08 : 0.06) * s.genBought[idx + 1]);
  }
  const logAlpha = idx >= 3 ? 0.55 * Math.log10(getEffectiveAlpha()) : 0;
  return logJump + logGluon + logAlpha + getAllTierMultLog();
}

export function getCurrentEpsLog() {
  const s = store.state;
  if (s.logGenAmt[0] <= NEG_INF / 2) return NEG_INF;
  const { lm, exp } = getD1ExtraMultAndExp();
  let raw = (s.logGenAmt[0] + Math.log10(GEN_SPECS[0].baseProd) + getGenMultLog(0) + lm) * exp;
  if (!s.t2Unlocked) raw = logSoftcap(raw, 37.0, 0.25);
  else if (!s.t3Unlocked) raw = logSoftcap(raw, 96.0, 0.22);
  else if (!s.t4Unlocked) raw = logSoftcap(raw, 308.0, 0.28);
  else raw = logSoftcap(raw, 340.0, Math.min(0.95, 0.48 + 0.07 * s.sugraCap));
  return raw;
}

export function getRealEpsLog(includeSpeed = true) {
  const raw = getCurrentEpsLog();
  if (raw <= NEG_INF / 2) return NEG_INF;
  const s = store.state;
  const mult = includeSpeed ? s.speedMult * (s.warpSpeedTimer > 0 ? 5.0 : 1.0) * GLOBAL_PACE : GLOBAL_PACE;
  return raw + Math.log10(Math.max(1e-4, mult));
}

export function getClickGainLog(isSweet = false) {
  // 点击严格锚定「实际每秒自动产率」，彻底消除 lm（共振/弦频/过载）二次乘算导致的百倍以上通胀
  const realEpsLog = getRealEpsLog(true);
  const baseClick = 0; // 1.0 Eₚ（冷启动 4 次精准拨弦即可买下首根 D1）
  const base = realEpsLog > NEG_INF / 2 ? logAdd(baseClick, realEpsLog + Math.log10(0.04)) : baseClick;
  const comboBonus = isSweet ? Math.log10(1 + Math.min(20, store.state.combo) * 0.015) : 0;
  return base - 0.35 * Math.log10(getEffectiveAlpha()) + (isSweet ? Math.log10(3) : 0) + comboBonus;
}

export function getComplexBonusLog() {
  const s = store.state;
  if (!s.t3Unlocked) return 0;
  const { h11, h21 } = getEffectiveHodge();
  const stab = getFluxStability();
  let mult = h21 * 0.28 * stab * (s.activeManifold === 0 ? 1.25 : 1.0);
  if (hasTC(1)) mult += h11 * 0.20 * 0.28 * stab;
  return mult;
}

export function getQGainLog() {
  const s = store.state;
  if (s.logEp < 12.0) return NEG_INF;
  const qExp = 0.235 + 0.02 * s.sugraQ;
  let lq = qExp * (s.logEp - 12.0) + Math.log10(2.4);
  if (hasSM('c')) lq += Math.log10(1.9);
  if (hasSM('tau')) lq += Math.log10(2.3);
  if (isBraneUnlocked(1) && s.braneAlloc[1] > 0) lq += s.braneAlloc[1] * Math.log10(2.6);
  lq += getComplexBonusLog();
  if (isAchRowDone(1)) lq += Math.log10(1.3);
  return lq;
}

export const canBraneAnchor = () => {
  const s = store.state;
  return s.challengesDone.length === 4 && s.logEp >= 36.0 && s.logQ >= 6.0 && s.activeChallenge === -1;
};

export function getBGainLog() {
  if (!canBraneAnchor()) return NEG_INF;
  const s = store.state;
  let lb = 0.044 * Math.max(0, s.logEp - 35.0) + 0.19 * Math.max(0, s.logQ - 6.0) + 0.32;
  lb += getComplexBonusLog() * 0.7;
  if (isAchRowDone(2)) lb += Math.log10(1.3);
  return lb;
}

export const canCompactify = () => {
  const s = store.state;
  return getUnlockedBraneCount() === 7 && s.logHolo >= 13.0 && s.logEp >= 100.0 && s.activeChallenge === -1;
};

export function getTGainLog() {
  if (!canCompactify()) return NEG_INF;
  const s = store.state;
  let lt = 0.15 * (s.logEp - 100.0) + Math.log10(s.compactCount + 1) + 0.2;
  if (isAchRowDone(3)) lt += Math.log10(1.3);
  return lt;
}

export const canUnlockT4 = () => {
  const s = store.state;
  return !s.t4Unlocked && s.topoChallengesDone.length === 3 && getUnlockedManifoldCount() === 5 && s.logBestEp >= 308;
};

export function getGravitonRateLog() {
  const s = store.state;
  if (!isBraneUnlocked(2) || s.activeChallenge === 20) return NEG_INF;
  let r = 0.3 + 0.28 * Math.max(0, s.logTotalB) + s.gPumpLv * Math.log10(2.20);
  if (isBraneUnlocked(5) && s.braneAlloc[5] > 0) r += 2.0 + 0.35 * s.braneAlloc[5];
  if (s.t3Unlocked && s.activeManifold === 2) r += Math.log10(2.0);
  return r;
}

export const getCollisionPeriod = () =>
  (isBraneUnlocked(3) && isBraneUnlocked(4) && store.state.braneAlloc[3] > 0 && store.state.braneAlloc[4] > 0) ? 180 : 260;

export function isGenUnlocked(idx) {
  const s = store.state;
  if (idx === 0) return true;
  if (idx <= 3) return s.genBought[idx - 1] > 0 || s.logGenAmt[idx] > NEG_INF / 2;
  if (idx <= 5) return s.condenseCount >= 1 || s.t1Unlocked;
  return s.condenseCount >= 2 || (s.t1Unlocked && s.logTotalQ >= 1.8);
}

export function getDecayGainLog() {
  const s = store.state;
  const avgLog = s.uniLogEp.reduce((a, b) => a + b, 0) / 4;
  if (avgLog < 140) return NEG_INF;
  let gain = 0.025 * (avgLog - 100) + (s.mProtocols[0] ? 1.0 : 0) + (s.mProtocols[1] ? 1.5 : 0);
  if (isAchRowDone(5)) gain += Math.log10(1.3);
  return gain;
}
