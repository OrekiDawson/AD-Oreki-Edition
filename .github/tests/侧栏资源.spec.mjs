import { expect, test } from "@playwright/test";

test("旧档的未知侧栏资源使用最新资源标签且保留原设置", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    if (!player.options.newUI) GameOptions.toggleUI();
    player.options.sidebarResourceID = 999;
    Tab.options.visual.show(true);
  });

  const sidebarSetting = page.locator(".l-expanding-control-box", { hasText: "侧边栏（现代 UI）" });
  await expect(sidebarSetting).toContainText("侧边栏（现代 UI）: 最新资源");
  expect(await page.evaluate(() => player.options.sidebarResourceID)).toBe(999);

  const label = await page.evaluate(() => {
    const resource = GameDatabase.sidebarResources.find(entry => entry.id > 0 && entry.isAvailable());
    player.options.sidebarResourceID = resource.id;
    return resource.optionName;
  });
  await expect(sidebarSetting).toContainText(`侧边栏（现代 UI）: ${label}`);
  expect(errors).toEqual([]);
});
