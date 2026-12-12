import { expect, test } from "@playwright/test";

async function openSaveOptions(page) {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => Tab.options.saving.show(true));
}

async function nameCurrentSave(page, name) {
  const input = page.getByPlaceholder("自定义名称");
  await input.fill(name);
  await input.press("Tab");
}

async function exportFile(page, controls, path) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    controls.getByRole("button", { name: "以文件形式导出" }).click(),
  ]);
  await download.saveAs(path);
}

async function chooseFile(page, control, file) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    control.click(),
  ]);
  await chooser.setFiles(file);
}

test("the browser exports and reimports a real new save through a Unicode path", async ({ page }, testInfo) => {
  await openSaveOptions(page);
  await nameCurrentSave(page, "Original");
  const path = testInfo.outputPath("存档文件", "真实新档.txt");
  await exportFile(page, page, path);

  await nameCurrentSave(page, "Temporary");
  await chooseFile(page, page.locator('input[type="file"]'), path);
  await expect.poll(() => page.evaluate(() => player.options.saveFileName)).toBe("Original");
});

test("旧备份缺少后期字段时仍显示早期资源摘要", async ({ page }) => {
  await openSaveOptions(page);
  const snapshots = await page.evaluate(() => {
    const backups = [
      { antimatter: "4321" },
      { antimatter: "1234", infinityPoints: "200" },
      { antimatter: "1234", reality: { realityMachines: "500" }, celestials: {} },
      { antimatter: "1234", reality: { realityMachines: "500" }, celestials: { pelle: { realityShards: "600" } } },
    ];
    return backups.map((backup, index) => {
      const key = GameStorage.backupDataKey(GameStorage.currentSlot, index + 1);
      const encoded = GameSaveSerializer.serialize(backup);
      localStorage.setItem(key, encoded);
      return { key, encoded };
    });
  });
  await page.getByRole("button", { name: "打开自动备份存档菜单" }).click();
  const slots = page.locator(".c-modal .c-bordered-entry");
  const resourceNames = ["反物质", "无限点数", "现实机器", "现实碎片"];
  for (const [index, name] of resourceNames.entries()) {
    const slot = slots.filter({ has: page.getByRole("heading", { name: `槽位 #${index + 1}:`, exact: true }) });
    await expect(slot.getByText(new RegExp(`^${name}: .+`, "u"))).toBeVisible();
  }
  expect(await page.evaluate(list => list.every(({ key, encoded }) => localStorage.getItem(key) === encoded),
    snapshots)).toBe(true);
});

test("导入同一计时的备份后，预览和恢复均使用新备份", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await openSaveOptions(page);
  await page.evaluate(() => {
    player.options.loadBackupWithoutOffline = true;
    player.options.saveFileName = "原来的备份";
    Currency.antimatter.value = new Decimal(10);
    GameStorage.saveToReserveSlot();
  });

  await page.getByRole("button", { name: "打开自动备份存档菜单" }).click();
  const slot = page.locator(".c-modal .c-bordered-entry", { has: page.getByRole("heading", { name: "槽位 #8:", exact: true }) });
  await expect(slot.getByText("反物质: 10", { exact: true })).toBeVisible();
  const unchangedSlot = page.locator(".c-modal .c-bordered-entry", {
    has: page.getByRole("heading", { name: "槽位 #1:", exact: true }),
  });
  await unchangedSlot.evaluate(element => element.setAttribute("data-unchanged-row", "original"));

  const imported = await page.evaluate(() => {
    const backup = GameSaveSerializer.deserialize(GameSaveSerializer.serialize(player));
    backup.options.saveFileName = "同计时的新备份";
    backup.antimatter = new Decimal(54321);
    const originalMetadata = GameStorage.lastBackupTimes[8];
    const success = GameStorage.importBackupsFromFile(GameSaveSerializer.serialize({
      8: backup, time: { 8: originalMetadata },
    }));
    return { success, name: GameStorage.loadFromBackup(8).options.saveFileName };
  });
  expect(imported).toEqual({ success: true, name: "同计时的新备份" });
  const expectedPreview = await page.evaluate(() => "反物质: " + formatPostBreak(new Decimal(54321), 2));
  await expect(slot.getByText(expectedPreview, { exact: true })).toBeVisible();
  await expect(slot.getByText("反物质: 10", { exact: true })).toHaveCount(0);
  await expect(unchangedSlot).toHaveAttribute("data-unchanged-row", "original");
  const restore = slot.getByRole("button", { name: "加载", exact: true });
  await restore.scrollIntoViewIfNeeded();
  await expect(restore).toBeInViewport({ ratio: 1 });
  await restore.click();
  await expect.poll(() => page.evaluate(() => player.options.saveFileName)).toBe("同计时的新备份");
});

