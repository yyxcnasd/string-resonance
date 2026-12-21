/**
 * 哔哩哔哩 Toy SDK 平台适配层（仅在 window.__TOY_MODE__ === true 时激活）
 * 严格遵循 Toy SDK 规范：
 * - 关注 UP 主解锁 2× 演化流速（禁止通过存档导入绕过）
 * - 极简排行榜（能量巅峰榜 / 最高连击榜，总/周/日榜，按需拉取+本地缓存，不轮询）
 * - 云存储仅在手动备份/读取或无本地存档的首次拉取时批量调用，识别 307044 退避
 * - 兼容 App 容器安全区、分享面板与小程序二维码，Web / 外部浏览器优雅降级
 */
import { fmtLogHTML, SYM } from '../core/math.js';
import { store } from '../core/state.js';
import { playChime, playTick } from '../core/audio.js';
import { addLog, showToast } from '../ui/effects.js';
import { emitScreenWave } from '../render/fxOverlay.js';

const SPEED_PREF_KEY = 'sr_toy_speed_pref';
const CHUNK_SIZE = 900;
const MAX_CHUNKS = 110;
const RANK_MAX = 16777215;

export const isToyMode = () =>
  typeof window !== 'undefined' && window.__TOY_MODE__ === true;

const getSdk = () => (typeof window !== 'undefined' && window.toy ? window.toy : null);

export const toyState = {
  ready: false,
  followUnlocked: false,
  followStatus: 'idle',
  followMsg: '',
  authorName: 'UP 主',
  authorMid: '',
  lastCheckAt: 0,
  backoffUntil: 0,
  backoffMs: 2000,
  canShare: false,
  canQr: false,
  canCloud: false,
  cloudBusy: false,
  cloudMsg: '',

  rankBoard: 1,
  rankPeriod: 'all',
  rankBusy: false,
  rankCache: new Map(), // `${board}:${period}` -> { total, list, mine, note, status }
  lastSubmitted: { 1: -1, 2: -1 },
};

