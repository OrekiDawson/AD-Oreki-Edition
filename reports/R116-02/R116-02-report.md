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
## 六、R116-02 关键流程缺陷（01:58 发现并修复）

**`run_180min.py` 不安装 APK**：设备 `lastUpdateTime` 停留在 2026-11-16 22:59:46，
而 22:59 之后构建的 `f1053013`、`69bd0346`、`3ccedf7b` 等全部**从未被安装**。
因此 R116-02 的 4 次真新档验证（f1053013/69bd0346/3ccedf7b）实际都在跑同一个旧包（30210002），
**所有基于这些跑次的「修复无效」结论均不成立**。

已修复：脚本新增 `APK_PATH` 环境变量，prepare 阶段执行 `install -r` 并记录 `lastUpdateTime`；
手动安装 3ccedf7b 后 `lastUpdateTime=2026-11-17 01:47:03`，验证 `verify-real` 于 01:52 启动（首次真正验证新代码）。

### 4 次方案迭代（结果暂不可信，待 verify-real 重判）
| # | 方案 | 结果 |
| --- | --- | --- |
| 1 | 移除 60s 限流 | 跑旧包 |
| 2 | 投影真实增量复核 | 跑旧包 |
| 3 | pause + 600s 窗口 | 跑旧包 |
| 4 | 持续 active + TIME 窗口 | 跑旧包 |

### 设备运行态证据（旧包）
- `auto.bigCrunch.mode=0`（AMOUNT）、`amount=10^2.35e8`、`isActive=true`、`interval=100`。
- logcat 出现已删除的 `reason=eternity-ip-ready`，与「跑旧包」结论一致。

## 七、Round 4-7 状态（2026-11-17 02:40）

### PR #169（Android P0）
- head `e027a370`，构建 `2df39948`。
- Kody 累计提出约 24 条意见（含多轮自我修正），**全部修复并 resolve，当前 0 未解决线程**。
- 本轮关键修复：`inEternityLayer` 改用 `!eternitiesZero() || realities>0`（此前误用 `eternitiesValue()`，全新存档读作 11 导致 5 秒 farming 永不生效）；非永恒层单帧单写；永恒层切换 TIME 模式；注释标注 3.21 待核对项。

### 3.21 语义核对（Issue #163）
| 项 | 证据 | 结论 |
| --- | --- | --- |
| 当前 IP 读取 | `Player.java:6022 D()` → `this.infinityPoints` | 运行态 IP=e78 是真实值 |
| IP 货币对象 | `yp0`：`getValue()`=当前 IP、`r()`→`t(h())`、`n()` 计算 pending、`L()` 仅 clamp 记录 | 写入唯一入口是 `t()` |
| 投影来源 | `e.d()` 用 `Player.a.R().k().d()`（thisEternity.maxAM） | 投影与实际写入不同源 |
- 未核对（不得据以改代码）：`auto.bigCrunch` mode/amount/time 的真实触发语义、`breakUpgradeBits` Reality 后状态、`yp0.h()/n()` 的 pending 链。

### Web
- PR #57 已合并（Web main `56e6cf21`）并部署，`deployment.json` 与线上脚本已核验。
- PARTIAL：未强制托管 mode/数量、Android 未同步、180min NOT RUN。

### PR #170（事实库）
- head `ead8045b`，0 未解决线程，2 条 Kody 文档意见已修，治理 PASS，Kody pending。


## 八、首永恒 EP 门槛修复（2026-11-17 02:43）

- Android 缺陷：eternityGateReason() 在 EP==0 时仍比较「收益 < 当前 EP」，0 基线使首永恒被永久拦住（实测 IP=e357、eternities=0、5 次 ep-gain-too-low）。
- 修复：EP==0 跳过该判据（commit e9d4b830，构建 b254f17f）。
- 双端核对：Web eternityStageAllowed() 无该判据，两端行为一致；Android 该判据属独有多余限制，已消除。
- 验证：verify-firstet 进行中，里程碑 NOT RUN（等真实墙钟）。
