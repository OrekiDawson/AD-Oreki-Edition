import { expect, test } from "@playwright/test";

test("IU15 temporary purchase protection follows the loaded save", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const evidence = await page.evaluate(() => {
    GameIntervals.stop();
    const sprint = OrekiIu15Sprint;
    const dimension = InfinityDimension(1);
    const upgrade = ImaginaryUpgrade(15);
    const originalConfig = JSON.stringify(player.auto.infinityDims);
    const originalLock = upgrade.hasPlayerLock;
    let buyMaxProbes = 0;
    let unlockProbes = 0;
    const ready = Object.getOwnPropertyDescriptor(sprint, "canArm");
    const unlock = dimension.unlock;
    try {
      // Exercise production purchase entry points with no currency or unlock changes.
      Object.defineProperty(sprint, "canArm", { configurable: true, value: true });
      Object.defineProperty(dimension, "isAvailableForPurchase", {
        configurable: true,
        get() {
          buyMaxProbes++;
          return false;
        },
      });
      dimension.unlock = () => {
        unlockProbes++;
        return false;
      };
      sprint.tick();
      const held = upgrade.isLockingMechanics && sprint.skipEc7;
      dimension.buySingle();
      dimension.buyMax(false);
      const heldPurchases = unlockProbes === 0 && buyMaxProbes === 0;
      const unchanged = originalConfig === JSON.stringify(player.auto.infinityDims) &&
        originalLock === upgrade.hasPlayerLock;

      GameStorage.loadSlot(1);
      GameIntervals.stop();
      const released = !upgrade.isLockingMechanics && !sprint.skipEc7;
      dimension.buySingle();
      dimension.buyMax(false);
      const probedNextSlot = unlockProbes === 1 && buyMaxProbes === 1;
      return { held, heldPurchases, unchanged, released, probedNextSlot };
    } finally {
      Object.defineProperty(sprint, "canArm", ready);
      delete dimension.isAvailableForPurchase;
      dimension.unlock = unlock;
    }
  });
  expect(evidence).toEqual({
    held: true, heldPurchases: true, unchanged: true, released: true, probedNextSlot: true,
  });
});
