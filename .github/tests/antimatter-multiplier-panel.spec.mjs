import { expect, test } from "@playwright/test";

test("单维度倍率独立于最高维度数量，挑战削弱来自真实生产公式", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const data = await page.evaluate(async () => {
    GameIntervals.stop();
    const { AD } = await import("/src/core/secret-formula/multiplier-tab/antimatter-dimensions.js");

    for (const dimension of AntimatterDimensions.all) {
      dimension.amount = new Decimal(100);
      dimension.bought = 70;
    }
    GameCache.antimatterDimensionFinalMultipliers.invalidate();
    const first = AntimatterDimension(1);
    const single = AD.total.multValue(1);
    const group = AD.total.multValue();
    AntimatterDimension(8).amount = new Decimal(200);
    const countIndependent = single.eq(first.multiplier) && AD.total.multValue(1).eq(single);
    const groupScaled = AD.total.multValue().eq(group.times(2));

    const normal = AntimatterDimensions.all.map(dimension => dimension.multiplier);
    player.challenge.infinity.current = 4;
    player.postC4Tier = 2;
    GameCache.antimatterDimensionFinalMultipliers.invalidate();
    GameCache.antimatterDimensionCommonMultiplier.invalidate();
    const weakened = AntimatterDimensions.all.map((dimension, index) => dimension.multiplier.div(normal[index]));
    const actualFirst = AD.nerfIC.multValue(1);
    const activeSecond = AD.nerfIC.multValue(2);
    const expectedGroup = weakened.reduce((total, value) => total.times(value), new Decimal(1));
    return {
      countIndependent,
      groupScaled,
      firstIsWeakened: actualFirst.lt(1),
      firstMatchesProduction: actualFirst.div(weakened[0]).minus(1).abs().lt(1e-10),
      lastBoughtUnaffected: activeSecond.eq(1),
      aggregateMatchesProduction: AD.nerfIC.multValue().div(expectedGroup).minus(1).abs().lt(1e-10),
    };
  });

  expect(data).toEqual({
    countIndependent: true,
    groupScaled: true,
    firstIsWeakened: true,
    firstMatchesProduction: true,
    lastBoughtUnaffected: true,
    aggregateMatchesProduction: true,
  });
});
