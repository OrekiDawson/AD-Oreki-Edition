# R120-01 当前执行状态

更新时间：2026-11-19 19:26（Asia/Singapore）

## 分支与 PR

- Android：`r120-01/android-ec184` @ `501a7381dc59d63f6c1bb0da09d2436bfac65ae4`
  - PR #185（Draft，P0/P1）：首永恒驻留绕过 + EC1/EC4 入口收益门槛。
  - Required Checks 全部 PASS；Kody `SKIPPED`（KODY NOT RUN）。
- Web：`r120-01/runtime-p0` @ `22a43324f121a18fd263b6208db990ac5a4e3165`
  - PR #74（Draft，P0）：首永恒 180 s 驻留绕过。
  - Node、Mobile Chromium 与规模检查全部 PASS；Kody `SKIPPED`（KODY NOT RUN）。
- 根协作：`r120-01/orchestration` @ `d297fe47b4bc8b2b28aba3bb0623aef3d0ede0a8`

## 已确认修复

1. Web/Android 未解锁 `isActive=true` 不再绕过首次永恒 180 s 驻留。
2. Android EC1/EC4 入口未达成时，外层与内层 EP 收益门槛统一定向豁免，挑战进行中不豁免。
3. Web R118 的维度组级/八层个体开关与托管恢复真实运行 PASS。
4. `PROJECT_PAUSED` 已按用户明确授权切为仅 R120-01 有效的 `PROJECT_ACTIVE`。
5. Agent Response 每 2 分钟有实质进展、异常立即上报的中文规则已写入三仓 AGENTS。

## 真实运行

- Web 修复前 FAIL_EARLY：t=21 s `isActive=true/eAutoUnl=false`，t=101 s 首次永恒；证据 `reports/R120-01/web-full/`。
- Web 修复后关键回归：9/9 PASS，首次永恒 `+269.2 s`，首次现实 `+625.2 s`，`realities=5`；证据 `reports/R120-01/web-gate-fixed/`。
- Web 完整生新档 180 分钟运行：进行中，PID 29456，输出 `reports/R120-01/web-full-fixed/`。
  - 首次无限 `+10.9 s`、Break `+21 s`、首次永恒 `+271.1 s`、首次现实 `+641 s`、Lai tier1 `+1100.9 s`。
- Android APK 安装成功；无 KVM TCG 下应用/系统连续 ANR，EC1/EC4 读档真实回归 **BLOCKED**。
  - APK SHA-256：`74bc5a77de804ede5f8ebfdd3080e8970d3b447331ba975ee7e767183047ddd4`。
  - 证据：Android `reports/R120-01/avd-install-blocked.md` 与 `avd-evidence/ec4/`。

## 未完成

- Web 完整 180 分钟终局：运行中，不能提前写 PASS。
- Android AVD/真机功能验收：BLOCKED（宿主无 `/dev/kvm`，TCG ANR）。
- Web 用户手动关闭自动永恒后的 reload 正向/粘滞回归：待定向运行。
- 发布：Web 待完整长跑；Android 无合格运行证据，禁止发布。
