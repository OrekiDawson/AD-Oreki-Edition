# AD-Oreki-Edition 总项目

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
| 已确认事实及对应证据 | [事实索引](FACTS.md) · [事实分册导航](项目管理/事实/README.md) |
| 历史原始事实 | [历史事实完整汇编](项目管理/历史事实完整汇编.md)（只读历史快照，不再继续堆叠） |
| Android/Web 机制差异 | [双端差异表](WEB_ANDROID_DIFFERENCES.md) |
| 子仓库及实际源码入口 | [仓库索引](项目管理/仓库索引.md) |
| 本地 Git 工作树与历史路径 | [工作树映射记录](项目管理/工作树映射.md) |
| 任务、运行证据与交接 | [任务索引](tasks/INDEX.md) · [运行报告](reports/) · [交接索引](handoff/INDEX.md) |
| 目录清理、中文命名规则 | [目录与中文命名约定](项目管理/目录与中文命名约定.md) |
| 旧暂停与历史规则 | [历史暂停记录](archive/项目暂停记录.md) |

这里的 `FACTS.md`、`RULES_INDEX.md` 与 `AGENTS.md` 是保留原有工具兼容性的标准入口，**不把当轮构建结果写成永久状态**；有效的源码 HEAD、PR、Actions、发布状态和余额应到各平台实时核对。

## 目录职责

| 目录 | 内容 |
| --- | --- |
| `项目管理/` | 仓库索引、工作树映射、事实分册、交接记录和目录治理 |
| `tasks/` | 当前与历史任务编号、执行条件和验收口径 |
| `reports/` | 设备、CI、游戏长跑与版本关联证据 |
| `handoff/` | 开发轮次的交接说明 |
| `shared/` | 跨仓共同协议与标准 |
| `research/` | 调研材料 |
| `scripts/`、`.agent-runtime/` | 跨仓操作和 Agent 工具配置 |
| `archive/` | 过期规则、暂停快照与历史事实的只读归档 |

曾并存的 `文档/` 与旧 `docs/` 中文资料已按原文归到 `项目管理/历史归档/`；原始版本通过 Git 历史仍可追溯。工程接口所需英文文件名与路径保持不变，新增可读说明统一用简体中文。

| 目录 | 用途 |
|---|---|
| `Android/` | Android MOD 源码、Gradle 构建、官方基线与 APK 验证 |
| `Web/` | Web MOD 源码、浏览器运行入口与 Web 测试 |
| `Wiki/` | Wiki 源码、内容与文档发布配置 |
| `site/` | GitHub Pages 部署仓库 |
| `frame-observer/` | Android 截图、帧统计、控件树和日志观测 |
| `shared/` | 跨端共享规范和资料 |
| `项目管理/` | 仓库索引、工作树映射、交接记录和目录治理 |
| `文档资料/` | 设计、研究、环境说明与历史技术资料 |
| `工作树/` | Android、Web、Pages 的独立 Git 工作树 |

## 核心产品约束

- Android 与 Web 均以真实游戏状态推进，禁止伪造资源、存档、成就、挑战结算或终局。
- 新档 **≤180 分钟合法通关**与**五阶段自然玩家体验**分别验收；`PACING FAIL` 必须安全停测并优先修复。
- STD/IAP 商店及其广告/游戏数值加成从双端移除，保留原版合法的游戏内购买机制。
- **与各自对应官方原版的双向存档兼容**是独立发布门禁，不清零或改写历史购买记录。
- 生产源码只在对应 Android/Web 仓库维护；Pages 是部署副本，不在总工作区或发布仓直接开发游戏功能。

上述内容为持续目标，**不代表当前任一 APK 或部署 Commit 已通过验收**。

## 开发与反馈

各仓库相互独立、独立 CI/CD 与发布门禁；完整说明见 [项目管理/仓库索引.md](项目管理/仓库索引.md)。

本地 Git 工作树统一位于 `工作树/{android,web,pages}/`，路径映射见 [项目管理/工作树映射.md](项目管理/工作树映射.md)。

## 2. 规则与事实