let uiRefreshCb = null;
let saveEncodeCb = null;
let saveLoadCb = null;
let containerOff = null;
let pageCloseOff = null;

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function safeAvatarUrl(url) {
  if (typeof url !== 'string') return '';
  if (/^(https?:)?\/\//.test(url)) return escHtml(url);
  return '';
}

async function safeIsSupport(ability) {
  const sdk = getSdk();
  if (!sdk || typeof sdk.isSupport !== 'function') return false;
  try {
    return Boolean(await sdk.isSupport(ability));
  } catch {
    return false;
  }
}

function isRateLimited(err) {
  return err && (err.code === 307044 || err.code === '307044' || String(err.message || '').includes('307044'));
}

function applyBackoff() {
  toyState.backoffUntil = Date.now() + toyState.backoffMs;
  toyState.backoffMs = Math.min(30000, toyState.backoffMs * 2);
}

function resetBackoff() {
  toyState.backoffUntil = 0;
  toyState.backoffMs = 2000;
}

export function enforceToySpeedBounds() {
  if (!isToyMode()) return;
  if (!toyState.followUnlocked) {
    store.state.speedMult = 1;
  } else {
    store.state.speedMult = store.state.speedMult >= 2 ? 2 : 1;
  }
}

export function isToyFollowUnlocked() {
  return toyState.followUnlocked;
}

/**
 * 玩家文本输入安全检测（保护存档导入输入框，满足 Toy 平台合规审计要求）
 * 严格遵循三态契约：仅 passed === true 放行，unavailable / rejected / 未登录均拦截提示
 */
export async function checkToyInputSafety(rawText, scene = 'save_import') {
  const text = String(rawText ?? '').trim();
  if (!text) return false;
  const byteLen = new TextEncoder().encode(text).length;
  if (byteLen > 16384) {
    showToast('安全检测', '输入内容过长，超出平台检测上限');
    return false;
  }
  if (!window.toy || typeof window.toy.checkInputSafety !== 'function') {
    showToast('安全检测', '当前环境暂不支持内容安全检测');
    return false;
  }
  if (Date.now() < toyState.backoffUntil) {
    showToast('安全检测', '请求过于频繁，请稍后再试');
    return false;
  }
  if (!(await safeIsSupport('checkInputSafety'))) {
    showToast('安全检测', '当前环境暂不支持内容安全检测');
    return false;
  }
  try {
    const res = await window.toy.checkInputSafety({ text, scene });
    resetBackoff();
    if (res && res.passed) return true;
    if (res && res.status === 'rejected') {
      showToast('安全检测', '输入内容未通过安全检测，请更换后重试');
      return false;
    }
    showToast('安全检测', '暂时没法验证，请稍后再试');
    return false;
  } catch (err) {
    if (isRateLimited(err)) {
      applyBackoff();
      showToast('安全检测', '请求过于频繁，请稍后再试');
    } else if (err?.type === 'not_logged_in') {
      showToast('安全检测', '请先登录 B站账号后再导入存档');
    } else {
      showToast('安全检测', '暂时没法验证，请稍后再试');
    }
    return false;
  }
}

export function toggleToySpeed() {
  if (!toyState.followUnlocked) {
    openToyFollowModal();
    return;
  }
  store.state.speedMult = store.state.speedMult === 2 ? 1 : 2;
  try {
    localStorage.setItem(SPEED_PREF_KEY, String(store.state.speedMult));
  } catch { /* ignore */ }
  playTick();
  if (store.state.speedMult === 2) {
    emitScreenWave(undefined, undefined, true, false);
    showToast('二倍速模式', '演化流速 ×2 已开启');
  } else {
    showToast('标准流速', '已恢复 1× 演化流速');
  }
  if (uiRefreshCb) uiRefreshCb();
}

export function renderToyModalState() {
  const modal = document.getElementById('toy-follow-modal');
  if (modal) {
    const desc = document.getElementById('toy-follow-desc');
    const status = document.getElementById('toy-follow-status');
    const btnSpace = document.getElementById('btn-toy-go-space');
    const btnVerify = document.getElementById('btn-toy-verify');

    if (desc) {
      const label = toyState.authorName ? `「${toyState.authorName}」` : 'UP 主';
      desc.textContent = `关注 ${label} 即可永久解锁二倍速演化模式（全阶段时间推进 ×2）。`;
    }
    if (status) {
      status.textContent = toyState.followMsg || '关注后点击「重新检测」即可立即生效。';
      status.className = 'toy-status-line';
      if (toyState.followStatus === 'unlocked') status.classList.add('ok');
      else if (toyState.followStatus === 'rate_limited' || toyState.followStatus === 'error') status.classList.add('warn');
    }
    if (btnSpace) btnSpace.style.display = toyState.authorMid ? 'inline-block' : 'none';
    if (btnVerify) {
      btnVerify.disabled = toyState.followStatus === 'checking';
      btnVerify.textContent = toyState.followStatus === 'checking'
        ? '检测中…'
        : (toyState.followUnlocked ? '已解锁 · 切换流速' : '重新检测');
    }
  }

  const cloudRow = document.getElementById('toy-cloud-row');
  if (cloudRow) cloudRow.style.display = isToyMode() ? 'flex' : 'none';
  const cloudMsgEl = document.getElementById('toy-cloud-msg');
  if (cloudMsgEl) cloudMsgEl.textContent = toyState.cloudMsg || '';
  const btnShare = document.getElementById('btn-toy-share');
  if (btnShare) btnShare.style.display = toyState.canShare ? 'inline-block' : 'none';
  const btnQr = document.getElementById('btn-toy-qr');
  if (btnQr) btnQr.style.display = toyState.canQr ? 'inline-block' : 'none';
}

export function openToyFollowModal() {
  const modal = document.getElementById('toy-follow-modal');
  if (!modal) return;
  renderToyModalState();
  modal.classList.add('open');
}

export function closeToyFollowModal() {
  document.getElementById('toy-follow-modal')?.classList.remove('open');
}

export async function fetchAuthorInfoOnce() {
  const sdk = getSdk();
  if (!sdk || !(await safeIsSupport('getAuthorProfile'))) return;
  try {
    const res = await sdk.getAuthorProfile();
    if (res && res.status === 'ok' && res.data) {
      if (res.data.nickname) toyState.authorName = String(res.data.nickname);
      const rawMid = res.data.mid ?? res.data.authorMid ?? '';
      if (/^\d{1,20}$/.test(String(rawMid))) toyState.authorMid = String(rawMid);
    }
  } catch { /* optional metadata */ }
  if (!toyState.authorMid && typeof window !== 'undefined' && /^\d{1,20}$/.test(String(window.__TOY_AUTHOR_MID__ || ''))) {
    toyState.authorMid = String(window.__TOY_AUTHOR_MID__);
  }
  renderToyModalState();
}

export async function checkFollowStatus(userInitiated = false) {
  const sdk = getSdk();
  if (!sdk) {
    toyState.followStatus = 'unsupported';
    toyState.followMsg = '当前不在 B站 Toy 容器内（请在 B站 App 或网页端打开以核验关注）。';
    renderToyModalState();
    return false;
  }

  const now = Date.now();
  if (now < toyState.backoffUntil) {
    const waitSec = Math.ceil((toyState.backoffUntil - now) / 1000);
    toyState.followStatus = 'rate_limited';
    toyState.followMsg = `检测过于频繁，请 ${waitSec} 秒后重试。`;
    renderToyModalState();
    return false;
  }
  if (!userInitiated && now - toyState.lastCheckAt < 2000) return toyState.followUnlocked;

  if (!(await safeIsSupport('getAuthorRelation'))) {
    toyState.followStatus = 'unsupported';
    toyState.followMsg = '当前环境不支持读取关注状态，请在哔哩哔哩 App 内打开本 Toy。';
    renderToyModalState();
    return false;
  }

  toyState.lastCheckAt = now;
  toyState.followStatus = 'checking';
  toyState.followMsg = '正在核验关注状态…';
  renderToyModalState();

  try {
    const res = await sdk.getAuthorRelation();
    if (res && res.status === 'ok' && res.data) {
      resetBackoff();
      const wasUnlocked = toyState.followUnlocked;
      if (res.data.isFollowing) {
        toyState.followUnlocked = true;
        toyState.followStatus = 'unlocked';
        toyState.followMsg = '已关注 UP 主 · 二倍速模式已解锁。';
        let pref = '2';
        try {
          const stored = localStorage.getItem(SPEED_PREF_KEY);
          if (stored === '1' || stored === '2') pref = stored;
        } catch { /* ignore */ }
        store.state.speedMult = pref === '2' ? 2 : 1;
        if (!wasUnlocked && userInitiated) {
          playChime([523.3, 659.25, 784, 1046.5]);
          emitScreenWave(undefined, undefined, true, true);
          showToast('二倍速已解锁', store.state.speedMult === 2 ? '感谢关注 · 2× 演化流速已激活' : '感谢关注 · 可随时点击 2× 切换');
          addLog('已核验关注 UP 主，解锁二倍速演化模式。');
        }
        renderToyModalState();
        if (uiRefreshCb) uiRefreshCb();
        return true;
      }
      toyState.followUnlocked = false;
      store.state.speedMult = 1;
      toyState.followStatus = 'not_following';
      toyState.followMsg = toyState.authorMid
        ? '尚未检测到关注。点击「前往 UP 主空间」关注后，返回点击「重新检测」。'
        : '尚未检测到关注。在 B站页内点击关注 UP 主后，返回点击「重新检测」。';
      renderToyModalState();
      if (uiRefreshCb) uiRefreshCb();
      return false;
    }

    toyState.followStatus = 'error';
    toyState.followMsg = '暂时未能获取关注状态，请稍后再试。';
    renderToyModalState();
    return false;
  } catch (err) {
    if (isRateLimited(err)) {
      applyBackoff();
      toyState.followStatus = 'rate_limited';
      toyState.followMsg = '请求过于频繁，请稍后再试。';
    } else if (err?.type === 'not_logged_in') {
      toyState.followStatus = 'not_logged_in';
      toyState.followMsg = '请先登录哔哩哔哩账号后再核验关注状态。';
    } else if (err?.type === 'unsupported') {
      toyState.followStatus = 'unsupported';
      toyState.followMsg = '当前环境不支持读取关注关系（外部浏览器请使用 B站 App 打开）。';
    } else {
      toyState.followStatus = 'error';
      toyState.followMsg = '核验关注状态失败，请稍后重试。';
    }
    renderToyModalState();
    return false;
  }
}

/* ==================== 极简排行榜（board 1: 能量巅峰 / board 2: 最高连击） ==================== */

function getCurrentBoardScore(board) {
  const s = store.state;
  if (board === 1) {
    if (!Number.isFinite(s.logBestEp) || s.logBestEp <= 0) return 0;
    return Math.max(0, Math.min(RANK_MAX, Math.round(s.logBestEp * 1000)));
  }
  return Math.max(0, Math.min(RANK_MAX, Math.floor(s.maxCombo || 0)));
}

function formatBoardScore(board, score) {
  if (board === 1) return `${fmtLogHTML(score / 1000)} <span class="math-var">E<sub>P</sub></span>`;
  return `${score} 连击`;
}

function renderRankView() {
  const listEl = document.getElementById('rank-list');
  const mineEl = document.getElementById('rank-mine');
  const metaEl = document.getElementById('rank-meta');
  const btnSub = document.getElementById('btn-rank-submit');
  const btnRef = document.getElementById('btn-rank-refresh');
  if (!listEl || !mineEl || !metaEl) return;

  document.querySelectorAll('[data-rboard]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.rboard) === toyState.rankBoard);
  });
  document.querySelectorAll('[data-rperiod]').forEach((b) => {
    b.classList.toggle('active', b.dataset.rperiod === toyState.rankPeriod);
  });
  if (btnSub) {
    btnSub.textContent = toyState.rankBoard === 1 ? '上报能量' : '上报连击';
    btnSub.disabled = toyState.rankBusy;
  }
  if (btnRef) btnRef.disabled = toyState.rankBusy;

  const key = `${toyState.rankBoard}:${toyState.rankPeriod}`;
  const data = toyState.rankCache.get(key);
  if (!data) {
    metaEl.textContent = toyState.rankBusy ? '正在读取榜单…' : '暂无缓存，点击刷新读取榜单';
    listEl.innerHTML = toyState.rankBusy
      ? '<div class="rank-empty">正在同步观测记录…</div>'
      : '<div class="rank-empty">点击「刷新」加载当前榜单。</div>';
    mineEl.innerHTML = '';
    return;
  }

  if (data.status !== 'ok') {
    metaEl.textContent = data.note || '榜单暂不可用';
    listEl.innerHTML = `<div class="rank-empty">${escHtml(data.note || '当前环境暂不支持排行榜。')}</div>`;
    mineEl.innerHTML = '';
    return;
  }

  const totalStr = typeof data.total === 'number' ? `共 ${data.total} 位观测者` : `前 ${data.list.length} 位观测者`;
  metaEl.textContent = data.note ? `${totalStr} · ${data.note}` : totalStr;

  if (!data.list.length) {
    listEl.innerHTML = '<div class="rank-empty">当前周期尚无观测记录，成为首位登榜者吧。</div>';
  } else {
    listEl.innerHTML = data.list.map((it) => {
      const rankNum = Number(it.rank) || 0;
      const pos = rankNum > 0 && rankNum < 10 ? `0${rankNum}` : String(rankNum);
      const topCls = rankNum >= 1 && rankNum <= 3 ? ' top' : '';
      const av = safeAvatarUrl(it.avatar);
      const avHtml = av ? `<img class="rank-av" src="${av}" alt="" referrerpolicy="no-referrer" loading="lazy" />` : '<span class="rank-av rank-av-empty"></span>';
      return `
        <div class="rank-row${topCls}">
          <span class="rank-pos">${pos}</span>
          <div class="rank-user">${avHtml}<span class="rank-name">${escHtml(it.nickname || '匿名观测者')}</span></div>
          <span class="rank-score">${formatBoardScore(toyState.rankBoard, Number(it.score) || 0)}</span>
        </div>`;
    }).join('');
    listEl.querySelectorAll('img.rank-av').forEach((img) => {
      img.addEventListener('error', () => { img.style.visibility = 'hidden'; }, { once: true });
    });
  }

  const curScore = getCurrentBoardScore(toyState.rankBoard);
  if (data.mine && data.mine.ranked) {
    const mr = data.mine.rank;
    mineEl.innerHTML = `
      <span class="rank-mine-k">我的排名 · #${mr}</span>
      <span class="rank-score">${formatBoardScore(toyState.rankBoard, data.mine.score)}</span>`;
  } else {
    mineEl.innerHTML = `
      <span class="rank-mine-k">尚未上榜 · 当前 ${formatBoardScore(toyState.rankBoard, curScore)}</span>
      <span class="rank-mine-tip">点击「${toyState.rankBoard === 1 ? '上报能量' : '上报连击'}」参榜</span>`;
  }
}

