# R127｜Birthday Pre-release、预算停工恢复与双端开发交接完整任务书

> **编号授权**：用户于 2026-11-24 明确要求 ChatGPT 分配 R127 并编写、提交、合并本任务书。R127 是独立的下一轮任务编号，不得自行增设 R127-01、R128 或重置 R126 的计时。**文档落地≠本机 Goal 已启动，也≠R126 已完成**。
>
> **最高优先约束**：2026-11-24 本机 Codex + DeepSeek 和 Android #300 的 Kody 均出现 **HTTP 402 Insufficient Balance**。依据 Workspace `AGENTS.md` 的 ¥10 停工线，DeepSeek 余额未知或不足时暂停全部需要新增付费的开发、Subagent、Kody、Release 自动化与审查；**用户本次要求“准备生日 Release”不等于同意充值、绕过预算或用其他账号/Provider 代付**。预算与 Provider 经用户恢复并有真实证据后才开始有费用的工作。无需新增费用的本文件、GitHub 交接文档与只读核查可以完成；任何自动审查触发器须防止意外扣费。
>
> **单一生日目标**：在用户生日 **2026-11-24** 尽可能交付一份真实、可安装、安全可追溯的 **AD-Oreki-Edition Android Birthday Pre-release**。未通过最低发布门禁时明确 `BIRTHDAY RELEASE BLOCKED`，保留生日任务记录，不发不安全或伪装稳定的 APK。不以日期紧迫突破安全、签名、存档、审查和 GitHub 保护机制。

## 0. 2026-11-24 最新用户授权：生日版 P0 峰段收口与 Goal BLOCKED 规则（覆盖历史节奏建议）

