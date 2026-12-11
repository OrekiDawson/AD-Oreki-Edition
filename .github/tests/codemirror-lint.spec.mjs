import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/lint-fixture", route => route.fulfill({
    contentType: "text/html",
    body: "<!doctype html><meta charset=utf-8><div id='editor'></div>",
  }));
  await page.goto("/lint-fixture");
  await page.evaluate(async () => {
    const { default: CodeMirror } = await import("/modules/codemirror/codemirror.js");
    await import("/modules/codemirror/lint.js");
    const editor = CodeMirror(document.getElementById("editor"), { value: "abc def ghi" });
    const jobs = [];
    const diagnostic = (message, from = 0, to = 3, severity = "error") => ({
      from: CodeMirror.Pos(0, from),
      to: CodeMirror.Pos(0, to),
      message,
      severity,
    });
    window.lintFixture = {
      editor,
      CodeMirror,
      jobs,
      diagnostic,
      configure(mode) {
        editor.setOption("lint", {
          lintOnChange: false,
          async: mode === "callback",
          getAnnotations: mode === "callback"
            ? (text, done) => jobs.push({ text, done })
            : text => new Promise(done => { jobs.push({ text, done }); }),
        });
      },
      latestMessages() {
        return editor.getAllMarks().map(mark => mark.__annotation.message);
      },
    };
  });
});

for (const mode of ["callback", "promise"]) {
  test(`旧编辑器诊断不能覆盖较新的结果（${mode}）`, async ({ page }) => {
    const latest = await page.evaluate(async selected => {
      const { editor, CodeMirror, jobs, diagnostic, configure, latestMessages } = lintFixture;
      configure(selected);
      editor.setValue("新文本");
      editor.performLint();
      jobs[1].done([diagnostic("最新诊断")]);
      await Promise.resolve();
      jobs[0].done([diagnostic("旧诊断")]);
      await Promise.resolve();
      const afterRace = latestMessages();
      editor.performLint();
      editor.replaceRange(" 再次编辑", { line: 0, ch: editor.getValue().length });
      jobs[2].done([diagnostic("修改前结果")]);
      await Promise.resolve();
      const afterEdit = latestMessages();
      editor.performLint();
      editor.swapDoc(new CodeMirror.Doc("打开另一个脚本"));
      jobs[3].done([diagnostic("旧脚本的诊断")]);
      await Promise.resolve();
      const afterSwap = latestMessages();
      editor.performLint();
      const disabledJob = jobs[4];
      editor.setOption("lint", false);
      configure(selected);
      disabledJob.done([diagnostic("旧选项结果")]);
      await Promise.resolve();
      return { afterRace, afterEdit, afterSwap, afterDisable: latestMessages() };
    }, mode);
    expect(latest).toEqual({ afterRace: ["最新诊断"], afterEdit: ["最新诊断"], afterSwap: [], afterDisable: [] });
  });
}

test("只合并完全重复的诊断，保留同类错误的不同位置与严重度", async ({ page }) => {
  await page.evaluate(() => {
    const { editor, diagnostic } = lintFixture;
    editor.setOption("lint", { getAnnotations: () => [
      diagnostic("重复", 0, 3, "warning"),
      diagnostic("重复", 0, 3, "warning"),
      diagnostic("重复", 4, 7, "warning"),
      diagnostic("重复", 0, 3, "error"),
    ] });
  });
  const marks = await page.evaluate(() => lintFixture.editor.getAllMarks().map(mark => {
    const { from, to, severity } = mark.__annotation;
    return [from.ch, to.ch, severity];
  }));
  expect(marks).toEqual(expect.arrayContaining([[0, 3, "warning"], [4, 7, "warning"], [0, 3, "error"]]));
  expect(marks).toHaveLength(3);
});
