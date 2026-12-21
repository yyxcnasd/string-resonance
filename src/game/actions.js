/**
 * 玩家操作与状态变更（拨弦、涨落、技能、购买、转生、对偶、挑战）
 */
import { NEG_INF, logAdd, logSub, fmtLog, fmtLogHTML, SYM } from '../core/math.js';
import {
  COLLIDER_CHALLENGES, TOPO_CHALLENGES, SUPERSTRING_THEORIES,
  SKILL_SPECS, PROTO_COSTS,
} from '../data/config.js';
import {
  store, createFreshState, hasCh, hasTC, getTotalSSTiers,
} from '../core/state.js';
import { playPluck, playTick, playChime, playWarpChord, playAnomalyPing } from '../core/audio.js';
import { fx, addLog, showToast, playWarp, flashRow } from '../ui/effects.js';
import { emitEnergyArc, emitScreenWave } from '../render/fxOverlay.js';
import {
  getMaxResonance, getWorldsheetCount, isBraneUnlocked,
  getCurrentEpsLog, getClickGainLog, getGenCostLog, getDimBoostReq, getDimBoostCap,
  getQGainLog, getBGainLog, getTGainLog, getGravitonRateLog, getTickspeedCostLog,
  getCollisionPeriod, isGenUnlocked, getDecayGainLog, isAchRowDone, getUCoreCap,
} from './formulas.js';

export const isSweetWindow = () =>
  store.state.phaseLockTimer > 0 || store.state.odTimer > 0 || Math.abs(Math.cos(fx.wavePhase)) >= 0.72;

export function spawnAnomaly() {
  const s = store.state;
  if (s.activeChallenge === 2 || s.activeChallenge === 24) return;
  const stage = document.getElementById('canvas-stage');
  const w = stage?.clientWidth || 640;
  const h = stage?.clientHeight || 256;
  const kinds = ['ep_burst', 'phase_lock', 'warp_speed'];
  if (s.t1Unlocked) kinds.push('q_echo');
  if (isBraneUnlocked(2)) kinds.push('grav_pulse');
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  const left = Math.random() > 0.5;
  fx.anomaly = {
    x: left ? 52 : w - 52,
    y: 64 + Math.random() * Math.max(40, h - 128),
    vx: (left ? 1 : -1) * (20 + Math.random() * 12),
    vy: (Math.random() - 0.5) * 12,
    life: 14,
    maxLife: 14,
    kind,
  };
  playAnomalyPing(false);
  addLog('真空泛起一道游离涨落（点击弦室菱标或按 F）。');
}

