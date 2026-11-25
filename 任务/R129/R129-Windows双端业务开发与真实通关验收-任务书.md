# R129：Windows 原生接管、Android/Web 双端核心业务修复与真实 180 分钟体验验收

> 编号：**R129**，由 ChatGPT 分配；2026-11-25 用户明确启动 Windows 开发，指定豆包工作为主力开发工具。Codex 为备用，不抢占豆包当前会话、工作树或独占设备。
> 当前状态：用户已提供 R129 工具链准备的阶段汇报，实际本机 Goal 状态、完整构建、磁盘硬配额及发布冻结解除尚待 Lead 回读核实。此任务书是当前 R129 的完整执行依据，不是新 R 编号，不重置已经发生的工作时长。
> 若当前 R129 Goal 已 active，直接读取本文件续做，禁止再次发送 /goal。仅在用户明确启动尚未建立的 R129 Goal 时使用原生 /goal 入口；旧 Linux 路径是历史基线身份，实际操作使用 Windows 已核验的同一冻结原版文件，不复制第二套工程。
> 长期权威：[Workspace AGENTS.md](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/blob/main/AGENTS.md)。本任务书覆盖 R126/R127/R128 旧任务中的工程优先级及一次性全量源码恢复时限；不覆盖最新用户暂停、资源、预算、数据安全、签名、CI、审查及发布硬门禁。

## 1. 目标与证据基线

最终产品目标：Android 3.21.0 冻结原版和独立冻结 Web 上游基础上的 MOD 双端可见行为等价，真实新档合法完成原版终局，最佳体验约 180 分钟且不超过 180 分钟；减少无意义等待，保留有趣手动操作。禁止伪造资源、进度、挑战、成就、结算、存档和通关。

### 1.1 必读材料

