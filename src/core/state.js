/**
 * 全局状态容器与选择函数（兼容旧版存档 key）
 */
import { NEG_INF } from './math.js';

export const SAVE_KEY = 'string_resonance_proto_v3';

export function createFreshState() {
  return {
    logEp: NEG_INF,
    logBestEp: NEG_INF,
    logGenAmt: Array(8).fill(NEG_INF),
    genBought: Array(8).fill(0),
    tickspeedBought: 0,
    worldsheetBought: [false, false, false, false],
    dimBoosts: 0,
    alphaPrime: 1.0,
    resLevel: 0,
    resDecayTimer: 0,
    pluckCount: 0,
    sweetPlucks: 0,

    combo: 0,
    maxCombo: 0,
    comboTimer: 0,
    odCharge: 0,
    odTimer: 0,
    skillCd: [0, 0, 0],
    phaseLockTimer: 0,
    surgeTimer: 0,
    warpSpeedTimer: 0,
    anomaliesCaught: 0,
    playSeconds: 0,
    buyMode: '1',
    autoOn: { d12: true, d34: true, d56: true, d78: true, ts: true },
    reduceMotion: false,

    t1Unlocked: false,
    logQ: NEG_INF,
    logTotalQ: NEG_INF,
    condenseCount: 0,
    smUnlocked: [],
    qcdAmpLv: 0,
    harmonicOdLv: 0,
    rgFlowLv: 0,

    challengesDone: [],
    activeChallenge: -1,

    t2Unlocked: false,
    logB: NEG_INF,
    logTotalB: NEG_INF,
    braneCount: 0,
    braneAlloc: [0, 0, 0, 0, 0, 0, 0],
    logGraviton: NEG_INF,
    logHolo: NEG_INF,
    bTensionLv: 0,
    gPumpLv: 0,
    collisionTimer: 0,
    collisionMode: 0,
    collisionTriggers: 0,

    t3Unlocked: false,
    logT: NEG_INF,
    logTotalT: NEG_INF,
    compactCount: 0,
    h11: 5,
    h21: 5,
    mirrorInertia: 0,
    fluxRatio: 0.5,
    activeManifold: 0,
    topoAmpLv: 0,
    topoChallengesDone: [],
    tc3FlipTimer: 0,

    t4Unlocked: false,
    logRadius: 1.0,
    gs: 0.25,
    logWinding: 0,
    logSD: NEG_INF,
    tDualCount: 0,
    sDualCount: 0,
    tFlipWindow: 0,
    uBurstTimer: 0,
    uCores: 0,
    ssTiers: [0, 0, 0, 0, 0],

    t5Unlocked: false,
    logM: NEG_INF,
    logTotalM: NEG_INF,
    decayCount: 0,
    sugraQ: 0,
    sugraT: 0,
    sugraCap: 0,
    uniLogEp: [100, 100, 100, 100],
    uniSeeds: [0, 1, 2, 3],
    seedRerolls: 0,
    mProtocols: [false, false, false],
    ascensions: 0,

    achDone: [],
    milestoneIdx: 0,
    audioEnabled: true,
    theme: 'dark',
    speedMult: 1,
    lastSave: Date.now(),
  };
}

export const store = { state: createFreshState() };

export function normalizeState(parsed) {
  const fresh = createFreshState();
  const s = Object.assign(fresh, parsed);
  const ensureArr = (k, len) => {
    if (!Array.isArray(s[k]) || s[k].length !== len) s[k] = fresh[k];
  };
  ensureArr('logGenAmt', 8);
  ensureArr('genBought', 8);
  ensureArr('worldsheetBought', 4);
  ensureArr('braneAlloc', 7);
  ensureArr('ssTiers', 5);
  ensureArr('uniLogEp', 4);
  ensureArr('uniSeeds', 4);
  ensureArr('mProtocols', 3);
  ensureArr('skillCd', 3);
  if (!s.autoOn || typeof s.autoOn !== 'object') s.autoOn = fresh.autoOn;
  for (const k of ['smUnlocked', 'challengesDone', 'topoChallengesDone', 'achDone']) {
    if (!Array.isArray(s[k])) s[k] = [];
  }
  return s;
}

export const hasSM = (id) => store.state.smUnlocked.includes(id);
export const hasCh = (id) => store.state.challengesDone.includes(id);
export const hasTC = (id) => store.state.topoChallengesDone.includes(id);
export const hasAch = (id) => store.state.achDone.includes(id);
export const getTotalSSTiers = () => store.state.ssTiers.reduce((a, b) => a + b, 0);