export async function loadRankBoard(force = false) {
  const sdk = getSdk();
  const board = toyState.rankBoard;
  const period = toyState.rankPeriod;
  const key = `${board}:${period}`;

  if (!force && toyState.rankCache.has(key)) {
    renderRankView();
    return;
  }
  if (!sdk) {
    toyState.rankCache.set(key, { status: 'error', list: [], total: null, mine: null, note: '请在 B站 Toy 环境内查看排行榜。' });
    renderRankView();
    return;
  }
  if (Date.now() < toyState.backoffUntil) {
    toyState.rankCache.set(key, { status: 'error', list: [], total: null, mine: null, note: '请求过于频繁，请稍后刷新。' });
    renderRankView();
    return;
  }
  if (toyState.rankBusy) return;

  toyState.rankBusy = true;
  renderRankView();
  try {
    let list = [];
    let total = null;
    if (await safeIsSupport('getRankInfo')) {
      try {
        const info = await sdk.getRankInfo({ board, period, limit: 30 });
        list = Array.isArray(info?.list) ? info.list : [];
        total = typeof info?.total === 'number' ? info.total : null;
      } catch (err) {
        if (err?.type === 'unsupported') {
          list = await sdk.getRankList({ board, period, limit: 30 });
        } else {
          throw err;
        }
      }
    } else if (await safeIsSupport('getRankList')) {
      list = await sdk.getRankList({ board, period, limit: 30 });
    } else {
      toyState.rankCache.set(key, { status: 'error', list: [], total: null, mine: null, note: '当前客户端暂不支持排行榜。' });
      return;
    }

    let mine = null;
    if (await safeIsSupport('getMyRank')) {
      try {
        mine = await sdk.getMyRank({ board, period });
      } catch { mine = null; }
    }
    resetBackoff();
    toyState.rankCache.set(key, { status: 'ok', list, total, mine, note: '' });
  } catch (err) {
    if (isRateLimited(err)) {
      applyBackoff();
      toyState.rankCache.set(key, { status: 'error', list: [], total: null, mine: null, note: '请求过于频繁，请稍后再试。' });
    } else if (err?.type === 'unsupported') {
      toyState.rankCache.set(key, { status: 'error', list: [], total: null, mine: null, note: '预览态或当前环境暂不支持排行榜。' });
    } else {
      toyState.rankCache.set(key, { status: 'error', list: [], total: null, mine: null, note: '读取榜单失败，请稍后重试。' });
    }
  } finally {
    toyState.rankBusy = false;
    renderRankView();
  }
}

