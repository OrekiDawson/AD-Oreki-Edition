# R116-02 动态任务队列（Lead 唯一写入）

更新时间：2026-11-17 00:31（UTC+8）

| ID | 优先级 | 状态 | 负责人 | 文件归属 | 依赖 | 独占资源 | 最近结果 / 下一步 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R116-02-01 | P0 | RUNNING | Lead | OrekiCrunchPolicy/OrekiStageAuto | #163 | AVD | 三条根因已修（PR #169 head 8306afc9）；最新构建 f1053013 真新档验证中（600s 窗口检查点 00:48） |
| R116-02-02 | P1 | ASSIGNED | web-parity | Web src/core | #52 | — | 已派发（任务文件 T-R116-02-02-web-scheduler.md） |
| R116-02-06 | P0 | ASSIGNED | web-ci | Ruleset/Kody | #165/#53 | GitHub | 已派发（T-R116-02-06-kody-gate.md） |
| FACTS-R116-02 | P2 | DONE | facts-agent | docs/facts | #163 | — | PASS；commit 568c319a；PR #170（CI pass，Kody pending） |
| PR-169 | P0 | WAITING_KODY | Lead | OrekiCrunchPolicy/StageAuto | — | — | Kody 复审 pending（head 8306afc9）；评论区 critical 已回复 |
| PR-170 | P2 | WAITING_KODY | Lead | docs/facts | — | — | facts 事实库；CI pass；Kody pending |
| R116-02-03/04/05 | P1 | PENDING | 待派发 | — | #167/#166/#168 | AVD | 01 收口后并行 |

## 关键数据
- 首现实 636.8s（真新档，多版本一致）。
- 600s 窗口版 cfd1d2a6：首现实后 603s IP=e74.8（窗口未生效，运行时 APK 未含 hold 收紧）。
- 最新构建 f1053013（含 hold 收紧 + 600s 窗口 + 投影复核）验证中。

## 阻塞
- Android 发布：等待 f1053013 真新档验证与 180 分钟长跑。
- Kody：PR #169/#170 复审 pending。
