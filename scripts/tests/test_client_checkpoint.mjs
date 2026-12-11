import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { installClientCheckpoint } from "../../src/core/storage/oreki-client-checkpoint.js";
import { OFFLINE_SIMULATION_MODE, offlineSimulationMode } from "../../src/core/storage/oreki-offline-simulation-policy.js";

test("同步离线补算使用与分批执行一致的剩余步数", async () => {
  const browser = { window: {}, setTimeout };
  vm.runInNewContext(readFileSync(new URL("../../src/core/async-utils.js", import.meta.url), "utf8"), browser);
  const asyncRunner = browser.window.Async;

  for (const enabled of [true, false]) {
    asyncRunner.enabled = enabled;
    const loopSteps = [];
    let remainingSeconds = 12;
    const result = asyncRunner.run(remaining => {
      const step = remainingSeconds / remaining;
      remainingSeconds -= step;
      loopSteps.push(step);
    }, 4, { maxTime: 0 });
    await result;
    assert.deepEqual(loopSteps, [3, 3, 3, 3]);
    assert.equal(remainingSeconds, 0);
  }
});

test("批次失去存档归属时跳过剩余迭代和结算，只清理一次", async () => {
  const browser = { window: {}, setTimeout };
  vm.runInNewContext(readFileSync(new URL("../../src/core/async-utils.js", import.meta.url), "utf8"), browser);
  const runner = browser.window.Async;

  for (const asyncEnabled of [true, false]) {
    runner.enabled = asyncEnabled;
    let ownsSave = true;
    let cleanups = 0;
    let completions = 0;
    let progressReports = 0;
    const calls = [];
    runner.sleepPromise = async () => { ownsSave = false; };
    await runner.run(remaining => {
      calls.push(remaining);
      if (!asyncEnabled) ownsSave = false;
    }, 4, {
      maxTime: 0,
      shouldCancel: () => !ownsSave,
      asyncProgress: () => { progressReports++; },
      asyncExit: () => {
        cleanups++;
        ownsSave = true; // 清理复位共享标志，当前执行的取消决定仍然有效。
      },
      then: () => { completions++; },
    });
    assert.deepEqual(calls, [4]);
    assert.equal(cleanups, 1);
    assert.equal(completions, 0);
    assert.equal(progressReports, 0);
    assert.equal(runner.enabled, asyncEnabled);
  }
});

function makeLifecycle(initialVisibility = "visible") {
  const documentTarget = new EventTarget();
  documentTarget.visibilityState = initialVisibility;
  const pageTarget = new EventTarget();
  const state = { running: true, canSave: true, blocked: false, attempts: 0, writes: 0, error: null, errors: [],
    lifecycle: [] };
  const savedEvents = [];
  pageTarget.addEventListener("oreki-client-checkpoint-saved", () => savedEvents.push(state.writes));
  const storage = {
    canSave: () => state.canSave,
    save() {
      state.attempts++;
      if (state.error) throw state.error;
      if (state.blocked) return false;
      state.writes++;
    },
    resumeClientAfterBackground: () => state.lifecycle.push("offline"),
  };
  const intervals = {
    gameLoop: { get isRequested() { return state.running; } },
    suspendForBackground: () => state.lifecycle.push("suspend"),
    resumeFromBackground: () => state.lifecycle.push("resume"),
  };
  const remove = installClientCheckpoint({
    documentTarget, pageTarget,
    getStorage: () => storage,
    getIntervals: () => intervals,
    onSaveError: error => state.errors.push(error),
  });
  const visibility = value => {
    documentTarget.visibilityState = value;
    documentTarget.dispatchEvent(new Event("visibilitychange"));
  };
  const hide = () => pageTarget.dispatchEvent(new Event("pagehide"));
  const show = () => pageTarget.dispatchEvent(new Event("pageshow"));
  return { state, remove, visibility, hide, show, documentTarget, pageTarget, savedEvents };
}