test("恢复备份等待该次设备写入确认后才报告成功", async ({ page }) => {
  await openSaveOptions(page);
  await page.evaluate(() => {
    player.options.loadBackupWithoutOffline = true;
    player.options.saveFileName = "等待写入的备份";
    GameStorage.saveToReserveSlot();
    player.options.saveFileName = "恢复之前";
    window.backupRestoreNotices = [];
    const info = GameUI.notify.info.bind(GameUI.notify);
    GameUI.notify.info = message => {
      window.backupRestoreNotices.push(message);
      info(message);
    };
    GameStorage.clientSaveJournal = {
      write: () => new Promise((resolve, reject) => {
        window.confirmBackupRestoreWrite = resolve;
        window.rejectBackupRestoreWrite = reject;
      }),
    };
  });

  await page.getByRole("button", { name: "打开自动备份存档菜单" }).click();
  const slot = page.locator(".c-modal .c-bordered-entry", { has: page.getByRole("heading", { name: "槽位 #8:", exact: true }) });
  await slot.getByRole("button", { name: "加载", exact: true }).click();
  await expect.poll(() => page.evaluate(() => player.options.saveFileName)).toBe("等待写入的备份");
  const isReported = () => page.evaluate(() =>
    window.backupRestoreNotices.some(message => message === "游戏已加载备份槽位 #8"));
  expect(await isReported()).toBe(false);

  await page.evaluate(async () => {
    const failedWrite = GameStorage.clientSaveCommit.catch(() => {});
    window.rejectBackupRestoreWrite(new Error("设备暂时拒绝备份写入"));
    await failedWrite;
  });
  expect(await isReported()).toBe(false);
  expect(await page.evaluate(() => GameStorage.save(true))).toBe(true);
  await page.evaluate(() => window.confirmBackupRestoreWrite());
  await expect.poll(isReported).toBe(true);
});

test("backup file imports update the live backup index and preserve it on invalid input", async ({ page }, testInfo) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await openSaveOptions(page);
  await nameCurrentSave(page, "Original backup");
  await page.evaluate(() => GameStorage.saveToReserveSlot());
  const originalBackupTime = await page.evaluate(() => GameStorage.lastBackupTimes[8]);

  await page.getByRole("button", { name: "打开自动备份存档菜单" }).click();
  const backupModal = page.locator(".c-modal");
  const path = testInfo.outputPath("存档文件", "自动备份.txt");
  await exportFile(page, backupModal, path);
  await page.keyboard.press("Escape");
  await expect(backupModal).toBeHidden();

  await nameCurrentSave(page, "Local backup");
  await page.evaluate(() => GameStorage.saveToReserveSlot());
  const localBackupTime = await page.evaluate(() => GameStorage.lastBackupTimes[8]);
  await page.getByRole("button", { name: "打开自动备份存档菜单" }).click();
  const importButton = backupModal.getByRole("button", { name: "导入存档文件", exact: true });
  const getReserveBackup = () => page.evaluate(() => {
    const timesKey = GameStorage.backupTimeKey(GameStorage.currentSlot);
    return {
      name: GameStorage.loadFromBackup(8).options.saveFileName,
      time: GameStorage.lastBackupTimes[8],
      persistedTime: GameSaveSerializer.deserialize(localStorage.getItem(timesKey))?.[8],
    };
  });
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    const metadataKey = GameStorage.backupTimeKey(GameStorage.currentSlot);
    Storage.prototype.setItem = function(key, value) {
      if (key === metadataKey) {
        Storage.prototype.setItem = setItem;
        throw new DOMException("测试备份真写入失败", "QuotaExceededError");
      }
      return setItem.call(this, key, value);
    };
  });
  await chooseFile(page, importButton, path);
  await expect(page.getByText("无法写入备份，原备份已保留。请检查存储空间后重试。", { exact: true })).toBeVisible();
  expect(await getReserveBackup()).toEqual({ name: "Local backup", time: localBackupTime,
    persistedTime: localBackupTime });
  await page.getByRole("button", { name: "嗯呐", exact: true }).click();

  await chooseFile(page, importButton, path);
  const importedBackup = { name: "Original backup", time: originalBackupTime, persistedTime: originalBackupTime };
  await expect.poll(getReserveBackup).toEqual(importedBackup);

  await chooseFile(page, importButton, {
    name: "无效备份.txt", mimeType: "text/plain", buffer: Buffer.from("无效备份"),
  });
  await expect(page.getByText("无法导入备份（格式无法识别或无效）。", { exact: true })).toBeVisible();
  expect(await getReserveBackup()).toEqual(importedBackup);
  expect(pageErrors).toEqual([]);
});

