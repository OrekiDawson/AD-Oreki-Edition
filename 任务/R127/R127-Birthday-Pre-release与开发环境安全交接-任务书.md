# R127｜Birthday Pre-release、Codex Desktop 接管与双端持续开发任务书

> **编号授权**：用户于 2026-11-24 明确要求 ChatGPT 分配 R127 并编写、提交、合并本任务书。R127 是独立的下一轮任务编号，不得自行增设 R127-01、R128 或重置 R126 的计时。**文档落地≠本机 Goal 已启动，也≠R126 已完成**。
>
> **执行者与预算边界（2026-11-24 最新授权）**：由 OpenAI 官方 Codex Desktop 接续 R127，非 Twinny Codex，不使用 DeepSeek API；本 Desktop 会话不受 DeepSeek 峰谷时间限制。历史 DeepSeek HTTP 402 与 ¥10 余额线继续约束 Twinny/DeepSeek 及其付费 Subagent、Kody BYOK，禁止擅自充值、换 Provider、重复收费审查或超预算。此授权不是对实际预算硬停止、用户暂停、签名安全及 Required Checks 的豁免；先核实各自预算与实际资源，不因峰段本身停止 Desktop。
>
> **单一生日目标**：在用户生日 **2026-11-24** 尽可能交付一份真实、可安装、安全可追溯的 **AD-Oreki-Edition Android Birthday Pre-release**。未通过最低发布门禁时明确 `BIRTHDAY RELEASE BLOCKED`，保留生日任务记录，不发不安全或伪装稳定的 APK。不以日期紧迫突破安全、签名、存档、审查和 GitHub 保护机制。

## 0. 最新授权：Codex Desktop 接管 R127

- **执行范围**：2026-11-24 用户明确授权 OpenAI Codex Desktop（非 Twinny Codex）接管并持续执行 R127，全轮开发、测试、Git、CI/CD、PR 收口、AVD 及合法发布均不受 DeepSeek 峰谷时间限制。此前仅限生日版完整发布的峰段例外已被本会话的更广授权覆盖，不再在生日版发布后因峰段将 Desktop Goal 标为 BLOCKED(PEAK_WINDOW)。Twinny/DeepSeek 及独立收费审查仍遵守原规则。
- **安全接管**：先查真实会话、Goal、Owner、Subagent、六仓 worktree/status、未提交修改、构建与 AVD/签名/发行占用。安全交接已有 R127，不新建 R 编号，不重置计时；仅在用户明确授权的独立 Desktop 会话首条使用原生 /goal，不在已经活跃的同一 Goal 中重复启动。记录可验证的交接状态。
- **推进要求**：快速迭代，实质代码与测试优先，及时中文反馈；等待局部 CI/Kody/外部回执时推进独立合法任务，不连续轮询、不空唤醒 Agent、不重复构建。全 APK 源码转换仍由单一 Lead 独占，其他无冲突任务可并行。真实预算、签名、存档、权限、审查等硬阻断按具体原因标记；不因峰段本身暂停 Desktop。
- **生日交付**：先核对 #304 与 Web #148 已合并的实际教程来源，确认是否已有合格生日版及四渠道回读；无则按 §4 完成唯一受控正式 Release 构建、签名/ABI/教程检查、API37 AVD 安装冷启/Tick/存档和四渠道一致发布。不得重复发版或将未验证混合签名强塞生日版；不倒填发布日期。

### 0.1 依据与状态快照（非实时 PASS）

用户 2026-11-24 14:14（UTC+8）提供的 Codex 任务截图声称：6 仓 Open PR 35→9，关闭已覆盖 PR 22、实际合并 4，其中 Web #148 已合并；其 Node checks / Mobile Chromium / Kody / Threads 均通过。Android 教程同源产物报告 25 渲染单元、1167 记录、37653 汉字、0 草稿，逐字回读及 34/34 CI PASS。**当时 Android #304 尚未合并（历史快照）；**较晚最终候选 Run `45334859943` 因教程 freshness 失败未进入 Gradle，未产出新教程 APK；较早 Run `45331453095` 的 AGP、v2/v3 签名、API37 AVD 成功，但其 APK **不包含新版教程，不可发布为生日版**。这是用户转述的历史证据，Lead 必须从最新 GitHub、CI 和 APK 重新核验，不能以此宣称当前生日版已发布。

### 0.2 2026-11-24 17:04（UTC+8）GitHub 核查与当前交接队列

