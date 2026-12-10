import { test, expect } from "@playwright/test";

test("关闭托管并在保存前重载，会恢复玩家的自动购买器开关和购买模式", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const staged = await page.evaluate(() => {
    GameIntervals.stop();
    OrekiSmartExecutor.setEnabled(true);
    player.auto.autobuyersOn = true;
    const dimension = Autobuyer.antimatterDimension(1);
    dimension.isActive = false;
    dimension.mode = AUTOBUYER_MODE.BUY_SINGLE;

    const key = "oreki.managedAutobuyerOriginals:" + GameStorage.currentSlot + ":" + player.records.gameCreatedTime;
    const state = OrekiManagedAutobuyerState;
    const result = state.applyAll({ tick: state.debugState().lastTick + 1, wantCrunch: false });
    if (!result.applied) throw new Error("本次未实际接管：" + result.reason);
    const managed = { active: dimension.isActive, mode: dimension.mode };
    const persisted = GameStorage.save(true);
    OrekiSmartExecutor.setEnabled(false);
    return {
      key,
      managed,
      persisted,
      restored: { active: dimension.isActive, mode: dimension.mode },
      rollbackPresent: localStorage.getItem(key) !== null,
    };
  });

  expect(staged.managed).toEqual({ active: true, mode: 10 });
  expect(staged.persisted).toBe(true);
  expect(staged.restored).toEqual({ active: false, mode: 1 });
  expect(staged.rollbackPresent).toBe(true);

  await page.reload();
  await expect(page.locator("#loading")).toBeHidden();
  expect(await page.evaluate(() => ({
    active: Autobuyer.antimatterDimension(1).isActive,
    mode: Autobuyer.antimatterDimension(1).mode,
  }))).toEqual({ active: false, mode: 1 });
  expect(await page.evaluate(() => GameStorage.save(true))).toBe(true);
  expect(await page.evaluate(key => localStorage.getItem(key), staged.key)).toBeNull();
});
