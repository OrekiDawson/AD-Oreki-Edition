import { expect, test } from "@playwright/test";

test("佩勒末日仅保留普通无限升级时不清除已购普通升级", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const upgrades = await page.evaluate(() => {
    GameIntervals.stop();
    player.celestials.pelle.doomed = true;
    player.celestials.pelle.upgrades = new Set([PelleUpgrade.keepInfinityUpgrades.id]);
    player.infinityUpgrades = new Set(["timeMult", "dimMult", "totalMult", "currentMult"]);
    player.infinityRebuyables = [2, 3, 4];
    playerInfinityUpgradesOnReset();
    return { ids: [...player.infinityUpgrades], repeatable: player.infinityRebuyables };
  });
  expect(upgrades).toEqual({ ids: ["timeMult", "dimMult"], repeatable: [0, 0, 0] });
});
