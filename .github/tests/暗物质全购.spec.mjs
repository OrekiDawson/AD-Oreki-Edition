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
    let 购买失败次数 = 0;
    Object.defineProperty(维度, "isUnlocked", { configurable: true, value: true });
    Currency.darkMatter.value = 初始费用;
    Currency.darkMatter.purchase = function (费用) {
      const 已购买 = 购买.call(this, 费用);
      if (!已购买) 购买失败次数++;
      return 已购买;
    };
    try {
      Laitela.maxAllDMDimensions(1);
      return {
        余额为零: Currency.darkMatter.eq(0),
        购买间隔升级: 维度.data.intervalUpgrades - 初始升级数,
        购买失败次数,
      };
    } finally {
      Currency.darkMatter.purchase = 购买;
      delete 维度.isUnlocked;
    }
  });
  expect(结果).toEqual({ 余额为零: true, 购买间隔升级: 1, 购买失败次数: 0 });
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

test("暗物质全购以单买的实际扣费为准购买到最后一笔", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const 结果 = await page.evaluate(() => {
    GameIntervals.stop();
    const 维度 = DarkMatterDimension(1);
    Object.defineProperty(维度, "isUnlocked", { configurable: true, value: true });
    try {
      const 初始次数 = 3;
      维度.data.intervalUpgrades = 100;
      维度.data.powerDEUpgrades = 50;
      维度.data.powerDMUpgrades = 初始次数;
      const 参考余额 = new Decimal(2e6);
      Currency.darkMatter.value = 参考余额;
      const 前两笔成交 = 维度.buyPowerDM() && 维度.buyPowerDM();
      const 两笔实际费用 = 参考余额.minus(Currency.darkMatter.value);

      维度.data.powerDMUpgrades = 初始次数;
      Currency.darkMatter.value = 两笔实际费用;
      Laitela.maxAllDMDimensions(1);
      return {
        前两笔成交,
        全购成交次数: 维度.data.powerDMUpgrades - 初始次数,
        余额为零: Currency.darkMatter.eq(0),
      };
    } finally {
      delete 维度.isUnlocked;
    }
  });
  expect(结果).toEqual({ 前两笔成交: true, 全购成交次数: 2, 余额为零: true });
});

test("暗物质维度的计时百分比随真实行状态更新", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const displays = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: DimensionRow } =
      await import("/src/components/tabs/celestial-laitela/DarkMatterDimensionRow.js");
    const Row = Vue.extend(DimensionRow);
    const row = new Row({ propsData: { tier: 1 } }).$mount();
    row.isUnlocked = true;
    row.interval = 1000;
    row.timer = 250;
    await row.$nextTick();
    const first = row.$el.textContent;
    row.timer = 600;
    await row.$nextTick();
    const second = row.$el.textContent;
    row.interval = 1200;
    await row.$nextTick();
    const third = row.$el.textContent;
    row.$destroy();
    return [first, second, third].map(text => text.match(/时刻：[\s\S]*?毫秒（([^）]+)）/u)?.[1].trim());
  });
  expect(displays).toEqual(["25.0%", "60.0%", "50.0%"]);
});

test("自动湮灭输入拒绝无穷阈值并保留最后一次合法设置", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: AnnihilationButton } =
      await import("/src/components/tabs/celestial-laitela/AnnihilationButton.js");
    const Button = Vue.extend(AnnihilationButton);
    const widget = new Button().$mount();
    widget.darkMatterMult = 2;
    widget.autobuyerUnlocked = true;
    document.body.append(widget.$el);
  });
  const threshold = page.locator(".c-laitela-annihilation-input");
  const apply = async value => {
    await threshold.fill(value);
    await threshold.press("Tab");
  };
  await apply("3.5");
  await expect.poll(() => page.evaluate(() => player.auto.annihilation.multiplier)).toBe(3.5);
  for (const overflow of ["1e309", "-1e309", "Infinity", "无效输入"]) {
    await apply(overflow);
    await expect(threshold).toHaveValue("3.5");
    expect(await page.evaluate(() => player.auto.annihilation.multiplier)).toBe(3.5);
  }
});
