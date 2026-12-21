/**
 * 视图刷新层：将状态映射为极简 DOM（渐进显现、精确公式排印）
 */
import {
  NEG_INF, logAdd, fmtLog, fmtLogHTML, fmtMultHTML, pow10HTML, fmtTime, SYM,
} from '../core/math.js';
import {
  GEN_SPECS, WORLDSHEET_SPECS, SM_ROWS, COLLIDER_CHALLENGES, BRANE_SPECS,
  MANIFOLD_SPECS, TOPO_CHALLENGES, SUPERSTRING_THEORIES, FLUX_SEEDS,
  ACH_ROWS, SCALE_MILESTONES, SKILL_SPECS, PROTO_COSTS,
} from '../data/config.js';
import { store, hasSM, hasCh, hasTC, hasAch, getTotalSSTiers } from '../core/state.js';
import {
  getEffectiveAlpha, getWorldsheetCount, isBraneUnlocked, getUnlockedBraneCount,
  getBraneQuota, getAssignedStrings, getCrossBranePairs, getUnlockedManifoldCount,
  getModuliTotal, getFluxStability, isThreeGenResonance, getTickspeedLog, getTickspeedCostLog,
  getResonanceMult, getGenMultLog, getRealEpsLog, calcBatchBuy, getDimBoostReq, getDimBoostCap,
  getQGainLog, getBGainLog, getTGainLog, canUnlockT4, getCollisionPeriod,
  isGenUnlocked, getDecayGainLog,
  getQcdCap, getQcdCostLog, getHarmonicOdCap, getHarmonicOdCostLog,
  getRgFlowCap, getRgFlowCostLog, getBTensionCap, getBTensionCostLog,
  getGPumpCap, getGPumpCostLog, getTopoAmpCap, getTopoAmpCostLog, getUCoreCap,
} from '../game/formulas.js';
import { getNextObjective } from '../game/objectives.js';
import { isToyMode, isToyFollowUnlocked } from '../platform/toy.js';

const $ = (id) => document.getElementById(id);
const IS_TOUCH = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

function setHTML(el, html) {
  if (el && el.__lastHtml !== html) {
    el.innerHTML = html;
    el.__lastHtml = html;
  }
}

function setText(el, txt) {
  if (el && el.__lastText !== txt) {
    el.textContent = txt;
    el.__lastText = txt;
  }
}

export function applyTheme() {
  const s = store.state;
  const tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.setAttribute('content', s.theme === 'light' ? '#F6F5F0' : '#0B0B0C');
  document.documentElement.setAttribute('data-theme', s.theme === 'light' ? 'light' : 'dark');
  $('btn-theme').textContent = s.theme === 'light' ? '深色' : '浅色';
  document.body.classList.toggle('reduce-motion', !!s.reduceMotion);
  const rm = $('btn-reduce-motion');
  if (rm) {
    rm.textContent = s.reduceMotion ? '减弱动效：开' : '减弱动效：关';
    rm.classList.toggle('active', !!s.reduceMotion);
  }
}

export function renderStatsModal() {
  const s = store.state;
  const hit = s.pluckCount > 0 ? ((s.sweetPlucks / s.pluckCount) * 100).toFixed(1) : '0.0';
  const rows = [
    ['时长', fmtTime(s.playSeconds)],
    [`最高 ${SYM.Ep}`, fmtLogHTML(s.logBestEp)],
    ['成就', `${s.achDone.length} / 30`],
    ['拨弦', String(s.pluckCount)],
    ['共振率', `${hit}%`],
    ['最高连击', String(s.maxCombo)],
    ['捕获涨落', String(s.anomaliesCaught)],
    ['凝聚', `${s.condenseCount} 次`],
    ['飞升周目', String(s.ascensions)],
  ];
  $('modal-stats').innerHTML = rows.map(([k, v]) =>
    `<div><div class="mstat-k">${k}</div><div class="mstat-v">${v}</div></div>`
  ).join('');
}

