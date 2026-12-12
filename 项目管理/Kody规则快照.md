# Kody 远端规则与配置快照

最后回读于 2026-12-12。来源为 Kodus 官方 CLI 的 `rules view`、`config remote list/show` 和 GitHub Ruleset、Check Runs。范围包括 AD MOD 的实际设置。配置生效、候选 CI 和真实审查运行分别核验。

## 全局策略

- 回读确认全局 `v2PromptOverrides.generation.main` 明确要求 AD MOD 以目标 main、最新有效 HEAD 作原生独立审查与必要复审，区分通过、失败、等待、未执行、不可用和不适用，采用 Balanced。可信 Dependabot 的许可证例外服从生效门禁，保留精确 HEAD 的安全、许可证及适用运行证据。团队默认 `baseBranches=[]`、`reviewCadence.type=auto_pause`，AD MOD 通过仓库级基线限制适用分支。
- Kody Rules 回读 13 条 Active、1 条 Paused。仅约束旧 AD Android/Web/Wiki 项目配额的全局规则 `3070c16d-e493-4862-a582-22c69d728070` 为 Paused，回读无集中配置待合并元数据。现行服务商及资金预算继续适用。
- 全局审查基线 `6b9b0794-457a-427c-8a07-ff348a8574ce` 为 Active。已修正指向全局作用域的失效文件引用，正文要求按目标仓库主干的长期规则与适用专项审查。官方 CLI 回读正文一致、引用处理完成，零外部引用及同步错误。实际规则文件加载以目标仓配置及审查回执为准。
- 全局 R 编号规则 `afafa277-9563-423c-aa1c-a73c99420e67` 正文明示 AD 六仓例外。六仓 `businessLogic.requireTask=false` 保留仓库级覆盖。其它项目的仓级设置保持原有作用域与优先级。

## 仓库覆盖

GitHub 仓库更名后仍使用原 Repository ID。Kodus 注册表显示旧名称，仓级设置按 ID 回读。主工程与独立 Wiki 均为 main 基线、自动审查并跳过 Draft。已通过官方 CLI 更新主工程两条 Active 专项规则及 Wiki 的 Active 专项规则，采用现行品牌、仓名和 Android 低频验收口径，保存后按原 ID 回读。三条仍为 Active 和 High，均无集中配置待合并回执。过去 HEAD 的审查不证明新文案已应用，以下一次独立审查证据为准。全局与其他仓配置本轮没有写入。

| 仓库 | Repository ID | 仓级 Kody Rules | 实际审查配置 |
|---|---:|---|---|
| Antimatter-Dimensions-Hyperfast，Kodus 仍显示旧名 Workspace | 1457557422 | 2 Active、35 Pending | `main`、`automatic`，继承全局生成策略及 Critical 口径。仓级调整 JSON 审查范围 |
| Web 发布仓 | 1437323812 | 2 Active、20 Pending | `main`、`automatic`，继承全局生成策略及 Critical 口径。GitHub 仓库仍归档 |
| AD-Hyperfast-Wiki，Kodus 仍显示 AD-Oreki-Wiki | 1458464737 | 7 Active、54 Pending、4 Rejected | `main`、`automatic`，继承全局生成策略及 Critical 口径 |
| 归档 Android | 1437322870 | 2 Active | 重复生成与 Critical 覆盖已移除。归档历史保留，无活跃游戏开发 |
| 过渡 Pages | 1357167924 | 25 Pending | CLI 已设并回读仓级 `baseBranches=[main]`，节拍继承 `auto_pause`；GitHub 要求静态完整性检查和独立 Kody Gate |
| 屏幕观测（独立工具） | 1439337363 | 2 Pending | 继承全局生成及 Critical。原有仓级任务覆盖保留 |

