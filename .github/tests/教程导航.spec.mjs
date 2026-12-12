import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    GameIntervals.stop();
    Modal.orekiTutorial.show();
  });
  await expect(page.locator(".c-oreki-tut")).toBeVisible();
});

test("窄屏阅读附录时目录只高亮并显示当前附录", async ({ page }) => {
  const nav = page.locator(".c-oreki-tut__nav");
  const appendix = nav.locator(".c-oreki-tut__nav-btn--apx").last();
  // 由组件处理真实点击；避免 Playwright 为使按钮可点击预先滚动目录。
  await appendix.evaluate(button => button.click());
  const active = nav.locator(".c-oreki-tut__nav-btn--active");
  await expect(active).toHaveCount(1);
  await expect(active).toHaveClass(/c-oreki-tut__nav-btn--apx/u);
  await expect(appendix).toBeInViewport({ ratio: 0.7 });
});

test("首次无限触发教程自动换章时回到新章开头", async ({ page }) => {
  const content = page.locator(".c-oreki-tut__scroll");
  const header = page.locator(".c-oreki-tut__head-title");
  const original = await header.innerText();
  const position = await content.evaluate(element => {
    element.scrollTop = 310;
    return element.scrollTop;
  });
  expect(position).toBeGreaterThan(0);

  await page.evaluate(async () => {
    // 只给浏览器组件测试提供首次无限已完成的状态，无存档或通关验收输出。
    player.infinities = new Decimal(1);
    for (let frame = 0; frame < 15; frame++) {
      GameUI.update();
      await GameUI.flushPromise;
    }
  });
  await expect(header).not.toHaveText(original);
  await expect.poll(() => content.evaluate(element => element.scrollTop)).toBe(0);
});