test("后台与退出事件不重复保存，回到前台后允许下一次检查点", () => {
  const { state, hide, visibility } = makeLifecycle();
  visibility("hidden");
  hide();
  visibility("hidden");
  assert.equal(state.writes, 1);
  assert.deepEqual(state.lifecycle, ["suspend"]);
  visibility("visible");
  hide();
  visibility("hidden");
  assert.equal(state.writes, 2);
  assert.deepEqual(state.lifecycle, ["suspend", "offline", "resume", "suspend"]);
});

test("启动未完成及保存门禁禁止时不尝试写入", () => {
  const { state, hide, visibility } = makeLifecycle();
  state.running = false;
  hide();
  state.running = true;
  state.canSave = false;
  visibility("hidden");
  hide();
  assert.equal(state.attempts, 0);
  state.canSave = true;
  hide();
  assert.equal(state.writes, 1);
});

test("写盘异常不会标成已保存，后续退出仍可尝试", () => {
  const { state, visibility, hide } = makeLifecycle();
  const error = new Error("模拟存储不可写");
  state.error = error;
  visibility("hidden");
  assert.deepEqual(state.errors, [error]);
  assert.equal(state.writes, 0);
  state.error = null;
  hide();
  assert.equal(state.writes, 1);
});

test("只对本次后台实际保存发出落盘事件", () => {
  const { state, hide, visibility, savedEvents } = makeLifecycle();
  state.blocked = true;
  visibility("hidden");
  assert.deepEqual(savedEvents, []);
  state.blocked = false;
  hide();
  visibility("hidden");
  assert.deepEqual(savedEvents, [1]);
  visibility("visible");
  visibility("hidden");
  assert.deepEqual(savedEvents, [1, 2]);
});

test("Android 检查点仅在持久事务完成后发出回执", async () => {
  const documentTarget = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const pageTarget = new EventTarget();
  const savedEvents = [];
  pageTarget.addEventListener("oreki-client-checkpoint-saved", () => savedEvents.push("saved"));
  const hide = () => pageTarget.dispatchEvent(new Event("pagehide"));
  const error = new Error("持久化事务失败");
  let rejectWrite;
  let finishWrite;
  let commit = new Promise((resolve, reject) => { rejectWrite = reject; });
  const observed = [];
  const remove = installClientCheckpoint({
    documentTarget,
    pageTarget,
    getIntervals: () => ({ gameLoop: { isRequested: true }, suspendForBackground() {} }),
    getStorage: () => ({ canSave: () => true, save: () => true, clientSaveCommit: commit }),
    onSaveError: failure => observed.push(failure),
  });
  hide();
  assert.deepEqual(savedEvents, []);
  rejectWrite(error);
  await Promise.resolve();
  assert.deepEqual(observed, [error]);

  commit = new Promise(resolve => { finishWrite = resolve; });
  hide();
  assert.deepEqual(savedEvents, []);
  finishWrite();
  await Promise.resolve();
  assert.deepEqual(savedEvents, ["saved"]);
  remove();
});

test("保存入口明确返回失败时仍允许后续补做检查点", () => {
  const { state, visibility, hide } = makeLifecycle();
  state.blocked = true;
  visibility("hidden");
  assert.equal(state.attempts, 1);
  assert.equal(state.writes, 0);
  state.blocked = false;
  hide();
  assert.equal(state.writes, 1);
});

test("页面从缓存回到可见时可再次保存，解除监听后无写入", () => {
  const { state, hide, show, documentTarget, remove } = makeLifecycle();
  hide();
  documentTarget.visibilityState = "visible";
  show();
  show();
  hide();
  assert.equal(state.writes, 2);
  remove();
  hide();
  show();
  hide();
  assert.equal(state.writes, 2);
  assert.deepEqual(state.lifecycle, ["suspend", "offline", "resume", "suspend"]);
});

