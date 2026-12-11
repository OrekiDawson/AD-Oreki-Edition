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


for (const saveAgain of [false, true]) {
  const name = saveAgain ? "第二次接管确认保存后使用第二份原值" : "未保存的第二次接管仍保留上一份存档的字段原值";
  test(name, async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#loading")).toBeHidden();
    const staged = await page.evaluate(saveAgain => {
      GameIntervals.stop();
      const executor = OrekiSmartExecutor;
      const managed = OrekiManagedAutobuyerState;
      const first = Autobuyer.antimatterDimension(1);
      const second = Autobuyer.antimatterDimension(2);
      executor.setEnabled(true);
      player.auto.autobuyersOn = true;
      first.isActive = false;
      first.mode = AUTOBUYER_MODE.BUY_SINGLE;
      second.isActive = true;
      second.mode = AUTOBUYER_MODE.BUY_10;
      managed.applyAll({ tick: managed.debugState().lastTick + 1 });
      const firstSave = GameStorage.save(true);

      executor.setEnabled(false);
      first.isActive = true;
      first.mode = AUTOBUYER_MODE.BUY_10;
      second.isActive = false;
      second.mode = AUTOBUYER_MODE.BUY_SINGLE;
      executor.setEnabled(true);
      const next = managed.applyAll({ tick: managed.debugState().lastTick + 1 });
      if (saveAgain && !GameStorage.save(true)) throw new Error("第二份存档未保存");
      executor.setEnabled(false);
      return { firstSave, secondOnly: next.restored.includes("dim2.mode") && !next.restored.includes("dim1.mode") };
    }, saveAgain);
    expect(staged).toEqual({ firstSave: true, secondOnly: true });
    await page.reload();
    await expect(page.locator("#loading")).toBeHidden();
    expect(await page.evaluate(() => [1, 2].map(tier => ({
      active: Autobuyer.antimatterDimension(tier).isActive,
      mode: Autobuyer.antimatterDimension(tier).mode,
    })))).toEqual(saveAgain
      ? [{ active: true, mode: 10 }, { active: false, mode: 1 }]
      : [{ active: false, mode: 1 }, { active: true, mode: 10 }]);
  });
}