for (const backup of [false, true]) {
  test(`a pending ${backup ? "backup" : "save"} import cannot write after switching slots`, async ({ page }, testInfo) => {
    await openSaveOptions(page);
    await nameCurrentSave(page, "Source");
    if (backup) {
      await page.evaluate(() => GameStorage.saveToReserveSlot());
      await page.getByRole("button", { name: "打开自动备份存档菜单" }).click();
    }
    const controls = backup ? page.locator(".c-modal") : page;
    const path = testInfo.outputPath("存档文件", "延迟导入.txt");
    await exportFile(page, controls, path);

    await page.evaluate(() => {
      const read = FileReader.prototype.readAsText;
      FileReader.prototype.readAsText = function(file) {
        FileReader.prototype.readAsText = read;
        window.finishTestFileRead = () => read.call(this, file);
      };
    });
    const chooser = backup
      ? controls.getByRole("button", { name: "导入存档文件", exact: true })
      : page.locator('input[type="file"]');
    await chooseFile(page, chooser, path);
    await expect.poll(() => page.evaluate(() => typeof window.finishTestFileRead)).toBe("function");

    const destinationBeforeRead = await page.evaluate(() => {
      GameStorage.loadSlot(1);
      GameStorage.saveToReserveSlot();
      const backupKey = GameStorage.backupDataKey(1, 8);
      const original = localStorage.getItem(backupKey);
      window.finishTestFileRead();
      return original;
    });
    expect(destinationBeforeRead).not.toBeNull();
    await expect(page.getByText("当前存档已变更，导入已取消。请重新选择文件。")).toBeVisible();
    expect(await page.evaluate(() => ({
      slot: GameStorage.currentSlot,
      name: player.options.saveFileName,
      backup: localStorage.getItem(GameStorage.backupDataKey(1, 8)),
    }))).toEqual({ slot: 1, name: "", backup: destinationBeforeRead });
  });
}

test("正常存档只解码一次预览并避开彩蛋哈希，短彩蛋仍可解锁", async ({ page }) => {
  await openSaveOptions(page);
  const save = await page.evaluate(() => {
    GameIntervals.stop();
    player.options.saveFileName = "流畅导入";
    const encoded = GameSaveSerializer.serialize(player);
    player.options.saveFileName = "导入前";
    const observations = { digests: 0, decodes: 0 };
    const deserialize = GameSaveSerializer.deserialize;
    GameSaveSerializer.deserialize = function(input) {
      if (input === encoded) observations.decodes++;
      return deserialize.call(this, input);
    };
    const secretImport = window.isSecretImport;
    const applySecretImport = window.tryImportSecret;
    const secretTheme = Theme.secretThemeIndex;
    window.isSecretImport = function(input) {
      if (input === encoded) observations.digests++;
      return secretImport(input);
    };
    window.tryImportSecret = function(input) {
      if (input === encoded) observations.digests++;
      return applySecretImport(input);
    };
    Theme.secretThemeIndex = function(input) {
      if (input === encoded) observations.digests++;
      return secretTheme.call(this, input);
    };
    window.saveImportObservations = observations;
    return encoded;
  });

  await page.evaluate(() => Modal.import.show());
  await page.locator(".c-modal-import__input").fill(save);
  await expect(page.getByText("存档名称：流畅导入")).toBeVisible();
  expect(await page.evaluate(() => window.saveImportObservations)).toEqual({ digests: 0, decodes: 1 });
  await page.getByRole("button", { name: "导入", exact: true }).click();
  await expect.poll(() => page.evaluate(() => player.options.saveFileName)).toBe("流畅导入");
  expect(await page.evaluate(() => window.saveImportObservations)).toEqual({ digests: 0, decodes: 2 });

  await page.evaluate(() => Modal.import.show());
  await page.locator(".c-modal-import__input").fill("s a v e");
  await expect(page.getByText("？？？", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "导入", exact: true }).click();
  await expect.poll(() => page.evaluate(() => SecretAchievement(37).isUnlocked)).toBe(true);
  expect(await page.evaluate(() => player.options.saveFileName)).toBe("流畅导入");
});