test("只在实际恢复时发出事件，且早于离线补算", () => {
  const { state, visibility, pageTarget } = makeLifecycle();
  pageTarget.addEventListener("oreki-client-resuming", () => state.lifecycle.push("resuming"));
  pageTarget.dispatchEvent(new Event("oreki-client-pause"));
  visibility("hidden");
  pageTarget.dispatchEvent(new Event("oreki-client-resume"));
  assert.deepEqual(state.lifecycle, ["suspend"]);
  visibility("visible");
  assert.deepEqual(state.lifecycle, ["suspend", "resuming", "offline", "resume"]);
});

test("Activity 暂停可保存可见的 WebView，原生和页面恢复各到达一次后才继续", () => {
  const { state, remove, visibility, pageTarget } = makeLifecycle();
  const pause = () => pageTarget.dispatchEvent(new Event("oreki-client-pause"));
  const resume = () => pageTarget.dispatchEvent(new Event("oreki-client-resume"));

  pause();
  visibility("hidden");
  visibility("visible");
  assert.equal(state.writes, 1);
  assert.deepEqual(state.lifecycle, ["suspend"]);
  resume();
  resume();
  assert.deepEqual(state.lifecycle, ["suspend", "offline", "resume"]);

  visibility("hidden");
  pause();
  resume();
  assert.equal(state.writes, 2);
  assert.equal(state.lifecycle.at(-1), "suspend");
  visibility("visible");
  assert.deepEqual(state.lifecycle.slice(-2), ["offline", "resume"]);

  remove();
  pause();
  assert.equal(state.writes, 2);
});

function makeGame() {
  let nextTimerId = 0;
  const activeTimers = new Map();
  const simulation = [];
  const env = {
    now: 500_000,
    player: {
      lastUpdate: 470_000,
      options: { updateRate: 50, autosaveInterval: 30_000, offlineProgress: true, gamePaused: false },
      speedrun: { offlineTimeUsed: 0 },
      celestials: { enslaved: { autoStoreReal: false } },
    },
    Speedrun: { isPausedAtStart: () => false },
    GameEnd: { creditsEverClosed: false },
    setInterval: (handler, delay) => {
      activeTimers.set(++nextTimerId, { handler, delay, type: "repeat" });
      return nextTimerId;
    },
    clearInterval: id => activeTimers.delete(id),
    setTimeout: (handler, delay) => {
      const id = ++nextTimerId;
      activeTimers.set(id, { handler: () => { activeTimers.delete(id); handler(); }, delay, type: "once" });
      return id;
    },
    clearTimeout: id => activeTimers.delete(id),
    simulateTime: (...args) => simulation.push(args),
    Date: { now: () => env.now },
    OFFLINE_SIMULATION_MODE,
    offlineSimulationMode,
    Enslaved: {
      autoStoreRealTime(ms) {
        env.player.lastUpdate += 300_000;
        return ms - 300_000;
      },
    },
  };
  vm.createContext(env);
  vm.runInContext(`Math.clampMin = Math.max;`, env);
  // 加载原实现，隔离浏览器模块导入与宿主时钟；计时器及保存方法不是测试副本。
  for (const [file, key] of [["intervals.js", "GameIntervals"], ["storage/storage.js", "GameStorage"]]) {
    const source = readFileSync(new URL(`../../src/core/${file}`, import.meta.url), "utf8")
      .replace(/^import [^\n]+$/gm, "").replace(/^export const /gm, "const ");
    env[key] = vm.runInContext(`${source}\n${key};`, env, { filename: file });
  }
  return { env, activeTimers, simulation };
}

test("生产计时器在后台不重启，保留离线模拟显式停止的状态", () => {
  const { env, activeTimers } = makeGame();
  const { GameIntervals: intervals } = env;
  intervals.start();
  assert.equal(activeTimers.size, 4);
  intervals.suspendForBackground();
  assert.equal(activeTimers.size, 0);
  intervals.restart();
  assert.equal(activeTimers.size, 0, "后台的正常重启请求只登记，不激活计时器");
  intervals.gameLoop.stop();
  intervals.resumeFromBackground();
  intervals.resumeFromBackground();
  assert.equal(activeTimers.size, 3);
  assert.equal(intervals.gameLoop.isStarted, false);
});

