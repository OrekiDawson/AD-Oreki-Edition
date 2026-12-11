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
