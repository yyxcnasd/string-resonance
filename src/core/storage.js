/**
 * 存档序列化、localStorage 持久化与离线演化结算
 */
import { logSub, fmtLogHTML, fmtTime, SYM } from './math.js';
import { SAVE_KEY, store, normalizeState } from './state.js';
import { tickLogic } from '../game/engine.js';
import { addLog, showToast } from '../ui/effects.js';
import { enforceToySpeedBounds } from '../platform/toy.js';

export function encodeSave() {
  store.state.lastSave = Date.now();
  return btoa(unescape(encodeURIComponent(JSON.stringify(store.state))));
}

export function saveToStorage() {
  try {
    localStorage.setItem(SAVE_KEY, encodeSave());
  } catch { /* ignore quota errors */ }
}

export function loadFromString(str, runOffline = false, onApplied = null) {
  try {
    const parsed = JSON.parse(decodeURIComponent(escape(atob(str.trim()))));
    if (typeof parsed.logEp === 'number' && Array.isArray(parsed.genBought)) {
      store.state = normalizeState(parsed);
      enforceToySpeedBounds();
      const alphaEl = document.getElementById('alpha-slider');
      const fluxEl = document.getElementById('flux-slider');
      if (alphaEl) alphaEl.value = String(store.state.alphaPrime);
      if (fluxEl) fluxEl.value = String(store.state.fluxRatio);
      if (onApplied) onApplied();

      if (runOffline && store.state.lastSave) {
        const elapsed = Math.min(7200, Math.floor((Date.now() - store.state.lastSave) / 1000));
        if (elapsed >= 30) {
          const prevEp = store.state.logEp;
          const prevSpeed = store.state.speedMult;
          store.state.speedMult = 1;
          for (let i = 0; i < 60; i++) tickLogic(elapsed / 60);
          store.state.speedMult = prevSpeed;
          const gained = logSub(store.state.logEp, prevEp);
          showToast('离线同步', `${fmtTime(elapsed)} · +${fmtLogHTML(gained)} ${SYM.Ep}`);
          addLog(`离线演化 ${Math.floor(elapsed / 60)} 分钟，能量已同步结算。`);
        }
      }
      return true;
    }
  } catch { /* invalid save */ }
  return false;
}