export function collectAnomaly() {
  if (!fx.anomaly) return false;
  const s = store.state;
  const { x, y, kind } = fx.anomaly;
  fx.anomaly = null;
  fx.anomalyCooldown = 28 + Math.random() * 18;
  s.anomaliesCaught += 1;
  playAnomalyPing(true);
  fx.ripples.push({ x, y, r: 6, alpha: 1.0, accent: true, double: true });
  fx.flare = 1.0;
  if (!s.reduceMotion) fx.hitstop = 0.032;
  emitScreenWave(undefined, undefined, true, false);
  for (let i = 0; i < 18; i++) {
    const a = (Math.PI * 2 * i) / 18 + Math.random() * 0.2;
    const v = 90 + Math.random() * 190;
    fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, alpha: 1.0, life: 0.62, white: i % 3 === 0 });
  }
  for (let i = 0; i < 8; i++) {
    fx.streaks.push({ x, y, ang: (i / 8) * Math.PI * 2 + Math.random() * 0.2, r: 10, len: 18 + Math.random() * 20, speed: 340, alpha: 0.9, accent: true });
  }
  if (kind === 'ep_burst') {
    const eps = getCurrentEpsLog();
    const gain = eps > NEG_INF / 2 ? logAdd(Math.log10(25), eps + Math.log10(45)) : Math.log10(25);
    s.logEp = logAdd(s.logEp, gain);
    fx.floaters.push({ x, y, text: `+${fmtLog(gain)}`, alpha: 1.15, accent: true });
    showToast('量子涨落 · 隧穿', `+${fmtLogHTML(gain)} ${SYM.Ep}`);
  } else if (kind === 'phase_lock') {
    s.phaseLockTimer = Math.max(s.phaseLockTimer, 9);
    fx.floaters.push({ x, y, text: '锁相 9s', alpha: 1.15, accent: true });
    showToast('量子涨落 · 锁相', '共振窗常开 9 秒');
  } else if (kind === 'warp_speed') {
    s.warpSpeedTimer = Math.max(s.warpSpeedTimer, 10);
    fx.floaters.push({ x, y, text: '5× 流速', alpha: 1.15, accent: true });
    showToast('量子涨落 · 加速', '演化流速提升至 5×（10 秒）');
  } else if (kind === 'q_echo') {
    const pending = getQGainLog();
    const gain = pending > NEG_INF / 2 ? pending - Math.log10(4) : Math.max(0, s.logTotalQ - 1.2);
    s.logQ = logAdd(s.logQ, gain);
    s.logTotalQ = logAdd(s.logTotalQ, gain);
    fx.floaters.push({ x, y, text: `+${fmtLog(gain)} Q`, alpha: 1.15, accent: true });
    showToast('量子涨落 · 凝聚回响', `+${fmtLogHTML(gain)} ${SYM.Q}`);
  } else {
    const gRate = getGravitonRateLog();
    if (gRate > NEG_INF / 2) s.logGraviton = logAdd(s.logGraviton, gRate + Math.log10(90));
    s.collisionTimer += getCollisionPeriod() * 0.25;
    fx.floaters.push({ x, y, text: '引力 +25%', alpha: 1.15, accent: true });
    showToast('量子涨落 · 引力脉冲', '膜碰撞充能 +25%');
  }
  s.odCharge = Math.min(100, s.odCharge + 22);
  return true;
}

export function pluckString(cx, cy, forceSweet = false) {
  const s = store.state;
  if (s.activeChallenge === 2 || s.activeChallenge === 24) {
    addLog('当前挑战禁锢了手动拨弦。');
    return;
  }
  const sweet = forceSweet || isSweetWindow();
  if (sweet) {
    s.resLevel = Math.min(getMaxResonance(), s.resLevel + 1);
    s.resDecayTimer = 0;
    s.sweetPlucks += 1;
    s.combo += 1;
    s.comboTimer = 4.6;
    if (s.combo > s.maxCombo) s.maxCombo = s.combo;
    if (s.odTimer <= 0 && (s.logBestEp >= 3 || s.t1Unlocked)) {
      s.odCharge = Math.min(100, s.odCharge + 10);
      if (s.odCharge >= 100) triggerOverdrive();
    }
    fx.flash = 1.0;
    fx.flare = Math.min(1.0, 0.58 + s.combo * 0.06);
    if (!s.reduceMotion) {
      fx.shake = Math.min(6.0, fx.shake + 2.2 + Math.min(2.2, s.combo * 0.25));
      if (s.combo >= 3) fx.hitstop = 0.022;
    }
  } else {
    s.resDecayTimer = 0;
    s.combo = 0;
    s.comboTimer = 0;
    if (s.odTimer <= 0 && (s.logBestEp >= 3 || s.t1Unlocked)) {
      s.odCharge = Math.min(100, s.odCharge + 3);
      if (s.odCharge >= 100) triggerOverdrive();
    }
  }
  s.pluckCount += 1;
  fx.waveAmp = Math.min(1.12, fx.waveAmp + (sweet ? 0.68 : 0.34));

  // 在点击位置注入左右双向反射行波脉冲！
  const stageEl = document.getElementById('canvas-stage');
  const sw = stageEl?.clientWidth || 640;
  const u0 = Math.max(0.06, Math.min(0.94, (cx - 24) / Math.max(100, sw - 48)));
  const pAmp = sweet ? 0.85 : 0.42;
  fx.pulses.push({ u: u0, dir: 1, speed: 1.55, amp: pAmp, bounces: 2 });
  fx.pulses.push({ u: u0, dir: -1, speed: 1.55, amp: pAmp, bounces: 2 });

  const gain = getClickGainLog(sweet);
  s.logEp = logAdd(s.logEp, gain);
  if (s.activeChallenge === -1 && s.logEp > s.logBestEp) s.logBestEp = s.logEp;
  playPluck(s.resLevel, sweet, s.combo);
  fx.ripples.push({ x: cx, y: cy, r: 5, alpha: sweet ? 0.92 : 0.56, accent: sweet, double: sweet });
  const cnt = sweet ? Math.min(26, 12 + s.combo * 2) : 5;
  for (let i = 0; i < cnt; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = sweet ? 85 + Math.random() * 210 : 40 + Math.random() * 75;
    fx.sparks.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, alpha: 1.0, life: sweet ? 0.52 : 0.32, white: sweet && i % 3 === 0 });
  }
  if (sweet && s.combo >= 2) {
    const sc = Math.min(10, 4 + s.combo);
    for (let i = 0; i < sc; i++) {
      fx.streaks.push({ x: cx, y: cy, ang: (i / sc) * Math.PI * 2 + Math.random() * 0.2, r: 12, len: 14 + Math.random() * 22, speed: 360 + Math.random() * 140, alpha: 0.85, accent: i % 2 === 0 });
    }
  }
  if (sweet && s.combo > 0 && s.combo % 5 === 0) emitScreenWave(undefined, undefined, true, false);
  const label = sweet
    ? (s.combo >= 3 ? `+${fmtLog(gain)} ×3 · ${s.combo}` : `+${fmtLog(gain)} ×3`)
    : `+${fmtLog(gain)}`;
  fx.floaters.push({ x: cx, y: Math.max(32, cy - 10), text: label, alpha: 1.0, accent: sweet });
}

