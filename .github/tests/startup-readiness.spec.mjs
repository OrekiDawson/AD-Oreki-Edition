import { test, expect } from "@playwright/test";

test("page assets can finish after game initialization without exposing the game early", async ({ page }) => {
  const assetReady = Promise.withResolvers();
  await page.route("**/public/images/stars-bg.webm", async route => {
    await assetReady.promise;
    await route.continue();
  });

  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect.poll(() => page.evaluate(() => GameUI.initialized)).toBe(true);
    expect(await page.evaluate(() => document.readyState)).toBe("interactive");
    await expect(page.locator("#ui-container")).toHaveCount(0);
    await expect(page.locator("#loading")).toBeVisible();
  } finally {
    assetReady.resolve();
  }

  await expect(page.locator("#ui-container")).toBeVisible();
  await expect(page.locator("#loading")).toBeHidden();
});

test("failed save reads report a startup error and leave the game stopped", async ({ page }) => {
  await page.addInitScript(() => {
    const getItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function(key) {
      if (key === "dimensionSave") throw new DOMException("测试存档读取失败", "SecurityError");
      return getItem.call(this, key);
    };
  });

  const originalError = page.waitForEvent("pageerror");
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("游戏未能启动");
  await expect(page.locator("#ui-container")).toHaveCount(0);
  expect(await page.evaluate(() => ({
    initialized: GameUI.initialized,
    gameLoopRequested: GameIntervals.gameLoop.isRequested,
  }))).toEqual({ initialized: false, gameLoopRequested: false });
  expect((await originalError).message).toContain("测试存档读取失败");
});

for (const strictWritesAvailable of [true, false]) {
  test(`Android journal startup with strict writes ${strictWritesAvailable ? "available" : "unavailable"}`, async ({
    page, baseURL,
  }) => {
    await page.addInitScript(available => {
      Object.defineProperty(window, "__TAURI_INTERNALS__", { value: {} });
      if (!available) {
        Object.defineProperty(IDBTransaction.prototype, "durability", { get: () => "relaxed" });
      }
    }, strictWritesAvailable);
    const journalReady = Promise.withResolvers();
    const journalRequested = Promise.withResolvers();
    await page.route("**/oreki-android-save-journal.js", async route => {
      journalRequested.resolve();
      await journalReady.promise;
      await route.continue();
    });

    const androidURL = new URL(baseURL);
    androidURL.hostname = "tauri.localhost";
    try {
      await page.goto(androidURL.href, { waitUntil: "load" });
      await journalRequested.promise;
      // Cross the old load callback's 500 ms delay while the journal is still unavailable.
      await page.waitForTimeout(600);
      expect(await page.evaluate(() => GameUI.initialized)).toBe(false);
      await expect(page.locator("#ui-container")).toHaveCount(0);
      await expect(page.locator("#loading")).toBeVisible();
    } finally {
      journalReady.resolve();
    }

    if (strictWritesAvailable) {
      await expect(page.locator("#ui-container")).toBeVisible();
      await expect(page.locator("#loading")).toBeHidden();
    } else {
      await expect(page.getByRole("alert")).toContainText("无法打开持久存档，游戏已暂停");
      await expect(page.locator("#ui-container")).toHaveCount(0);
      expect(await page.evaluate(() => GameUI.initialized)).toBe(false);
    }
  });
}
