# T-android-ec184

## 工作树

`/home/oreki/AD-Oreki-Edition/工作树/android/r120-01-ec184`

分支：`r120-01/android-ec184`

## 目标

处理 Android Issue #184：读档后 `et<100`、原版自动永恒未解锁时，EC1/EC4（以及 EC3 链）不应被 `ep-gain-too-low` 等收益门槛永久阻断首现实。

## 必读

1. 仓库 `AGENTS.md`、`docs/DELIVERY_RULES.md`。
2. `docs/facts/game/eternity.md`、`docs/facts/game/challenges.md`、`docs/facts/automation/eternity-reality.md` 中与 EC 门禁/入口相关的条目。
3. `docs/facts/methodology.md#f-10` 的防静默回归纪律。
4. Android Issue #184、PR #183 及当前 `OrekiStageAuto` / `OrekiAutoEternityGate` / `OrekiEcAutomation` 相关源码。

## 实施要求

- 先复现或建立最小可执行判据，明确下一 EC 的入口目标、完成数量、入口资源与当前 EP 收益门槛的真实数据来源。
- 只使用已验证的只读 ABI 或现有 Kotlin 状态；不猜测混淆名。
- 如能安全实现，做最小 Kotlin 修复：仅豁免“下一次 EC1/EC4 入口尚未达成”时不需要的 EP 收益门槛，不影响其他 EC、正常永恒节奏或玩家手动关闭意图。
- 补正反极性、阈值边界、`et<100` 读档恢复、其他 EC 不回归的单测。
- 修改业务逻辑必须 Kotlin，不新增 Java/Smali 业务。
- 不构建 APK、不启动 AVD、不推送，AVD 与最终构建由 Lead 独占。先完成代码、单测与可执行构建验证命令；若环境允许只跑 KMP/Gradle 定向单测，可执行。

## 报告

在本人工作树写 `reports/R120-01/android-ec184-agent.md`，包含：

- HEAD SHA、修改文件、根因与真实 ABI 证据；
- 精确测试命令和输出摘要；
- `PASS / FAIL / BLOCKED / NOT RUN`；
- 需要 Lead 执行的 APK/AVD 验收步骤；
- 尚未解决风险。

完成时提交中文 Commit，并把 Commit SHA、报告路径和测试摘要发给 Lead；不要创建 PR 或合并。
