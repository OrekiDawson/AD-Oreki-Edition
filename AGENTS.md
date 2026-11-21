# 跨仓管理与 Agent 调度 · Agent 工作规则

> 本文件为跨仓常驻规则，不记录某轮正在执行的固定状态。当前 Goal、暂停/恢复、PR、预算与发布以用户最新授权、任务台账和实际平台证据为准；历史交接不是复工授权。
>
> 本文优先于旧轮次说明、旧版 AGENTS 快照和交接文件中的冲突措辞。详细事实按需查阅源码与专题文档；[优化前规则原文](文档资料/项目管理/历史规则/历史全局规则-2026-11-17.md) 仅供历史追溯，**不会自动继承为当前指令**。

## 1. 先确认权限、预算与运行状态

- **授权与停工**：最新用户暂停指令优先；已授权的正常开发、Push/交付不因过期的“未获授权”措辞机械停止，但必须遵守预算、质量和平台门禁。单独文档授权不扩展至 AVD、付费审查、自动发布或其他 Goal；新收费或超范围动作必须有授权。
- **付费硬门禁**：累计支出达周期预算 **80%** 时报告并压缩非关键调用；达 **100%** 或下一批调用可能超预算立即停止新增收费任务。DeepSeek 实际可用余额 **低于 ¥10** 时全员暂停；余额未知、凭据撤销或无预算时默认不产生付费调用。不得自行充值、重建密钥、切换账号/Provider 绕开限制。
- **费用归因**：区分 DeepSeek Harness **账号登录态**、API Key 与 Kodus BYOK；依据真实账单记录金额、调用与有效修复，不把某个 Key 的全部费用武断归给 Kody。规则文件不是云端扣费上限，云端 Provider/订阅/自动审查需在平台侧独立停用。
- **费用与时间窗**：本地 Codex 峰谷规则见 §2 的最新授权窗口（UTC+8 工作日 09:00–12:00、14:00–18:00 为峰时）；费率、工作日调休与最新用户授权仍需实时核验，不将峰谷规则误当为模型 Provider 的实际硬限流。未完成的 Goal 如实保持暂停或阻塞状态，不伪记 complete。

## 2. 质量与 GitHub 合并门禁

