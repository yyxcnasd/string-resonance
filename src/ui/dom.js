/**
 * 静态 DOM 构建、事件委托与快捷键绑定
 */
import { logSub, fmtLogHTML, SYM, pow10HTML } from '../core/math.js';
import {
  GEN_SPECS, WORLDSHEET_SPECS, SM_ROWS, COLLIDER_CHALLENGES, BRANE_SPECS,
  MANIFOLD_SPECS, TOPO_CHALLENGES, SUPERSTRING_THEORIES, FLUX_SEEDS,
  ACH_ROWS, SCALE_MILESTONES, SPEEDS,
} from '../data/config.js';
import { store, createFreshState, hasSM } from '../core/state.js';
import { playTick, playChime, playWarpChord } from '../core/audio.js';
import { encodeSave, saveToStorage, loadFromString } from '../core/storage.js';
import {
  getDimBoostReq, getDimBoostCap, getModuliTotal, getBraneQuota, getAssignedStrings,
  isBraneUnlocked, canUnlockT4, getCollisionPeriod,
  getQcdCap, getQcdCostLog, getHarmonicOdCap, getHarmonicOdCostLog,
  getRgFlowCap, getRgFlowCostLog, getBTensionCap, getBTensionCostLog,
  getGPumpCap, getGPumpCostLog, getTopoAmpCap, getTopoAmpCostLog,
} from '../game/formulas.js';
import {
  pluckString, collectAnomaly, triggerOverdrive, useSkill, buyGen, buyTickspeed,
  resetT0, doDimBoost, doCondense, doBraneAnchor, doCompactify, doTDuality,
  doSDuality, doFalseVacuumDecay, buyProtocol, doCosmicAscension,
  triggerCollision, finishOrAbortChallenge,
} from '../game/actions.js';
import { fx, addLog, clearLogs, showToast, playWarp } from './effects.js';
import { applyTheme, updateUI, renderStatsModal } from './view.js';
import { isToyMode, toggleToySpeed, renderToyModalState, checkToyInputSafety } from '../platform/toy.js';

const $ = (id) => document.getElementById(id);

export function switchTab(tabId, onResize) {
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
  document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === tabId));
  if (onResize) onResize();
}