- Workspace、Android、Web 最新主线 AGENTS.md、FACTS.md 与适用事实分册，Android/Web DELIVERY_RULES 与共享玩法标准；实时读取，不把旧本地规则视为最新。
- [Workspace #20 交接队列](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20)；旧段落中架构 P0 和旧 R126 Goal 仅供追溯，以现行权威规则为准。
- [R128 Windows 迁移交接 PR #96](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/pull/96)（尚未合并时读取该 PR 的实际 HEAD 及文件，不假定已合并）。
- [R128 工具链收口](../R128/Android-308-工具链收口.md)（#308 已合并，不重做）；[R128 Web EC4 记录](../R128/Web-150-EC4饥饿修复.md)（#150 已 SUPERSEDED，不能复活已证实等价/破坏 respec 的补丁）。
- [R126 EC4 任务书](../R126/R126-EC4死锁修复与双端真实进度验收-任务书.md)（历史故障和验证方法，不是新轮任务优先级）。
- [R128 重启恢复交接](../../reports/R128/自动清理与重启恢复交接-2026-11-25.md)（旧 Linux 资源 PASS 不得迁移为 Windows PASS）。

### 1.2 用户提供的当前 Windows 阶段报告（待本机证据回读）

| 项目 | 用户转述状态 |
| --- | --- |
| AVD oreki_api37 / WHPX / API 37 / x86_64、arm64-v8a / 1080×2400 | PASS；已关闭 AVD |
| kotlinc 2.4.21 → D8 → AAPT2 → V3.0 签名 → zipalign 校验 → adb 安装 oreki.smoke | 工具链冒烟 PASS，不是实际游戏 APK |
| prepareFullGameInputs / verifyFullGameInputs | PASS，报告 14973 条资源、stable IDs、SHA-256 |
| assembleDebug / compileDebugKotlin | BLOCKED：prepareGameJar 缺 build/inputs/game-final.jar |
| Web npm ci、Playwright 1.65.0、Chromium 411×823 / DPR 2.625 / Android UA | HTTP 200、真实正文、11 个可见按钮、0 控制台错误；仅冒烟 PASS |
| JADX 1.5.7 单类反编译、Ghidra 12.2 analyzeHeadless | 基础可用；不重复全量反编译 |
| pnpm 12.23.0、TypeScript 7.0.2、Rust 1.100.0 | 已报告可用 |
| REA、SDK 更新核对、磁盘计量与三份交付文档 | 正在处理，完成前不得记 PASS |

以上来自用户转述，不是 ChatGPT 本轮独立实测。Lead 将真实命令、退出码、文件哈希、日志、截图和实际 HEAD 关联；只补缺失的必要证据，复用可信现有结果。

## 2. 优先级与执行边界

| 优先级 | 工作 |
| --- | --- |
| 临时 P0 | Windows 必要资源/接管准入、game-final.jar 恢复、真实游戏构建与运行；仅处理直接阻断闭包，解除后降回原级 |
| P0 | 智能自动购买器完全托管、进度死锁、非法阶段门禁、核心结算与存档安全、双端核心行为差异、五阶段/终局主要阻断 |
| P1 | 非阻断 GUI/教程、显著体验差异、完整 APK 源码化、Smali/旧构建链退役、AGP/R8 渐进完善 |
| P2 | 普通目录、非必要工具链整理及其他非阻断优化 |

安全事故、数据损坏、用户暂停和硬预算优先。P0 不因 P1 架构迁移等待；性能问题按实际玩家影响处理，不等源码清零。已有签名、ABI、包名专项的真实安全/兼容门禁仍有效，不擅自宣布完成或降低门禁。

## 3. Windows 接管与恢复真实构建（先决闭包）

### 3.1 资源、工作树与工具链

项目根：`C:\Users\Oreki\AD-Oreki-Edition`，按原生 Git 识别六仓及实际路径。Android 位于 `安卓端`，Web、Wiki、Pages、frame-observer 以迁移报告和实际 Git remote 为准。冻结 XAPK 位置必须实际查找、验证来源和哈希，不假定历史 Linux 绝对路径在 Windows 存在。

- 默认 PowerShell 7+ `pwsh`，禁用 Agent 主动调用 powershell.exe；Git Bash 仅用于现存 sh 兼容，Python/Node 用于跨平台自动化。Gradle Wrapper 优先，项目锁定版本不因系统工具更新擅自改变。官方稳定版工具链，复用已有工具及离线缓存。完成 REA、SDK 更新核对、版本与路径回读及工具链三份交付文档。
- 先核对 R128 #96 原生 Git、HEAD、Stash、工作树、长路径、大小写冲突与符号链接、活跃路径引用。只修必要问题；保留唯一 WIP、冻结原版、签名和存档；禁止 reset --hard、clean -fdx、强推、跨 Owner 清理或删除 Linux 源目录。
- 16 GiB RAM 主机按实际 CPU/RAM/磁盘/I/O 准入，Gradle、AVD、浏览器长跑、JADX/R8 等重型任务串行；唯一 API 37 x86_64 AVD，WHPX。手机仅有授权时抽样测试 ARM64。
- Windows 80 GiB 项目归属总硬上限（64/72 GiB 分级、自动回收及重启回读）须真实验证；不得把简单磁盘计量冒充硬限额，不得用 Linux prjquota/cgroup 结果替代 Windows。未满足需保持 DISK_QUOTA_BLOCKED，允许安全范围内修复该阻断；涉及挂载、分区或 VHDX 等额外高风险变更先取得明确授权。既有发布冻结需按最新授权及真实解除条件处理，不以本任务书自动豁免。
- 核对已安装工具链、真实项目占用及系统盘余量，安全完成在途工具链任务后恢复业务。不要为规范整齐重复全部安装或全量扫描。

### 3.2 恢复 game-final.jar 与标准 AGP

优先查找历史工作树、迁移备份、构建缓存、R113 J8 混合 JAR 产物及其生成记录；确认冻结基线、输入契约、SHA-256、ABI、类清单和可信来源后复用。不可复用时，读取实际 prepareGameJar 与历史 enjarify/转换流程，Windows 上按最小必要确定性步骤再生合法输入；保持可追溯性和原版语义，禁止从任意旧 APK/未知 JAR 拼凑、伪造类或清空实现。仅恢复直接依赖，不重新全量反编译。

标准入口：从 Android 根目录使用 `./gradlew.bat :app:assembleDebug`；正式构建使用 `./gradlew.bat :app:assembleRelease`，仅在对应发布候选、签名权限、独占资源和完整门禁满足时执行。不得要求每次开发手工传自定义 -P、环境变量或运行外部多段生产构建。允许被忽略的 local.properties 保存 SDK 和必要过渡本机路径，合理默认路径及缺输入诊断；不得提交本机绝对路径、泄露秘密、建立第二套 Windows APK 生产链。AGP 负责正式 Kotlin/Java、AAPT2、D8/R8、打包/签名；禁止 build_mod.py 二次 APK 拼装、手工注入 DEX 和伪迁移。保留源码恢复终局，但不作为 P0 开工门槛。

验收：prepareGameJar、compileDebugKotlin、assembleDebug、DEX/ABI/资源与签名实际检查、API 37 AVD 安装、冷启动、真实 Tick/资源增长、存档写入和重启恢复。logcat 不得有 FATAL、ANR、VerifyError、ClassNotFoundException 或阻断性资源异常。保存日志、实际 APK SHA、源码 HEAD 和截图，关闭 AVD释放资源。工具链 smoke APK 不能替代 GAME_STARTUP_AND_TICK。Android 仍受阻时，若资源与授权允许，独立 Web 业务修复可继续；不让整个项目等待单一 JAR。

## 4. P0 双端业务主线

### 4.1 智能自动购买器完全托管

权威需求：[Android #164](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/164)、[Web #52](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/issues/52)。

- 调度器独占所有自动购买器及原版全局启停、批量开关、全局购买数量与单项启停、模式、数量、限制、阈值、间隔、优先级的策略权威和有效执行调度；实际枚举完整阶段和入口，不只修某个购买器。
- MOD 总开关独立且由玩家控制，关闭立即停止 MOD 自动执行与回写，不能擅自重开。原版全局开关不能关闭 MOD 托管；允许用户正常修改，下一有效 tick 按最新阶段、真实资源、挑战、冷却和收益重新计算目标并恢复，禁止沿用旧快照、全开或无脑批量覆盖。
- tick 1～60 秒，默认 10 秒，由用户设定；阶段/主循环不得擅改。tick 是机会而非每次必须成功购买；保留真实冷却/解锁，避免竞争执行、重复重置、递归和空转。GUI 与实际配置、执行一致，保留有趣的手动操作。
- 验收：逐项生产入口、三个全局按钮、单项编辑、总开关、1/10/60 秒、合法挑战限制、阶段重置、导入/重启和真实购买扣费/收益；双端同条件可见行为等价。不能用完整通关代替独立托管验收。

### 4.2 进度死锁与实际经济

- 先用真实失败存档副本和日志复现 EC1/EC4 入口、永恒重置、自动永恒、资源门槛及首次/后续 Reality 的推进问题；[Android #184](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/184)、[Android #265](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/265)、[Android #313](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pull/313) 实时核对，不假定仍有效或已修复。
- R125 35× 历史 4221.2s 长跑未进入 Reality，EC4 无限次数入口与永恒清零/目标饥饿是曾观测到的阻断；旧 Web #150 修复已被关闭，不照抄。重新用真实 EC 状态、当前 HEAD、合法入口验证根因；如当前已修复则凭证据排除，转向下一阻断。
- 定向核实 EC1/EC4 次数门槛、EP 收益 gate、TT/TD/TS、Reality 后 automation 恢复、DS6 与研究依赖。合法积累资源或按可行性重规划，不直接写资源、挑战完成位、研究解锁和终局。验证必要条件未达成时不进入、达成后合法进入及结算、重置与读档恢复。
- Android 新增与实质修改业务一律 Kotlin；遗留未修改原版 Java 可暂存；Web 采用其现有源码规范。共享行为契约、对照真实上游语义；各自独立运行验收，不从一个平台推断另一平台 PASS。

### 4.3 阶段门禁、结算、存档与玩家体验

- 针对首次大坍缩后 Break Infinity、永恒、时间维度、无限挑战等过早开放，逐项核对原版前置、实际资源、首次真实结算与可见页签/入口；禁止通过 UI 遮挡代替实际门禁。打破无限后不得无条件开放永恒；所有阶段按合法条件逐步展开。
- 调度器不得抢手动、不误重置、不越阶段、不伪造记录。移除双端 STD/IAP 商店入口及商店/广告倍率与时间跳，保留合法游戏内商店和旧存档真实历史字段。
- 原版→MOD→原版的同平台实际导入、游玩、导出回读及逆向回归；跨端文件/编码兼容必须实测，不承诺未经验证的直接互通。存档备份及用户数据安全优先。
- 核对 Android 教程 Tick 停止、抽屉/返回、章节字号和移动端差异（历史 #307/#306 以实时状态为准）；双端中文教程一致，MOD 独有内容仅附录 F。严重阻断玩法按 P0，否则 P1。不要让 UI 美化抢占死锁修复。

## 5. 五阶段体验与真实运行验收

| 真实墙钟 | 玩家体验 |
| --- | --- |
| 0～30 分钟 | 快速成长，理解基础维度、升级与首次突破 |
| 30～75 分钟 | 无限、Break、永恒、研究及挑战逐步展开 |
| 75～130 分钟 | 现实、主要天神、升级及自动化恢复 |
| 130～165 分钟 | 后期挑战、Pelle 终局 |
| 165～180 分钟 | 最终突破、真实结算和收尾 |

边界 ±5 分钟仅审查容差，首次 Reality 早于 70 分钟触发 PACING FAIL 审查，不是固定墙钟解锁条件。不要强行等待、故意降低性能、篡改时钟/资源或通过瞬间跳阶段凑 180 分钟。先失败存档短程复现和回归；确认无主要阻断后，用各端准确候选源码/产物从真正新档实测，不沿用旧 PASS；严重偏离即安全保留证据、停止无效长跑、回到根因修复。

各端独立五项门禁：GAMEPLAY LEGALITY / PACING / ENDGAME / POST-ENDGAME STABILITY / SAVE COMPATIBILITY。逐项 PASS / FAIL / BLOCKED / NOT RUN。真实 ENDGAME 必须 ≤180 分钟、原版真实 Credits/结算，不能仅凭测试夹具、静态 CI、Debug 安装或模拟结算。记录真实墙钟、资源/挑战/研究/现实/天神/Pelle 等里程碑、截图、运行错误、存档、重启和终局证据。

## 6. 快速迭代、GitHub 与审查

- 一次只处理清晰最小闭包，旧代码失败场景→根因→修复→最小必要真实验证→提交→下个任务。复用有效夹具、日志、工具和已有工作树；不反复无意义审计或读全仓、不重复相同失败长跑、不扩大范围。每个合法活跃小时有授权任务时至少推进一项真实游戏工作。
- Lead 统筹，Subagent 仅在实际可用、独立文件、资源与预算允许时并行；源码批量恢复仍 Lead 独占。不得制造空任务、虚构 Subagent、抢占 AVD/签名/Release，阶段结束及时再派发或释放。豆包与 Codex 不并行争抢同分支。
- 开始/恢复与关键操作核对 origin/main、最新规则、Issue #20、Owner/HEAD/CI/Review Threads，常规 60 分钟刷新；保护 WIP，六仓主树仅在可安全检查点快进保持 Clean。旧 Linux 路径、旧任务号和报告不得机械重写。
- Android 规则 PR #314、CI PR #315、发布细则 #316，Web #153、Wiki #116 等是当前规则/工程队列，实时核对状态。纯 AGENTS.md 的 CI 范围优化以已合并的实际工作流为准；#315 未合并时不能宣称已经生效。不得通过关闭 Required Checks、伪造 skipped/PASS 或管理员绕过解决 CI。缺专有输入的完整游戏构建 NOT RUN 不等于通过。
- Kody 为唯一 AI 代码审查；Balanced、真实授权、Provider、预算及同 HEAD 去重；Android/Web 每日共享 100 次主动审查（80 预警），全项目已授权在途最多 3 个，Wiki 独立计数。Workspace 禁止自动付费 Kody。纯 AGENTS.md 仅在官方确认适用 skipped 例外且其余门禁满足时直接合并；未知/失败不得冒充 PASS。及时收口合格 PR；等待审查时继续独立 P0 业务，不刷请求。
- 遵守实时适用的峰谷规则、用户最新例外、共享 GitHub Owner/窗口、80% 预算预警、100% 停止新增收费、取消 DeepSeek 固定余额与余额未知停工门禁；按真实授权、周期预算和 Provider 实际可用性执行，实际拒绝请求时仅停止受阻付费路径。不要把特定 Codex 时间机制硬套给豆包，也不得以更换工具/Provider 绕开实际预算与暂停。达到硬停止保存成果，保持 R129 未完成/暂停状态。

## 7. 发布与交付

- Stable Release 必须通过完整五项真实游戏门禁及适用来源、签名、构建、安装、CI/Ruleset、审批与安全门禁。Pre-release 允许最低安全门禁已具备但有明确披露的非破坏性 P0/P1、PACING/ENDGAME FAIL/NOT RUN，独立唯一 Tag、真实 Commit、中文风险说明，设置 prerelease=true、latest=false，不冒充稳定或五项 PASS。
- 不可安装启动、来源不明、签名不兼容、存档损坏、不可逆迁移风险、安全或强制门禁失败，仍阻断对应发布。R128 旧冻结必须核实最新用户授权与实际解除条件；不得只因新编号自动解除。
- 在已授权可安全发布的非峰时窗口每四小时至少一份合格 Stable 或 Pre-release，两类同等计一次，峰时按现行规则可跳过，不积欠账；不为追频率破坏门禁。
- 五渠道必须同一已签名 APK 与 SHA-256：GitHub Releases、OneDrive、Google Drive、小米云盘、本地 SSH/SFTP。Windows 三家云盘均用官方客户端，不以 rclone 为交付依赖；若签名方案要求 .apk.idsig，配套同一 sidecar 与哈希也须逐渠道验证。不得分别构建。记录远端实际同步/下载、链接或授权路径、大小和哈希；写入本地同步目录不等于远端完成。预发布独立固定路径且不覆盖 stable/latest；五渠道全完成才算完整交付，不虚构发布能力。保护签名密钥/存档/历史资产。
- **滚动替换而非追加（2026-11-25 用户长期授权）**：GitHub Releases 保留独立 Tag、版本资产及历史归档，不覆盖或删除历史 Release。OneDrive、Google Drive、小米云盘、本地 SSH/SFTP 四个渠道均采用固定路径/固定文件名滚动更新，每个渠道仅保留最新一份 Stable APK 和最新一份 Pre-release APK（建议 `AD-Oreki-Edition-Stable.apk`、`AD-Oreki-Edition-PreRelease.apk`）及各自必要配套 idsig；不再按版本号新增永久目录或 APK，不生成重复同步副本。两类发行严格隔离；新 Stable 只替换旧 Stable，新 Pre-release 只替换旧 Pre-release，GitHub 归档及有效恢复点保持可取回。先校验新签名产物及旧版可恢复性，在同卷/同渠道临时暂存后安全替换（支持时原子重命名；云盘用官方客户端实际覆盖同一对象/路径），APK 与 idsig 必须匹配，校验远端同步、大小、SHA-256 与可下载性；失败保留或恢复上一个可用版本，记录 BLOCKED，不宣称交付成功。确认新版本校验完成且旧版本有可取回归档后，安全回收仅属本项目的已被替代冗余 APK、配套文件、临时文件与无消费者旧版本目录；不得删除唯一产物、有效回滚点、历史证据、存档、密钥或其他用户文件。记录渠道固定路径、版本、哈希、替换结果和实际释放空间；不通过多个本地长期副本换取五渠道交付。覆盖历史云盘/SSH 按 release-id 追加版本目录的规范，不改变五渠道一致性、四小时节奏、签名、稳定/预发布及发布门禁。
- Web 依据当前准确源码与实测验收后按受保护流程部署 oreki.net、验证移动端、HTTPS、线上来源；Wiki 与 Pages 按各自主责更新准确的引用，不借此任务启动无关大规模内容治理；不干扰现有 ChatGPT Work Owner。

## 8. 每三分钟反馈、交接与完成定义

主 Agent 活跃期间按真实墙钟每 3 分钟至少向用户发送一次简体中文可见反馈：已完成（证据）、当前动作、阻断、下一步。长构建/测试/等待期间不沉默；采用有界等待、日志读取或支持异步的执行方式，工具硬限制提前说明、恢复后如实报告超时。Subagent 同频向 Lead，Lead 汇总；重要风险、阻断和完成即时报告。汇报后继续工作，不等用户回复、不结束 Goal，不重复付费/轮询或强杀进程。暂停/结束后不空唤醒。

本轮证据按现有目录约定保存到 reports/R129 与 测试与验收/R129；不要创建子编号。最终汇报：
- Windows 接管、资源/配额、工具链与真实 APK 恢复的证据、仍存的输入或路径问题；
- Android/Web 每个 P0 的 Issue、修复 Commit/PR、真实定向回归和五项验收；
- 版本、签名、各渠道实际发布结果与 SHA、Web 部署证据（若授权且实际完成）；
- 预算、耗时、未完成事项、Owner、下一最小动作及六仓主工作树状态。

R129 以真实核心业务成果和合格交付为目标。若只有工具链 PASS、APK 构建 PASS、规则 PR 合并、源码覆盖率增长或阶段汇报，均不得标 Goal complete。遇实际资源/权限/安全/预算阻断，记录准确错误、已尝试的互不重复方案、剩余根因与恢复步骤；没有安全可执行事项才暂停/交接。保持历史编号和已发生计时，不自行新开 R130 或重置 Goal。