- 总规则：[AGENTS.md](AGENTS.md)
- 规则索引：[RULES_INDEX.md](RULES_INDEX.md)
- 当前事实：[FACTS.md](FACTS.md)
- 目录治理：[项目管理/目录治理/规则生效与迁移记录-2026-11-21.md](项目管理/目录治理/规则生效与迁移记录-2026-11-21.md)
- Android：[Android README](Android/README.md)
- Web：[Web README](Web/README.md)
- 屏幕观测：[frame-observer README](frame-observer/README.md)

规则、事实和测试证据分别以对应入口为准；本文件不复制专项规则或一次性运行结果。

## 3. 常用入口

### 3.1 Web

```bash
cd Web
node serve.mjs 8080
```

访问 `http://127.0.0.1:8080/`。线上入口为 <https://oreki.net>。

### 3.2 Android

```bash
cd Android
./gradlew assembleRelease --offline --no-daemon --console=plain
```

构建、签名、AVD 验证和发布按 [Android AGENTS.md](Android/AGENTS.md) 执行。构建成功不等于稳定版。

### 3.3 frame-observer

```bash
cd frame-observer
./gradlew assembleDebug --offline --no-daemon --console=plain
```

该工具只观测真实 Android 屏幕，不代替游戏逻辑，也不执行自动点击。

## 4. 工作区约束

保留已有修改，避免同时写入同一仓库、AVD、构建目录或发布产物。Android 业务使用 Kotlin，Web 使用项目现有 JavaScript 模块；普通文档、注释和玩家可见文本使用简体中文官方术语。真实 GUI、存档和 APK 证据必须与对应版本身份绑定。

## 5. 进一步阅读

- 中文导航：[项目导航.md](项目导航.md)
- Android 规则：[Android/AGENTS.md](Android/AGENTS.md)
- Web 规则：[Web/AGENTS.md](Web/AGENTS.md)
- 共享玩法标准：[Android](Android/docs/SHARED_GAMEPLAY_STANDARD.md) · [Web](Web/docs/SHARED_GAMEPLAY_STANDARD.md)
- 跨端差异：[WEB_ANDROID_DIFFERENCES.md](WEB_ANDROID_DIFFERENCES.md)

## 6. 许可证与反馈

各子项目的许可证、第三方声明和反馈入口以对应仓库文件为准。报告问题时请提供项目、版本或提交、设备环境、复现步骤和脱敏日志，不要上传密钥、个人路径或真实用户存档。

## 7. 上游基线与 MOD 版本

- **基线冻结（2026-11-13 起）**：Android 固定官方 3.21.0；Web 固定 2026-07-17 上游（`IvarK/AntimatterDimensionsSourceCode` @ `5409e320`）。允许只读监测上游安全/重大缺陷；禁止未经授权自动升级、合并、改基线或发布。
- **选择性移植**：安全/崩溃/存档/数据错误优先评估；性能需实测收益；重大新玩法单独评估；普通 UI/重构/混淆/纯版本号默认不跟进。
- **独立 MOD 版本**：Oreki Edition 从 `1.0.0` 起（1.0.1 patch / 1.1.0 兼容增强 / 2.0.0 重大变更）；Android **每次正式发布 `versionCode` 必须严格大于历史已发布最大值**（当前 `30210000`），且**原版基线 versionCode 与 MOD 发布 versionCode 分开记录**；迁移前保持包名、签名和存档兼容。
- **完整基线升级三种边界**：研究评估无需新授权（不得改冻结基线/整包替换）；用户授权必须（完整基线替换须用户明确批准的新轮次）；正式发布门禁全部满足（合格稳定版、AGP 正式构建运行验收、无 P0、存档/签名兼容、双端行为等价、收益/成本评估）。
- 权威条款：`AGENTS.md` 第 11 节；Android `AGENTS.md` 第 9 节与 `docs/DELIVERY_RULES.md` 第 6 节；Web `AGENTS.md` 第 10 节与 `docs/DELIVERY_RULES.md` 第 5 节。

新开发首先查所涉子仓库的 `AGENTS.md`、最新 PR/Issue 和现有定向测试。Android 业务使用 Kotlin；Web 使用项目现有 JavaScript 模块。任何修改先确认来源仓库和工作树，避免并行 Agent 冲突；遵守实际预算、签名、GitHub CI、Reviews 与正式发布门禁。

报告问题请附平台、版本/Commit、复现步骤与脱敏证据，不上传密码、API 密钥、私人存档或签名材料。
