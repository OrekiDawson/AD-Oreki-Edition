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
const freshPlayer = {
  realities: 0,
  eternities: 0,
  break: false,
  eternityChalls: {},
  challenge: { eternity: { current: 0 } },
  requirementChecks: { reality: { noEternities: true } },
};
const { GameSpeed, progressionSpeedForState } = await loadSpeed(freshStorage, freshPlayer);

assert.equal(progressionSpeedForState(false, 0), 50);
assert.equal(progressionSpeedForState(true, 0), 21);
assert.equal(progressionSpeedForState(true, 0, true), 40);
assert.equal(progressionSpeedForState(true, 0, true, 4), 40);
assert.equal(progressionSpeedForState(true, 0, true, 1, 2), 160);
assert.equal(progressionSpeedForState(true, 0, true, 2, 2), 320);
assert.equal(progressionSpeedForState(true, 0, true, 4, 2), 320);
assert.equal(progressionSpeedForState(true, 0, true, 4, 3), 40);
assert.equal(progressionSpeedForState(true, 0, true, 5), 24);
assert.equal(progressionSpeedForState(true, 0, true, 5, 2), 24);
assert.equal(progressionSpeedForState(true, 0, false, 5), 21);
assert.equal(progressionSpeedForState(true, 1, true, 4, 2), 3000);
assert.equal(progressionSpeedForState(true, { gt: () => true }), 3000);
assert.equal(GameSpeed.factor, 50);
assert.equal(GameSpeed.isStageManaged, true);

GameSpeed.tickProgressionSpeed();
assert.equal(freshStorage.getItem("oreki-game-speed-stage"), "pre-break");
freshPlayer.break = true;
assert.equal(GameSpeed.tickProgressionSpeed(), true);
assert.equal(GameSpeed.factor, 21);
freshPlayer.eternities = 3;
assert.equal(GameSpeed.tickProgressionSpeed(), false, "当前格式以真实结算标记为准");
freshPlayer.requirementChecks.reality.noEternities = false;
assert.equal(GameSpeed.tickProgressionSpeed(), true);
assert.equal(GameSpeed.factor, 40);
assert.equal(freshStorage.getItem("oreki-game-speed-stage"), "post-eternity");
freshPlayer.eternities = 0;
assert.equal(GameSpeed.tickProgressionSpeed(), false);
freshPlayer.eternityChalls.eterc2 = 4;
assert.equal(GameSpeed.tickProgressionSpeed(), false);
freshPlayer.challenge.eternity.current = 2;
assert.equal(GameSpeed.tickProgressionSpeed(), true);
assert.equal(GameSpeed.factor, 320);
assert.equal(freshStorage.getItem("oreki-game-speed-stage"), "later-ec2");
freshPlayer.challenge.eternity.current = 0;
assert.equal(GameSpeed.tickProgressionSpeed(), true);
assert.equal(GameSpeed.factor, 40);
freshPlayer.challenge.eternity.current = 2;
assert.equal(GameSpeed.tickProgressionSpeed(), true);
freshPlayer.eternityChalls.eterc2 = 5;
assert.equal(GameSpeed.tickProgressionSpeed(), true);
assert.equal(GameSpeed.factor, 24);
assert.equal(freshStorage.getItem("oreki-game-speed-stage"), "post-ec2");
freshPlayer.realities = { gt: () => true };
assert.equal(GameSpeed.tickProgressionSpeed(), true);
assert.equal(GameSpeed.factor, 3000);

assert.equal(GameSpeed.set(2400).ok, true);
assert.equal(GameSpeed.isStageManaged, false);
freshPlayer.break = false;
freshPlayer.realities = 0;
freshPlayer.challenge.eternity.current = 2;
freshPlayer.eternityChalls.eterc2 = 1;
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

const imported = await loadSpeed(new MemoryStorage(), { realities: 0, break: true, eternities: { gt: () => true } });
assert.equal(imported.GameSpeed.tickProgressionSpeed(), true);
assert.equal(imported.GameSpeed.factor, 40, "兼容只有永恒次数的旧档");
assert.equal(imported.GameSpeed.resetDefault().value, 40);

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

console.log("PASS  Web 阶段速度、EC2 和休眠恢复");
process.exit(0);
