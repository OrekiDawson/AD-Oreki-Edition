#!/usr/bin/env node
// ---------------------------------------------------------------------------
// [R116-02] 调度器托管自动购买器 —— 纯逻辑自检（不启动浏览器）
//
// 验收目标：
//   1. 只在托管 Tick 上处理一次；同一 Tick 不重复写（逐帧调用也不会刷写）。
//   2. 玩家手动改动启停/模式/阈值后，下一次有效 Tick 恢复当前策略目标。
//   3. 大坍缩启停严格跟随策略；mode/time 与 amount/xHighest 分属明确唯一写入口。
//   4. 两个总开关关闭 → 不写、不消费 Tick；重新开启后恢复托管。
//   5. IU15 冲刺整体让路；Pelle 只让大坍缩，其余项仍对账；未解锁项 fail-closed。
//   6. 只写配置，不调用购买/tick 接口（配置恢复 ≠ 真实购买）。
//
// 运行：node scripts/check_managed_autobuyer_state.mjs
// ---------------------------------------------------------------------------

import assert from "node:assert/strict";
import * as Managed from "../src/core/oreki-managed-autobuyer-state.js";
import { OrekiManagedCrunchInterval } from "../src/core/oreki-managed-crunch-interval.js";

let passed = 0;
let failed = 0;
function test(name, fn) {
  Managed.resetForTest();
  resetFakes();
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL  ${name}\n      ${error && error.message ? error.message : error}`);
  }
}

/** 最小 Decimal 替身：只实现本模块比较/显示需要的 eq/toNumber。 */
class FakeDecimal {
  constructor(value) { this.value = Number(value); }
  eq(other) { return this.value === Number(other && other.value !== undefined ? other.value : other); }
  toNumber() { return this.value; }
  toString() { return String(this.value); }
}

function makeItem({ active = true, unlocked = true, bought = false, mode = null } = {}) {
  return {
    _active: active,
    isUnlocked: unlocked,
    isBought: bought,
    mode,
    limitDimBoosts: false,
    limitUntilGalaxies: false,
    limitGalaxies: false,
    tickCalls: 0,
    get isActive() { return this._active; },
    set isActive(value) { this._active = value; },
    tick() { this.tickCalls += 1; return true; },
  };
}

let dims;
let infinityDims;
let registry;
let bigCrunch;

function resetFakes() {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: key => storage.has(key) ? storage.get(key) : null,
    setItem: (key, value) => { storage.set(key, String(value)); },
    removeItem: key => { storage.delete(key); },
  };
  globalThis.Decimal = FakeDecimal;
  globalThis.AUTO_CRUNCH_MODE = { AMOUNT: 0, TIME: 1, X_HIGHEST: 2 };
  globalThis.player = {
    auto: { autobuyersOn: true },
    records: {
      gameCreatedTime: 111,
      thisInfinity: { realTime: 100, maxAM: null },
    },
    realities: 0,
  };
  globalThis.GameStorage = { currentSlot: 0, saves: { 0: player } };
  globalThis.OrekiSmartExecutor = { enabled: true };
  delete globalThis.OrekiIu15Sprint;
  delete globalThis.Pelle;

  dims = Array.from({ length: 8 }, () => makeItem({ active: true, mode: 10 }));
  const dimAccessor = tier => dims[tier - 1];
  dimAccessor.isActive = true; // 组级开关（原版 UI 的唯一可见 checkbox）
  infinityDims = Array.from({ length: 8 }, () => makeItem({ active: true }));
  const infinityDimAccessor = tier => infinityDims[tier - 1];
  infinityDimAccessor.isActive = true;
  bigCrunch = makeItem({ active: true, mode: 2 });
  bigCrunch.mode = 2; // X_HIGHEST
  bigCrunch.time = 10;
  bigCrunch.amount = new FakeDecimal(10);
  globalThis.player.auto.bigCrunch = bigCrunch;
  bigCrunch.xHighest = new FakeDecimal(10);
  bigCrunch.increaseWithMult = false;
  registry = {
    antimatterDimension: dimAccessor,
    infinityDimension: infinityDimAccessor,
    tickspeed: makeItem({ active: true, mode: 1 }),
    dimboost: makeItem({ active: true }),
    galaxy: makeItem({ active: true }),
    sacrifice: makeItem({ active: true }),
    bigCrunch,
    ipMult: makeItem({ active: true }),
  };
  registry.sacrifice.multiplier = new FakeDecimal(2);
  globalThis.Autobuyer = { bigCrunch };
}

const apply = (tick, extra = {}) => Managed.applyAll({
  wantCrunch: true,
  autobuyers: registry,
  tick,
  ...extra,
});

// ---------------------------------------------------------------------------
// 0. 目标配置计算
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// 1. 同一 Tick 不重复处理
// ---------------------------------------------------------------------------
test("首 Tick：全部已是目标态 ⇒ 0 写入", () => {
  const result = apply(1);
  assert.equal(result.applied, true);
  assert.equal(result.wrote, 0);
  assert.equal(Managed.debugState().ticks, 1);
});

test("有效 Tick 只保存一份回滚记录，保留各字段首次原值和最新策略值", () => {
  const key = "oreki.managedAutobuyerOriginals:0:111";
  const commits = [];
  const setItem = localStorage.setItem;
  localStorage.setItem = (name, encoded) => {
    setItem(name, encoded);
    if (name === key) commits.push(JSON.parse(encoded));
  };
  registry.tickspeed.mode = 77;
  registry.galaxy.limitGalaxies = true;
  registry.ipMult.isActive = false;
  apply(1);
  assert.equal(commits.length, 1);
  assert.deepEqual(commits[0].fields["tickspeed.mode"], { original: 77, written: 1 });
  assert.deepEqual(commits[0].fields["galaxy.limitGalaxies"], { original: true, written: false });
  assert.deepEqual(commits[0].fields.ipmult, { original: false, written: true });

  apply(2);
  assert.equal(commits.length, 1, "无变化的下一拍不写存储");
  registry.tickspeed.mode = 55;
  apply(3);
  assert.equal(commits.length, 2);
  assert.deepEqual(commits[1].fields["tickspeed.mode"], { original: 77, written: 1 });
});

test("某个后续字段读取失败也保存前面已写的配置原值", () => {
  const key = "oreki.managedAutobuyerOriginals:0:111";
  registry.antimatterDimension.isActive = false;
  Object.defineProperty(registry, "tickspeed", {
    get() { throw new Error("读取失败"); },
  });
  assert.throws(() => apply(1), /读取失败/u);
  assert.equal(registry.antimatterDimension.isActive, true);
  assert.deepEqual(JSON.parse(localStorage.getItem(key)).fields.dimGroup, { original: false, written: true });
});

test("同一 Tick 多次调用 ⇒ tick-wait，不写配置", () => {
  apply(1);
  registry.antimatterDimension.isActive = false;
  const same = apply(1);
  assert.equal(same.applied, false);
  assert.equal(same.reason, "tick-wait");
  assert.equal(registry.antimatterDimension.isActive, false, "同一 Tick 内必须保留玩家操作");
  const state = Managed.debugState();
  const writesBefore = state.writes;
  for (let i = 0; i < 20; i += 1) apply(1);
  assert.equal(Managed.debugState().writes, writesBefore, "逐帧调用不得刷写");
});

// ---------------------------------------------------------------------------
// 2. 手动关闭 → 下一 Tick 恢复
// ---------------------------------------------------------------------------
test("玩家关闭维度组/计数频率/大坍缩 ⇒ 下一 Tick 恢复开启", () => {
  apply(1);
  registry.antimatterDimension.isActive = false;
  registry.tickspeed.isActive = false;
  bigCrunch.isActive = false;
  const result = apply(2);
  assert.equal(result.applied, true);
  assert.equal(registry.antimatterDimension.isActive, true, "维度组必须恢复");
  assert.equal(registry.tickspeed.isActive, true);
  assert.equal(bigCrunch.isActive, true);
  assert.equal(result.wrote, 3);
  assert.deepEqual([...result.restored].sort(), ["crunch", "dim1", "tickspeed"]);
});

test("永恒重置关闭无限维度组与逐层开关 ⇒ 下一 Tick 全部恢复", () => {
  apply(1);
  registry.infinityDimension.isActive = false;
  infinityDims[0].isActive = false;
  infinityDims[7].isActive = false;
  const result = apply(2);
  assert.equal(registry.infinityDimension.isActive, true, "无限维度组必须恢复");
  assert.equal(infinityDims.every(dim => dim.isActive === true), true,
    "已解锁无限维度逐层必须恢复");
  assert.equal(result.restored.includes("infinityDim1"), true);
  assert.equal(result.restored.includes("infinityDim8"), true);
});

test("wantCrunch=false ⇒ 下一 Tick 由调度器关闭大坍缩；玩家重开后再次关闭", () => {
  apply(1, { wantCrunch: false });
  assert.equal(bigCrunch.isActive, false, "策略要求关闭时必须关闭");
  bigCrunch.isActive = true; // 玩家手开
  apply(2, { wantCrunch: false });
  assert.equal(bigCrunch.isActive, false, "下一次 Tick 必须恢复策略关闭目标");
});

test("决策未知（null）⇒ 不碰大坍缩，也不改模式/阈值", () => {
  apply(1);
  bigCrunch.isActive = false;
  bigCrunch.mode = 0;
  bigCrunch.amount = new FakeDecimal(999);
  bigCrunch.xHighest = new FakeDecimal(999);
  const result = apply(2, { wantCrunch: null });
  assert.equal(result.applied, true);
  assert.equal(bigCrunch.isActive, false, "未知状态不得改启停");
  assert.equal(bigCrunch.mode, 0, "未知状态不得改模式");
  assert.equal(Number(bigCrunch.amount), 999, "未知状态不得改阈值");
  assert.equal(Number(bigCrunch.xHighest), 999, "未知状态不得改阈值");
});

// ---------------------------------------------------------------------------
// 3. 手动改模式/阈值 → 下一 Tick 恢复
// ---------------------------------------------------------------------------
test("大坍缩 mode/time 均以下一次调度 Tick 的策略值为准", () => {
  OrekiManagedCrunchInterval.resetForTest();
  OrekiManagedCrunchInterval.apply(10, "baseline", 1);
  bigCrunch.mode = 0;
  bigCrunch.time = 99;
  const changed = OrekiManagedCrunchInterval.apply(60, "stage-target", 2);
  assert.equal(changed, true);
  assert.equal(bigCrunch.mode, 1, "mode 必须恢复为 TIME");
  assert.equal(bigCrunch.time, 60, "time 必须恢复为策略目标");
});

test("重复同一托管 Tick 不重复写 mode/time", () => {
  OrekiManagedCrunchInterval.resetForTest();
  OrekiManagedCrunchInterval.apply(60, "first", 1);
  bigCrunch.mode = 0;
  bigCrunch.time = 99;
  assert.equal(OrekiManagedCrunchInterval.apply(5, "same-tick", 1), false);
  assert.equal(bigCrunch.mode, 0);
  assert.equal(bigCrunch.time, 99);
  assert.equal(OrekiManagedCrunchInterval.apply(5, "next-tick", 2), true);
  assert.equal(bigCrunch.mode, 1);
  assert.equal(bigCrunch.time, 5);
});

test("连续修改多项受管配置 ⇒ 下一次 Tick 一次统一恢复", () => {
  apply(1);
  registry.antimatterDimension.isActive = false;
  registry.tickspeed.isActive = false;
  registry.dimboost.mode = 999;
  registry.dimboost.isActive = false;
  bigCrunch.isActive = false;
  const result = apply(2, { wantCrunch: true });
  assert.equal(registry.antimatterDimension.isActive, true);
  assert.equal(registry.tickspeed.isActive, true);
  assert.equal(registry.dimboost.isActive, true);
  assert.equal(bigCrunch.isActive, true);
  assert.deepEqual([...result.restored].sort(), ["crunch", "dim1", "dimboost", "tickspeed"]);
});

test("玩家修改模式、购买次数、阈值、限额和献祭倍数 ⇒ 下一 Tick 统一恢复", () => {
  apply(1);
  for (const dim of dims) dim.mode = 1;
  registry.tickspeed.mode = 100;
  registry.dimboost.limitDimBoosts = true;
  registry.dimboost.limitUntilGalaxies = true;
  registry.galaxy.limitGalaxies = true;
  registry.sacrifice.multiplier = new FakeDecimal(999);
  bigCrunch.amount = new FakeDecimal(999);
  bigCrunch.xHighest = new FakeDecimal(999);
  bigCrunch.increaseWithMult = true;
  const result = apply(2, { wantCrunch: true });
  assert.equal(dims.every(dim => dim.mode === 10), true, "维度批量目标应为 BUY_10");
  assert.equal(registry.tickspeed.mode, 1, "计数频率目标应为 BUY_SINGLE");
  assert.equal(registry.dimboost.limitDimBoosts, false);
  assert.equal(registry.dimboost.limitUntilGalaxies, false);
  assert.equal(registry.galaxy.limitGalaxies, false);
  assert.equal(Number(registry.sacrifice.multiplier), 2);
  assert.equal(Number(bigCrunch.amount), 10);
  assert.equal(Number(bigCrunch.xHighest), 10);
  assert.equal(bigCrunch.increaseWithMult, false);
  assert.equal(result.restored.includes("tickspeed.mode"), true);
  assert.equal(result.restored.includes("crunch.xHighest"), true);
});

test("受管字段已等于目标 ⇒ 新 Tick 仍零写入", () => {
  apply(1);
  const before = Managed.debugState().writes;
  const result = apply(2, { wantCrunch: true });
  assert.equal(result.wrote, 0);
  assert.equal(Managed.debugState().writes, before);
});
// ---------------------------------------------------------------------------
// 4. 总开关 / 特殊阶段
// ---------------------------------------------------------------------------
test("MOD 总开关关闭 ⇒ 不写、不消费 Tick；重开后同 Tick 恢复", () => {
  apply(1);
  globalThis.OrekiSmartExecutor.enabled = false;
  registry.antimatterDimension.isActive = false;
  const off = apply(2);
  assert.equal(off.applied, false);
  assert.equal(off.reason, "mod-off");
  assert.equal(registry.antimatterDimension.isActive, false);
  assert.equal(Managed.debugState().lastTick, 1, "关闭时不得消费 Tick");
  globalThis.OrekiSmartExecutor.enabled = true;
  const on = apply(2);
  assert.equal(on.applied, true);
  assert.equal(registry.antimatterDimension.isActive, true);
});

test("关闭 MOD ⇒ 无限维度自动器恢复为接管前玩家值", () => {
  registry.infinityDimension.isActive = false;
  infinityDims[0].isActive = false;
  apply(1);
  assert.equal(registry.infinityDimension.isActive, true);
  assert.equal(infinityDims[0].isActive, true);
  Managed.releaseAll({ autobuyers: registry });
  assert.equal(registry.infinityDimension.isActive, false);
  assert.equal(infinityDims[0].isActive, false);
});

test("原版自动购买器总开关关闭 ⇒ 整体让路，不写", () => {
  apply(1);
  globalThis.player.auto.autobuyersOn = false;
  registry.antimatterDimension.isActive = false;
  const result = apply(2);
  assert.equal(result.applied, false);
  assert.equal(result.reason, "vanilla-off");
  assert.equal(registry.antimatterDimension.isActive, false);
});

test("大坍缩 interval 同样服从总开关、IU15 与解锁门禁", () => {
  OrekiManagedCrunchInterval.resetForTest();
  globalThis.player.auto.autobuyersOn = false;
  bigCrunch.mode = 0;
  bigCrunch.time = 99;
  assert.equal(OrekiManagedCrunchInterval.apply(60, "vanilla-off", 1), false);
  assert.equal(bigCrunch.mode, 0);
  assert.equal(bigCrunch.time, 99);

  globalThis.player.auto.autobuyersOn = true;
  globalThis.OrekiIu15Sprint = { active: true };
  assert.equal(OrekiManagedCrunchInterval.apply(60, "iu15", 2), false);
  assert.equal(bigCrunch.mode, 0);
  assert.equal(bigCrunch.time, 99);

  delete globalThis.OrekiIu15Sprint;
  bigCrunch.isUnlocked = false;
  assert.equal(OrekiManagedCrunchInterval.apply(60, "locked", 3), false);
  assert.equal(bigCrunch.mode, 0);
  assert.equal(bigCrunch.time, 99);
});

test("关闭 MOD 时玩家只改 mode ⇒ 保留玩家 mode，仍恢复受管 time", () => {
  OrekiManagedCrunchInterval.resetForTest();
  bigCrunch.mode = 2;
  bigCrunch.time = 30;
  assert.equal(OrekiManagedCrunchInterval.apply(60, "baseline", 1), true);
  bigCrunch.mode = 0;
  globalThis.OrekiSmartExecutor.enabled = false;
  assert.equal(OrekiManagedCrunchInterval.releaseToPlayer(), true);
  assert.equal(bigCrunch.mode, 0, "玩家最后一次 mode 修改必须保留");
  assert.equal(bigCrunch.time, 30, "未被玩家修改的托管 time 必须恢复");
});

test("原版 reset 改 mode ⇒ 不污染玩家 mode 原值，time 分别恢复", () => {
  OrekiManagedCrunchInterval.resetForTest();
  bigCrunch.mode = 0;
  bigCrunch.time = 30;
  OrekiManagedCrunchInterval.apply(3600, "pause", 1);
  globalThis.player.records.thisInfinity.realTime = 0;
  bigCrunch.mode = 2; // 模拟原版 BigCrunchAutobuyerState.reset()
  OrekiManagedCrunchInterval.apply(3600, "pause", 2);
  globalThis.OrekiSmartExecutor.enabled = false;
  OrekiManagedCrunchInterval.releaseToPlayer();
  assert.equal(bigCrunch.mode, 0, "reset 写入的 mode 不得成为玩家原值");
  assert.equal(bigCrunch.time, 30, "mode reset 不得污染 time 原值");
});

test("IU15 冲刺整体让路；Pelle 只让大坍缩，其余 21 项仍对账", () => {
  apply(1);
  registry.antimatterDimension.isActive = false;
  globalThis.OrekiIu15Sprint = { active: true };
  assert.equal(apply(2).reason, "iu15-sprint");
  assert.equal(registry.antimatterDimension.isActive, false, "冲刺期间整体让路");
  delete globalThis.OrekiIu15Sprint;
  globalThis.Pelle = { isDoomed: true };
  const result = apply(2);
  assert.equal(result.applied, true, "Pelle 不应整体跳过");
  assert.equal(registry.antimatterDimension.isActive, true, "其余受管自动器仍应恢复");
  bigCrunch.isActive = false;
  apply(3);
  assert.equal(bigCrunch.isActive, false, "Pelle 下大坍缩保持关闭");
});test("未解锁/未购买项 ⇒ fail-closed 跳过，不写", () => {
  apply(1);
  registry.galaxy.isUnlocked = false;
  registry.galaxy.isBought = false;
  registry.galaxy.isActive = false;
  const result = apply(2);
  assert.equal(registry.galaxy.isActive, false);
  assert.equal(result.restored.includes("galaxy"), false);
});

// ---------------------------------------------------------------------------
// 5. 只写配置，不触发购买
// ---------------------------------------------------------------------------
test("只写配置：不调用任何自动器 tick/购买接口", () => {
  apply(1);
  dims.forEach(dim => { dim.isActive = false; });
  infinityDims.forEach(dim => { dim.isActive = false; });
  bigCrunch.isActive = false;
  apply(2);
  assert.equal(infinityDims.every(dim => dim.isActive), true, "应恢复每层无限维度自动购买开关");
  const all = [...dims, ...infinityDims, registry.tickspeed, registry.dimboost, registry.galaxy,
    registry.sacrifice, registry.bigCrunch, registry.ipMult];
  all.forEach(item => assert.equal(item.tickCalls, 0, "托管层不得触发购买"));
});

// ---------------------------------------------------------------------------
// 6. 换存档 / 无 Tick
// ---------------------------------------------------------------------------
test("换存档：下一次 Tick 按新档真实字段重算，不保留旧统计", () => {
  apply(1);
  registry.antimatterDimension.isActive = false;
  globalThis.player.records.gameCreatedTime = 222;
  const result = apply(2);
  assert.equal(result.applied, true);
  assert.equal(registry.antimatterDimension.isActive, true, "新档同一 Tick 也按当前目标恢复");
  assert.equal(Managed.debugState().saveId, 222);
});

test("保存/加载手动值后，下一次调度 Tick 恢复策略目标", () => {
  apply(1);
  registry.antimatterDimension.isActive = false;
  registry.tickspeed.isActive = false;
  bigCrunch.isActive = false;
  // 模拟页面重载：插件的非持久内存被清空，存档保留玩家改过的值。
  Managed.resetForTest();
  const result = apply(2, { wantCrunch: true });
  assert.equal(result.applied, true);
  assert.equal(registry.antimatterDimension.isActive, true);
  assert.equal(registry.tickspeed.isActive, true);
  assert.equal(bigCrunch.isActive, true);
});

test("阶段策略由开到关并反向切换，下一次 Tick 应用当前目标", () => {
  apply(1, { wantCrunch: true });
  bigCrunch.isActive = false;
  apply(2, { wantCrunch: false });
  assert.equal(bigCrunch.isActive, false);
  bigCrunch.isActive = true;
  apply(3, { wantCrunch: true });
  assert.equal(bigCrunch.isActive, true);
  bigCrunch.isActive = false;
  apply(4, { wantCrunch: false });
  assert.equal(bigCrunch.isActive, false);
});

test("没有调度器 Tick 注入/可读 ⇒ no-tick，不写", () => {
  globalThis.OrekiSmartExecutor = { enabled: true };
  registry.antimatterDimension.isActive = false;
  const result = Managed.applyAll({ wantCrunch: true, autobuyers: registry });
  assert.equal(result.applied, false);
  assert.equal(result.reason, "no-tick");
  assert.equal(registry.antimatterDimension.isActive, false);
});

test("关闭 MOD ⇒ 受管字段与启停恢复首次接管前的玩家原值", () => {
  dims[0].mode = 1;
  registry.tickspeed.mode = 100;
  registry.dimboost.limitDimBoosts = true;
  registry.galaxy.limitGalaxies = true;
  registry.sacrifice.multiplier = new FakeDecimal(999);
  bigCrunch.isActive = false;
  bigCrunch.amount = new FakeDecimal(77);
  bigCrunch.xHighest = new FakeDecimal(88);
  registry.ipMult.isActive = false;
  bigCrunch.increaseWithMult = true;

  apply(1);
  assert.equal(dims[0].mode, 10);
  assert.equal(registry.tickspeed.mode, 1);
  assert.equal(bigCrunch.isActive, true);

  Managed.releaseAll({ autobuyers: registry });
  assert.equal(dims[0].mode, 1);
  assert.equal(registry.tickspeed.mode, 100);
  assert.equal(registry.dimboost.limitDimBoosts, true);
  assert.equal(registry.galaxy.limitGalaxies, true);
  assert.equal(Number(registry.sacrifice.multiplier), 999);
  assert.equal(bigCrunch.isActive, false);
  assert.equal(Number(bigCrunch.amount), 77);
  assert.equal(Number(bigCrunch.xHighest), 88);
  assert.equal(registry.ipMult.isActive, false);
  assert.equal(bigCrunch.increaseWithMult, true);
});

test("玩家在最后一次托管写入后手改 ⇒ 关闭 MOD 保留玩家最新值", () => {
  dims[0].mode = 1;
  apply(1);
  dims[0].mode = 2;
  Managed.releaseAll({ autobuyers: registry });
  assert.equal(dims[0].mode, 2);
});

test("页面刷新丢失内存态后仍按持久化原值恢复", () => {
  dims[0].mode = 1;
  apply(1);
  assert.equal(dims[0].mode, 10);
  const persisted = globalThis.localStorage.getItem("oreki.managedAutobuyerOriginals:0:111");
  assert.notEqual(persisted, null);
  Managed.resetForTest();
  Managed.releaseAll({ autobuyers: registry });
  assert.equal(dims[0].mode, 1);
});


test("同一创建时间的两份存档各自恢复托管前配置", () => {
  const originalSlot = registry;
  originalSlot.tickspeed.mode = 50;
  apply(1);

  const copiedSlot = { tickspeed: makeItem({ mode: 100 }) };
  const originalSave = player;
  const copiedSave = { ...originalSave };
  GameStorage.saves[1] = copiedSave;
  GameStorage.currentSlot = 1;
  globalThis.player = copiedSave;
  apply(2, { autobuyers: copiedSlot });

  Managed.resetForTest();
  globalThis.player = originalSave;
  GameStorage.currentSlot = 0;
  assert.equal(Managed.releaseAll({ autobuyers: originalSlot }), true);
  assert.equal(originalSlot.tickspeed.mode, 50);
  assert.equal(copiedSlot.tickspeed.mode, 1);

  globalThis.player = copiedSave;
  GameStorage.currentSlot = 1;
  assert.equal(Managed.releaseAll({ autobuyers: copiedSlot }), true);
  assert.equal(copiedSlot.tickspeed.mode, 100);
});

test("持久化失败时同一会话仍可恢复原配置", () => {
  registry.tickspeed.mode = 100;
  globalThis.localStorage.setItem = () => { throw new Error("storage quota"); };
  apply(1);
  assert.equal(registry.tickspeed.mode, 1);
  assert.equal(Managed.releaseAll({ autobuyers: registry }), true);
  assert.equal(registry.tickspeed.mode, 100);
});

test("仅同一创建时间唯一归属的存档可恢复旧格式记录", () => {
  const legacyKey = "oreki.managedAutobuyerOriginals";
  const legacy = { saveId: 111, fields: { "tickspeed.mode": { original: 100, written: 1 } } };
  globalThis.localStorage.setItem(legacyKey, JSON.stringify(legacy));

  GameStorage.saves[1] = { ...player };
  assert.equal(Managed.releaseAll({ autobuyers: registry }), false);
  assert.equal(registry.tickspeed.mode, 1);
  assert.notEqual(globalThis.localStorage.getItem(legacyKey), null);

  delete GameStorage.saves[1];
  Managed.resetForTest();
  assert.equal(Managed.releaseAll({ autobuyers: registry }), true);
  assert.equal(registry.tickspeed.mode, 100);
  assert.notEqual(globalThis.localStorage.getItem(legacyKey), null);
  Managed.captureReleasedAutobuyersSave(player.auto)();
  assert.equal(globalThis.localStorage.getItem(legacyKey), JSON.stringify(legacy));
  registry.tickspeed.mode = 1;
  Managed.resetForTest();
  assert.equal(Managed.releaseAll({ autobuyers: registry }), false);
});

test("成功保存槽位记录后旧记录不能被复制档再次认领", () => {
  const legacyKey = "oreki.managedAutobuyerOriginals";
  const legacy = { saveId: 111, fields: { "tickspeed.mode": { original: 100, written: 1 } } };
  globalThis.localStorage.setItem(legacyKey, JSON.stringify(legacy));
  registry.ipMult.isActive = false;
  apply(1);
  assert.equal(globalThis.localStorage.getItem(legacyKey), JSON.stringify(legacy));

  GameStorage.saves[1] = { ...player };
  GameStorage.saves[0] = null;
  GameStorage.currentSlot = 1;
  globalThis.player = GameStorage.saves[1];
  assert.equal(Managed.releaseAll({ autobuyers: registry }), false);
  assert.equal(registry.tickspeed.mode, 1);
});

test("副本后来成为唯一槽位时保留它没有认领的旧记录", () => {
  const legacyKey = "oreki.managedAutobuyerOriginals";
  const legacy = { saveId: 111, fields: { "tickspeed.mode": { original: 100, written: 1 } } };
  localStorage.setItem(legacyKey, JSON.stringify(legacy));
  const original = player;
  const copied = { ...player };
  GameStorage.saves[1] = copied;
  GameStorage.currentSlot = 1;
  globalThis.player = copied;
  registry.ipMult.isActive = false;
  apply(1);
  GameStorage.saves[0] = null;
  registry.ipMult.isActive = false;
  apply(2);
  assert.notEqual(localStorage.getItem(legacyKey), null);
  Managed.releaseAll({ autobuyers: registry });
  assert.notEqual(localStorage.getItem(legacyKey), null);

  GameStorage.saves[1] = null;
  GameStorage.saves[0] = original;
  GameStorage.currentSlot = 0;
  globalThis.player = original;
  assert.equal(Managed.releaseAll({ autobuyers: registry }), true);
  assert.equal(registry.tickspeed.mode, 100);
});

test("槽位持久化失败保留旧记录，后续写入也不删除已替换的记录", () => {
  const legacyKey = "oreki.managedAutobuyerOriginals";
  const legacy = { saveId: 111, fields: { "tickspeed.mode": { original: 100, written: 1 } } };
  localStorage.setItem(legacyKey, JSON.stringify(legacy));
  const store = localStorage.setItem;
  localStorage.setItem = () => { throw new Error("storage quota"); };
  registry.ipMult.isActive = false;
  apply(1);
  assert.notEqual(localStorage.getItem(legacyKey), null);

  localStorage.setItem = store;
  const replacement = JSON.stringify({ ...legacy, fields: { "tickspeed.mode": { original: 80, written: 1 } } });
  localStorage.setItem(legacyKey, replacement);
  registry.ipMult.isActive = false;
  apply(2);
  assert.equal(localStorage.getItem(legacyKey), replacement);
  assert.equal(Managed.releaseAll({ autobuyers: registry }), true);
  assert.equal(localStorage.getItem(legacyKey), replacement);
  assert.equal(registry.tickspeed.mode, 100);
});

for (const phase of ["迁移槽位记录", "保存释放回执"]) {
  test(`${phase}：在比对旧记录后写入的并发替换仍可恢复`, () => {
    const key = "oreki.managedAutobuyerOriginals";
    const original = JSON.stringify({ saveId: 111,
      fields: { "tickspeed.mode": { original: 100, written: 1 } } });
    const replacement = JSON.stringify({ saveId: 111,
      fields: { "tickspeed.mode": { original: 80, written: 1 } } });
    localStorage.setItem(key, original);
    registry.tickspeed.mode = 1;

    let finish;
    let replaceOnRead;
    if (phase === "迁移槽位记录") {
      registry.ipMult.isActive = false;
      finish = () => apply(1);
      replaceOnRead = 2;
    } else {
      assert.equal(Managed.releaseAll({ autobuyers: registry }), true);
      finish = Managed.captureReleasedAutobuyersSave(player.auto);
      assert.equal(typeof finish, "function");
      replaceOnRead = 1;
    }

    let reads = 0;
    const read = localStorage.getItem;
    localStorage.getItem = function(name) {
      const value = read.call(this, name);
      if (name === key && ++reads === replaceOnRead) this.setItem(key, replacement);
      return value;
    };
    try {
      finish();
    } finally {
      localStorage.getItem = read;
    }
    assert.equal(reads, replaceOnRead);
    assert.equal(localStorage.getItem(key), replacement);

    // 模拟另一窗口留下的新记录接手唯一存档。旧槽位副本已离开当前存储视图。
    localStorage.removeItem(key + ":0:111");
    registry.tickspeed.mode = 1;
    Managed.resetForTest();
    assert.equal(Managed.releaseAll({ autobuyers: registry }), true);
    assert.equal(registry.tickspeed.mode, 80);
  });
}

test("旧记录损坏不影响清理已释放的槽位记录", () => {
  registry.tickspeed.mode = 100;
  apply(1);
  localStorage.setItem("oreki.managedAutobuyerOriginals", '{"half"');
  assert.equal(Managed.releaseAll({ autobuyers: registry }), true);
  const scoped = "oreki.managedAutobuyerOriginals:0:111";
  assert.notEqual(localStorage.getItem(scoped), null);
  Managed.captureReleasedAutobuyersSave(player.auto)();
  assert.equal(localStorage.getItem(scoped), null);
  registry.tickspeed.mode = 80;
  apply(2);
  Managed.releaseAll({ autobuyers: registry });
  assert.equal(registry.tickspeed.mode, 80);
});

test("旧客户端后续存档写回相同的托管恢复内容仍可再次认领", () => {
  const key = "oreki.managedAutobuyerOriginals";
  const raw = JSON.stringify({ saveId: 111, fields: { "tickspeed.mode": { original: 100, written: 1 } } });
  GameStorage.lastUpdateOnLoad = 1_000;
  localStorage.setItem(key, raw);
  assert.equal(Managed.releaseAll({ autobuyers: registry }), true);
  Managed.captureReleasedAutobuyersSave(player.auto)();
  registry.tickspeed.mode = 1;
  Managed.resetForTest();
  assert.equal(Managed.releaseAll({ autobuyers: registry }), false);

  // 同源旧客户端已保存了新一轮托管时的档案，旁路恢复记录可以是相同字节。
  GameStorage.lastUpdateOnLoad = 2_000;
  localStorage.setItem(key, raw);
  assert.equal(Managed.releaseAll({ autobuyers: registry }), true);
  assert.equal(registry.tickspeed.mode, 100);
});

test("迟到的旧保存回执不删除重新接管的回滚记录", () => {
  registry.tickspeed.mode = 100;
  apply(1);
  Managed.releaseAll({ autobuyers: registry });
  const acknowledgeOlderSave = Managed.captureReleasedAutobuyersSave(player.auto);
  assert.equal(typeof acknowledgeOlderSave, "function");

  registry.tickspeed.mode = 80;
  apply(2);
  acknowledgeOlderSave();
  assert.equal(registry.tickspeed.mode, 1);
  assert.equal(Managed.releaseAll({ autobuyers: registry }), true);
  assert.equal(registry.tickspeed.mode, 80);
  assert.notEqual(localStorage.getItem("oreki.managedAutobuyerOriginals:0:111"), null);
  Managed.captureReleasedAutobuyersSave(player.auto)();
  assert.equal(localStorage.getItem("oreki.managedAutobuyerOriginals:0:111"), null);
});

console.log(`\nR116-02 托管自动购买器夹具：${passed} PASS / ${failed} FAIL`);
if (failed) process.exit(1);
process.exit(0);
