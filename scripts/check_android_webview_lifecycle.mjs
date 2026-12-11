import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { connectAndroidWebView, readAndroidApplicationPid, withTimeout } from "./connect_android_webview.mjs";
import { verifyAndroidWebViewWasm } from "./verify_android_webview_wasm.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { _android } from "@playwright/test";

const [activity, output, apkSha256, wasmSha256] = process.argv.slice(2);
const serial = "emulator-5554";
const app = "net.oreki.antimatterdimensions.debug";
const sha = process.env.GITHUB_SHA;
const backupRestoreName = "Android 恢复备份验证";
assert.equal(process.env.GITHUB_ACTIONS, "true");
assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted");
assert.equal(process.env.RUNNER_OS, "Linux");
assert.match(sha, /^[a-f0-9]{40}$/);
assert.match(apkSha256, /^[a-f0-9]{64}$/);
assert.match(activity, /^net\.oreki\.antimatterdimensions\.debug\/[A-Za-z0-9_.]+$/);

function adb(...args) {
  return execFileSync("adb", ["-s", serial, "shell", ...args], { encoding: "utf8", timeout: 40_000 }).trim();
}

function start() {
  assert.match(adb("am", "start", "-W", "-n", activity), /^Status: ok\r?$/m);
}

const devices = await withTimeout(() => _android.devices(), 30_000, "枚举 Android 测试设备");
assert.deepEqual(devices.map(device => device.serial()), [serial]);
const [device] = devices;
const receipt = {
  sourceSha: sha, apkSha256, background: "NOT RUN", offlineProgress: "NOT RUN", processRestart: "NOT RUN",
  portableSaveImport: "NOT RUN", managedAutobuyerRollback: "NOT RUN", backupRestore: "NOT RUN",
};

async function gamePage(pid) {
  const page = await connectAndroidWebView(device, app, pid);
  await page.waitForFunction(() => window.GameUI?.initialized &&
    window.GameIntervals?.gameLoop.isStarted && window.player?.records.realTimePlayed > 0,
    null, { timeout: 30_000 });
  return page;
}

async function backgroundCheckpoint(page) {
  const before = await page.evaluate(() => {
    const previousSave = localStorage.getItem(GameStorage.localStorageKey);
    const playMs = player.records.realTimePlayed;
    const offlineMs = player.speedrun.offlineTimeUsed;
    delete window.orekiObservedCheckpoint;
    window.addEventListener("oreki-client-checkpoint-saved", () => {
      const encoded = localStorage.getItem(GameStorage.localStorageKey);
      const root = GameSaveSerializer.deserialize(encoded);
      const saved = root?.saves?.[root.current];
      if (!saved) return;
      window.orekiObservedCheckpoint = {
        changed: encoded !== previousSave,
        slot: root.current,
        id: saved.records.gameCreatedTime,
        playMs: saved.records.realTimePlayed,
        savedUpdate: saved.lastUpdate,
      };
    }, { once: true });
    return { playMs, offlineMs };
  });
  adb("input", "keyevent", "KEYCODE_HOME");
  const visibilityDeadline = performance.now() + 15_000;
  while (adb("dumpsys", "activity", "activities").split("\n").some(
    line => line.includes("topResumedActivity") && line.includes(` ${app}/`)
  )) {
    assert.ok(performance.now() < visibilityDeadline, "Android 未离开候选 Activity");
    await delay(250);
  }
  const checkpoint = await page.waitForFunction(() =>
    !GameIntervals.gameLoop.isStarted && window.orekiObservedCheckpoint,
  null, { polling: 250, timeout: 15_000 }).then(handle => handle.jsonValue());
  assert.equal(checkpoint.changed, true, "该次暂停应写入新的检查点");
  assert.ok(checkpoint.playMs >= before.playMs, "检查点应包含暂停前的真实游戏时间");
  assert.ok(checkpoint.id > 0 && checkpoint.savedUpdate > 0, "检查点应包含存档身份及其时钟");
  return { checkpoint, before };
}

