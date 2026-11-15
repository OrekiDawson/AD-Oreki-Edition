# R114-01 Subagent 调度台账（§14 规则 9 落地）

> 更新时间：2026-11-15 21:10 +08。用途：记录任务队列、派遣与结果，供 §14 回归验收与交接。

## 当前队列（按 P0 ＞ P1 ＞ P2）
| 优先级 | 任务 | 负责人 | 状态 | 写入范围（防冲突） |
| --- | --- | --- | --- | --- |
| P0 | Android Reality P0 修复 + 真新档 180 分钟长跑（AVD 独占） | Lead | 长跑进行中（20:07:19→23:07:19） | android 主工作树 / reports/R114-01/avd-evidence |
| P1 | 膨胀（Dilation）自动化缺口只读分析与最小实现方案 | econ-analyst | 已派遣 | reports/R114-01/agents/dilation-gap.md |
| P1 | 候选 APK 独立核验（签名/包名/DEX/ABI/回执）+ PR 合并阻塞定位 | ci-r8 | 已派遣 | reports/R114-01/agents/candidate-verify.md |
| P2 | Web 合并后回归 + 跨端归属语义对照 | web-parity | 已派遣 | reports/R114-01/agents/web-postmerge.md |
| P2 | 事实库旧 § 引用收口（独立分支/PR） | facts-split | 已派遣 | worktrees/android/facts-split（docs/r114-facts-followup） |
| P2 | 原版 Wiki 全量中文翻译（CC BY-SA 4.0 署名） | wiki-editorial | 进行中 | worktrees/experiments/ad-kb-r114-tr（docs/r114-original-translation） |

## 冲突与资源纪律
- AVD/长跑：仅 Lead 操作；其他 Agent 明令禁止 adb/AVD/Gradle/发布。
- Wiki 治理与原版翻译：同一 Agent（wiki-editorial）串行，避免同文件并发；后续如拆两个 Agent 必须再分文件范围。
- facts-split 使用独立 worktree，不在 Android 主工作树写入。
- 本轮长跑期间**禁止**无必要构建；仅 Lead 在必要时构建候选。

## 完成即处理（本轮已执行）
- 已完成的子 Agent：web-parity（Web 修复已合并）、econ-analyst（经济链分析）、ci-r8（CI 审计）、facts-split（FACTS 拆分 PR #93）、wiki-editorial（PR #25 已合并部署）。
- 上述完成后 Lead 均检查结果、记录 PASS/FAIL/BLOCKED/NOT RUN，并重新派遣了新的可执行任务（本轮 4 项），未让可用 Agent 闲置。

## 回归验收对照（§14 六、）
1. Subagent 完成后 Lead 正常收到结果：PASS（21:00:38 唤醒实测 + 各 Agent 报告均收到）。
2. Lead 能产生实际可见回复：PASS（21:01 / 21:03 / 21:06 / 21:09 回合均有可见正文）。
3. 待办队列存在时空闲 Subagent 能接手：**本轮执行中**（4 个空闲 Agent 已各自接手新任务）。
4. Lead 等 AVD 时独立文档任务仍推进：PASS（长跑期间完成 FACTS 拆分、Wiki 治理、诊断报告、规则修订）。
5. 没有可执行任务时正常释放：PASS（无占位任务；已完成的 Agent 未强行续派无关工作）。
6. 用户暂停或高峰停工时全部调度停止：规则已写入 §14 第 12 条（本轮未触发）。
7. 无无限空轮次/重复派遣/文件冲突：PASS（4 个 Agent 写入范围互不重叠，且均禁用构建与 AVD）。
## 完成记录（21:14）
- **web-parity**：合并后回归 4 PASS / 1 FAIL（换存档失效）→ 立即复用派发「最小修复」；
  已交付 PR #41（commit dfae477，+43/−2，worktree worktrees/web/r114-saveid，未动分歧的本地 main）：
  诊断用例 24/27 → **27/27 PASS**；check_eternity_gate 87/0、check_stage_gate 18/18、check_managed_autobuyer_state 14/0 全 PASS；CI（含 Mobile Chromium smoke）全 PASS。
  Lead 决策：**已合并**（squash 78003079），Web main CI 重新运行中。该 Agent 当前无其它 Web 任务 → 正常释放（不造占位任务）。
- 记录：Web 侧「换存档失效」缺口 = CLOSED（PR #41）；Android 侧对应能力由 OrekiAutoEternityAdoption.bindSave() 提供。

## 合并记录（21:40）
- **Android PR #92 已合并**：951fa231（Reality P0 修复 + 3 P1 + 1 P2 Codex 修复；5 项 Required Checks 全绿，评审线程全 resolve）。
- Android PR #93 8e288779（FACTS 拆分）、#95 5813f314（事实收口 v2）、#96 7ef66727（R114 事实写入）均已合并；#94 已关闭由 #95 取代。
- KB PR #25 eb460f8（反日志化+部署 PASS）、#26 0efd04c2（原版中文专区第一批）、#27 0d2c74bd（状态页+覆盖率台账）、#29 fe939071（七位天神全部译完）已合并；#28 因 main 前进冲突，editorial 正在重接。
- 候选 APK 与 release 说明：fix3/fix5 均早于 #92 合并 HEAD；**最终候选必须从合并后 main 重建**，且 versionCode 需 bump 后才能作为新正式发布。