| 任务 | 已核实状态 | 下一步 |
|---|---|---|
| [Android #304](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/304) | 已合并，HEAD 933ac532 | 验证最终 APK 教程 freshness 和四渠道发布证据 |
| [Android #305](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/305) | 已合并，HEAD 4882385c | 执行 P0 自动购买器全局与逐项独占托管真实验收 |
| [Android #306](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/306) / [#307](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/307) | OPEN，HEAD 46c5c708；此前 CI/R8 PASS、审查线程已解决 | 最新 HEAD 门禁与实际教程阅读生命周期、抽屉/返回栈、Tick 实测，合格后合并 |
| [Android #308](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/308) | OPEN，HEAD f85b2351 | 核对最新 CI/Kody，先于依赖的 #310 收口，更新本机工具链 |
| [Android #309](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/309) / [#310](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/310) | P0 OPEN，PR HEAD ab6729f9；混合签名、源码 CI、R8 三个运行均 FAIL | 读真实失败日志，完成混合签名而非 V3-only，不合并未完成代码 |
| [Android #300](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/300) | OPEN，HEAD cc722576 | 核对当前审查/接管证据，继续合法源码接管 |

#310 实测 [run 45355919265](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/actions/runs/45355919265) 失败于临时密钥真实签名及双文件验签步骤，日志退出码 1；不能仅凭该退出码断言具体 V3.2/V4 不兼容。另有 [源码 CI 45355919345](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/actions/runs/45355919345) 与 [R8 45355919288](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/actions/runs/45355919288) 失败。正式生产签名、覆盖安装及四渠道双文件交付仍 NOT RUN。生日正式发布状态须由真实 Release/渠道证据核查，不推定成功。


## 1. 读取顺序、Owner 与启动边界

1. 读取最新 [Workspace AGENTS.md](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/blob/main/AGENTS.md)、`RULES_INDEX.md`、`FACTS.md` 与相关分册；本任务书及 [R126 唯一任务书](../R126/R126-EC4死锁修复与双端真实进度验收-任务书.md)；[Workspace #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20)、[#47](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/47)。
2. Android 读取本仓 `AGENTS.md`、`docs/DELIVERY_RULES.md`、`build-logic/` 和 [#300](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/300) 当前 HEAD、PR 描述、Kody Reviews/Threads/CI；Web 读取最新 `AGENTS.md`、EC4/Reality 相关 PR 和当前合法游戏验收结果。所有历史 SHA 仅供核对，执行前以新证据为准。
3. **R126 仍有未完成工程和游戏任务**，不得仅凭 R127 任务书的提交宣称 R126 COMPLETE、重置原会话、抢占未提交改动或切换本机工作树。先由 Lead 读取真实 Codex/Twinny 活跃会话、Subagent ID、Git status、worktree list、R126 Goal/构建/签名/AVD 占用，记录交接，确认 R126 处于可安全交接/暂停状态后，才由用户授权的新会话执行 R127 首条 `/goal`。原会话内续做不重复发 `/goal`。
4. 当前 Lead 为 OpenAI Codex Desktop。Twinny/Claude Code/DeepSeek 的迁移不是当前前置，不得为切换 Harness 停止 Desktop 主线；安全保留原会话、配置、工作树与证据。
5. 共享工作树/PR/AVD/签名和正式发布均必须有单一 Owner，查证云端与本机 Agent 认领再操作，禁止并发写冲突、强推、重置或清理他人未提交文件。

## 2. R127 优先级

**顺序**：用户暂停、安全/实际预算硬门禁与 Owner 交接 → 真实玩家 P0/P1、生日发布硬阻断、可安全收口的 CI/审查 → 合法 Birthday Pre-release 完整交付 → 智能自动购买器、双端合法玩法与 180 分钟、AGP/全源码化、签名架构 P0 持续推进。独立任务可并行，不让单一 CI/Kody 阻塞全部开发；签名、AVD、正式 Release 串行独占。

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

- 核实适用的实际预算、签名可用性和发行 Owner。Desktop 不因峰段停工；DeepSeek 余额低于 ¥10 或未知、HTTP 402 时停止相关付费任务及 Kody BYOK，实际项目预算硬阻断仍遵守，不新增未授权费用。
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

Desktop 在真实 Owner 安全交接、适用预算与安全门禁许可后持续推进，不等待 DeepSeek 峰谷窗口：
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
- 在源编译和类语义准确前保留旧基线作可追溯研究和回退，不能伪造完成、删除必要类或破坏签名/存档/游戏真实性。全源码化 PASS 与 Birthday Pre-release、180 分钟五项游戏门禁独立验收。DeepSeek 余额 <¥10 时不启动相关收费开发/审查；Desktop 依 §0、§7 的授权与实际预算执行。

**源码转换调度（用户最新长期要求，2026-11-24）**：15,319 类原版 APK 的 Java/Kotlin 源码转换由 **Lead 单线程独占执行**，不要拆分多个 Subagent 并发恢复，不并发重复调用 JADX/REA、付费模型、AGP/R8 全量构建或 AVD。先完成静态全量 descriptor 索引、复用既有缓存、确定性批量生成、根因分组，再由 Lead 按依赖闭包定向修复难类。已有 Subagent 转换任务须安全归并证据、保留工作树、停止重复调用；这不禁止预算许可且独立的其它任务。DeepSeek 余额 <¥10 时不启动相关收费开发，其他实际预算硬限制仍有效。


### 5.2 P0 智能自动购买器与真实教程行为

- [Android #164](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/164)、[Web #52](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/issues/52)：调度器独占所有原版自动购买器及全局启停、批量状态切换、购买数量切换、单项模式/数量/阈值/限制/间隔/优先级。玩家修改后下一有效 tick 按合法阶段、挑战、资源、冷却和收益重算恢复权威配置，默认 10 秒、玩家可设 1–60 秒。独立 MOD 总开关由玩家控制；关闭立即停止 MOD 执行与回写。保留挑战限制与合法结算，禁止竞争性独立执行、粗暴全开或伪造结果。真实生产 GUI 测试三全局按钮、单项、总开关、1/10/60 秒、重置、导入和各阶段购买。
- #306/#307：左侧滑出章节抽屉、系统返回一次关闭抽屉再一次回游戏、无额外返回按钮、合理正文宽度与 Material 阅读排版。Android 打开教程须继续真实在线 Tick 与调度器，Web 行为等价；真后台/锁屏仍保持原版合法离线结算。必须实测，不凭 CI 声称已修复。
- 修复首次大坍缩后非法 Break Infinity、提前永恒、Reality 后自动化停摆与 EC4/EC11/EC12 资源/阶段死锁；PACING FAIL 先短程诊断再长跑，不重复无意义等待。

### 5.3 P0 官方工具链与 V3.0 + V3.2 + V4

- #308：以实际兼容的最新稳定 Google 官方工具链为准；当前 PR 为 JDK25、Gradle9.9.2、AGP9.5.2、API37、Build Tools37.0.0，SDK 安装名 platforms;android-37.0；AGP 管理 D8/R8/AAPT2，Gradle Wrapper 校验官方 SHA-256，兼容新旧 apksigner 输出。先收口依赖 PR，核实本机工具、代码和证据。
- #309/#310 与 [Workspace #73](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/pull/73)：最新用户目标为同一 APK 内 V3.0 旧平台经典签名与 V3.2 新平台经典+ML-DSA 混合签名，外加 V4 .apk.idsig；禁用 V1/V2/V3.1，minSdk32 保持。旧 V3-only 方案不再是最终目标，#310 过渡实现不得冒充完成。
- 优先真实验证官方工具支持、临时密钥谱系、分 API 验签、实际签名块、抗剥离、V4 文件关联和普通/增量安装；先修复 §0.2 三项失败 CI。核对实际 CLI/输出，不根据合成 fixture 宣称真实兼容；官方工具不能支持时记录精确 BLOCKED 并推进独立任务，不自行实现密码学签名或篡改 APK。
- 原 K0 作为旧平台与谱系可信根，新经典和 PQC 密钥独立且具有合法完整谱系；正式密钥变更需受保护环境、备份和明确批准。保持包名、用户存档和历史资产，不重签已签 APK。验收 API32/36/37 普通安装、覆盖升级、增量安装、冷启动、Tick、存档、篡改/错误谱系/错配 idsig 拒绝与安全回退；ARM64 真机抽样单列。
- 迁移正式 AGP/官方签名链、candidate/独立 verify、发布 policy、证书谱系验证和本地拉取。四渠道同一 APK 及配套 idsig、各自 SHA-256 和实际回读，普通 APK 安装无需 idsig。签名新策略未验证前，不硬塞生日版；#309 不因源码 PR 或临时测试成功关闭。


## 6. Desktop 接管及原 Harness 隔离

- **不阻塞 Desktop 主线或生日版**。旧 Harness 的迁移属于独立安全交接事项，当前由 Desktop 继续开发；DeepSeek HTTP 402 时不得在 Claude Code/Twinny 中再次触发已无余额的 API。
- 保留原 Codex CLI/Twinny 会话与当前 R126 Goal/未提交修改，记录 SHA、工作树、Subagent、构建和 AVD 所有者。Claude Code 安装必须独立配置目录、环境变量和权限，不能覆盖 ~/.codex、zsh 系统 PATH 或 API 凭据，也不在仓库中记录密钥。
- DeepSeek 官方 Anthropic 兼容入口仅在**账号/产品服务使用被允许**且余额恢复后进行低成本隔离测试；Claude 账号封禁不能视作已自动获得服务许可。
- 验证真实 AGENTS.md/CLAUDE.md 读取、长 Goal 的实际字数与状态保持、Subagent、GitHub、最小 Android/Web 构建、Kody 与预算截断；不假定 Claude Code 的原生 `/goal` 与 Codex 完全相同，先按当前 CLI 的 `/help` 与实际功能查证，必要时使用短目标+文件任务书。
- 只有经过一个独立小 PR 的闭环测试、费用核对和安全回滚证明后，才把 DeepSeek 主开发迁到 Claude Code，让 Codex 恢复 OpenAI 配置。迁移需要用户授权的收费测试，不自行开通其他 Provider。

## 7. 费用、时间与停止条件

- **硬停止分层**：用户暂停、实际项目/Provider 预算达到硬线、安全事故、数据损坏、签名/存档或系统安全阻断必须按适用范围停止并保存证据。DeepSeek 余额低于 ¥10、未知或 HTTP 402 时停止相关付费调用和 Subagent/Kody BYOK；不自行充值或换 Key/账号/Provider 绕开预算。OpenAI Codex Desktop 使用用户明确授权的独立服务，不得把该授权解释为增加额外费用或豁免实际项目预算。
- **峰谷适用范围**：本 R127 OpenAI Codex Desktop（非 Twinny）完全不因 DeepSeek 峰谷时段暂停，包括开发、构建、测试、合法 PR/CI/CD 与完整发布。Twinny/DeepSeek 及其付费审查继续适用 UTC+8 工作日 09:00–12:00、14:00–18:00 等已有规则及预算限制；不能借 Desktop 名义触发被限制的付费任务。具体用户新指令优先。
- **交付节奏**：已授权且安全可执行时每四小时至少一份真实合格交付，Stable 与 Pre-release 同等计入；Desktop 不以峰段为跳过理由。不得为赶频率放宽签名、安装、存档、CI、审查或本轮最多一次正式 Release 构建约束。无合格候选时如实报告 BLOCKED。
- **调度与审查**：Kody 为正式 PR 审查；处理真实 Review Threads 后使用 GitHub resolveReviewThread 并回读 isResolved，禁止重复触发同 HEAD 的收费审查。Workspace 不自动付费 Kody；Lead 与 Subagent 按独立 Owner 避让，全源码转换单线程。实际费用 80% 预警、100% 硬停。
- **等待禁止死循环**：CI、Kody、Google Drive/OneDrive 连接、发布审核没有新回执时，记录最新时间/HEAD/任务/下一动作，处理独立合法事项，或结束本轮，不连续轮询、空提交和重复付费复审。

## 8. 交付清单与报告格式

**生日版报告最少提供**：候选源码 HEAD、签名 Release APK 路径/大小/SHA-256、是否 `prerelease=true`、发布 tag、GitHub/OneDrive/Google Drive/SSH 四渠道逐一的实际链接和哈希回读、包名/版本/ABI、AVD 安装和启动日志、ARM64/旧档安全状态、五项独立验收、已知风险、回退说明。

若预算未恢复或门禁失败，则提交 **Birthday Release BLOCKED** 中文记录：真实阻断原因、可保留的候选和测试证据、未产生的产物与地址、停止点及恢复的前置条件。**无 APK 或只有 Debug APK 时不得伪造下载链接、SHA-256 或生日版已发布结论**。

每次有效工作回合报告：`R127 任务状态 / Budget / Owner / 仓库和 HEAD / 代码与构建证据 / Kody/CI/Threads / 真实游戏五项 / 发布四渠道 / 本机安全 / 阻断与下一动作`，事实与待验证事项分开，不空泛叙述。

## 9. 短 Goal 调用与最终验收

用户已明确授权新 Codex Desktop 接续 R127。安全交接原会话并核实适用预算后，在独立 Desktop 新会话首条使用 ChatGPT 提供的 `/goal` 完整前缀与本任务书链接；若同一 R127 Goal 已活跃，仅补充任务书链接，不重复 `/goal`、不重置计时。不得开启 R128 或 R127 子编号。

**R127 首批成功**：合法、可追溯、已真实验证并四渠道分发的生日测试 APK（如果因预算或安全阻断则只可标 `BLOCKED`，不得称成功）。

**R127 全轮完成**：生日发布或真实阻断、已授权 P0/P1 实际闭环与当前用户追加目标验收、双端真实玩法/五阶段/180 分钟、签名/源码化与发布各自独立证据、预算与会话交接、Owner/Kody/CI/设备状态及回滚均真实落地。六个本地独立仓库（总根、安卓端、网页端、中文维基、网站部署、屏幕观测）最终 Git status clean、与预期远端分支一致，无未归属改动或冲突；禁止破坏性清理。Wiki 内容由 ChatGPT Work 主责，Codex 仅必要技术协同。AGENTS.md 按 1、1.1、1.2.1 编号整理。R127 未完成不自行推进 R128。

---
**权威边界**：本任务书记录 R127 最新用户授权；本轮 Desktop 峰谷例外覆盖与之冲突的旧时间限制，其他生效 AGENTS.md、分支保护、实际预算及安全条件不变。与历史报告矛盾时先查最新 GitHub/本机原始证据。