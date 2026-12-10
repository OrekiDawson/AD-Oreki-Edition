#!/usr/bin/env node
import assert from "node:assert/strict";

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
const freshPlayer = {
  realities: 0,
  eternities: 0,
  break: false,
  requirementChecks: { reality: { noEternities: true } },
};
const { GameSpeed, progressionSpeedForState } = await loadSpeed(freshStorage, freshPlayer);

assert.equal(progressionSpeedForState(false, 0), 50);
assert.equal(progressionSpeedForState(true, 0), 34);
assert.equal(progressionSpeedForState(true, 0, true), 42);
assert.equal(progressionSpeedForState(true, { gt: () => true }), 3000);
assert.equal(GameSpeed.factor, 50);
assert.equal(GameSpeed.isStageManaged, true);

GameSpeed.tickProgressionSpeed();
assert.equal(freshStorage.getItem("oreki-game-speed-stage"), "pre-break");
freshPlayer.break = true;
assert.equal(GameSpeed.tickProgressionSpeed(), true);
assert.equal(GameSpeed.factor, 34);
assert.equal(GameSpeed.tickProgressionSpeed(), false, "始终按真实阶段切换，不按墙钟");
freshPlayer.eternities = 3;
assert.equal(GameSpeed.tickProgressionSpeed(), false, "存在实际结算标记时，以标记为准");
freshPlayer.requirementChecks.reality.noEternities = false;
assert.equal(GameSpeed.tickProgressionSpeed(), true);
assert.equal(GameSpeed.factor, 42, "首次真实永恒之后才调整速度");
assert.equal(freshStorage.getItem("oreki-game-speed-stage"), "post-eternity");
freshPlayer.eternities = 0;
assert.equal(GameSpeed.tickProgressionSpeed(), false, "花完永恒次数也不重回首次永恒之前");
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

const imported = await loadSpeed(new MemoryStorage(), { realities: 0, break: true, eternities: { gt: () => true } });
assert.equal(imported.GameSpeed.tickProgressionSpeed(), true);
assert.equal(imported.GameSpeed.factor, 42, "兼容只有原版永恒次数的存档");
assert.equal(imported.GameSpeed.resetDefault().value, 42);

const manualStorage = new MemoryStorage([
  ["oreki-game-speed", "2400"],
  ["oreki-game-speed-stage-managed", "0"],
]);
const manual = await loadSpeed(manualStorage, { realities: 1, break: true });
assert.equal(manual.GameSpeed.tickProgressionSpeed(), false);
assert.equal(manual.GameSpeed.factor, 2400);

console.log("PASS  Web 阶段速度：50× → 34× → 42× → 3000×；刷新保留动态升档，手动倍率优先");
process.exit(0);
