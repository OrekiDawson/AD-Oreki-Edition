# 反物质维度 · Oreki Edition 跨仓工作区

这是 Android、Web、中文 Wiki、屏幕观测工具与 Pages 发布链的**总管理仓库**，负责中文导航、项目级规则、事实索引、任务交接及跨平台差异。**这里不是游戏源码仓库，也不包含 Android/Web 子仓库的 Git 工作树。**

- [Android 版源码](https://github.com/OrekiDawson/AD-Oreki-Edition-Android)
- [Web 版源码](https://github.com/OrekiDawson/AD-Oreki-Edition-Web) · [在线游戏](https://oreki.net)
- [中文知识库](https://github.com/OrekiDawson/AD-Oreki-Wiki) · [在线 Wiki](https://wiki.oreki.net)
- [屏幕观测工具](https://github.com/OrekiDawson/frame-observer)
- [GitHub Pages 部署副本](https://github.com/OrekiDawson/OrekiDawson.github.io)

## 常用中文入口

| 想查找什么 | 去哪里 |
| --- | --- |
| 当前授权、预算与合并约束 | [工作区 Agent 规则](AGENTS.md) |
| 已确认事实及对应证据 | [事实索引](FACTS.md) · [事实分册导航](docs/事实/README.md) |
| 历史 750 KB 原始事实 | [历史事实完整汇编](docs/历史事实完整汇编.md)（只读历史快照，不再继续堆叠） |
| Android/Web 机制差异 | [双端差异表](WEB_ANDROID_DIFFERENCES.md) |
| 子仓库及实际源码入口 | [仓库索引](docs/REPOSITORIES.md) |
| 本地 Git 工作树与历史路径 | [工作树映射记录](docs/WORKTREE_MAPPING.md) |
| 任务、运行证据与交接 | [任务索引](tasks/INDEX.md) · [运行报告](reports/) · [交接索引](handoff/INDEX.md) |
| 目录清理、中文命名规则 | [目录与中文命名约定](docs/目录与中文命名约定.md) |
| 旧暂停与历史规则 | [历史暂停记录](archive/项目暂停记录.md) · [旧规则归档](docs/agent-policy/LEGACY_2026-11-17.md) |

这里的 `FACTS.md`、`RULES_INDEX.md` 与 `AGENTS.md` 是保留原有工具兼容性的标准入口，**不把当轮构建结果写成永久状态**；有效的源码 HEAD、PR、Actions、发布状态和余额应到各平台实时核对。

## 目录职责

| 目录 | 内容 |
| --- | --- |
| `docs/` | 中文说明、事实分册、工作树映射及历史文档 |
| `tasks/` | 当前与历史任务编号、执行条件和验收口径 |
| `reports/` | 设备、CI、游戏长跑与版本关联证据 |
| `handoff/` | 开发轮次的交接说明 |
| `shared/` | 跨仓共同协议与标准 |
| `research/` | 调研材料 |
| `scripts/`、`.agent-runtime/` | 跨仓操作和 Agent 工具配置 |
| `archive/` | 过期规则、暂停快照与历史事实的只读归档 |

曾并存的 `文档/` 已按原文归到 `docs/历史归档/`；原始版本通过 Git 历史仍可追溯。工程接口所需英文文件名与路径保持不变，新增可读说明统一用简体中文。

## 核心产品约束

- Android 与 Web 均以真实游戏状态推进，禁止伪造资源、存档、成就、挑战结算或终局。
- 新档 **≤180 分钟合法通关**与**五阶段自然玩家体验**分别验收；`PACING FAIL` 必须安全停测并优先修复。
- STD/IAP 商店及其广告/游戏数值加成从双端移除，保留原版合法的游戏内购买机制。
- **与各自对应官方原版的双向存档兼容**是独立发布门禁，不清零或改写历史购买记录。
- 生产源码只在对应 Android/Web 仓库维护；Pages 是部署副本，不在总工作区或发布仓直接开发游戏功能。

上述内容为持续目标，**不代表当前任一 APK 或部署 Commit 已通过验收**。

## 开发与反馈

新开发首先查所涉子仓库的 `AGENTS.md`、最新 PR/Issue 和现有定向测试。Android 业务使用 Kotlin；Web 使用项目现有 JavaScript 模块。任何修改先确认来源仓库和工作树，避免并行 Agent 冲突；遵守实际预算、签名、GitHub CI、Reviews 与正式发布门禁。

报告问题请附平台、版本/Commit、复现步骤与脱敏证据，不上传密码、API 密钥、私人存档或签名材料。
