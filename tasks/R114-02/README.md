# R114-02 任务台账（2026-11-16 起）

## 本轮定位
把已实测 114.4 分钟真实通关的 Android 版本，经正式候选 → 8 项 AVD → 发布级 180 分钟 → release-gate → 四渠道，交付为合格稳定版；Android/Web 行为等价与 Wiki/FACTS/架构迁移不抢资源并行。

## 已完成（真实证据）
| 项 | 状态 | 证据 |
|---|---|---|
| 30210001 candidate（正式链路） | **PASS** | run 43735315296 + 43737843028（同 APK），verify 43738245605；APK a12b5cd620280465805ec844ea9a8554277e51d87d769dde4120fa5db842da87；v2+v3（--min-sdk-version 24）；证书 95960bce…3197 |
| 8 项 AVD acceptance | **PASS** | PR #123 已合并 2fabcc46；docs/avd-acceptance/2026-11-16-a12b5cd6/（avd-gate-report、acceptance-input、截图、marker 摘录） |
| Web 发布级 180 分钟 | **PASS（32.2 分钟）** | source fffd66f；evidence commit 48c81dd0 已是 Web main 祖先（PR #43 → 79dbeb58） |
| R114-02 三条架构专线（AGP/R8/build_mod） | 持续 | 已合并 #122/#125/#127/#124；待发布后 #126/#129/#130/#131/#132 |

## 进行中（关键路径）
- **Android candidate a12b5cd6 发布级 180 分钟真新档**：ad-r114-run-candidate.service，01:10:42 起，预计 04:10:42 结束；监听作业 bash-d420249c89984291。

## 待办（04:10 后）
1. 抽取 Android completion 证据（reports/R114-01/build_completion_evidence.py）并提交为 evidence commit B（须为 main 祖先）。
2. `build_acceptance_json.py --evidence-commit B` 生成 acceptance.json（commit A，含 Android+Web 两个 completion_runs）。
3. dispatch release-gate-unified（candidate 43737843028 / verify 43738245605 / sha a12b5cd6… / acceptance commit A / delivery_tool_sha db64a94e / confirm=VERIFY-ONLY）→ 程序化审批 android-release-review。
4. 通过后 release-unified 同输入 confirm=PUBLISH-STABLE → 审批 stable-release（gate/publish）。
5. 四渠道 SHA-256 一致性核验并记录 URL/路径。
6. 发布后合并 #126/#129/#130/#131/#132，再评估 D1。

## 余额与时段
- 2026-11-16 02:0x 北京时间：低谷（周一 09:00–12:00、14:00–18:00 为高峰）。
- DeepSeek 余额：本机 shell 无 API key，`GET /user/balance` 无法查询 → **BALANCE_UNKNOWN**（不伪造；如用户收到低余额短信立即安全暂停）。