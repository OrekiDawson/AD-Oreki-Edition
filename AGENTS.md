# 跨仓管理与 Agent 调度 · Agent 工作规则

> **AGENTS.md 章节规范（长期强制）**：文件名与根标题保持标准；正文只使用连续的 `## 1. ...`、`### 1.1 ...`、`#### 1.1.1 ...` 等层级编号。新增规则必须归入所属主题，不得无编号插入文件最前端、叠加第二套目录或为每轮创建重复章；修改编号时同步修复本文及跨仓 `§` 引用。跨仓共性规则以 Workspace 为权威；纯目录重排不改变权限、预算、验收或发布门禁。

## 1. 总则与授权

### 1.1 游戏目标与跨仓优先级

- **职责与完整上下文**：ChatGPT 负责 AD MOD 的跨端开发决策、任务编号与可执行 Prompt；Lead/Subagent 负责具体源码、GitHub、CI/CD、Pages、验证和交付，不把管理报告冒充游戏成果。启动或恢复一个授权轮次，应完整读取现行跨仓及本仓适用的 `AGENTS.md`、`FACTS.md` 与事实分册、`任务/`（兼容历史 `tasks/`）、最新报告、相关源码和 GitHub/构建/运行证据；只按当前有效范围执行，不能依赖 Agent 的旧会话记忆。开发以**双端可见行为等价、真实 180 分钟最佳体验、合格稳定交付**为目标，允许不同上游版本但不允许伪造游戏进度、挑战结算、资源、成就、存档或通关结果。

- **调度顺序**：用户最新暂停、预算硬限制、安全事故、数据损坏及真实 P0/P1 > Android/Web 游戏合法性、五阶段 `PACING`、真实 180 分钟终局、存档兼容及直接阻断这些目标的 CI/运行故障 > 已完成验收且满足门禁、可立即合并的 PR > 真正影响当前开发、安全、审查或发布合法性的规则 PR > 已授权且不属于前述紧急类别的正常 Android/Web 功能开发 > 其他非阻断规则、普通文档、目录整理和技术债。下文“规则 PR 优先”只表示及早发现并交由专职规则 Subagent 按风险处理，不能改变本顺序，也不能因反复规范讨论阻塞游戏主线。
- **业务优先（长期强制，2026-11-25）**：P0 聚焦 Android/Web 真实游戏业务：智能自动购买器完整托管、进度死锁、合法阶段门禁、核心结算与存档安全、核心跨端行为等价，以及真实新档约 180 分钟终局和五阶段节奏的主要阻断。以玩家可见结果和真实运行证据排序，优先定向业务修复及最小必要验证。全 APK 源码化、全量反编译、Smali 退役、非阻断 AGP/R8/旧构建链迁移默认 P1；普通目录、工具链整理默认 P2。只有工程问题直接阻断 P0 业务修复、真实构建、运行验收或必要安全交付时，才将其最小阻断闭包临时升级为 P0，记录阻断证据，解除后恢复原级。JADX/REA 按业务需要定向分析，复用既有成果；源码覆盖率不得冒充业务完成率或通关证据。保留完整源码化终局、Android 新增/实质修改业务 Kotlin-only、迁移即清理及真实验收、签名、存档、预算、安全和发布门禁；不以全量源码恢复作为业务开发的前置条件。本条覆盖旧 R126/R127/R128 架构优先级和一次性迁移时限，不重写历史任务证据。
- **规则批次边界**：Lead 每个合法谷时小时最多投入一个非阻断规则 PR；专职规则治理 Subagent 不受此限制，在当前授权且存在可安全执行项时应逐个收口多个规则 PR。全项目同时最多 3 个已授权、相互独立的在途付费 Kody 审查（包含 Wiki 原生自动审查），不要求填满槽位；PR 可并行 Ready，不能仅因别的审查在途而长期 Draft，实际付费触发须先核对授权、Provider、预算与并发额度，未获授权标记 `REVIEW_BLOCKED` 而非擅自收费；同一目标分支逐个合并并回读验证，不批量 Update branch。Android/Web 每日共享 100 次有效主动审查硬上限、80 次仅预警；临近上限时根据真实已用量、在途量和更高优先级实际需求动态预留，不得把 80 次预警自动升级为非阻断 PR 停审硬限制。先查真实 Critical/High 或硬阻断。等待 Kody、CI 或外部回执的 PR 标为 `WAITING`，不得连续轮询或重复请求同一 HEAD 审查；该状态不代表规则任务完成，应继续检查并推进队列中其他独立项。规则讨论反复时可记录准确证据和下一动作后切换；当队列已清空、无可安全执行事项、全部剩余规则事项均不可安全执行，或出现峰时、预算、安全、用户暂停等硬停止条件时，正常释放规则治理 Subagent。除现有规则确实构成不可绕开的执行冲突外，不新建管理性规则 PR。
- **每三分钟主动汇报（长期强制，2026-11-25）**：所有已授权且正在执行任务的 Lead/主 Agent（包括豆包工作、Codex、ChatGPT Work 等）自开始/恢复任务起，按真实墙钟向用户可见的当前会话或已授权沟通渠道主动汇报，相邻汇报间隔不得超过 3 分钟；不必等用户询问、子任务完成、工具返回或整轮结束。Subagent 同频向 Lead 报告，Lead 汇总后向用户反馈，避免多路刷屏。每次用简体中文简明说明当前任务、已完成的可核实进展、正在执行的动作、阻断与下一步；没有新增成果也须如实报告仍在运行/等待的事项，禁止编造进度。长构建、反编译、测试、CI/审查等待等使用支持异步启动、日志读取或有界等待的方式保留反馈能力，不为汇报强杀进程、重跑任务、重复付费请求或高频轮询；当前工具无法在长阻塞调用期间发送消息时，事前说明限制，尽可能选择可定期反馈的执行方式，恢复后立即报告实际超时，不虚称达标。重要阻断、安全风险及任务完成即时报告，不等三分钟。汇报不是停止、结束 Goal 或请求确认的信号，发完继续执行；用户暂停、任务结束或预算/安全硬停止后不再制造空心跳或唤醒 Agent。
- **每小时真实游戏推进**：合法谷时、会话活跃且存在授权任务时，每个自然小时至少推进一项 Android/Web 游戏核心工作：业务源码修复、真实 P0/P1、定向构建/AVD/Playwright、可复核的根因排除，或已完成的游戏修复 PR。只读规则、fetch、Issue/PR 刷新、等待 Kody、CI 绿灯和规则合并均不计游戏推进。
- **成果分类**：规则/审查成果与游戏开发/运行验收成果分别记录。规则合并数、Review 数量或 CI 绿灯不能代表玩家体验、五项门禁或发布进度。

### 1.2 权限、预算与运行状态

- **授权与停工**：最新用户暂停指令优先；已授权的正常开发、Push/交付不因过期的“未获授权”措辞机械停止，但必须遵守预算、质量和平台门禁。单独文档授权不扩展至 AVD、付费审查、自动发布或其他 Goal；新收费或超范围动作必须有授权。
- **付费硬门禁（2026-11-25 最新授权）**：取消 DeepSeek 固定余额 ¥10 停工门禁及余额未知即停工/禁止付费的前置检查；余额仅为参考信息，不作为开发、Subagent 或审查启动条件，不要求为此轮询余额。累计支出达周期预算 **80%** 时报告并压缩非关键调用；达 **100%** 或下一批调用可能超预算时立即停止新增收费任务。付费仍须具备实际用户授权、有效凭据和预算；Provider 实际拒绝请求（如欠费、额度耗尽、认证失败）时停止该不可用付费路径，记录真实阻断，不因单一 Provider 余额而暂停无关已授权任务。不得自行充值、重建密钥、切换账号/Provider 绕开有效限制。本条覆盖所有历史任务、Issue、专项规则及其他仓库中的旧余额停工要求；不解除用户暂停、预算、安全或 CI/Kody/发布门禁。
- **费用归因**：区分 DeepSeek Harness **账号登录态**、API Key 与 Kodus BYOK；依据真实账单记录金额、调用与有效修复，不把某个 Key 的全部费用武断归给 Kody。规则文件不是云端扣费上限，云端 Provider/订阅/自动审查需在平台侧独立停用。
- **费用与时间窗**：本地 Codex 峰谷规则见本节最新授权窗口（UTC+8 工作日 09:00–12:00、14:00–18:00 为峰时）；费率、工作日调休与最新用户授权仍需实时核验，不将峰谷规则误当为模型 Provider 的实际硬限流。未完成的 Goal 如实保持暂停或阻塞状态，不伪记 complete。
- **Windows PowerShell 执行入口（2026-11-25 用户长期要求）**：Windows 原生会话中的所有 PowerShell 命令、脚本、MCP 工具调用、维护任务和交接示例统一使用 PowerShell 7+ 的 `pwsh`，禁止使用 Windows PowerShell `powershell.exe`。调用文件时采用 `pwsh -NoProfile -File <path>` 或等价显式入口；工具发现、PATH、文档示例和自动化不得回退到 `powershell.exe`。仅第三方程序内部不可控的兼容层可如实记录例外，不得把该例外扩展为 Agent 的默认入口。
- **Codex 会话完成不主动结束（2026-11-25 用户长期要求）**：Codex 完成一个任务、阶段、报告或停工收口后，只返回结果并进入 `IDLE / PEAK_PAUSED / PAUSED`，不得主动退出进程、关闭 Codex 会话、结束 app-server 或执行自终止命令，除非用户明确要求结束会话，或发生预算、安全、系统关机等不可继续硬条件。停工状态下保持会话可用并等待用户下一条指令，不自动恢复业务开发；交接文档不得再要求 Codex “保存报告后结束会话”，应写为“返回结果并保持会话空闲”。

- **Workspace 禁止自动 Kody 审查（2026-11-24 用户最新长期授权）**：`OrekiDawson/AD-Oreki-Edition-Workspace` 仓库所有分支 `push`、PR 新建、更新、`synchronize`、`ready_for_review`、重新打开及普通文档/任务书提交**均不得自动触发 Kody 代码审查或付费 PR Summary**。该仓 Kody 审查只允许在用户针对具体 PR 显式批准、预算/Provider 可用且需要审查时按当前 HEAD 手动触发一次；同一 HEAD/配置去重，不利用其他自动事件代触发。此规则**仅适用于 Workspace**，不更改 Android、Web、Wiki、frame-observer 的 Kody 设置或各自真实 Required Checks。若 Workspace GitHub Ruleset 将 Kody 设为必需状态，应先依法调整仓库分支保护/审查要求；不得通过伪造 PASS、管理员绕过或空提交合并。**仅修改 `AGENTS.md` 不会关闭 Kodus 云端 Webhook**，必须在 Kodus 的 Workspace **仓库级配置**设 `automatedReviewActive=false`（或可核验的等效关闭设置），不动全局配置，并用非收费的配置回读验证；在此配置尚未实际关闭且无法证明收费安全隔离时，避免以 Ready/推送测试触发收费审查，记录 `CONFIG_BLOCKED`。Workspace 的人工 GitHub Review、CI、事实核验和现有分支保护继续有效。

