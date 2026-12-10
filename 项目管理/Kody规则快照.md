# Kody 远端规则与配置快照

最后回读：2026-12-10；来源为已授权 Kodus CLI 的 `kodus rules view`、`kodus config remote list` 与 `kodus config remote show`。本快照仅记录 AD MOD 范围；不复制全局其他项目规则，也不代表尚未验证的集中配置或未来审查运行结果。

## 范围与状态

| 范围 | Repository ID | AD MOD 专项规则 | 实际状态 |
|---|---:|---|---|
| 全局 | global | 全局审查基线；并发/原子性；PR 原子化；文件迁移；中文协作；任务编号规则 | 回读 11 条 Active。编号规则含以下六仓精确例外，不影响其他项目 |
| 主工程（原 Workspace） | 1457557422 | `393af1c5-649f-4279-af7b-b0f633fb479c` 三仓边界与统一游戏核心；`15961fe6-d5f0-4cc9-b030-8b78c624b776` 并发资源、原子交付与最小充分验证 | 回读 2 条 Active、24 条 Pending |
| Web 静态发布仓 | 1437323812 | `308dfc50-8d4b-4757-bd6c-14551d4e867a` 静态发布制品与来源一致性 | 回读 2 条 Active、19 条 Pending |
| Android | 1437322870 | `af60d039-82bc-4c5e-9df1-28cdebc10dd2` Tauri Android 兼容与原版数据保护 | 回读 2 条 Active，未回读到 Pending |
| Wiki | 1458464737 | `1eeb2a73-8158-470d-a0a4-25345ad918b2` Quartz 内容兼容与渐进式 MD3 | 回读 7 条 Active、41 条 Pending、4 条 Rejected；新规则 UUID 已单独回读并确认 Active |

五条新专项规则通过 Kodus CLI 直接创建并回读为 Active，回执没有集中配置 PR。Pending/Rejected 不属于已启用规则。Workspace 中旧反编译输出提案 `5c9bdb82-6bdb-483a-8014-aeed5385c9a3` 仍为 Pending，不能据此要求迁移 Kotlin 或接管旧 DEX；保留提案供追溯。通用并发、CI/CD 门禁可达性及 PR 原子化沿用全局规则，不再按仓复制。

全局 `afafa277-9563-423c-aa1c-a73c99420e67`「全局-任务编号单层化」的规则正文列明六个 AD MOD 仓库的例外。例外列明新名称 AD-Oreki-Edition 及其旧称，以及 Web、Android、Wiki、`OrekiDawson.github.io`、`frame-observer`，`inheritance.exclude` 回读为空。其余仓库继续适用 R 编号规则。六个 AD MOD 仓库的 `businessLogic.requireTask` 已逐仓设置为 `false` 并回读为仓库级生效。

## 审查配置

- 主工程 main 的 [GitHub Ruleset 29127616](https://github.com/OrekiDawson/AD-Oreki-Edition/rules/29127616) 为 Active。必需检查 `Kody Code Review` 绑定官方 App 413034，要求解决审查线程，绕过名单为空。[#134 的 051ee9b](https://github.com/OrekiDawson/AD-Oreki-Edition/runs/149196340888) 已取得精确 HEAD 的必需检查 PASS。独立回执工作流随迁移上线，实际验证可达后再登记为必需检查。
- Wiki 的 [GitHub Ruleset 27850425](https://github.com/OrekiDawson/AD-Oreki-Wiki/rules/27850425) 要求 GitHub Actions 的 `Wiki PR CI` 和 `Kody Review Gate`，并要求解决审查线程及包含最新主干。Wiki #183/#184 的官方回执为 `User Not Licensed`，独立门禁失败，旧 Wiki CI 已通过。可信依赖更新的替代校验已进入 Wiki 候选分支，实际生效须以 Wiki 主干工作流和依赖 PR 回执为准。
- Web 发布仓在 GitHub 为归档，历史 [GitHub Ruleset 27178564](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/rules/27178564) 的必需检查记录为 `Node checks`、`Mobile Chromium smoke` 和 `Kody Review Gate`。原生审查设置仍可读取。发布切换和自动审查须在可写仓与真实 PR 验证。归档 Android 保留历史。
- 主工程、Web 发布仓和 Wiki 的 Kodus 配置均回读到 `automatedReviewActive=true`（default）、`reviewCadence.type=automatic`（repository）、`baseBranches=["main"]`（repository）及 `runOnDraft=false`（global）。三仓均关闭仓内配置覆盖。主工程 ID 1457557422 在 Kodus 保留旧显示名 Workspace。
- 按三个仓库 ID 通过 Kodus 设置服务回读 `reviewMode=balanced`（default）及 `riskAssessmentActive=false`（global）。默认风险升档路径没有启用。BYOK 模型配置独立于此档位。
- 继续保留必要审批、审查证据和同 HEAD 去重。Web 旧项目审查触发工作流 424220694 已在平台停用，独立审查 Gate 434784193 仍 active，历史账本分支保留。
- 四仓级 `v2PromptOverrides.generation.main` 与 `v2PromptOverrides.severity.flags.critical` 已设置并回读，指导工具中立、按差异审查、统一 Rust/WASM/Tauri、真实玩法与数据保护、最小充分验证，以及 Critical 单一严重影响即可成立且必须有证据；不将风格或非必要测试升级为阻断。
- Kodus 登录态执行 `kodus config centralized status` 返回需要 team-key，故集中配置启用状态/目标仓库 **NOT VERIFIED**。没有换凭据、操作 team-key 或声称集中配置已经同步。
- 主工程 #128 与 #134 的真实新 HEAD 触发官方检查 [148922223845](https://github.com/OrekiDawson/AD-Oreki-Edition/runs/148922223845) 和 [148922356063](https://github.com/OrekiDawson/AD-Oreki-Edition/runs/148922356063)。Wiki #185 转 Ready 后，同一 HEAD 先前的草稿跳过回执之外出现官方审查 [148922801216](https://github.com/OrekiDawson/AD-Oreki-Wiki/runs/148922801216)。Web 发布仓没有开放 PR，待真实发布链差异验证。

## 本次审查基线

Balanced、服务商套餐边界与实际资金预算保留；CI、Kody、Ruleset 各自独立，按实际配置仲裁。Critical 须有明确代码路径、可靠证据或可确认触发条件；严重安全、不可逆数据损坏、游戏合法性破坏或关键功能灾难性失败中任何一项达到严重程度均可判 Critical，不要求同时发生。纯风格、理论风险、语言占比、无关历史债务及缺少非必要测试不得单独阻断。