async function stagePortableSaveImport(page) {
  const fixtureBytes = readFileSync(new URL("../savestates/regression/legal-eternity.txt", import.meta.url));
  const fixture = fixtureBytes.toString("utf8").trim();
  const importResult = await page.evaluate(async save => {
    const progress = data => ({
      id: data.records.gameCreatedTime,
      infinities: String(data.infinities),
      eternities: String(data.eternities),
      realities: data.realities,
    });
    const original = GameSaveSerializer.deserialize(save);
    const expected = progress(original);
    const slot = GameStorage.currentSlot;
    const previousId = player.records.gameCreatedTime;
    // 本轮只核对导入与落盘，避免以旧测试样本的存档日期触发大量离线补算。
    GameStorage.offlineEnabled = false;
    if (!GameStorage.import(save)) throw new Error(GameStorage.lastImportError || "原版存档导入失败");
    const loaded = progress(player);
    await GameStorage.clientSaveCommit;
    const saved = GameSaveSerializer.deserialize(await GameStorage.clientSaveJournal.read(GameStorage.localStorageKey));
    return { expected, loaded, persisted: progress(saved.saves[slot]), slot, previousId };
  }, fixture);
  assert.notEqual(importResult.loaded.id, importResult.previousId, "必须加载实际不同的测试档");
  assert.deepEqual(importResult.loaded, importResult.expected, "导入后应保留原版阶段与身份");
  assert.deepEqual(importResult.persisted, importResult.expected, "导入的存档必须实际落盘");
  return {
    slot: importResult.slot,
    progress: importResult.expected,
    sha256: createHash("sha256").update(fixtureBytes).digest("hex"),
  };
}

async function verifyBackupRestore(page) {
  const saved = await page.evaluate(name => {
    GameIntervals.stop();
    player.options.saveFileName = name;
    player.options.loadBackupWithoutOffline = true;
    GameStorage.saveToReserveSlot();
    player.options.saveFileName = "恢复之前";
    Modal.backupWindows.show();
    return GameStorage.loadFromBackup(8)?.options.saveFileName;
  }, backupRestoreName);
  assert.equal(saved, backupRestoreName, "设备必须先创建可恢复的备份");

  const reserveRow = page.locator(".c-modal .c-bordered-entry")
    .filter({ has: page.getByRole("heading", { name: "槽位 #8:", exact: true }) });
  await reserveRow.getByRole("button", { name: "加载", exact: true }).click({ timeout: 10_000 });
  const result = await withTimeout(() => page.evaluate(async () => {
    const commit = GameStorage.clientSaveCommit;
    if (!commit) throw new Error("设备没有备份写入回执");
    await commit;
    const root = GameSaveSerializer.deserialize(await GameStorage.clientSaveJournal.read(GameStorage.localStorageKey));
    return {
      loaded: player.options.saveFileName,
      persisted: root.saves[root.current].options.saveFileName,
      sameSlot: root.current === GameStorage.currentSlot,
      confirmed: GameStorage.pendingBackupRestore === undefined,
    };
  }), 15_000, "等待备份恢复写入并从设备读回");
  assert.deepEqual(result, {
    loaded: backupRestoreName, persisted: backupRestoreName, sameSlot: true, confirmed: true,
  });
}

