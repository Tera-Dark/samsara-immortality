# Changelog

## [Unreleased] - 2026-12-14（M0 ~ M4 核心架构与玩法重塑）

### Added
- **M0 工程清理与离线清晰字库**：
  - 接入 `Vitest` 单元测试框架并建立 [engine.smoke.test.ts](src/engine/__tests__/engine.smoke.test.ts)。
  - 接入 `@fontsource` 全离线三层字库（`Noto Sans SC`、`Noto Serif SC`、`JetBrains Mono`、`Ma Shan Zheng`）与字号护眼切换，确立 `design_system.md`「青墨素绢·宋韵新国风」Token 规范。
- **《鬼谷八荒》式悬浮 HUD**：
  - 新增 `PlayerCornerHUD`、`TopRightHUD`、`MiniLogHUD`、`BottomActionBar`、`SceneStage` 四角悬浮与底部 Dock 架构，支持 `Space` / `Esc` / `WASD` / `K` 全快捷键。
- **M1 单向内核解耦与 V2 存档**：
  - 新增 `CommandDispatcher`、`DomainEventBus`、`SaveManager`（`SAVE_VERSION = 2` 兼容迁移）、`EconomySystem`、`BattleSupportSystem` 及 [m1.kernel.test.ts](src/engine/__tests__/m1.kernel.test.ts)。
  - 合并宗门、洞府、货币唯一真相源，清理死亡 `state.home` 双轨与随机无种子生成问题。
- **M2 多州六边形大地图与探索系统**：
  - 新增 `HexMath`、`HexWorldGenerator`、`HexExplorationSystem`、`HexMapCanvas`、`ExpeditionModal` 与重构版 4 州 `WorldMap`（青元/玄苍/沧溟/太虚），支持战争迷雾、A* 自动寻路、神识堪舆与 4 步推险式秘境探秘，配套 [m2.hexworld.test.ts](src/engine/__tests__/m2.hexworld.test.ts)。
- **M3 【五行灵韵·意图破罡】回合制战斗**：
  - 重构 `CombatEngine` 与 `CombatPanel`，上线地脉五行灵珠生成、1 次/回合「调息化气」、敌方意图明牌、五行相克「破罡失衡」、5 大道途心法、4 件本命法宝、6 神通槽位、`SkillsPanel` 流派整备、快速战符、弱敌「神念威压」与「演武托管」，配套 [m3.combat.test.ts](src/engine/__tests__/m3.combat.test.ts)。
- **M4 活世界模拟、因果导演与高境界升维**：
  - 新增 `WorldSimSystem`（天地异象轮换、NPC 演化迁移与突破、宗门外交、高阶归墟棋局三分支终局）与 `CausalitySystem`（宿怨/善缘因果账本与动态导演回响事件），配套 [m4.worldsim.test.ts](src/engine/__tests__/m4.worldsim.test.ts)。
  - 扩展洞府大地图迁址与三座大阵（聚灵大阵/地火丹房/护山大阵）、丹符耦合配方（玄甲护身符/太乙破罡符/护心抗劫丹）与仪式化渡劫筹备，新增浅色青墨素绢版 `ChronicleModal`（「天机观象台与因果记忆簿」）并重制 `AbodePanel`、`AlchemyPanel` 与 `VictoryOverlay`。

### Fixed
- 修复开局与境界重算时 `battleStats.HP / MP` 为 `undefined` 导致显示 `0/MAX_HP` 的缺陷。
- 修复 `TravelSystem.ts` 残留中文乱码字符与行囊/坊市同 `itemId` 物品触发的 React duplicate key 警告。
- 修复 `CombatSystem.ts` 击碎护体灵罡打断蓄力时 `this.state.chargingHeavy` 未同步重置的缺陷。
- 清理根目录残留的 10 个历史构建/Lint 报告文件（`build_*.txt`、`eslint_report*`、`lint_*`、`design_preview.html`）。

---

## 0.9.0

首个适合公开试玩的版本。

### Added

- 完整的开局成长与早期主线链路
- 地图、地点交互、同地人物与关系发展
- 角色信息、背包、功法、命格、任务、图鉴与系统日志
- 多槽位存档、导入导出、轮回流程
- 游戏内游玩指南、发布说明与首次进入版本提示

### Improved

- 首页与主界面整体 UI/UX 重构
- 角色信息、行动区、背包、功法页、NPC 列表统一视觉风格
- 系统日志自动定位最新内容
- 顶部信息栏、左侧命盘与属性区排版密度优化
