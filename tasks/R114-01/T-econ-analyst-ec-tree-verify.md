# T-econ-analyst-ec-tree-verify

- Goal：R114-01（P0 经济链/终局）
- Subagent：econ-analyst（游戏经济与终局链路分析；Kotlin 业务在独立 worktree）
- 优先级：P0

## 已确认事实
- 首阻塞：EC10/11/12 永不完成（树每永恒清空+无备树期暂停）；PR #107 已实现备树状态机（编译 PASS，AVD NOT RUN）。
- 最终 180 分钟跑次于 22:04:55 开始，预计 01:04:55 结束，AVD 独占，期间禁止 adb/安装。

## 允许改动
- 仅 `worktrees/android/ec-tree`（分支 r114-01/ec-tree）内 Kotlin 文件；禁止改其它工作树/生产 main/AVD。
## 禁止改动
- 禁止 adb/AVD 操作；禁止改 Smali/Java 业务；禁止写存档字段或伪造资源。

## 实施要求
1. 长跑结束后与 Lead 一起做 AVD 单变量验证：全新档 20–30 分钟，观察 `OREKI_EC_AUTO` 备树期日志、`OREKI_DIL_STUDIES` DS1 分项、`OREKI_ET_GATE` reason；记录是否出现 EC10 进入/完成。
2. 若验证失败：依据日志最小修正（不改设计方向），重新编译 + 重新验证。
3. 通过后由 Lead 合并 PR #107 并重建候选 APK。

## 最小验证
kotlinc + `scripts/build_kotlin.py --verify-abi` + AVD 真跑日志（PASS/FAIL/NOT RUN 明确）。
## 交付物与完成标准
报告 `reports/R114-01/agents/econ-analyst-ec-tree-verify.md`（日志片段、判定、剩余风险）；Lead 验收后决定合并。