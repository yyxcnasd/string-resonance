/**
 * 核心时间步进引擎（资源演化、自动购买、涨落刷新、成就检测）
 */
import { NEG_INF, logAdd } from '../core/math.js';
import {
  GEN_SPECS, FLUX_SEEDS, ACH_ROWS, SCALE_MILESTONES, GLOBAL_PACE,
} from '../data/config.js';
import { store, hasSM, hasAch, getTotalSSTiers } from '../core/state.js';
import { playChime } from '../core/audio.js';
import { fx, addLog, showToast } from '../ui/effects.js';
import {
  getMaxResonance, getWorldsheetCount, isBraneUnlocked,
  getCrossBranePairs, getUnlockedBraneCount, getUnlockedManifoldCount,
  isThreeGenResonance, getFluxStability, getTickspeedLog,
  getGenMultLog, getCurrentEpsLog, getGravitonRateLog, getCollisionPeriod,
} from './formulas.js';
import {
  spawnAnomaly, buyGen, buyTickspeed, triggerCollision, doTDuality, doSDuality,
} from './actions.js';

const ALL_ACH = ACH_ROWS.flatMap((r) => r.items);

export function checkAchievements() {
  const s = store.state;
  const checks = [
    ['a01', s.sweetPlucks >= 1],
    ['a02', Math.floor(s.resLevel) >= 12],
    ['a03', getWorldsheetCount() === 4],
    ['a04', s.dimBoosts >= 2],
    ['a05', s.logBestEp >= 12],
    ['a06', s.condenseCount >= 1],
    ['a07', ['u', 'd', 'e', 'nu_e'].every(hasSM)],
    ['a08', ['photon', 'gluon', 'W', 'Z'].every(hasSM)],
    ['a09', s.smUnlocked.length === 16],
    ['a10', s.challengesDone.length === 4],
    ['a11', s.t2Unlocked],
    ['a12', getCrossBranePairs() >= 3],
    ['a13', s.logHolo >= 6],
    ['a14', s.collisionTriggers >= 3],
    ['a15', getUnlockedBraneCount() === 7],
    ['a16', s.t3Unlocked],
    ['a17', isThreeGenResonance()],
    ['a18', s.t3Unlocked && getFluxStability() >= 0.999],
    ['a19', getUnlockedManifoldCount() === 5],
    ['a20', s.topoChallengesDone.length === 3],
    ['a21', s.logBestEp >= 308],
    ['a22', s.tDualCount >= 1],
    ['a23', s.sDualCount >= 5],
    ['a24', s.uCores >= 3],
    ['a25', getTotalSSTiers() === 15],
    ['a26', s.t5Unlocked],
    ['a27', s.t5Unlocked && s.uniLogEp.every((v) => v >= 300)],
    ['a28', s.seedRerolls >= 1],
    ['a29', s.decayCount >= 1],
    ['a30', s.logTotalM >= 6],
  ];
  for (const [id, ok] of checks) {
    if (ok && !hasAch(id)) {
      s.achDone.push(id);
      const item = ALL_ACH.find((it) => it.id === id);
      if (item) {
        playChime([523.3, 659.25, 784]);
        showToast('成就解锁', `「${item.name}」· 全阶 ×1.05`);
        addLog(`达成成就「${item.name}」。`);
      }
    }
  }
}

