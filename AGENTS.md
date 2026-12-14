# AGENTS.md — 开发者与 AI 协作硬规则

## 常用命令与环境踩坑
- **开发预览**：`npm run dev`（建议加 `-- --host 127.0.0.1 --port 5173 --force` 清空旧依赖缓存）。
- **单元测试**：`npm test`（Vitest 全量测试位于 `src/engine/__tests__/`）。
- **生产构建（Windows 避坑）**：系统默认 `%TEMP%` 可能因 `esbuild` 权限报 `Access is denied`，构建时必须将临时目录指向仓库内：
  ```powershell
  $tmpDir = Join-Path (Get-Location) 'node_modules\.tmp'; New-Item -ItemType Directory -Force -Path $tmpDir | Out-Null; $env:TEMP = $tmpDir; $env:TMP = $tmpDir; npm run build
  ```

## 架构硬边界
- **纯内核单向流**：核心规则、数值推导与状态变更必须写在 `src/engine/` 及其子系统中，通过 `CommandDispatcher`（`src/engine/kernel/CommandDispatcher.ts`）与 `DomainEventBus`（`src/engine/kernel/EventBus.ts`）解耦联动。
- **Store 薄桥接原则**：`src/store/gameStore.ts` 仅代理状态同步、UI 弹窗桥接与存档持久化，禁止在 Store 或 React 组件内直接拼接硬编码剧情特判或直改 `engine.state` 绕过业务系统。
- **唯一真相源**：
  - 宗门统一读写 `state.world.sects`（辅以 `src/data/sects.ts` 的 `buildSectDataFromWorldSect`），禁止再制造静态宗门双轨；
  - 洞府统一读写 `state.abode` 与大地图 `playerHex` 绑定，禁止依赖废弃字段 `state.home`；
  - 灵石收支统一经 `EconomySystem` / `engine.addSpiritStones` / `engine.spendMoney`。
- **存档兼容性**：任何 `PlayerState` / `WorldSnapshot` 扩展字段必须在 `src/engine/kernel/SaveManager.ts` 的 `migrateSaveData` 中补全默认迁移，防止老存档读档崩溃或数值变 `NaN`。

## 代码与视觉红线
- **TypeScript 严格校验**：`tsconfig.app.json` 开启 `noUnusedLocals`、`noUnusedParameters` 与 `erasableSyntaxOnly`；测试文件须显式 `import { describe, it, expect } from 'vitest'`。
- **青墨素绢美学与字体**：严格遵守 `design_system.md`（浅色暖白素绢阅读区 `#F6F1E7` + 墨炭主字 `#1F2421`，禁止在 `src/` 新增暗黑 `bg-slate-900` 旧风格弹窗）。
- **禁止外网字体与糊边**：严禁引入 Google Fonts 外链，严禁使用 `.text-outlined*` / `-webkit-text-stroke` 描边中文字体，`Ma Shan Zheng` 仅用于 `>= 32px` 展示标题。

## 深入文档指针
| 文档 | 用途 |
| :--- | :--- |
| [README.md](./README.md) | 项目现状、启动/构建方式、快捷键与 M5/M6 路线规划 |
| [CHANGELOG.md](./CHANGELOG.md) | 各阶段版本新增功能、优化与缺陷修复记录 |
| [design_system.md](./design_system.md) | 青墨素绢色板 Token 与离线三层字体规范 |
