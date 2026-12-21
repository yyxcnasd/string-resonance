/**
 * 振弦纪 · 静态配置表（T0–T5 完整数值与文案）
 */
import { SYM, pow10HTML } from '../core/math.js';

export const GEN_SPECS = [
  { tier: 1, name: '基频振弦', logC0: 1.0,  logR: 0.155, baseProd: 1.15 },
  { tier: 2, name: '二次泛音', logC0: 2.35, logR: 0.215, baseProd: 0.26 },
  { tier: 3, name: '三次泛音', logC0: 4.85, logR: 0.28,  baseProd: 0.12 },
  { tier: 4, name: '四次泛音', logC0: 7.75, logR: 0.345, baseProd: 0.065 },
  { tier: 5, name: '五次泛音', logC0: 12.2, logR: 0.43,  baseProd: 0.036 },
  { tier: 6, name: '六次泛音', logC0: 17.6, logR: 0.52,  baseProd: 0.024 },
  { tier: 7, name: '七次泛音', logC0: 24.0, logR: 0.63,  baseProd: 0.015 },
  { tier: 8, name: '八次泛音', logC0: 31.0, logR: 0.74,  baseProd: 0.010 },
];

export const WORLDSHEET_SPECS = [
  { id: 0, name: '极小面积作用量', desc: '全阶 ×1.70 · 弦频底数 +0.015', logCost: 3.0 },
  { id: 1, name: '共形不变性',     desc: '全阶 ×1.70 · 弦频底数 +0.015', logCost: 5.0 },
  { id: 2, name: 'Polyakov 路径',  desc: '全阶 ×1.70 · 弦频底数 +0.015', logCost: 7.0 },
  { id: 3, name: 'Virasoro 代数',  desc: '全阶 ×1.70 · 弦频底数 +0.015', logCost: 9.0 },
];

export const SM_ROWS = [
  {
    title: '第一代费米子 · 稳定物质',
    nodes: [
      { id: 'u',    sym: 'u',        short: 'D1–D2 自动', logCost: 0.0, detail: '上夸克：解锁 D1–D2 自动购买' },
      { id: 'd',    sym: 'd',        short: 'D3–D4 自动', logCost: 0.3, detail: '下夸克：解锁 D3–D4 自动购买' },
      { id: 'e',    sym: 'e',        short: '自动共振',   logCost: 0.6, detail: '电子：自动维持 75% 共振等级' },
      { id: 'nu_e', sym: SYM.nuE,    short: '衰减减半',   logCost: 0.9, detail: '电中微子：共振衰减延迟翻倍' },
    ],
  },
  {
    title: '规范玻色子 · 力场统一',
    nodes: [
      { id: 'photon', sym: 'γ', short: 'Q 被动',     logCost: 1.1, detail: `光子：未消耗 ${SYM.Q} 提供 ${SYM.Q}<sup>0.22</sup> 被动倍率` },
      { id: 'gluon',  sym: 'g', short: '高阶绑定',   logCost: 1.5, detail: '胶子：高一阶每个为低一阶提供 +6% 产率' },
      { id: 'W',      sym: 'W', short: 'D5–D6 自动', logCost: 1.9, detail: 'W 玻色子：解锁 D5–D6 自动购买' },
      { id: 'Z',      sym: 'Z', short: 'D7–D8 自动', logCost: 2.3, detail: 'Z 玻色子：解锁 D7–D8 自动购买' },
    ],
  },
  {
    title: '第二代费米子 · 世代跃迁',
    nodes: [
      { id: 'c',     sym: 'c',       short: 'Q ×1.9',     logCost: 2.7, detail: `粲夸克：${SYM.Q} 获取倍率 ×1.9` },
      { id: 's',     sym: 's',       short: 'Buy Max',    logCost: 3.1, detail: '奇夸克：解锁一键全部最大购买（快捷键 M）' },
      { id: 'mu',    sym: 'μ',       short: '共振上限16', logCost: 3.5, detail: '缪子：谐波共振上限由 12 升至 16 阶' },
      { id: 'nu_mu', sym: SYM.nuMu,  short: '自动弦频',   logCost: 3.9, detail: '缪中微子：自动购买弦频加速' },
    ],
  },
  {
    title: '第三代与希格斯 · 电弱破缺',
    nodes: [
      { id: 't',     sym: 't', short: '保留激发态', logCost: 4.3, detail: '顶夸克：每次粒子凝聚保留 2 层激发态' },
      { id: 'b',     sym: 'b', short: '高阶降价',   logCost: 4.7, detail: '底夸克：D5–D8 初始价格除以 100' },
      { id: 'tau',   sym: 'τ', short: 'Q ×2.3',     logCost: 5.1, detail: `陶轻子：${SYM.Q} 获取 ×2.3，弦频底数 +0.018` },
      { id: 'higgs', sym: 'H', short: '指数 +0.03', logCost: 5.6, detail: '希格斯玻色子：十连跃迁升至 2.65–2.95×，产出指数 +0.03' },
    ],
  },
];