- 先读相关源码/配置/事实，按风险做**最小必要修改与验证**。构建成功、CI 绿色、截图、模型自评都不能代替真实游戏/功能验收；未运行写 `NOT RUN`，失败写 `FAIL`，受阻写 `BLOCKED`，仅有证据才写 `PASS`。文档单改不机械做游戏长跑。
- 使用受保护分支、PR、Required Checks、签名/发布审批。不得强推、关闭 Ruleset、跳过 CI/人工审批或伪造验证。真实 Critical/P0/P1、阻塞性 Medium 必须修复或证据充分地判定误报；非阻塞意见记录合理处置。
- **按风险分级审查**：依据实际 Diff 与影响范围判定。A 类为文档/非行为变更，快速检查事实、链接、版权、规范和敏感信息，不跑无关构建或游戏长跑；B 类为 CI、Actions、审查触发器、配额、构建与发布工具，定向检查并发、幂等、权限、状态一致性、边界、失败恢复和回滚，不得因未改游戏代码而视为低风险；C 类为 Kotlin/JS 业务、存档、结算、挑战、阶段门禁和自动购买器，执行完整风险审查及最小必要真实运行验证。混合 PR 采用最高等级，但按文件分配审查重点。
- **审查读取与收口**：合并前检查最新 HEAD、完整 Diff、普通评论、Reviews、Review Threads、审查配置版本与 Required Checks。相同 HEAD 且同一适用审查范围已有有效结果时不重复主动请求；集中修复并完成定向测试后统一复审。Review Thread 只能因真实修复或充分反证解决。Critical/P0/P1、阻塞性 Medium 和需解决线程归零，适用检查与定向验证通过，且权限和分支保护允许时才推进合并。Kody 无可用 Provider 出现 `Skipped` / `BYOK Configuration Required` 表示 **KODY NOT RUN**，不是 PASS；不因缺密钥自行重接 Provider，也不制造空 Commit 或重复触发收费审查。
- **规则变更 PR 优先收口（长期强制）**：本地 Codex Lead 每次开始谷时 Issue/PR 批次、接收新的审查结果或准备认领普通 PR 时，**优先核对并实际推进当前四仓未关闭的规范/规则 PR**，包括 `AGENTS.md`、适用的 `DELIVERY_RULES`、跨仓策略、审查/预算/权限/调度规则、构建与发布门禁及其必要引用。优先顺序为：**真实 P0/P1、安全/数据损坏及用户暂停或预算硬限制 > 影响当前工作合法性和安全性的规则 PR > 其他规则 PR > 普通功能 PR 与非阻断技术债**；不得将仅含 Changelog 的 PR 冒充规则变更。先读最新 `origin/main`、Workspace Issue #20 的 Owner/HEAD/交接和各 PR 的 Diff、CI、Review Threads，避免重复认领与覆盖；对无冲突且在授权范围内的规则 PR，执行 `TRIAGE → ACT → VERIFY → PERSIST`：确认规则冲突、修复可信审查意见、运行文档/CI 最小必要检查、推进合格 Draft、核实 Required Checks/审批后合并，或标记具体 `REVIEW_BLOCKED / CI_BLOCKED / CONFLICT / SUPERSEDED` 及下一动作。**优先处理不等于无审查自动合并**：不得绕过 Ruleset、未经授权触发收费 Kody、将 skipped 当 PASS，或为刷进度重复评论。规则 PR 合并后应即时刷新相关仓库 `origin/main` 并重读已生效规则，通知受影响的 Lead/Subagent 按新规则继续；未合并的新规则不得提前宣称生效。云端执行窗口仍按默认只读和明确交接规则避免并发；单个规则 PR 受阻时继续处理无冲突的下一项，不能让全部开发停摆。
- **该送审的 PR 不得长期 Draft（用户 2026-11-21 最新授权，强制）**：`Draft` 仅用于真实 WIP、尚无可审查独立 Diff、已确认存在必须先排除的内容/安全问题、明确禁止合并的历史证据 PR 或未解决的严重分支冲突；**完成独立修改、说明清楚且具备可审查内容时，必须及时标记 `Ready for review` 并推进审查，不能仅因为 CI 仍在运行或担心 Kody 费用而无限 Draft**。Ready 表示可以被审查，**不等于 CI/审查/游戏验收通过，更不等于批准合并**。Lead 每次收到子任务、CI/审查结果及用户可见回合收口时，检查 Android/Web/Wiki/Workspace 全部开放 PR；已有真实冲突或证据不全者保留 Draft 并登记 `Owner / 最新 HEAD / CI / Review / 阻断 / 下一动作` 至 [Workspace Issue #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20)，而不是把 Draft 当收费开关。**Kody 付费审查是独立门禁**：先核实 Ready 事件的自动触发行为、最新用户授权、Provider、Balanced、每日限额与余额，不为送审额外重复 `@kody start-review`，无授权不得擅自开启收费审查；可送审但平台付费触发不可安全隔离时，明确记录 `REVIEW_BLOCKED` 的实际原因并请求必要授权，不得谎称审查已经运行。PR 如为 `BLOCKED / SUPERSEDED / STACKED` 应按证据单独处理、交接或安全关闭；禁止用“PR 已建”“CI PASS”“Ready”“Draft”代替真正的审查或合并，也不刷重复评论和空提交。
- **云端 Issue/PR 自主收口（用户 2026-11-21 最新授权）**：已启用的 ChatGPT 云端自动化负责 Android/Web/Wiki/Workspace 的跨仓 Issues 与 PR，在 `Asia/Taipei` 每天 07:00、12:00、18:00 启动；绝对截止分别为 08:50、13:50、19:50（本轮最多 110 分钟，延迟启动不顺延，至少提前 5 分钟留给收口）。每轮执行 `INTAKE → TRIAGE → ACT → VERIFY → PERSIST`，重复处理当前授权范围内的多个安全可执行项，主动修复明确小问题、提交中文 Commit、回应及处理真实 Review Threads、推进适用审查、按最新 HEAD 的 Required Checks/审批和功能证据合并合格 PR；已被主线覆盖的历史 Draft 先核对独有内容，再说明替代关系并安全关闭。持续维护 [工作区 Issue #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20) 的 Owner、HEAD、CI、Review、阻断与下一动作，状态不变不刷重复评论；多个独立任务可以顺序收口，不因一个 PR 完成就停止。**不新建开发 `/goal` 或 R 编号，不争抢本机 Twinny 正在开发的分支、AVD 和签名，不自动发布游戏或 Wiki。** 任何 Kody 付费审查须先确认授权/Provider/Balanced/余额和限额；所有官方确认 Skipped 不计项目配额，未知为 `REVIEW_BLOCKED`，同 HEAD/配置不重复付费；不绕 CI/Ruleset、不强推、不以旧 APK/旧运行 PASS 替代新候选。达到截止或预算限制立即安全收口，**110 分钟为 Agent 指令而非平台原生硬超时保证**，以实际运行记录为准。本地每 30 分钟 systemd Issue/PR 巡检不作为正式调度器，如已安装应停用；本机 Codex 另遵循下述**会话内原生时间循环**，不接管云端固定三次调度。过时 Workspace #21 云端 GitHub Actions cron 方案保持关闭、不恢复。
- **本地 Codex 原生时间机制（用户 2026-11-21 授权）**：仅在当前已授权且持续运行的 Codex 会话中启用 `current_time_reminder`（建议 `reminder_interval_seconds = 300`、`clock_source = "system"`、`delivery_mode = "after_user_or_tool_output"`、`sleep_tool = true`）和原生 `clock.sleep`；先确认本机 Codex 版本、`~/.codex/config.toml`、时钟读取与睡眠工具实际可用。提醒内容是 **UTC 时间上下文**，转换为 Asia/Shanghai（UTC+8）判断峰谷；提醒**不独立唤醒结束/闲置的会话**，只有活跃回合内调用可被新用户输入打断的 `clock.sleep` 才能等待下一窗口。进程退出、会话结束、设备休眠或工具缺失时不宣称继续后台巡检；配置需重启生效则报告 `BLOCKED`，**禁止**用 cron、systemd timer、at、GitHub Actions schedule、ChatGPT 自动化、shell sleep 或另建后台守护进程补位。不得新开 `/goal`、更改 R 编号或重置现有开发进度。
- **本地峰谷判断与频率（强制）**：本机 Codex 以 `current_time_reminder` 提供的 UTC 时间换算 UTC+8，并用 Android/Web 两仓已验证的 `scripts/deepseek_pricing.py` 与现行授权判断峰谷：普通周一至周五的峰时采用左闭右开 **[09:00,12:00)、[14:00,18:00)**，12:00、18:00 是谷时；周末、法定节假日与该脚本标记的**调休补班日**均按谷时。信息缺失时不可猜测为谷时或发起付费请求。**峰时全员停止主动开发、修改、构建、测试、Git/CI/CD 与新付费审查**，仅可安全收尾、保存证据或执行用户最新明确的例外；08:50、13:50 开始峰前收尾。**谷时每个自然小时，活跃的本地 Codex 会话必须主动发起最多一轮真实 Issues/PR 收口**，无可安全执行项则记录明确阻断，不能仅靠巡检和总结冒充处理。离线不补跑，同小时不重复启动；每次收到时间提醒、`clock.sleep` 返回、用户新输入或长操作结束时重新判时，以原生 `clock.sleep` 等待下一个合法窗口，不设后台守护或系统定时器。
- **本地 Codex 必须处理 Issues/PR（INTAKE → TRIAGE → ACT → VERIFY → PERSIST）**：先读取 [Workspace Issue #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20) 的 Owner、PR/Issue 编号、HEAD SHA、CI、Review 与最新交接，再检查 Android/Web/Wiki/Workspace 四仓开放 Issue、Draft/Ready PR、真实 CI 失败及 Kody High/Review Threads；优先本机 AGP/AVD/存档/Playwright 与云端无法完成的独立事项。**有合法授权、无冲突、可安全执行的工作时，不得止步于列表/分析/计划**，须主动完成可执行的修复、分支与 PR、定向验证、审查线程回复及实质修复后解决、推进 Ready/合并满足真实门禁的 PR、关闭确认被替代且无独有内容的历史 Issue/PR，并逐项回读最新状态。云端仍于 UTC+8 **07:00–08:50、12:00–13:50、18:00–19:50** 运行，期间对**共享 GitHub Issue/PR 默认只读**，仅可执行不写共享目标的本地独立工作；除非 Issue #20 有明确的具体任务/HEAD 交接且核实无并发，不能写入。其余谷时每次写 GitHub 前也须先核对并在 #20 留下 Owner、HEAD、操作范围的有效认领；有竞态或归属不明则只读并安全退出。不得争抢分支/工作树/AVD/签名或重复付费审查。按最新 Ruleset/Required Checks、真实审查、预算、五项游戏验收执行；付费授权未知标记 `REVIEW_BLOCKED` 而非偷触发，`Skipped` 不等于 PASS。每小时本地持久化本轮标识、真实动作、证据、阻断与下一步，Issue #20 只在有实质变化时增量同步；不可空 Commit、刷评论、擅建 `/goal` 或 R 编号。
- **PR 原子化**：一个 PR 只处理一个独立且可审查的目标；约 400 行有效改动为软建议，超过约 800 行须评估拆分，不机械拆开必要的原子改动。禁止巨型混合 PR、强推、覆盖他人修改、绕过 CI/Ruleset 或重复付费审查。
- **证据与命名**：连续测试存档、长日志、截图和大量构建输出独立归档，保留可追溯索引及必要 SHA-256，源码 PR 仅保留摘要、关键复现样本，禁止删除唯一证据。所有项目人工维护文件、目录优先准确简体中文；技术必需的源代码、`AGENTS.md`、`.github/`、构建配置、协议及工具名保持兼容，迁移后验证引用与 CI。
- **Kody 与额度**：Kody 仅限 Balanced，严禁 Heavy；授权、Provider 或云端审查配置暂停、未知或不确定时，禁止主动触发付费审查或重新连接付费 Provider；按实时授权、Provider、云端配置及费用状态执行。Android/Web 在 UTC+8 自然日共享最多 100 次主动审查请求（80 次预警，无单仓 50 次硬上限）；按原始 `@kody start-review` 评论唯一 ID 去重，避免同 Head SHA/配置重复审查。**Wiki Kody 独立统计，不消耗 Android/Web 这 100 次**，但不意味着无限、免费或自动授权。`Skipped` / `KODY NOT RUN` 不是 PASS；通用审查标准归 Kodus Global Rules，仓库执行规则归 `AGENTS.md`。
- **Wiki 必须由 Agent 手动发起 Kody（2026-11-21 长期授权）**：Wiki 仓库当前**没有配置 PR 自动发起 Kody 审查**；自动 `Kody Code Review: skipped` 仅说明自动入口没有执行，不能作为有效审查或忽略此 PR 的理由。每次跨仓 PR 收口，负责 Wiki 的 Agent 必须检查所有可审查 Wiki PR 在目标分支上的真实 Diff 与最新 HEAD：**有文件变更（`changed_files > 0`）且该 HEAD/审查配置没有正在执行或已完成的 Kody 有效审查时，主动按仓库规则在 PR 顶层发出一次 `@kody start-review` 并核对 Bot 回执**；如已真实发起则避免重复，若实际 skipped/失败则查明原因并记 `REVIEW_BLOCKED`，继续推动处理，不得静默搁置。**无文件变更（`changed_files = 0`）** 是允许不发 Kody 的常规例外，记录 `NO_FILE_CHANGES / SKIPPED`；不得用自动 Check skipped、只改文档、Draft/Ready 状态或旧 SHA 审查代替此判定。仅在最新用户授权、Kody Balanced/Provider、Wiki 独立限额、预算和安全门禁允许时发起，余额/收费授权未知不得盲目重复收费请求；审查结果、Review Threads、Required Checks 与合并权相互独立。详细执行以 [Wiki AGENTS.md](https://github.com/OrekiDawson/AD-Oreki-Wiki/blob/main/AGENTS.md) 与 [Workspace Issue #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20) 的最新记录为准。
- **Kody 跳过一律不计额度**：所有 Kody 已确认 `skipped` 的审查均不计入项目主动审查额度。触发前跳过不占位；已预占或已发 `@kody start-review` 而 Kody 官方 Check Run 最终确认为 `skipped` 的，按仓库、PR、HEAD 与 Kody Check Run 证据幂等退额；Android/Web 共享 100 次池与 Wiki 独立统计均遵守。未完成审查可临时预占防并发超额；真正完成的审查（即使无问题）仍计数。只有 GitHub Actions 的 `skipped`、缺失回执或不明状态不足以认定 Kody 已跳过，不得擅自退额或把 `SKIPPED` 写为审查 PASS。Kody 平台实际收费另行遵循其规则。
- **替代合并门禁**：业务 PR 的合并依据改为 ① GitHub Required Checks、Ruleset、审批与分支保护全部通过；② 全部需解决 Review Threads 归零，普通评论逐条给出结论；③ 变更范围对应的真实运行验证（Android AVD/真机或 Web Playwright；未运行记 `NOT RUN`）；④ 高风险改动（游戏资源/进度真实性、阶段与页面门禁、挑战结算、存档、自动购买器、Kotlin/ABI、构建/发布链）完成独立定向复核并记录结论。替代门禁不放宽真实 P0/P1、不可破坏约束和既有平台保护。
- **生效门禁**：依照各仓实际生效的 GitHub Ruleset、Required Checks、审批和替代审查门禁执行；未合并的规则提议不能提前生效。Kody 未运行如实记录，既不得绕过实际硬门禁，也不得将过期过渡期描述当永久禁令。
- Issues/PR 可由用户明确授权的**当前开发会话（包括下述本地 Codex 原生时间循环）或上述云端定时任务**主动处理；除此之外不启用其他无人值守 Agent、超时续跑、空轮询或未经批准的收费审查。

## 3. 项目技术边界

- 该仓只维护跨项目规范、任务交接、事实索引及工作树映射；Android/Web 各自独立仓库，Pages 是部署副本，frame-observer 是设备观测工具，不改成 Submodule。
- **仓库范围**：Android/Web 游戏开发优先；Wiki 双专区、跨仓规则与配额隔离、Pages 发布和本轮明确授权的工具任务按各自范围开展。工作区仅管理规范、事实、交接和工作树映射，各源码仓独立，Pages 保持部署副本，不自动扩展到其他仓库。
- **核心目标**：Android/Web 可见行为一致，游戏真实、合法、可玩，真实新档 ≤180 分钟通关并保留手动趣味；减少无意义等待和切页。不得伪造资源、购买、进度、成就、解锁、存档、挑战/终局结算、测试或发布证据。
- **五阶段体验**：0～30 分钟快速成长；30～75 分钟无限与永恒；75～130 分钟现实及主要天神；130～165 分钟后期挑战与 Pelle；165～180 分钟最终突破及真实结算。每阶段必须有合法内容和真实推进。边界 ±5 分钟是审查容差，首次 Reality 早于 70 分钟触发 `PACING FAIL` 审查，绝非运行时定时解锁条件。
- **独立验收**：`GAMEPLAY LEGALITY`、`PACING`、`ENDGAME`、`POST-ENDGAME STABILITY`、`SAVE COMPATIBILITY` 分别使用 `PASS / FAIL / BLOCKED / NOT RUN`；CI、构建、历史候选或旧 APK 的 PASS 不得替代当前真实验证。证实 `PACING FAIL`（至少 P1）立即保留证据、停止该候选无效长跑及稳定版晋升，先定向修复。
- **玩法与存档**：双端移除独立 STD/IAP 商店、支付、商店/广告数值加成和时间跳，保留合法游戏内升级、原版历史购买字段；各平台完成原版→MOD→原版存档双向实测，跨 Android/Web 载体不能未经验证宣称互通。MOD 调度器管理受管自动购买器，间隔 1～60 秒、默认 10 秒，手动改配置后下一个 tick 恢复权威配置；原版内部节拍独立。
- **风险优先级**：P0 为崩溃、无法启动、非法阶段解锁、存档损坏、核心失效或伪造；P1 为 PACING/终局瓶颈、自动化失效、严重 GUI 延迟与重要跨端差异；P2 为非阻断体验优化及一般工具链整理（不含现行交付规则明确列为一级架构主线的工程迁移）。优先 AVD/Playwright 真实复现、根因分析与最小修复。
- **Lead 调度**：仅在实际授权轮次内管理动态任务队列，文件派工与汇报、及时核验子任务结果、独占 AVD/构建、PR 审查与收口；Subagent 使用独立工作树和明确文件归属。有合适并行任务时及时派发，无任务时允许空闲；不空轮询、不重复派遣、不因 Subagent 结束误判 Goal 完成。
- **多 Agent 协作**：Lead 动态派发已授权、可执行且无文件冲突的任务，文件派单与汇报，及时核实 Subagent 结果并决策；独立工作树和明确文件归属。AVD、签名、最终 Release 构建及部署独占；无有价值任务时正常空闲，不空唤醒、不造占位任务，Subagent 完成不等于 Goal 完成。Lead 及时用简体中文反馈实际进展。
- 长跑/CI 用独立 Runner 和可恢复日志；禁止 shell `sleep 585`、长时间阻塞、连续空轮询；**本地 Codex 会话内原生 `clock.sleep` 等待下一谷时巡检窗口属于 §2 明确授权的例外**，不可用 shell 轮询、常驻守护进程或系统调度器替代；会话结束即停止。AVD 与签名资源串行/独占；`/tmp` 空间不足先查文件系统及 inode，不清空其他进程文件。
- 任务细节参见 [项目管理/Agent调度规范.md](项目管理/Agent调度规范.md)、[.agent-runtime/MULTI_AGENT_RULES.md](.agent-runtime/MULTI_AGENT_RULES.md)、[FACTS.md](FACTS.md)；这些文件的旧状态/停止规则与本文件冲突时以本文件为准。

## 4. 工作方式与文档卫生

- **定期 fetch 与规则重载（2026-11-21 起长期强制）**：本地 Codex Lead 在已授权、活跃的谷时会话中，**启动/恢复本轮工作时立即检查一次；此后距上次成功刷新达到 60 分钟时，必须重新检查 Android、Web、Wiki、Workspace 四仓**：先核对各仓实际工作树/Owner、远端和 Git 锁，再逐仓执行 `git fetch --prune origin`（失败保留错误，不伪记成功），记录 `origin/main` SHA；读取 **`origin/main:AGENTS.md` 与当前工作树适用的 `AGENTS.md`**，对照 Workspace 主线规则、最新 Issue #20 交接以及**与当前任务相关**的专项规则。即使规则文件 SHA 未变也要核对当前有效规则版本和约束；若 SHA 变化，必须重新阅读受影响规则正文并在后续决策中采用，不凭旧会话记忆或旧本地工作树规则行动。此处 **60 分钟是仓库刷新间隔，不是 `current_time_reminder` 的 300 秒时钟提醒间隔**，不另建 cron/systemd timer/Actions schedule、空轮询或后台常驻进程；会话结束、峰时停工时不自动运行，下一次允许的谷时恢复后检查，离线时段不补跑。**谷时等待上界**：原生 `clock.sleep` 的单次等待必须以“下一次 60 分钟 fetch 与规则重载截止时刻、下一轮 Issue/PR 检查窗口、峰前收尾点”三者中最早者为截止；谷时活跃会话不得因为旧规则允许最长 12 小时睡眠而跳过 60 分钟刷新。睡眠返回先重新判时，并执行已到期刷新；工具或会话中断时保留真实未完成状态，不补跑离线错过的时段。
- **关键动作前的有效性门禁**：新建开发分支、领取新 Issue/PR、修改影响跨仓规则的文件，或合并/发布/部署/变更重要 CI 配置前，若距离上次成功远端刷新超过 **10 分钟**，应先按最小范围重新 fetch、核对最新 `origin/main`、PR HEAD、Required Checks 与相关 `AGENTS.md`/规则；即便未超时，合并等操作仍须即时确认远端最新 HEAD 和 Owner。未获证实的规则/远端状态标记 `STALE/BLOCKED`，不要用缓存结论强行合并或发布。**`fetch` 只更新远端跟踪引用，不等于工作树已经同步**；禁止因此擅自 `pull/rebase/reset --hard/clean/stash`、强制切换、强推或覆盖未提交文件、其他 Agent 工作树。仅在干净且可安全快进的本地 `main` 上才允许 `merge --ff-only`，否则保持 `FETCHED_ONLY`，使用经核实的独立干净 worktree 继续工作。若无 Git 工作树（例如云端只接 GitHub），用 GitHub API 读取各仓默认分支 HEAD 与规则正文作等价**只读刷新**，不得把 API 检查称作本机已执行 `git fetch`。记录上次成功刷新时间、四仓 SHA、实际重读的规则及失败原因；无变化不刷 GitHub 评论。
- 尽量复用已有任务、索引、证据与历史失败记录；不要无意义全量反编译、跨仓同步、重复大上下文调用、重复构建或等待轮询。并行 Agent 严格隔离文件与独占资源，使用实际可用的交接机制，不假设后台自动运行。
- **中文规范**：Agent 对外回复、分析摘要、代码注释、任务报告、文档、PR 和有意义的 Git 提交采用简体中文；API、标识符、协议、外部错误原文及技术路径保持准确，不为中文化修改第三方或生成代码。
- **文档边界**：README 面向读者；`AGENTS.md` 仅保留稳定规则，实时状态、故障、PR 和版本归 `tasks/`、`reports/`、FACTS 及专题文档。新增规则先合并旧条款并防止冲突；根规则尽量精简，专项细节由独立仓库维护。
- **发布与 Wiki**：合格稳定版每两小时至少一次为节奏目标，不得降低质量门禁；Android 五项门禁及构建/签名/运行通过后，以相同 APK 与 SHA-256 发布 GitHub Releases、OneDrive、Google Drive、本地 SSH/SFTP；Web 当前源码验收后部署并验证 `oreki.net`。下一次 Wiki 正式交付必须真实上线 `/player/` 和 `/developer/` 双专区、导航、旧链接兼容、移动端及 Quartz/CI/HTTPS 验证，否则 `BLOCKED`；Wiki 每 48 小时有价值内容交付目标不能用水文凑数。
- 历史任务编号、提交、原始证据和已发布产物不因规则优化而重写；本文件与相应专题文档冲突时遵循最新用户授权、冻结/预算/安全门禁及本文件的明确状态优先级。

## 5. 任务编号唯一分配权

- ChatGPT 是所有项目任务编号的唯一分配者。
- Lead 只能使用 ChatGPT 已明确分配的编号；Subagent 继承当前编号；Codex、DeepSeek、其他开发 Agent、调度器和 GitHub Actions 不得自行创建、推算、递增或生成编号。
- 新任务只用单层 `R整数`；禁止 `R122-01`、`R122.1`、`R122-A` 等子编号。用户说继续时沿用当前编号，中途新增需求默认纳入当前任务。
- **Goal 入口**：新一轮开发的首条 Prompt 必须严格使用 ChatGPT 按用户最新要求提供的完整 `/goal` 字面前缀，原文不得缩写、变更或自行推断；包含个人本地安装包路径的具体模板仅随当轮授权输入或受控本地任务记录提供，不在公开长期规则中重复写死。中途续做、补充、纠错和暂停恢复不得重新 `/goal`、改编号或重置计时。超长目标应使用经验证的官方 Goal 文件引用机制或自定义实现，不静默截断，也不假定本机已解除 4000 字符限制。
- 历史 `R121-01` 及相关提交、路径、证据保持原样，仅用于兼容与追溯；不表示该轮仍进行中。当前执行编号和状态由 ChatGPT 最新分配、用户明确授权、实际 Goal 与任务台账确定。
- 所有历史编号保持原样。下一轮编号由 ChatGPT 明确指定，Agent 不得按历史最大值推算。
- 编号工具只能读取注册表并校验 ChatGPT 的分配记录或文本格式，不得提供自动递增、`next`、`reserve` 等分配入口。Kody 只审查规范。
