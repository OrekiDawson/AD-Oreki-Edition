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


test("组字确认的释放与长按不会泄漏给换焦后的全局快捷键", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    const editor = document.createElement("input");
    const destination = document.createElement("button");
    document.body.append(editor, destination);
    let released = 0;
    let pressed = 0;
    GameKeyboard.bind("f8", () => { pressed++; }, "keydown");
    GameKeyboard.bind("f8", () => { released++; }, "keyup");

    const dispatch = (target, type, extra = {}) => target.dispatchEvent(new KeyboardEvent(type, {
      key: "F8", code: "F8", keyCode: 119, which: 119, bubbles: true, ...extra,
    }));
    editor.focus();
    editor.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    dispatch(editor, "keydown", { isComposing: true });
    editor.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    destination.focus();
    dispatch(destination, "keydown", { repeat: true });
    dispatch(destination, "keyup");
    const afterCandidate = { pressed, released };
    dispatch(destination, "keydown");
    dispatch(destination, "keyup");
    return { afterCandidate, afterNextPress: { pressed, released } };
  });

  expect(result.afterCandidate).toEqual({ pressed: 0, released: 0 });
  expect(result.afterNextPress).toEqual({ pressed: 1, released: 1 });
});

test("普通编辑按键换焦后直到释放都不触发全局快捷键", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    const editor = document.createElement("input");
    editor.id = "focus-test-editor";
    const button = document.createElement("button");
    button.id = "focus-test-button";
    document.body.append(editor, button);
    document.body.dataset.shortcutCalls = "";
    GameKeyboard.bind("f8", () => { document.body.dataset.shortcutCalls += "down "; }, "keydown");
    GameKeyboard.bind("f8", () => { document.body.dataset.shortcutCalls += "up "; }, "keyup");
  });
  await page.locator("#focus-test-editor").focus();
  await page.keyboard.down("F8");
  await page.locator("#focus-test-button").focus();
  await page.keyboard.down("F8");
  await page.keyboard.up("F8");
  await expect(page.locator("body")).toHaveAttribute("data-shortcut-calls", "");
  await page.keyboard.press("F8");
  await expect(page.locator("body")).toHaveAttribute("data-shortcut-calls", "down up ");
});

test("没有物理键标识的候选确认和取消各自保留名称窗口", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => Modal.changeName.show());
  const input = page.locator("input.c-modal-import__input");
  await input.fill("保留预编辑");
  for (const [key, keyCode] of [["Enter", 13], ["Escape", 27]]) {
    await input.evaluate((element, [candidateKey, candidateKeyCode]) => {
      element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      element.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Process", keyCode: 229, isComposing: true, bubbles: true,
      }));
      element.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
      element.dispatchEvent(new KeyboardEvent("keyup", {
        key: candidateKey, keyCode: candidateKeyCode, bubbles: true,
      }));
    }, [key, keyCode]);
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("保留预编辑");
  }
  await input.press("Enter");
  await expect(input).toBeHidden();
  expect(await page.evaluate(() => player.speedrun.name)).toBe("保留预编辑");
});

test("候选键释放兜底不会吞掉已按住的普通 Enter", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => Modal.changeName.show());
  const input = page.locator("input.c-modal-import__input");
  await input.fill("交叠按键");
  await page.keyboard.down("Enter");
  await input.evaluate(element => {
    element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    element.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Process", keyCode: 229, isComposing: true, bubbles: true,
    }));
    element.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    element.dispatchEvent(new KeyboardEvent("keyup", { key: "a", code: "KeyA", bubbles: true }));
  });
  await page.keyboard.up("Enter");
  await expect(input).toBeHidden();
  expect(await page.evaluate(() => player.speedrun.name)).toBe("交叠按键");
});

test("Shift 状态随真实组合键更新，进入编辑后释放", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.keyboard.down("Control");
  await page.keyboard.down("Alt");
  await page.keyboard.down("Shift");
  expect(await page.evaluate(() => ui.view.shiftDown)).toBe(true);
  await page.keyboard.up("Shift");
  expect(await page.evaluate(() => ui.view.shiftDown)).toBe(false);
  await page.keyboard.up("Alt");
  await page.keyboard.up("Control");

  await page.keyboard.down("Shift");
  expect(await page.evaluate(() => ui.view.shiftDown)).toBe(true);
  await page.evaluate(() => Modal.changeName.show());
  const input = page.locator("input.c-modal-import__input");
  await input.focus();
  expect(await page.evaluate(() => ui.view.shiftDown)).toBe(false);
  await page.keyboard.up("Shift");
  await page.keyboard.down("Shift");
  expect(await page.evaluate(() => ui.view.shiftDown)).toBe(false);
  await page.keyboard.up("Shift");
});

test("存档名称保留实际组字和 Unicode，下载名过滤路径字符", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => Tab.options.saving.show(true));

  const input = page.getByPlaceholder("自定义名称");
  await input.fill("云端/α:𠀀");
  await input.evaluate(element => element.setSelectionRange(2, 2));
  const devTools = await page.context().newCDPSession(page);
  await devTools.send("Input.imeSetComposition", { text: "存档", selectionStart: 2, selectionEnd: 2 });
  await page.evaluate(async () => {
    GameUI.update();
    await GameUI.flushPromise;
    await Vue.nextTick();
  });
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("云端存档/α:𠀀");
  expect(await input.evaluate(element => element.selectionStart)).toBe(4);
  expect(await page.evaluate(() => player.options.saveFileName)).toBe("");
  await devTools.send("Input.insertText", { text: "存档" });
  await input.press("Tab");
  await expect(input).toHaveValue("云端存档/α:𠀀");
  expect(await page.evaluate(() => player.options.saveFileName)).toBe("云端存档/α:𠀀");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "以文件形式导出" }).click(),
  ]);
  expect(download.suggestedFilename()).toContain("云端存档_α_𠀀");
  const filename = testInfo.outputPath("中文目录", "真实新档.txt");
  await download.saveAs(filename);
  await input.fill("临时名称");
  await input.press("Tab");
  await page.locator("input.c-file-import").setInputFiles(filename);
  await expect.poll(() => page.evaluate(() => player.options.saveFileName)).toBe("云端存档/α:𠀀");
});
