import { expect, test } from "@playwright/test";

test("最近重置沿用原版展开偏好并兼容旧汉化键", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  async function importSave(expanded, legacyExpanded) {
    const imported = await page.evaluate(({ expanded, legacyExpanded }) => {
      const fixture = GameSaveSerializer.deserialize(GameSaveSerializer.serialize(player));
      fixture.infinities = new Decimal(1);
      fixture.shownRuns = { Infinity: expanded };
      if (typeof legacyExpanded === "boolean") fixture.shownRuns.无限 = legacyExpanded;
      const loaded = GameStorage.import(GameSaveSerializer.serialize(fixture));
      Tab.statistics["prestige runs"].show(true);
      return loaded;
    }, { expanded, legacyExpanded });
    expect(imported).toBe(true);
  }

  await importSave(true);

  const header = page.locator(".c-past-runs-header", { hasText: "次无限" });
  const list = header.locator("+ div");
  await expect(list).toBeVisible();
  await header.click();
  await expect(list).toBeHidden();
  expect(await page.evaluate(() => player.shownRuns.Infinity)).toBe(false);

  await importSave(false, true);
  await expect(list).toBeVisible();
  await header.click();
  await expect(list).toBeHidden();
  expect(await page.evaluate(() => ({
    expanded: player.shownRuns.Infinity,
    hasLegacy: Object.hasOwn(player.shownRuns, "无限"),
  }))).toEqual({ expanded: false, hasLegacy: false });
});