test("后台恢复已到自动保存期限时只立即尝试一次，后续沿用设置周期", () => {
  const { env, activeTimers } = makeGame();
  const { GameIntervals: intervals, GameStorage: storage } = env;
  storage.lastSaveTime = env.now - 70_000;
  let attempts = 0;
  storage.save = () => { attempts++; return false; };
  intervals.save.start();
  intervals.suspendForBackground();
  assert.equal(activeTimers.size, 0);
  intervals.resumeFromBackground();
  const first = [...activeTimers.values()][0];
  assert.equal(first.type, "once");
  assert.equal(first.delay, 0);
  first.handler();
  assert.equal(attempts, 1);
  const repeat = [...activeTimers.values()][0];
  assert.equal(repeat.type, "repeat");
  assert.equal(repeat.delay, 30_000);
  assert.equal(activeTimers.size, 1);
  repeat.handler();
  assert.equal(attempts, 2);
  intervals.save.stop();
  assert.equal(activeTimers.size, 0);
});

test("实际恢复入口结算长间隔一次，且先扣除已存储的真实时间", () => {
  const { env, simulation } = makeGame();
  env.player.lastUpdate = 170_000;
  env.player.celestials.enslaved.autoStoreReal = true;
  env.GameIntervals.gameLoop.start();
  env.GameIntervals.suspendForBackground();
  env.GameStorage.resumeClientAfterBackground();
  env.GameStorage.resumeClientAfterBackground();
  assert.equal(env.player.lastUpdate, env.now);
  assert.equal(env.player.speedrun.offlineTimeUsed, 330_000);
  assert.deepEqual(simulation, [[30, false, true]]);
});

test("实际恢复保留暂停与离线开关，并避让原有离线模拟", () => {
  for (const blocked of ["offlineProgress", "gamePaused", "speedrun", "credits", "clockBack", "simulating"]) {
    const { env, simulation } = makeGame();
    if (blocked !== "simulating") env.GameIntervals.gameLoop.start();
    if (blocked === "offlineProgress") env.player.options.offlineProgress = false;
    if (blocked === "gamePaused") env.player.options.gamePaused = true;
    if (blocked === "speedrun") env.Speedrun.isPausedAtStart = () => true;
    if (blocked === "credits") env.GameEnd.creditsEverClosed = true;
    if (blocked === "clockBack") env.now = 460_000;
    env.GameStorage.resumeClientAfterBackground();
    assert.deepEqual(simulation, [], blocked);
    assert.equal(env.player.speedrun.offlineTimeUsed, 0, blocked);
    assert.equal(env.player.lastUpdate, blocked === "simulating" ? 470_000 : env.now, blocked);
  }
});

