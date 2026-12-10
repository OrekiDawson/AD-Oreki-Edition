# Kody 远端规则与配置快照

最后回读：2026-12-10；来源为已授权 Kodus CLI 的 `kodus rules view`、`kodus config remote list` 与 `kodus config remote show`。本快照仅记录 AD MOD 范围；不复制全局其他项目规则，也不代表尚未验证的集中配置或未来审查运行结果。

## 范围与状态

| 范围 | Repository ID | AD MOD 专项规则 | 实际状态 |
|---|---:|---|---|
| 全局 | global | 全局审查基线；并发/原子性；PR 原子化；文件迁移；中文协作；任务编号规则 | 回读 11 条 Active。编号规则含以下六仓精确例外，不影响其他项目 |
| 主工程（原 Workspace） | 1457557422 | `393af1c5-649f-4279-af7b-b0f633fb479c` 三仓边界与统一游戏核心；`15961fe6-d5f0-4cc9-b030-8b78c624b776` 并发资源、原子交付与最小充分验证 | 回读 2 条 Active、19 条 Pending |
| Web 静态发布仓 | 1437323812 | `308dfc50-8d4b-4757-bd6c-14551d4e867a` 静态发布制品与来源一致性 | 回读 2 条 Active、19 条 Pending |
| Android | 1437322870 | `af60d039-82bc-4c5e-9df1-28cdebc10dd2` Tauri Android 兼容与原版数据保护 | 回读 2 条 Active，未回读到 Pending |
| Wiki | 1458464737 | `1eeb2a73-8158-470d-a0a4-25345ad918b2` Quartz 内容兼容与渐进式 MD3 | 回读 7 条 Active、41 条 Pending、4 条 Rejected；新规则 UUID 已单独回读并确认 Active |

五条新专项规则通过 Kodus CLI 直接创建并回读为 Active，回执没有集中配置 PR。Pending/Rejected 不属于已启用规则。Workspace 中旧反编译输出提案 `5c9bdb82-6bdb-483a-8014-aeed5385c9a3` 仍为 Pending，不能据此要求迁移 Kotlin 或接管旧 DEX；保留提案供追溯。通用并发、CI/CD 门禁可达性及 PR 原子化沿用全局规则，不再按仓复制。

全局 `afafa277-9563-423c-aa1c-a73c99420e67`「全局-任务编号单层化」的规则正文列明六个 AD MOD 仓库的例外。例外列明新名称 AD-Oreki-Edition 及其旧称，以及 Web、Android、Wiki、`OrekiDawson.github.io`、`frame-observer`，`inheritance.exclude` 回读为空。其余仓库继续适用 R 编号规则。六个 AD MOD 仓库的 `businessLogic.requireTask` 已逐仓设置为 `false` 并回读为仓库级生效。

## 审查配置

- 主工程（仓库 ID 1457557422，Kodus 元数据显示旧称 Workspace）：`automatedReviewActive=false` 与 `summary.generatePRSummary=false` 均为仓库级；`summary.behaviourForNewCommits=none`。自动审查和 PR Summary 均关闭。2026-12-10 复查发现旧称记录曾回落为默认开启，已按同一仓库 ID 恢复仓库级关闭并回读。更名后的名称仍无法被 CLI 解析，按旧称记录的 ID 核对仓库身份。
- 全局 `reviewCadence.type=auto_pause`，主工程、Web 及 Android 继承该节奏设置。Web、Android、Wiki 回读 `automatedReviewActive=true`（默认值），Wiki 有仓库级 `reviewCadence.type=automatic` 和 `baseBranches=["main"]`。主工程仓库级自动审查关闭优先于继承的节奏设置。
- Wiki 回读 `runOnDraft=false`（全局继承）。Wiki #183/#184 的官方回执为 `User Not Licensed`，必需的 `Kody Review Gate` 失败；构建成功和规则 Active 均无法提供这两项依赖更新的审查通过证据。
- 四仓均回读 `model.level=default`、`model.value=""`，显示 Review model 为默认 BYOK main model。CLI 回读不能证明平台内部的 Balanced 档位执行结果；规则明确要求 Balanced、不使用 Heavy，也没有调用 review 命令。
- 四仓 `businessLogic.requireTask=false` 为仓库级。Wiki 审查额度仍独立；Android/Web 共享每日额度与总预算没有更改。
- 四仓级 `v2PromptOverrides.generation.main` 与 `v2PromptOverrides.severity.flags.critical` 已设置并回读，指导工具中立、按差异审查、统一 Rust/WASM/Tauri、真实玩法与数据保护、最小充分验证，以及 Critical 单一严重影响即可成立且必须有证据；不将风格或非必要测试升级为阻断。
- Kodus 登录态执行 `kodus config centralized status` 返回需要 team-key，故集中配置启用状态/目标仓库 **NOT VERIFIED**。没有换凭据、操作 team-key 或声称集中配置已经同步。
- 本次仅使用 Rules / Remote Config CLI；未调用 Code Review、Summary 生成或任何审查触发命令，未请求额外付费审查。CLI 无账单明细回执，故不声称完成费用核算。

## 本次审查基线

Balanced、现有供应商与预算/并发/每日配额保持；CI、Kody、Ruleset 各自独立，按实际配置仲裁。Critical 须有明确代码路径、可靠证据或可确认触发条件；严重安全、不可逆数据损坏、游戏合法性破坏或关键功能灾难性失败中任何一项达到严重程度均可判 Critical，不要求同时发生。纯风格、理论风险、语言占比、无关历史债务及缺少非必要测试不得单独阻断。
