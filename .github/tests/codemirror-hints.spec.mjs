import { expect, test } from "@playwright/test";

test("两个自动机编辑器同时补全时各自引用自己的候选列表", async ({ page }) => {
  await page.route("**/editor-hints-fixture", route => route.fulfill({
    contentType: "text/html",
    body: "<!doctype html><meta charset=utf-8><div id='first'></div><div id='second'></div>",
  }));
  await page.goto("/editor-hints-fixture");
  const result = await page.evaluate(async () => {
    const { default: CodeMirror } = await import("/modules/codemirror/codemirror.js");
    await import("/modules/codemirror/show-hint.js");

    function openEditor(container, list) {
      const editor = CodeMirror(document.getElementById(container), {});
      editor.showHint({
        hint: () => ({ list, from: editor.getCursor(), to: editor.getCursor() }),
        closeOnUnfocus: false,
      });
      return editor;
    }

    const first = openEditor("first", ["FIRST", "FIRST2"]);
    const second = openEditor("second", ["SECOND", "SECOND2"]);
    const input1 = first.getInputField();
    const input2 = second.getInputField();
    const owner1 = input1.getAttribute("aria-owns");
    const owner2 = input2.getAttribute("aria-owns");
    function activeHint(input) {
      return document.getElementById(input.getAttribute("aria-activedescendant"))?.textContent;
    }
    const firstItem = activeHint(input1);
    const secondItem = activeHint(input2);
    first.closeHint();

    return {
      IDsUnique: Boolean(owner1 && owner2 && owner1 !== owner2),
      firstItem,
      secondItem,
      firstGone: !document.getElementById(owner1) && !input1.hasAttribute("aria-owns"),
      secondSurvives: activeHint(input2) === "SECOND" && Boolean(document.getElementById(owner2)),
    };
  });

  expect(result).toEqual({
    IDsUnique: true, firstItem: "FIRST", secondItem: "SECOND", firstGone: true, secondSurvives: true,
  });
});
