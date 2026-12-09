import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { verifyAndroidWebViewWasm } from "./verify_android_webview_wasm.mjs";
import { writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { _android } from "@playwright/test";

const [activity, output, apkSha256, wasmSha256] = process.argv.slice(2);
const serial = "emulator-5554";
const app = "net.oreki.antimatterdimensions.debug";
const sha = process.env.GITHUB_SHA;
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

const devices = await _android.devices();
assert.deepEqual(devices.map(device => device.serial()), [serial]);
const [device] = devices;
const receipt = { sourceSha: sha, apkSha256, background: "NOT RUN", offlineProgress: "NOT RUN", processRestart: "NOT RUN" };

async function gamePage(processId) {
  // 按进程选 WebView，避免设备列表尚未移除刚被停止的旧页面。
  const webView = await device.webView({ socketName: `webview_devtools_remote_${processId}` }, { timeout: 45_000 });
  assert.equal(webView.pid(), Number(processId));
  assert.equal(webView.pkg(), app);
  const page = await webView.page();
  await page.waitForURL(/^https?:\/\/tauri\.localhost(?:\/|$)/, { timeout: 30_000 });
  await page.waitForFunction(() => window.GameUI?.initialized &&
    window.GameIntervals?.gameLoop.isStarted && window.player?.records.realTimePlayed > 0,
    null, { timeout: 30_000 });
  return page;
}

try {
  const pid = adb("pidof", app);
  assert.match(pid, /^\d+$/);
  const page = await gamePage(pid);
  receipt.wasmSha256 = await verifyAndroidWebViewWasm(page, wasmSha256);
  const initial = await page.evaluate(() => ({
    savedAt: GameStorage.lastSaveTime,
    playMs: player.records.realTimePlayed,
    offlineMs: player.speedrun.offlineTimeUsed,
  }));

  const backgroundAt = performance.now();
  adb("input", "keyevent", "KEYCODE_HOME");
  const visibilityDeadline = backgroundAt + 15_000;
  while (adb("dumpsys", "activity", "activities").split("\n").some(
    line => line.includes("topResumedActivity") && line.includes(` ${app}/`)
  )) {
    assert.ok(performance.now() < visibilityDeadline, "Android 未离开候选 Activity");
    await delay(250);
  }
  await page.waitForFunction(({ savedAt, playMs }) => {
    const root = GameSaveSerializer.deserialize(localStorage.getItem(GameStorage.localStorageKey));
    return !GameIntervals.gameLoop.isStarted &&
      GameStorage.lastSaveTime > savedAt && root?.saves?.[root.current]?.records?.realTimePlayed >= playMs;
  }, initial, { polling: 250, timeout: 15_000 });
  receipt.background = "PASS";
  // 12 秒位于生产快速离线模拟的 10–50 秒窗口。
  await delay(Math.max(0, 12_000 - (performance.now() - backgroundAt)));
  start();
  assert.equal(adb("pidof", app), pid, "返回前台运行于原进程");
  await page.waitForFunction(({ savedAt, offlineMs }) =>
    document.visibilityState === "visible" && GameIntervals.gameLoop.isStarted &&
    GameStorage.lastSaveTime > savedAt && player.speedrun.offlineTimeUsed > offlineMs,
    initial, { timeout: 30_000 });
  const resumed = await page.evaluate(() => {
    const root = GameSaveSerializer.deserialize(localStorage.getItem(GameStorage.localStorageKey));
    const saved = root?.saves?.[root.current];
    return { savedAt: GameStorage.lastSaveTime, offlineMs: player.speedrun.offlineTimeUsed,
      storedId: saved?.records?.gameCreatedTime, storedPlayMs: saved?.records?.realTimePlayed };
  });
  assert.ok(resumed.storedPlayMs > 0, "后台检查点应保存真实游戏时间");
  assert.ok(resumed.storedId > 0, "检查点应包含原槽身份");
  const offlineDeltaMs = resumed.offlineMs - initial.offlineMs;
  assert.ok(offlineDeltaMs > 10_000 && offlineDeltaMs <= performance.now() - backgroundAt + 2_000);
  Object.assign(receipt, { offlineProgress: "PASS", offlineDeltaMs });

  adb("input", "keyevent", "KEYCODE_HOME");
  adb("am", "force-stop", app);
  assert.equal(adb("pidof " + app + " || true"), "");
  start();
  const restartedPid = adb("pidof", app);
  assert.match(restartedPid, /^\d+$/);
  assert.notEqual(restartedPid, pid, "进程应重新创建");
  const restored = await (await gamePage(restartedPid)).evaluate(() => ({
    id: player.records.gameCreatedTime, playMs: player.records.realTimePlayed,
  }));
  assert.equal(restored.id, resumed.storedId);
  assert.ok(restored.playMs >= resumed.storedPlayMs, "重启后应保留真实进度");
  receipt.processRestart = "PASS";
} catch (error) {
  receipt.failure = String(error.message);
  throw error;
} finally {
  try {
    writeFileSync(output, JSON.stringify(receipt, null, 2) + "\n");
  } finally {
    await device.close();
  }
}