export function buildStaticDOM() {
  // 生成器 D1–D8
  $('gen-list').innerHTML = GEN_SPECS.map((g, i) => `
    <div class="gen-row" id="gen-row-${i}">
      <div class="gen-title">
        <span class="gen-code">D${g.tier}</span>
        <span class="gen-name">${g.name}</span>
        <span class="gen-count" id="gen-count-${i}">0</span>
      </div>
      <span class="gen-mult" id="gen-mult-${i}">1.00×</span>
      <button class="buy-btn" id="gen-buy-${i}" data-buy="${i}" type="button">${fmtLogHTML(g.logC0)}</button>
      <div class="row-prog" id="gen-bar-${i}" style="width:0%;"></div>
    </div>
  `).join('');

  // 世界面量化
  $('ws-grid').innerHTML = WORLDSHEET_SPECS.map((ws) => `
    <button class="flat-item" id="ws-btn-${ws.id}" data-ws="${ws.id}" type="button">
      <span>${ws.name}<span class="flat-sub">${ws.desc}</span></span>
      <span class="flat-cost" id="ws-cost-${ws.id}">${fmtLogHTML(ws.logCost)}</span>
    </button>
  `).join('');

  // 4×4 标准模型
  $('sm-matrix').innerHTML = SM_ROWS.map((row, rIdx) => `
    <div class="matrix-head"><span>${row.title}</span><span id="sm-set-${rIdx}">0/4</span></div>
    <div class="sm-grid">
      ${row.nodes.map((n) => `
        <button class="sm-cell" id="sm-node-${n.id}" data-sm="${n.id}" type="button">
          <div class="sm-top"><span class="sm-sym">${n.sym}</span><span class="sm-cost" id="sm-cost-${n.id}">${fmtLogHTML(n.logCost)} ${SYM.Q}</span></div>
          <span class="sm-tag">${n.short}</span>
        </button>
      `).join('')}
    </div>
  `).join('');

  // Q 可重复强化
  $('q-rep-grid').innerHTML = `
    <button class="flat-item" id="btn-rep-qcd" type="button">
      <span>QCD 放大 <span id="lv-qcd" class="flat-cost">0</span><span class="flat-sub">全阶 ×1.25 / 级</span></span>
      <span class="flat-cost" id="cost-qcd">2 ${SYM.Q}</span>
    </button>
    <button class="flat-item" id="btn-rep-od" type="button">
      <span>谐波超频 <span id="lv-od" class="flat-cost">0</span><span class="flat-sub">弦频底数 +0.012</span></span>
      <span class="flat-cost" id="cost-od">5 ${SYM.Q}</span>
    </button>
    <button class="flat-item" id="btn-rep-rg" type="button">
      <span>重整化流 <span id="lv-rg" class="flat-cost">0</span><span class="flat-sub">公比 −0.8% / 级</span></span>
      <span class="flat-cost" id="cost-rg">100 ${SYM.Q}</span>
    </button>
  `;

  // 4 项对撞机实验
  $('ch-list').innerHTML = COLLIDER_CHALLENGES.map((ch) => `
    <div class="list-row" id="ch-card-${ch.id}">
      <div>
        <div class="list-title">${ch.name}</div>
        <div class="list-desc">${ch.rule} · 目标 ${fmtLogHTML(ch.targetLogEp)} ${SYM.Ep}</div>
        <div class="list-rew">${ch.reward}</div>
      </div>
      <button class="buy-btn" id="ch-btn-${ch.id}" data-ch="${ch.id}" type="button">进入</button>
    </div>
  `).join('');

  // 7 种 D-膜
  $('brane-list').innerHTML = BRANE_SPECS.map((b, i) => `
    <div class="list-row" id="brane-row-${i}">
      <div>
        <div class="list-title">${b.name}</div>
        <div class="list-desc">${b.effect}</div>
      </div>
      <div style="display:flex;align-items:center;gap:14px;">
        <span class="gen-mult" id="brane-req-${i}"></span>
        <div class="step-group">
          <button class="step-btn" id="brane-dec-${i}" data-bdec="${i}" type="button">−</button>
          <span class="step-val" id="brane-val-${i}">0</span>
          <button class="step-btn" id="brane-inc-${i}" data-binc="${i}" type="button">+</button>
        </div>
      </div>
    </div>
  `).join('');

  // 5 座经典卡拉比-丘流形
  $('man-grid').innerHTML = MANIFOLD_SPECS.map((m) => `
    <button class="flat-item" id="man-btn-${m.id}" data-man="${m.id}" type="button">
      <span>${m.name}<span class="flat-sub">${m.perk}</span></span>
      <span class="flat-cost" id="man-st-${m.id}">${m.reqCy}次</span>
    </button>
  `).join('');

  // 3 项拓扑挑战
  $('tc-list').innerHTML = TOPO_CHALLENGES.map((tc) => `
    <div class="list-row" id="tc-card-${tc.id}">
      <div>
        <div class="list-title">${tc.name}</div>
        <div class="list-desc">${tc.rule} · 目标 ${fmtLogHTML(tc.targetLogEp)} ${SYM.Ep}</div>
        <div class="list-rew">${tc.reward}</div>
      </div>
      <button class="buy-btn" id="tc-btn-${tc.id}" data-tc="${tc.id}" type="button">进入</button>
    </div>
  `).join('');

  // 5×3 超弦统一挑战
  $('ss-list').innerHTML = SUPERSTRING_THEORIES.map((th) => `
    <div class="list-row" id="ss-card-${th.id}">
      <div>
        <div class="list-title">${th.name} <span id="ss-tier-${th.id}" style="font-family:var(--font-mono);font-size:11px;color:var(--ink-3);">0/3</span></div>
        <div class="list-desc" id="ss-line-${th.id}">${th.rule} · 目标 ${fmtLogHTML(th.targets[0])}</div>
        <div class="list-rew">${th.reward}</div>
      </div>
      <button class="buy-btn" id="ss-btn-${th.id}" data-ss="${th.id}" type="button">T1</button>
    </div>
  `).join('');

  // 4 个并发景观子宇宙
  $('uni-grid').innerHTML = [0, 1, 2, 3].map((i) => `
    <div class="uni-row" id="uni-card-${i}">
      <div class="uni-head">
        <span>子宇宙 #${i + 1}</span>
        <button class="text-btn" data-reroll="${i}" type="button">调谐</button>
      </div>
      <div id="uni-val-${i}" class="uni-val">${pow10HTML(100)}</div>
      <div id="uni-seed-${i}" class="uni-seed">词条</div>
      <div class="hairline-track"><div id="uni-bar-${i}" class="hairline-fill"></div></div>
    </div>
  `).join('');

  // 成就 6×5
  $('ach-matrix').innerHTML = ACH_ROWS.map((row, rIdx) => `
    <div class="matrix-head"><span>${row.title}</span><span id="ach-set-${rIdx}">0/5</span></div>
    <div class="ach-grid">
      ${row.items.map((it) => `<div class="ach-cell" id="ach-tile-${it.id}" data-aid="${it.id}">${it.name}</div>`).join('')}
    </div>
  `).join('');
}

