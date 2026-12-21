/**
 * 振弦纪 · 应用入口与主循环编排
 * 支持后台持续演化：
 * - 使用 Date.now() 墙钟时间驱动模拟，杜绝切后台后 requestAnimationFrame 暂停导致停滞
 * - 页面隐藏时切换为低功耗 setInterval 逻辑心跳（跳过画布重绘，保留资源演化与自动存档）
 * - 切回前台/休眠唤醒时立即按真实经过时间分步补算（最高 2 小时），并提示后台收益
 */
import { SCALE_MILESTONES } from './data/config.js';
import { SAVE_KEY, store } from './core/state.js';
import { logSub, fmtLogHTML, fmtTime, SYM } from './core/math.js';
import { saveToStorage, loadFromString, encodeSave } from './core/storage.js';
import { tickLogic } from './game/engine.js';
import { fitCanvas, getPalette } from './render/canvas.js';
import { renderStringStage } from './render/stringStage.js';
import { renderEraStages } from './render/eraStages.js';
import { initFxOverlay, renderFxOverlay } from './render/fxOverlay.js';
import { buildStaticDOM, bindEvents } from './ui/dom.js';
import { applyTheme, updateUI } from './ui/view.js';
import { logEntries, addLog, showToast } from './ui/effects.js';
import { initToyPlatform } from './platform/toy.js';

const MAX_CATCHUP_SEC = 7200;

function init() {
  const stage = document.getElementById('canvas-stage');
  const stringCanvas = document.getElementById('string-canvas');
  const stringCtx = stringCanvas.getContext('2d');

  const eraCanvases = {
    brane: document.getElementById('brane-canvas'),
    braneCtx: document.getElementById('brane-canvas')?.getContext('2d') || null,
    cy: document.getElementById('cy-canvas'),
    cyCtx: document.getElementById('cy-canvas')?.getContext('2d') || null,
    dual: document.getElementById('dual-canvas'),
    dualCtx: document.getElementById('dual-canvas')?.getContext('2d') || null,
    m: document.getElementById('m-canvas'),
    mCtx: document.getElementById('m-canvas')?.getContext('2d') || null,
  };

  const resizeAll = () => {
    fitCanvas(stringCanvas, stringCtx);
    fitCanvas(eraCanvases.brane, eraCanvases.braneCtx);
    fitCanvas(eraCanvases.cy, eraCanvases.cyCtx);
    fitCanvas(eraCanvases.dual, eraCanvases.dualCtx);
    fitCanvas(eraCanvases.m, eraCanvases.mCtx);
  };

  buildStaticDOM();
  bindEvents(resizeAll);
  initFxOverlay();
  resizeAll();
  window.addEventListener('resize', resizeAll);

  let hasLocalSave = false;
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    if (saved) hasLocalSave = loadFromString(saved, true, applyTheme);
  } catch { /* ignore storage errors */ }

  initToyPlatform({
    hasLocalSave,
    onRefresh: updateUI,
    onEncodeSave: encodeSave,
    onLoadSave: (str) => loadFromString(str, true, applyTheme),
  });

  applyTheme();
  if (logEntries.length === 0) addLog(SCALE_MILESTONES[store.state.milestoneIdx || 0].lore);
  updateUI();

  let lastWall = Date.now();
  let lastRender = performance.now();
  let geoTime = 0;
  let uiAccum = 0;
  let saveAccum = 0;

  /** 按真实墙钟时间推进模拟；短间隔直接步进，长后台挂起自动分步补算 */
  function stepSimulation(notifyCatchup = false) {
    const nowWall = Date.now();
    const rawElapsed = Math.max(0, (nowWall - lastWall) / 1000);
    if (rawElapsed <= 0) return 0;
    lastWall = nowWall;

    const elapsed = Math.min(MAX_CATCHUP_SEC, rawElapsed);
    const prevEp = store.state.logEp;

    if (elapsed <= 0.5) {
      tickLogic(elapsed);
    } else {
      const steps = Math.min(120, Math.max(2, Math.ceil(elapsed / 0.5)));
      const subDt = elapsed / steps;
      for (let i = 0; i < steps; i++) tickLogic(subDt);
    }

    if (notifyCatchup && elapsed >= 15) {
      const gained = logSub(store.state.logEp, prevEp);
      if (gained > -1e200) {
        showToast('后台演化', `${fmtTime(elapsed)} · +${fmtLogHTML(gained)} ${SYM.Ep}`);
        addLog(`后台运行 ${fmtTime(elapsed)}，能量已连续同步。`);
      }
    }

    saveAccum += elapsed;
    if (saveAccum >= 10) {
      saveToStorage();
      saveAccum = 0;
    }
    return elapsed;
  }

  // 后台低功耗逻辑心跳：页面隐藏时持续推进演化与存档，不空耗绘制资源
  setInterval(() => {
    if (document.hidden) {
      stepSimulation(false);
    }
  }, 500);

  const onResume = () => {
    if (!document.hidden) {
      stepSimulation(true);
      lastRender = performance.now();
      updateUI();
    } else {
      stepSimulation(false);
      saveToStorage();
    }
  };
  document.addEventListener('visibilitychange', onResume);
  window.addEventListener('focus', () => {
    stepSimulation(true);
    updateUI();
  });
  window.addEventListener('pageshow', () => {
    stepSimulation(true);
    updateUI();
  });
  window.addEventListener('pagehide', () => {
    stepSimulation(false);
    saveToStorage();
  });

  function loop(now) {
    const dtRender = Math.min(0.1, Math.max(0, (now - lastRender) / 1000));
    lastRender = now;
    geoTime += dtRender;

    const dtSim = stepSimulation(false);
    const pal = getPalette();
    renderStringStage(stage, stringCtx, dtRender, geoTime, pal);
    renderEraStages(eraCanvases, dtRender, geoTime, pal);
    renderFxOverlay(dtRender);

    uiAccum += dtSim || dtRender;
    if (uiAccum >= 0.1) {
      updateUI();
      uiAccum = 0;
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

window.addEventListener('load', init);
