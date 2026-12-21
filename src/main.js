/**
 * 振弦纪 · 应用入口与主循环编排
 */
import { SCALE_MILESTONES } from './data/config.js';
import { SAVE_KEY, store } from './core/state.js';
import { saveToStorage, loadFromString, encodeSave } from './core/storage.js';
import { tickLogic } from './game/engine.js';
import { fitCanvas, getPalette } from './render/canvas.js';
import { renderStringStage } from './render/stringStage.js';
import { renderEraStages } from './render/eraStages.js';
import { initFxOverlay, renderFxOverlay } from './render/fxOverlay.js';
import { buildStaticDOM, bindEvents } from './ui/dom.js';
import { applyTheme, updateUI } from './ui/view.js';
import { logEntries, addLog } from './ui/effects.js';
import { initToyPlatform } from './platform/toy.js';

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

  let lastTime = performance.now();
  let geoTime = 0;
  let uiAccum = 0;
  let saveAccum = 0;

  function loop(now) {
    const dtReal = Math.min(0.25, (now - lastTime) / 1000);
    lastTime = now;
    geoTime += dtReal;

    tickLogic(dtReal);
    const pal = getPalette();
    renderStringStage(stage, stringCtx, dtReal, geoTime, pal);
    renderEraStages(eraCanvases, dtReal, geoTime, pal);
    renderFxOverlay(dtReal);

    uiAccum += dtReal;
    if (uiAccum >= 0.1) { updateUI(); uiAccum = 0; }
    saveAccum += dtReal;
    if (saveAccum >= 10) { saveToStorage(); saveAccum = 0; }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

window.addEventListener('load', init);