export function triggerOverdrive() {
  const s = store.state;
  if (s.odCharge < 100 || s.odTimer > 0) return;
  s.odCharge = 0;
  s.odTimer = 12;
  fx.waveAmp = 1.15;
  fx.flash = 1.0;
  fx.flare = 1.0;
  if (!s.reduceMotion) { fx.shake = 5.2; fx.hitstop = 0.04; }
  emitScreenWave(undefined, undefined, true, true);
  playWarpChord();
  addLog('泛音过载：全阶与拨弦产出 ×4（12 秒）。');
}

export function useSkill(id, onStep) {
  const s = store.state;
  const sp = SKILL_SPECS[id];
  if (!sp || s.skillCd[id] > 0) return;
  const unlocked = s.t1Unlocked || s.logBestEp >= sp.unlockLog
    || (id === 1 && getWorldsheetCount() >= 2)
    || (id === 2 && s.genBought[3] > 0);
  if (!unlocked) return;
  s.skillCd[id] = sp.cd;
  if (id === 0) {
    if (s.activeChallenge === 2 || s.activeChallenge === 24) {
      addLog('当前挑战禁锢了拨弦脉冲。');
      return;
    }
    const stage = document.getElementById('canvas-stage');
    const w = stage?.clientWidth || 560;
    const h = stage?.clientHeight || 256;
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        const px = 56 + (i / 5) * (w - 112);
        pluckString(px, h / 2 + (Math.random() - 0.5) * 14, true);
        if (onStep) onStep();
      }, i * 65);
    }
    addLog('连拨脉冲：六束泛音沿弦面依次扫掠。');
  } else if (id === 1) {
    s.phaseLockTimer = Math.max(s.phaseLockTimer, sp.dur);
    playChime([392, 523.3, 659.3]);
    addLog('相位锁定：共振窗口常开 8 秒。');
  } else if (id === 2) {
    s.surgeTimer = Math.max(s.surgeTimer, sp.dur);
    playChime([330, 440, 659.3, 880]);
    addLog('张力跃迁：全产率提升至 ×3（12 秒）。');
  }
}

