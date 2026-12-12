import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const command = fileURLToPath(new URL("../renumber_tutorial_chapters.mjs", import.meta.url));

function makeFixture(t, chapters) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "oreki-tutorial-renumber-test-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const file = path.join(directory, "tutorial.json");
  const original = JSON.stringify({ chapters }, null, 4) + "\n";
  fs.writeFileSync(file, original);
  return {
    directory,
    file,
    original,
    run: (options = []) => spawnSync(process.execPath, [...options, command, "--file", file, "--apply"],
      { encoding: "utf8" }),
    contents: () => fs.readFileSync(file, "utf8"),
  };
}

test("尾部草稿最终写入正式编号且保留逐字备份", t => {
  const fixture = makeFixture(t, [
    { id: "ch00", title: "第 0 章" },
    { title: "第 ? 章（草稿）", draft: true },
  ]);
  const result = fixture.run();
  assert.equal(result.status, 0, result.stderr);
  const { chapters } = JSON.parse(fixture.contents());
  assert.equal(chapters[1].id, "ch01");
  assert.equal(chapters[1].title, "第 1 章（草稿）");
  assert.equal(fs.readFileSync(fixture.file + ".bak", "utf8"), fixture.original);
});

test("插入无旧编号的草稿仍将引用指回原来的章节", t => {
  const fixture = makeFixture(t, [
    { id: "ch00", next: "见第 1 章。" },
    { id: "chXX", title: "第 ? 章（草稿）" },
    { id: "ch01", title: "第 1 章（内容）" },
  ]);
  const result = fixture.run();
  assert.equal(result.status, 0, result.stderr);
  const { chapters } = JSON.parse(fixture.contents());
  assert.equal(chapters[0].next, "见第 2 章。");
  assert.equal(chapters[2].title, "第 2 章（内容）");
});

test("非草稿章节编号无效时保留正文且不创建备份", t => {
  const fixture = makeFixture(t, [{ id: "ch00" }, { id: "chO2" }]);
  const result = fixture.run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /chapters\[1\].*chO2/u);
  assert.equal(fixture.contents(), fixture.original);
  assert.equal(fs.existsSync(fixture.file + ".bak"), false);
});

test("限制性 umask 下仍保留教程正文原权限", { skip: process.platform === "win32" }, t => {
  const fixture = makeFixture(t, [{ id: "ch00" }, { id: "chXX" }]);
  fs.chmodSync(fixture.file, 0o644);
  const result = fixture.run(["--import=data:text/javascript,process.umask(0o077)"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.statSync(fixture.file).mode & 0o777, 0o644);
});

test("重复旧编号和已删除章节的残留引用都阻止写入", async t => {
  await t.test("旧编号重复", t => {
    const fixture = makeFixture(t, [{ id: "ch00" }, { id: "ch0" }]);
    const result = fixture.run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /重复.*旧章节编号/u);
    assert.equal(fixture.contents(), fixture.original);
  });
  await t.test("旧编号已删除", t => {
    const fixture = makeFixture(t, [{ id: "ch00", next: "见第 1 章。" }, { id: "ch02" }]);
    const result = fixture.run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /chapters\[0\]\(ch00\)\.next: 第 1 章/u);
    assert.equal(fixture.contents(), fixture.original);
  });
});

test("最终替换失败时保留原件及备份并清理暂存文件", t => {
  const fixture = makeFixture(t, [{ id: "ch00" }, { id: "chXX" }]);
  const failReplacement = [
    'import fs from "node:fs";',
    'const rename = fs.renameSync.bind(fs);',
    'fs.renameSync = (source, target) => {',
    '  if (target.endsWith("tutorial.json")) throw new Error("模拟最终替换失败");',
    '  return rename(source, target);',
    '};',
  ].join("\n");
  const result = fixture.run(["--import", "data:text/javascript," + encodeURIComponent(failReplacement)]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /模拟最终替换失败/u);
  assert.equal(fixture.contents(), fixture.original);
  assert.equal(fs.readFileSync(fixture.file + ".bak", "utf8"), fixture.original);
  assert.deepEqual(fs.readdirSync(fixture.directory).sort(), ["tutorial.json", "tutorial.json.bak"]);
});


test("同一实际文件的两个写入进程不能交错替换正文与备份", t => {
  const fixture = makeFixture(t, [{ id: "ch00" }, { id: "chXX" }]);
  const interleave = [
    'import fs from "node:fs";',
    'import { spawnSync } from "node:child_process";',
    'const rename = fs.renameSync.bind(fs);',
    'fs.renameSync = (source, target) => {',
    '  if (target.endsWith(".bak")) {',
    '    const competing = spawnSync(process.execPath, process.argv.slice(1), { encoding: "utf8" });',
    '    if (competing.status !== 1 || !/并发写入/u.test(competing.stderr)) {',
    '      throw new Error("第二个写进程未被拒绝，退出码 " + competing.status);',
    '    }',
    '  }',
    '  return rename(source, target);',
    '};',
  ].join("\n");
  const result = fixture.run(["--import", "data:text/javascript," + encodeURIComponent(interleave)]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(fixture.contents()).chapters[1].id, "ch01");
  assert.equal(fs.readFileSync(fixture.file + ".bak", "utf8"), fixture.original);
  assert.deepEqual(fs.readdirSync(fixture.directory).sort(), ["tutorial.json", "tutorial.json.bak"]);
});

test("提交前原路径解析结果变化时保留正文和已有备份", t => {
  const fixture = makeFixture(t, [{ id: "ch00" }, { id: "chXX" }]);
  const backup = fixture.file + ".bak";
  fs.writeFileSync(backup, "上次备份");
  const redirectedPath = [
    'import fs from "node:fs";',
    'import path from "node:path";',
    'const resolve = fs.realpathSync.bind(fs);',
    'const input = process.argv[process.argv.indexOf("--file") + 1];',
    'let inputResolutions = 0;',
    'fs.realpathSync = (file, options) => {',
    '  const resolved = resolve(file, options);',
    '  if (file === input && ++inputResolutions > 1) return path.join(path.dirname(resolved), "different.json");',
    '  return resolved;',
    '};',
  ].join("\n");
  const result = fixture.run(["--import", "data:text/javascript," + encodeURIComponent(redirectedPath)]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /源路径在处理期间改指其他文件/u);
  assert.equal(fixture.contents(), fixture.original);
  assert.equal(fs.readFileSync(backup, "utf8"), "上次备份");
  assert.deepEqual(fs.readdirSync(fixture.directory).sort(), ["tutorial.json", "tutorial.json.bak"]);
});
