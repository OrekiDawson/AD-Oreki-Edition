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

for (const scenario of [
  { name: "仅旧档已提交", secondCommitted: false },
  { name: "新档已提交但未回执", secondCommitted: true },
  { name: "旧版存档没有提交标识", secondCommitted: false, legacy: true },
  { name: "浏览器未保留独立恢复记录", secondCommitted: false, noLedger: true },
]) {
  test(`相同自动购买器快照按设备实际落盘选择原值（${scenario.name}）`, async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#loading")).toBeHidden();
    const result = await page.evaluate(async ({ secondCommitted, legacy, noLedger }) => {
      GameIntervals.stop();
      const executor = OrekiSmartExecutor;
      const managed = OrekiManagedAutobuyerState;
      const first = Autobuyer.antimatterDimension(1);
      const second = Autobuyer.antimatterDimension(2);
      const writes = [];
      GameStorage.clientSaveJournal = {
        write(_key, encoded) {
          return new Promise(resolve => writes.push({ encoded, resolve }));
        },
      };
      const apply = () => {
        executor.setEnabled(true);
        player.auto.autobuyersOn = true;
        managed.applyAll({ tick: managed.debugState().lastTick + 1 });
        if (!GameStorage.save(true)) throw new Error("无法保存托管状态");
      };
      first.isActive = false;
      first.mode = AUTOBUYER_MODE.BUY_SINGLE;
      second.isActive = true;
      second.mode = AUTOBUYER_MODE.BUY_10;
      apply();
      writes[0].resolve();
      await GameStorage.clientSaveCommit;

      executor.setEnabled(false);
      first.isActive = true;
      first.mode = AUTOBUYER_MODE.BUY_10;
      second.isActive = false;
      second.mode = AUTOBUYER_MODE.BUY_SINGLE;
      apply();
      executor.setEnabled(false);
      const roots = writes.slice(0, 2).map(({ encoded }) => GameSaveSerializer.deserialize(encoded));
      const [oldSave, newSave] = roots.map(root => root.saves[root.current]);
      const sameGameplaySnapshot = oldSave.lastUpdate === newSave.lastUpdate &&
        JSON.stringify(oldSave.auto) === JSON.stringify(newSave.auto);
      const distinctCommits = Boolean(oldSave.records.orekiAutobuyerRollbackId &&
        newSave.records.orekiAutobuyerRollbackId &&
        oldSave.records.orekiAutobuyerRollbackId !== newSave.records.orekiAutobuyerRollbackId);
      const key = `oreki.managedAutobuyerOriginals:${roots[0].current}:${oldSave.records.gameCreatedTime}:snapshots`;
      if (noLedger) localStorage.removeItem(key);
      if (legacy) {
        const confirmed = { ...oldSave.records.orekiAutobuyerRollback };
        delete confirmed.commitId;
        localStorage.setItem(key, JSON.stringify({ confirmed, mirror: null, pending: [] }));
        delete oldSave.records.orekiAutobuyerRollbackId;
        delete oldSave.records.orekiAutobuyerRollback;
      }
      GameStorage.loadRoot(roots[secondCommitted ? 1 : 0]);
      GameIntervals.stop();
      return {
        sameGameplaySnapshot,
        distinctCommits,
        settings: [1, 2].map(tier => {
          const autobuyer = Autobuyer.antimatterDimension(tier);
          return [autobuyer.isActive, autobuyer.mode];
        }),
      };
    }, scenario);
    expect(result).toEqual({
      sameGameplaySnapshot: true,
      distinctCommits: true,
      settings: scenario.secondCommitted ? [[true, 10], [false, 1]] : [[false, 1], [true, 10]],
    });
  });
}

test("写入存档镜像失败时保留已提交存档和回滚记录，恢复写入后可重试", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    OrekiSmartExecutor.setEnabled(true);
    player.auto.autobuyersOn = true;
    const dimension = Autobuyer.antimatterDimension(1);
    dimension.isActive = false;
    dimension.mode = AUTOBUYER_MODE.BUY_SINGLE;
    const state = OrekiManagedAutobuyerState;
    state.applyAll({ tick: state.debugState().lastTick + 1 });
    if (!GameStorage.save(true)) throw new Error("无法保存首份存档");
    const saveKey = GameStorage.localStorageKey;
    const committed = localStorage.getItem(saveKey);
    const token = player.records.orekiAutobuyerRollbackId;
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === saveKey) throw new Error("存档镜像写入受阻");
      return setItem.call(this, key, value);
    };
    let rejected = false;
    try {
      GameStorage.save(true);
    } catch (error) {
      rejected = error.message === "存档镜像写入受阻";
    } finally {
      Storage.prototype.setItem = setItem;
    }
    const previousSaveKept = localStorage.getItem(saveKey) === committed &&
      player.records.orekiAutobuyerRollbackId === token;
    return {
      rejected, previousSaveKept,
      retryCommitted: GameStorage.save(true) && localStorage.getItem(saveKey) !== committed,
    };
  });
  expect(result).toEqual({ rejected: true, previousSaveKept: true, retryCommitted: true });
});

