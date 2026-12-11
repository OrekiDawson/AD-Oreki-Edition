import { devices, expect, test } from "@playwright/test";

for (const [label, layout] of [
  ["桌面", { viewport: { width: 1366, height: 850 }, isMobile: false, hasTouch: false }],
  ["手机", { viewport: devices["Pixel 7"].viewport, isMobile: true, hasTouch: true }],
]) {
  test.describe(label, () => {
    test.use(layout);

    test("启动及关于界面显示极速版品牌和原作者归属", async ({ page }, testInfo) => {
      await page.goto("/");
      await expect(page.locator("#loading")).toContainText("反物质维度：极速版");
      await expect(page.locator("#loading")).toBeHidden();
      await expect(page.locator("#ui")).toBeVisible();
      await expect(page).toHaveTitle(/Antimatter Dimensions: Hyperfast/);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Antimatter Dimensions: Hyperfast/);
      await page.getByRole("button", { name: "打开内置教程", exact: true }).click();
      await expect(page.locator(".c-oreki-tut")).toBeVisible();
      await page.evaluate(() => Modal.hideAll());
      await page.evaluate(() => Modal.information.show());
      const about = page.locator(".l-information-modal");
      await expect(about).toBeVisible();
      await expect(about).toContainText("关于反物质维度：极速版");
      await expect(about).toContainText("Hevipelle");
      await expect(about).toContainText("非官方 MOD");
      await expect(about).toBeInViewport({ ratio: 1 });
      const links = about.locator(".c-socials--icon__wrapper");
      await expect(links).toHaveCount(8);
      const container = await about.boundingBox();
      const icons = await links.evaluateAll(items => items.map(item => {
        const bounds = item.getBoundingClientRect();
        return { left: bounds.left, right: bounds.right };
      }));
      for (const { left, right } of icons) {
        expect(left).toBeGreaterThanOrEqual(container.x);
        expect(right).toBeLessThanOrEqual(container.x + container.width);
      }
      await page.screenshot({ path: testInfo.outputPath("极速版关于.png"), scale: "css" });
    });
  });
}