export function buyGen(idx, mode = '1', quiet = false) {
  if (!isGenUnlocked(idx)) return false;
  const s = store.state;
  const limit = mode === '1' ? 1 : mode === '10' ? 10 : mode === 'to10' ? (10 - (s.genBought[idx] % 10)) : 50;
  let boughtAny = false;
  for (let i = 0; i < limit; i++) {
    const cost = getGenCostLog(idx);
    if (s.logEp + 1e-12 >= cost) {
      s.logEp = logSub(s.logEp, cost);
      s.genBought[idx] += 1;
      s.logGenAmt[idx] = logAdd(s.logGenAmt[idx], 0);
      boughtAny = true;
    } else break;
  }
  if (boughtAny && !quiet) {
    playTick();
    fx.waveAmp = Math.min(1.05, fx.waveAmp + 0.12);
    fx.pulses.push({ u: 0.12 + Math.random() * 0.76, dir: Math.random() > 0.5 ? 1 : -1, speed: 1.8, amp: 0.36, bounces: 1 });
    emitEnergyArc(document.getElementById(`gen-buy-${idx}`), idx >= 3);
    flashRow(idx);
  }
  return boughtAny;
}

export function buyTickspeed(maxMode = false, quiet = false) {
  const s = store.state;
  let boughtAny = false;
  const limit = maxMode ? 25 : 1;
  for (let i = 0; i < limit; i++) {
    const cost = getTickspeedCostLog();
    if (s.logEp + 1e-12 >= cost) {
      s.logEp = logSub(s.logEp, cost);
      s.tickspeedBought += 1;
      boughtAny = true;
    } else break;
  }
  if (boughtAny && !quiet) playTick();
  return boughtAny;
}

export function resetT0(keepDimBoost = false) {
  const s = store.state;
  s.logEp = 1.3;
  s.logGenAmt = Array(8).fill(NEG_INF);
  s.genBought = Array(8).fill(0);
  s.tickspeedBought = 0;
  if (!keepDimBoost) s.dimBoosts = s.smUnlocked.includes('t') ? 2 : 0;
}

export function doDimBoost() {
  const s = store.state;
  if (s.dimBoosts >= getDimBoostCap() || s.genBought[3] < getDimBoostReq()) return;
  s.dimBoosts += 1;
  resetT0(true);
  playWarpChord();
  emitScreenWave(window.innerWidth * 0.5, window.innerHeight * 0.4, true, true);
  playWarp('HARMONIC SHIFT', `激发态跃迁 · 第 ${s.dimBoosts} 层`);
  addLog(`激发态跃迁至第 ${s.dimBoosts} 层，全阶产率 ×2.00。`);
}

export function doCondense() {
  const s = store.state;
  const gain = getQGainLog();
  if (gain <= NEG_INF / 2 || s.activeChallenge >= 0) return;
  s.t1Unlocked = true;
  s.logQ = logAdd(s.logQ, gain);
  s.logTotalQ = logAdd(s.logTotalQ, gain);
  s.condenseCount += 1;
  resetT0(false);
  playWarpChord();
  emitScreenWave(window.innerWidth * 0.5, window.innerHeight * 0.4, true, true);
  playWarp('PARTICLE CONDENSATION', '粒子凝聚');
  addLog(`弦振动坍缩为粒子，凝结 ${fmtLogHTML(gain)} ${SYM.Q}。`);
}

export function doBraneAnchor() {
  const s = store.state;
  const gain = getBGainLog();
  if (gain <= NEG_INF / 2) return;
  s.t2Unlocked = true;
  s.logB = logAdd(s.logB, gain);
  s.logTotalB = logAdd(s.logTotalB, gain);
  s.braneCount += 1;
  resetT0(false);
  s.logQ = s.smUnlocked.includes('t') && s.logQ > 0 ? Math.max(0, s.logQ - 0.6) : NEG_INF;
  s.qcdAmpLv = 0; s.harmonicOdLv = 0; s.rgFlowLv = 0;
  playWarpChord();
  emitScreenWave(window.innerWidth * 0.5, window.innerHeight * 0.4, true, true);
  playWarp('D-BRANE ANCHORING', 'D-膜锚定');
  addLog(`开弦端点锚定于 D-膜，收获 ${fmtLogHTML(gain)} ${SYM.B}。`);
}

