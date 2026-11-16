# R116-02 执行报告

更新时间：2026-11-17 00:18（UTC+8）

## 一、R116-01 交接

| 项 | 状态 |
| --- | --- |
| R116-01 180 分钟长跑 | FAIL_EARLY（3060s，Issue #163） |
| PR #158/#160/#161/#162 | 已合并 main f178a21e |
| Web #47/#49/#50 | 已合并并上线（oreki.net 8bac6b9c） |
| 规则 | AGENTS.md §21-30 + MULTI_AGENT_RULES 第 12-21 节 |

## 二、R116-02-01（P0，Issue #163）

### 已确认根因（反编译 + 真新档实测）
1. `OrekiStageAuto` 把 bigCrunch 强制为 TIME 模式；R114-01 通关存档为 AMOUNT 模式（amount=e4.6e8、interval=150000）。
2. `eternity-hold` 与 `eternity-ip-ready` 每 300ms 交替，interval 在 5/3600 抖动，autobuyer 约 1.3 次/秒坍缩。
3. 60 秒成长窗口下 maxAM 仅 e1050（IP +35 数量级）；到 1.8e308 需约 600 秒。

### 已实施（PR #169，commit 8306afc9）
- hold 仅在当前 IP ≥ 1.8e308 时生效；
- 成长窗口初值 60→600 秒，`waitWithin` 与 interval 共用动态值；
- 采纳 Kody critical：真实 IP 增量复核投影（`eternity-projection-suspect`）。

### 真新档验证数据
| 构建 | 首现实 | 首现实后 60s | 后 120s |
| --- | --- | --- | --- |
| 30210002（60s 限流） | 637s | — | e73（9min） |
| cee48316（无限流） | 637s | e53 | e69（4min） |
| 67ed144f（动态窗口） | 637s | e53 | e58.7 |
| cfd1d2a6（600s 窗口） | 636.8s | 验证中 | 验证中 |
| f1053013（600s+投影复核） | NOT RUN | NOT RUN | NOT RUN |

## 三、Kody 审查

- PR #169 评论区两条 critical 已读取并处理（commit 8306afc9），已回复说明。
- Kody 复审已触发，状态 pending。
- 漏读评论区 critical 已写入长期规则（AGENTS.md §29）。

## 四、长期规则（本轮新增）

- §29 必须读取 PR 全部评论（comments/reviews/threads/checks）。
- §30 长跑异步执行与 Lead 前台非阻塞。
- §28 自动购买器由调度器全权托管（R116-01 末）。

## 五、阻塞与下一步

- Android 发布仍阻塞：需 600s 窗口验证 → 若不足改 AMOUNT 模式 → 180 分钟长跑。
- 公开最新仍为 30210001。