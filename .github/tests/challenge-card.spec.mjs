import { test, expect } from "@playwright/test";

test("永恒挑战满级后移除下一档目标，仍显示完成次数", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    GameIntervals.stop();
    player.challenge.eternity.unlocked = 1;
    player.eternityChalls.eterc1 = EternityChallenge(1).maxCompletions - 1;
    Tab.challenges.eternity.show(true);
    GameUI.update();
  });
  const box = page.locator(".c-challenge-box--eternity")
    .filter({ has: page.getByText("永恒挑战1", { exact: true }) });
  await expect(box.getByText(/目标：/u)).toBeVisible();
  await expect(box.getByText("已完成 4 次")).toBeVisible();

  await page.evaluate(() => {
    player.eternityChalls.eterc1 = EternityChallenge(1).maxCompletions;
    GameUI.update();
  });
  await expect(box.getByText("已完成 5 次")).toBeVisible();
  await expect(box.getByText(/目标：/u)).toHaveCount(0);
  await expect(box.getByText("下一级", { exact: true })).toHaveCount(0);
});