### 1.3 任务编号与 Goal

- ChatGPT 是所有项目任务编号的唯一分配者。
- Lead 只能使用 ChatGPT 已明确分配的编号；Subagent 继承当前编号；Codex、DeepSeek、其他开发 Agent、调度器和 GitHub Actions 不得自行创建、推算、递增或生成编号。
- 新任务只用单层 `R整数`；禁止 `R122-01`、`R122.1`、`R122-A` 等子编号。用户说继续时沿用当前编号，中途新增需求默认纳入当前任务。
- **Goal 入口**：**新一轮仅在用户明确启动时**，首条 Prompt 必须原样以 `/goal 基于原版https://github.com/IvarK/AntimatterDimensionsSourceCode和/home/oreki/Antimatter+Dimensions_3.21.0_APKPure.xapk制作反物质维度MOD。` 开头（以用户届时最新字面要求为准），不可添加/省略空格、代换路径或自行生成编号。**同一轮中途补充、纠错、续做及文档更新不得重新 `/goal`、改编号或重置计时**；R125 当前已启动，更新本规则不能重新发送启动 Goal。超长任务书优先使用经验证可完整读取的 GitHub 链接和原生 Goal 文件机制，不静默截断，也不假定本机已解除 4000 字符限制。
- 历史 `R121-01` 及相关提交、路径、证据保持原样，仅用于兼容与追溯；不表示该轮仍进行中。当前执行编号和状态由 ChatGPT 最新分配、用户明确授权、实际 Goal 与任务台账确定。
- 所有历史编号保持原样。下一轮编号由 ChatGPT 明确指定，Agent 不得按历史最大值推算。
- 编号工具只能读取注册表并校验 ChatGPT 的分配记录或文本格式，不得提供自动递增、`next`、`reserve` 等分配入口。Kody 只审查规范。

## 2. 项目技术与边界

### 2.1 跨仓项目与技术边界

