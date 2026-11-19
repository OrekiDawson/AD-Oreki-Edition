# T-parity-r118

## 工作树

`/home/oreki/AD-Oreki-Edition/工作树/web/r120-01-parity`

分支：`r120-01/web-parity`

## 目标

回归 R118 Web 修复并为双端对等提供证据：

1. 原版维度自动器的组级开关与八层个体开关一致；失败存档组级=true、个体=false 时能够恢复增长。
2. `userClosed` 在手动关闭、换档、刷新、导入存档时的语义一致；真正手动关闭必须保留。
3. 自动购买器由调度器统一托管，手动改动下一有效 Tick 恢复阶段目标配置，总开关关闭后不擅自恢复。

## 必读

1. Web `AGENTS.md`、`docs/DELIVERY_RULES.md`。
2. `docs/FACTS.md` 与 `src/core/oreki-managed-autobuyer-state.js`、`oreki-eternity-automation.js`、现有 Playwright/Node 测试。
3. Web Issues #52/#69/#54 和 Android Issues #164/#184 的相关契约。

## 实施要求

- 先读现有测试覆盖，建立最小失败夹具；使用真实 Chromium 手机视口验证行为而非只看对象字段。
- 检查独立原版自动购买器定时器是否越过 MOD 调度 Tick；收集组级/八层状态、真实购买与 GUI 状态。
- 如发现真实 bug，仅在 Web 工作树做最小修复与测试；不要改动已由 T-web-ec69 独占的文件，优先新测试或不同模块。
- 不伪造购买/解锁，不部署，不创建 PR，不合并。Android 对等只做只读读码差异报告，不在本任务修改 Android。

## 报告

在本人工作树写 `reports/R120-01/web-parity-agent.md`，包含测试命令、存档夹具、浏览器配置、关键状态、修复前后证据、`PASS / FAIL / BLOCKED / NOT RUN` 和 Android 差异建议。

完成时提交中文 Commit，并把 Commit SHA、报告路径和验证摘要发给 Lead。
