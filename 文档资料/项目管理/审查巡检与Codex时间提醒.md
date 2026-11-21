# 跨仓 Issues/PR 巡检与 Codex 时间提醒

## 两种时钟

- **外部 GitHub Actions 巡检**：工作区每小时 UTC 17、47 分钟（约每 30 分钟）读取 Android/Web/Wiki 未关闭 Issue 和 PR。时钟由 GitHub 托管，可能延迟，只有该工作流被合并到默认分支并成功运行后才实际生效。
- **Codex 内部时间提醒**：受信任项目的 .codex/config.toml 启用 current_time_reminder，间隔 300 秒，使用系统时钟，采用 after_user_or_tool_output，sleep_tool=false。只在后续推理请求边界出现，不独立唤醒已停止的 Agent，不等同于持续监控或自动化调度。

## GitHub 巡检输出

工作流：.github/workflows/跨仓IssuePR巡检.yml

脚本：scripts/巡检议题与合并请求.mjs

结果写入：[Workspace Issue #20](https://github.com/OrekiDawson/AD-Oreki-Edition-Workspace/issues/20) 的单条带标记托管评论。没有状态变化时不更新，避免反复产生通知。

巡检内容：

- 所有未关闭 PR 的 Draft、最后更新时间、负责人、CI 和 Review 状态。
- Draft 两小时未更新标记 DRAFT STALE；并不意味着可合并，历史容器和真实失败候选也可能需要保持 Draft。
- 48 小时未更新的 Issue 及带 P0/P1 等高优先级标签的 Issue。
- 数据无法完整读取时标记 BLOCKED，不能将未知状态当作 PASS。

巡检不做以下操作：启动 Codex、改变 Goal、分配编号、唤醒 Subagent、触发 Kody、重连 Provider、推送/合并 PR、发布或修改其他仓库。Lead 在获授权会话内根据 Issue #20 的队列处理每个真实阻断和下一动作；定时巡检不是审查或功能验收。

工作流仅使用本仓 github.token 写本仓 Issue 评论，其他仓库只读；如果访问权限不足，记录 BLOCKED 并在工作流日志报告。不得为解决权限不足未经批准添加跨仓 PAT 或扩大 GitHub App 权限。

## 启用与验证

PR 合并并通过实际 Required Checks 后，进入 GitHub Actions 的「跨仓 Issue 与 PR 定时巡检」，执行一次 workflow_dispatch。检查：

1. 流水线与定向测试 PASS。
2. Issue #20 中存在唯一的自动巡检评论。
3. 无变化的第二次运行不重复新增评论。
4. 目标仓库读权限不足时报告 BLOCKED，不伪造正常。
5. 没有自动 Kody 评论或 PR 状态变更。

定向离线测试：

node --test scripts/tests/巡检议题与合并请求.test.mjs scripts/tests/配置Codex时间提醒.test.mjs

Codex 项目配置只在 Codex 信任该项目并支持这项配置时加载。若需对 Android/Web/Wiki 独立工作树以及所有 Codex 会话启用，则在开发机器上运行：

node scripts/配置Codex时间提醒.mjs --dry-run

确认后：

node scripts/配置Codex时间提醒.mjs

该安装器只修改用户当前 Codex home 的 config.toml，保留已有模型与 Provider 配置；写入前备份，执行 codex features list 验证，失败自动恢复旧文件。必须在用户机器上实际执行并核验，不能因为安装器已提交就声明本机全局配置 PASS。

## 关闭与回滚

- 巡检：禁用对应 GitHub Actions 工作流或回滚该工作流，现有队列与历史评论仍保留。
- Codex：在 .codex/config.toml 将 enabled 改为 false；若运行过全局安装器，恢复生成的 config.toml.backup-*，或只修改其中的 features.current_time_reminder 段。
- 两者均不允许通过空轮询或收费 Agent 来补偿定时器失效。

## 执行周期

每轮 Lead 开始、收到重要 Subagent/CI 结果、结束用户可见回合时继续检查相关 PR。外部半小时巡检负责发现遗漏，不能取代 Lead 对实际代码、Kody Threads、真实游戏验收与发布门禁的判断。