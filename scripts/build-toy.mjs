/**
 * 构建哔哩哔哩 Toy 静态资源包 -> ./dist-toy/
 * - 移除 Google Fonts 等外部域名引用，仅保留官方 Toy SDK
 * - 将 styles/ -> css/，src/ -> js/（不含 src/、.map、node_modules/、.git/）
 * - 为全部 JS/CSS 产物生成 contenthash 文件名并自动重写相对导入，提升跨版本缓存复用率
 * - 注入 Toy safeArea 适配 CSS、关注解锁 2× 弹窗与云存档 / 分享 / 二维码入口
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist-toy');

const TOY_CSS_EXTRA = `
/* B站 Toy 字体统一优化：无衬线同源字体族 + 等宽表格式数字，彻底消除混排违和感 */
:root {
  --font-serif: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans SC", "Segoe UI", sans-serif;
  --font-sans:  -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans SC", "Segoe UI", sans-serif;
  --font-mono:  -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei UI", "Microsoft YaHei", "Segoe UI", sans-serif;
}
.brand h1 { font-weight: 600; letter-spacing: 0.2em; }
.stat-v, .scale-tag, .stage-hud, .gen-count, .gen-mult, .buy-btn, .flat-cost, .pair-v, .uni-val, .compass-pct, .rank-pos, .rank-score {
  font-variant-numeric: tabular-nums lining-nums;
  font-feature-settings: "tnum" 1, "lnum" 1;
}

/* B站 Toy 适配：安全区（优先使用 SDK safeArea，兜底 env(safe-area-inset-*)） */
:root {
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-right: env(safe-area-inset-right, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --safe-left: env(safe-area-inset-left, 0px);
}
.text-btn.toy-locked {
  position: relative;
  color: var(--ink-2);
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius);
  padding: 2px 6px;
  min-height: 26px;
  line-height: 1;
}
.text-btn.toy-locked::after {
  content: "";
  position: absolute;
  inset: -8px -2px;
}
.text-btn.toy-locked:hover {
  color: var(--accent);
  border-color: var(--accent);
}
.toy-status-line {
  font-size: 12px;
  color: var(--ink-2);
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-left: 2px solid var(--line-strong);
  background: var(--stage-bg);
  margin: 12px 0 14px;
  line-height: 1.6;
}
.toy-status-line.ok {
  color: var(--ok);
  border-left-color: var(--ok);
  background: var(--ok-dim);
}
.toy-status-line.warn {
  color: var(--accent);
  border-left-color: var(--accent);
  background: var(--accent-dim);
}
.toy-cloud-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 10px;
  margin-top: 10px;
  border-top: 1px solid var(--line);
}
.toy-cloud-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.toy-cloud-msg {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--ink-3);
}
.toy-qr-box {
  display: none;
  margin-top: 12px;
  padding: 14px;
  border: 1px solid var(--line);
  background: #FFFFFF;
  text-align: center;
}
.toy-qr-box img {
  width: 180px;
  height: 180px;
  display: block;
  margin: 0 auto;
}
.toy-qr-cap {
  margin-top: 6px;
  font-family: var(--font-sans);
  font-size: 10.5px;
  color: #444;
}