function 创建存档重启夹具(故障注入 = {}) {
  const source = readFileSync(new URL("../check_android_webview_lifecycle.mjs", import.meta.url), "utf8");
  const start = source.indexOf("async function checkSaveRestarts(");
  const end = source.indexOf("\ntry {", start);
  assert.ok(start >= 0 && end > start, "需要执行 Android 验收脚本的真实复验函数");
  const staged = {
    slot: 2, id: 11, committedId: "a".repeat(32), embeddedId: "a".repeat(32), pendingId: "b".repeat(32),
    sameGameState: true, firstStillOnDevice: true, pendingDiffersFromDevice: true,
  };
  const progress = { id: 21, infinities: "40", eternities: "2", realities: 0 };
  const portableImport = { progress, slot: 1, sha256: "e".repeat(64) };
  const managed = {
    slot: staged.slot, id: 故障注入.managedMismatch ? 12 : staged.id, commitId: staged.committedId,
    settings: [[false, 1], [true, 10]],
  };
  const stored = {
    records: { gameCreatedTime: progress.id },
    infinities: progress.infinities, eternities: progress.eternities, realities: progress.realities,
    options: { saveFileName: 故障注入.oldBackupName ? "旧存档" : "验收备份" },
  };
  const activePlayer = {};
  const storage = {
    currentSlot: staged.slot,
    clientSaveJournal: {
      read() {
        if (故障注入.portableReadError) throw new Error("无法读取导入槽位");
        return { saves: { [portableImport.slot]: stored } };
      },
    },
    loadSlot(slot) {
      this.currentSlot = slot;
      // 切槽可用正确的内存备份覆盖设备记录，测试须在此之前留取设备值。
      stored.options.saveFileName = "验收备份";
      Object.assign(activePlayer, stored, {
        records: { gameCreatedTime: 故障注入.portableMismatch ? 22 : progress.id },
      });
    },
  };
  const receipt = { portableSaveImport: "FAIL", managedAutobuyerRollback: "FAIL", backupRestore: "FAIL" };
  const 设备调用 = [];
  const check = vm.runInNewContext(`${source.slice(start, end)}\ncheckSaveRestarts;`, {
    receipt,
    backupRestoreName: "验收备份",
    withTimeout(operation) { return operation(); },
    GameIntervals: { stop() {} },
    GameSaveSerializer: { deserialize: value => value },
    GameStorage: storage,
    player: activePlayer,
    device: {},
    app: "test",
    adb(...参数) {
      assert.deepEqual(设备调用, []);
      assert.deepEqual(参数, ["am", "force-stop", "test"]);
      设备调用.push("强停");
    },
    start() {
      assert.deepEqual(设备调用, ["强停"]);
      设备调用.push("启动");
    },
    readAndroidApplicationPid() {
      assert.deepEqual(设备调用, ["强停", "启动"]);
      设备调用.push("查询新进程");
      return "200";
    },
    async gamePage(pid) {
      assert.equal(pid, "200");
      assert.deepEqual(设备调用, ["强停", "启动", "查询新进程"]);
      设备调用.push("连接新页面");
      return {
        evaluate(run, slot) {
          return slot === portableImport.slot ? run(slot) : managed;
        },
      };
    },
    assert: { ...assert, deepEqual: (actual, expected) =>
      assert.deepEqual(structuredClone(actual), structuredClone(expected)) },
  });
  const run = () => check({ evaluate: () => staged }, "100", portableImport);
  return { receipt, run, 设备调用 };
}

test("导入档断言或设备读取失败时仍如实记录托管恢复", async () => {
  for (const 故障注入 of [{ portableMismatch: true }, { portableReadError: true }]) {
    const result = 创建存档重启夹具(故障注入);
    await assert.rejects(result.run());
    assert.equal(result.receipt.portableSaveImport, "FAIL");
    assert.equal(result.receipt.managedAutobuyerRollback, "PASS");
    assert.deepEqual(result.设备调用, ["强停", "启动", "查询新进程", "连接新页面"]);
  }
});

test("托管恢复失败时仍核对导入档，两个失败分别留因", async () => {
  const result = 创建存档重启夹具({ managedMismatch: true });
  await assert.rejects(result.run());
  assert.equal(result.receipt.portableSaveImport, "PASS");
  assert.equal(result.receipt.managedAutobuyerRollback, "FAIL");
  assert.deepEqual(result.设备调用, ["强停", "启动", "查询新进程", "连接新页面"]);

  const both = 创建存档重启夹具({ managedMismatch: true, portableReadError: true });
  await assert.rejects(both.run(), error => error.errors?.length === 2 &&
    error.message.includes("托管") && error.message.includes("导入"));
  assert.equal(both.receipt.portableSaveImport, "FAIL");
  assert.equal(both.receipt.managedAutobuyerRollback, "FAIL");
  assert.deepEqual(both.设备调用, ["强停", "启动", "查询新进程", "连接新页面"]);
});

test("切槽后载入正确备份不能掩盖切槽前的旧设备快照", async () => {
  const stale = 创建存档重启夹具({ oldBackupName: true });
  await assert.rejects(stale.run(), /重启后备份不一致/);
  assert.equal(stale.receipt.portableSaveImport, "PASS");
  assert.equal(stale.receipt.backupRestore, "FAIL");

  const current = 创建存档重启夹具();
  await current.run();
  assert.equal(current.receipt.backupRestore, "PASS");
});
