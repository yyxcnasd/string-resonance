# 振弦纪 · String Resonance

极简科幻弦论点击放置游戏。设计参考《小黑屋（A Dark Room）》的克制留白与叙事节奏，配合单色精密示波器式的磷光余晖驻波动效与五声音阶 Web Audio 合成，零构建依赖、纯原生 ES Modules 架构。

## 项目结构

```text
String Resonance/
├── index.html                  # 语义化页面骨架（~300 行）
├── styles/
│   ├── tokens.css              # 设计令牌、黑白灰/琥珀单色系统与 TeX 排印
│   ├── base.css                # 无边框编辑室两栏布局与 A Dark Room 叙事日志
│   └── components.css          # 细线按钮、无框舞台、矩阵与光缝转场
└── src/
    ├── main.js                 # 启动编排与主循环
    ├── core/
    │   ├── math.js             # Log10 大数运算、光学对齐科学计数与物理符号字典
    │   ├── state.js            # 状态容器与存档归一化
    │   ├── audio.js            # Web Audio 五声音阶谐振合成
    │   └── storage.js          # localStorage 持久化与离线同步
    ├── data/
    │   └── config.js           # T0–T5 完整静态配置
    ├── game/
    │   ├── formulas.js         # 纯数值公式层
    │   ├── objectives.js       # 动态极简航标
    │   ├── actions.js          # 拨弦、涨落、技能、购买、转生、对偶与挑战
    │   └── engine.js           # 逻辑步进、自动购买与成就检测
    ├── render/
    │   ├── canvas.js           # DPR 适配与 4D 超立方体线框投影
    │   ├── stringStage.js      # 磷光余晖主驻波与相位环渲染
    │   └── eraStages.js        # T2–T5 高纪元观测画布
    └── ui/
        ├── effects.js          # 叙事日志、静默提示、光缝转场与瞬态 FX 总线
        ├── view.js             # 渐进显现与视图同步
        └── dom.js              # 静态 DOM 构建、事件委托与快捷键
```

## 玩法与快捷键

- `Space` 拨弦（琥珀相位弧内击中 `×3` 并积累连击）
- `E` 释放泛音过载（`×4` · 12 秒）
- `Z / X / C` 主动谐振技（脉冲 / 锁相 / 跃迁）
- `F` 捕获游离量子涨落奇点
- `1–8` 快速购弦 · `M` 一键最大 · `B` 激发态跃迁

## 本地运行与部署

> 由于使用原生 ES Modules，请通过本地 HTTP 服务打开（不要直接双击 `file://`）：

```bash
python -m http.server 8000
# 打开 http://localhost:8000
```

推送到 `main` 分支后，[.github/workflows/deploy.yml](.github/workflows/deploy.yml) 会自动部署至 GitHub Pages。