export const COLLIDER_CHALLENGES = [
  { id: 0, name: 'E1 · 渐近自由', reqLogQ: 1.4, targetLogEp: 16.5, debuffExp: 0.92,
    rule: '禁用胶子绑定 · 产出指数 ×0.92', reward: '全阶 ×2.1 · 胶子系数升至 +8%' },
  { id: 1, name: 'E2 · 手征破缺', reqLogQ: 2.3, targetLogEp: 21.5, debuffExp: 0.88,
    rule: `锁定 ${SYM.alpha} = 1.00 · 产出指数 ×0.88`, reward: `全阶 ×2.1 · ${SYM.alpha} 范围拓宽至 [0.15, 6.0]` },
  { id: 2, name: 'E3 · 电弱统一', reqLogQ: 3.4, targetLogEp: 27.0, debuffExp: 0.85,
    rule: '禁用手动拨弦 · 产出指数 ×0.85', reward: '全阶 ×2.1 · 自动共振率升至 90%' },
  { id: 3, name: 'E4 · 夸克胶子浆', reqLogQ: 4.6, targetLogEp: 33.0, debuffExp: 0.82,
    rule: '禁用弦频加速 · 产出指数 ×0.82', reward: '全阶 ×2.1 · 解锁 T2 D-膜锚定' },
];

export const BRANE_SPECS = [
  { id: 0, code: 'D0', name: 'D0 粒子膜', reqLogB: 0.0,  effect: `每弦全局指数 +0.012 · 累计 ${SYM.B}<sup>0.32</sup>` },
  { id: 1, code: 'D1', name: 'D1 弦膜',   reqLogB: 1.2,  effect: `每弦 ${SYM.Q} 获取 ×2.6` },
  { id: 2, code: 'D2', name: 'D2 薄膜',   reqLogB: 2.5,  effect: '开启 AdS/CFT 全息边界投影' },
  { id: 3, code: 'D3', name: 'D3 空间膜', reqLogB: 4.0,  effect: '公比 −8% · 弦频底数 +0.028' },
  { id: 4, code: 'D4', name: 'D4 规范膜', reqLogB: 5.8,  effect: '解锁 3 模式膜碰撞周期' },
  { id: 5, code: 'D6', name: 'D6 高维膜', reqLogB: 7.8,  effect: '闭弦引力子辐射速率 ×100' },
  { id: 6, code: 'D9', name: 'D9 填充膜', reqLogB: 10.0, effect: '总开弦数平方协同 · 解锁 T3' },
];

export const MANIFOLD_SPECS = [
  { id: 0, name: '五次超曲面',     reqCy: 1, n: 5, perk: '复结构模额外 +25%' },
  { id: 1, name: '双三次流形',     reqCy: 2, n: 3, perk: '凯勒与复结构共享 15%' },
  { id: 2, name: 'K3 纤维化',      reqCy: 4, n: 4, perk: '引力子与全息熵 ×2' },
  { id: 3, name: '环面轨形 T⁶/Z₃', reqCy: 6, n: 6, perk: '三代共振 27× → 81×' },
  { id: 4, name: 'Schoen 自镜像',  reqCy: 8, n: 7, perk: '镜像惯性延至 35s' },
];

