import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/shortcut-fixture", route => route.fulfill({
    contentType: "text/html",
    body: "<!doctype html><meta charset=utf-8><button id='scope'>快捷键测试</button>",
  }));
  await page.goto("/shortcut-fixture");
});

test("快捷键序列的内部步骤不覆盖独立键的触发回调", async ({ page }) => {
  const delivered = await page.evaluate(async () => {
    const { default: Mousetrap } = await import("/modules/mousetrap.js");
    const trap = new Mousetrap(document.querySelector("#scope"));
    const calls = [];
    trap.bind("a", () => calls.push("单独 a"));
    trap.bind("a b", () => calls.push("序列 a b"));
    trap.trigger("a");
    trap.trigger("a b");
    trap.trigger("b");
    trap.unbind("a b");
    trap.trigger("a");
    return calls;
  });
  expect(delivered).toEqual(["单独 a", "序列 a b", "单独 a"]);
});

test("释放修饰键时优先匹配仍按住的组合，未绑定组合时保留单键处理", async ({ page }) => {
  await page.evaluate(async () => {
    const { default: Mousetrap } = await import("/modules/mousetrap.js");
    const trap = new Mousetrap(document.querySelector("#scope"));
    window.events = [];
    trap.bind("shift", () => window.events.push("单独 Shift"), "keyup");
    trap.bind("ctrl+shift", () => window.events.push("Ctrl+Shift"), "keyup");
  });
  await page.locator("#scope").focus();
  await page.keyboard.down("Control");
  await page.keyboard.down("Shift");
  await page.keyboard.up("Shift");
  await page.keyboard.up("Control");
  await page.keyboard.down("Alt");
  await page.keyboard.down("Shift");
  await page.keyboard.up("Shift");
  await page.keyboard.up("Alt");
  await page.keyboard.press("Shift");
  expect(await page.evaluate(() => window.events)).toEqual(["Ctrl+Shift", "单独 Shift", "单独 Shift"]);
});

test("解绑组合键后恢复独立修饰键释放，重新绑定后组合键优先", async ({ page }) => {
  await page.evaluate(async () => {
    const { default: Mousetrap } = await import("/modules/mousetrap.js");
    const trap = new Mousetrap(document.querySelector("#scope"));
    window.events = [];
    trap.bind("shift", () => window.events.push("单独 Shift"), "keyup");
    const bindCombo = () => trap.bind("ctrl+shift", () => window.events.push("Ctrl+Shift"), "keyup");
    bindCombo();
    trap.unbind("ctrl+shift", "keyup").trigger("ctrl+shift", "keyup");
    window.bindCombo = bindCombo;
  });
  await page.locator("#scope").focus();

  async function releaseShiftWithControl() {
    await page.keyboard.down("Control");
    await page.keyboard.press("Shift");
    await page.keyboard.up("Control");
  }

  await releaseShiftWithControl();
  await page.evaluate(() => window.bindCombo());
  await releaseShiftWithControl();

  expect(await page.evaluate(() => window.events)).toEqual(["单独 Shift", "Ctrl+Shift"]);
});