export function doCompactify() {
  const s = store.state;
  const gain = getTGainLog();
  if (gain <= NEG_INF / 2) return;
  s.t3Unlocked = true;
  s.logT = logAdd(s.logT, gain);
  s.logTotalT = logAdd(s.logTotalT, gain);
  s.compactCount += 1;
  resetT0(false);
  s.logQ = NEG_INF; s.logB = NEG_INF; s.logGraviton = NEG_INF; s.logHolo = NEG_INF;
  s.bTensionLv = 0; s.gPumpLv = 0;
  playWarpChord();
  emitScreenWave(window.innerWidth * 0.5, window.innerHeight * 0.4, true, true);
  playWarp('COMPACTIFICATION', '六维紧致化');
  addLog(`六维空间卷曲紧致化，凝结 ${fmtLogHTML(gain)} ${SYM.T}。`);
}

export function doTDuality() {
  const s = store.state;
  if (s.logRadius < 3.0) return;
  const pow = 3.2 + 0.30 * s.sugraT;
  const wGain = pow * Math.log10(Math.max(1, s.logRadius - 2.0));
  s.logWinding = Math.max(s.logWinding, wGain);
  const sdGain = wGain * 0.8 + (isAchRowDone(4) ? Math.log10(1.3) : 0);
  s.logSD = logAdd(s.logSD, sdGain);
  s.logRadius = 1.0;
  s.tDualCount += 1;
  s.tFlipWindow = 15;
  fx.dualFlash = 1.0;
  playChime([392, 523.3, 784]);
  addLog(`T-对偶翻转完成，缠绕倍率 ${fmtLogHTML(s.logWinding)}×。`);
}

export function doSDuality() {
  const s = store.state;
  if (s.gs < 1.5) return;
  const sdGain = 2.4 * Math.log10(s.gs) + (isAchRowDone(4) ? Math.log10(1.3) : 0);
  s.logSD = logAdd(s.logSD, sdGain);
  s.sDualCount += 1;
  fx.dualFlash = 1.0;
  if (s.tFlipWindow > 0 && s.gs >= 2.0) {
    s.uBurstTimer = 45;
    s.tFlipWindow = 0;
    const cap = getUCoreCap();
    if (s.uCores < cap) {
      s.uCores += 1;
      addLog(`U-对偶爆发（×398），凝结第 ${s.uCores}/${cap} 枚对偶核心。`);
    } else {
      addLog(`U-对偶爆发（×398）；对偶核心已达当前上限 ${cap}，通关超弦挑战可拓展。`);
    }
    playWarpChord();
    emitScreenWave(window.innerWidth * 0.5, window.innerHeight * 0.4, true, true);
    playWarp('U-DUALITY', '超对称合流爆发');
  } else {
    playChime([330, 493.88, 659.25]);
    addLog('S-对偶翻转完成，耦合回归弱耦合区。');
  }
  s.gs = Math.max(0.15, 1 / s.gs);
}

export function doFalseVacuumDecay() {
  const gain = getDecayGainLog();
  if (gain <= NEG_INF / 2) return;
  const s = store.state;
  s.logM = logAdd(s.logM, gain);
  s.logTotalM = logAdd(s.logTotalM, gain);
  s.decayCount += 1;
  s.uniLogEp = [100, 100, 100, 100];
  fx.mShockwave = 1.0;
  playWarpChord();
  addLog(`假真空隧穿衰变完成，收获 ${fmtLogHTML(gain)} ${SYM.LM}。`);
}

export function buyProtocol(idx) {
  const s = store.state;
  if (!s.t5Unlocked || s.mProtocols[idx]) return;
  if (idx === 1 && s.achDone.length < 26) { addLog('协议 II 需至少达成 26 项成就。'); return; }
  if (idx === 2 && (!s.mProtocols[0] || !s.mProtocols[1])) { addLog('需先激活协议 I 与协议 II。'); return; }
  const c = PROTO_COSTS[idx];
  if (s.logM < c) return;
  s.logM = logSub(s.logM, c);
  s.mProtocols[idx] = true;
  fx.mShockwave = 1.0;
  playWarpChord();
  const names = ['全息事件视界', '十一维膜统一场', '创世奇点'];
  playWarp(`PROTOCOL ${['I', 'II', 'III'][idx]}`, names[idx]);
  addLog(`终局协议激活：「${names[idx]}」。`);
}