export async function submitCurrentRankScore() {
  const sdk = getSdk();
  const board = toyState.rankBoard;
  if (!sdk || !(await safeIsSupport('submitScore'))) {
    showToast('排行榜', '当前环境暂不支持提交成绩');
    return;
  }
  if (Date.now() < toyState.backoffUntil) {
    showToast('排行榜', '请求过于频繁，请稍后再试');
    return;
  }
  const score = getCurrentBoardScore(board);
  if (score <= 0) {
    showToast('排行榜', board === 1 ? '能量需超过 1 Eₚ 后方可上报' : '触发连击后方可上报');
    return;
  }
  if (score <= toyState.lastSubmitted[board]) {
    showToast('排行榜', '当前成绩未超过本会话已上报记录');
    return;
  }
  try {
    await sdk.submitScore({ board, score });
    resetBackoff();
    toyState.lastSubmitted[board] = score;
    playChime([440, 554.37, 659.25]);
    showToast('排行榜', board === 1 ? `已上报巅峰能量` : `已上报最高连击 ${score}`);
    await loadRankBoard(true);
  } catch (err) {
    if (isRateLimited(err)) {
      applyBackoff();
      showToast('排行榜', '提交过于频繁，请稍后再试');
    } else if (err?.type === 'not_logged_in') {
      showToast('排行榜', '请先登录 B站账号后再上报成绩');
    } else if (err?.type === 'user_denied') {
      showToast('排行榜', '未授权提交成绩');
    } else {
      showToast('排行榜', '上报失败，请稍后再试');
    }
  }
}

