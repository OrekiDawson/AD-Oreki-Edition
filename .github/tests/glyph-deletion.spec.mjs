import { test, expect } from "@playwright/test";

test("deletion confirmation only removes the selected live glyph", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    player.options.confirmations.glyphSacrifice = true;
    Glyphs.addToInventory(GlyphGenerator.startingGlyph(1), 0);
    Glyphs.addToInventory(GlyphGenerator.startingGlyph(1), 1);
  });

  const heading = page.getByText("你将要移除符文", { exact: true });
  const confirm = page.getByRole("button", { name: "确定", exact: true });
  const warning = page.getByText("选中的符文改变了位置或发生了其他变化！", { exact: true });
  const openDeletion = () => page.evaluate(() => {
    GlyphSacrificeHandler.removeGlyph(Glyphs.findByInventoryIndex(0));
  });

  await openDeletion();
  await expect(heading).toBeVisible();
  await page.evaluate(() => {
    Glyphs.swap(Glyphs.findByInventoryIndex(0), Glyphs.findByInventoryIndex(1));
  });
  await expect(heading).toBeHidden();
  expect(await page.evaluate(() => player.reality.glyphs.inventory.length)).toBe(2);

  await openDeletion();
  await expect(heading).toBeVisible();
  const replacementSurvived = await confirm.evaluate(button => {
    const previous = Glyphs.findByInventoryIndex(0);
    const replacement = { ...previous };
    Glyphs.removeFromInventory(previous);
    Glyphs.addToInventory(replacement, 0, true);
    // Confirm in the same task, before the UI's inventory update is dispatched.
    button.click();
    return Glyphs.findByInventoryIndex(0) === replacement;
  });
  expect(replacementSurvived).toBe(true);
  await expect(warning).toBeVisible();
  await page.getByRole("button", { name: "嗯呐", exact: true }).click();

  await openDeletion();
  await expect(heading).toBeVisible();
  await confirm.click();
  await expect(heading).toBeHidden();
  await expect(warning).toBeHidden();
  expect(await page.evaluate(() => ({
    selectedSlotEmpty: Glyphs.findByInventoryIndex(0) == null,
    otherSlotOccupied: Glyphs.findByInventoryIndex(1) != null,
  }))).toEqual({ selectedSlotEmpty: true, otherSlotOccupied: true });
});

for (const operation of ["献祭", "精炼"]) {
  test(`确认${operation}时只结算仍在原槽位的符文`, async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#loading")).toBeHidden();
    await page.evaluate(refine => {
      GameIntervals.stop();
      player.reality.upgradeBits |= 1 << 19;
      player.options.confirmations.glyphSacrifice = true;
      player.options.confirmations.glyphRefine = true;
      if (refine) {
        player.celestials.ra.unlockBits |= (1 << Ra.unlocks.unlockGlyphAlchemy.id) | (1 << Ra.unlocks.effarigUnlock.id);
        player.celestials.ra.pets.effarig.level = 10;
        AutoGlyphProcessor.sacMode = AUTO_GLYPH_REJECT.REFINE;
      }
      for (const index of [0, 1]) {
        Glyphs.addToInventory(GlyphGenerator.startingGlyph({ actualLevel: 500, rawLevel: 500 }), index);
      }
    }, operation === "精炼");

    const heading = page.getByText(operation === "献祭" ? "你将要献祭一个符文。" : "你即将精炼符文",
      { exact: true });
    const confirm = page.getByRole("button", { name: "确定", exact: true });
    const open = () => page.evaluate(() => GlyphSacrificeHandler.removeGlyph(Glyphs.findByInventoryIndex(0)));
    await open();
    await expect(heading).toBeVisible();
    const result = await confirm.evaluate(button => {
      const original = Glyphs.findByInventoryIndex(0);
      const replacement = { ...original };
      const alchemy = GlyphSacrificeHandler.glyphAlchemyResource(original);
      const recorded = [player.reality.glyphs.sac.power, alchemy.amount];
      Glyphs.removeFromInventory(original);
      Glyphs.addToInventory(replacement, 0, true);
      button.click();
      return {
        replacementSurvived: Glyphs.findByInventoryIndex(0) === replacement,
        rewardsUnchanged: recorded[0] === player.reality.glyphs.sac.power && recorded[1] === alchemy.amount,
      };
    });
    expect(result).toEqual({ replacementSurvived: true, rewardsUnchanged: true });
    await page.getByRole("button", { name: "嗯呐", exact: true }).click();
    await open();
    await expect(heading).toBeVisible();
    await confirm.click();
    const settled = await page.evaluate(refine => ({
      consumed: Glyphs.findByInventoryIndex(0) == null,
      otherSurvived: Glyphs.findByInventoryIndex(1) != null,
      paid: (refine ? GlyphSacrificeHandler.glyphAlchemyResource({ type: "power" }).amount :
        player.reality.glyphs.sac.power) > 0,
    }), operation === "精炼");
    expect(settled).toEqual({ consumed: true, otherSurvived: true, paid: true });
  });
}

