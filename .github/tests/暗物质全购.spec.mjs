import { expect, test } from "@playwright/test";

test("暗物质全购按实际余额停止补购", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const 结果 = await page.evaluate(() => {
    GameIntervals.stop();
    const 维度 = DarkMatterDimension(1);
    const 购买 = Currency.darkMatter.purchase;
    const 初始费用 = 维度.intervalCost;
    const 初始升级数 = 维度.data.intervalUpgrades;
    let 失败扣费 = 0;
    Object.defineProperty(维度, "isUnlocked", { configurable: true, value: true });
    Currency.darkMatter.value = 初始费用;
    Currency.darkMatter.purchase = function (费用) {
      const 已购买 = 购买.call(this, 费用);
      if (!已购买) 失败扣费++;
      return 已购买;
    };
    try {
      Laitela.maxAllDMDimensions(1);
      return {
        余额为零: Currency.darkMatter.eq(0),
        购买间隔升级: 维度.data.intervalUpgrades - 初始升级数,
        失败扣费,
      };
    } finally {
      Currency.darkMatter.purchase = 购买;
      delete 维度.isUnlocked;
    }
  });
  expect(结果).toEqual({ 余额为零: true, 购买间隔升级: 1, 失败扣费: 0 });
});

test("暗物质全购跳过被拒绝的升级并继续购买其他升级", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const 结果 = await page.evaluate(() => {
    GameIntervals.stop();
    const 维度 = DarkMatterDimension(1);
    const 购买间隔 = 维度.buyManyInterval;
    Object.defineProperty(维度, "isUnlocked", { configurable: true, value: true });
    Currency.darkMatter.value = 维度.powerDMCost;
    let 尝试次数 = 0;
    维度.buyManyInterval = 数量 => {
      if (数量 > 0) 尝试次数++;
      return false;
    };
    try {
      Laitela.maxAllDMDimensions(1);
      return {
        尝试次数,
        间隔升级: 维度.data.intervalUpgrades,
        暗物质升级: 维度.data.powerDMUpgrades,
        余额为零: Currency.darkMatter.eq(0),
      };
    } finally {
      维度.buyManyInterval = 购买间隔;
      delete 维度.isUnlocked;
    }
  });
  expect(结果).toEqual({ 尝试次数: 1, 间隔升级: 0, 暗物质升级: 1, 余额为零: true });
});