async function checkSaveRestarts(page, previousPid, portableImport) {
  const staged = await page.evaluate(async () => {
    const emptySlot = [0, 1, 2].find(slot => !GameStorage.saves[slot]);
    if (emptySlot === undefined) throw new Error("托管恢复测试需要独立空槽");
    GameStorage.loadSlot(emptySlot);
    GameIntervals.stop();
    await GameStorage.clientSaveCommit;
    const executor = OrekiSmartExecutor;
    const manager = OrekiManagedAutobuyerState;
    const [first, second] = [1, 2].map(tier => Autobuyer.antimatterDimension(tier));
    const journal = GameStorage.clientSaveJournal;
    const key = GameStorage.localStorageKey;
    const activeSave = encoded => {
      const root = GameSaveSerializer.deserialize(encoded);
      return root.saves[root.current];
    };
    const takeOverAndSave = () => {
      executor.setEnabled(true);
      player.auto.autobuyersOn = true;
      manager.applyAll({ tick: manager.debugState().lastTick + 1 });
      if (!GameStorage.save(true)) throw new Error("无法保存托管测试档");
    };
    first.isActive = false;
    first.mode = AUTOBUYER_MODE.BUY_SINGLE;
    second.isActive = true;
    second.mode = AUTOBUYER_MODE.BUY_10;
    takeOverAndSave();
    await GameStorage.clientSaveCommit;
    const committed = await journal.read(key);
    const stored = activeSave(committed);
    executor.setEnabled(false);

    first.isActive = true;
    first.mode = AUTOBUYER_MODE.BUY_10;
    second.isActive = false;
    second.mode = AUTOBUYER_MODE.BUY_SINGLE;
    let uncommitted;
    // 模拟进程在把第二份快照送入持久事务前被终止，第一份真实写入 IndexedDB。
    journal.write = (_key, encoded) => {
      uncommitted = encoded;
      return new Promise(() => {});
    };
    takeOverAndSave();
    executor.setEnabled(false);
    const pending = activeSave(uncommitted);
    const rollbackKey = `oreki.managedAutobuyerOriginals:${GameStorage.currentSlot}:${stored.records.gameCreatedTime}:snapshots`;
    // 模拟强停后 WebView 恢复索引不可用，只允许从实际设备提交读出原值。
    localStorage.removeItem(rollbackKey);
    return {
      slot: GameStorage.currentSlot,
      id: stored.records.gameCreatedTime,
      committedId: stored.records.orekiAutobuyerRollbackId,
      embeddedId: stored.records.orekiAutobuyerRollback?.commitId,
      pendingId: pending.records.orekiAutobuyerRollbackId,
      sameGameState: stored.lastUpdate === pending.lastUpdate &&
        JSON.stringify(stored.auto) === JSON.stringify(pending.auto),
      firstStillOnDevice: (await journal.read(key)) === committed,
      pendingDiffersFromDevice: localStorage.getItem(key) === uncommitted && uncommitted !== committed,
    };
  });
  assert.equal(staged.sameGameState, true, "两份快照需要具有同样的原指纹");
  assert.equal(staged.firstStillOnDevice, true, "设备仍应持有第一份已确认存档");
  assert.equal(staged.pendingDiffersFromDevice, true, "浏览器缓存与设备记录应处于不同提交");
  assert.match(staged.committedId, /^[a-f0-9]{32}$/);
  assert.match(staged.pendingId, /^[a-f0-9]{32}$/);
  assert.equal(staged.embeddedId, staged.committedId, "设备提交应包含自身的恢复记录");
  assert.notEqual(staged.pendingId, staged.committedId);

  adb("am", "force-stop", app);
  start();
  const restartedPid = readAndroidApplicationPid(device, app);
  assert.notEqual(restartedPid, previousPid, "需要在新进程检查设备真实落盘结果");
  const restartedPage = await gamePage(restartedPid);
  const failures = [];
  receipt.managedAutobuyerRollback = "FAIL";
  try {
    const managed = await restartedPage.evaluate(() => {
      GameIntervals.stop();
      // 从刚启动的托管存档读取原值，然后才切换到另一槽位。
      OrekiSmartExecutor.setEnabled(false);
      return {
        slot: GameStorage.currentSlot,
        id: player.records.gameCreatedTime,
        commitId: player.records.orekiAutobuyerRollbackId,
        settings: [1, 2].map(tier => {
          const autobuyer = Autobuyer.antimatterDimension(tier);
          return [autobuyer.isActive, autobuyer.mode];
        }),
      };
    });
    assert.deepEqual(managed, {
      slot: staged.slot, id: staged.id, commitId: staged.committedId, settings: [[false, 1], [true, 10]],
    });
    receipt.managedAutobuyerRollback = "PASS";
  } catch (error) {
    failures.push(new Error(`托管恢复：${error.message}`, { cause: error }));
  }

  receipt.portableSaveImport = "FAIL";
  try {
    const portable = await restartedPage.evaluate(async portableSlot => {
      GameIntervals.stop();
      // 两个独立槽位共用一次物理重启。先读设备存档，再走生产入口切槽。
      const deviceSave = await GameStorage.clientSaveJournal.read(GameStorage.localStorageKey);
      const importedSlot = GameSaveSerializer.deserialize(deviceSave).saves[portableSlot];
      const progressOf = save => ({
        id: save.records.gameCreatedTime,
        infinities: String(save.infinities),
        eternities: String(save.eternities),
        realities: save.realities,
      });
      GameStorage.offlineEnabled = false;
      GameStorage.loadSlot(portableSlot);
      return {
        persisted: progressOf(importedSlot), loaded: progressOf(player), slot: GameStorage.currentSlot,
      };
    }, portableImport.slot);
    assert.deepEqual(portable, {
      persisted: portableImport.progress, loaded: portableImport.progress, slot: portableImport.slot,
    });
    receipt.portableSaveImport = "PASS";
    receipt.portableSaveSha256 = portableImport.sha256;
  } catch (error) {
    failures.push(new Error(`导入槽恢复：${error.message}`, { cause: error }));
  }

  if (failures.length === 1) throw failures[0];
  if (failures.length > 1) {
    throw new AggregateError(failures, failures.map(error => error.message).join("\n"));
  }
  return restartedPage;
}