- 该仓只维护跨项目规范、任务交接、事实索引及工作树映射；Android/Web 各自独立仓库，Pages 是部署副本，frame-observer 是设备观测工具，不改成 Submodule。
- **本机工具链**：遵循 [工具链统一规范](项目管理/工具链统一规范.md)；共享 CLI/SDK 优先使用 APT 或受管 `/opt`，项目锁定的 Gradle Wrapper、Node 版本和 AVD 用户状态保留，不在每个工作树复制整套工具链。
- **项目本地磁盘总量硬门禁与自动回收（六仓长期强制）**：本机所有项目归属数据合计硬上限 80 GiB，64 GiB（80%）预警并自动回收明确安全的过期数据，72 GiB（90%）或预计峰值超过额度/系统卷安全余量时立即触发自动清理，暂缓新增重型写入；达到/超过 80 GiB 或收到配额拒绝时停止新增开发写入、先保全再执行清理，不能只报告超限或直接停工等待。清理降至 64 GiB 以下且峰值、系统余量及其余门禁满足时，单纯容量触发的暂停自动解除；仅无法安全降额、硬配额无效或真实清理失败时标记 DISK_QUOTA_BLOCKED 并报告。覆盖六仓及全部 worktree、Git 对象、构建/反编译产物、归档、恢复副本、项目专用或归属的外部缓存、AVD、Agent 数据等，不得通过外移目录、容器、共享缓存或改统计口径绕过。采用可验证的文件系统配额或等效有界存储，配合统一准入、事件触发的幂等回收与实际用量回读，实施与验收见 [Git 工作树生命周期规范](项目管理/Git工作树生命周期规范.md)；无有效硬限制及自动回收验收不得报告 PASS。Agent 不得自行提高额度，不删除唯一成果、冻结资产、密钥或有效恢复点；既有 R128 资源门禁仍须用户确认，不能借容量恢复绕过。
- **Git 工作树与本机构建产物生命周期（六仓长期强制）**：遵循 [Git 工作树生命周期规范](项目管理/Git工作树生命周期规范.md)；创建时登记 Owner/任务/路径，Subagent 完成、取消或被替代时先保存成果并立即回收无独有成果、无活动引用的工作树，Lead 在交接与每轮收口核对所有工作树及磁盘空间，而非只查主检出 Clean。过期生成物、可复现临时 APK、重复归档、已退役工具及无用缓存按真实引用和 SHA-256 去重/清理；保留当前源码恢复缓存、冻结原版、签名密钥、实际回滚及验收证据、已发布资产和在用渠道路径。禁止强制 remove/clean/reset、跨 Owner 删除及从 Windows 第三方 ext4 驱动批量清理。资源准入同时考虑 RAM、CPU、I/O 和实际可用磁盘；空间或压力不足先停止新增重型任务。具体保留与验收口径见专项规范，禁止增加常驻审计器。
- **本机五仓直属布局（用户 2026-11-22 明确要求，长期强制）**：本总管理仓库的本地主目录为 `/home/oreki/AD-Oreki-Edition/`（GitHub 仓库 `OrekiDawson/AD-Oreki-Edition-Workspace`），另五个现行项目仓库必须作为它的**直属一级中文目录**独立检出，固定映射为 `安卓端/` → `OrekiDawson/AD-Oreki-Edition-Android`、`网页端/` → `OrekiDawson/AD-Oreki-Edition-Web`、`中文维基/` → `OrekiDawson/AD-Oreki-Wiki`、`网站部署/` → `OrekiDawson/OrekiDawson.github.io`、`屏幕观测/` → `OrekiDawson/frame-observer`；不得放在总项目目录外、额外套 `repos/`/`projects/` 等二级包装、在根目录铺散多个副本，也不得将五仓转成 Submodule 或把其源码提交到总仓 Git。已有独立 Git worktree 继续留在根 `工作树/` 内，不冒充主项目仓。移动或补齐目录前必须在本机核实真实路径、仓库远端、工作树登记、未提交内容、占用进程和绝对路径引用；现有位置正确则不重复搬迁，迁移后逐仓运行 `git -C <目录> rev-parse --show-toplevel`、`git -C <目录> remote -v`、`git -C <目录> worktree list` 并验证必要构建、引用及部署路径。涉及工作树指针时先检查并使用适用的 `git worktree repair`，**不得**盲用 `reset --hard`、`clean` 或 `git worktree prune`。远端 Workspace 文档更新不代表本机各仓已实际移动或验证；本机不具备执行权限时明确交给本机 Lead 完成并附证据。
- **仓库范围**：Android/Web 游戏开发优先；Wiki 双专区、跨仓规则与配额隔离、Pages 发布和本轮明确授权的工具任务按各自范围开展。工作区仅管理规范、事实、交接和工作树映射，各源码仓独立，Pages 保持部署副本，不自动扩展到其他仓库。
- **核心目标**：Android/Web 可见行为一致，游戏真实、合法、可玩，真实新档 ≤180 分钟通关并保留手动趣味；减少无意义等待和切页。不得伪造资源、购买、进度、成就、解锁、存档、挑战/终局结算、测试或发布证据。
- **五阶段体验**：0～30 分钟快速成长；30～75 分钟无限与永恒；75～130 分钟现实及主要天神；130～165 分钟后期挑战与 Pelle；165～180 分钟最终突破及真实结算。每阶段必须有合法内容和真实推进。边界 ±5 分钟是审查容差，首次 Reality 早于 70 分钟触发 `PACING FAIL` 审查，绝非运行时定时解锁条件。
- **独立验收**：`GAMEPLAY LEGALITY`、`PACING`、`ENDGAME`、`POST-ENDGAME STABILITY`、`SAVE COMPATIBILITY` 分别使用 `PASS / FAIL / BLOCKED / NOT RUN`；CI、构建、历史候选或旧 APK 的 PASS 不得替代当前真实验证。证实 `PACING FAIL`（至少 P1）立即保留证据、停止该候选无效长跑及稳定版晋升，先定向修复。
- **稳定版与 Pre-release 双轨发布（长期授权，2026-11-22）**：用户明确允许发布供真机反馈的 **Android Release 构建的 Pre-release 测试版**，即使完整 180 分钟、五阶段 `PACING`、`ENDGAME` 等游戏验收为 `FAIL / NOT RUN / BLOCKED`，或仍有明确披露的功能性 P0/P1 缺陷；**此例外仅适用于明确标注的测试预发布，绝不豁免正式稳定版五项游戏门禁**，**Stable Release 与 Pre-release 均可计入同一个四小时交付节奏，但预发布绝不算稳定版验收 PASS**。Pre-release 必须使用真实源码/Commit、可验证签名且可安装启动的 Release APK，确认基本包名/版本码/ABI、覆盖安装签名和最低存档安全，关键高风险 Bug/失败项目明示并建议先备份存档、新档测试。已知或未排除的**不可安装/启动、破坏或不可逆迁移现有存档、签名不兼容、安全问题或产物来源不可追溯**仍阻止面向用户发布，先修复或明确 `BLOCKED`。允许带有非破坏性的错误阶段门禁、自动化或节奏缺陷供用户定向复现，但不得描述为已修复、合法玩法 PASS 或稳定版。GitHub Release 必须设置 `prerelease=true` 并与稳定版分离，标签/文件名唯一且有中文已知问题与验证状态；按用户已授权五渠道复用**同一 APK 和 SHA-256** 发布 GitHub Releases、OneDrive、Google Drive、小米云盘、本地 SSH/SFTP（2026-11-25 用户要求：Windows 侧发布渠道统一使用 OneDrive、Google Drive、小米云盘 官方客户端，不以 rclone 作为交付依赖），不覆盖旧稳定包，不分别构建，不绕过适用 CI/CD、Ruleset、签名/发布权限。公开下载链接和各渠道校验结果必须真实，任何未完成项标 `BLOCKED`。本类候选以**快速给用户真机测试**为目的，不应因未进行完整 180 分钟长跑而无限延期；当前已授权轮次可按实际交付节奏执行，无需每次为同样类型预发布重复索取授权，但仍遵守最新用户暂停、预算和安全限制。
- **玩法与存档**：双端移除独立 STD/IAP 商店、支付、商店/广告数值加成和时间跳，保留合法游戏内升级、原版历史购买字段；各平台完成原版→MOD→原版存档双向实测，跨 Android/Web 载体不能未经验证宣称互通。自动购买器及全局控制项由 MOD 调度器统一托管，详见本节智能自动购买器规则。
- **风险分级**：P0 为真实游戏核心失效（包括核心自动化失效、进度死锁、非法解锁、严重节奏/终局阻断、核心跨端行为不一致）、崩溃、无法启动、存档损坏、伪造及直接阻断这些目标的必要工程问题；P1 为其他显著玩法/GUI/节奏差异及非阻断源码化、AGP/R8/旧链迁移；P2 为非阻断体验优化与普通目录/工具链整理。以 Workspace §1.1 为权威，优先真实复现和最小必要修复。
- **Android/Web 技术权威**：Android 保持 **3.21.0** 原版基线，Web 保留各自冻结的上游版本，MOD 可见玩法必须一致。Android **新增和实质修改业务全部 Kotlin**；允许已冻结原版 Smali/DEX 经 ABI/语义验证后临时恢复为未作功能扩展的 Java，凡要新增/修改其业务必须先迁到 Kotlin；禁止在 Java/Smali 新开发业务、Kotlin 空壳和仅改包装的伪迁移；执行现有 §67 语义化命名规则，混淆标识符仅限必要 ABI 适配处。真实链路要求 `Kotlin → D8 → DEX → APK` 可追溯可验证。渐进迁移标准 **AGP + R8 + Google 官方构建方式**、最终淘汰 apktool；每替换旧环节，先核对包名、资源、DEX/ABI、签名、安装、运行和存档兼容，再替换、退役，**不得为迁移牺牲现有 3.21 稳定构建或交付**。
- **Bug 主动定位与原版对照**：满足内存、AVD 独占和设备安全门禁后，**优先使用真实 APK+AVD/必要真机及 Chromium/Playwright 手机视口查 Bug**，不等玩家逐项反馈。Android 联合 logcat、崩溃栈、Gradle、DEX/ABI 与截图；Web 联合 console、DOM、浏览器行为、存档与截图。同条件对照 Android/Web，并按改动点对照官方原版的真实阶段、GUI 和挑战入口；明确记录`症状 → 复现 → 根因 → 修复 → 定向验证`。禁止用隐藏异常、遮挡 GUI、假完成位或跳过检查掩盖错误解锁。
- **合法挑战**：挑战只允许通过原版真实结算入口完成，可以加速合法过程，不能直接写完成状态。
- **智能自动购买器完整托管（P0）**：MOD 调度器独占全部自动购买器及全局控制项的策略与有效调度，覆盖原版全局启停、批量状态切换、全局购买数量切换及单项启停、模式、数量、限制、阈值、间隔、优先级。MOD 托管开启时允许玩家操作，下一有效 tick 按最新合法阶段、资源、挑战、解锁、冷却、收益重算并恢复全局与逐项配置；不得粗暴全开、沿用过期快照或让批量数量覆盖各项最优模式。只有独立的 MOD 调度器总开关由玩家决定是否托管，关闭立即停止 MOD 自动执行与回写且不得擅自重开；原版全局开关不能关闭 MOD 托管。挑战限制、游戏强制禁用及安全暂停优先。tick 由玩家设置 1～60 秒，默认 10 秒，阶段或主循环不得擅改；保留原版合法冷却与升级条件，但不得存在竞争性独立执行入口、重复调度或虚假间隔。补齐所有阶段实际存在的自动购买及策略缺口，真实购买、扣费、结算，禁止越级、误重置、死锁、无效重试。GUI 全局按钮与各项实际配置/执行同步，保留有趣手动操作。双端逐一枚举所有购买器/控制入口，真实生产路径验收三个全局按钮、单项修改、MOD 总开关、1/10/60 秒、阶段重置、导入存档与挑战限制；策略完整、配置正确、真实执行、GUI 同步及双端等价独立取证，180 分钟通关不能替代。关联 [Android #164](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/164) / [Web #52](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/issues/52)。
- **GUI、教程与移动端标准**：资源、阶段、自动化和配置改变时 UI 及时响应，Android 省电模式按既有例外。Android **原创页深色**、教程按钮 **`#0078D7`**、顶栏“**当前页面**”、默认**科学记数法**；Web **关闭新闻**，优先适配 **Android Chrome 默认手机视口**，不额外开展无关桌面专用验收。双端减少无意义切页。教程必须完整简体中文、玩家视角、忠实保留原版信息；**MOD 独有内容仅置于附录 F**，Android/Web 文本和行为保持一致。
- **测试存档、边界与真实性**：Android/Web 各维护 `savestates/`；每个测试存档注明版本、来源、用途、预期结果，不包含敏感信息。关键机制定向测试应覆盖正反极性、阈值边界及失败路径；存档、挑战、自动购买器、阶段门禁与重大构建迁移扩大相关验证，其余坚持改动点最小必要验证。测试须调用真实生产逻辑，不能照抄常量构造假 PASS。区分静态、编译、APK 安装、实际功能、长跑及发布门禁；`PASS / FAIL / BLOCKED / NOT RUN` 仅按真实证据记录，前层 PASS 不自动传递至后层。
- **工具链与反编译复用**：优先复用已有稳定 JDK、Android SDK/ADB、Gradle Wrapper、Kotlin、D8/R8、Rust、`rg`、REA/JADX；Gradle 离线优先，依赖真实缺失才联网。同一官方基线 APK 使用 `jadx --deobf -d out_folder input.apk` **完整导出一次**并归档，后续复用已有成果、按需增量研究，只有基线变化或证据不足才重复全量导出。Python 继续承担合理的编排、转换、分析和验证职责，不为形式重写成其他语言或增加无效依赖。人工维护文本统一 LF，保护现有工具、存档、硬链接、备份、签名和历史产物。可共享的稳定系统 CLI 优先可信 APT/受管安装，项目锁定的 Gradle/AGP/Node/Playwright 等版本不能强行全局替换；不以“系统级”为借口损坏构建。
- **手机远程开发入口**：优先在独立环境实测 **Codex CLI + DeepSeek + Twinny** 的 Steer、工具调用、会话隔离、权限与恢复，合格后才逐步迁主力；保留 Codex CLI 与 OpenAI/DeepSeek 独立配置，不影响当前已运行任务。飞书 CLI 类工具不经实证不得擅自替代已有的 Goal/会话桥接能力，更不得因换工具触发未授权收费。

- **Lead 调度与完成后再派发（长期强制）**：仅在实际授权轮次内管理动态任务队列，使用文件派工与文件汇报，Subagent 使用独立工作树和明确文件归属。每次 Subagent **完成、失败、取消或释放资源** 后，Lead 应及时接收报告、核实实际 Commit/PR/测试证据、更新任务状态，并立刻重新评估队列：有已授权、独立、无文件冲突且不占用受限资源的任务时，及时将其派给可用 Subagent；无安全且有价值的任务时正常释放，记录原因，不空唤醒、不制造占位任务。Lead 正在使用 AVD、签名、最终构建/部署等独占资源或等待真实长跑/CI 时，应让不依赖该资源的 Android/Web 游戏修复、定向测试准备或 AGP/R8 工程任务继续并行；不得让已完成 Agent 因等待 Lead 合并 PR 而无故长期闲置，也不得擅自改动被他人认领的 PR/工作树。Lead 保留 Owner/预算/跨仓冲突、独占资源、PR 最终合并与发布决策，严格遵守峰谷、用户暂停、安全/费用硬限制及 Workspace Issue #20 的云端本地交接。规则治理仍由 Android/Web/Wiki 三仓共用最多一名 Subagent；其中某个 PR 的 WAITING/BLOCKED 不应阻塞其他规则项或游戏主线，Subagent 应持续处理其他独立事项；当队列已清空、无可安全执行事项、全部剩余事项均不可安全执行或出现硬停止条件时释放并记录交接。每次进展反馈按 Agent 列出已核实产出、当前阻断、下一任务和被占用资源；Subagent completion、Lead turn/end 和 Goal complete 不得混同。
- **多 Agent 协作**：Lead 动态派发已授权、可执行且无文件冲突的任务，文件派单与汇报，及时核实 Subagent 结果并决策；独立工作树和明确文件归属。AVD、签名、最终 Release 构建及部署独占；无有价值任务时正常空闲，不空唤醒、不造占位任务，Subagent 完成不等于 Goal 完成。Lead 及时用简体中文反馈实际进展。
- 长跑/CI 用独立 Runner 和可恢复日志；禁止 shell `sleep 585`、长时间阻塞、连续空轮询；**本地 Codex 会话内原生 `clock.sleep` 等待下一谷时巡检窗口属于本节明确授权的例外**，不可用 shell 轮询、常驻守护进程或系统调度器替代；会话结束即停止。AVD 与签名资源串行/独占；`/tmp` 空间不足先查文件系统及 inode，不清空其他进程文件。
- 任务细节参见 [项目管理/Agent调度规范.md](项目管理/Agent调度规范.md)、[.agent-runtime/MULTI_AGENT_RULES.md](.agent-runtime/MULTI_AGENT_RULES.md)、[FACTS.md](FACTS.md)；这些文件的旧状态/停止规则与本文件冲突时以本文件为准。

## 3. Android 架构与工程协作

- **P0 正式 APK V3.0 + V3.2 混合签名及 V4**：minSdk 保持 32，目标为同一 APK 内 V3.0（原 K0 经典密钥，API 32–36）和 V3.2（API 37+，独立新经典 C_K1 与新 ML-DSA PQC_K1 双签名者），外加与该 APK 字节精确绑定的 V4 `.apk.idsig`；禁用 V1/V2/V3.1。K0 保留为经典 fallback 和可信签名谱系根，两把新密钥必须独立生成并共享经 K0 授权的完整前序谱系；不得复用 K0 为混合经典密钥。保留包名、存档、历史 APK，单指纹门禁演进为严格固定的 K0/C_K1/PQC_K1 身份、合法谱系、SDK 范围、抗剥离属性与官方密码学验签；不能任意接受多个证书。优先 Google 官方 AGP/apksig/apksigner；若 AGP 无完整混合 DSL，只允许验证后的官方工具对 AGP 未签名产物一次正式签名并生成 V4 sidecar，禁止重签已签 APK 或手工拼接签名块。先用临时密钥实测 V3.2+V4 组合是否由实际工具及平台支持，验证 API 32/36/37 安装、同包覆盖升级、正常与增量安装、篡改拒绝和经授权的安全回退，再在受保护签名环境迁移生产密钥；不能宣称现有工具已支持该组合。V4 若需官方扩展格式则按真实工具输出核实，不自行编造。GitHub Releases、OneDrive、Google Drive、小米云盘与本地 SSH/SFTP 各发布渠道必须交付同一 APK 及配套同一 idsig，各自 SHA-256、原子关联与校验；普通 APK 安装不依赖 idsig。历史资产不改写。Kody、CI、预算与存档门禁不变；原 V3.0-only 路径仅为过渡，不能作为 P0 完成或最终签名策略。

### 3.1 全量 Smali/DEX 源码接管

- **长期源码化目标（P1）**：逐步完成原版 Android 3.21.0 生产 Smali/DEX → AGP 可编译 Java/Kotlin，切断 Smali 生产补丁/手工 DEX 注入、退役 `scripts/build_mod.py` 与旧 APK 二次拼装。优先复用已有分析成果，按业务需求及最小自洽依赖闭包增量集成；非阻断部分不挤占 P0 游戏业务，不再要求单个历史执行窗口一次性完成。终局未满足原有完成门禁前不得写 PASS。
- **生产改动规则**：JADX 对受保护原版 XAPK/APK/DEX 一次全量反编译，仅输出研究性 Java 参考；REA/JADX/xref 辅助修复混淆、重载、反射、控制流与 ABI。原版**未实质修改**代码允许暂存 `app/src/main/java`；新增、修复或实质改动业务先迁 `app/src/main/kotlin`。同一 descriptor 仅一个生产实现，不允许把未修复的全量反编译目录直接塞进 Source Set，也不允许用空方法、伪逻辑或跳过功能冒充恢复。
- **迁移即清理**：Lead 核查现有 worktree/Owner/PR，按现行单一 Lead 规则增量恢复；16GB 主机避免重复重型 JADX、并发 AVD/Release。每批经标准 AGP 编译和必要运行证明后，同批删除对应旧生产 Smali、`build_mod.py` 生产入口、手工 DEX/旧打包调用及无其他消费者的工具。保留冻结基线、存档、签名、研究证据与仍被共用的 SDK/JDK/AGP。
- **唯一完成门禁**：`PRODUCTION_SMALI_FILES=0`、`PRODUCTION_SMALI_DEPENDENCIES=0`、`MANUAL_DEX_INJECTION_PATHS=0`、`BUILDMOD_PRODUCTION_DEPENDENCIES=0`、`LEGACY_APK_REPACK_PATHS=0`，且 `AGP_FULL_GAME_BUILD`、`GAME_STARTUP_AND_TICK`、`SAVE_COMPATIBILITY`、`REQUIRED_RUNTIME_CHECKS` 真实 PASS。保留资源/ABI、API37、签名、正式包名、Kody/CI/规则集与合法挑战结算；正式 Release 本轮最多一次。失败保留真实 descriptor/调用方/日志，写 BLOCKED/FAIL，不以删除文件制造假零残留。
- **优先级边界**：全量源码恢复、根级 AGP、旧构建链退役默认 P1，以业务需求驱动，直接阻断 P0 时仅最小闭包临时升级；性能缺陷可直接按玩家影响定向修复，无需等待全量 Smali 清零。权威 Issue：[Android #52](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/52)、[#61](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/61)、[#25](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/25)、[Workspace #47](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/47) 和 [#20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20)。

- **跨仓协调**：Workspace 统一记录 Android 依赖清零、真实编译/运行、Owner、PR/Review、CI、各仓受影响引用和失败证据，Web/Wiki/Pages 不承担 Android 业务迁移。按业务优先规则推进，不因全量架构闭环阻断游戏主线。

#### 3.1.1 遗留 Java 与 Kotlin 边界

- **Android 过渡规则**：冻结基线既有 Smali/DEX 可以先还原为经证据验证、未主动改写业务语义的临时 Java，供 AGP 标准工程编译或短期兼容；无需把所有旧代码一次性翻译成 Kotlin。仅有反编译 Java 文件不等于已恢复编译/运行语义。
- **修改触发 Kotlin 接管**：所有新增 Android 游戏业务、功能、以及旧 Java 游戏逻辑的实质修改/bug 修复，必须先将被修改的类或最小闭包转 Kotlin，再修改；禁止在 Java/Smali 中扩大业务，不允许以暂存 Java 作为绕开 Kotlin-only 的借口。真实生产的过渡 Java 可使用标准 `app/src/main/java`，Kotlin 使用 `app/src/main/kotlin`，无 duplicate class。
- **增量同步闭环**：与 Android #52、#61 的 AGP 唯一入口、迁移即清理同步，保留原版真实 ABI、签名、存档及运行门禁，逐批登记过渡 Java 的剩余消费者和退役点，原有 §Kotlin-only 应按本条解释为“新增/实质修改业务 Kotlin-only”，而非禁止把原版旧码恢复成未修改 Java 中间形态。

### 3.1.1 原版完整 APK 的 Java/Kotlin 源码化终局（2026-11-24 用户最新决定）

- **最终范围是完整 APK 而非候选清单**：以冻结的原版 Android 3.21.0 APK 两个 DEX 的 **15,319 个 class_def（`classes.dex` 10,708 + `classes2.dex` 4,611）** 作为可核对的历史基线，建立逐一 descriptor 的全量覆盖清单。此前 `1,665 / (1,665+356)=82.4%` 仅代表当前已登记源码接管/blocked 候选进度，**绝不是整个 APK 完成率**；按 15,319 分母，PR #300 候选对应 `1,665/15,319≈10.9%`，且尚有语义审查，不得宣称已全部完成。基线的去重、Kotlin/第三方归属及生产适用范围要由本机原始 DEX 再核对。
- **完成定义**：每个原版 DEX 类都必须能映射到真实、可追溯的 Java/Kotlin 源码或已确认版本的开源上游源码，且通过标准 AGP 从源码编译/可复现依赖构建纳入最终应用；第三方开源依赖优先用正规 Gradle 源码依赖与源码可追溯路径，不机械复制全部第三方代码到 app。独立保留“源码已归档但仍靠封闭预编译 JAR/DEX”“仅 JADX 反编译可读但无法编译”“已由可复现源码构建”“官方平台/运行时供应”四种类别，不将官方运行时中本来不应由 APK 重编的类别误算项目缺口。**对于 APK 原含 DEX 类，不能仅仅写一个 Maven 坐标或保留二进制依赖就声称源码化 PASS**；须提供对应源码的版本、许可、校验信息和可复现构建/供应证明。
- **总账与门禁**：以原版 DEX descriptor 为主键，记录 `dex/descriptor/origin/source_path_or_upstream_version/build_owner/compilable/ABI_semantic_test/status`，防止重复类与新增第三方类污染分母；分别报告 `FULL_APK_SOURCE_COVERAGE`、`LOCAL_SOURCE_COMPILED`、`UPSTREAM_SOURCE_REPRODUCIBLE`、`BINARY_ONLY_REMAINDER`、`ABI/BEHAVIOR_VALIDATED`，只有全量清单对齐、源码可获取且合法、生产路径不依赖不透明原版 classfile/JAR/手工 DEX、受影响行为验证 PASS 后才能写 `FULL_APK_SOURCE_MIGRATION=PASS`。统计数字每批从真实 DEX/AGP 产物及清单计算，不能只改台账数字。
- **工程和法律边界**：原版未实质修改的代码可验证后先恢复为 Java，新增/修复业务 Kotlin-only；原版、第三方版权与许可证逐项核实，不在公共仓擅自提交禁止再分发的反编译第三方源码。先源头编译和 ABI/功能验证，再替换冻结 JAR；不得为追求 100% 造空方法、隐藏 DEX、移除必要类或重写成熟依赖制造高风险。原版源码归属与 Gradle 外部依赖要如实分层；剩余工作不能被 356 blocked 的数字低估。
- **预算和发布不变**：R127 Birthday Pre-release 与全 APK 源码化是两个独立门禁；生日测试版可在既定安全前提下先发，不假装源码化完成。取消固定余额停工门禁；GitHub 文档提交不自动恢复未经授权的收费开发；Kody/CI/Ruleset 和存档/签名保护不降低。

- **全 APK 源码转换 Lead 独占、禁止并行 Subagent（2026-11-24 用户最新决定）**：原版 15,319 个 DEX 类的批量反编译/恢复 Java、Kotlin 迁移、descriptor 映射、依赖闭包恢复、ABI/构造器/字节码语义修复以及相关源码接管决策，均由**单一 Lead** 顺序执行和统一保存上下文、日志、清单及工作树。**不得将此类转换工作拆分给多个 Subagent、不得为同一 APK 多路并发调用付费模型、不得并行重复 JADX/REA 扫描、完整编译、R8 或 AVD 测试**。优先一次全量索引、脚本批处理、按根因分组、缓存复用、短程定向测试；先用确定性工具处理简单类，只把疑难闭包交给 Lead 的模型推理。Lead 每次提交按 `新增源码覆盖类数 / 受阻类数 / 当前 15,319 分母占比 / Token 与实际费用 / ABI 与运行验收` 汇报。此规则只限制**源码转换专项**，其他独立且已授权的 Web/Wiki/发布/文档任务按有效预算及 Owner 规则执行；仅按现行授权、预算和实际 Provider 可用性判断，不设余额停工门槛。已有 Subagent 转换任务必须先安全交接已产出证据、保留未提交内容并退出，不强杀、不丢进度。

### 3.2 工程目录及旧链退役

- 将 [Android #61](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/61) 的根目录和工程目录治理定为 **P1 工程迁移任务（普通目录整理 P2）**，与 [Android #52](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/52) `build_mod.py` 彻底退役和 [Android #25](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/25) 根级原生 AGP 主线并行推进；[Workspace #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20) 统一登记 Owner、PR 和依赖。不得挤占游戏 P0；仅直接阻断闭包临时升 P0。
- **迁移即清理**：每替代一段实际可达的旧构建链，必须同批删除失效的 `build_mod.py` 逻辑/调用、旧 Groovy task、冗余目录、已无消费者的独占工具及无效路径；共享工具只有在所有消费者归零后删除。新 Kotlin/AGP 包装旧 Python 不算退役；避免长期新旧两套并存。由不同 Agent 在独立工作树并行推进可拆的代码、目录与 CI 闭包，不抢占唯一 AVD/签名/正式构建。
- **交付定义**：每批提交实际代码/目录变更和 Commit/PR、删除项、仍需保留的消费者、最小必要真实验证与磁盘收益；最终根级 AGP 唯一入口、`build_mod.py` 与旧 Groovy/Smali 文本生产链退出，签名、存档、游戏完整性与 CI 发布门禁真实 PASS。其他仓库仅在对应引用、内链、发布协同时配合，不因跨仓规则获得 Android 本机 sudo 或部署权限。
- 规则 PR 合并后需立即传递 Merge Commit 给本机 Lead，安全同步并回读本机文件；无法连接记录 `LOCAL_SYNC_BLOCKED`。沿用当前 R126，不新增 `/goal`、任务编号或重复构建。


> 本文件为跨仓常驻规则，不记录某轮正在执行的固定状态。当前 Goal、暂停/恢复、PR、预算与发布以用户最新授权、任务台账和实际平台证据为准；历史交接不是复工授权。
>
> 本文优先于旧轮次说明、旧版 AGENTS 快照和交接文件中的冲突措辞。详细事实按需查阅源码与专题文档；[优化前规则原文](文档资料/项目管理/历史规则/历史全局规则-2026-11-17.md) 仅供历史追溯，**不会自动继承为当前指令**。

#### 3.2.1 官方 AGP 构建职责

- Android #52/#61 的最终目标不是让 `build.gradle.kts` 仅在目录/行数上像普通 Android 项目，而是**正式 APK 全链采用 Google 官方 AGP 的任务与责任分工**：Gradle Kotlin DSL 声明式配置 + 唯一 `:app` 模块，AGP 处理 Kotlin/过渡旧 Java 编译、Manifest、AAPT2、D8/R8、APK 打包/签名。
- 项目自定义 `build-logic/` 只将冻结上游 APK 的合法特殊输入转成 AGP 可消费的标准源码/资源，不能维持第二套 APK 拼装、Smali 文本生产补丁、手动 DEX 注入、构建后覆盖 APK 或独立 zipalign/apksigner 作为正式交付链；后续哈希检验与五渠道复制同一 APK 仍独立保留。
- 每替换旧环节，同批退役 `build_mod.py` 对应生产调用和没有其他消费者的专属工具；旧 Smali/DEX 可暂时恢复原样 Java，但凡新增/修改业务必须 Kotlin。以 AGP 标准任务、真实 ABI/资源、签名、安装、存档、游戏与 CI 门禁分别验收，不伪造 PASS；仅 Android 本机 Owner 执行系统级迁移，其他仓库继承适用协作边界。沿用 R126，不新 /goal。

### 3.3 64 位 ABI 与测试设备

- **支持矩阵正式变更**：Android MOD 正式生产仅支持 `arm64-v8a` 与 `x86_64`；取消 `armeabi-v7a`、`x86` 32 位 JNI/NDK 兼容。标准根级 `:app` AGP NDK ABI 过滤、`jniLibs`、实际 APK `lib/<abi>/`、CI/发行和文档必须一致，禁止发布后手工重包或以删除文件掩盖缺失的 ARM64 原生库。冻结基线、研究档案/DEX 与 Java/Kotlin 方法签名、反射和存档兼容不得为“去掉 ARMv7”误删。原版必要 JNI 必须真实取得对应 64 位实现后才能称 PASS。
- **测试设备默认**：日常开发和大多数定向回归使用用户 **x86_64 Linux 电脑上的唯一 Android AVD**（目前目标 API 37），由 AVD Owner 独占；不要求每个普通 PR 都占用用户手机。用户 **Android 真机**（历史设备 Xiaomi 23113RKC6C / Android 16，以实时 ADB 验证为准）仅在可用且用户授权时**偶尔**进行 ARM64 安装、冷启动、原生库/性能、存档与设备差异抽样测试；不默认当成长期 CI 或自动调用设备。
- **退役任务特殊验收**：需核查原版/生产 `.so` ABI 及必要 64 位替代、`adb shell getprop ro.product.cpu.abilist`，生产 APK 只含两种允许 ABI 的 JNI、无 32 位原生库，x86_64 AVD 安装/启动/Tick/存档 PASS。ARM64 真机证据必须单列 PASS/FAIL/NOT RUN；没测试不得冒充已验证，真机暂不可用不能阻断其他独立工作。Release/签名/Kody/CI/合法结算/存档门禁仍有效。
- **优先级与协作**：ABI 支持矩阵及验收要求保持不变；非阻断迁移为 P1，直接阻断玩家安全、核心业务或必要交付的最小范围按实际风险升级，避免与源码恢复争用资源。权威 Issue：[Android #285](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/285)、[#52](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/52)、[#61](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/61)、[Workspace #47](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/47)。

- **跨仓分工**：Workspace 追踪 Android #285 的 ABI/测试证据和相关 PR，Web/Wiki/Pages 仅修正受影响链接与支持说明，不能冒充 Android 构建验收。

### 3.4 应用包名及存档迁移

- 用户明确以自有域名 `oreki.net` 作为 Android 反向域名：正式 `applicationId = "net.oreki.antimatterdimensions"`、Debug `net.oreki.antimatterdimensions.debug`。**P0**，由 Android R126 #52/#61/#25/#17、PR #276 实施，Workspace #20 统筹 Owner/PR/证据。旧版 `com.oreki.antimatterdimensions` 为迁移兼容标识；原版 `kajfosz.antimatterdimensions` 与必要的 `namespace`/ABI 不得机械替换。
- **跨仓影响最小闭环**：Android 负责 AGP Variant、Manifest/Provider/stable IDs/shortcut/签名/安装/存档的真实改动；Web/Wiki/Pages 只对确实引用 Android APK 包名、App Links、下载/安装说明、发布元数据或共享自动化的地方做定点修复，不擅自更改 Web 游戏存档身份或独立部署。默认无须新增各仓业务改造。
- **迁移可用性**：包名改变不能覆盖安装旧 Android 版本，旧版私有数据不会自动转移；必须验证旧版存档导出→新版导入与双应用共存，禁止代用户卸载旧版/清理数据。五渠道同一 APK/SHA-256、原版合法结算、Android/Web 存档互通及 CI/Kody/签名门禁保持，真实玩家 P0/P1、安全、预算优先。合并规则后立即安全同步各本机工作树，记录 Merge Commit 和 `LOCAL_SYNC_VERIFIED` 或 `LOCAL_SYNC_BLOCKED`，不以合并替代本机验证。沿用 R126，不新 `/goal`。

## 4. 质量、审查与合并

### 4.1 GitHub 质量与合并门禁

- 先读相关源码/配置/事实，按风险做**最小必要修改与验证**。构建成功、CI 绿色、截图、模型自评都不能代替真实游戏/功能验收；未运行写 `NOT RUN`，失败写 `FAIL`，受阻写 `BLOCKED`，仅有证据才写 `PASS`。文档单改不机械做游戏长跑。
- 使用受保护分支、PR、Required Checks、签名/发布审批。不得强推、关闭 Ruleset、跳过 CI/人工审批或伪造验证。真实 Critical/P0/P1、阻塞性 Medium 必须修复或证据充分地判定误报；非阻塞意见记录合理处置。
- **按风险分级审查**：依据实际 Diff 与影响范围判定。A 类为文档/非行为变更，快速检查事实、链接、版权、规范和敏感信息，不跑无关构建或游戏长跑；B 类为 CI、Actions、审查触发器、配额、构建与发布工具，定向检查并发、幂等、权限、状态一致性、边界、失败恢复和回滚，不得因未改游戏代码而视为低风险；C 类为 Kotlin/JS 业务、存档、结算、挑战、阶段门禁和自动购买器，执行完整风险审查及最小必要真实运行验证。混合 PR 采用最高等级，但按文件分配审查重点。
- **审查读取与收口**：合并前检查最新 HEAD、完整 Diff、普通评论、Reviews、Review Threads、审查配置版本与 Required Checks。相同 HEAD 且同一适用审查范围已有有效结果时不重复主动请求；集中修复并完成定向测试后统一复审。Review Thread 只能因真实修复或充分反证解决。Critical/P0/P1、阻塞性 Medium 和需解决线程归零，适用检查与定向验证通过，且权限和分支保护允许时才推进合并。Kody 无可用 Provider 出现 `Skipped` / `BYOK Configuration Required` 表示 **KODY NOT RUN**，不是 PASS；不因缺密钥自行重接 Provider，也不制造空 Commit 或重复触发收费审查。
- **规则变更 PR 优先收口（长期强制）**：本地 Codex Lead 每次开始谷时 Issue/PR 批次、接收新的审查结果或准备认领普通 PR 时，**优先核对并实际推进当前四仓未关闭的规范/规则 PR**，包括 `AGENTS.md`、适用的 `DELIVERY_RULES`、跨仓策略、审查/预算/权限/调度规则、构建与发布门禁及其必要引用。执行优先级仅以本文件 §1.1 的统一调度顺序为准，“规则 PR 优先”是当前级别内的核对、派发与安全收口优先，不能让普通非阻断规则排在已授权的游戏核心和正常功能工作之前；不得将仅含 Changelog 的 PR 冒充规则变更。先读最新 `origin/main`、Workspace Issue #20 的 Owner/HEAD/交接和各 PR 的 Diff、CI、Review Threads，避免重复认领与覆盖；对无冲突且在授权范围内的规则 PR，执行 `TRIAGE → ACT → VERIFY → PERSIST`：确认规则冲突、修复可信审查意见、运行文档/CI 最小必要检查、推进合格 Draft、核实 Required Checks/审批后合并，或标记具体 `REVIEW_BLOCKED / CI_BLOCKED / CONFLICT / SUPERSEDED` 及下一动作。**优先处理不等于无审查自动合并**：不得绕过 Ruleset、未经授权触发收费 Kody、将 skipped 当 PASS，或为刷进度重复评论。规则 PR 合并后应即时刷新相关仓库 `origin/main` 并重读已生效规则，通知受影响的 Lead/Subagent 按新规则继续；未合并的新规则不得提前宣称生效。云端执行窗口仍按默认只读和明确交接规则避免并发；单个规则 PR 受阻时继续处理无冲突的下一项，不能让全部开发停摆。
- **该送审的 PR 不得长期 Draft（用户 2026-11-21 最新授权，强制）**：`Draft` 仅用于真实 WIP、尚无可审查独立 Diff、已确认存在必须先排除的内容/安全问题、明确禁止合并的历史证据 PR 或未解决的严重分支冲突；**完成独立修改、说明清楚且具备可审查内容时，必须及时标记 `Ready for review` 并推进审查，不能仅因为 CI 仍在运行或担心 Kody 费用而无限 Draft**。Ready 表示可以被审查，**不等于 CI/审查/游戏验收通过，更不等于批准合并**。Lead 每次收到子任务、CI/审查结果及用户可见回合收口时，检查 Android/Web/Wiki/Workspace 全部开放 PR；已有真实冲突或证据不全者保留 Draft 并登记 `Owner / 最新 HEAD / CI / Review / 阻断 / 下一动作` 至 [Workspace Issue #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20)，而不是把 Draft 当收费开关。**Kody 付费审查是独立门禁**：先核实 Ready 事件的自动触发行为、最新用户授权、Provider、Balanced、每日限额与预算，不为送审额外重复 `@kody start-review`，无授权不得擅自开启收费审查；可送审但平台付费触发不可安全隔离时，明确记录 `REVIEW_BLOCKED` 的实际原因并请求必要授权，不得谎称审查已经运行。PR 如为 `BLOCKED / SUPERSEDED / STACKED` 应按证据单独处理、交接或安全关闭；禁止用“PR 已建”“CI PASS”“Ready”“Draft”代替真正的审查或合并，也不刷重复评论和空提交。
- **云端 Issue/PR 自主收口（用户 2026-11-21 最新授权）**：已启用的 ChatGPT 云端自动化负责 Android/Web/Wiki/Workspace 的跨仓 Issues 与 PR，在 `Asia/Taipei` 每天 07:00、12:00、18:00 启动；绝对截止分别为 08:50、13:50、19:50（本轮最多 110 分钟，延迟启动不顺延，至少提前 5 分钟留给收口）。每轮执行 `INTAKE → TRIAGE → ACT → VERIFY → PERSIST`，重复处理当前授权范围内的多个安全可执行项，主动修复明确小问题、提交中文 Commit、回应及处理真实 Review Threads、推进适用审查、按最新 HEAD 的 Required Checks/审批和功能证据合并合格 PR；已被主线覆盖的历史 Draft 先核对独有内容，再说明替代关系并安全关闭。持续维护 [工作区 Issue #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20) 的 Owner、HEAD、CI、Review、阻断与下一动作，状态不变不刷重复评论；多个独立任务可以顺序收口，不因一个 PR 完成就停止。**不新建开发 `/goal` 或 R 编号，不争抢本机 Twinny 正在开发的分支、AVD 和签名，不自动发布游戏或 Wiki。** 任何 Kody 付费审查须先确认授权/Provider/Balanced/预算和限额；所有官方确认 Skipped 不计项目配额，未知为 `REVIEW_BLOCKED`，同 HEAD/配置不重复付费；不绕 CI/Ruleset、不强推、不以旧 APK/旧运行 PASS 替代新候选。达到截止或预算限制立即安全收口，**110 分钟为 Agent 指令而非平台原生硬超时保证**，以实际运行记录为准。本地每 30 分钟 systemd Issue/PR 巡检不作为正式调度器，如已安装应停用；本机 Codex 另遵循下述**会话内原生时间循环**，不接管云端固定三次调度。过时 Workspace #21 云端 GitHub Actions cron 方案保持关闭、不恢复。
- **本地 Codex 原生时间机制（用户 2026-11-21 授权）**：仅在当前已授权且持续运行的 Codex 会话中启用 `current_time_reminder`（建议 `reminder_interval_seconds = 300`、`clock_source = "system"`、`delivery_mode = "after_user_or_tool_output"`、`sleep_tool = true`）和原生 `clock.sleep`；先确认本机 Codex 版本、`~/.codex/config.toml`、时钟读取与睡眠工具实际可用。提醒内容是 **UTC 时间上下文**，转换为 Asia/Shanghai（UTC+8）判断峰谷；提醒**不独立唤醒结束/闲置的会话**，只有活跃回合内调用可被新用户输入打断的 `clock.sleep` 才能等待下一窗口。进程退出、会话结束、设备休眠或工具缺失时不宣称继续后台巡检；配置需重启生效则报告 `BLOCKED`，**禁止**用 cron、systemd timer、at、GitHub Actions schedule、ChatGPT 自动化、shell sleep 或另建后台守护进程补位。不得新开 `/goal`、更改 R 编号或重置现有开发进度。
- **本地峰谷判断与频率（强制）**：本机 Codex 以 `current_time_reminder` 提供的 UTC 时间换算 UTC+8，并用 Android/Web 两仓已验证的 `scripts/deepseek_pricing.py` 与现行授权判断峰谷：普通周一至周五的峰时采用左闭右开 **[09:00,12:00)、[14:00,18:00)**，12:00、18:00 是谷时；周末、法定节假日与该脚本标记的**调休补班日**均按谷时。信息缺失时不可猜测为谷时或发起付费请求。**峰时全员停止主动开发、修改、构建、测试、Git/CI/CD 与新付费审查**，仅可安全收尾、保存证据或执行用户最新明确的例外；08:50、13:50 开始峰前收尾。**谷时每个自然小时，活跃的本地 Codex 会话必须主动发起最多一轮真实 Issues/PR 收口**，无可安全执行项则记录明确阻断，不能仅靠巡检和总结冒充处理。离线不补跑，同小时不重复启动；每次收到时间提醒、`clock.sleep` 返回、用户新输入或长操作结束时重新判时，以原生 `clock.sleep` 等待下一个合法窗口，不设后台守护或系统定时器。
- **本地 Codex 必须处理 Issues/PR（INTAKE → TRIAGE → ACT → VERIFY → PERSIST）**：先读取 [Workspace Issue #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20) 的 Owner、PR/Issue 编号、HEAD SHA、CI、Review 与最新交接，再检查 Android/Web/Wiki/Workspace 四仓开放 Issue、Draft/Ready PR、真实 CI 失败及 Kody High/Review Threads；优先本机 AGP/AVD/存档/Playwright 与云端无法完成的独立事项。**有合法授权、无冲突、可安全执行的工作时，不得止步于列表/分析/计划**，须主动完成可执行的修复、分支与 PR、定向验证、审查线程回复及实质修复后解决、推进 Ready/合并满足真实门禁的 PR、关闭确认被替代且无独有内容的历史 Issue/PR，并逐项回读最新状态。云端仍于 UTC+8 **07:00–08:50、12:00–13:50、18:00–19:50** 运行，期间对**共享 GitHub Issue/PR 默认只读**，仅可执行不写共享目标的本地独立工作；除非 Issue #20 有明确的具体任务/HEAD 交接且核实无并发，不能写入。其余谷时每次写 GitHub 前也须先核对并在 #20 留下 Owner、HEAD、操作范围的有效认领；有竞态或归属不明则只读并安全退出。不得争抢分支/工作树/AVD/签名或重复付费审查。按最新 Ruleset/Required Checks、真实审查、预算、五项游戏验收执行；付费授权未知标记 `REVIEW_BLOCKED` 而非偷触发，`Skipped` 不等于 PASS。每小时本地持久化本轮标识、真实动作、证据、阻断与下一步，Issue #20 只在有实质变化时增量同步；不可空 Commit、刷评论、擅建 `/goal` 或 R 编号。
- **PR 原子化**：一个 PR 只处理一个独立且可审查的目标；约 400 行有效改动为软建议，超过约 800 行须评估拆分，不机械拆开必要的原子改动。禁止巨型混合 PR、强推、覆盖他人修改、绕过 CI/Ruleset 或重复付费审查。
- **证据与命名**：连续测试存档、长日志、截图和大量构建输出独立归档，保留可追溯索引及必要 SHA-256，源码 PR 仅保留摘要、关键复现样本，禁止删除唯一证据。所有项目人工维护文件、目录优先准确简体中文；技术必需的源代码、`AGENTS.md`、`.github/`、构建配置、协议及工具名保持兼容，迁移后验证引用与 CI。
- **审查额度权威入口**：需要 Kody 代码审查时，先核实项目当前 `Oreki-Audit[Bot]` 或其替代配额机制是否**真实部署、当前有效、可读取额度**，再按 Kody Balanced 与现行配额门禁操作；不能因历史机器人名称存在就断言功能可用，也不能擅自恢复已退役服务。无法证实 Provider 可用性/预算/授权就 `REVIEW_BLOCKED`，不得用 skipped 冒充 PASS。
- **Kody 与额度**：Kody 仅限 Balanced，严禁 Heavy；授权、Provider 或云端审查配置暂停、未知或不确定时，禁止主动触发付费审查或重新连接付费 Provider；按实时授权、Provider、云端配置及费用状态执行。Android/Web 在 UTC+8 自然日共享最多 100 次主动审查请求（80 次预警，无单仓 50 次硬上限）；按原始 `@kody start-review` 评论唯一 ID 去重，避免同 Head SHA/配置重复审查。**Wiki Kody 通过 Kodus 仓库级原生自动审查覆盖有实际文件改动且进入 Ready 状态的 PR**，Draft 不提前审查，确实零 Diff 才常规豁免；同一 HEAD/配置不得重复请求，自动失败时在核对授权、预算与去重状态后人工兜底。Wiki Kody 独立统计，不消耗 Android/Web 这 100 次，但不意味着无限或免费。`Skipped`、运行中、超时、Provider 不可用或 `KODY NOT RUN` 均不是 PASS；通用审查标准归 Kodus Global Rules，仓库执行规则归 `AGENTS.md`。
- **Kody 跳过一律不计额度**：所有 Kody 已确认 `skipped` 的审查均不计入项目主动审查额度。触发前跳过不占位；已预占或已发 `@kody start-review` 而 Kody 官方 Check Run 最终确认为 `skipped` 的，按仓库、PR、HEAD 与 Kody Check Run 证据幂等退额；Android/Web 共享 100 次池与 Wiki 独立统计均遵守。未完成审查可临时预占防并发超额；真正完成的审查（即使无问题）仍计数。只有 GitHub Actions 的 `skipped`、缺失回执或不明状态不足以认定 Kody 已跳过，不得擅自退额或把 `SKIPPED` 写为审查 PASS。Kody 平台实际收费另行遵循其规则。
- **Kody PR Summary**：已接入 Kody 的仓库使用原生 PR Summary 辅助说明，必须保留 Codex/开发者原描述并明确 CI、运行与 GAMEPLAY 验收边界；它不替代代码审查，不解决 Review Threads。团队全局配置与已验证限制见 [Kody PR Summary 使用规范](项目管理/Kody-PR-Summary使用规范.md)，各仓不重复复制大段配置。
- **Wiki `main` 必须启用原生 CI 与 Review Thread 合并锁（用户 2026-11-23 新增长期规则）**：Wiki 仓库与 Android/Web 一样，在 GitHub 受保护分支/Active Ruleset 上强制 Require Pull Request、Required Check **`Wiki PR CI`**（现行 `KB PR check` 工作流的唯一命名构建 Job）、Require conversation resolution before merging（`required_review_thread_resolution=true`），禁止强推、删除与绕过；不额外强制第二位文笔审稿。Wiki 原本运行的 CI 不是自动的 Required Check，仓库文档、Actions、Kody 回执和 Ruleset 需分层核验；**只有服务端规则真实生效且经过阻断测试后才能声称“已上锁”**。配置不可写或未验证时记录 `PROTECTION_BLOCKED` 并交由具备 GitHub 管理权限的 Codex Lead/Owner 完成，不得用自建脚本或口头规则冒充平台锁。规则细节与操作见 Wiki `docs/GitHub合并门禁.md`；遵守最新用户显式单次豁免与平台硬门禁的优先级，不把一次 #89 特批当永久解除 Kody 审查制度。
- **替代合并门禁**：业务 PR 的合并依据改为 ① GitHub Required Checks、Ruleset、审批与分支保护全部通过；② 全部需解决 Review Threads 归零，普通评论逐条给出结论；③ 变更范围对应的真实运行验证（Android AVD/真机或 Web Playwright；未运行记 `NOT RUN`）；④ 高风险改动（游戏资源/进度真实性、阶段与页面门禁、挑战结算、存档、自动购买器、Kotlin/ABI、构建/发布链）完成独立定向复核并记录结论。替代门禁不放宽真实 P0/P1、不可破坏约束和既有平台保护。
- **生效门禁**：依照各仓实际生效的 GitHub Ruleset、Required Checks、审批和替代审查门禁执行；未合并的规则提议不能提前生效。Kody 未运行如实记录，既不得绕过实际硬门禁，也不得将过期过渡期描述当永久禁令。
- Issues/PR 可由用户明确授权的**当前开发会话（包括下述本地 Codex 原生时间循环）或上述云端定时任务**主动处理；除此之外不启用其他无人值守 Agent、超时续跑、空轮询或未经批准的收费审查。

#### 4.1.1 仅规则变更时的 Kody skipped 例外

- 对当前 PR HEAD 的**实际完整 Diff** 核验：仅新增/修改 `AGENTS.md`（含子目录同名文件），不得混入代码、CI、其他文档、构建或发布文件；若混入任何其他路径，不适用本例外。
- 当 Kody **官方**针对该 HEAD/配置确认因纯规则文件而 `skipped`，该结果不计付费审查配额，亦不等于 Review PASS；不为取得形式上的 PASS 重复触发 Kody。若 Kody skipped 的原因不明、服务故障或未返回官方结论，不得套用本例外。
- 只要当前 HEAD 的适用 Required Checks、审批、分支保护、Ruleset、合并冲突及其他人工阻断均已核验满足，允许直接自动合并纯 AGENTS.md PR，无需额外等待 Kody 的 PASS 或逐项向用户征询。**不得**绕过 GitHub 强制要求的 Kody Check 或任何其他保护规则；若平台仍将其判为 Required 且未满足，保持 BLOCKED。
- 合并后回读 GitHub 验证 merged 状态、merge commit 和 main；记录 Kody skipped 的真实原因、HEAD、门禁证据及结果。规则本身的授权不等于任何 PR 已满足合并条件。

## 5. 执行与文档治理

### 5.1 工作方式、交付与文档卫生

- **磁盘生命周期收口**：每个任务 Owner 对所属 worktree、生成物及临时资源负责；Lead 在任务结束及安全停工/交接检查点汇总 `KEPT_ACTIVE / DIRTY_PRESERVED / CLEANED / CLEANUP_BLOCKED`、实际释放空间与必要保留原因，未核实不报已清理，不因追求空间或 Clean 删除独有成果。详见 §2.1 专项规范。

- **六仓主工作树 Clean 与 WIP 保全（长期强制）**：适用于 Workspace 根仓及直属的 Android、Web、Wiki、Pages、frame-observer 五仓；主工作树**默认**位于各自默认分支 `main`，在发布、PR 合并、任务交接及安全停工后的**可安全同步检查点**应力求 `git status --porcelain` 为空，并与已核实的 `origin/main` 快进同步；不得要求正在修改文件的 Agent 随时 Clean，也不得将 `git fetch` 等同于本地已同步。功能开发、源码恢复与 PR 整改优先隔离在具名任务分支及 `工作树/` 下的独立 Git Worktree，标明 Owner、分支、任务和恢复路径。Agent 暂停、峰段切换、预算耗尽、异常退出时**先保存未提交成果和运行证据**，可安全提交的放到对应工作分支；无法安全提交的保留原工作树并记录 `DIRTY_PRESERVED`，不为了 Clean 强制丢弃、创建无意义 WIP 提交或抢占其他 Owner。同步前逐仓只读核对 `git status --short --branch`、`git branch -vv`、`git worktree list --porcelain`、`git stash list`、未推送提交与进行中的 merge/rebase/cherry-pick；仅在主工作树干净、无 Owner 冲突且允许快进时执行安全同步。**禁止**未经逐项确认使用 `git reset --hard`、`git clean -fdx`、强制 push、删除 Stash/活动 Worktree 或清除忽略文件来制造 Clean。主仓 Clean **不等于**所有任务 Worktree 必须消失，也不等于被忽略的缓存或构建文件已清空。正式 Release/Pre-release 收尾后，报告六仓各自 `HEAD / origin/main / 主工作树 CLEAN 或 DIRTY_PRESERVED 或 CLEAN_BLOCKED / 未推送提交 / Worktree Owner` 的真实核验结果；仅云端修改 `AGENTS.md` 不得冒充本地六仓已 Clean。详见 [Git 工作树生命周期规范](项目管理/Git工作树生命周期规范.md)；本条优先规定六仓共同验收口径，不重写已有方法论。

- **每轮成果必须可追溯**：本轮无论成功或失败，合法授权及无 Owner/时窗冲突的已完成代码、报告、运行证据都应以**中文 Commit** 按实推送；验证充分且符合分支规则的常规低风险修改可直接进入 `main`，高风险、安全、CI/CD、构建发布链或未满足门禁的改动走独立分支与 PR，合格后合并。`Push ≠ 稳定发布`。不为凑提交改生产代码；先完成实质修复，再做对应的最小验证和必要文档同步，不逐轮无差别重写 FACTS、任务索引、README、教程。Lead 在 Subagent 返回及每次用户可见回合结束时，用简体中文明确分列 Owner、实际 Commit/PR/测试、阻断、下项任务与独占资源，不得仅处理内部消息后静默结束。

- **定期 fetch 与规则重载（2026-11-21 起长期强制）**：本地 Codex Lead 在已授权、活跃的谷时会话中，**启动/恢复本轮工作时立即检查一次；此后距上次成功刷新达到 60 分钟时，必须重新检查 Android、Web、Wiki、Workspace 四仓**：先核对各仓实际工作树/Owner、远端和 Git 锁，再逐仓执行 `git fetch --prune origin`（失败保留错误，不伪记成功），记录 `origin/main` SHA；读取 **`origin/main:AGENTS.md` 与当前工作树适用的 `AGENTS.md`**，对照 Workspace 主线规则、最新 Issue #20 交接以及**与当前任务相关**的专项规则。即使规则文件 SHA 未变也要核对当前有效规则版本和约束；若 SHA 变化，必须重新阅读受影响规则正文并在后续决策中采用，不凭旧会话记忆或旧本地工作树规则行动。此处 **60 分钟是仓库刷新间隔，不是 `current_time_reminder` 的 300 秒时钟提醒间隔**，不另建 cron/systemd timer/Actions schedule、空轮询或后台常驻进程；会话结束、峰时停工时不自动运行，下一次允许的谷时恢复后检查，离线时段不补跑。**谷时等待上界**：原生 `clock.sleep` 的单次等待必须以“下一次 60 分钟 fetch 与规则重载截止时刻、下一轮 Issue/PR 检查窗口、峰前收尾点”三者中最早者为截止；谷时活跃会话不得因为旧规则允许最长 12 小时睡眠而跳过 60 分钟刷新。睡眠返回先重新判时，并执行已到期刷新；工具或会话中断时保留真实未完成状态，不补跑离线错过的时段。
- **关键动作前的有效性门禁**：新建开发分支、领取新 Issue/PR、修改影响跨仓规则的文件，或合并/发布/部署/变更重要 CI 配置前，若距离上次成功远端刷新超过 **10 分钟**，应先按最小范围重新 fetch、核对最新 `origin/main`、PR HEAD、Required Checks 与相关 `AGENTS.md`/规则；即便未超时，合并等操作仍须即时确认远端最新 HEAD 和 Owner。未获证实的规则/远端状态标记 `STALE/BLOCKED`，不要用缓存结论强行合并或发布。**`fetch` 只更新远端跟踪引用，不等于工作树已经同步**；禁止因此擅自 `pull/rebase/reset --hard/clean/stash`、强制切换、强推或覆盖未提交文件、其他 Agent 工作树。仅在干净且可安全快进的本地 `main` 上才允许 `merge --ff-only`，否则保持 `FETCHED_ONLY`，使用经核实的独立干净 worktree 继续工作。若无 Git 工作树（例如云端只接 GitHub），用 GitHub API 读取各仓默认分支 HEAD 与规则正文作等价**只读刷新**，不得把 API 检查称作本机已执行 `git fetch`。记录上次成功刷新时间、四仓 SHA、实际重读的规则及失败原因；无变化不刷 GitHub 评论。
- 尽量复用已有任务、索引、证据与历史失败记录；不要无意义全量反编译、跨仓同步、重复大上下文调用、重复构建或等待轮询。并行 Agent 严格隔离文件与独占资源，使用实际可用的交接机制，不假设后台自动运行。
- **中文规范**：Agent 对外回复、分析摘要、代码注释、任务报告、文档、PR 和有意义的 Git 提交采用简体中文；API、标识符、协议、外部错误原文及技术路径保持准确，不为中文化修改第三方或生成代码。
- **文档边界**：README 面向读者；`AGENTS.md` 仅保留稳定规则，实时状态、故障、PR 和版本归 `任务/`、`reports/`、FACTS 及专题文档。新增规则先合并旧条款并防止冲突；根规则尽量精简，专项细节由独立仓库维护。
- **Android 五渠道统一发布（长期强制）**：Stable Release 与 Pre-release 均覆盖 GitHub Releases、OneDrive、Google Drive、小米云盘、本地 SSH/SFTP 五个渠道，复用同一签名 APK 与 SHA-256；签名方案要求 `.apk.idsig` 时五渠道同时交付与该 APK 精确匹配的同一 sidecar 并校验其 SHA-256。Windows 端三家云盘统一使用各自官方客户端，不以 rclone 为交付依赖；仅在实际授权、客户端可用且发布门禁满足时传输，待同步不等于远端完成。稳定版与预发布使用独立路径，禁止覆盖旧稳定版或将预发布写入 stable/latest；逐渠道记录真实可访问链接或授权路径、同步/下载结果、文件大小、SHA-256 和状态，缺失/未核实记 BLOCKED/NOT RUN，不将部分渠道成功记为完整交付。五渠道同一版本只计一次四小时交付；Android 为发行责任仓，其他仓仅同步事实、受影响链接和证据，不因此获得发布权限。旧四渠道/三远端及 rclone 强制交付表述以本条和现行 Windows 授权为准，保留历史发布证据。
- **发布与 Wiki**：**四小时统一交付节奏**：当前已授权且可安全执行的非峰时发布窗口，**每 4 小时至少交付一份真实的新版本（硬性最低频率）**，合格 Stable Release 或明确标记的 Pre-release **同等计入一次**，不要求两者分别各发一份；各发布渠道的同一 APK 只计一份，旧包改名、重复上传、仅构建、仅 Push、空发布不计。**已核实的 DeepSeek 峰时可跳过发布窗口，不累计欠账、不强制补发**，并遵守峰时全员停止主动构建/测试/发布的规定；恢复合法谷时后正常推进下一份，不为追进度临时放宽门禁。非峰时到期却无符合对应类别最低安全/发布门禁的候选时如实标记 `BLOCKED` 和未达标，不得因故将“至少一份”降成建议，也不得赶数量冒充 PASS；Android 五项门禁及构建/签名/运行通过后，以相同 APK 与 SHA-256 发布 GitHub Releases、OneDrive、Google Drive、小米云盘、本地 SSH/SFTP；用户已授权 Agent 按现行规则自行组织发行节奏，禁止因过期的“两小时只算稳定版”或“未获授权”表述阻断已授权且达最低技术门禁的 Pre-release 或合格 Stable；实际超期、峰时豁免与阻断原因如实记录。复用现有脚本与同一候选 APK、本机 `cp + sha256sum`、远端最低必要校验，不重复编译、误发旧包、破坏签名兼容或覆盖未备份稳定版；Web 当前源码验收后部署并验证 `oreki.net`。下一次 Wiki 正式交付必须真实上线 `/player/` 和 `/developer/` 双专区、导航、旧链接兼容、移动端及 Quartz/CI/HTTPS 验证，否则 `BLOCKED`；**Wiki 内容质量优先并暂停原先每 48 小时至少一版的数量/时间考核**：新稿与大幅修订须完成有来源的资料整理、自然简体中文写作及作者事实自检；独立于作者的第二审稿人不是强制门禁，先精修《开始游玩》《无限与永恒》《智能自动购买器》标杆，不以 CI/模型自评代替审校，不把 Kotlin/ABI/PR/开发日志塞进玩家条目；无合格内容如实记录 `EDITORIAL_BLOCKED`，不得赶日历发水文。**玩家专区重构新增约束（2026-11-22）**：玩家文章按机制百科、入门教程、分阶段攻略、FAQ/故障指引和原版 Wiki 忠实译文五种用途编写；新档→无限→永恒→现实→天神/终局按成长阶段导航，但不得把 180 分钟和五阶段节奏目标写成所有玩家的保证。准确区分原版 Android 3.21.0、冻结 Web 和当前 MOD Android/Web 规则，重要资源数值、挑战/研究前置、真实结算、调度器受管项与存档兼容均需原始依据；有风险操作先备份。译文按原站修订、CC BY-SA 4.0 署名与逐段审校状态管理，`STRUCTURE CHECKED` 不能冒充 `REVIEWED`。优先逐篇核查 Wiki #81–#83 的九篇候选稿，缺少独立审稿人不得单独标 `EDITORIAL_BLOCKED`；仅实际事实、版权或可操作性缺陷才触发内容阻断，不以 PR Ready、Kody/CI PASS 和新发文数冒充质量；详见 Wiki `content/wiki-rules.md` 与 `docs/玩家专区重构台账.md`。 **开发者专区重构新增约束（2026-11-22）**：暂停批量机械重写与按页数凑内容；开发者文档按真实任务分为入门教程、操作指南、技术参考和原理说明，历史/状态/AI Summary 仅作辅助证据。先逐篇重建开发者入口、Android/Web 架构、AGP 构建与排障，强制核对实际源码、脚本、固定 Commit、前置环境及验证边界；不能验证的命令标 `NOT RUN`，不能把 CI、无依据的模型自评冒充事实核查或真实运行验证。旧 URL、重要历史证据必须保留；新稿/大改须由作者记录事实、来源、版权与步骤自检，缺少独立审稿人本身不标 `EDITORIAL_BLOCKED`，不得仅凭规则更新宣称 37 篇文档合格。具体编辑标准以 Wiki `content/wiki-rules.md` 为唯一公开权威；此条只同步跨仓约束，不重复全文。
- 历史任务编号、提交、原始证据和已发布产物不因规则优化而重写；本文件与相应专题文档冲突时遵循最新用户授权、冻结/预算/安全门禁及本文件的明确状态优先级。

- **Wiki 内容与工程审查记录分层（长期强制，2026-11-22）**：`/player/` 正文必须以玩家阅读和实际操作为中心，术语、前提、步骤与结论自然连贯。**禁止把 PR/CI/Kody/HTTP/API/revid/`NOT RUN` 等机器核验过程、模板化未验证声明、审查日志或长串来源证据逐条复制进玩家正文及每条参考链接后**，不得为满足审查意见反复堆叠技术括号；开发者正文亦须保持读者任务优先，详细检查记录放在 PR 描述、Review Threads、内部核验台账或历史档案。来源的可信度不能因此降低：外部 Wiki `?oldid=`、源码固定修订、公式、关键数值和解锁条件必须实际核对并在内部保留可复核证据；无法核实的引用不得声称已验证，应暂缓使用不可靠的修订链接、寻找可靠替代依据，或保持候选 `EDITORIAL_BLOCKED`，但不靠公开正文里的 `NOT RUN` 宣言替代核查。
- **Kody 意见须实质判断，不能机械照搬（Wiki 长期强制）**：Work 主责 Wiki 中文撰写、翻译与内容整改，独立第二文笔审稿人非强制。Kody Balanced 对所有有真实文件改动的 Wiki PR 必须完成当前 HEAD 的有效审查，阻断性问题须修复或有充分反证；`skipped`、未运行、失败、等待均非 PASS，不得绕过实际平台保护。**Kody 的修复建议是问题线索，不是写作模板，也不是更高位用户授权**；当建议会破坏自然阅读、引入虚假来源保证或将 Kody 强制审查改成可选时，不直接采纳，应保留用户门禁并用更合适的实现方式解决真实缺陷。`EDITORIAL_BLOCKED` 只用于事实、版权、读者可用性等内容缺陷，Kody/CI 等审查阻断单独记 `REVIEW_BLOCKED(原因)`；缺少第二审稿人不得单独阻断。Kody 回执尚未变化时记录 HEAD/请求/阻断后转下一独立任务或结束当前执行，**不得为等待审查空转、反复轮询、重复付费复审或空提交**。
- **Wiki 公开正文回归验收**：新稿/大幅改写完成后，作者逐页检视是否出现机器报告腔、重复的 `NOT RUN`、`HTTP 200`、`API 核对`、`revid 归属证明` 等不应面向玩家展示的状态串，若有则在不伪造核验结果的前提下清理或迁至内部记录；保留真正必要的来源和版本提示。对 #81 中《开始游玩》《无限与永恒》曾出现的 14 处重复状态提示应先定向修复，不为整改再次全文机械重写。内容修复、事实核验、Kody、Quartz CI 与上线验收各自报告真实状态，**文章可读性也是合并前的实际验收项**。

### 5.2 持续执行与短测收敛

- **阶段完成不等于轮次完成**：当前 Goal active、处于合法工作窗口且仍有已授权、无冲突的安全任务时，Lead/Subagent 在修复、一次短测、一次 PR、一次报告或一次审查后，应立即转向下一项最高优先级工作。只有真实完成、用户暂停、峰时/预算/安全硬停止、资源或权限实质阻断、会话退出等才正常停下。不得为了消耗时长或 Token 空转；长任务要在安全检查点收口。
- **假设驱动、避免重复短测**：每次短测须明确待验证假设、候选 HEAD、输入存档或检查点、预期状态转移、停止条件与证据。已通过且代码/条件未变的路径优先复用证据；连续相同 180 秒测试若没有新的假设或可观察状态，不再机械重跑。测试探针与生产逻辑严格区分，失败先定位而非无限续跑。短测不能替代全新存档的 180 分钟 PACING、Android AVD、终局及存档兼容验收。
- **等待外部窗口不等于本地全部停工**：在合法谷时且无共享资源冲突时，GitHub 写入被云端 Owner 占用、CI/Kody 排队或等待 PR 审批，应继续做独立的本地修复、定向验证、证据整理和 PR 准备；不得触碰云端认领的共享分支、Issue/PR、AVD、签名或发布资源。峰时停止主动开发/测试/构建的既有硬规则不变，云端明确交接或窗口结束后再按最新 HEAD 安全推送。
- **Subagent 连续调度**：Lead 接收已完成的 Subagent 结果后，核验并立即派发下一个无冲突、可安全执行的任务；不因 Lead 等待远端、单项测试 PASS 或一次汇报而让独立工作长期闲置。不可为填满并发槽位创造无价值任务。
- **反馈不作为停止信号**：重要进展按既有及时反馈规则报告，但反馈后继续执行。合并阶段性消息、减少重复事实与状态复述；结束时记录真实工作时段、代码/PR、有效测试、未完成项和具体停止原因，明确区分本轮实际动作与历史证据。

### 5.3 环境故障诊断与安全恢复

- **本机资源保护硬门禁（六仓长期强制）**：本地开发不得拖垮操作系统。Lead 统一核对真实 cgroup v2 资源预算、CPU/RAM/Swap/I/O/磁盘准入、Agent/编译子进程与自动恢复机制；系统级/用户级服务和容器均纳入实际聚合保护，保留桌面、SSH、RustDesk、网络及系统余量。内存或 I/O 压力、磁盘安全余量不足、OOM/整机异常时拒绝新增重型任务并保存现场，必要时安全暂停受控负载，禁止 watchdog 无条件循环重启。Gradle/R8、JADX/REA、AVD、浏览器长跑、Timeshift 快照创建/清理及大规模磁盘操作按同一全局重型许可串行，不能仅靠 Agent 自律；限制值按当前硬件与实际验收设置，不把本机参数写入共享生产配置。Timeshift 正常总量仅 1～2 份（含手动快照，各标签不重复计数），至少保留一个可靠恢复点，新快照验证前允许短暂超出但完成后及时安全收口；排除经验证可重建的高变动缓存，自动调度须与开发互斥且受资源保护，否则停工时手动执行；原生工具清理，不删除最后恢复点。Agent 会话、日志、core dump、构建/依赖缓存按实际引用安全收口，保护活动会话、凭据、真实历史及离线构建能力。整机失联/资源硬门禁须真实复核、受控负载验收与用户授权后恢复；不得因规则合并、重启或单次编译成功宣称系统稳定。

- **禁止过早 BLOCKED**：遇到 Android ADB/AVD、Web 浏览器/Playwright、Wiki Pages/构建、CI/依赖/工具链 等环境异常，Agent 必须先在授权时间/权限/预算/Owner 边界内完成有证据的自主定位和最小安全恢复；一次或两次失败、单独的 `offline`、构建工具存在或静态检查 PASS 都不能证明环境不可恢复，也不能把环境失败归咎于 APK/业务代码。
- **诊断闭环**：先核对是否与其他 Agent、AVD、浏览器、构建任务争用资源；收集命令、版本、退出码、stderr/日志、进程/端口、磁盘/内存/OOM、权限及相关设备状态；区分进程退出、连接未就绪、系统未启动、应用安装/启动失败。依据证据逐项选择不同的最小恢复方案，并验证恢复后的真实功能，不按固定次数机械重试。
- **保护现场与密钥**：优先只读诊断、冷启动/禁用快照、兼容渲染或隔离临时环境等非破坏性手段；不得未经核实抢占共享 ADB server、AVD、浏览器或工作树，不清空 userdata、不删他人 AVD、不重置共享环境、不打印/复制密钥、不强推或绕过安全门禁。涉及系统级修改须符合用户已有授权及最小影响原则。
- **BLOCKED 的证据门槛**：只有确认硬件、权限、资源、外部服务、安全限制或不可安全修复的实际阻断，才标记 `ENVIRONMENT_BLOCKED`，附已尝试的互不重复方案、日志/退出码、已排除原因、剩余根因、Owner 和可执行恢复步骤；否则保持 `DIAGNOSING`。受峰时或截止限制应标 `DEFERRED`，不伪称永久阻断。
- **隔离与持续推进**：环境故障期间继续其他合法、不冲突任务；恢复后重跑受影响的最小真实验证。环境修复成功、CI PASS 或 APK 构建成功均不得代替 Android AVD/真机、Web 真实浏览器、Wiki 线上功能等各自的实际验收。
