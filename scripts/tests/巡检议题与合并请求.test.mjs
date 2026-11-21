import test from "node:test";
import assert from "node:assert/strict";
import { REPOS, MARK, classify, checkStatus, render } from "../巡检议题与合并请求.mjs";

const NOW = Date.parse("2026-11-21T12:00:00Z");
const pr = {
  number: 226, title: "Kody 配额", draft: true,
  updated_at: "2026-11-21T09:00:00Z", assignees: [],
};

test("Draft 超过两小时应列入停滞清单，不能误报 Review PASS", () => {
  assert.equal(classify(pr, "PASS", "NOT RUN", NOW), "DRAFT STALE");
  assert.equal(classify({ ...pr, updated_at: "2026-11-21T11:00:00Z" }, "PASS", "NOT RUN", NOW), "DRAFT");
  assert.equal(classify({ ...pr, draft: false }, "PASS", "NOT RUN", NOW), "REVIEW PENDING");
  assert.equal(classify({ ...pr, draft: false }, "FAIL", "有 Review", NOW), "CI FAIL");
});
test("CI Skipped 和普通 Kody Review 都不能冒充 CI PASS", () => {
  const item = (conclusion, name = "Web 持续集成") => ({
    app: { slug: "github-actions" }, name, status: "completed", conclusion,
  });
  assert.equal(checkStatus([item("success")]), "PASS");
  assert.equal(checkStatus([item("failure")]), "FAIL");
  assert.equal(checkStatus([item("skipped")]), "BLOCKED");
  assert.equal(checkStatus([{...item("success"), status: "queued", conclusion: null}]), "PENDING");
  assert.equal(checkStatus([{ ...item("success"), app: {slug:"kody-ai"} }]), "NOT RUN");
});
test("相同状态的报告可幂等比较，不含动态时间戳", () => {
  const rows=REPOS.map(repo=>({
    repo, prs:[], issues:[], details:{},
  }));
  rows[0].prs=[pr];
  const a=render(rows,NOW),b=render(rows,NOW+60*1000);
  assert.equal(a,b);
  assert.ok(a.startsWith(MARK));
  assert.match(a,/DRAFT STALE/);
  assert.match(a,/未指派/);
  assert.match(a,/不自动派工、审查、合并、部署/);
});
test("只把 Issue 纳入 Issue 汇总，不把 PR 计入 Issues", () => {
  const rows=[{repo:REPOS[0],prs:[],issues:[{
    number:99,title:"P1 调度器",updated_at:"2026-11-18T08:00:00Z",
    labels:[{name:"P1"}]}],details:{}}];
  const out=render(rows,NOW);
  assert.match(out,/issues\/99/);
  assert.match(out,/超48小时未更新/);
});