/* ==================== 云存档（仅手动 / 无本地存档首拉） ==================== */

export async function backupToCloud(quiet = false) {
  const sdk = getSdk();
  if (!sdk || !saveEncodeCb || toyState.cloudBusy) return false;
  if (!(await safeIsSupport('setCloudStorage'))) {
    if (!quiet) {
      toyState.cloudMsg = '当前环境不支持云存档。';
      renderToyModalState();
    }
    return false;
  }
  if (Date.now() < toyState.backoffUntil) {
    if (!quiet) {
      toyState.cloudMsg = '请求过于频繁，请稍后重试。';
      renderToyModalState();
    }
    return false;
  }

  toyState.cloudBusy = true;
  if (!quiet) { toyState.cloudMsg = '正在同步至云端…'; renderToyModalState(); }
  try {
    const raw = saveEncodeCb();
    const chunks = [];
    for (let i = 0; i < raw.length; i += CHUNK_SIZE) {
      chunks.push(raw.slice(i, i + CHUNK_SIZE));
    }
    if (chunks.length > MAX_CHUNKS) {
      toyState.cloudMsg = '存档体积过大，请使用复制存档码备份。';
      return false;
    }
    const items = { sr_meta: JSON.stringify({ v: 1, n: chunks.length, ts: Date.now() }) };
    chunks.forEach((c, idx) => { items[`sr_${idx}`] = c; });
    await sdk.setCloudStorage(items);
    resetBackoff();
    toyState.cloudMsg = '已备份至 B站云存档。';
    if (!quiet) showToast('云存档', '进度已安全同步至 B站云端');
    return true;
  } catch (err) {
    if (isRateLimited(err)) {
      applyBackoff();
      toyState.cloudMsg = '同步过于频繁，请稍后再试。';
    } else if (err?.type === 'not_logged_in') {
      toyState.cloudMsg = '请先登录 B站账号后使用云存档。';
    } else {
      toyState.cloudMsg = '云端备份失败，可改用复制存档码。';
    }
    return false;
  } finally {
    toyState.cloudBusy = false;
    renderToyModalState();
  }
}