export function tickLogic(dtReal) {
  const s = store.state;
  s.playSeconds += dtReal;
  const dt = dtReal * s.speedMult * (s.warpSpeedTimer > 0 ? 5.0 : 1.0) * GLOBAL_PACE;
  const logDt = Math.log10(Math.max(1e-4, dt));

  for (let i = 0; i < 3; i++) {
    if (s.skillCd[i] > 0) s.skillCd[i] = Math.max(0, s.skillCd[i] - dtReal);
  }
  if (s.odTimer > 0) s.odTimer = Math.max(0, s.odTimer - dtReal);
  if (s.phaseLockTimer > 0) s.phaseLockTimer = Math.max(0, s.phaseLockTimer - dtReal);
  if (s.surgeTimer > 0) s.surgeTimer = Math.max(0, s.surgeTimer - dtReal);
  if (s.warpSpeedTimer > 0) s.warpSpeedTimer = Math.max(0, s.warpSpeedTimer - dtReal);
  if (s.comboTimer > 0) {
    s.comboTimer = Math.max(0, s.comboTimer - dtReal);
    if (s.comboTimer === 0) s.combo = 0;
  }

  // 游离量子涨落（前期不打扰，稳定成长至 10⁴ 后作为惊喜出现）
  if (!fx.anomaly) {
    if (s.logBestEp >= 4.0 || s.t1Unlocked) {
      fx.anomalyCooldown -= dtReal;
      if (fx.anomalyCooldown <= 0) spawnAnomaly();
    }
  } else {
    fx.anomaly.life -= dtReal;
    fx.anomaly.x += fx.anomaly.vx * dtReal;
    fx.anomaly.y += fx.anomaly.vy * dtReal;
    const h = document.getElementById('canvas-stage')?.clientHeight || 256;
    if (fx.anomaly.y < 50 || fx.anomaly.y > h - 40) fx.anomaly.vy *= -1;
    if (fx.anomaly.life <= 0) {
      fx.anomaly = null;
      fx.anomalyCooldown = 30 + Math.random() * 18;
    }
  }

  // 谐波共振维持与衰减（前期衰减更宽容）
  const maxRes = getMaxResonance();
  if (hasSM('e')) {
    const targetRes = Math.floor(maxRes * (s.challengesDone.includes(2) ? 0.90 : 0.75));
    if (s.resLevel < targetRes) s.resLevel = Math.min(targetRes, s.resLevel + dt * 3.0);
  }
  const decayDelay = (s.logBestEp >= 6 ? 16.0 : 12.0) * (hasSM('nu_e') ? 2.0 : 1.0);
  s.resDecayTimer += dtReal;
  if (s.resDecayTimer > decayDelay && s.resLevel > 0) {
    const floorRes = hasSM('e') ? Math.floor(maxRes * (s.challengesDone.includes(2) ? 0.90 : 0.75)) : 0;
    if (s.resLevel > floorRes) s.resLevel = Math.max(floorRes, s.resLevel - dtReal * 0.5);
  }

  // 主能量与高阶生成链
  const epsLog = getCurrentEpsLog();
  if (epsLog > NEG_INF / 2) s.logEp = logAdd(s.logEp, epsLog + logDt);

  const logTick = getTickspeedLog();
  for (let idx = 7; idx >= 1; idx--) {
    if (s.logGenAmt[idx] > NEG_INF / 2) {
      const prod = s.logGenAmt[idx] + Math.log10(GEN_SPECS[idx].baseProd) + getGenMultLog(idx) + 0.12 * logTick + logDt;
      s.logGenAmt[idx - 1] = logAdd(s.logGenAmt[idx - 1], prod);
    }
  }

  // T2 全息与碰撞
  if (isBraneUnlocked(2)) {
    const gRate = getGravitonRateLog();
    if (gRate > NEG_INF / 2) s.logGraviton = logAdd(s.logGraviton, gRate + logDt);
    if (s.logGraviton > 0) {
      let holoRate = 0.86 * s.logGraviton;
      if (s.t3Unlocked && s.activeManifold === 2) holoRate += Math.log10(2.0);
      s.logHolo = logAdd(s.logHolo, holoRate + logDt);
    }
  }
  if (isBraneUnlocked(4)) {
    const period = getCollisionPeriod();
    s.collisionTimer += dt;
    if (s.collisionTimer >= period * 1.25) triggerCollision(true);
  }

  // T3 镜像惯性与 TC3
  if (s.mirrorInertia > 0) s.mirrorInertia = Math.max(0, s.mirrorInertia - dtReal);
  if (s.activeChallenge === 12) {
    s.tc3FlipTimer += dtReal;
    if (s.tc3FlipTimer >= 30) {
      s.tc3FlipTimer = 0;
      [s.h11, s.h21] = [s.h21, s.h11];
      addLog('强镜像反转：霍奇数已自动互换。');
    }
  }

  // T4 对偶演化
  if (s.t4Unlocked) {
    s.logRadius += (s.logRadius > 6 ? 0.022 * 0.45 : 0.045) * dt;
    s.gs = Math.min(20, s.gs + (s.activeChallenge === 22 ? 0.060 : 0.014) * dt);
    if (s.tFlipWindow > 0) s.tFlipWindow = Math.max(0, s.tFlipWindow - dtReal);
    if (s.uBurstTimer > 0) s.uBurstTimer = Math.max(0, s.uBurstTimer - dtReal);
    if (s.ssTiers[2] >= 3 && s.logRadius >= 6.5 && s.gs >= 3.0) {
      doTDuality();
      doSDuality();
    }
  }

  // T5 景观子宇宙
  if (s.t5Unlocked) {
    const pMult = (s.mProtocols[0] ? 1.35 : 1.0) * (s.mProtocols[1] ? 1.45 : 1.0);
    const baseGrowth = (0.32 + 0.08 * Math.max(0, s.logTotalM)) * pMult;
    for (let i = 0; i < 4; i++) {
      s.uniLogEp[i] += baseGrowth * FLUX_SEEDS[s.uniSeeds[i]].mult * dt;
    }
  }

  // 可开关自动购买
  if (hasSM('u') && s.autoOn.d12) { buyGen(0, '1', true); buyGen(1, '1', true); }
  if (hasSM('d') && s.autoOn.d34) { buyGen(2, '1', true); buyGen(3, '1', true); }
  if (hasSM('W') && s.autoOn.d56) { buyGen(4, '1', true); buyGen(5, '1', true); }
  if (hasSM('Z') && s.autoOn.d78) { buyGen(6, '1', true); buyGen(7, '1', true); }
  if (hasSM('nu_mu') && s.autoOn.ts) { buyTickspeed(false, true); }

  if (s.activeChallenge === -1 && s.logEp > s.logBestEp) s.logBestEp = s.logEp;

  for (let i = s.milestoneIdx + 1; i < SCALE_MILESTONES.length; i++) {
    if (s.logBestEp >= SCALE_MILESTONES[i].logEp) {
      s.milestoneIdx = i;
      addLog(SCALE_MILESTONES[i].lore);
    }
  }
  checkAchievements();
}
