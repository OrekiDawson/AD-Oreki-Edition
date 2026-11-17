# 各子仓库索引（AD-Oreki-Edition-Workspace 总管理仓库，原 AD-Oreki-Unified）

> 本文件是**项目状态索引**，不是 Git Submodule、不锁定子仓库版本。实际源码、历史与发布以各独立仓库为准；下表 SHA 会随开发更新。

| 项目 | GitHub 仓库 | 用途 | 当前默认分支 HEAD |
| --- | --- | --- | --- |
| Android MOD | https://github.com/OrekiDawson/AD-Oreki-Edition-Android | Android 3.21 基线 MOD 源码、Gradle/AGP 构建、签名、AVD 验收 | main @ f885c28cd |
| Web MOD | https://github.com/OrekiDawson/AD-Oreki-Edition-Web | Web MOD 源码、Node 工具、Playwright 验收、冻结上游差异 | main @ ca3b0a5 |
| frame-observer | https://github.com/OrekiDawson/frame-observer | Android 真实屏幕截图/帧统计/控件树观测工具 | main @ e7ea390 |
| GitHub Pages 部署 | https://github.com/OrekiDawson/OrekiDawson.github.io | oreki.net 静态部署仓库（部署副本，非功能源码入口） | main @ 8b43bb4 |

## 关系说明

- 四个仓库相互**独立**：各自 Git、CI/CD、签名与发布门禁，不共享 Git 历史，不互为 Submodule。
- 根目录总管理仓库（本仓库）只维护项目级规则、事实、文档索引、任务/交接索引与跨端共享规范，不包含任何子仓库源码。
- 本工作区确实存在、但**不是**当前生产架构的旧仓库：已删除的私有构建仓库（历史报告中有记录）——不得作为现行发布链引用。
- 本地主检出（2026-11-17 路径迁移后）：`Android/`（Android）、`Web/`（Web）、`site/`（Pages）、`frame-observer/`；工作树统一位于 `工作树/{android,web,pages}/`（原 `worktrees/`），映射见 [文档/WORKTREE_MAPPING.md](WORKTREE_MAPPING.md)。
- 本次迁移只改变本地目录名：四个子仓库的 GitHub 仓库名、Pages 站点与页面路径（oreki.net）未变；总管理仓本身上级 URL 于 2026-11-17 由 `AD-Oreki-Unified` 改名为 `AD-Oreki-Edition-Workspace`（旧 URL 自动重定向，页面未变）。上表 HEAD 为 2026-11-17 核对的 origin/main。

## 更新方式

当子仓库默认分支 HEAD 变化、新增/废弃仓库时，由 Lead 在项目级变更中更新本表（一种可追溯的项目状态记录，不追求每次提交实时同步）。