主工程、Web 发布与 Wiki 的自动审查为默认启用，继承 `runOnDraft=false`，仓内文件覆盖和风险审批关闭。Kodus CLI 分别回读团队默认配置、仓级覆盖和实际运行模式。主工程更名后同一仓库 ID 为 1457557422，Kodus 目前仍按旧 Workspace 名称登记。查询配置和历史回执优先传 GitHub 仓库 ID，并在官方检查里复核 App 和最新 SHA。主工程 [#134 的 Kody 回执](https://github.com/OrekiDawson/Antimatter-Dimensions-Hyperfast/runs/149784574021) 对应 `36921b47b910808445fcf830f2db4dfeeb7a1aac`，官方 CLI 显示目标 `main`、模式 `balanced`，GitHub App 413034 返回 `success`。最新候选 98227ad9 的[官方原生回执](https://github.com/OrekiDawson/Antimatter-Dimensions-Hyperfast/runs/150534838787)已按同一应用 ID 和精确 HEAD 核对为 success。各回执绑定各自 SHA，平台 CI 与运行验收分别记录。集中配置状态命令要求 team-key，现有认证未能独立核实；已回读的项目配置变更没有集中配置 PR 回执。Pending、Rejected、Paused 均须与已生效的 Active 区分。

主工程 Active 规则 `393af1c5-649f-4279-af7b-b0f633fb479c` 维护三仓边界、迁移历史及原子切换。生产玩法、存档、调度器和真实平台验收由 Active 规则 `15961fe6-d5f0-4cc9-b030-8b78c624b776` 核验。Wiki Active 规则 `1eeb2a73-8158-470d-a0a4-25345ad918b2` 保留 Quartz、历史 URL 和原版译文，要求按线上与发行事实维护品牌和下载。两条均为 PR 级，通用审查和并发规则由全局维护。仓级 `ignorePaths` 已回读纳入 package.json、Tauri 配置和权限、游戏路线、自动购买器、策略与教程 JSON。比对迁移候选全部 Git 跟踪路径，新增审查范围恰为这八项。环境配置、锁文件及生成物保持原有筛选。其中 #134 的 4a34d9d [原生审查](https://github.com/OrekiDawson/Antimatter-Dimensions-Hyperfast/runs/149627053852) 明确报告忽略了 `src/core/storage/storage.js`。主工程仓级已移除 `**/storage/*`，官方 CLI 回读确认 1109 项减为 1108 项，其余模式按原顺序保留。该模式在当期迁移树只匹配 `src/core/storage/` 的 13 个生产跟踪文件，按回读配置逐一匹配后均已纳入，主工程当前无目录级覆盖。全局及其他仓的作用域未修改。新 HEAD 的实际审查覆盖以原生回执另行核验。

## CI 与 Ruleset

- [主工程 Ruleset 29127616](https://github.com/OrekiDawson/Antimatter-Dimensions-Hyperfast/rules/29127616) 要求官方 App 413034 的 `Kody Code Review` 和线程解决。独立回执候选区分官方状态和明确批准的例外。注释、审查线程或主评论接口读取失败显示不可用，有证据的阻断注释、未解决线程或变更请求则保持失败。候选待主干上线并实测可达，再迁移必需检查。
- [Wiki Ruleset 27850425](https://github.com/OrekiDawson/AD-Hyperfast-Wiki/rules/27850425) 强制最新 main、线程和 `Wiki PR CI`、`Kody Review Gate`。[#187](https://github.com/OrekiDawson/AD-Hyperfast-Wiki/pull/187) 已合并部署。Dependabot 关闭 #184，由 [#188](https://github.com/OrekiDawson/AD-Hyperfast-Wiki/pull/188) 承接。#188 在 `05888345023b7fec4461c4d53c1370fd486dee33` 的官方审查因 User Not Licensed 跳过，`Wiki PR CI`、浏览器与两项 Socket 检查通过。测试合并提交曾得到 neutral，PR HEAD 的必需检查 [149316363557](https://github.com/OrekiDawson/AD-Hyperfast-Wiki/runs/149316363557) 仍为 failure，修复候选须部署后验证当前 HEAD。[#183](https://github.com/OrekiDawson/AD-Hyperfast-Wiki/pull/183) 等机器人更新至最新 main。
- [Web 发布历史 Ruleset](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/rules/27178564) 仍在归档仓。旧手工触发工作流 424220694 回读为 `disabled_manually`。真实发布和 Kody 自动触发需要在适用的可写仓核验。
