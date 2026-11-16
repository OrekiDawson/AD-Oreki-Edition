# R116-02 动态任务队列（Lead 唯一写入）

更新时间：2026-11-17 02:45（UTC+8）

| ID | 优先级 | 状态 | 负责人 | 结果 |
| --- | --- | --- | --- | --- |
| R116-02-01 | P0 | BLOCKED（语义待核对） | Lead | PR #169 head 6471fcf3（Kody 20+ 条意见全处理、0 线程）；新包 8d1c51ac 真新档：首现实后 600s IP 仅 e77.7；诊断出 `break-empty` 覆盖 600s→1s、mode=AMOUNT/amount 巨大、hold 判据异常；下一步须在官方 3.21 包逐字段核对 |
| R116-02-02 | P1 | DONE（Web）/ PARTIAL（全范围） | web-parity | PR #57 已合并（Web main 56e6cf21）；Node 16/13/25 + Playwright 3+5 全过；未托管 mode/数量、Android 未同步、180min NOT RUN |
| R116-02-06 | P0 | DONE（核查） | web-ci | 结论：Kody 不能作可靠 Required Check（skipped 视为通过、15/21 skipped、不保证最新 HEAD 有 Check）；已写入 #165 + 自建门禁方案 |
| FACTS-R116-02 | P2 | DONE | facts-agent | PR #170 head f596dc72（14 线程全 resolve、CI 全绿），等待 Kody 对当前 HEAD 复审后合并 |
| LONG-RUN-SCRIPT | P0 | DONE | Lead | 修复 3 个 bug（不装 APK、install 走 sh、返回值类型），现在记录 install 输出与 lastUpdateTime |

## 关键事实
- Web 生产：main 56e6cf21，部署 run 43929462178。
- Android 公开最新：30210001（未变）。
- 余额：¥105.99。

## 下一步
1. Web 部署完成后核对 oreki.net（deployment.json = 56e6cf21 + 关键脚本）。
2. 合并 PR #170（等 Kody 对 f596dc72 复审）。
3. Android：在官方 3.21 包上逐字段核对 infinityPoints 读取、bigCrunch mode/amount/time、breakUpgradeBits，再改代码。