/* 极简排行榜（无框细线表，与主风格一致） */
.rank-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}
.rank-switch {
  display: flex;
  align-items: baseline;
  gap: 14px;
}
.rank-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 0 12px;
}
.rank-meta {
  font-size: 11.5px;
  color: var(--ink-3);
}
.rank-actions {
  display: flex;
  gap: 8px;
}
.rank-list {
  border-top: 1px solid var(--line);
  min-height: 120px;
}
.rank-empty {
  padding: 36px 12px;
  text-align: center;
  font-size: 12.5px;
  color: var(--ink-3);
}
.rank-row {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 11px 4px;
  border-bottom: 1px solid var(--line);
  transition: background 0.14s ease;
}
.rank-row:hover { background: var(--bg-subtle); }
.rank-pos {
  font-size: 12px;
  color: var(--ink-3);
  letter-spacing: 0.04em;
}
.rank-row.top .rank-pos {
  color: var(--accent);
  font-weight: 600;
}
.rank-user {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.rank-av {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid var(--line);
  background: var(--bg-subtle);
}
.rank-av-empty { display: inline-block; }
.rank-name {
  font-size: 13px;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rank-score {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink);
  white-space: nowrap;
}
.rank-row.top .rank-score { color: var(--accent); }
.rank-mine {
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-left: 2px solid var(--accent);
  background: var(--bg-subtle);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.rank-mine:empty { display: none; }
.rank-mine-k { font-size: 12px; color: var(--ink-2); }
.rank-mine-tip { font-size: 11.5px; color: var(--ink-3); }

@media (max-width: 600px) {
  .top-nav .text-btn.toy-locked {
    min-height: 28px;
    min-width: 0;
    padding: 0 7px;
    border: 1px dashed var(--line-strong);
    border-bottom: 1px dashed var(--line-strong);
    font-size: 11.5px;
    gap: 3px;
  }
  .toy-cloud-row {
    flex-direction: column;
    align-items: stretch;
    padding-top: 12px;
    margin-top: 0;
    gap: 8px;
  }
  .toy-cloud-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .toy-cloud-actions .btn-inline {
    flex: 1 1 calc(50% - 4px);
    text-align: center;
  }
  .toy-cloud-msg:empty { display: none; }
  #toy-follow-modal #btn-toy-go-space {
    flex: 1 1 100%;
  }
  .rank-head {
    gap: 8px;
    padding-bottom: 6px;
    justify-content: space-between;
  }
  .rank-switch {
    gap: 10px;
  }
  .rank-switch .text-btn {
    min-height: 40px;
    padding: 0 2px;
    font-size: 12.5px;
    border-bottom-width: 1.5px;
  }
  .rank-toolbar {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding: 10px 0 12px;
  }
  .rank-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .rank-row {
    grid-template-columns: 28px minmax(0, 1fr) auto;
    gap: 10px;
    padding: 12px 2px;
  }
  .rank-mine {
    padding: 12px;
  }
}
`;

const TOY_RANK_TAB_BTN = '        <button id="tbtn-rank" class="tab-btn" data-tab="tab-rank" type="button">排行</button>';

const TOY_RANK_PANE_HTML = `      <!-- 排行榜（仅 Toy 版） -->
      <div id="tab-rank" class="tab-pane">
        <div class="rank-head">
          <div class="rank-switch" id="rank-board-group">
            <button class="text-btn active" data-rboard="1" type="button">能量巅峰</button>
            <button class="text-btn" data-rboard="2" type="button">最高连击</button>
          </div>
          <div class="rank-switch" id="rank-period-group">
            <button class="text-btn active" data-rperiod="all" type="button">总榜</button>
            <button class="text-btn" data-rperiod="week" type="button">周榜</button>
            <button class="text-btn" data-rperiod="day" type="button">日榜</button>
          </div>
        </div>
        <div class="rank-toolbar">
          <span id="rank-meta" class="rank-meta">点击刷新读取榜单</span>
          <div class="rank-actions">
            <button id="btn-rank-submit" class="btn-inline" type="button">上报能量</button>
            <button id="btn-rank-refresh" class="btn-inline" type="button">刷新</button>
          </div>
        </div>
        <div id="rank-list" class="rank-list"></div>
        <div id="rank-mine" class="rank-mine"></div>
      </div>

`;

const TOY_CLOUD_HTML = `
      <div id="toy-cloud-row" class="toy-cloud-row">
        <div class="toy-cloud-actions">
          <button id="btn-toy-cloud-save" class="btn-inline" type="button">云端备份</button>
          <button id="btn-toy-cloud-load" class="btn-inline" type="button">读取云档</button>
          <button id="btn-toy-share" class="btn-inline" type="button" style="display:none;">分享</button>
          <button id="btn-toy-qr" class="btn-inline" type="button" style="display:none;">二维码</button>
        </div>
        <span id="toy-cloud-msg" class="toy-cloud-msg"></span>
      </div>
      <div id="toy-qr-box" class="toy-qr-box">
        <img id="toy-qr-img" alt="振弦纪 Toy 二维码" />
        <div class="toy-qr-cap">B站扫码跨设备接力</div>
      </div>`;

const TOY_FOLLOW_MODAL_HTML = `
  <div id="toy-follow-modal" class="modal-backdrop">
    <div class="modal">
      <h3>
        <span>二倍速演化 · 关注解锁</span>
        <span style="font-family:var(--font-mono);font-size:11px;color:var(--accent);">2× MODE</span>
      </h3>
      <p id="toy-follow-desc" style="font-size:13px;color:var(--ink-2);line-height:1.7;">关注 UP 主即可永久解锁全阶段二倍速演化模式。</p>
      <div id="toy-follow-status" class="toy-status-line">正在准备核验环境…</div>
      <div class="modal-actions">
        <button id="btn-toy-go-space" class="btn-inline" type="button" style="display:none;">前往 UP 主空间</button>
        <button id="btn-toy-verify" class="btn-inline" type="button" style="border-color:var(--accent);color:var(--accent);">重新检测</button>
        <button id="btn-toy-close" class="btn-inline" type="button">关闭</button>
      </div>
    </div>
  </div>`;

function shortHash(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

function walkFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(p, out);
    else out.push(p);
  }
  return out;
}

function cleanOut() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'css'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'js'), { recursive: true });
}

function buildCss() {
  const cssMap = new Map();
  const stylesDir = path.join(ROOT, 'styles');
  for (const file of fs.readdirSync(stylesDir)) {
    if (!file.endsWith('.css')) continue;
    let content = fs.readFileSync(path.join(stylesDir, file), 'utf8');
    if (file === 'components.css') content += '\n' + TOY_CSS_EXTRA;
    const h = shortHash(content);
    const base = file.slice(0, -4);
    const outName = `${base}.${h}.css`;
    fs.writeFileSync(path.join(OUT, 'css', outName), content, 'utf8');
    cssMap.set(`./styles/${file}`, `./css/${outName}`);
  }
  return cssMap;
}

function buildJs() {
  const srcRoot = path.join(ROOT, 'src');
  const files = walkFiles(srcRoot).filter((f) => f.endsWith('.js'));
  // 按依赖深度排序迭代计算稳定 hash（最多 4 轮，无环图 3 轮即收敛）
  const contents = new Map();
  for (const f of files) {
    contents.set(f, fs.readFileSync(f, 'utf8'));
  }

  let hashedRel = new Map(); // absSrc -> relOut from OUT/js/
  for (let pass = 0; pass < 4; pass++) {
    const nextMap = new Map();
    for (const f of files) {
      let code = contents.get(f);
      if (pass > 0) {
        code = code.replace(/(from\s+['"])(\.\.?\/[^'"]+\.js)(['"])/g, (m, pre, spec, post) => {
          const targetAbs = path.resolve(path.dirname(f), spec);
          const mapped = hashedRel.get(targetAbs);
          if (!mapped) throw new Error(`Unresolved import ${spec} in ${f}`);
          const curDir = path.dirname(path.relative(srcRoot, f));
          let rel = path.posix.relative(curDir.replace(/\\/g, '/'), mapped);
          if (!rel.startsWith('.')) rel = './' + rel;
          return `${pre}${rel}${post}`;
        });
      }
      const relOrig = path.relative(srcRoot, f).replace(/\\/g, '/');
      const dirPosix = path.posix.dirname(relOrig);
      const base = path.posix.basename(relOrig, '.js');
      const outRel = dirPosix === '.' ? `${base}.${shortHash(code)}.js` : `${dirPosix}/${base}.${shortHash(code)}.js`;
      nextMap.set(f, outRel);
    }
    hashedRel = nextMap;
  }

  // 写出最终文件
  for (const f of files) {
    const outRel = hashedRel.get(f);
    const outAbs = path.join(OUT, 'js', outRel);
    fs.mkdirSync(path.dirname(outAbs), { recursive: true });
    let code = contents.get(f);
    code = code.replace(/(from\s+['"])(\.\.?\/[^'"]+\.js)(['"])/g, (m, pre, spec, post) => {
      const targetAbs = path.resolve(path.dirname(f), spec);
      const mapped = hashedRel.get(targetAbs);
      if (!mapped) throw new Error(`Unresolved import ${spec} in ${f}`);
      const curDir = path.posix.dirname(outRel);
      let rel = path.posix.relative(curDir, mapped);
      if (!rel.startsWith('.')) rel = './' + rel;
      return `${pre}${rel}${post}`;
    });
    fs.writeFileSync(outAbs, code, 'utf8');
  }

  const mainAbs = path.join(srcRoot, 'main.js');
  return `./js/${hashedRel.get(mainAbs)}`;
}

function buildHtml(cssMap, mainOut) {
  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // 移除 Google Fonts 外部域名请求（避免未审批外域与国内加载阻塞）
  html = html.replace(/\s*<link[^>]*fonts\.googleapis\.com[^>]*\/?>/gi, '');
  html = html.replace(/\s*<link[^>]*fonts\.gstatic\.com[^>]*\/?>/gi, '');

  // 注入 B站 Toy SDK 与运行标记
  const authorMid = process.env.TOY_AUTHOR_MID || '';
  const sdkHead = [
    '  <script src="//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js"></script>',
    `  <script>window.__TOY_MODE__ = true;${authorMid ? ` window.__TOY_AUTHOR_MID__ = ${JSON.stringify(authorMid)};` : ''}</script>`,
  ].join('\n');
  html = html.replace('  <link rel="stylesheet" href="./styles/tokens.css" />', `${sdkHead}\n  <link rel="stylesheet" href="./styles/tokens.css" />`);

  // 重写 CSS & JS 入口为 contenthash 相对路径
  for (const [orig, hashed] of cssMap.entries()) {
    html = html.replaceAll(`href="${orig}"`, `href="${hashed}"`);
  }
  html = html.replace('src="./src/main.js"', `src="${mainOut}"`);

  // 注入排行榜页签（位于「成就」前）
  html = html.replace(
    '        <button class="tab-btn" data-tab="tab-ach" type="button">成就</button>',
    `${TOY_RANK_TAB_BTN}\n        <button class="tab-btn" data-tab="tab-ach" type="button">成就</button>`,
  );
  html = html.replace(
    '      <!-- 成就 -->',
    `${TOY_RANK_PANE_HTML}      <!-- 成就 -->`,
  );

  // 注入云存档/分享/二维码操作区（位于存档弹窗关闭前）
  html = html.replace(
    '      <div class="modal-actions">\n        <button id="btn-copy-save"',
    `${TOY_CLOUD_HTML}\n      <div class="modal-actions" style="margin-top:12px;">\n        <button id="btn-copy-save"`,
  );

  // 注入关注解锁弹窗（位于 </body> 前）
  html = html.replace('</body>', `${TOY_FOLLOW_MODAL_HTML}\n</body>`);

  // 更新存档弹窗快捷键说明（保留桌面提示，增加二倍速提示）
  html = html.replace(
    '快捷键：Space 拨弦 · E 过载 · Z/X/C 谐振技 · F 捕获涨落 · 1–8 购弦 · M 最大 · B 跃迁',
    '快捷键：Space 拨弦 · E 过载 · Z/X/C 谐振技 · F 捕获涨落 · 关注 UP 主可解锁 2× 演化流速',
  );

  // 清理开发注释中可能触发路径检查的字样
  if (/fonts\.googleapis|fonts\.gstatic/i.test(html)) {
    throw new Error('Google Fonts link was not fully stripped!');
  }

  fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');
}

function main() {
  cleanOut();
  const cssMap = buildCss();
  const mainOut = buildJs();
  buildHtml(cssMap, mainOut);

  const all = walkFiles(OUT);
  const indexBytes = fs.statSync(path.join(OUT, 'index.html')).size;
  console.log(`Built dist-toy: ${all.length} files, index.html = ${indexBytes} bytes`);
  if (indexBytes >= 1024 * 1024) {
    throw new Error(`index.html exceeds 1MB limit (${indexBytes} bytes)`);
  }
}

main();
