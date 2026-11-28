# Web 与 Android 实现差异表

最近核验日期为 2026-11-29（R132 停工）。**双端尚未达到业务及体验等价，Android 与 Web 均为 PACING FAIL。**

Android 证据来自 API 37 AVD 的 EC4 继承档与首次现实定向复测（诊断提交 `3f2cb8ea`），阶段倍率基线为 500×／70×／3000×。主线基线的 EC 集成提交为 `308c5d53`，预发布源码为 `bf53e4bc`。Web 证据来自移动 Chromium 的 7× 真新档（`6b1bb9f`），阶段基线依次为 48×／500×／70×／7×／3000×，运行中仍可动态升档。速度双模式独立提交为 `c7fac170`。计时采用宿主单调时钟，Android 继承档短测与 Web 真新档的累计里程碑不可直接比较。[R132 停工交接](任务/R132/R132-夜间停工交接.md)

## 核心业务、阶段与调度

| 差异项 | Android 实际行为 | Web 实际行为 | 预期统一行为 | 优先级 | 状态 | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| 首次现实雕文结算 | 定向复测触发现实重置，停工存档显示 `bigRealities=1`。原版雕文选择链读取长度为 5 的列表时使用索引 -1 并抛异常。触发条件和实际到账情况仍待查。 | 7× 跑次完成两次现实，运行期未观测到同类异常。雕文奖励逐项核对待做。 | 合法现实每次仅结算一次，按原版规则发放雕文，重启后结果可读。 | P0 | 已确认差异 | [Android 诊断提交](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/commit/3f2cb8ea5e43a9dc6b738f197f6fa247063e04ac) · [A1] · [W1] |
| 永恒挑战研究重建与调度效率 | 继承档 EC1–EC12 各真实结算 5 次。EC4–EC7 曾受研究分支、入场与调度影响。EC9–EC12 涉及深层前置重建、挑战大坍缩托管和十秒节拍。EC9、研究链和 DS1 增量集成后通过 21 项 JVM 测试，集成 APK 的 AVD 回归待做。 | 使用原版研究购买、入场和永恒结算。7× 首次现实后的真实档复测观察到研究 0→22、EC1 0→4。尚无同条件分关耗时对照。 | 按挑战合法前置及时购买、入场、结算。在相同起点和控制模式下比较分关耗时。 | P0 | 修复待验证 | [Android 集成提交](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/commit/308c5d53f2e3971d460e44c585af6a07f9d6f70c) · [A2] · [W2] |
| EC8 无限维度和复制器额度 | 预留已解锁的未首购层，优先原版可用层，高层解锁失败时回退。继承档 ID3 购买数 1→5，额度 38→34。锁层转换待同场景实测。 | 源码为所有未首购层保留额度，调用原版购买入口。运行样本显示现实后继续推进 EC8，锁层场景的资源曲线待比对。 | 尊重 50 次无限维度和 40 次复制器升级上限，合法扣费，保留有效的高层推进机会。 | P1 | 疑似差异 | [Android EC8 修复](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/commit/3fb5c7ee) · [Web 永恒自动化](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/blob/6b1bb9fa5105685ea0e1d93e2413db0cc268355a/src/core/oreki-eternity-automation.js) · [A2] |
| 自动购买器配置控制 | `OrekiStageAuto` 与托管权限策略接管购买器及挑战大坍缩。EC9 托管增量已进入集成分支。 | 执行器统一托管永恒及现实自动重置。挑战期间各购买器的配置恢复时机尚缺双端对照。 | 开启托管期间由调度器独占配置，下一个有效 tick 恢复合法策略，保留合法手动操作。 | P1 | 疑似差异 | [Android 集成提交](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/commit/308c5d53f2e3971d460e44c585af6a07f9d6f70c) · [Web 执行器](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/blob/6b1bb9fa5105685ea0e1d93e2413db0cc268355a/src/core/oreki-smart-executor.js) |

## 速度、界面与教程

