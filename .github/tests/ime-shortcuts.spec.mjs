import { expect, test } from "@playwright/test";

test("IME candidate confirmation preserves text editing and suppresses game shortcuts", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();

  const shortcuts = await page.evaluate(() => {
    const editor = document.createElement("div");
    editor.contentEditable = "true";
    document.body.append(editor);
    let executions = 0;
    GameKeyboard.bind("f8", () => { executions++; }, "keydown");
    const pressF8 = element => element.dispatchEvent(new KeyboardEvent("keydown", {
      key: "F8", code: "F8", keyCode: 119, which: 119, bubbles: true,
    }));
    pressF8(document.body);
    const beforeEditing = executions;
    editor.focus();
    pressF8(editor);
    const duringEditing = executions;
    editor.remove();
    pressF8(document.body);
    return { beforeEditing, duringEditing, afterEditing: executions };
  });
  expect(shortcuts).toEqual({ beforeEditing: 1, duringEditing: 1, afterEditing: 2 });

  await page.evaluate(() => Modal.changeName.show());
  const input = page.locator("input.c-modal-import__input");
  await expect(input).toBeVisible();
  await input.fill("简体中文");
  await input.evaluate(element => {
    element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    element.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter", code: "Enter", keyCode: 229, isComposing: true, bubbles: true,
    }));
    element.dispatchEvent(new CompositionEvent("compositionend", { data: "简体中文", bubbles: true }));
    element.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Enter", code: "Enter", keyCode: 13, bubbles: true,
    }));
  });
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("简体中文");
  await input.press("Enter");
  await expect(input).toBeHidden();
  expect(await page.evaluate(() => player.speedrun.name)).toBe("简体中文");
});

test("Chromium composition retains the edit and caret during a game UI update", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => Modal.changeName.show());

  const input = page.locator("input.c-modal-import__input");
  await input.fill("前缀后缀");
  await input.evaluate(element => {
    element.setSelectionRange(2, 2);
    element.addEventListener("compositionstart", event => {
      if (event.isTrusted) element.dataset.testComposition = "started";
    }, { once: true });
  });
  const devTools = await page.context().newCDPSession(page);
  await devTools.send("Input.imeSetComposition", { text: "拼音", selectionStart: 2, selectionEnd: 2 });
  await expect(input).toHaveAttribute("data-test-composition", "started");
  await expect(input).toHaveValue("前缀拼音后缀");

  await page.evaluate(async () => {
    GameUI.update();
    await GameUI.flushPromise;
    await Vue.nextTick();
  });
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("前缀拼音后缀");
  expect(await input.evaluate(element => element.selectionStart)).toBe(4);

  await devTools.send("Input.imeSetComposition", { text: "", selectionStart: 0, selectionEnd: 0 });
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("前缀后缀");
});