export async function restoreFromCloud(quiet = false) {
  const sdk = getSdk();
  if (!sdk || !saveLoadCb || toyState.cloudBusy) return false;
  if (!(await safeIsSupport('getCloudStorage'))) {
    if (!quiet) {
      toyState.cloudMsg = '当前环境不支持读取云存档。';
      renderToyModalState();
    }
    return false;
  }
  if (Date.now() < toyState.backoffUntil) {
    if (!quiet) {
      toyState.cloudMsg = '请求过于频繁，请稍后重试。';
      renderToyModalState();
    }
    return false;
  }

  toyState.cloudBusy = true;
  if (!quiet) { toyState.cloudMsg = '正在读取云端存档…'; renderToyModalState(); }
  try {
    const all = await sdk.getCloudStorage();
    resetBackoff();
    if (!all || !all.sr_meta) {
      if (!quiet) toyState.cloudMsg = '云端暂无存档记录。';
      return false;
    }
    const meta = JSON.parse(all.sr_meta);
    if (!meta || !Number.isInteger(meta.n) || meta.n < 1) {
      if (!quiet) toyState.cloudMsg = '云端存档格式异常。';
      return false;
    }
    let joined = '';
    for (let i = 0; i < meta.n; i++) {
      if (typeof all[`sr_${i}`] !== 'string') {
        if (!quiet) toyState.cloudMsg = '云端存档分片缺失。';
        return false;
      }
      joined += all[`sr_${i}`];
    }
    const ok = saveLoadCb(joined);
    if (ok) {
      enforceToySpeedBounds();
      toyState.cloudMsg = '已从 B站云存档恢复进度。';
      if (!quiet) showToast('云存档', '已恢复云端进度');
      if (uiRefreshCb) uiRefreshCb();
      return true;
    }
    if (!quiet) toyState.cloudMsg = '云端存档解析失败。';
    return false;
  } catch (err) {
    if (isRateLimited(err)) {
      applyBackoff();
      toyState.cloudMsg = '读取过于频繁，请稍后再试。';
    } else if (err?.type === 'not_logged_in') {
      toyState.cloudMsg = '请先登录 B站账号后读取云存档。';
    } else {
      toyState.cloudMsg = '读取云存档失败，请稍后重试。';
    }
    return false;
  } finally {
    toyState.cloudBusy = false;
    renderToyModalState();
  }
}

