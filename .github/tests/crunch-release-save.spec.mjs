import { test, expect } from "@playwright/test";

test("关闭托管后，坍缩回滚记录保留到设备确认存档", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    player.infinities = new Decimal(1);
    player.auto.autobuyersOn = true;
    OrekiSmartExecutor.setEnabled(true);
    Autobuyer.bigCrunch.mode = AUTO_CRUNCH_MODE.AMOUNT;
    Autobuyer.bigCrunch.time = 29;
    const interval = OrekiManagedCrunchInterval;
    const key = "oreki.crunchInterval.managed:" + GameStorage.currentSlot + ":" + player.records.gameCreatedTime;

    const managed = interval.apply(3600, "休眠回归", 1);
    const initiallyRecorded = localStorage.getItem(key) !== null;
    let restoreCommit;
    let rejectFirstWrite;
    GameStorage.clientSaveJournal = {
      write() {
        return new Promise((resolve, reject) => {
          restoreCommit = resolve;
          rejectFirstWrite = reject;
        });
      },
    };

    OrekiSmartExecutor.setEnabled(false);
    interval.releaseToPlayer();
    const beforeSave = localStorage.getItem(key) !== null;
    const restore = { mode: Autobuyer.bigCrunch.mode, time: Autobuyer.bigCrunch.time };
    GameStorage.save(true);
    rejectFirstWrite(new Error("回归用设备存档拒绝"));
    await GameStorage.clientSaveCommit.catch(() => {});
    const afterFailure = localStorage.getItem(key) !== null;

    GameStorage.save(true);
    const whileWriting = localStorage.getItem(key) !== null;
    restoreCommit();
    await GameStorage.clientSaveCommit;
    const afterSuccess = localStorage.getItem(key) !== null;
    GameIntervals.stop();
    return { managed, initiallyRecorded, beforeSave, restore, afterFailure, whileWriting, afterSuccess };
  });

  expect(result).toEqual({
    managed: true,
    initiallyRecorded: true,
    beforeSave: true,
    restore: { mode: 0, time: 29 },
    afterFailure: true,
    whileWriting: true,
    afterSuccess: false,
  });
});


test("网页在恢复设置落盘前重载，会用回滚记录找回玩家设置", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const pending = await page.evaluate(() => {
    GameIntervals.stop();
    player.infinities = new Decimal(1);
    player.auto.autobuyersOn = true;
    OrekiSmartExecutor.setEnabled(true);
    Autobuyer.bigCrunch.mode = AUTO_CRUNCH_MODE.AMOUNT;
    Autobuyer.bigCrunch.time = 29;
    const interval = OrekiManagedCrunchInterval;
    const key = "oreki.crunchInterval.managed:" + GameStorage.currentSlot + ":" + player.records.gameCreatedTime;
    if (!interval.apply(3600, "重载回归", 1) || !GameStorage.save(true)) {
      throw new Error("无法建立已保存的托管设置");
    }
    OrekiSmartExecutor.setEnabled(false);
    interval.releaseToPlayer();
    return { key, stillHasRecord: localStorage.getItem(key) !== null };
  });
  expect(pending.stillHasRecord).toBe(true);

  await page.reload();
  await expect(page.locator("#loading")).toBeHidden();
  await expect.poll(() => page.evaluate(() => ({ mode: Autobuyer.bigCrunch.mode, time: Autobuyer.bigCrunch.time })))
    .toEqual({ mode: 0, time: 29 });
  await page.evaluate(() => GameStorage.save(true));
  expect(await page.evaluate(key => localStorage.getItem(key), pending.key)).toBeNull();
});
