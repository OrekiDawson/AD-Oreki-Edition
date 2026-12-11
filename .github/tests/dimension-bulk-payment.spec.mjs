import { test, expect } from "@playwright/test";

test("反物质维度批量只按到账批数扣费，并遵守单买回退的挑战价格上限", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const dimension = AntimatterDimension(1);
    dimension.reset();
    Currency.antimatter.value = new Decimal(5e9);
    const before = Currency.antimatter.value.toNumber();
    const expectedDebit = dimension.costUntil10.plus(dimension.costScale.calculateCost(1).times(10)).toNumber();
    buyMaxDimension(1, 2);
    const limited = {
      bought: dimension.bought,
      received: dimension.amount.toNumber(),
      debit: before - Currency.antimatter.value.toNumber(),
    };

    dimension.reset();
    player.break = true;
    player.challenge.normal.current = 2;
    while (dimension.cost.lte(Player.infinityGoal)) dimension.bought += 10;
    Currency.antimatter.value = dimension.cost.times(2);
    const beforeChallenge = { bought: dimension.bought, currency: Currency.antimatter.value.toString() };
    const eligibleForFallback = dimension.isAffordable && !dimension.isAffordableUntil10;
    buyMaxDimension(1, 2);
    const afterChallenge = { bought: dimension.bought, currency: Currency.antimatter.value.toString() };
    return { expectedDebit, limited, eligibleForFallback, beforeChallenge, afterChallenge };
  });

  expect(result.limited.bought).toBe(20);
  expect(result.limited.received).toBe(20);
  expect(result.limited.debit).toBeCloseTo(result.expectedDebit, 4);
  expect(result.eligibleForFallback).toBe(true);
  expect(result.afterChallenge).toEqual(result.beforeChallenge);
});
