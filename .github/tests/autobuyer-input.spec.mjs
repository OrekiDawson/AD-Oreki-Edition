import { test, expect } from "@playwright/test";

test("自动购买器字段离开焦点后重新跟随游戏配置", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    GameIntervals.stop();
    player.infinities = new Decimal(1);
    player.break = true;
    player.records.totalAntimatter = new Decimal("1e50");
    Autobuyer.bigCrunch.mode = AUTO_CRUNCH_MODE.TIME;
    Autobuyer.bigCrunch.time = 7;
    Tab.automation.autobuyers.show(true);
    GameUI.update();
  });
  const field = page.locator(".l-autobuyer-box__header").filter({ hasText: "自动大坍缩" })
    .locator("..").locator("input[data-v-autobuyer-input]");
  await expect(field).toHaveValue("7");
  await field.focus();
  await page.evaluate(() => {
    Autobuyer.bigCrunch.time = 13;
    GameUI.update();
  });
  await expect(field).toHaveValue("7");
  await field.blur();
  await page.evaluate(() => GameUI.update());
  await expect(field).toHaveValue("13");
});