export const TOPO_CHALLENGES = [
  { id: 0, name: 'TC1 · 奇点吹胀',   reqCy: 2, targetLogEp: 155, debuffExp: 0.86,
    rule: '通量稳定锁死 0.60 · 指数 ×0.86', reward: '全阶 ×6.0 · 稳定上限 1.05' },
  { id: 1, name: 'TC2 · 大体积极限', reqCy: 4, targetLogEp: 210, debuffExp: 0.82,
    rule: `禁用复结构模 ${SYM.h21} · 指数 ×0.82`, reward: '全阶 ×6.0 · 凯勒模附带转生加成' },
  { id: 2, name: 'TC3 · 强镜像反转', reqCy: 6, targetLogEp: 268, debuffExp: 0.78,
    rule: '每 30 秒互换霍奇数 · 指数 ×0.78', reward: '全阶 ×6.0 · 开启 T4 门户' },
];

export const SUPERSTRING_THEORIES = [
  { id: 0, name: 'Type I · 无定向弦',    targets: [320, 344, 368], exps: [0.92, 0.89, 0.86], rule: '禁引力子与膜碰撞', reward: '每阶全局指数 +0.010' },
  { id: 1, name: 'Type IIA · 非手征',    targets: [348, 374, 400], exps: [0.89, 0.86, 0.83], rule: '禁用三代夸克共振', reward: '非三代亦提供拓扑倍率' },
  { id: 2, name: 'Type IIB · 自对偶',    targets: [376, 404, 432], exps: [0.86, 0.83, 0.80], rule: `${SYM.gs} 攀升 ×5`, reward: '解锁 S/T 自动对偶翻转' },
  { id: 3, name: 'Heterotic SO(32)',     targets: [412, 442, 472], exps: [0.83, 0.80, 0.77], rule: '生成器公比 +0.08', reward: '永久抵消 5% 价格公比' },
  { id: 4, name: `Heterotic ${SYM.E8}`,  targets: [442, 470, 496], exps: [0.80, 0.77, 0.74], rule: '禁手动拨弦与膜碰撞', reward: '展开第 11 维 M-理论' },
];

export const FLUX_SEEDS = [
  { name: '精细结构减半', mult: 1.35 },
  { name: '超对称未破缺', mult: 1.50 },
  { name: '反引力体空间', mult: 1.25 },
  { name: '强手征锁定',   mult: 1.40 },
  { name: '紧致加速场',   mult: 1.60 },
  { name: '真空零点共振', mult: 1.45 },
];

export const ACH_ROWS = [
  {
    title: `第一纪 · 弦与世界面（整行 ${SYM.Ep} +30%）`,
    items: [
      { id: 'a01', name: '第一声拨弦', desc: '触发首次精准共振窗口' },
      { id: 'a02', name: '十二阶泛音', desc: '谐波共振达到 n = 12' },
      { id: 'a03', name: '极小面积',   desc: '购齐全部 4 项世界面量化升级' },
      { id: 'a04', name: '激发态跃迁', desc: '完成至少 2 次激发态跃迁' },
      { id: 'a05', name: '普朗克破壁', desc: `普朗克能量突破 ${pow10HTML(12)}` },
    ],
  },
  {
    title: `第二纪 · 标准模型（整行 ${SYM.Q} +30%）`,
    items: [
      { id: 'a06', name: '夸克禁闭',   desc: '完成首次 T1 粒子凝聚' },
      { id: 'a07', name: '稳定物质',   desc: '集齐第一代费米子全部 4 节点' },
      { id: 'a08', name: '力场统一',   desc: '集齐规范玻色子全部 4 节点' },
      { id: 'a09', name: '粒子大满贯', desc: '点亮全部 16 个标准模型节点' },
      { id: 'a10', name: '对撞机首席', desc: '通关全部 4 项强子对撞实验' },
    ],
  },
  {
    title: `第三纪 · 膜与全息（整行 ${SYM.B} +30%）`,
    items: [
      { id: 'a11', name: '端点锚定',   desc: '完成首次 T2 D-膜锚定' },
      { id: 'a12', name: '交叉共振',   desc: '同时激活至少 3 对相邻交叉膜' },
      { id: 'a13', name: '边界投影',   desc: `全息熵 ${SYM.Sholo} 突破 ${pow10HTML(6)}` },
      { id: 'a14', name: '大爆炸编导', desc: '主动触发至少 3 次膜碰撞' },
      { id: 'a15', name: '七膜同辉',   desc: '解锁全部 7 种 D-膜' },
    ],
  },
  {
    title: `第四纪 · 拓扑美学（整行 ${SYM.T} +30%）`,
    items: [
      { id: 'a16', name: '六维折叠',   desc: '完成首次 T3 卡拉比-丘紧致化' },
      { id: 'a17', name: '三代夸克',   desc: `触发 |${SYM.h11} − ${SYM.h21}| = 3 共振` },
      { id: 'a18', name: '完美通量',   desc: '通量稳定度达到 1.00' },
      { id: 'a19', name: '流形收藏家', desc: '集齐全部 5 座经典流形' },
      { id: 'a20', name: '奇点征服者', desc: '通关全部 3 项拓扑畸变挑战' },
    ],
  },
  {
    title: `第五纪 · 对偶大师（整行 ${SYM.SD} +30%）`,
    items: [
      { id: 'a21', name: '击碎浮点',   desc: `普朗克能量突破 ${pow10HTML(308)}` },
      { id: 'a22', name: '尺度魔术师', desc: '执行首次 T-对偶翻转' },
      { id: 'a23', name: '强弱易形',   desc: '累计执行 5 次 S-对偶翻转' },
      { id: 'a24', name: '超对称合流', desc: '凝结至少 3 枚 U-对偶核心' },
      { id: 'a25', name: '五弦合一',   desc: '通关全部 15 阶超弦挑战' },
    ],
  },
  {
    title: `第六纪 · 弦景观终局（整行 ${SYM.LM} +30%）`,
    items: [
      { id: 'a26', name: '第十一维',   desc: '解锁 T5 11 维 M-理论' },
      { id: 'a27', name: '平行观测',   desc: `4 个景观子宇宙均突破 ${pow10HTML(300)}` },
      { id: 'a28', name: '词条调谐',   desc: '重随并优化过子宇宙通量词条' },
      { id: 'a29', name: '真空隧穿',   desc: '触发首次假真空衰变结算' },
      { id: 'a30', name: '人择原理',   desc: `累计人择常数 ${SYM.LM} 突破 ${pow10HTML(6)}` },
    ],
  },
];