try {
  const pid = readAndroidApplicationPid(device, app);
  const page = await gamePage(pid);
  receipt.wasmSha256 = await verifyAndroidWebViewWasm(page, wasmSha256);
  const firstPause = await backgroundCheckpoint(page);
  receipt.background = "PASS";
  // 从确认实际暂停和落盘开始等待，确保达到生产快速离线模拟的真实窗口。
  await delay(12_000);
  await page.evaluate(() => {
    window.addEventListener("oreki-client-resuming", () => {
      window.orekiObservedResumeTime = Date.now();
    }, { once: true });
  });
  start();
  assert.equal(adb("pidof", app), pid, "返回前台运行于原进程");
  await page.waitForFunction(offlineMs =>
    document.visibilityState === "visible" && GameIntervals.gameLoop.isStarted &&
    Number.isFinite(window.orekiObservedResumeTime) && player.speedrun.offlineTimeUsed > offlineMs,
  firstPause.before.offlineMs, { timeout: 30_000 });
  const resumed = await page.evaluate(() => ({
    offlineMs: player.speedrun.offlineTimeUsed,
    wallTime: window.orekiObservedResumeTime,
  }));
  const offlineDeltaMs = resumed.offlineMs - firstPause.before.offlineMs;
  const offlineWindowMs = resumed.wallTime - firstPause.checkpoint.savedUpdate;
  assert.ok(offlineDeltaMs > 10_000 && offlineDeltaMs <= offlineWindowMs + 2_000);
  Object.assign(receipt, { offlineProgress: "PASS", offlineDeltaMs, offlineWindowMs });

  const { checkpoint: latest } = await backgroundCheckpoint(page);
  assert.ok(latest.savedUpdate > firstPause.checkpoint.savedUpdate, "终止进程前应观察到不同的检查点");
  adb("am", "force-stop", app);
  assert.equal(adb("pidof " + app + " || true"), "");
  start();
  const restartedPid = readAndroidApplicationPid(device, app);
  assert.notEqual(restartedPid, pid, "进程应重新创建");
  const restartedPage = await gamePage(restartedPid);
  const restored = await restartedPage.evaluate(() => ({
    slot: GameStorage.currentSlot,
    id: player.records.gameCreatedTime,
    playMs: player.records.realTimePlayed,
    loadedUpdate: GameStorage.lastUpdateOnLoad,
  }));
  assert.equal(restored.slot, latest.slot, "重启后应恢复当前存档槽");
  assert.equal(restored.id, latest.id, "重启后应恢复同一个存档");
  assert.equal(restored.loadedUpdate, latest.savedUpdate, "重启后应读取强停之前最后一次后台检查点");
  assert.ok(restored.playMs >= latest.playMs, "重启后应保留最新真实游戏进度");
  receipt.checkpoint = { slot: latest.slot, savedUpdate: latest.savedUpdate, loadedUpdate: restored.loadedUpdate };
  receipt.processRestart = "PASS";
  receipt.portableSaveImport = "FAIL";
  const portableImport = await stagePortableSaveImport(restartedPage);
  receipt.portableSaveImport = "NOT RUN";
  receipt.backupRestore = "FAIL";
  await verifyBackupRestore(restartedPage);
  receipt.managedAutobuyerRollback = "FAIL";
  const reloadedPage = await checkSaveRestarts(restartedPage, restartedPid, portableImport);
  const backupAfterRestart = await withTimeout(() => reloadedPage.evaluate(async slot => {
    const encoded = await GameStorage.clientSaveJournal.read(GameStorage.localStorageKey);
    const root = GameSaveSerializer.deserialize(encoded);
    return {
      currentSlot: GameStorage.currentSlot,
      persistedName: root?.saves?.[slot]?.options.saveFileName,
      loadedName: player.options.saveFileName,
    };
  }, portableImport.slot), 15_000, "重启后读回已恢复的备份");
  assert.deepEqual(backupAfterRestart, {
    currentSlot: portableImport.slot, persistedName: backupRestoreName, loadedName: backupRestoreName,
  });
  receipt.backupRestore = "PASS";
} catch (error) {
  receipt.failure = String(error.message);
  throw error;
} finally {
  try {
    writeFileSync(output, JSON.stringify(receipt, null, 2) + "\n");
  } finally {
    await withTimeout(() => device.close(), 15_000, "断开 Android 测试设备");
  }
}
