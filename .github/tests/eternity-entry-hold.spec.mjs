import { expect, test } from "@playwright/test";

test("a failed eternity challenge study purchase leaves the challenge locked", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const challenge = EternityChallenge(2);
    const before = player.reality.unlockedEC;
    const purchased = TimeStudy.eternityChallenge(2).purchase(false);
    return {
      purchased,
      everUnlocked: challenge.hasUnlocked,
      unlockBitsUnchanged: player.reality.unlockedEC === before,
      activeSlot: player.challenge.eternity.unlocked,
    };
  });
  expect(result).toEqual({ purchased: false, everUnlocked: false, unlockBitsUnchanged: true, activeSlot: 0 });
});

test("normal challenges read their own unlock threshold, including the final challenge", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const thresholds = await page.evaluate(() => [9, 10, 12].map(
    id => NormalChallenge(id).lockedAt.toNumber()
  ));
  expect(thresholds).toEqual([0, 16, 16]);
});

test("challenge entry waiting preserves autobuyer settings and cannot carry them to another save", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();

  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const automation = OrekiEternityAutomation;
    const autobuyer = Autobuyer.eternity;
    autobuyer.mode = AUTO_ETERNITY_MODE.TIME;
    autobuyer.time = 0;
    const original = player.auto.eternity;
    const configBeforeWaiting = JSON.stringify(original);
    const checkEntry = automation.ecEntryPending;

    try {
      // Reproduce the entry wait without changing any resources, challenge flags or unlocks.
      const canResetBeforeWaiting = autobuyer.willEternity;
      automation.ecEntryPending = () => true;
      automation._manageEternityHoldForEcEntry();
      const waiting = automation.holdsEternityAutobuyerForEcEntry;
      const blocked = autobuyer.willEternity === false;
      const configWasUnchanged = JSON.stringify(original) === configBeforeWaiting;
      OrekiSmartExecutor.setEnabled(false);
      const canResetAfterDisable = autobuyer.willEternity;
      OrekiSmartExecutor.setEnabled(true);

      GameStorage.loadSlot(1);
      GameIntervals.stop();
      const holdDidNotFollowSlot = !automation.holdsEternityAutobuyerForEcEntry;
      const destination = player.auto.eternity;
      // A player-edited setting makes the destination observably different from the source.
      autobuyer.time = 37;
      automation.ecEntryPending = () => false;
      automation._manageEternityHoldForEcEntry();
      const destinationWasUnchanged = destination.time === 37 && destination !== original;
      const sourceWasUnchanged = JSON.stringify(original) === configBeforeWaiting;

      return {
        canResetBeforeWaiting, waiting, blocked, configWasUnchanged, canResetAfterDisable,
        holdDidNotFollowSlot, destinationWasUnchanged, sourceWasUnchanged,
      };
    } finally {
      automation.ecEntryPending = checkEntry;
    }
  });

  expect(result).toEqual({
    canResetBeforeWaiting: true,
    waiting: true,
    blocked: true,
    configWasUnchanged: true,
    canResetAfterDisable: true,
    holdDidNotFollowSlot: true,
    destinationWasUnchanged: true,
    sourceWasUnchanged: true,
  });
});
