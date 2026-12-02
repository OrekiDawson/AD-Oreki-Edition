import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("终局公式外层对数底数错误必须被拒绝", () => {
  const data = JSON.parse(fs.readFileSync("src/core/oreki-tutorial-data.json", "utf8"));
  const chapter = data.chapters.find(item => item.stageKey === "doomed");
  const criterion = chapter.numbers.find(item => item.label === "终局判据");
  const original = "(以 10 为底的对数(以 10 为底的对数(";
  assert.equal(criterion.value.split(original).length, 2, "夹具必须恰好包含一次原版双层对数");
  criterion.value = criterion.value.replace(original, "(以 2 为底的对数(以 10 为底的对数(");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutorial-formula-"));
  try {
    const fixture = path.join(dir, "mutated.json");
    fs.writeFileSync(fixture, JSON.stringify(data));
    const result = spawnSync(process.execPath, ["scripts/validate_tutorial.mjs", fixture], { encoding: "utf8" });
    assert.equal(result.status, 1, result.stderr || result.stdout);
    assert.match(result.stdout, /FAIL.*7 终局.*终局公式或目标错误/u);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