function applySafeArea(safeArea) {
  if (!safeArea) return;
  const r = document.documentElement.style;
  if (typeof safeArea.top === 'number') r.setProperty('--safe-top', `${Math.max(0, safeArea.top)}px`);
  if (typeof safeArea.right === 'number') r.setProperty('--safe-right', `${Math.max(0, safeArea.right)}px`);
  if (typeof safeArea.bottom === 'number') r.setProperty('--safe-bottom', `${Math.max(0, safeArea.bottom)}px`);
  if (typeof safeArea.left === 'number') r.setProperty('--safe-left', `${Math.max(0, safeArea.left)}px`);
}

function bindToyDom() {
  const modal = document.getElementById('toy-follow-modal');
  modal?.addEventListener('click', (e) => { if (e.target === modal) closeToyFollowModal(); });
  document.getElementById('btn-toy-close')?.addEventListener('click', closeToyFollowModal);

  document.getElementById('btn-toy-go-space')?.addEventListener('click', async () => {
    const sdk = getSdk();
    if (!sdk || !toyState.authorMid) return;
    try {
      await sdk.navigate({ type: 'space', id: String(toyState.authorMid), extra: { from: 'toy' } });
    } catch {
      showToast('跳转提示', '请直接在 B站页面中点击关注 UP 主');
    }
  });

  document.getElementById('btn-toy-verify')?.addEventListener('click', async () => {
    if (toyState.followUnlocked) {
      closeToyFollowModal();
      toggleToySpeed();
      return;
    }
    await checkFollowStatus(true);
  });

  // 排行榜事件
  document.getElementById('tbtn-rank')?.addEventListener('click', () => {
    loadRankBoard(false);
  });
  document.getElementById('rank-board-group')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rboard]');
    if (!btn) return;
    toyState.rankBoard = Number(btn.dataset.rboard);
    playTick();
    loadRankBoard(false);
  });
  document.getElementById('rank-period-group')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rperiod]');
    if (!btn) return;
    toyState.rankPeriod = btn.dataset.rperiod;
    playTick();
    loadRankBoard(false);
  });
  document.getElementById('btn-rank-refresh')?.addEventListener('click', () => {
    playTick();
    loadRankBoard(true);
  });
  document.getElementById('btn-rank-submit')?.addEventListener('click', () => {
    submitCurrentRankScore();
  });

  document.getElementById('btn-toy-cloud-save')?.addEventListener('click', () => { backupToCloud(false); });
  document.getElementById('btn-toy-cloud-load')?.addEventListener('click', () => { restoreFromCloud(false); });

  document.getElementById('btn-toy-share')?.addEventListener('click', async () => {
    const sdk = getSdk();
    if (!sdk) return;
    try { await sdk.share({ path: 'index.html' }); }
    catch { showToast('分享提示', '当前环境暂不支持原生分享'); }
  });

  document.getElementById('btn-toy-qr')?.addEventListener('click', async () => {
    const sdk = getSdk();
    const box = document.getElementById('toy-qr-box');
    const img = document.getElementById('toy-qr-img');
    if (!sdk || !box || !img) return;
    if (box.style.display === 'block') { box.style.display = 'none'; return; }
    try {
      const { base64 } = await sdk.getQrCode({ path: 'index.html', size: 280 });
      img.src = base64;
      box.style.display = 'block';
    } catch {
      showToast('二维码', '暂时无法生成二维码');
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !toyState.followUnlocked && toyState.lastCheckAt > 0) {
      checkFollowStatus(false);
    }
  });
}

