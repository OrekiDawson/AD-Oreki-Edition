# R116-02 动态任务队列（Lead 唯一写入）

更新时间：2026-11-17 00:12（UTC+8）

| ID | 优先级 | 状态 | 负责人 | 文件归属 | 依赖 | 独占资源 | 最近结果 / 下一步 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R116-02-01 | P0 | RUNNING | Lead | OrekiCrunchPolicy/OrekiStageAuto | Issue #163 | AVD/构建 | 已定位：TIME 模式 60s 窗口单次收益仅 +35 数量级；已改 600s 窗口并在真新档验证 |
| R116-02-02 | P1 | PENDING | 待派发 | 调度器 Tick 同步 | #164/#52 | — | 需求已确认，等待 P0 收口后并行 |
| R116-02-03 | P1 | PENDING | 待派发 | 阶段时序/成长曲线 | #167/#55 | AVD | 与 01 共享长跑证据 |
| R116-02-04 | P1 | PENDING | 待派发 | 门禁/GUI | #166/#54 | AVD | — |
| R116-02-05 | P1 | DONE（规则+脚本） | Lead | run_180min.py | #168/#56 | — | FAIL_EARLY 机制已落地 |
| R116-02-06 | P0 | BLOCKED | Lead | Ruleset/Kody | #165/#53 | GitHub | Kody 无稳定 Required Check；PR #169 复审 skipping |
| PR-169 | P0 | WAITING_KODY | Lead | OrekiCrunchPolicy | — | — | Kody 审查 skipping（Auto-pause），需重新触发后合并 |

## 本轮已确认根因（R116-02-01）
1. `OrekiStageAuto` 把 bigCrunch 设为 TIME 模式；R114-01 通关存档为 AMOUNT 模式（amount=e4.6e8）。
2. `eternity-hold` 与 `eternity-ip-ready` 每 300ms 交替，interval 在 5/3600 抖动，autobuyer 每秒约 1.3 次坍缩。
3. 60 秒窗口下 maxAM 仅 e1050 → IP +35 数量级；到 e308 需约 600 秒。
4. 修复：hold 仅在 IP≥e308 时生效；成长窗口初值 600s；waitWithin 与 interval 使用同一动态值。

## 阻塞
- Android 发布：等待 600s 窗口真新档验证 → 长跑 PASS。
- PR #169：Kody Auto-pause 跳过了复审，需重新触发或等待。
