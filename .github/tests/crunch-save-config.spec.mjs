import { expect, test } from "@playwright/test";

test("autobuyer integer fields commit full grouped numbers and reject rounded or malformed limits", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    const { default: AutobuyerInput } = await import("/src/components/tabs/autobuyers/AutobuyerInput.js");
    Object.defineProperty(window, "testAutobuyerLimit", { value: { limit: 7 } });
    const input = new Vue({
      render: h => h(AutobuyerInput, { props: { autobuyer: window.testAutobuyerLimit, property: "limit", type: "int" } }),
    }).$mount();
    input.$el.id = "autobuyer-limit-regression";
    document.body.append(input.$el);
  });
  const input = page.locator("#autobuyer-limit-regression");
  const commit = async (text, expected) => {
    await input.fill(text);
    await input.press("Tab");
    expect(await page.evaluate(() => window.testAutobuyerLimit.limit)).toBe(expected);
  };
  await commit(" 12,345 ", 12345);
  await commit("1,2", 12345);
  await commit("9007199254740993", 12345);
  await commit("20", 20);
});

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

test("现实初期的进度摘要显示膨胀时间与永恒点数", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    GameIntervals.stop();
    player.realities = 1;
    player.eternities = new Decimal(1);
    Currency.dilatedTime.value = new Decimal(100);
    Modal.catchup.show(0);
  });
  const suggestion = page.locator(".c-modal-away-progress .c-suggestion-text");
  await expect(suggestion).toContainText("长期的现实机器和本次现实中的膨胀时间和永恒点数");
});
