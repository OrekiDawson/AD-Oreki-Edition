# AD-Oreki-Edition 总项目

这是 Android、Web、中文 Wiki、屏幕观测工具与 Pages 发布链的**总管理仓库**，负责中文导航、项目级规则、事实索引、任务交接及跨平台差异。生产源码只保留在各自独立子仓库中，本仓不转为 Submodule，也不合并子仓库历史。

当前按用户明确授权执行 **R125**：完成 2026-11-22 严重卡死事故后的 Git 现场恢复、五仓中文目录集中迁移、工作树与路径修复，并恢复 Android/Web 真实游戏开发。R124 的历史成果和证据不重记为 R125。

## 快速入口

| 想查找什么 | 去哪里 |
| --- | --- |
| 当前授权、预算与合并约束 | [工作区 Agent 规则](AGENTS.md) |
| 已确认事实及对应证据 | [事实索引](FACTS.md) · [事实分册导航](项目管理/事实/README.md) |
| 历史原始事实 | [历史事实完整汇编](项目管理/历史事实完整汇编.md)（只读历史快照） |
| Android/Web 机制差异 | [双端差异表](WEB_ANDROID_DIFFERENCES.md) |
| 子仓库及实际源码入口 | [仓库索引](项目管理/仓库索引.md) |
| 本地 Git 工作树与历史路径 | [工作树映射记录](项目管理/工作树映射.md) |
| 任务、运行证据与交接 | [任务索引](任务/INDEX.md) · [运行报告](reports/) · [交接索引](项目管理/交接记录/INDEX.md) |
| R125 故障恢复与迁移证据 | [R125 恢复报告](reports/R125/R125-故障恢复与全仓集中迁移报告.md) |
| 目录清理与中文命名规则 | [目录与中文命名约定](项目管理/目录与中文命名约定.md) |
| 旧暂停与历史规则 | [历史暂停记录](archive/项目暂停记录.md) |

`FACTS.md`、`RULES_INDEX.md` 与 `AGENTS.md` 保留原有工具兼容入口，不把当轮构建结果写成永久状态；有效源码 HEAD、PR、Actions、发布状态和余额应在各平台实时核对。

## 项目组成

| 目录 | 用途 |
| --- | --- |
| `安卓端/` | Android MOD 源码、Gradle 构建、官方基线与 APK 验证 |
| `网页端/` | Web MOD 源码、浏览器运行入口与 Web 测试 |
| `中文维基/` | Wiki 源码、内容与 Quartz 站点 |
| `网站部署/` | GitHub Pages 部署副本 |
| `屏幕观测/` | Android 截图、帧统计、控件树和日志观测 |
| `工作树/` | 各独立仓的链接 Git 工作树 |
| `项目管理/` | 仓库索引、工作树映射、事实分册、交接和目录治理 |
| `任务/` | 当前与历史任务、执行条件和验收口径 |
| `reports/` | 设备、CI、游戏长跑与版本关联证据 |
| `文档资料/` | 设计、研究、环境说明与历史技术资料 |
| `shared/` | 跨端共享规范 |
| `脚本/`、`.agent-runtime/` | 本机项目操作和 Agent 工具入口 |

曾并存的旧英文仓库目录已在 R125 本地迁移为中文直属目录；历史报告中的旧路径保留为当时事实，不改写。工程接口要求的包名、模块名、配置文件名和协议路径保持原样。

## 独立仓库

| 项目 | GitHub 仓库 | 本地主检出 |
| --- | --- | --- |
| Android MOD | `OrekiDawson/AD-Oreki-Edition-Android` | `安卓端/` |
| Web MOD | `OrekiDawson/AD-Oreki-Edition-Web` | `网页端/` |
| 中文 Wiki | `OrekiDawson/AD-Oreki-Wiki` | `中文维基/` |
| 屏幕观测 | `OrekiDawson/frame-observer` | `屏幕观测/` |
| GitHub Pages | `OrekiDawson/OrekiDawson.github.io` | `网站部署/` |

各仓库独立维护 Git 历史、分支、CI/CD、签名与发布门禁。完整映射和迁移依据见 [项目管理/仓库索引.md](项目管理/仓库索引.md) 与 [项目管理/工作树映射.md](项目管理/工作树映射.md)。

## 核心产品约束

- Android 与 Web 均以真实游戏状态推进，禁止伪造资源、存档、成就、挑战结算或终局。
- 新档 **≤180 分钟合法通关**与**五阶段自然玩家体验**分别验收；`PACING FAIL` 必须保留证据、停止无效长跑并优先修复。
- STD/IAP 商店及其广告、游戏数值加成从双端移除，保留原版合法的游戏内购买机制与历史字段。
- 与各自对应官方原版的双向存档兼容是独立发布门禁，不清零或改写历史购买记录。
- 生产源码只在对应安卓端/网页端仓库维护；网站部署是发布副本，不在总工作区直接开发游戏功能。

上述内容是持续目标，不代表当前任一 APK 或部署 Commit 已通过验收。

## 常用命令

### Web

```bash
cd 网页端
node serve.mjs 8080
```

访问 `http://127.0.0.1:8080/`。线上入口为 <https://oreki.net>。

### Android

```bash
cd 安卓端
./gradlew assembleRelease --offline --no-daemon --console=plain
```

构建、签名、AVD 验证和发布按 [安卓端 AGENTS.md](安卓端/AGENTS.md) 执行。构建成功不等于稳定版。

### 屏幕观测

```bash
cd 屏幕观测
./gradlew assembleDebug --offline --no-daemon --console=plain
```

该工具只观测真实 Android 屏幕，不代替游戏逻辑，也不执行自动点击。

## 进一步阅读

- [项目导航](项目导航.md)
- [安卓端规则](安卓端/AGENTS.md)
- [网页端规则](网页端/AGENTS.md)
- [共享玩法标准：安卓端](安卓端/docs/SHARED_GAMEPLAY_STANDARD.md) · [网页端](网页端/docs/SHARED_GAMEPLAY_STANDARD.md)
- [跨端差异](WEB_ANDROID_DIFFERENCES.md)

报告问题请附平台、版本或 Commit、复现步骤与脱敏证据，不要上传密码、API 密钥、私人存档或签名材料。
