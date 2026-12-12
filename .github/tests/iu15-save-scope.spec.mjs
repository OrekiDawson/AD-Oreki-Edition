import { expect, test } from "@playwright/test";

test("载入存档后复兴树托管重新识别玩家购买", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const 结果 = await page.evaluate(() => {
    GameIntervals.stop();
    const 托管 = OrekiPerkAutomation;
    // 配置两个隔离的测试存档，节点一律由正式购买入口扣费。
    player.realities = 1;
    player.auto.autobuyersOn = true;
    Currency.perkPoints.value = 5;
    const 空树档 = GameSaveSerializer.serialize(player);
    Perk.firstPerk.purchase();
    const 单节点档 = GameSaveSerializer.serialize(player);
    const 载入 = 档案 => {
      GameStorage.loadPlayerObject(GameSaveSerializer.deserialize(档案), { skipOffline: true });
      GameIntervals.stop();
    };

    载入(空树档);
    托管._observeOwnership();
    Perk.firstPerk.purchase();
    const 手动让路 = !托管.buyPerks() && 托管.debugState().manualHoldRemainMs > 0;

    载入(单节点档);
    const 余额 = Currency.perkPoints.value;
    const 载入后购买 = 托管.buyPerks();
    const 载入后节点数 = player.reality.perks.size;
    const 实际扣费 = 余额 - Currency.perkPoints.value;

    载入(空树档);
    const 立即手动购买 = Perk.firstPerk.purchase();
    const 再次让路 = !托管.buyPerks() && 托管.debugState().manualHoldRemainMs > 0;
    return { 手动让路, 载入后购买, 载入后节点数, 实际扣费, 立即手动购买, 再次让路 };
  });
  expect(结果).toEqual({
    手动让路: true, 载入后购买: true, 载入后节点数: 2, 实际扣费: 1, 立即手动购买: true, 再次让路: true,
  });
});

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