| 差异项 | Android 实际行为 | Web 实际行为 | 预期统一行为 | 优先级 | 状态 | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| 游戏速度控制权 | `OrekiSpeed.autotune()` 与 `OrekiGamePace` 并存。旧升档逻辑在进度不变时清空停滞计时。#332 尚无可交付的双模式实现。 | 7× 仍有动态升档，现实后观测到 6000×。#158 独立提交已退役动态升档，完成移动 Chromium 3/3 与自定义 11/11 检查，尚未整合进实际长跑候选。 | 阶段自动以真实进度应用 500×／70×／3000× 校准基线，独立于调度器。手动固定统一为 1×–100000×，恢复默认应用当前阶段，保留合法旧手动值及原版速度机制。 | P1 | 已确认差异 | [Android #332](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/332) · [Web #158](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/issues/158) · [Web 双模式提交](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/commit/c7fac1700c6890b70876f89905e9181dcd3473de) |
| MOD 设置与教程的速度说明 | 预发布仍使用旧控件。双模式设置页、教程、桥接及正式 APK 中旧逻辑的清理和验证待完成。 | #158 分支已更新模式按钮、当前倍率、恢复默认与教程，移动视口已局部验收。 | 当前模式、实际倍率、切换与存档迁移行为一致，教程与实装相符。 | P1 | 已确认差异 | [Android #332](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/332) · [Web 双模式提交](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/commit/c7fac1700c6890b70876f89905e9181dcd3473de) |
| 阶段入口与内容可见性 | AVD 继承档看到阶段从永恒切换至现实。没有同版本新档移动端全阶段记录。 | 7× 移动 Chromium 记录了前四个里程碑，现有速度模式 UI 检查覆盖设置页。 | 导航可使用平台布局。相同进度下入口、内容可见性、交互和简体中文术语等价。 | P1 | 疑似差异 | [A1] · [W1] · [Web #158](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/issues/158) |

## 存档、离线与平台行为

| 差异项 | Android 实际行为 | Web 实际行为 | 预期统一行为 | 优先级 | 状态 | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| 原版存档往返覆盖范围 | 同签名覆盖安装、旧档保留和重启读取已通过。原版与 MOD 往返待验证。 | `17e27af` 已通过真实原版早期档往返，`785e526` 已通过真实 MOD 中期回退样本。原版中后期档完整往返及当前集成候选待验证。 | 各端通过本平台原版与 MOD 双向往返，保留资源、阶段、挑战和设置。 | P1 | 疑似差异 | [预发布验证](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/releases/tag/android-prerelease-3.21.0-32e5553f) · [W3] |
| 存档介质及离线进度 | 停工时导出 AVD 档及备份。存档累计时间按毫秒保存，短测约每 30 秒刷写一次。 | 使用浏览器存档与产品导出。7× 记录约 33 毫秒离线补算。 | 保留平台各自存档介质。正式 PACING 采用宿主独立单调时钟，记录离线补算与运行中断。跨端格式互读没有验证依据。 | P1 | 合理平台差异 | [Android 计时校正](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/commit/df0bf6a9e4301a2b3ab0e58ce5585cadf0ec22c8) · [W1] |
| 运行观测与停机导出 | AVD 已保存 JSON、logcat 与截图，SHA-256 校验通过。 | 停工时 Chromium 先于最终导出关闭，运行器记录 `RUNTIME-ERROR`。原日志和独立保存的 7× 中途档可用。 | 各平台保障真实存档可取、时间线连续。停机阶段工具异常与游戏运行异常分别记录。 | P2 | 合理平台差异 | [A3] · [W1] · [W2] |

## 双端共同问题

- **P0 · PACING FAIL 与真实终局待验。** 五个体验目标依次为首次无限 3–5 分钟、打破无限 12–15 分钟、首次永恒 30–35 分钟、首次现实 70–80 分钟（目标约 75 分钟）及终局 175–180 分钟。Web 7× 真新档前四项实测分别为 3:12.4、14:24.0、31:16.5、73:33.9，均在目标内。末次有效采样 174:05.4 时尚未通关，随后按停工指令结束。Android 本轮起点已在 EC4，前四项缺少新档累计墙钟。继承档短测约 15.4 秒观察到首次现实重置状态，雕文结算异常。两端均缺真实终局和终局后稳定性证据。[R132 任务书](任务/R132/R132-双端核心业务与真实通关-任务书.md) · [A2] · [W1]
- **P0 · 现实后推进仍待验收。** Web 第二次现实的首个采样为 125:33.7，距第一次约 52 分钟。首次现实后重建 Break、EC、时间研究和膨胀研究，独立快照中 `realityReady=false`、`holdReality=false`。放宽 `break=false` 时的永恒外层门禁在 240 秒 A/B 中没有可测收益，改动已撤回。EC 重入、研究重建、资源生产及调度的耗时占比仍待测。Android 缺少可对照的首次现实后有效样本。[A1] · [W2]
- **P1 · 完整兼容与速度校准待验。** 新双模式的分阶段生产节奏、后台恢复、导入与离线推进仍需在两端对照。局部通过与完整验收分别记录。[Android #332](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/332) · [Web #158](https://github.com/OrekiDawson/AD-Oreki-Edition-Web/issues/158)

## 证据位置

本机路径相对于项目工作区，原始存档和日志保留本机。已消除的差异可在 Git 历史查询。[停工交接](任务/R132/R132-夜间停工交接.md) · [历史台账](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/commits/main/WEB_ANDROID_DIFFERENCES.md)

- [A1] Android 堆栈见 `安卓端-r131/reports/R132/snapshots/reality-stack-test-20261129-021733/logcat.txt`。
- [A2] Android 审计与独立计时见 `安卓端-r131/reports/R132/pacing/`。63.830 秒单调时钟内存档计数增加 60.128 秒。历史累计存档时间和 Agent 工时均独立保留。
- [A3] Android 停工档、五份备份及校验清单见 `安卓端-r131/reports/R132/snapshots/night-pause-20261129/`。
- [W1] Web 7× 原始 `summary.json`、`samples.jsonl` 和 `run.log` 见 `网页端-r132-integration/reports/R132/web-full-7x/`。历史 27× 从 0:31.5 首次无限至 55:30.2 首次现实，触发 70 分钟门禁，真实档见 `网页端-r132/reports/R132/web-full-27x-17e27af/`。
- [W2] Web 现实后独立复测、已核对哈希的中途真实档 `post-reality-real-save.txt` 和失败 A/B 见 `网页端-r132/reports/R132/post-reality-root-cause/`。
- [W3] Web 存档往返结果见 `网页端-r132/reports/R132/web-vanilla-roundtrip/evidence/` 下 `run-17e27af-20261128-r10/summary.json` 与 `midstage-785e526-r7/summary.json`。
