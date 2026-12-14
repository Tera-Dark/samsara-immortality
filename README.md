# 轮回·仙途 (`samsara-immortality`)

一款东方修仙人生模拟与大地图自由探索 RPG，融合《鬼谷八荒》式六边形多州漫游、五行意图破罡回合制战斗、活世界动态演化与跨世轮回养成。

## 当前开发状态（2026-12-14）

- **已完成阶段**：`M0`（工程清理与离线清晰字体地基）→ **悬浮 HUD 布局重塑** → `M1`（单向内核与 V2 存档统一）→ `M2`（多州六边形大地图与秘境探秘）→ `M3`（五行灵韵·意图破罡回合制与五大道途）→ `M4`（活世界模拟、因果导演、洞府大阵、丹符耦合与三分支终局）。
- **核心已实装体验**：
  - **青墨素绢·宋韵新国风**：暖白素绢 `#F6F1E7` 主阅读面搭配青黛墨韵 `#162229` 地图/沉浸框；内置 `@fontsource` 离线三层清晰字体（`Noto Sans SC` UI / `Noto Serif SC` 叙事 / `JetBrains Mono` 等宽数值 / `Ma Shan Zheng` 严格限 32px+ 印章标题），支持设置面板「标准 / 大号护眼」字号切换。
  - **多州六边形大地图探索**：4 大渐进州域（青元/玄苍/沧溟/太虚），Canvas 2D 分层渲染、战争迷雾、A* 寻路、神识堪舆扫图、同格 NPC 偶遇互动与 4 步推险式秘境连环探秘。
  - **五行灵韵·意图破罡回合制**：地脉五行灵气珠与每回合 1 次「调息化气」、敌方下回合意图明牌、五行相克「破罡失衡」（打断重击蓄力并返还混元灵珠）、5 大道途心法（剑修/丹毒/体修/冰阵/魔修）与 4 件温养本命法宝、6 神通槽位、快捷战符、弱敌「神念威压」与「演武托管」。
  - **活世界与因果导演**：`WorldSimSystem` 推进天地异象轮换、世界 NPC 寿元突破迁移与宗门外交编年大事记；`CausalitySystem` 记录宿怨/善缘因果并在岁月流转后动态唤起回调事件；洞府迁址坐落大地图六角格、三座核心大阵（聚灵/地火丹房/护山大阵）、丹符联动炼制、仪式化渡劫与金丹/元婴高境界三分支归墟终局。

## 启动、测试与构建

```bash
# 安装依赖
npm install

# 启动本地开发预览 (Vite)
npm run dev

# 运行 Vitest 全量单元测试（M0-M4 共 5 个测试文件，24 条用例）
npm test
```

> **Windows PowerShell 构建提示**：若系统全局 `%TEMP%` 存在 `esbuild` 临时目录权限拦截，可将临时目录指向 `node_modules\.tmp` 后执行构建：
> ```powershell
> $tmpDir = Join-Path (Get-Location) 'node_modules\.tmp'; New-Item -ItemType Directory -Force -Path $tmpDir | Out-Null; $env:TEMP = $tmpDir; $env:TMP = $tmpDir; npm run build
> ```

## 操作与快捷键

- `W / A / S / D` 或 `方向键` / `Q / E`：3 岁后在六边形大地图上自由移动
- `K`：神识堪舆，扫描并揭示周边隐藏灵泉、古修洞府与道碑
- `Space`：在主场景重复上一次时间推进 / 修炼行动
- `Esc`：逐层关闭当前开启的浮窗面板
- `Ctrl + E`：打开事件编辑器

## 后续路线规划

- **M5（全量国风美术与听觉精修）**：批量生产并替换角色/NPC/妖兽立绘、地形图块、道具图标与古风交互音效/BGM，完善 Steam 商店视觉质感。
- **M6（Steam 发行级打磨与桌面封装）**：前 15 分钟新手引导细化、全快捷键与 Steam Deck 手柄适配、自动化寿命与数值平衡压测、Tauri 2 / Electron 离线桌面端打包。

## 技术栈

- React 19 + TypeScript（严格 `tsc -b` 校验）
- Vite 6 + Tailwind CSS
- Zustand（薄状态桥接） + Vitest
- `@fontsource/noto-sans-sc` / `noto-serif-sc` / `jetbrains-mono` / `ma-shan-zheng`（全离线字体包）
