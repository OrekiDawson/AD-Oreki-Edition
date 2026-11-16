# R116-01 动态任务队列（Lead 唯一写入）

更新时间：2026-11-16 21:55（UTC+8）
状态机：PENDING → READY → RUNNING → VERIFYING → DONE；允许 BLOCKED / FAILED / CANCELLED

| ID | 优先级 | 状态 | 负责人 | 文件归属 | 依赖 | 独占资源 | 最近结果 / 下一步 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A-P0-R115-VERDICT | P0 | DONE | Lead | reports/R115-01 | — | AVD | FAIL（realities 卡 1 达 170 分钟） |
| A-P0-FIX-CHAIN | P0 | DONE | Lead | OrekiCrunchPolicy/RealityPacing | verdict | 构建 | PR #158/#160/#161/#162 全部合并，main f178a21e |
| A-P0-CANDIDATE-30210002 | P0 | DONE | CI | run 43874504725 | — | 签名 | 构建成功；artifact 14228858924；APK SHA 60e0b5ae… |
| A-P0-RUN-180MIN | P0 | RUNNING | Lead | reports/R116-01/avd-evidence/run-180min-30210002/ | 候选 APK | AVD | 21:53 启动，预计 00:53 结束（180 分钟） |
| A-P0-ACCEPTANCE | P0 | PENDING | Lead | docs/avd-acceptance/ | 长跑 + AVD 门禁 | AVD | 长跑后生成 acceptance.json |
| A-P0-RELEASE-GATE | P0 | BLOCKED | Lead | — | 长跑 PASS + acceptance + verify | 发布 | 未 PASS 前不得发布 |
| F-P2-FACTS-R116 | P2 | DONE | facts-agent | docs/facts/* | — | 无 | PR #161 已合并 f8372bbc |
| W-P1-PR47 | P1 | DONE | web-ci | .github/scripts/tests | — | — | 已合并 bf912d40 |
| W-P1-PARITY | P1 | DONE | web-parity | web src/core | — | — | PR #49 合并 10d7ec44 |
| W-P1-DWELL-FIX | P1 | DONE | web-parity | src/core/oreki-eternity-automation.js | — | — | PR #50 合并 8bac6b9c，0 未解决线程 |
| W-P1-DEPLOY | P1 | DONE | Lead | Pages workflow | — | 部署 | Pages run success；oreki.net 含 dwell，deployment.json=10d7ec44 |
| R-RULES | P1 | DONE | Lead | AGENTS.md / .agent-runtime / .kody | — | — | 多 Agent、审查线程、游戏时序、时间进度、Kody 门禁五组规则已写入 |
| P2-AGP-R8 | P3 | PENDING | 未派发 | worktrees/android/* | 不抢 P0 | 构建 | P0 收口后再评估 |

## 阻塞
- Android 发布依赖 180 分钟长跑 PASS（进行中）。
- Kody 无稳定 Required Check：合并门禁目前是 Agent 流程约束（已在规则中如实记录）。

## 资源
- AVD：Lead 独占（长跑）。
- 余额：21:00 前最后核对 CNY 91.08；需在长跑期间自然检查点复核。
