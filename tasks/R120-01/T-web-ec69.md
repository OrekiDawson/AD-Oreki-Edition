# T-web-ec69

## 工作树

`/home/oreki/AD-Oreki-Edition/工作树/web/r120-01-ec69`

分支：`r120-01/web-ec69`

## 目标

处理 Web Issue #69：导入“首永恒后 `et<100`、`auto.eternity` 未解锁/关闭”的真实存档后，EC 链仍能推进并达成首现实；也不得在玩家真正手动关闭自动永恒后擅自重开。

## 必读

1. 仓库 `AGENTS.md`、`docs/DELIVERY_RULES.md`。
2. `docs/FACTS.md` 中 EC、自动永恒、存档归属与 Playwright 相关事实。
3. Web Issue #69、已合并 PR #70/#72/#73。
4. `src/core/oreki-eternity-automation.js`、`src/core/oreki-managed-autobuyer-state.js` 与现有 Playwright 测试。

## 实施要求

- 优先复用 `reports/R118-01/evidence/web/save-after-first-eternity.txt` 和现有浏览器测试夹具建立最薄真实复现。
- 使用 Playwright Chromium 412×915、Android UA；记录 Console、pageerror、截图、关键存档字段和真实时间。
- 给出“导入存档路径”与“连续新档路径”双路径证据，验证 EC 完成数组、`et`、`maxEP`、`TimeStudy.reality`、`realities` 和 `userClosed`。
- 如定位到真实缺口，做最小生产修复和针对性测试；不写假资源、假完成标记或直接改 `realities`。
- 运行受影响 Node 检查与真实浏览器定向测试；完整新档 180 分钟不作为本子任务前置，但可说明后续 Lead 长跑入口。
- 不部署 Pages、不创建 PR、不合并；Lead 独占最终验收和部署。

## 报告

在本人工作树写 `reports/R120-01/web-ec69-agent.md`，包含源 SHA、修改文件、根因、测试/真实运行命令、关键读数、截图与 Console 索引、`PASS / FAIL / BLOCKED / NOT RUN`、剩余风险。

完成时提交中文 Commit，并把 Commit SHA、报告路径和证据摘要发给 Lead。