export function updateUI() {
  const s = store.state;

  // 渐进式页签（前期只显示「弦室」与「成就」，杜绝无用锁页签干扰）
  $('tbtn-sm').classList.toggle('hidden-tab', s.logBestEp < 10 && !s.t1Unlocked);
  $('tbtn-ch').classList.toggle('hidden-tab', !s.t1Unlocked);
  $('tbtn-brane').classList.toggle('hidden-tab', !s.t1Unlocked && !s.t2Unlocked);
  $('tbtn-cy').classList.toggle('hidden-tab', !s.t2Unlocked && !s.t3Unlocked);
  $('tbtn-dual').classList.toggle('hidden-tab', !s.t3Unlocked && !s.t4Unlocked);
  $('tbtn-m').classList.toggle('hidden-tab', !s.t4Unlocked && !s.t5Unlocked);

  const spd = $('btn-speed');
  const mSpd = $('btn-modal-speed');
  if (isToyMode()) {
    const unlocked = isToyFollowUnlocked();
    spd.style.display = 'inline-flex';
    spd.style.alignItems = 'center';
    spd.style.gap = '4px';
    if (!unlocked) {
      setHTML(spd, '<span>2×</span><svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="2.2" y="5.2" width="7.6" height="5.6" rx="1"/><path d="M3.8 5.2V3.6a2.2 2.2 0 0 1 4.4 0v1.6"/></svg>');
      spd.title = '关注 UP 主解锁 2× 演化流速';
      spd.classList.remove('active');
      spd.classList.add('toy-locked');
    } else {
      setText(spd, `${s.speedMult}×`);
      spd.title = '切换 1× / 2× 演化流速';
      spd.classList.toggle('active', s.speedMult > 1);
      spd.classList.remove('toy-locked');
    }
    if (mSpd) {
      setText(mSpd, unlocked ? `流速：${s.speedMult}×` : '流速：1×（关注解锁 2×）');
      mSpd.classList.toggle('active', unlocked && s.speedMult > 1);
    }
  } else {
    spd.style.display = s.t1Unlocked ? 'inline-block' : 'none';
    setText(spd, `${s.speedMult}×`);
    spd.classList.toggle('active', s.speedMult > 1);
    if (mSpd) {
      setText(mSpd, `流速：${s.speedMult}×`);
      mSpd.classList.toggle('active', s.speedMult > 1);
    }
  }
  setText($('btn-audio'), s.audioEnabled ? '音效' : '静音');
  $('btn-audio').classList.toggle('active', !s.audioEnabled);

  let curScale = SCALE_MILESTONES[0];
  for (const m of SCALE_MILESTONES) if (s.logBestEp >= m.logEp) curScale = m;
  setText($('scale-current'), curScale.label);

  // 主指标
  setHTML($('val-ep'), fmtLogHTML(s.logEp));
  setHTML($('val-eps'), `+${fmtLogHTML(getRealEpsLog(true))} /s`);
  const resEl = $('val-res');
  setText(resEl, `共振 ${getResonanceMult().toFixed(2)}×`);
  resEl.classList.toggle('accent-txt', s.resLevel >= 4 || s.odTimer > 0);

  // 次级货币
  $('row-q').classList.toggle('show', s.t1Unlocked);
  if (s.t1Unlocked) setHTML($('val-q'), `${fmtLogHTML(s.logQ)} <span style="color:var(--ink-3);font-size:11px;">(${s.condenseCount})</span>`);
  $('row-b').classList.toggle('show', s.t2Unlocked);
  if (s.t2Unlocked) setHTML($('val-b'), `${fmtLogHTML(s.logB)} <span style="color:var(--ink-3);font-size:11px;">(${s.braneCount})</span>`);
  $('row-t').classList.toggle('show', s.t3Unlocked);
  if (s.t3Unlocked) setHTML($('val-t'), `${fmtLogHTML(s.logT)} <span style="color:var(--ink-3);font-size:11px;">(${s.compactCount})</span>`);
  $('row-sd').classList.toggle('show', s.t4Unlocked);
  if (s.t4Unlocked) setHTML($('val-sd'), `${fmtLogHTML(s.logSD)} <span style="color:var(--ink-3);font-size:11px;">(U:${s.uCores})</span>`);
  $('row-m').classList.toggle('show', s.t5Unlocked);
  if (s.t5Unlocked) setHTML($('val-m'), `${fmtLogHTML(s.logM)} <span style="color:var(--ink-3);font-size:11px;">(${s.decayCount})</span>`);

  // 临时增益细条（仅激活时出现）
  const buffs = [];
  if (s.odTimer > 0) buffs.push(`泛音过载 ×4 · ${Math.ceil(s.odTimer)}s`);
  if (s.phaseLockTimer > 0) buffs.push(`锁相 ×3 · ${Math.ceil(s.phaseLockTimer)}s`);
  if (s.surgeTimer > 0) buffs.push(`张力跃迁 ×3 · ${Math.ceil(s.surgeTimer)}s`);
  if (s.warpSpeedTimer > 0) buffs.push(`加速 5× · ${Math.ceil(s.warpSpeedTimer)}s`);
  if (s.uBurstTimer > 0) buffs.push(`U-对偶 ×316 · ${Math.ceil(s.uBurstTimer)}s`);
  if (s.mirrorInertia > 0) buffs.push(`镜像惯性 · ${Math.ceil(s.mirrorInertia)}s`);
  const strip = $('status-strip');
  setHTML(strip, buffs.map((b) => `<span>${b}</span>`).join(''));
  strip.classList.toggle('show', buffs.length > 0);

  // 极简航标
  const obj = getNextObjective();
  setHTML($('compass-text'), obj.html);
  setText($('compass-pct'), `${Math.floor(obj.pct)}%`);
  $('compass-fill').style.width = `${Math.min(100, Math.max(0, obj.pct)).toFixed(1)}%`;
  $('compass').dataset.targetTab = obj.tab;

  $('stage-hint').classList.toggle('fade', s.pluckCount >= 4);

  // 过载细线与谐振技链接（10³ Eₚ 后浮现，满 100% 自动触发）
  const showResLine = s.logBestEp >= 3.0 || s.t1Unlocked || s.odTimer > 0;
  $('resonance-line').classList.toggle('show', showResLine);
  const odPct = s.odTimer > 0 ? (s.odTimer / 12) * 100 : s.odCharge;
  $('od-fill').style.width = `${Math.min(100, Math.max(0, odPct)).toFixed(1)}%`;
  const odBtn = $('btn-overdrive');
  if (s.odTimer > 0) {
    setText(odBtn, `泛音过载 ×4 · ${Math.ceil(s.odTimer)}s`);
    odBtn.disabled = true; odBtn.classList.add('on');
  } else {
    setText(odBtn, `过载 ${Math.floor(s.odCharge)}%`);
    odBtn.disabled = s.odCharge < 100;
    odBtn.classList.toggle('on', s.odCharge >= 100);
  }

  SKILL_SPECS.forEach((sp) => {
    const btn = $(`btn-skill-${sp.id}`);
    const unlocked = s.t1Unlocked || s.logBestEp >= sp.unlockLog
      || (sp.id === 1 && getWorldsheetCount() >= 2) || (sp.id === 2 && s.genBought[3] > 0);
    btn.classList.toggle('locked', !unlocked);
    if (!unlocked) return;
    const cd = s.skillCd[sp.id];
    const activeDur = sp.id === 1 ? s.phaseLockTimer : sp.id === 2 ? s.surgeTimer : 0;
    btn.disabled = cd > 0;
    btn.classList.toggle('on', activeDur > 0);
    setText(btn, activeDur > 0
      ? `${sp.name} ${Math.ceil(activeDur)}s`
      : cd > 0 ? `${sp.name} ${Math.ceil(cd)}s` : (IS_TOUCH ? sp.name : `${sp.name} [${sp.key}]`));
  });

  // 转生栈
  const reqD4 = getDimBoostReq();
  const dbCap = getDimBoostCap();
  const dbCapped = s.dimBoosts >= dbCap;
  const dbReady = !dbCapped && s.genBought[3] >= reqD4;
  $('box-dimboost').classList.toggle('show', s.genBought[2] > 0 || s.genBought[3] > 0 || s.dimBoosts > 0);
  setText($('dimboost-meta'), dbCapped ? `上限 ${dbCap}/${dbCap}` : `D4 ${s.genBought[3]}/${reqD4}`);
  setText($('dimboost-note'), dbCapped
    ? `第 ${s.dimBoosts}/${dbCap} 层 · 全阶 ×${fmtLog(s.dimBoosts * Math.log10(2.0))}（推进纪元拓展上限）`
    : `第 ${s.dimBoosts}/${dbCap} 层 · 全阶 ×${fmtLog(s.dimBoosts * Math.log10(2.0))} → ×${fmtLog((s.dimBoosts + 1) * Math.log10(2.0))}`);
  const btnDb = $('btn-dimboost');
  btnDb.disabled = !dbReady; btnDb.classList.toggle('ready', dbReady);
  setText(btnDb, dbCapped ? '已达当前上限' : '跃迁 · 全阶 ×2.00');

  const qGain = getQGainLog();
  const cReady = qGain > NEG_INF / 2 && s.activeChallenge === -1;
  $('box-condense').classList.toggle('show', s.logBestEp >= 9.5 || s.t1Unlocked);
  setHTML($('condense-meta'), cReady ? `总 ${fmtLogHTML(logAdd(s.logQ, qGain))}` : `${pow10HTML(12)} ${SYM.Ep}`);
  const btnC = $('btn-condense');
  btnC.disabled = !cReady; btnC.classList.toggle('ready', cReady);
  setHTML(btnC, cReady ? `凝聚 (+${fmtLogHTML(qGain)} ${SYM.Q})` : `需 ${pow10HTML(12)} ${SYM.Ep}`);

  const bGain = getBGainLog();
  const bReady = bGain > NEG_INF / 2;
  $('box-brane').classList.toggle('show', s.challengesDone.length === 4 || s.t2Unlocked);
  const btnB = $('btn-brane');
  btnB.disabled = !bReady; btnB.classList.toggle('ok', bReady);
  setHTML(btnB, bReady ? `锚定 (+${fmtLogHTML(bGain)} ${SYM.B})` : `需 ${pow10HTML(36)} ${SYM.Ep} · ${pow10HTML(6)} ${SYM.Q}`);

  const tGain = getTGainLog();
  const tReady = tGain > NEG_INF / 2;
  $('box-cy').classList.toggle('show', getUnlockedBraneCount() >= 6 || s.t3Unlocked);
  const btnCy = $('btn-cy');
  btnCy.disabled = !tReady; btnCy.classList.toggle('ready', tReady);
  setHTML(btnCy, tReady ? `紧致化 (+${fmtLogHTML(tGain)} ${SYM.T})` : `需七膜 · ${pow10HTML(100)} ${SYM.Ep}`);

  const t4Ready = canUnlockT4();
  $('box-dual').classList.toggle('show', !s.t4Unlocked && s.topoChallengesDone.length >= 2);
  const btnT4 = $('btn-unlock-t4');
  btnT4.disabled = !t4Ready; btnT4.classList.toggle('ready', t4Ready);

  // 弦频加速
  const showTs = s.logBestEp >= 2.2 || s.tickspeedBought > 0 || s.t1Unlocked;
  $('ts-row').classList.toggle('hidden', !showTs);
  if (showTs) {
    const tsCost = getTickspeedCostLog();
    setText($('ts-lv'), `Lv.${s.tickspeedBought}`);
    setHTML($('ts-mult'), s.activeChallenge === 3 ? '已禁用' : fmtMultHTML(getTickspeedLog()));
    const btnTs = $('btn-buy-ts');
    setHTML(btnTs, fmtLogHTML(tsCost));
    btnTs.disabled = s.logEp + 1e-12 < tsCost || s.activeChallenge === 3;
  }
  $('btn-buy-max-all').style.display = hasSM('s') ? 'inline-block' : 'none';
  document.querySelectorAll('[data-bmode]').forEach((b) => b.classList.toggle('active', b.dataset.bmode === s.buyMode));

  // 自动购买开关
  const anyAuto = hasSM('u') || hasSM('d') || hasSM('W') || hasSM('Z') || hasSM('nu_mu');
  $('auto-line').classList.toggle('show', anyAuto);
  if (anyAuto) {
    [['d12', 'u'], ['d34', 'd'], ['d56', 'W'], ['d78', 'Z'], ['ts', 'nu_mu']].forEach(([k, smId]) => {
      const el = $(`auto-${k}`);
      el.style.display = hasSM(smId) ? 'inline-block' : 'none';
      el.classList.toggle('ok', !!s.autoOn[k]);
    });
  }

  // 生成器 D1–D8（先只有拨弦 → 4 Eₚ 浮现 D1 → 买下后再逐步揭示后续）
  const showGenHeader = s.logBestEp >= 0.6 || s.genBought[0] > 0 || s.t1Unlocked;
  $('gen-sec-head').style.display = showGenHeader ? 'flex' : 'none';
  const totalBought = s.genBought.reduce((a, b) => a + b, 0);
  $('buy-mode-group').style.display = (totalBought >= 12 || s.t1Unlocked) ? 'flex' : 'none';

  GEN_SPECS.forEach((g, i) => {
    const row = $(`gen-row-${i}`);
    if (i === 0 && !showGenHeader) {
      row.classList.add('hidden');
      return;
    }
    const unl = isGenUnlocked(i);
    if (!unl) {
      row.classList.add('hidden');
      return;
    }
    row.classList.remove('hidden', 'locked');

    setHTML($(`gen-count-${i}`), fmtLogHTML(s.logGenAmt[i]));
    setHTML($(`gen-mult-${i}`), fmtMultHTML(getGenMultLog(i)));
    $(`gen-bar-${i}`).style.width = `${(s.genBought[i] % 10) * 10}%`;
    const btn = $(`gen-buy-${i}`);
    if (!unl) { setHTML(btn, '—'); btn.disabled = true; }
    else {
      const b = calcBatchBuy(i, s.buyMode);
      setHTML(btn, s.buyMode === '1' || b.affordable === 0
        ? fmtLogHTML(b.costLog)
        : `${fmtLogHTML(b.costLog)} <span style="opacity:.65">+${b.affordable}</span>`);
      btn.disabled = b.affordable === 0;
    }
  });

  // α′ 延后至理解基础之后（10⁵ Eₚ 或 D3 已购），世界面在 10³ Eₚ 出现
  $('alpha-block').classList.toggle('show', s.genBought[2] > 0 || s.logBestEp >= 5.0 || s.t1Unlocked);
  const a = getEffectiveAlpha();
  const slider = $('alpha-slider');
  slider.min = hasCh(1) ? '0.15' : '0.2'; slider.max = hasCh(1) ? '6.0' : '5.0';
  slider.disabled = s.activeChallenge === 1;
  $('alpha-val').textContent = `${a.toFixed(2)}${s.activeChallenge === 1 ? ' · 锁定' : ''}`;
  $('alpha-eff-click').textContent = `拨弦 ${Math.pow(a, -0.35).toFixed(2)}×`;
  $('alpha-eff-high').textContent = `D4–D8 ${Math.pow(a, 0.55).toFixed(2)}×`;
  $('alpha-eff-cost').textContent = `造价 ${Math.pow(a, -0.15).toFixed(2)}×`;

  $('ws-block').classList.toggle('show', s.logBestEp >= 3.0 || getWorldsheetCount() > 0 || s.t1Unlocked);
  $('ws-summary').textContent = `${getWorldsheetCount()} / 4`;
  WORLDSHEET_SPECS.forEach((ws) => {
    const btn = $(`ws-btn-${ws.id}`);
    const done = s.worldsheetBought[ws.id];
    btn.classList.toggle('done', done);
    btn.disabled = done || s.logEp < ws.logCost;
    setHTML($(`ws-cost-${ws.id}`), done ? '已激活' : fmtLogHTML(ws.logCost));
  });

  // 标准模型
  $('sm-locked-hint').style.display = s.t1Unlocked ? 'none' : 'block';
  $('sm-content').style.display = s.t1Unlocked ? 'block' : 'none';
  let anySm = false;
  if (s.t1Unlocked) {
    SM_ROWS.forEach((row, rIdx) => {
      const cnt = row.nodes.filter((n) => hasSM(n.id)).length;
      const setEl = $(`sm-set-${rIdx}`);
      setEl.textContent = cnt === 4 ? '套装 ×1.65' : `${cnt}/4`;
      setEl.classList.toggle('ok', cnt === 4);
      row.nodes.forEach((n) => {
        const btn = $(`sm-node-${n.id}`);
        const done = hasSM(n.id);
        const can = !done && s.logQ >= n.logCost;
        btn.classList.toggle('done', done);
        btn.classList.toggle('can', can);
        if (can) anySm = true;
        setHTML($(`sm-cost-${n.id}`), done ? '✓' : `${fmtLogHTML(n.logCost)} ${SYM.Q}`);
      });
    });
    const qcdCap = getQcdCap();
    const cQcd = getQcdCostLog();
    setText($('lv-qcd'), `Lv.${s.qcdAmpLv}/${qcdCap}`);
    setHTML($('cost-qcd'), s.qcdAmpLv >= qcdCap ? '上限' : `${fmtLogHTML(cQcd)} ${SYM.Q}`);
    $('btn-rep-qcd').disabled = s.qcdAmpLv >= qcdCap || s.logQ + 1e-12 < cQcd;

    const odCap = getHarmonicOdCap();
    const cOd = getHarmonicOdCostLog();
    setText($('lv-od'), `Lv.${s.harmonicOdLv}/${odCap}`);
    setHTML($('cost-od'), s.harmonicOdLv >= odCap ? '上限' : `${fmtLogHTML(cOd)} ${SYM.Q}`);
    $('btn-rep-od').disabled = s.harmonicOdLv >= odCap || s.logQ + 1e-12 < cOd;

    const rgCap = getRgFlowCap();
    const cRg = getRgFlowCostLog();
    setText($('lv-rg'), `Lv.${s.rgFlowLv}/${rgCap}`);
    setHTML($('cost-rg'), s.rgFlowLv >= rgCap ? '满' : `${fmtLogHTML(cRg)} ${SYM.Q}`);
    $('btn-rep-rg').disabled = s.rgFlowLv >= rgCap || s.logQ + 1e-12 < cRg;
  }
  $('dot-sm').classList.toggle('show', anySm);

  // 对撞机
  $('ch-locked-hint').style.display = s.t1Unlocked ? 'none' : 'block';
  $('ch-content').style.display = s.t1Unlocked ? 'block' : 'none';
  let anyCh = false;
  if (s.t1Unlocked) {
    COLLIDER_CHALLENGES.forEach((ch) => {
      const card = $(`ch-card-${ch.id}`), btn = $(`ch-btn-${ch.id}`);
      const done = hasCh(ch.id), run = s.activeChallenge === ch.id;
      card.classList.toggle('done', done); card.classList.toggle('running', run);
      const can = s.logTotalQ >= ch.reqLogQ && s.activeChallenge === -1;
      if (!done && can) anyCh = true;
      btn.disabled = !run && !can;
      setHTML(btn, run ? (s.logEp >= ch.targetLogEp ? '完成' : '退出')
        : (done ? '重玩' : (can ? '进入' : `需 ${fmtLogHTML(ch.reqLogQ)} ${SYM.Q}`)));
    });
  }
  $('dot-ch').classList.toggle('show', anyCh);

  // 当前挑战顶栏
  const cbar = $('challenge-bar');
  if (s.activeChallenge >= 0) {
    let name = '', target = 0;
    if (s.activeChallenge < 4) { name = COLLIDER_CHALLENGES[s.activeChallenge].name; target = COLLIDER_CHALLENGES[s.activeChallenge].targetLogEp; }
    else if (s.activeChallenge < 13) { name = TOPO_CHALLENGES[s.activeChallenge - 10].name; target = TOPO_CHALLENGES[s.activeChallenge - 10].targetLogEp; }
    else {
      const idx = s.activeChallenge - 20;
      const curT = Math.min(2, s.ssTiers[idx]);
      name = `${SUPERSTRING_THEORIES[idx].name} T${curT + 1}`;
      target = SUPERSTRING_THEORIES[idx].targets[curT];
    }
    cbar.classList.add('show');
    setHTML($('ch-banner-text'), `${name} · ${fmtLogHTML(s.logEp)} / ${fmtLogHTML(target)} ${SYM.Ep}`);
    $('btn-ch-complete').style.display = s.logEp >= target ? 'inline-block' : 'none';
  } else cbar.classList.remove('show');

  // T2 膜空间
  $('brane-locked-hint').style.display = s.t2Unlocked ? 'none' : 'block';
  $('brane-content').style.display = s.t2Unlocked ? 'block' : 'none';
  let anyB = false;
  if (s.t2Unlocked) {
    const used = getAssignedStrings(), quota = getBraneQuota(), pairs = getCrossBranePairs();
    if (used < quota) anyB = true;
    $('brane-quota-label').textContent = `开弦端点 ${used} / ${quota} · 交叉共振 ${pairs}/6`;
    $('brane-hud-right').textContent = `${pairs} 对共振`;
    BRANE_SPECS.forEach((b, i) => {
      const unl = isBraneUnlocked(i);
      $(`brane-row-${i}`).style.opacity = unl ? '1' : '0.35';
      $(`brane-req-${i}`).innerHTML = unl ? '' : `需 ${fmtLogHTML(b.reqLogB)} ${SYM.B}`;
      $(`brane-val-${i}`).textContent = String(s.braneAlloc[i]);
      $(`brane-dec-${i}`).disabled = !unl || s.braneAlloc[i] <= 0;
      $(`brane-inc-${i}`).disabled = !unl || used >= quota;
    });
    const hasD2 = isBraneUnlocked(2);
    $('holo-module').classList.toggle('show', hasD2);
    if (hasD2) {
      $('val-graviton').innerHTML = fmtLogHTML(s.logGraviton);
      $('val-holo').innerHTML = fmtLogHTML(s.logHolo);
      $('holo-mult-lbl').innerHTML = `全阶 ${fmtMultHTML(s.logHolo > 0 ? 0.58 * s.logHolo : 0)}`;
    }
    const hasD4 = isBraneUnlocked(4);
    $('collision-module').classList.toggle('show', hasD4);
    if (hasD4) {
      const period = getCollisionPeriod(), ready = s.collisionTimer >= period;
      if (ready) anyB = true;
      $('collision-fill').style.width = `${Math.min(100, (s.collisionTimer / period) * 100).toFixed(1)}%`;
      $('collision-timer-lbl').textContent = ready ? '就绪' : `${Math.ceil(period - s.collisionTimer)}s`;
      const btnCol = $('btn-trigger-collision');
      btnCol.disabled = !ready; btnCol.textContent = ready ? '触发碰撞' : '充能中';
    }
    const btCap = getBTensionCap();
    const cBt = getBTensionCostLog();
    setText($('lv-btens'), `Lv.${s.bTensionLv}/${btCap}`);
    setHTML($('cost-btens'), s.bTensionLv >= btCap ? '上限' : `${fmtLogHTML(cBt)} ${SYM.B}`);
    $('btn-rep-btens').disabled = s.bTensionLv >= btCap || s.logB + 1e-12 < cBt;
    const gpCap = getGPumpCap();
    const cGp = getGPumpCostLog();
    setText($('lv-gpump'), `Lv.${s.gPumpLv}/${gpCap}`);
    setHTML($('cost-gpump'), s.gPumpLv >= gpCap ? '上限' : `${fmtLogHTML(cGp)} ${SYM.B}`);
    $('btn-rep-gpump').disabled = s.gPumpLv >= gpCap || s.logB + 1e-12 < cGp;
  }
  $('dot-brane').classList.toggle('show', anyB);

  // T3 紧致化
  $('cy-locked-hint').style.display = s.t3Unlocked ? 'none' : 'block';
  $('cy-content').style.display = s.t3Unlocked ? 'block' : 'none';
  let anyCy = false;
  if (s.t3Unlocked) {
    const tot = getModuliTotal(), used = s.h11 + s.h21, diff = Math.abs(s.h11 - s.h21);
    if (used < tot) anyCy = true;
    const threeGen = diff === 3 ? (s.activeManifold === 3 ? ' · 三代 81×' : ' · 三代 27×') : '';
    const inertia = s.mirrorInertia > 0 ? ` · 惯性 ${Math.ceil(s.mirrorInertia)}s` : '';
    $('hodge-status').innerHTML = `模点 ${used}/${tot} · |${SYM.chi}|/2 = ${diff}${threeGen}${inertia}`;
    $('cy-hud-left').textContent = MANIFOLD_SPECS[s.activeManifold]?.name || '五次超曲面';
    $('cy-hud-right').textContent = isThreeGenResonance() ? '三代共振' : `稳定度 ${getFluxStability().toFixed(2)}`;
    $('val-h11').textContent = String(s.h11);
    $('val-h21').textContent = s.activeChallenge === 11 ? '禁用' : String(s.h21);
    $('btn-h11-dec').disabled = s.h11 <= 0;
    $('btn-h11-inc').disabled = used >= tot;
    $('btn-h21-dec').disabled = s.h21 <= 0 || s.activeChallenge === 11;
    $('btn-h21-inc').disabled = used >= tot || s.activeChallenge === 11;
    $('flux-stab-lbl').textContent = `稳定度 ${getFluxStability().toFixed(2)}`;
    $('flux-slider').disabled = s.activeChallenge === 10;
    const topoCap = getTopoAmpCap();
    const cTopo = getTopoAmpCostLog();
    setText($('lv-topo'), `Lv.${s.topoAmpLv}/${topoCap}`);
    setHTML($('cost-topo'), s.topoAmpLv >= topoCap ? '上限' : `${fmtLogHTML(cTopo)} ${SYM.T}`);
    $('btn-rep-topo').disabled = s.topoAmpLv >= topoCap || s.logT + 1e-12 < cTopo;
    if (s.topoAmpLv < topoCap && s.logT + 1e-12 >= cTopo) anyCy = true;
    $('man-count-lbl').textContent = `${getUnlockedManifoldCount()} / 5`;
    MANIFOLD_SPECS.forEach((m) => {
      const btn = $(`man-btn-${m.id}`), unl = s.compactCount >= m.reqCy;
      btn.disabled = !unl; btn.classList.toggle('active', unl && s.activeManifold === m.id);
      $(`man-st-${m.id}`).textContent = !unl ? `${m.reqCy}次` : (s.activeManifold === m.id ? '激活' : '切换');
    });
    TOPO_CHALLENGES.forEach((tc) => {
      const card = $(`tc-card-${tc.id}`), btn = $(`tc-btn-${tc.id}`);
      const done = hasTC(tc.id), run = s.activeChallenge === 10 + tc.id;
      card.classList.toggle('done', done); card.classList.toggle('running', run);
      const can = s.compactCount >= tc.reqCy && s.activeChallenge === -1;
      if (!done && can) anyCy = true;
      btn.disabled = !run && !can;
      btn.textContent = run ? (s.logEp >= tc.targetLogEp ? '完成' : '退出') : (done ? '重玩' : (can ? '进入' : `需 ${tc.reqCy} 次`));
    });
  }
  $('dot-cy').classList.toggle('show', anyCy);

  // T4 对偶
  $('dual-locked-hint').style.display = s.t4Unlocked ? 'none' : 'block';
  $('dual-content').style.display = s.t4Unlocked ? 'block' : 'none';
  let anyDual = false;
  if (s.t4Unlocked) {
    $('val-radius').innerHTML = fmtLogHTML(s.logRadius);
    $('val-gs').textContent = s.gs.toFixed(2);
    $('btn-t-dual').disabled = s.logRadius < 3.0;
    $('btn-s-dual').disabled = s.gs < 1.5;
    if (s.logRadius >= 6.0 || s.gs >= 2.0) anyDual = true;
    const ucCap = getUCoreCap();
    setHTML($('u-status'), s.uBurstTimer > 0
      ? `U-对偶爆发中（×316 · ${Math.ceil(s.uBurstTimer)}s）· 核心 ${s.uCores}/${ucCap}`
      : (s.tFlipWindow > 0 ? `合流窗开启（${Math.ceil(s.tFlipWindow)}s 内触发强耦合 S-对偶）`
        : `缠绕 ${fmtMultHTML(s.logWinding)} · 核心 ${s.uCores}/${ucCap}（${fmtMultHTML(s.uCores * Math.log10(2.5))}）`));
    $('dual-hud-right').textContent = s.uBurstTimer > 0 ? `U-爆发 ${Math.ceil(s.uBurstTimer)}s` : (s.tFlipWindow > 0 ? `合流窗 ${Math.ceil(s.tFlipWindow)}s` : '待机');
    $('ss-count-lbl').textContent = `${getTotalSSTiers()} / 15`;
    SUPERSTRING_THEORIES.forEach((th) => {
      const curT = s.ssTiers[th.id];
      const card = $(`ss-card-${th.id}`), btn = $(`ss-btn-${th.id}`);
      const run = s.activeChallenge === 20 + th.id;
      card.classList.toggle('done', curT >= 3); card.classList.toggle('running', run);
      $(`ss-tier-${th.id}`).textContent = `${curT}/3`;
      $(`ss-line-${th.id}`).innerHTML = curT >= 3 ? `${th.rule} · 完结` : `${th.rule} · 目标 ${fmtLogHTML(th.targets[curT])}`;
      btn.disabled = !run && (curT >= 3 || s.activeChallenge !== -1);
      btn.textContent = run ? (s.logEp >= th.targets[curT] ? '完成' : '退出') : (curT >= 3 ? '已完结' : `T${curT + 1}`);
    });
  }
  $('dot-dual').classList.toggle('show', anyDual);

  // T5 M-理论
  $('m-locked-hint').style.display = s.t5Unlocked ? 'none' : 'block';
  $('m-content').style.display = s.t5Unlocked ? 'block' : 'none';
  let anyM = false;
  if (s.t5Unlocked) {
    const cSq = Math.log10(5) + s.sugraQ * 0.7;
    $('lv-sq').textContent = `Lv.${s.sugraQ}/8`;
    $('cost-sq').innerHTML = s.sugraQ >= 8 ? '满' : `${fmtLogHTML(cSq)} ${SYM.LM}`;
    $('btn-sugra-q').disabled = s.sugraQ >= 8 || s.logM < cSq;

    const cSt = Math.log10(10) + s.sugraT * 0.8;
    $('lv-st').textContent = `Lv.${s.sugraT}/6`;
    $('cost-st').innerHTML = s.sugraT >= 6 ? '满' : `${fmtLogHTML(cSt)} ${SYM.LM}`;
    $('btn-sugra-t').disabled = s.sugraT >= 6 || s.logM < cSt;

    const cSc = Math.log10(25) + s.sugraCap * 0.9;
    $('lv-sc').textContent = `Lv.${s.sugraCap}/5`;
    $('cost-sc').innerHTML = s.sugraCap >= 5 ? '满' : `${fmtLogHTML(cSc)} ${SYM.LM}`;
    $('btn-sugra-cap').disabled = s.sugraCap >= 5 || s.logM < cSc;

    const gain = getDecayGainLog();
    const avg = s.uniLogEp.reduce((a, b) => a + b, 0) / 4;
    const dBtn = $('btn-false-vacuum');
    dBtn.disabled = gain <= NEG_INF / 2;
    if (gain > NEG_INF / 2) {
      anyM = true;
      setHTML(dBtn, `假真空衰变 (+${fmtLogHTML(gain)} ${SYM.LM})`);
    } else {
      setText(dBtn, `衰变蓄能 ${Math.floor(avg)} / 150`);
    }

    for (let i = 0; i < 4; i++) {
      const sd = FLUX_SEEDS[s.uniSeeds[i]] || FLUX_SEEDS[0];
      $(`uni-val-${i}`).innerHTML = fmtLogHTML(s.uniLogEp[i]);
      $(`uni-seed-${i}`).textContent = `${sd.name} · ${sd.mult.toFixed(2)}×`;
      $(`uni-bar-${i}`).style.width = `${Math.min(100, Math.max(0, ((s.uniLogEp[i] - 100) / 200) * 100)).toFixed(1)}%`;
      $(`uni-card-${i}`).classList.toggle('ready', s.uniLogEp[i] >= 300);
    }

    $('proto-count-lbl').textContent = `${s.mProtocols.filter(Boolean).length} / 3`;
    $('m-hud-right').textContent = `飞升周目 ${s.ascensions}`;
    for (let p = 0; p < 3; p++) {
      const done = !!s.mProtocols[p];
      $(`proto-card-${p}`).classList.toggle('done', done);
      const req = p === 0 || (p === 1 && s.achDone.length >= 26) || (p === 2 && s.mProtocols[0] && s.mProtocols[1]);
      const btn = $(`btn-proto-${p}`);
      btn.disabled = done || !req || s.logM < PROTO_COSTS[p];
      if (!done && req && s.logM >= PROTO_COSTS[p]) anyM = true;
      setHTML(btn, done ? '已激活' : `${pow10HTML(PROTO_COSTS[p])} ${SYM.LM}`);
    }
    $('ascend-line').classList.toggle('show', !!s.mProtocols[2]);
  }
  $('dot-m').classList.toggle('show', anyM);

  // 成就
  ACH_ROWS.forEach((row, rIdx) => {
    const cnt = row.items.filter((it) => hasAch(it.id)).length;
    const el = $(`ach-set-${rIdx}`);
    el.textContent = cnt === 5 ? '整行 +30%' : `${cnt}/5`;
    el.classList.toggle('ok', cnt === 5);
    row.items.forEach((it) => $(`ach-tile-${it.id}`).classList.toggle('done', hasAch(it.id)));
  });
}
