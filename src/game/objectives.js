/**
 * 极简航标：始终指向唯一最清晰的下一个里程碑
 */
import { NEG_INF, SYM, pow10HTML } from '../core/math.js';
import { store, getTotalSSTiers } from '../core/state.js';
import {
  getWorldsheetCount, getUnlockedBraneCount, getUnlockedManifoldCount,
} from './formulas.js';

export function getNextObjective() {
  const s = store.state;
  if (s.genBought[0] === 0 && s.logBestEp < 0.6) {
    const p = s.logEp <= NEG_INF / 2 ? 0 : Math.min(1, Math.pow(10, s.logEp - 0.6));
    return { html: '拨动基本弦，唤醒第一丝振动', pct: p * 100, tab: 'tab-gen' };
  }
  if (s.genBought[0] === 0) {
    const p = s.logEp <= NEG_INF / 2 ? 0 : Math.min(1, Math.pow(10, s.logEp - 1));
    return { html: `购入首根 D1 振弦（10 ${SYM.Ep}）`, pct: p * 100, tab: 'tab-gen' };
  }
  if (s.logBestEp < 2.6 && s.tickspeedBought === 0) {
    return { html: `累积能量解锁弦频加速（400 ${SYM.Ep}）`, pct: Math.max(0, Math.min(100, (s.logBestEp / 2.6) * 100)), tab: 'tab-gen' };
  }
  if (s.logBestEp < 3 && getWorldsheetCount() === 0) {
    return { html: `开启世界面与泛音过载（${pow10HTML(3)} ${SYM.Ep}）`, pct: Math.max(0, Math.min(100, (s.logBestEp / 3) * 100)), tab: 'tab-gen' };
  }
  if (!s.t1Unlocked) {
    return { html: `粒子凝聚（${pow10HTML(12)} ${SYM.Ep}）`, pct: Math.max(0, Math.min(100, (s.logEp / 12) * 100)), tab: 'tab-gen' };
  }
  if (s.smUnlocked.length < 4) {
    return { html: `标准模型 · 第一代（${s.smUnlocked.length}/4）`, pct: (s.smUnlocked.length / 4) * 100, tab: 'tab-sm' };
  }
  if (s.challengesDone.length < 4) {
    return { html: `对撞机实验（${s.challengesDone.length}/4）`, pct: (s.challengesDone.length / 4) * 100, tab: 'tab-ch' };
  }
  if (!s.t2Unlocked) {
    const p = (Math.max(0, Math.min(1, s.logEp / 36)) + Math.max(0, Math.min(1, s.logQ / 6))) / 2;
    return { html: `D-膜锚定（${pow10HTML(36)} ${SYM.Ep} · ${pow10HTML(6)} ${SYM.Q}）`, pct: p * 100, tab: 'tab-gen' };
  }
  if (getUnlockedBraneCount() < 7) {
    return { html: `解锁七种 D-膜（${getUnlockedBraneCount()}/7）`, pct: (getUnlockedBraneCount() / 7) * 100, tab: 'tab-brane' };
  }
  if (!s.t3Unlocked) {
    const p = (Math.max(0, Math.min(1, s.logEp / 100)) + Math.max(0, Math.min(1, s.logHolo / 13))) / 2;
    return { html: `六维紧致化（${pow10HTML(13)} ${SYM.Sholo} · ${pow10HTML(100)} ${SYM.Ep}）`, pct: p * 100, tab: 'tab-brane' };
  }
  if (s.topoChallengesDone.length < 3 || getUnlockedManifoldCount() < 5) {
    const p = (s.topoChallengesDone.length + getUnlockedManifoldCount()) / 8;
    return { html: `流形与拓扑挑战（${s.topoChallengesDone.length}/3 · ${getUnlockedManifoldCount()}/5）`, pct: p * 100, tab: 'tab-cy' };
  }
  if (!s.t4Unlocked) {
    return { html: `三重对偶跃迁（${pow10HTML(308)} ${SYM.Ep}）`, pct: Math.max(0, Math.min(100, (s.logBestEp / 308) * 100)), tab: 'tab-cy' };
  }
  if (getTotalSSTiers() < 15) {
    return { html: `超弦统一挑战（${getTotalSSTiers()}/15）`, pct: (getTotalSSTiers() / 15) * 100, tab: 'tab-dual' };
  }
  if (!s.mProtocols[2]) {
    const done = s.mProtocols.filter(Boolean).length;
    return { html: `终局奇点协议（${done}/3）`, pct: (done / 3) * 100, tab: 'tab-m' };
  }
  return { html: `观测者飞升 · 第 ${s.ascensions + 1} 周目`, pct: 100, tab: 'tab-m' };
}