export function doCosmicAscension() {
  const s = store.state;
  if (!s.mProtocols[2]) return;
  const keep = {
    achDone: [...s.achDone],
    ascensions: (s.ascensions || 0) + 1,
    theme: s.theme,
    audioEnabled: s.audioEnabled,
    speedMult: s.speedMult,
    reduceMotion: s.reduceMotion,
    playSeconds: s.playSeconds,
  };
  store.state = Object.assign(createFreshState(), keep);
  playWarpChord();
  emitScreenWave(window.innerWidth * 0.5, window.innerHeight * 0.4, true, true);
  playWarp('OBSERVER ASCENSION', `观测者飞升 · 第 ${keep.ascensions} 周目`);
  addLog(`观测者飞升完成——第 ${keep.ascensions} 周目，永久 10<sup>${keep.ascensions}</sup>×。`);
}

export function triggerCollision(auto = false) {
  const s = store.state;
  if (s.activeChallenge === 20 || s.activeChallenge === 24) return;
  const eff = auto ? 0.5 : 1.0;
  fx.braneFlash = 1.0;
  if (s.collisionMode === 0) {
    const eps = getCurrentEpsLog();
    if (eps > NEG_INF / 2) s.logEp = logAdd(s.logEp, eps + Math.log10(900 * eff));
    addLog(auto ? '膜碰撞自动结算：能量大爆炸。' : '膜碰撞触发：能量大爆炸。');
  } else if (s.collisionMode === 1) {
    const gRate = getGravitonRateLog();
    if (gRate > NEG_INF / 2) s.logGraviton = logAdd(s.logGraviton, gRate + Math.log10(300 * 4 * eff));
    addLog(auto ? '膜碰撞自动结算：引力洪流。' : '膜碰撞触发：引力洪流。');
  } else {
    if (s.logGraviton > 0) s.logHolo = logAdd(s.logHolo, 0.86 * s.logGraviton + Math.log10(600 * eff));
    addLog(auto ? '膜碰撞自动结算：全息脉冲。' : '膜碰撞触发：全息脉冲。');
  }
  s.collisionTimer = 0;
  if (!auto) { s.collisionTriggers += 1; playWarpChord(); }
}

export function finishOrAbortChallenge(complete) {
  const s = store.state;
  if (s.activeChallenge < 0) return;
  if (s.activeChallenge < 4) {
    const ch = COLLIDER_CHALLENGES[s.activeChallenge];
    if (complete && s.logEp >= ch.targetLogEp) {
      if (!hasCh(ch.id)) s.challengesDone.push(ch.id);
      playWarpChord();
      addLog(`实验通过：${ch.name}（永久 ×2.1）。`);
    } else addLog(`中止实验：${ch.name}。`);
  } else if (s.activeChallenge < 13) {
    const tc = TOPO_CHALLENGES[s.activeChallenge - 10];
    if (complete && s.logEp >= tc.targetLogEp) {
      if (!hasTC(tc.id)) s.topoChallengesDone.push(tc.id);
      playWarpChord();
      addLog(`拓扑挑战通过：${tc.name}（永久 ×6.0）。`);
    } else addLog(`中止拓扑挑战：${tc.name}。`);
  } else {
    const idx = s.activeChallenge - 20;
    const th = SUPERSTRING_THEORIES[idx];
    const curT = s.ssTiers[idx];
    if (complete && curT < 3 && s.logEp >= th.targets[curT]) {
      s.ssTiers[idx] = curT + 1;
      playWarpChord();
      addLog(`超弦挑战通过：${th.name} T${curT + 1}。`);
      if (getTotalSSTiers() === 15 && !s.t5Unlocked) {
        s.t5Unlocked = true;
        playWarp('ELEVENTH DIMENSION', '第十一维 · M-理论');
        addLog('五大超弦统一完毕——第十一维 M-理论展开。');
      }
    } else addLog(`中止超弦挑战：${th.name}。`);
  }
  s.activeChallenge = -1;
  resetT0(false);
}