export const SCALE_MILESTONES = [
  { logEp: 0,   label: '10⁻³⁵ m · 普朗克弦',   lore: '真空并非虚无。第一根一维弦在普朗克泡沫中苏醒。' },
  { logEp: 3,   label: '10⁻³⁰ m · 世界面',     lore: '弦在时空中扫出二维世界面，极小面积作用量开始支配演化。' },
  { logEp: 6,   label: '10⁻²⁵ m · 谐波共振',   lore: '拨弦频率与张力同相，离散泛音编织出宏观能量。' },
  { logEp: 12,  label: '10⁻¹⁸ m · 夸克轻子',   lore: '高频振动在低能视角下坍缩为点粒子——标准模型初现。' },
  { logEp: 20,  label: '10⁻¹⁵ m · 质子核子',   lore: '色荷在胶子场中被牢牢禁闭，十连跃迁升至 2.10×。' },
  { logEp: 36,  label: '10⁻¹⁰ m · 氢原子与膜', lore: '开弦端点触碰到了高维 D-膜。' },
  { logEp: 60,  label: '10⁻⁶ m · 全息边界',    lore: '体空间中的闭弦引力子，在低维边界投射出无尽全息熵。' },
  { logEp: 100, label: '10⁰ m · 六维紧致化',   lore: '多余的六维空间开始卷曲为卡拉比-丘流形。' },
  { logEp: 308, label: '10²⁶ m · 浮点边界',    lore: '能量击穿双精度极限，五种超弦理论在对偶镜像中合流。' },
  { logEp: 500, label: '11D · 弦景观终局',     lore: '第十一维缓缓展开，十的五百次方座真空在静默中并行呼吸。' },
];

export const SKILL_SPECS = [
  { id: 0, key: 'Z', name: '脉冲', cd: 16, dur: 0,  unlockLog: 3.5, desc: '连续 6 次谐波拨弦' },
  { id: 1, key: 'X', name: '锁相', cd: 32, dur: 8,  unlockLog: 5.5, desc: '8s 常开共振窗' },
  { id: 2, key: 'C', name: '跃迁', cd: 50, dur: 12, unlockLog: 7.0, desc: '12s 全产率 ×3' },
];

export const PROTO_COSTS = [3.0, 5.0, 7.0];
export const GLOBAL_PACE = 0.50;
export const SPEEDS = [1, 2, 5, 20, 100];
