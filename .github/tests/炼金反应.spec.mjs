import { expect, test } from "@playwright/test";

test("炼金反应只在有实际产率时消耗试剂并产出", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const 结果 = await page.evaluate(() => {
    GameIntervals.stop();
    Ra.pets.teresa.level = 8;
    Ra.unlocks.effarigUnlock.unlock();
    Ra.pets.effarig.level = 10;
    const 反应 = AlchemyResource.dimensionality.reaction;
    for (const { resource } of 反应.reagents) resource.highestRefinementValue = 1000;
    反应.isActive = true;

    const 运行 = (试剂量, 产物量) => {
      for (const { resource } of 反应.reagents) resource.amount = 试剂量;
      反应.product.amount = 产物量;
      const 产率 = 反应.actualYield;
      const 优先级有效 = Number.isFinite(反应.priority);
      反应.combineReagents();
      return {
        产率: 产率 === 0 ? "零" : 产率 > 0 ? "正" : "无效",
        优先级有效,
        余额不变: Object.is(反应.product.amount, 产物量) &&
          反应.reagents.every(({ resource }) => Object.is(resource.amount, 试剂量)),
        消耗试剂: 反应.reagents.every(({ resource }) => resource.amount < 试剂量),
        增加产物: 反应.product.amount > 产物量,
      };
    };
    return [运行(0, 0), 运行(10, 10), 运行(100, 1)];
  });
  expect(结果).toEqual([
    { 产率: "零", 优先级有效: true, 余额不变: true, 消耗试剂: false, 增加产物: false },
    { 产率: "零", 优先级有效: true, 余额不变: true, 消耗试剂: false, 增加产物: false },
    { 产率: "正", 优先级有效: true, 余额不变: false, 消耗试剂: true, 增加产物: true },
  ]);
});