export function bindEvents(onResize) {
  const stage = $('canvas-stage');
  const smMap = Object.fromEntries(SM_ROWS.flatMap((r) => r.nodes).map((n) => [n.id, n]));
  const achMap = Object.fromEntries(ACH_ROWS.flatMap((r) => r.items).map((it) => [it.id, it]));

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab, onResize));
  });
  $('compass').addEventListener('click', (e) => {
    if (e.currentTarget.dataset.targetTab) switchTab(e.currentTarget.dataset.targetTab, onResize);
  });

  // 弦室交互（仅鼠标显示瞄准细线，触控端加大涨落点击热区）
  const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
  const hintEl = $('stage-hint');
  if (hintEl && isCoarse) hintEl.textContent = '轻触弦面拨弦 · 在琥珀相位弧内击中 ×3';

  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const rect = stage.getBoundingClientRect();
    fx.cursorX = e.clientX - rect.left;
    fx.cursorY = e.clientY - rect.top;
  });
  stage.addEventListener('pointerleave', () => { fx.cursorX = -1; fx.cursorY = -1; });
  stage.addEventListener('pointerdown', (e) => {
    const rect = stage.getBoundingClientRect();
    const px = e.clientX - rect.left, py = e.clientY - rect.top;
    const hitR = e.pointerType === 'touch' ? 42 : 28;
    if (fx.anomaly && Math.hypot(px - fx.anomaly.x, py - fx.anomaly.y) <= hitR) collectAnomaly();
    else pluckString(px, py);
    updateUI();
  });
  window.addEventListener('orientationchange', () => setTimeout(() => onResize && onResize(), 120));

  // 键盘快捷键
  window.addEventListener('keydown', (e) => {
    if (e.target.matches('textarea, input')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      pluckString(stage.clientWidth / 2, stage.clientHeight / 2);
      updateUI();
    } else if (e.code === 'KeyE') { triggerOverdrive(); updateUI(); }
    else if (e.code === 'KeyF') { if (collectAnomaly()) updateUI(); }
    else if (e.code === 'KeyZ') { useSkill(0, updateUI); updateUI(); }
    else if (e.code === 'KeyX') { useSkill(1, updateUI); updateUI(); }
    else if (e.code === 'KeyC') { useSkill(2, updateUI); updateUI(); }
    else if (e.code === 'KeyB' && store.state.dimBoosts < getDimBoostCap() && store.state.genBought[3] >= getDimBoostReq()) { doDimBoost(); updateUI(); }
    else if (e.code === 'KeyM' && hasSM('s')) {
      buyTickspeed(true, true);
      for (let i = 7; i >= 0; i--) buyGen(i, 'max', true);
      playTick(); updateUI();
    } else if (/^Digit[1-8]$/.test(e.code)) {
      if (buyGen(Number(e.code.slice(5)) - 1, store.state.buyMode)) updateUI();
    }
  });

  // 过载与谐振技
  $('btn-overdrive').addEventListener('click', () => { triggerOverdrive(); updateUI(); });
  for (let i = 0; i < 3; i++) $(`btn-skill-${i}`).addEventListener('click', () => { useSkill(i, updateUI); updateUI(); });

  // 购买模式与自动购买
  $('buy-mode-group').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bmode]');
    if (!btn) return;
    store.state.buyMode = btn.dataset.bmode;
    playTick(); updateUI();
  });
  $('auto-line').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-auto]');
    if (!btn) return;
    store.state.autoOn[btn.dataset.auto] = !store.state.autoOn[btn.dataset.auto];
    playTick(); updateUI();
  });

  // 生成器 / 弦频 / 世界面 / 滑块
  $('gen-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-buy]');
    if (btn && buyGen(Number(btn.dataset.buy), store.state.buyMode)) updateUI();
  });
  $('btn-buy-ts').addEventListener('click', () => {
    buyTickspeed(store.state.buyMode === 'max' || hasSM('s')); updateUI();
  });
  $('btn-buy-max-all').addEventListener('click', () => {
    buyTickspeed(true, true);
    for (let i = 7; i >= 0; i--) buyGen(i, 'max', true);
    playTick(); updateUI();
  });
  $('ws-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ws]');
    if (!btn) return;
    const id = Number(btn.dataset.ws);
    if (store.state.worldsheetBought[id]) return;
    const cost = WORLDSHEET_SPECS[id].logCost;
    if (store.state.logEp >= cost) {
      store.state.logEp = logSub(store.state.logEp, cost);
      store.state.worldsheetBought[id] = true;
      playChime();
      addLog(`世界面已量化：${WORLDSHEET_SPECS[id].name}（全阶 ×1.70）。`);
      updateUI();
    }
  });
  $('alpha-slider').addEventListener('input', (e) => { store.state.alphaPrime = parseFloat(e.target.value) || 1.0; updateUI(); });
  $('flux-slider').addEventListener('input', (e) => { store.state.fluxRatio = parseFloat(e.target.value) || 0.5; updateUI(); });

  // 转生按钮
  $('btn-dimboost').addEventListener('click', () => { doDimBoost(); updateUI(); });
  $('btn-condense').addEventListener('click', () => { doCondense(); updateUI(); });
  $('btn-brane').addEventListener('click', () => { doBraneAnchor(); updateUI(); });
  $('btn-cy').addEventListener('click', () => { doCompactify(); updateUI(); });
  $('btn-unlock-t4').addEventListener('click', () => {
    if (canUnlockT4()) {
      store.state.t4Unlocked = true;
      playWarpChord();
      playWarp('TRIPLE DUALITY', '三重对偶');
      addLog('击穿双精度浮点边界，三重对偶开启。');
      updateUI();
    }
  });

  // 标准模型 & 可重复强化
  const smInsp = $('sm-inspector');
  $('sm-matrix').addEventListener('pointerover', (e) => {
    const cell = e.target.closest('[data-sm]');
    if (cell && smMap[cell.dataset.sm]) smInsp.innerHTML = smMap[cell.dataset.sm].detail;
  });
  $('sm-matrix').addEventListener('click', (e) => {
    const cell = e.target.closest('[data-sm]');
    if (!cell) return;
    const node = smMap[cell.dataset.sm];
    if (!node) return;
    smInsp.innerHTML = node.detail;
    if (store.state.smUnlocked.includes(node.id)) return;
    if (store.state.logQ >= node.logCost) {
      store.state.logQ = logSub(store.state.logQ, node.logCost);
      store.state.smUnlocked.push(node.id);
      playChime([440, 659.25, 880]);
      addLog(`点亮标准模型：${node.detail.split('：')[0]}。`);
      updateUI();
    }
  });
  $('btn-rep-qcd').addEventListener('click', () => {
    if (store.state.qcdAmpLv >= getQcdCap()) return;
    const c = getQcdCostLog();
    if (store.state.logQ + 1e-12 >= c) { store.state.logQ = logSub(store.state.logQ, c); store.state.qcdAmpLv++; playTick(); updateUI(); }
  });
  $('btn-rep-od').addEventListener('click', () => {
    if (store.state.harmonicOdLv >= getHarmonicOdCap()) return;
    const c = getHarmonicOdCostLog();
    if (store.state.logQ + 1e-12 >= c) { store.state.logQ = logSub(store.state.logQ, c); store.state.harmonicOdLv++; playTick(); updateUI(); }
  });
  $('btn-rep-rg').addEventListener('click', () => {
    if (store.state.rgFlowLv >= getRgFlowCap()) return;
    const c = getRgFlowCostLog();
    if (store.state.logQ + 1e-12 >= c) { store.state.logQ = logSub(store.state.logQ, c); store.state.rgFlowLv++; playTick(); updateUI(); }
  });

  // 挑战
  $('ch-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ch]');
    if (!btn) return;
    const id = Number(btn.dataset.ch);
    if (store.state.activeChallenge === id) finishOrAbortChallenge(store.state.logEp >= COLLIDER_CHALLENGES[id].targetLogEp);
    else if (store.state.logTotalQ >= COLLIDER_CHALLENGES[id].reqLogQ) {
      store.state.activeChallenge = id; resetT0(false); addLog(`进入对撞实验：${COLLIDER_CHALLENGES[id].name}。`);
    }
    updateUI();
  });
  $('tc-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tc]');
    if (!btn) return;
    const id = Number(btn.dataset.tc);
    if (store.state.activeChallenge === 10 + id) finishOrAbortChallenge(store.state.logEp >= TOPO_CHALLENGES[id].targetLogEp);
    else if (store.state.compactCount >= TOPO_CHALLENGES[id].reqCy) {
      store.state.activeChallenge = 10 + id; store.state.tc3FlipTimer = 0; resetT0(false);
      addLog(`进入拓扑挑战：${TOPO_CHALLENGES[id].name}。`);
    }
    updateUI();
  });
  $('ss-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ss]');
    if (!btn) return;
    const id = Number(btn.dataset.ss), th = SUPERSTRING_THEORIES[id];
    if (store.state.activeChallenge === 20 + id) {
      const curT = store.state.ssTiers[id];
      finishOrAbortChallenge(curT < 3 && store.state.logEp >= th.targets[curT]);
    } else if (store.state.ssTiers[id] < 3 && store.state.activeChallenge === -1) {
      store.state.activeChallenge = 20 + id; resetT0(false);
      addLog(`进入超弦挑战：${th.name} T${store.state.ssTiers[id] + 1}。`);
    }
    updateUI();
  });
  $('btn-ch-complete').addEventListener('click', () => { finishOrAbortChallenge(true); updateUI(); });
  $('btn-ch-abort').addEventListener('click', () => { finishOrAbortChallenge(false); updateUI(); });

  // T2 D-膜
  $('brane-list').addEventListener('click', (e) => {
    const inc = e.target.closest('[data-binc]'), dec = e.target.closest('[data-bdec]');
    if (inc) {
      const idx = Number(inc.dataset.binc);
      if (isBraneUnlocked(idx) && getAssignedStrings() < getBraneQuota()) { store.state.braneAlloc[idx]++; playTick(); updateUI(); }
    } else if (dec) {
      const idx = Number(dec.dataset.bdec);
      if (store.state.braneAlloc[idx] > 0) { store.state.braneAlloc[idx]--; playTick(); updateUI(); }
    }
  });
  $('btn-reset-branes').addEventListener('click', () => { store.state.braneAlloc = [0, 0, 0, 0, 0, 0, 0]; playTick(); updateUI(); });
  document.querySelectorAll('[data-cmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.state.collisionMode = Number(btn.dataset.cmode);
      document.querySelectorAll('[data-cmode]').forEach((b) => b.classList.toggle('active', b === btn));
      playTick();
    });
  });
  $('btn-trigger-collision').addEventListener('click', () => {
    if (store.state.collisionTimer >= getCollisionPeriod()) { triggerCollision(false); updateUI(); }
  });
  $('btn-rep-btens').addEventListener('click', () => {
    if (store.state.bTensionLv >= getBTensionCap()) return;
    const c = getBTensionCostLog();
    if (store.state.logB + 1e-12 >= c) { store.state.logB = logSub(store.state.logB, c); store.state.bTensionLv++; playTick(); updateUI(); }
  });
  $('btn-rep-gpump').addEventListener('click', () => {
    if (store.state.gPumpLv >= getGPumpCap()) return;
    const c = getGPumpCostLog();
    if (store.state.logB + 1e-12 >= c) { store.state.logB = logSub(store.state.logB, c); store.state.gPumpLv++; playTick(); updateUI(); }
  });

  // T3 卡拉比-丘
  $('btn-h11-dec').addEventListener('click', () => { if (store.state.h11 > 0) { store.state.h11--; playTick(); updateUI(); } });
  $('btn-h11-inc').addEventListener('click', () => { if (store.state.h11 + store.state.h21 < getModuliTotal()) { store.state.h11++; playTick(); updateUI(); } });
  $('btn-h21-dec').addEventListener('click', () => { if (store.state.h21 > 0) { store.state.h21--; playTick(); updateUI(); } });
  $('btn-h21-inc').addEventListener('click', () => { if (store.state.h11 + store.state.h21 < getModuliTotal()) { store.state.h21++; playTick(); updateUI(); } });
  $('btn-mirror-flip').addEventListener('click', () => {
    [store.state.h11, store.state.h21] = [store.state.h21, store.state.h11];
    store.state.mirrorInertia = store.state.activeManifold === 4 ? 35 : 20;
    playChime([392, 523.3, 659.3]);
    addLog('触发镜像对称，霍奇数互换并保留双侧惯性。');
    updateUI();
  });
  $('btn-rep-topo').addEventListener('click', () => {
    if (store.state.topoAmpLv >= getTopoAmpCap()) return;
    const c = getTopoAmpCostLog();
    if (store.state.logT + 1e-12 >= c) { store.state.logT = logSub(store.state.logT, c); store.state.topoAmpLv++; playTick(); updateUI(); }
  });
  $('man-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-man]');
    if (!btn) return;
    const id = Number(btn.dataset.man);
    if (store.state.compactCount >= MANIFOLD_SPECS[id].reqCy) {
      store.state.activeManifold = id; playTick();
      addLog(`切换主紧致化流形：${MANIFOLD_SPECS[id].name}。`); updateUI();
    }
  });

  // T4 对偶 & T5 M-理论
  $('btn-t-dual').addEventListener('click', () => { doTDuality(); updateUI(); });
  $('btn-s-dual').addEventListener('click', () => { doSDuality(); updateUI(); });
  $('btn-sugra-q').addEventListener('click', () => {
    const c = Math.log10(5) + store.state.sugraQ * 0.7;
    if (store.state.sugraQ < 8 && store.state.logM >= c) { store.state.logM = logSub(store.state.logM, c); store.state.sugraQ++; playTick(); updateUI(); }
  });
  $('btn-sugra-t').addEventListener('click', () => {
    const c = Math.log10(10) + store.state.sugraT * 0.8;
    if (store.state.sugraT < 6 && store.state.logM >= c) { store.state.logM = logSub(store.state.logM, c); store.state.sugraT++; playTick(); updateUI(); }
  });
  $('btn-sugra-cap').addEventListener('click', () => {
    const c = Math.log10(25) + store.state.sugraCap * 0.9;
    if (store.state.sugraCap < 5 && store.state.logM >= c) { store.state.logM = logSub(store.state.logM, c); store.state.sugraCap++; playTick(); updateUI(); }
  });
  $('btn-false-vacuum').addEventListener('click', () => { doFalseVacuumDecay(); updateUI(); });
  for (let p = 0; p < 3; p++) $(`btn-proto-${p}`).addEventListener('click', () => { buyProtocol(p); updateUI(); });
  $('btn-ascend').addEventListener('click', () => { doCosmicAscension(); updateUI(); });
  $('uni-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-reroll]');
    if (!btn) return;
    const i = Number(btn.dataset.reroll);
    store.state.uniSeeds[i] = (store.state.uniSeeds[i] + 1) % FLUX_SEEDS.length;
    store.state.seedRerolls += 1;
    playTick(); updateUI();
  });

  // 成就检视
  const achInsp = $('ach-inspector');
  const showAch = (e) => {
    const tile = e.target.closest('[data-aid]');
    if (tile && achMap[tile.dataset.aid]) {
      achInsp.innerHTML = `${achMap[tile.dataset.aid].name}：${achMap[tile.dataset.aid].desc}`;
    }
  };
  $('ach-matrix').addEventListener('pointerover', showAch);
  $('ach-matrix').addEventListener('click', showAch);

  // 顶栏控制
  const cycleSpeed = () => {
    if (isToyMode()) {
      toggleToySpeed();
      return;
    }
    const i = SPEEDS.indexOf(store.state.speedMult);
    store.state.speedMult = SPEEDS[(i + 1) % SPEEDS.length];
    playTick(); updateUI();
  };
  $('btn-speed').addEventListener('click', cycleSpeed);
  $('btn-modal-speed').addEventListener('click', cycleSpeed);
  $('btn-audio').addEventListener('click', () => {
    store.state.audioEnabled = !store.state.audioEnabled;
    if (store.state.audioEnabled) playTick();
    updateUI();
  });
  $('btn-theme').addEventListener('click', () => {
    store.state.theme = store.state.theme === 'light' ? 'dark' : 'light';
    applyTheme(); saveToStorage();
  });

  // 存档弹窗
  const modal = $('save-modal'), ta = $('save-textarea');
  $('btn-save-modal').addEventListener('click', () => { renderStatsModal(); renderToyModalState(); ta.value = encodeSave(); modal.classList.add('open'); });
  $('btn-close-modal').addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });
  $('btn-reduce-motion').addEventListener('click', () => { store.state.reduceMotion = !store.state.reduceMotion; applyTheme(); saveToStorage(); });
  $('btn-copy-save').addEventListener('click', (e) => {
    ta.select();
    try { navigator.clipboard.writeText(ta.value); } catch { document.execCommand('copy'); }
    e.target.textContent = '已复制';
    setTimeout(() => { e.target.textContent = '复制'; }, 1600);
  });
  $('btn-import-save').addEventListener('click', async () => {
    const raw = ta.value.trim();
    if (!raw) { showToast('存档', '请输入存档码'); return; }
    if (isToyMode()) {
      const okSafe = await checkToyInputSafety(raw, 'save_import');
      if (!okSafe) return;
    }
    if (loadFromString(raw, false, applyTheme)) {
      saveToStorage(); modal.classList.remove('open'); showToast('存档', '已恢复进度'); updateUI();
    } else showToast('存档', '格式无效');
  });
  let confirmReset = false;
  $('btn-hard-reset').addEventListener('click', (e) => {
    if (!confirmReset) {
      confirmReset = true; e.target.textContent = '确认重置';
      setTimeout(() => { confirmReset = false; e.target.textContent = '重置'; }, 3000);
      return;
    }
    confirmReset = false; e.target.textContent = '重置';
    store.state = createFreshState(); saveToStorage(); modal.classList.remove('open');
    applyTheme(); clearLogs(); addLog(SCALE_MILESTONES[0].lore); updateUI();
  });
}
