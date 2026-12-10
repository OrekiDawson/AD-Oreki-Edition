import { expect, test } from "@playwright/test";

test("unlock reads preserve a low fixed crunch amount after a save reload", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  expect(await page.evaluate(() => ({
    isDefaultMode: player.auto.bigCrunch.mode === AUTO_CRUNCH_MODE.X_HIGHEST,
    defaultThreshold: player.auto.bigCrunch.xHighest.toNumber(),
  }))).toEqual({ isDefaultMode: true, defaultThreshold: 10 });

  await page.evaluate(() => {
    OrekiSmartExecutor.setEnabled(false);
    Autobuyer.bigCrunch.mode = AUTO_CRUNCH_MODE.AMOUNT;
    Autobuyer.bigCrunch.amount = new Decimal(5);
    player.auto.bigCrunch.lastTick = 0;
    GameStorage.save();
  });
  await page.reload();
  await expect(page.locator("#loading")).toBeHidden();
  const settings = await page.evaluate(() => {
    const buyer = Autobuyer.bigCrunch;
    // Isolate the unlock getter without changing challenge completion or rewards.
    Object.defineProperty(buyer, "canBeUpgraded", { configurable: true, value: true });
    try {
      return { unlocked: buyer.isUnlocked, fixedMode: buyer.mode === AUTO_CRUNCH_MODE.AMOUNT,
        amount: buyer.amount.toNumber() };
    } finally {
      delete buyer.canBeUpgraded;
    }
  });
  expect(settings).toEqual({ unlocked: true, fixedMode: true, amount: 5 });
});

test("early infinity progress compares the two saves' crunch upgrades", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    const { ProgressChecker } = await import("/src/core/storage/progress-checker.js");
    const makeSave = interval => ({
      ...Player.defaultStart,
      infinities: "1",
      auto: { bigCrunch: interval === undefined ? {} : { interval } },
    });
    const untouched = makeSave(150000);
    const upgraded = makeSave(200);
    return {
      earlierFirst: ProgressChecker.compareSaveProgress(untouched, upgraded),
      laterFirst: ProgressChecker.compareSaveProgress(upgraded, untouched),
      legacyScoreFinite: Number.isFinite(ProgressChecker.getCompositeProgress(makeSave(undefined))),
    };
  });
  expect(result).toEqual({ earlierFirst: 1, laterFirst: -1, legacyScoreFinite: true });
});