export async function initToyPlatform({ hasLocalSave, onRefresh, onEncodeSave, onLoadSave }) {
  if (!isToyMode()) return;
  uiRefreshCb = onRefresh;
  saveEncodeCb = onEncodeSave;
  saveLoadCb = onLoadSave;
  enforceToySpeedBounds();
  bindToyDom();

  const sdk = getSdk();
  toyState.ready = true;
  if (!sdk) {
    toyState.followStatus = 'unsupported';
    toyState.followMsg = '当前不在 B站 Toy 环境，二倍速需在 B站内关注 UP 主解锁。';
    renderToyModalState();
    return;
  }

  if (await safeIsSupport('getContainerState')) {
    try {
      const st = await sdk.getContainerState();
      applySafeArea(st?.safeArea);
    } catch { /* ignore */ }
  }
  if (await safeIsSupport('onContainerChange')) {
    try {
      containerOff = sdk.onContainerChange((st) => applySafeArea(st?.safeArea));
    } catch { /* ignore */ }
  }
  if (await safeIsSupport('onPageClose')) {
    try {
      pageCloseOff = sdk.onPageClose(() => {
        if (typeof containerOff === 'function') containerOff();
        if (typeof pageCloseOff === 'function') pageCloseOff();
      });
    } catch { /* ignore */ }
  }

  const [canShare, canQr, canCloud] = await Promise.all([
    safeIsSupport('share'),
    safeIsSupport('getQrCode'),
    safeIsSupport('getCloudStorage'),
  ]);
  toyState.canShare = canShare;
  toyState.canQr = canQr;
  toyState.canCloud = canCloud;

  await fetchAuthorInfoOnce();
  await checkFollowStatus(false);

  if (!hasLocalSave && canCloud) {
    await restoreFromCloud(true);
  }
  renderToyModalState();
  if (uiRefreshCb) uiRefreshCb();
}
