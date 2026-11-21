import test from "node:test";
import assert from "node:assert/strict";
import { configure } from "../配置Codex时间提醒.mjs";

test("只追加时间提醒，不修改已有 DeepSeek 与审批配置", () => {
  const source = [
    'model_provider = "deepseek"',
    'approval_policy = "on-request"',
    "[model_providers.deepseek]",
    'base_url = "https://example.test"',
    "",
  ].join("\n");
  const output = configure(source);
  assert.match(output, /model_provider = "deepseek"/u);
  assert.match(output, /approval_policy = "on-request"/u);
  assert.match(output, /base_url = "https:\/\/example.test"/u);
  assert.match(output, /\[features.current_time_reminder\]/u);
  assert.match(output, /reminder_interval_seconds = 300/u);
  assert.match(output, /sleep_tool = false/u);
});
test("替换已有提醒段并保留后续配置段与其他内容", () => {
  const source = [
    "[features.current_time_reminder]",
    "enabled = false",
    "reminder_interval_seconds = 5",
    "",
    "[model_providers.deepseek]",
    'base_url = "https://example.test"',
    "",
  ].join("\n");
  const result = configure(source);
  assert.match(result, /enabled = true/u);
  assert.doesNotMatch(result, /reminder_interval_seconds = 5\b/u);
  assert.match(result, /\[model_providers.deepseek\]/u);
  assert.equal((result.match(/\[features.current_time_reminder\]/gu) ?? []).length, 1);
  assert.equal(configure(result), result);
});
test("拒绝冲突的旧式布尔配置及重复段", () => {
  assert.throws(() => configure("[features]\ncurrent_time_reminder = true\n"), /旧式/u);
  assert.throws(() => configure(
    "[features.current_time_reminder]\nenabled=true\n[features.current_time_reminder]\nenabled=false\n",
  ), /重复/u);
});

test("保护带注释的 Provider 表头与 TOML 数组表，不丢失任何后续配置", () => {
  const source = [
    "[features.current_time_reminder] # 旧提醒",
    "enabled = false",
    "",
    "[model_providers.deepseek] # 自定义 Provider",
    'base_url = "https://example.test"',
    "",
    "[[skills.config]]",
    'path = "skills/chinese"',
    'enabled = true',
    "",
  ].join("\n");
  const result = configure(source);
  assert.match(result, /\[model_providers.deepseek\] # 自定义 Provider/u);
  assert.match(result, /base_url = "https:\/\/example.test"/u);
  assert.match(result, /\[\[skills.config\]\]/u);
  assert.match(result, /path = "skills\/chinese"/u);
  assert.equal(configure(result), result);
});
test("已有时间段的未知字段和注释仍予保留，重复目标键拒绝修改", () => {
  const source = [
    "[features.current_time_reminder]",
    "# 只解释时间提醒",
    "enabled = false",
    'local_note = "keep"',
    "",
    "[model_providers.deepseek] # comment",
    'base_url = "https://example.test"',
    "",
  ].join("\n");
  const result = configure(source);
  assert.match(result, /# 只解释时间提醒/u);
  assert.match(result, /local_note = "keep"/u);
  assert.match(result, /\[model_providers.deepseek\] # comment/u);
  assert.throws(() => configure(
    "[features.current_time_reminder]\nenabled=false\nenabled=true\n",
  ), /重复/u);
});