> **生效范围**：仅当前 R127 Birthday Pre-release，不是永久取消 Workspace 峰谷规则，也不授权新收费、跨越预算、跳过 Kody/CI/签名、生成旧包改名、修改其它 Goal 或启动新 R 编号。当前本机 R127 Goal 已存在时只续做，不发送新 `/goal`，不重置计时。
>
> **当前优先级**：先确保 Android 新教程同步 PR [#304](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/304) 收口，再从已合并的 Android main 生成唯一真实签名 Birthday Pre-release 候选；优先利用已通过的 Web [#148](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/pull/148) 教程、同源生成与 34/34 校验证据。各项状态执行前重新查询 HEAD 和真实 CI，不得仅凭截图报 PASS。
>
> **峰段特别授权（北京时间 UTC+8、2026-11-24 18:00 前）**：允许针对生日版**直接发布阻断的 P0** 做有界收口，包括 #304 最小修复、教程 freshness/生成 SHA 对齐、必需的 CI/Kody Thread 处理、发布输入和已存在证据核对。禁止顺带开展剩余 9 个 Open PR 的普遍清仓、Smali/DEX 全量迁移、目录整理、性能专项、无关大规模回归、重复收费审查或提前启动整套 AVD/正式 Release 构建。除已被明确允许的最小 P0 收尾外，峰段仍按全局停工规则。
>
> **关键硬规则：当前峰段可执行的生日版 P0 一旦全部完成（或所有剩余项都不再允许在峰段安全执行），立即停止新增任务并将当前原生 Goal 明确标记为 `BLOCKED`，原因记为 `PEAK_WINDOW`，记录北京时间、完成的 P0 PR/HEAD/CI、剩余真实发布门禁、Owner、18:00 恢复点和下一条命令。若有真正阻断，分别追加 `BUDGET_BLOCKED`、`REVIEW_BLOCKED` 或 `CI_BLOCKED`，不能把峰时等待伪称永久技术故障。**
>
> **必须是 Goal 状态，不只是聊天文字**：若当前 Codex/Twinny/Goal Harness 有原生 `blocked`/暂停状态接口，实际调用并回读状态；若工具没有该能力，只能写清 `GOAL BLOCKED(PEAK_WINDOW) REQUESTED / NOT APPLIED` 并停止执行，不得假称已经修改原生状态。**禁止标 `COMPLETE`、结束 R127、重开 `/goal` 或修改编号。**
>
> **18:00 恢复**：再次确认真实本地时间、最新 `AGENTS.md`、余额与 Owner，复用原 Goal/任务编号解除 `PEAK_WINDOW` 阻断；从 Android #304 的真实最新状态接续，按「合并 → 最多一次正式 Release 构建 → APK 内教程资产 SHA/版本核验 → API37 x86_64 AVD 最小验收 → 同一 APK 四渠道 Pre-release 发布」执行。不得因为峰段暂时 BLOCKED 丢失已验证的任务进度。
>
> **24:00 目标**：争取在 2026-11-24 北京时间当日结束前发布；这是时限目标，不是跳过发布门禁的授权。遇到不能修复的 P0/存档/签名风险或预算硬停工，真实记录 `BIRTHDAY RELEASE BLOCKED` 并保留可复现证据。

### 0.1 依据与状态快照（非实时 PASS）

用户 2026-11-24 14:14（UTC+8）提供的 Codex 任务截图声称：6 仓 Open PR 35→9，关闭已覆盖 PR 22、实际合并 4，其中 Web #148 已合并；其 Node checks / Mobile Chromium / Kody / Threads 均通过。Android 教程同源产物报告 25 渲染单元、1167 记录、37653 汉字、0 草稿，逐字回读及 34/34 CI PASS。**Android #304 尚未合并；**较晚最终候选 Run `45334859943` 因教程 freshness 失败未进入 Gradle，未产出新教程 APK；较早 Run `45331453095` 的 AGP、v2/v3 签名、API37 AVD 成功，但其 APK **不包含新版教程，不可发布为生日版**。这是用户转述的历史证据，Lead 必须从最新 GitHub、CI 和 APK 重新核验，不能以此宣称当前生日版已发布。

## 1. 读取顺序、Owner 与启动边界

1. 读取最新 [Workspace AGENTS.md](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/blob/main/AGENTS.md)、`RULES_INDEX.md`、`FACTS.md` 与相关分册；本任务书及 [R126 唯一任务书](../R126/R126-EC4死锁修复与双端真实进度验收-任务书.md)；[Workspace #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20)、[#47](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/47)。
2. Android 读取本仓 `AGENTS.md`、`docs/DELIVERY_RULES.md`、`build-logic/` 和 [#300](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/300) 当前 HEAD、PR 描述、Kody Reviews/Threads/CI；Web 读取最新 `AGENTS.md`、EC4/Reality 相关 PR 和当前合法游戏验收结果。所有历史 SHA 仅供核对，执行前以新证据为准。
3. **R126 仍有未完成工程和游戏任务**，不得仅凭 R127 任务书的提交宣称 R126 COMPLETE、重置原会话、抢占未提交改动或切换本机工作树。先由 Lead 读取真实 Codex/Twinny 活跃会话、Subagent ID、Git status、worktree list、R126 Goal/构建/签名/AVD 占用，记录交接，确认 R126 处于可安全交接/暂停状态后，才由用户授权的新会话执行 R127 首条 `/goal`。原会话内续做不重复发 `/goal`。
4. 用户决定保留 Codex 给 OpenAI，Claude Code + DeepSeek 拟用于本地开发，但**新 Harness 不是本次发版必需前置**；不在余额耗尽时做收费联调。Claude 账号受限不保证可使用完整 Claude 服务；接入 DeepSeek 需遵守实际服务权限，不能将第三方 API 当绕开封禁的方法。
5. 共享工作树/PR/AVD/签名和正式发布均必须有单一 Owner，查证云端与本机 Agent 认领再操作，禁止并发写冲突、强推、重置或清理他人未提交文件。

## 2. R127 优先级

**顺序**：预算/安全停工与 R126 安全交接 → 选择合法 Birthday Release 基线并修复直接阻断发布的已知问题 → **仅一次**受控 Release 构建、最小安全验证 → GitHub Pre-release 与四渠道一致发布 → 发布记录与实测交接 → 在余额及授权恢复后按 P0/P1 游戏合法性、EC4、Smali/AGP 接管和双端 180 分钟推进。

- **不得为了生日版硬塞未经验证的最新 #300 代码。** 先核实该 PR 的基线、当前 HEAD、审查与真实风险；可使用较早的、合法可追溯的稳定工程候选作为测试预发布基线，但必须明确说明未包含 #300 的内容，不能把旧构建改名冒充新成果。生日版应真实生成新候选并标注精确源码 SHA。
- 原有 Stable 仍需五项 `GAMEPLAY LEGALITY / PACING / ENDGAME / POST-ENDGAME STABILITY / SAVE COMPATIBILITY` 全部真实合格；生日版默认只能作为 **Pre-release**，不得凭 Debug/R8/AVD PASS 冒充稳定体验 PASS。
- 不修改游戏的实际购买扣费、挑战结算、存档、成就、自动购买器调度器和阶段门禁来凑发版速度。Web 不因 Android 生日发版而临时制造无依据版本或强制发布。

## 3. Android #300 当前证据与阻断

GitHub 在 2026-11-24 的核查快照：[#300](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/300) 标题“R126：接管十五个原版类并修正后处理缓存顺序”，HEAD `cc722576f39f001969e2cde24c49203d1ccfb60c`，仍 OPEN。PR 声称：生产接管类 `1650→1665`、blocked `347→356`，FullGame Debug/R8、1665/1665 Classes/ABI/DEX、build-logic 10/10、Python 定向 43/43、API37 x86_64 AVD 安装/冷启动/3 次 GUI tick PASS；这是**PR 报告及相应提交证据**，不是本任务执行者重新跑出的 PASS。Debug APK SHA-256 `20b003e0e6078bd9ff4a7d1153bd614741bdee49298daac5561ae9e58a34daf3`、大小 83,892,408B，**不可当 Release APK 发布**。

Kody 当前存在两条未解决的 Medium inline review：
- `app/src/main/java/aq.java` 的空 `aq.b()`：对照原版冻结 Smali/DEX 确认语义，绝不以空方法通过 ABI 检查冒充功能恢复。
- `app/src/main/java/wg6.java` 的静态初始化 `new AtomicBoolean()` 后丢弃：对照冻结类字段表、字节码与调用方决定是否确有缺字段，不能凭猜测添加。
Kody 在 2026-11-24 00:17 UTC 附近因 `openai_compatible / deepseek-flash / HTTP 402 Insufficient Balance` 未能完成后续审查。**不把已返回的局部意见等同于当前 HEAD 完整 Kody PASS**，也不在余额不足时重复 `@kody start-review`、切其他 Provider 规避预算或替 #300 绕过分支保护。

#300 中 ARM64 真机、双向存档矩阵、正式 Release 和 180 分钟五项游戏测试均为 `NOT RUN`。blocked 356 项不应被自动解释为当前可发布 APK 具有 356 个运行故障，但接管任务仍未完成。需要签名/存档安全的已知风险必须先排除才可面向用户发测试包。

## 4. Birthday Pre-release 的最小合法构建与验证

### 4.1 发布候选选择

- 当前实际可用余额、当前工作日峰谷窗口、签名可用性和发行 Owner 必须核实；余额低于 ¥10 或无法确认时保持 `BLOCKED(budget)`，**不要继续调用付费模型或 Kody**。
- 选择**真实源码 Commit**，确认已合并安全修复、应用包名（正式 `net.oreki.antimatterdimensions`）、`versionCode`、版本显示、ABI `arm64-v8a,x86_64` 与可追溯构建输入。不要擅自为生日修改包名、签名密钥、SDK 或已有兼容方案。
- 只有不存在存档破坏/不可逆迁移、签名不兼容、无法安装启动和未知产物来源等硬风险，才允许发布供玩家自愿测试的 Pre-release。严重已知安全风险、未排除的存档破坏、签名不匹配与 Debug 包误用，一律 `BLOCKED`。
- 禁止将“已有 Debug APK”改名为生日正式签名 Release，也不要重复打包 APK 二次注入 DEX。

### 4.2 一次正式构建与验收

- **每轮最多一次正式 Release 构建**，按当时最新 AGP/Gradle/签名规则选择已验证的官方任务，离线优先；保留完整构建日志、Git HEAD、JDK/AGP、原版基线、产物绝对路径、大小和 SHA-256。受控构建和工具检查不可因迁移需求破坏上游 3.21.0 兼容性。
- 真实检查 Release APK 的合法签名、证书连续性、包名/版本、target/API、两个 64 位 ABI 与 manifest；在可用的 API37 x86_64 AVD 上执行 APK 安装、冷启动、基础 GUI tick 与 crash/ANR 快速检查，保留截图、logcat、真实时间和错误定位。
- 若 ARM64 真机在本轮无法执行，明确 `NOT RUN` 而不是声称通过；但签名/包名变更、旧版覆盖/数据迁移或存档不可恢复风险需要足够安全证据才能对外分发。备份后建议用新档测试，详细注明旧版与正式包名不共用私有数据。
- 发布只验证最小必要功能，不强制因生日 Pre-release 完成 180 分钟长跑；但每项五阶段验收都要如实标 `NOT RUN / FAIL / BLOCKED`，并在 Release Notes 公开重要 P0/P1。

### 4.3 发布约定

- 推荐标题：`AD-Oreki-Edition Birthday Pre-release · 2026-11-24`；建议 tag `r127-birthday-20261124`，若 tag 已存在不得覆盖，须检查真实已有 tag、版本命名与重复发布后按仓库习惯选择唯一合法标识。该 tag 不是新的 R 轮次。
- GitHub Release 设置 `prerelease=true`，并核实 **draft=false、不是 latest Stable**；明确说明是“2026 年生日纪念测试版”，不代表完成 Smali 全迁、180 分钟通关或跨端所有测试。
- 中文 Release Notes 必须包含：生日说明、源 Commit、实际核心改动、APK 文件名/大小/SHA-256、签名与包名/ABI、真实 PASS、FAIL/BLOCKED/NOT RUN、已知风险、备份和安装注意事项、回退路径。不得用 R126 #300 的 Debug 指标误导生日 Release。
- 四渠道 **GitHub Releases、OneDrive、Google Drive、本地 SSH/SFTP** 使用同一个签名 Release APK 和同一个 SHA-256，不允许四次构建、分别签名或覆盖稳定版；分别记录发布地址与实际文件/哈希回读。如果某渠道不可用，明确 `CHANNEL BLOCKED`，不要宣称“四渠道 PASS”。
- 发布完成后只有通过真实线上链接、下载与 APK 哈希验证，才允许报告 `BIRTHDAY PRERELEASE PUBLISHED`；若 2026-11-24 当天无法满足门禁，不得倒填发布日期或后来冒充当天已发。

## 5. Android/Web 与工程主线的后续接续

仅在硬停工解除并由真实 Owner 安全恢复后继续：
1. Android #300 两处 Kody 异常优先对照冻结原版 Smali/JAR 取证与最小修复，保持 `aq`、`wg6` ABI/语义和消费者一致。恢复 Kody Balanced 真实审查，按最新 HEAD 修复/回应 Thread，不能因为生日发布绕开。
2. Android #25/#52/#61/#285 及当前 356 blocked 进入**明确 descriptor/根因分组**。原版未实质修改 Java 可以作为过渡；新增、修复和实质修改的 Android 业务必须 Kotlin，标准 Google AGP/R8/D8/DEX/APK 构建；不用假空方法、伪代码、Smali 生产补丁或 APK 二次重包充数。只有原版真实类/消费者/运行验证都具备后才降低 blocked。
3. Web EC4 资源门槛与目标饥饿、EC11/12、首次 Reality 真正解锁链按 R126 任务书继续证据驱动修复；Android 对应玩法保持可见行为等价，不用墙钟强开、虚构资源或挑战结算。
4. 两端五阶段体验：0–30 基础，30–75 无限/永恒，75–130 现实与主要天神，130–165 后期/Pelle，165–180 Credits 真实收尾。全新档的真实墙钟 ≤180 分钟是目标，不把历史成功写成当前新 HEAD PASS。
5. 原版↔MOD 原始存档往返、不同包名迁移、新旧版本共存、正式签名与跨端数据验证分别保留真实证据。API37 x86_64 AVD 为主要测试设备，ARM64 真机按风险安排，不恢复 armv7 生产兼容或 mdpi 旧资产而未经事实验证删必需资源。
6. 完全解除生产 Smali、手工 DEX 注入和旧 apktool/build_mod 依赖之后，才集中开展可量化的性能专项；真实 P0/P1 崩溃、死锁或 ANR 仍可优先修。

### 5.1 R127 后续全 APK 源码化门禁（2026-11-24 用户最新要求）

最终完成标准不是“把当前 2,021 个候选清单的 356 个 blocked 清零”，而是将**原版 3.21.0 整个 APK 的 15,319 个 DEX 类**逐类纳入合法、可追溯、可编译的 Java/Kotlin 源码覆盖；其中历史报告 `classes.dex=10,708`、`classes2.dex=4,611`，执行时按原始冻结 DEX 重新验证 descriptor 和重复关系。PR #300 在此全量分母下当前生产源码接管 `1,665/15,319≈10.9%`，但 ABI 检查并不代表全部语义/许可证合格。现有 356 blocked 仅为已登记候选的阻断，不是全 APK 剩余类数量。

- 生成原版全 DEX descriptor → 来源分类 → 可编译本地 Java/Kotlin 文件或准确开源第三方版本/源码构建 → AGP 实际生产路径 → ABI/语义/许可证核验的唯一全量映射和自动检查；不得仅靠反编译研究输出、二进制冻结 JAR 或 Maven 坐标冒充源码化。
- 第三方 Java/Kotlin/AndroidX/Kotlin stdlib 等只要类确实出现在原 APK 的 DEX 中就纳入全量核算；可以采用合法、可复现的 Gradle 上游源码依赖，不强行复制全部第三方代码进本仓。原 APK 没有定义的系统 SDK 类不算未完成；禁止复制禁止再分发的源码。
- 在源编译和类语义准确前保留旧基线作可追溯研究和回退，不能伪造完成、删除必要类或破坏签名/存档/游戏真实性。全源码化 PASS 与 Birthday Pre-release、180 分钟五项游戏门禁独立验收。余额 <¥10 时只更新文档，不启动收费开发/审查。

**源码转换调度（用户最新长期要求，2026-11-24）**：15,319 类原版 APK 的 Java/Kotlin 源码转换由 **Lead 单线程独占执行**，不要拆分多个 Subagent 并发恢复，不并发重复调用 JADX/REA、付费模型、AGP/R8 全量构建或 AVD。先完成静态全量 descriptor 索引、复用既有缓存、确定性批量生成、根因分组，再由 Lead 按依赖闭包定向修复难类。已有 Subagent 转换任务须安全归并证据、保留工作树、停止重复调用；这不禁止预算许可且独立的其它任务。预算 <¥10 时不启动任何收费开发。


## 6. Claude Code/DeepSeek 与 Codex/OpenAI 的隔离迁移

- **不阻塞生日版**。R127 中迁移属于安全交接事项，不要求一天内切换 Harness；DeepSeek HTTP 402 时只可做不新增费用的只读检查与文档准备，不能在 Claude Code 中再次触发已无余额的同一 API。
- 保留原 Codex CLI/Twinny 会话与当前 R126 Goal/未提交修改，记录 SHA、工作树、Subagent、构建和 AVD 所有者。Claude Code 安装必须独立配置目录、环境变量和权限，不能覆盖 ~/.codex、zsh 系统 PATH 或 API 凭据，也不在仓库中记录密钥。
- DeepSeek 官方 Anthropic 兼容入口仅在**账号/产品服务使用被允许**且余额恢复后进行低成本隔离测试；Claude 账号封禁不能视作已自动获得服务许可。
- 验证真实 AGENTS.md/CLAUDE.md 读取、长 Goal 的实际字数与状态保持、Subagent、GitHub、最小 Android/Web 构建、Kody 与预算截断；不假定 Claude Code 的原生 `/goal` 与 Codex 完全相同，先按当前 CLI 的 `/help` 与实际功能查证，必要时使用短目标+文件任务书。
- 只有经过一个独立小 PR 的闭环测试、费用核对和安全回滚证明后，才把 DeepSeek 主开发迁到 Claude Code，让 Codex 恢复 OpenAI 配置。迁移需要用户授权的收费测试，不自行开通其他 Provider。

## 7. 费用、时间与停止条件

- **即刻硬停止**：DeepSeek 实际可用余额低于 ¥10、无法确认余额、持续 HTTP 402、周期预算达到 100%、用户暂停、存档/签名安全硬问题、磁盘 I/O/系统损坏风险、缺乏发布最小安全证据。停止新付费任务及 Subagent，保持 GitHub Issue/PR 标注 `BLOCKED`，保存未提交代码和日志，不清空工作树。
- 预算 80% 应预警与压缩非关键模型调用；100% 全停。禁止自行充值、换 Key/账号、重启 Kody BYOK 造成新扣费。独立 OpenAI 的可用性不等于对 DeepSeek 余额的豁免；按当前用户所有项目停工规则处理。
- 遵守真实本机峰谷与用户最新例外。通常 UTC+8 工作日 09:00–12:00、14:00–18:00 为峰时；**2026-11-24 生日版直接 P0 收口按本任务书 §0 的限范围授权执行**，P0 收口结束立即调用原生 Goal `BLOCKED(PEAK_WINDOW)`，18:00 后按真实证据恢复；其余事项在峰时仍停工。云端共享 PR/Issue 认领需要尊重 #20 与自动化暂停状态，不能靠“生日”解释为允许无上限后台运行。
- **等待禁止死循环**：CI、Kody、Google Drive/OneDrive 连接、发布审核没有新回执时，记录最新时间/HEAD/任务/下一动作，处理独立合法事项，或结束本轮，不连续轮询、空提交和重复付费复审。

## 8. 交付清单与报告格式

**生日版报告最少提供**：候选源码 HEAD、签名 Release APK 路径/大小/SHA-256、是否 `prerelease=true`、发布 tag、GitHub/OneDrive/Google Drive/SSH 四渠道逐一的实际链接和哈希回读、包名/版本/ABI、AVD 安装和启动日志、ARM64/旧档安全状态、五项独立验收、已知风险、回退说明。

若预算未恢复或门禁失败，则提交 **Birthday Release BLOCKED** 中文记录：真实阻断原因、可保留的候选和测试证据、未产生的产物与地址、停止点及恢复的前置条件。**无 APK 或只有 Debug APK 时不得伪造下载链接、SHA-256 或生日版已发布结论**。

每次有效工作回合报告：`R127 任务状态 / Budget / Owner / 仓库和 HEAD / 代码与构建证据 / Kody/CI/Threads / 真实游戏五项 / 发布四渠道 / 本机安全 / 阻断与下一动作`，事实与待验证事项分开，不空泛叙述。

## 9. 短 Goal 调用与最终验收

新的 R127 会话**只有在 R126 安全交接、预算停工解除且用户明确启动后**，才用 ChatGPT 提供的 `/goal` 首条完整前缀，要求读取此任务书全文，不创建 R127 子编号；若仍是 R126 活跃对话，则把本任务书作为下轮计划，不在当前回合重新发 `/goal`。

**R127 首批成功**：合法、可追溯、已真实验证并四渠道分发的生日测试 APK（如果因预算或安全阻断则只可标 `BLOCKED`，不得称成功）。

**R127 全轮完成**：上述生日发布（或有证据说明无法在当日合法完成）、预算/会话交接真实记录、后续 Android/Web 可执行队列与 Owner、Kody/CI/设备真实状态、必要的安全回滚及 GitHub 证据全部落地。R127 未完成时不能自行推进 R128。

---
**权威边界**：本任务书记录用户对 R127 的新授权与交付要求，但**不能绕过生效的 AGENTS.md、分支保护、余额与安全条件**。与历史报告矛盾时先查最新 GitHub/本机原始证据。