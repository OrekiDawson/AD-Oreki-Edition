# 反物质维度：极速版

**从一点反物质开始，走过无限、永恒与现实。**

[在线游玩](https://oreki.net/) · [Android 安装与升级](https://wiki.oreki.net/player/download-and-version/android) · [阅读中文 Wiki](https://wiki.oreki.net/)

《反物质维度》（Antimatter Dimensions）是一款关于数字增长、重置与探索的增量游戏。当一个数量级已经远远不够，新的机制便会改变你理解增长的方式。

Antimatter Dimensions: Hyperfast（AD Hyperfast）是基于 Antimatter Dimensions 的非官方 MOD。它保留这种乐趣，同时缩短重复等待，让玩家把更多时间花在发现新机制、作出选择和迎接下一次突破上。

## 工程与站点

| 项目 | 你能在这里找到什么 |
| --- | --- |
| 主工程 | 游戏、共享 Rust 核心、Tauri 客户端、任务与发行 |
| [现网 Web 发布仓](https://github.com/OrekiDawson/OrekiDawson.github.io) | oreki.net 当前静态制品与部署记录 |
| [归档 Web 源码](https://github.com/OrekiDawson/AD-Oreki-Edition-Web) | 旧 Web 实现及可追溯的迁移基线 |
| [中文 Wiki](https://github.com/OrekiDawson/AD-Hyperfast-Wiki) | 游戏百科、攻略、原版译文和工程知识 |
| [归档 Android](https://github.com/OrekiDawson/AD-Oreki-Edition-Android) | 历史版本、发布记录及旧版存档兼容参考 |


主工程候选的浏览器制品与 Tauri 客户端已经共用 Web 界面，并用共享 Rust 模块的 WASM 实现托管节拍。其余 JavaScript 业务逐模块迁移并通过行为对照后切换。生产 Web 目前沿用[现网发布记录](https://github.com/OrekiDawson/OrekiDawson.github.io/deployments)。

## 我们想做怎样的 MOD？

- **快，但不跳过游戏。** 以约三小时的真实新档体验为目标，保留无限、永恒、现实、天神及最终突破的成长过程。
- **自动化，但不替玩家造进度。** 让调度器处理重复操作，资源、挑战、成就与重置仍由合法游戏机制结算。
- **跨平台共用同一套规则。** Web、Android 与桌面复用核心及界面，分别验证运行、生命周期和存档。
- **不靠商店加速。** 移除额外付费商店与数值加成，以原版双向存档兼容为目标和发布门禁。

这些是持续开发与验收的目标，不是对每一份已发布版本的通关时间或兼容性的保证。

## 从哪里开始贡献？

源码迁移通过 [#134](https://github.com/OrekiDawson/Antimatter-Dimensions-Hyperfast/pull/134) 集成。迁移合并前，从该 PR 的候选分支检出统一游戏源码；原 Web 仓的源码仍可用作原行为对照。旧 Android 仓保留归档版本与历史发行。

检出迁移候选后，玩法源码位于 `src/`，共享 Rust 模块位于 `crates/`，Tauri 客户端位于 `src-tauri/`。从仓库根运行 `node serve.mjs 8080 --no-open` 启动浏览器版，或用 `scripts/build_web_release.py` 从 Git 提交生成静态制品。

跨项目开发资料：

- [项目导航](项目导航.md) · [仓库索引](项目管理/仓库索引.md)
- [双端差异](WEB_ANDROID_DIFFERENCES.md) · [共享规范](shared/)
- [事实索引](FACTS.md) · [任务索引](任务/INDEX.md) · [运行报告](reports/)
- [协作规则](AGENTS.md) · [常驻任务书和完整续执行 Prompt](任务书.md#当前-goal-续执行-prompt)

报告问题时，提供平台、版本、复现步骤及脱敏证据即可。不要公开私人存档、密码或密钥。

## 关于原版

感谢 [IvarK 与 Antimatter Dimensions 的贡献者](https://github.com/IvarK/AntimatterDimensionsSourceCode)。各仓库的代码、文字和素材适用各自的许可及上游声明；本总览不额外授予第三方素材的使用权。

数字可以继续长大，游戏规则仍然需要讲道理。
