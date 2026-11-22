# AD-Oreki-Edition 总项目

《反物质维度》Oreki Edition 的统一工作区，集中管理 Android、Web、真实屏幕观测工具和跨端资料。当前按用户明确授权执行 R125；历史开发轮次与测试记录保留供追溯，R124 成果不重记为 R125。

本仓库是**根目录总管理仓库**：只维护项目级规则、事实、文档索引、任务/交接索引与跨端共享规范；各源码仓库保持独立，不转 Submodule、不合并历史。

## 项目状态与开发成本（2026-11-22）

**当前状态：`R125` 进行中。** 正在完成严重卡死事故后的 Git 与工作树恢复、全项目仓库集中迁移、中文目录重命名、路径修复及 Android/Web 双端真实开发恢复。已有源码、PR、Issues、Release、测试证据和部署记录保持可追溯，历史候选版本未经真实运行验收仍不得称为稳定版。

- **费用门禁**：恢复开发前须明确批准人民币预算、周期、Provider 和任务范围；预算消耗达到 80% 时预警，达到 100% 时停止新增付费调用；DeepSeek 可用余额低于 ¥10 时维持已有全员暂停规则。禁止通过换 Key、模型或账号规避预算。
- **Kody / Kodus**：用户已于 2026-11-20 明确恢复 Kody 审查；保留现有 Actions 触发和 Codex 自动审查，所有 Kody 审查仅允许 Balanced，严禁 Heavy。Android/Web 共用 UTC+8 自然日 100 次全局计数池，80 次预警、100 次拒绝新增，不设单仓额度。`Skipped` / `KODY NOT RUN` 仍是审查未完成，不是 PASS，也不得绕过 Required Checks、Review Threads 和发布门禁。
- **自动化边界**：不新增定时 AI 写作、审批式空 PR 或重复付费调用；不在中间提交后反复触发同一审查，集中修复并用最小必要验证后统一复审。已公开网站与已有仓库保留，订阅、Provider 和平台侧费用门禁需在相应平台独立管理。

**工作区特别说明**：独立仓库已集中到本根目录直属一级中文目录；默认只在安卓端/网页端两仓开发，其他仓库仅按用户明确要求或必要的交付、安全故障最小改动。


## 1. 项目组成

| 目录 | 用途 |
|---|---|
| `安卓端/` | Android MOD 源码、Gradle 构建、官方基线与 APK 验证 |
| `网页端/` | Web MOD 源码、浏览器运行入口与 Web 测试 |
| `中文维基/` | Wiki 源码、内容与文档发布配置 |
| `网站部署/` | GitHub Pages 部署仓库 |
| `屏幕观测/` | Android 截图、帧统计、控件树和日志观测 |
| `shared/` | 跨端共享规范和资料 |
| `项目管理/` | 仓库索引、工作树映射、交接记录和目录治理 |
| `文档资料/` | 设计、研究、环境说明与历史技术资料 |
| `工作树/` | Android、Web、Pages 的独立 Git 工作树 |

各源码仓库独立维护。功能修改写入对应源码仓库，部署副本通过同步流程更新。

## 1.1 项目仓库索引

| 项目 | GitHub 仓库 | 说明 |
| --- | --- | --- |
| Android MOD | OrekiDawson/AD-Oreki-Edition-Android | Android 3.21 基线 MOD 源码、Gradle/AGP、签名与 AVD 验收 |
| Web MOD | OrekiDawson/AD-Oreki-Edition-Web | Web MOD 源码、Node 工具与 Playwright 验收 |
| 中文 Wiki | OrekiDawson/AD-Oreki-Wiki | 中文 Wiki 内容、双专区与 Quartz 构建 |
| 屏幕观测 | OrekiDawson/frame-observer | Android 真实屏幕观测工具 |
| GitHub Pages | OrekiDawson/OrekiDawson.github.io | oreki.net 部署仓库（部署副本，非源码入口） |
| GitHub 连接器 | OrekiDawson/dsh-github-connector | 从 `kaziii/dsh-github-connector` 分叉的独立工具仓库 |

各仓库相互独立、独立 CI/CD 与发布门禁；完整说明见 [项目管理/仓库索引.md](项目管理/仓库索引.md)。