test("首次 Android 写盘失败后，浏览器镜像仍能恢复托管前设置", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const staged = await page.evaluate(async () => {
    GameIntervals.stop();
    OrekiSmartExecutor.setEnabled(true);
    player.auto.autobuyersOn = true;
    const dimension = Autobuyer.antimatterDimension(1);
    dimension.isActive = false;
    dimension.mode = AUTOBUYER_MODE.BUY_SINGLE;
    const state = OrekiManagedAutobuyerState;
    state.applyAll({ tick: state.debugState().lastTick + 1 });
    GameStorage.clientSaveJournal = {
      write() { return Promise.reject(new Error("首次设备写入失败")); },
    };
    const failed = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!GameStorage.save(true)) throw new Error("浏览器镜像未写入");
      failed.push(await GameStorage.clientSaveCommit.then(() => false, () => true));
    }
    OrekiSmartExecutor.setEnabled(false);
    const root = GameSaveSerializer.deserialize(localStorage.getItem(GameStorage.localStorageKey));
    const mirror = root.saves[root.current];
    const key = `oreki.managedAutobuyerOriginals:${root.current}:${mirror.records.gameCreatedTime}:snapshots`;
    return {
      failed,
      matching: mirror.records.orekiAutobuyerRollbackId === mirror.records.orekiAutobuyerRollback?.commitId,
      indexWritten: localStorage.getItem(key) !== null,
    };
  });
  expect(staged).toEqual({ failed: [true, true, true], matching: true, indexWritten: false });
  await page.reload();
  await expect(page.locator("#loading")).toBeHidden();
  expect(await page.evaluate(() => ({
    active: Autobuyer.antimatterDimension(1).isActive,
    mode: Autobuyer.antimatterDimension(1).mode,
  }))).toEqual({ active: false, mode: 1 });
});

test("Android 回执延迟时每次存档自带回滚记录，浏览器索引不随写入增长", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const outcome = await page.evaluate(async () => {
    GameIntervals.stop();
    const executor = OrekiSmartExecutor;
    const managed = OrekiManagedAutobuyerState;
    const dimension = Autobuyer.antimatterDimension(1);
    executor.setEnabled(true);
    player.auto.autobuyersOn = true;
    dimension.isActive = false;
    dimension.mode = AUTOBUYER_MODE.BUY_SINGLE;
    managed.applyAll({ tick: managed.debugState().lastTick + 1 });
    const writes = [];
    GameStorage.clientSaveJournal = {
      write(_key, encoded) {
        return new Promise(resolve => writes.push({ encoded, resolve }));
      },
    };
    const indexKey = "oreki.managedAutobuyerOriginals:" + GameStorage.currentSlot +
      ":" + player.records.gameCreatedTime + ":snapshots";
    for (let index = 0; index < 12; index++) {
      if (!GameStorage.save(true)) throw new Error("存档镜像未写入");
    }
    const pending = localStorage.getItem(indexKey);
    const commits = writes.map(({ encoded }) => {
      const root = GameSaveSerializer.deserialize(encoded);
      const saved = root.saves[root.current];
      return saved.records.orekiAutobuyerRollbackId === saved.records.orekiAutobuyerRollback?.commitId
        ? saved.records.orekiAutobuyerRollbackId : null;
    });
    writes.forEach(({ resolve }) => resolve());
    await GameStorage.clientSaveCommit;
    return {
      pendingCount: pending === null ? 0 : JSON.parse(pending).pending.length,
      allEmbedded: commits.every(id => /^[a-f0-9]{32}$/u.test(id)),
      unique: new Set(commits).size,
    };
  });
  expect(outcome).toEqual({ pendingCount: 0, allEmbedded: true, unique: 12 });
});