test("符文定制面板丢弃失效拖放并在卸载时解除订阅", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();

  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: CosmeticPanel } = await import("/src/components/tabs/glyphs/SingleGlyphCustomzationPanel.js");
    const Panel = Vue.extend(CosmeticPanel);
    const panel = new Panel().$mount();
    Glyphs.addToInventory(GlyphGenerator.startingGlyph(1), 0);
    const glyph = Glyphs.findByInventoryIndex(0);
    const drop = glyphId => {
      const dataTransfer = new DataTransfer();
      dataTransfer.setData(GLYPH_MIME_TYPE, String(glyphId));
      panel.drop(new DragEvent("drop", { dataTransfer }));
    };

    drop(glyph.id);
    const validSelection = panel.glyph?.type === glyph.type && panel.glyphID === glyph.id;
    Glyphs.addToInventory(GlyphGenerator.startingGlyph(1), 1);
    const replacement = Glyphs.findByInventoryIndex(1);
    Glyphs.removeFromInventory(glyph);
    drop(replacement.id);
    const replacementSelected = panel.glyph?.type === replacement.type && panel.glyphID === replacement.id;
    drop(glyph.id);
    let staleDropCleared = false;
    try {
      staleDropCleared = panel.glyph === null && panel.glyphID === -1;
    } catch {
      // 复现旧代码在读取已移除符文时抛错。
    }

    panel.$destroy();
    const mountedAgain = new Panel().$mount();
    const invalidations = { old: 0, current: 0 };
    panel.$recompute = () => invalidations.old++;
    mountedAgain.$recompute = () => invalidations.current++;
    EventHub.dispatch(GAME_EVENT.GLYPH_VISUAL_CHANGE);
    EventHub.dispatch(GAME_EVENT.GLYPHS_CHANGED);
    await GameUI.flushPromise;
    mountedAgain.$destroy();
    return { validSelection, replacementSelected, staleDropCleared, invalidations };
  });

  expect(result).toEqual({
    validSelection: true, replacementSelected: true, staleDropCleared: true, invalidations: { old: 0, current: 2 },
  });
});

test("献祭预览用累计效果且不会重复计算已有献祭量", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const compared = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: TypeSacrifice } = await import("/src/components/tabs/glyphs/TypeSacrifice.js");
    const Panel = Vue.extend(TypeSacrifice);
    const existing = 1e7;
    const increase = 1e6;
    return Object.keys(player.reality.glyphs.sac).map(type => {
      player.reality.glyphs.sac[type] = existing;
      Object.assign(ui.view.tabs.reality.draggingGlyphInfo, { type, sacrificeValue: increase });
      const panel = new Panel({ propsData: { type, hasDragover: true } }).$mount();
      const compare = GlyphSacrifice[type].config;
      try {
        const preview = panel.newDescription;
        player.reality.glyphs.sac[type] = existing + increase;
        const effectAfter = compare.description(compare.effect());
        player.reality.glyphs.sac[type] = existing;
        const doubled = compare.description(compare.effect(existing + increase));
        return { type, matches: preview === effectAfter, wouldDoubleCount: preview !== doubled };
      } finally {
        panel.$destroy();
      }
    });
  });

  expect(compared).toHaveLength(7);
  expect(compared.filter(result => !result.matches)).toEqual([]);
  expect(compared.some(result => result.wouldDoubleCount)).toBe(true);
});

test("单符文符号选项保护固定外观及已失效的选择", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: GlyphWindow } = await import(
      "/src/components/modals/options/glyph-appearance/GlyphCustomizationSlidingWindow.js"
    );
    const OptionBar = Vue.extend(GlyphWindow);
    const makeActualOption = (glyph, symbol) => {
      const bar = new OptionBar({
        propsData: { type: glyph.type, isSymbol: true, options: [[symbol]], glyphId: glyph.id },
      }).$mount();
      const select = () => bar.$el.querySelector(".c-single-set .o-symbol").click();
      return { bar, select };
    };
    Glyphs.addToInventory(GlyphGenerator.startingGlyph(1), 0);
    const fixed = Glyphs.findByInventoryIndex(0);
    fixed.fixedCosmetic = "companion";
    fixed.cosmetic = "companion";
    const fixedOptions = makeActualOption(fixed, "X");
    fixedOptions.select();
    const preserved = fixed.cosmetic === fixed.fixedCosmetic && fixed.symbol === undefined;
    fixedOptions.bar.$destroy();

    Glyphs.addToInventory(GlyphGenerator.startingGlyph(1), 1);
    const mutable = Glyphs.findByInventoryIndex(1);
    mutable.cosmetic = "dilation";
    const mutableOptions = makeActualOption(mutable, "Y");
    mutableOptions.select();
    const updated = mutable.cosmetic === undefined && mutable.symbol === "Y";
    Glyphs.removeFromInventory(mutable);
    let safeAfterRemoval = true;
    try {
      mutableOptions.bar.update();
      mutableOptions.select();
      mutableOptions.bar.updateSelected();
      safeAfterRemoval = !mutableOptions.bar.isActive;
    } catch {
      safeAfterRemoval = false;
    } finally {
      mutableOptions.bar.$destroy();
    }
    return { preserved, updated, safeAfterRemoval };
  });
  expect(result).toEqual({ preserved: true, updated: true, safeAfterRemoval: true });
});
