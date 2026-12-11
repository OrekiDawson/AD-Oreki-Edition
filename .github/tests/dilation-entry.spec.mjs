import { expect, test } from "@playwright/test";

test("进入时间膨胀只在永恒重置成功后提交状态和成就", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();

  const result = await page.evaluate(() => {
    GameIntervals.stop();
    player.dilation.studies = [1];
    player.requirementChecks.reality.noEternities = true;
    const upgrade = RealityUpgrade(10);
    upgrade.hasPlayerLock = true;
    Currency.infinityPoints.value = new Decimal("1e350");
    player.records.thisEternity.maxIP = Currency.infinityPoints.value;
    let resets = 0;
    EventHub.logic.on(GAME_EVENT.ETERNITY_RESET_AFTER, () => resets++);
    const canEternity = Player.canEternity;
    const isLocked = upgrade.isLockingMechanics;
    const denied = startDilatedEternity(true);
    const blocked = { result: denied, active: player.dilation.active, award: Achievement(136).isUnlocked, resets };

    upgrade.hasPlayerLock = false;
    const entered = startDilatedEternity(true);
    return {
      canEternity, isLocked, blocked,
      allowed: { result: entered, active: player.dilation.active, award: Achievement(136).isUnlocked, resets },
    };
  });
  expect(result.canEternity).toBe(true);
  expect(result.isLocked).toBe(true);
  expect(result.blocked).toEqual({ result: false, active: false, award: false, resets: 0 });
  expect(result.allowed).toEqual({ result: true, active: true, award: true, resets: 1 });
});

for (const animation of [false, true]) {
  test(`佩勒确认膨胀被拒绝时不触发裂痕（动画${animation ? "开启" : "关闭"}）`, async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#loading")).toBeHidden();
    const result = await page.evaluate(async animation => {
      const { default: modal } = await import("/src/components/modals/prestige/EnterDilationModal.js");
      GameIntervals.stop();
      player.celestials.pelle.doomed = true;
      player.options.animations.dilation = animation;
      player.dilation.studies = [1];
      player.requirementChecks.reality.noEternities = true;
      const upgrade = RealityUpgrade(10);
      upgrade.hasPlayerLock = true;
      Currency.infinityPoints.value = new Decimal("1e350");
      player.records.thisEternity.maxIP = Currency.infinityPoints.value;
      let resets = 0;
      EventHub.logic.on(GAME_EVENT.ETERNITY_RESET_AFTER, () => resets++);
      const locked = upgrade.isLockingMechanics && Player.canEternity;
      modal.methods.handleYesClick();
      if (animation) await new Promise(resolve => setTimeout(resolve, 1200));
      return { locked, resets, active: player.dilation.active, strike: PelleStrikes.dilation.hasStrike };
    }, animation);
    expect(result).toEqual({ locked: true, resets: 0, active: false, strike: false });
  });
}
