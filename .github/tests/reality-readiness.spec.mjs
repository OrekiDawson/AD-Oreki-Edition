import { test, expect } from "@playwright/test";

test("下一轮现实重新开始膨胀准备窗口", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const automation = OrekiRealityAutomation;
    function makeRealityAvailable() {
      Currency.eternityPoints.value = new Decimal("1e4000");
      player.records.thisReality.maxEP = Currency.eternityPoints.value;
      player.dilation.studies = [6];
    }
    player.realities = 1;
    makeRealityAvailable();
    automation._readySince = Date.now() - 60_000;
    automation._lastRealityAt = 0;
    const previousReady = automation._readySince;
    const settled = automation.tryReality();
    const realities = player.realities;
    const cleared = automation._readySince;
    // 再次满足条件即检查，中途没有一拍调用 shouldReality() 看到未就绪。
    makeRealityAvailable();
    automation._lastRealityAt = 0;
    const startedNext = automation.shouldReality();
    return { settled, realities, cleared, previousReady, currentReady: automation._readySince, startedNext };
  });

  expect(result.settled).toBe(true);
  expect(result.realities).toBeGreaterThan(1);
  expect(result.cleared).toBe(0);
  expect(result.startedNext).toBe(false);
  expect(result.currentReady).toBeGreaterThan(result.previousReady);
});

test("存档重新载入时不继承现实准备或上次自动现实时间", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const state = await page.evaluate(() => {
    GameIntervals.stop();
    const automation = OrekiRealityAutomation;
    const serialized = GameSaveSerializer.serialize(player);
    automation._readySince = Date.now() - 2000;
    automation._lastRealityAt = Date.now() - 1000;
    const result = GameStorage.import(serialized);
    return { result, ready: automation._readySince, last: automation._lastRealityAt };
  });
  expect(state.result).not.toBe(false);
  expect(state.ready).toBe(0);
  expect(state.last).toBe(0);
});


test("四符文升级保留三枚已装备符文，只替换不合格的槽", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    player.reality.upgradeBits |= 1 << RealityUpgrade(9).id;
    Glyphs.refreshActive();
    function createGlyph(strength) {
      const glyph = GlyphGenerator.startingGlyph(20);
      glyph.strength = strength;
      Glyphs.addToInventory(glyph);
      return glyph;
    }

    const retained = [0, 1, 2].map(slot => {
      const glyph = createGlyph(1.6);
      Glyphs.equip(glyph, slot);
      return glyph;
    });
    const replaced = createGlyph(1.1);
    Glyphs.equip(replaced, 3);
    const replacement = createGlyph(1.7);

    const previousReality = player.realities;
    const previousRun = player.records.thisReality;
    const equipped = OrekiRealityAutomation._glyphFormFour(glyph => glyph.strength >= 1.5);
    return {
      equipped,
      retained: retained.every((glyph, index) => Glyphs.active[index] === glyph),
      newSlot: Glyphs.active[3] === replacement,
      oldSlotSaved: Glyphs.inventoryList.includes(replaced),
      sameReality: player.realities === previousReality && player.records.thisReality === previousRun,
    };
  });

  expect(result).toEqual({ equipped: 1, retained: true, newSlot: true, oldSlotSaved: true, sameReality: true });
});
