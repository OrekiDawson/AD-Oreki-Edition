# R120-01 执行队列

> 唯一 Goal 已由用户设置，本轮不重复设置 Goal、不修改编号、不重置计时。当前 `PROJECT_PAUSED` 已被用户本轮明确解除，R120-01 继续执行。

## 基线

- Android `origin/main`: `e5175df9084ceaae835be2cb770929c1d450efee`
- Web `origin/main`: `b87cfe181d0d84d035f916a021204b07ca47d5cc`
- Android `r119-01/eternity-load-gate` PR #183 已合并，12 项测试及构建契约检查 PASS，AVD/真机 NOT RUN。
- Web `r118-01/ec-entry-eternity-hold` PR #73 已合并，真实运行仍需回归。
- Android R8 实验 PR #128 为 Draft，禁止直接合并或发布。

## 优先级

1. 真实运行环境与最薄复现：AVD/KVM/ADB、签名 APK、Web Chromium/Playwright。
2. Android #184 / Web #69：读档后 EC1/EC4/EC3 链、入口资源与首现实推进。
3. `userClosed` 在换档、重启、导入存档时的归属与粘滞语义。
4. Web 维度自动器组级/八层开关一致性；失败存档恢复增长。
5. Reality 后自动永恒复位、高频坍缩、IP/TT/TD/TS 链。
6. 首次永恒驻留、页面门禁、导航、自动化 GUI 与双端差异。
7. 真实新档 180 分钟回归和 FAIL_EARLY；未跑完不得称 PASS。

## 并行任务

- [T-android-ec184.md](T-android-ec184.md)：Android EC1/EC4 入口判据、最小 Kotlin 修复与定向单测。
- [T-web-ec69.md](T-web-ec69.md)：Web #69 读档/导入存档真实 Playwright 复现和最小修复。
- [T-parity-r118.md](T-parity-r118.md)：Web R118 维度自动器/userClosed 回归和 Android 对等读码。

AVD、Android 最终构建、签名、正式发布和 Pages 部署由 Lead 独占，子 Agent 不得争用。

## 交付规则

- 不使用 Kody 付费初审/复审，不启用 Heavy；`KODY NOT RUN` 不得写成 PASS。
- 不伪造资源、进度、挑战、存档、时间或通关结果。
- 所有语言、可以脱离代码独立理解的注释、报告必须使用简体中文；标识符、路径、原始错误保留原样。
- 每个结论必须有命令、日志、截图、源码或测试证据，并标记 `PASS / FAIL / BLOCKED / NOT RUN`。
- 不改冻结上游，不强推，不关闭 Ruleset，不跳过 Required Checks。