本地 Git 工作树统一位于 `工作树/{android,web,pages,root}/`，路径映射见 [项目管理/工作树映射.md](项目管理/工作树映射.md)。

## 2. 规则与事实

- 总规则：[AGENTS.md](AGENTS.md)
- 规则索引：[RULES_INDEX.md](RULES_INDEX.md)
- 当前事实：[FACTS.md](FACTS.md)
- 目录治理：[项目管理/目录治理/规则生效与迁移记录-2026-11-21.md](项目管理/目录治理/规则生效与迁移记录-2026-11-21.md)
- Android：[安卓端 README](安卓端/README.md)
- Web：[网页端 README](网页端/README.md)
- 中文 Wiki：[中文维基 README](中文维基/README.md)
- 屏幕观测：[屏幕观测 README](屏幕观测/README.md)

规则、事实和测试证据分别以对应入口为准；本文件不复制专项规则或一次性运行结果。

## 3. 常用入口

### 3.1 Web

```bash
cd 网页端
node serve.mjs 8080
```

访问 `http://127.0.0.1:8080/`。线上入口为 <https://oreki.net>。

### 3.2 Android

```bash
cd 安卓端
./gradlew assembleRelease --offline --no-daemon --console=plain
```

构建、签名、AVD 验证和发布按 [安卓端 AGENTS.md](安卓端/AGENTS.md) 执行。构建成功不等于稳定版。

### 3.3 屏幕观测

```bash
cd 屏幕观测
./gradlew assembleDebug --offline --no-daemon --console=plain
```

该工具只观测真实 Android 屏幕，不代替游戏逻辑，也不执行自动点击。

## 4. 工作区约束

保留已有修改，避免同时写入同一仓库、AVD、构建目录或发布产物。Android 业务使用 Kotlin，Web 使用项目现有 JavaScript 模块；普通文档、注释和玩家可见文本使用简体中文官方术语。真实 GUI、存档和 APK 证据必须与对应版本身份绑定。

## 5. 进一步阅读

- 中文导航：[项目导航.md](项目导航.md)
- Android 规则：[安卓端/AGENTS.md](安卓端/AGENTS.md)
- Web 规则：[网页端/AGENTS.md](网页端/AGENTS.md)
- 共享玩法标准：[安卓端](安卓端/docs/SHARED_GAMEPLAY_STANDARD.md) · [网页端](网页端/docs/SHARED_GAMEPLAY_STANDARD.md)
- 跨端差异：[WEB_ANDROID_DIFFERENCES.md](WEB_ANDROID_DIFFERENCES.md)

## 6. 许可证与反馈

各子项目的许可证、第三方声明和反馈入口以对应仓库文件为准。报告问题时请提供项目、版本或提交、设备环境、复现步骤和脱敏日志，不要上传密钥、个人路径或真实用户存档。

## 7. 上游基线与 MOD 版本

- **基线冻结（2026-11-13 起）**：Android 固定官方 3.21.0；Web 固定 2026-07-17 上游（`IvarK/AntimatterDimensionsSourceCode` @ `5409e320`）。允许只读监测上游安全/重大缺陷；禁止未经授权自动升级、合并、改基线或发布。
- **选择性移植**：安全/崩溃/存档/数据错误优先评估；性能需实测收益；重大新玩法单独评估；普通 UI/重构/混淆/纯版本号默认不跟进。
- **独立 MOD 版本**：Oreki Edition 从 `1.0.0` 起（1.0.1 patch / 1.1.0 兼容增强 / 2.0.0 重大变更）；Android **每次正式发布 `versionCode` 必须严格大于历史已发布最大值**（当前 `30210000`），且**原版基线 versionCode 与 MOD 发布 versionCode 分开记录**；迁移前保持包名、签名和存档兼容。
- **完整基线升级三种边界**：研究评估无需新授权（不得改冻结基线/整包替换）；用户授权必须（完整基线替换须用户明确批准的新轮次）；正式发布门禁全部满足（合格稳定版、AGP 正式构建运行验收、无 P0、存档/签名兼容、双端行为等价、收益/成本评估）。
- 权威条款：`AGENTS.md` 第 11 节；Android `AGENTS.md` 第 9 节与 `docs/DELIVERY_RULES.md` 第 6 节；Web `AGENTS.md` 第 10 节与 `docs/DELIVERY_RULES.md` 第 5 节。
