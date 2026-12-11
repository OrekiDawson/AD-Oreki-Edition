#!/usr/bin/env node
import assert from "node:assert/strict";
import { GameIntervals } from "../src/core/intervals.js";

class MemoryStorage {
  constructor(entries = []) {
    this.values = new Map(entries);
  }

  getItem(key) {
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }

  removeItem(key) {
    this.values.delete(key);
  }
}

async function loadSpeed(storage, player) {
  globalThis.window = {
    localStorage: storage,
    setInterval: () => 1,
    player,
  };
  return import(`../src/core/speed-config.js?test=${Math.random()}`);
}

const freshStorage = new MemoryStorage();
const freshPlayer = { realities: 0, break: false };
const { GameSpeed, progressionSpeedForState } = await loadSpeed(freshStorage, freshPlayer);

assert.equal(progressionSpeedForState(false, 0), 50);
assert.equal(progressionSpeedForState(true, 0), 60);
assert.equal(progressionSpeedForState(true, { gt: () => true }), 3000);
assert.equal(GameSpeed.factor, 50);
assert.equal(GameSpeed.isStageManaged, true);

GameSpeed.tickProgressionSpeed();
assert.equal(freshStorage.getItem("oreki-game-speed-stage"), "pre-break");
freshPlayer.break = true;
assert.equal(GameSpeed.tickProgressionSpeed(), true);
assert.equal(GameSpeed.factor, 60);
freshPlayer.realities = { gt: () => true };
assert.equal(GameSpeed.tickProgressionSpeed(), true);
assert.equal(GameSpeed.factor, 3000);

assert.equal(GameSpeed.set(2400).ok, true);
assert.equal(GameSpeed.isStageManaged, false);
freshPlayer.break = false;
freshPlayer.realities = 0;
assert.equal(GameSpeed.tickProgressionSpeed(), false);
assert.equal(GameSpeed.factor, 2400, "玩家手动倍率不得被阶段托管覆盖");

const reloadStorage = new MemoryStorage([
  ["oreki-game-speed", "20000"],
  ["oreki-game-speed-stage-managed", "1"],
  ["oreki-game-speed-stage", "post-reality"],
]);
const reload = await loadSpeed(reloadStorage, { realities: 1, break: true });
assert.equal(reload.GameSpeed.factor, 20000);
assert.equal(reload.GameSpeed.tickProgressionSpeed(), false,
  "刷新不是阶段变化，不得把动态升档后的倍率重置");
assert.equal(reload.GameSpeed.factor, 20000);

const advancedStorage = new MemoryStorage([
  ["oreki-game-speed", "20000"],
  ["oreki-game-speed-stage-managed", "1"],
  ["oreki-game-speed-stage", "post-break"],
]);
const advanced = await loadSpeed(advancedStorage, { realities: 1, break: true });
assert.equal(advanced.GameSpeed.tickProgressionSpeed(), true);
assert.equal(advanced.GameSpeed.factor, 3000, "真实阶段推进后才应用新阶段默认速度");

const manualStorage = new MemoryStorage([
  ["oreki-game-speed", "2400"],
  ["oreki-game-speed-stage-managed", "0"],
]);
const manual = await loadSpeed(manualStorage, { realities: 1, break: true });
assert.equal(manual.GameSpeed.tickProgressionSpeed(), false);
assert.equal(manual.GameSpeed.factor, 2400);

const running = await loadSpeed(reloadStorage, {
  realities: 1,
  break: true,
  records: {},
  options: { updateRate: 50 },
});
globalThis.player = window.player;
const dynamicSpeed = running.GameSpeed;
GameIntervals.gameLoop.start();
try {
  for (const now of [1000, 2000, 3000, 4000]) assert.equal(dynamicSpeed.tickDynamic(now), false);
  GameIntervals.suspendForBackground();
  assert.equal(dynamicSpeed.tickDynamic(5000), false, "暂停期间不得使用仍存活的倍率定时器升档");
  GameIntervals.resumeFromBackground();
  for (const now of [6000, 7000, 8000, 9000]) assert.equal(dynamicSpeed.tickDynamic(now), false);
  assert.equal(dynamicSpeed.tickDynamic(10000), true, "恢复后确实停滞四秒仍应升档");
  assert.equal(dynamicSpeed.tickDynamic(22000), false, "休眠造成的定时器中断不得累计为停滞");
  for (const now of [23000, 24000, 25000]) assert.equal(dynamicSpeed.tickDynamic(now), false);
  GameIntervals.gameLoop.restart();
  for (const now of [26000, 27000, 28000, 29000]) assert.equal(dynamicSpeed.tickDynamic(now), false);
  assert.equal(dynamicSpeed.tickDynamic(30000), true, "主循环重启后重新累计停滞");
} finally {
  GameIntervals.gameLoop.stop();
}

console.log("PASS  Web 阶段速度：50× → 60× → 3000×；刷新保留动态升档，手动倍率优先");
process.exit(0);
