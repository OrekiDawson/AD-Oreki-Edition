import { expect, test } from "@playwright/test";

test("游戏外链在新标签页打开且不传递来源窗口", async ({ page, context, baseURL }) => {
  const destination = new URL("/external-link-fixture.html", baseURL).href;
  await context.route(destination, route => route.fulfill({ contentType: "text/html; charset=utf-8", body: "<title>外链验证</title>" }));
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();

  await page.evaluate(async url => {
    const { openExternalLink } = await import("/src/utility/open-external-link.js");
    const trigger = document.createElement("button");
    trigger.textContent = "打开外链验证页";
    trigger.style.cssText = "position:fixed;top:0;left:0;z-index:99999";
    trigger.addEventListener("click", () => openExternalLink(url), { once: true });
    document.body.append(trigger);
  }, destination);

  const opening = context.waitForEvent("page");
  await page.getByRole("button", { name: "打开外链验证页" }).click();
  const opened = await opening;
  await expect(opened).toHaveTitle("外链验证");
  expect(await opened.evaluate(() => window.opener === null)).toBe(true);
  await expect(page).toHaveURL(new URL("/", baseURL).href);
  await opened.close();
});
