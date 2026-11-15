# R114-01 后续计划与已知瓶颈（交接给下一轮）

> 生成时间：2026-11-15 21:00 +08。本文件是**给下一轮的诊断与建议**，不是结论报告。

## 1. 本轮已闭环
- Reality 后自动永恒复位（P0）：根因确认（原版 Autobuyers.reset + 里程碑 100 次）、
  生产修复（OrekiAutoEternityAdoption 托管 + 门禁 adoptionDriveActive + 经济层不受单项开关阻断）、
  真新档验证 realities 真实 2→3→4，复位后 28.5 秒内自动恢复。PR #92（MERGEABLE，待批）。
- imaginaryUpgradeBits 位号修正（莱特拉 bit4 / 佩勒 bit14）。同 PR。
- TT 奖励日志节流（主线程 I/O 拖慢）。同 PR。
- Codex 三处 P1 修复（token 0/1 冲突、跨存档状态串味、引导层覆盖玩家关闭）。同 PR。
- Web 同源修复已合并（PR #40，含 Mobile Chromium smoke PASS）。
- 文档与知识库：FACTS 拆分（PR #93，待批）、Wiki 反日志化 + 部署（KB PR #25 已合并部署 PASS）。

## 2. 本轮长跑观测到的下一批瓶颈（真实证据）
1. **Reality 循环节奏 ≈ 11 分钟/次**：0→1 576.7s、1→2 1218.6s、2→3 1901.2s、3→4 2603.5s。
2. **膨胀（Dilation）只买到 DS1..DS6，从未真正启动**：`OREKI_DIL_STUDIES` 在每轮现实尾部
   连续 BUY id=1..6（如 20:50:03），但 `player.dilation.active=false`、`dilatedTime=0`；
   代码侧确认只有 `OrekiDilationStudies`（买研究），**没有任何模块负责「开始膨胀 / 产生膨胀时间 / 买膨胀升级」**。
   ⇒ 膨胀升级（倍增器）永远为 0；若后续 Celestial/终局链需要膨胀时间或膨胀升级，将永久阻塞。
3. **Laitela 进度**：realities=4 时 `laitela.difficultyTier=3`；`imaginaryMachines≈2.6e20`、`imaginaryUpgradeBits=16`（IU15 已买）。
4. **Celestial 锁位**：teresa.unlockBits=63（有进度）、effarig/v/ra.unlockBits=0、pelle.progressBits=0。
5. **EC 链每轮重建**：EC completions 每轮清零（如 20:51 为 5,1,0,...），EC11/EC12 打满窗口很短；
   DS1 需求（TT 上限 + EC11/EC12 + TS231~234）只在窗口瞬间满足。

## 3. 下一轮建议（按收益排序）
1. **补 Dilation 自动化**（新 Kotlin 模块）：按原版入口「开始膨胀」→ 产生并记录 Dilated Time →
   按原版成本买膨胀升级（rebuyables）；保持真实扣费、不伪造资源；用晚期合法夹具 + AVD 验证。
2. **确认终局链是否依赖 Dilation**：用晚期夹具分别「有/无膨胀升级」跑同一段 Celestial 进度，
   用真实数据决定优先级（避免无收益优化）。
3. **Reality 节奏与 EC/DS 的竞争**：若数据表明「越晚现实越快」不是问题则不动；
   若 EC11/EC12 窗口导致 DS 链每轮重做太慢，再考虑 pacing 门禁（当前 hold=none 857 次）。
4. 复跑完整 180 分钟新档（新候选 APK + 真新档 + 单次连续墙钟），按本轮同样的证据链记录。

## 4. 需要用户操作的外部阻塞
- GitHub PR #92 / #93 合并：全部 Required Checks SUCCESS、mergeable=MERGEABLE，
  但 mergeable_state=blocked（仓库规则要求额外批准，本 Agent 不得绕过）。入口：
  https://github.com/OrekiDawson/AD-Oreki-Edition-Android/pulls
- `android-signing` 受保护环境批准：https://github.com/OrekiDawson/AD-Oreki-Edition-Android/actions/runs/43679508810
- （INFERRED）即使批准，Candidate 工作流仍走 build_mod 旧链，`enforce_agp_only.py candidate` exit=1 ⇒ 可能 FAIL。

## 5. 复跑与验证命令（本轮已验证可用）
```bash
# 构建（R8 OFF 全量游戏 APK，AGP 9.5.1）
bash scripts/agp/r109_build_ab.sh --jar /home/oreki/private-staging/r113-leaffix4-tools/out/agpdex2/game-hybrid-sig.jar \
  --variant off --outdir build/<label>/ab
# 真新档 180 分钟长跑（真新档 + 真墙钟 + 不注入）
python3 /home/oreki/AD-Oreki-Unified/reports/R114-01/r114_run180.py build/<label>/ab/r8off/app-release.apk \
  reports/R114-01/avd-evidence/<label> 180
```
