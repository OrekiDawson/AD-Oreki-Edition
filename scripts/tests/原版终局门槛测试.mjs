import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import Decimal from "../../modules/break_infinity.js";
import { GameEnd, END_STATE_MARKERS } from "../../src/core/celestials/pelle/game-end.js";
import { GameStorage } from "../../src/core/storage/storage.js";
import { GameIntervals as RealGameIntervals } from "../../src/core/intervals.js";
import { waitForSteamAchievements } from "../../src/core/achievements/Steam成就同步.js";
import { GameSaveSerializer } from "../../src/core/storage/serializer.js";
import { migrations } from "../../src/core/storage/migrations.js";
import { OrekiRealityAutomation } from "../../src/core/oreki-reality-automation.js";
import ImportSaveModal from "../../src/components/modals/ImportSaveModal.js";
import BackupEntry from "../../src/components/modals/options/BackupEntry.js";
import { Effect } from "../../src/core/game-mechanics/effect.js";

test("常量与动态游戏效果可以使用数值上限", () => {
  const previousDecimal = globalThis.Decimal;
  globalThis.Decimal = Decimal;
  try {
    const constant = new Effect(12, 8);
    assert.equal(constant.uncappedEffectValue, 12);
    assert.equal(constant.effectValue, 8);
    const decimal = new Effect(new Decimal("1e800"), new Decimal("1e700"));
    assert.ok(decimal.effectValue.eq("1e700"));

    let cap;
    const currentCap = () => cap;
    const variableCap = new Effect(12, currentCap);
    assert.equal(variableCap.effectValue, 12);
    cap = 8;
    assert.equal(variableCap.effectValue, 8);

    let amount = 3;
    const variableEffect = new Effect(() => amount, currentCap);
    assert.equal(variableEffect.effectValue, 3);
    amount = 10;
    assert.equal(variableEffect.effectValue, 8);
    cap = undefined;
    assert.equal(variableEffect.effectValue, 10);
    assert.equal(new Effect(12).effectValue, 12);
  } finally {
    if (previousDecimal === undefined) delete globalThis.Decimal;
    else globalThis.Decimal = previousDecimal;
  }
});

test("EC5 批量维度提升到达超大数边界时仍能完成搜索", () => {
  const source = readFileSync(new URL("../../src/core/dimboost.js", import.meta.url), "utf8");
  const start = source.indexOf("class DimBoostRequirement");
  const end = source.indexOf("export function softReset", start);
  const bulkStart = source.indexOf("function maxBuyDimBoosts()");
  const sandbox = {
    player: { dimensionBoosts: 6 },
    ownedDimensions: new Decimal(0),
    AntimatterDimension: tier => {
      assert.equal(tier, 8);
      return { totalAmount: sandbox.ownedDimensions };
    },
    NormalChallenge: () => ({ isRunning: false }),
    InfinityChallenge: () => ({ isCompleted: false }),
    EternityChallenge: id => ({ isRunning: id === 5 }),
    TimeStudy: () => ({}),
    Effects: { sum: () => 0 },
    InfinityUpgrade: { resetBoost: { chargedEffect: { effectOrDefault: fallback => fallback } } },
    softReset: amount => { sandbox.boosts = amount; },
  };
  vm.createContext(sandbox);
  vm.runInContext(`${source.slice(start, end).replace(/^export /gm, "")}\n${source.slice(bulkStart)}`, sandbox);
  for (const batch of [1, 30, 1e20]) {
    sandbox.ownedDimensions = new Decimal(vm.runInContext(`DimBoost.bulkRequirement(${batch}).amount`, sandbox));
    vm.runInContext("maxBuyDimBoosts()", sandbox, { timeout: 250 });
    if (batch <= Number.MAX_SAFE_INTEGER) assert.equal(sandbox.boosts, batch);
    else assert.ok(sandbox.boosts > Number.MAX_SAFE_INTEGER, "超大数量的可负担提升应保留");
    const next = sandbox.boosts + Math.max(1, 2 ** (Math.floor(Math.log2(sandbox.boosts)) - 52));
    assert.equal(vm.runInContext(`DimBoost.bulkRequirement(${sandbox.boosts}).isSatisfied`, sandbox), true);
    assert.equal(vm.runInContext(`DimBoost.bulkRequirement(${next}).isSatisfied`, sandbox), false);
  }
});

test("旧档符文重复占位可无损恢复，真正超容量时不修改原记录", t => {
  const source = readFileSync(new URL("../../src/core/glyphs/glyph-core.js", import.meta.url), "utf8");
  const start = source.indexOf("export const Glyphs = ");
  const end = source.indexOf("class GlyphSacrificeState", start);
  const first = { id: 1, idx: 10 };
  const stacked = { id: 2, idx: 10 };
  const outOfBounds = { id: 3, idx: 120 };
  const save = { inventory: [first, stacked, outOfBounds], active: [], protectedRows: 1 };
  const notifications = [];
  const glyphs = vm.runInNewContext(`${source.slice(start, end).replace(/^export /, "")}\nGlyphs;`, {
    player: { reality: { glyphs: save } }, Pelle: { isDoomed: false },
    Effects: { sum: () => 0 }, RealityUpgrade: () => ({}),
    EventHub: { dispatch: event => notifications.push(event) }, GAME_EVENT: { GLYPHS_CHANGED: "changed" },
  });
  glyphs.refresh();
  assert.deepEqual(save.inventory, [first, stacked, outOfBounds]);
  assert.deepEqual(save.inventory.map(glyph => glyph.idx), [10, 11, 12]);
  assert.deepEqual(notifications, ["changed"]);

  save.inventory = Array.from({ length: 120 }, (_, idx) => ({ idx, id: idx + 1 }));
  const excess = { idx: 10, id: 121 };
  save.inventory.push(excess);
  const previous = glyphs.inventory;
  assert.throws(() => glyphs.refresh(), /无法无损恢复/);
  assert.equal(glyphs.inventory, previous);
  assert.equal(save.inventory.length, 121);
  assert.equal(save.inventory.at(-1), excess);
  assert.equal(excess.idx, 10);
  assert.deepEqual(notifications, ["changed"]);

  const original = {
    Glyphs: globalThis.Glyphs, Modal: globalThis.Modal, storage: globalThis.GameStorage,
    slot: GameStorage.currentSlot, saves: GameStorage.saves,
  };
  t.after(() => {
    Object.assign(globalThis, { Glyphs: original.Glyphs, Modal: original.Modal, GameStorage: original.storage });
    Object.assign(GameStorage, { currentSlot: original.slot, saves: original.saves });
  });
  globalThis.Glyphs = glyphs;
  globalThis.Modal = { message: { show: message => notifications.push(message) } };
  globalThis.GameStorage = GameStorage;
  const tooMany = { reality: { glyphs: save } };
  const current = { antimatter: 10 };
  GameStorage.currentSlot = 0;
  GameStorage.saves = { 0: current, 1: tooMany };
  t.mock.method(GameStorage, "recoverCarryoverBeforeLoad", () => true);
  const write = t.mock.method(GameStorage, "save", () => true);
  const reserve = t.mock.method(GameStorage, "saveToReserveSlot", () => true);
  GameStorage.loadSlot(1);
  GameStorage.overwriteSlot(0, tooMany);
  BackupEntry.methods.load.call({ save: tooMany });
  assert.throws(() => GameStorage.loadPlayerObject(tooMany), /无法无损加载/);
  assert.equal(GameStorage.currentSlot, 0);
  assert.equal(GameStorage.saves[0], current);
  assert.equal(GameStorage.saves[1], tooMany);
  assert.equal(write.mock.callCount(), 0);
  assert.equal(reserve.mock.callCount(), 0);
});

test("空转符文种子可恢复且合法种子的采样序列保持一致", () => {
  const generator = readFileSync(new URL("../../src/core/glyphs/glyph-generator.js", import.meta.url), "utf8");
  const start = generator.indexOf("class GlyphRNG");
  const end = generator.indexOf("export const GlyphGenerator", start);
  const math = readFileSync(new URL("../../src/core/math.js", import.meta.url), "utf8");
  const mathStart = math.indexOf("window.xorshift32Update = function");
  const mathEnd = math.indexOf("\n};", mathStart) + 3;
  const output = vm.runInNewContext(`${math.slice(mathStart, mathEnd).replace("window.", "globalThis.")}\n` +
    `${generator.slice(start, end)}\n` +
    `const gaussian = GlyphRNG.SECOND_GAUSSIAN_DEFAULT_VALUE;
     const normal = [0, 0x100000000, 1, 137].map(seed => new GlyphRNG(seed, gaussian).normal());
     const regular = new GlyphRNG(137, gaussian);
     regular.uniform();
     JSON.stringify({ normal, unchangedState: regular.seed === xorshift32Update(137) });`,
  {}, { timeout: 250 });
  const { normal, unchangedState } = JSON.parse(output);
  assert.ok(normal.every(Number.isFinite));
  assert.equal(normal[0], normal[2]);
  assert.equal(normal[1], normal[2]);
  assert.equal(unchangedState, true);
});

test("特蕾莎最后一次注入只扣除实际进入容器的现实机器", () => {
  const source = readFileSync(new URL("../../src/core/celestials/teresa.js", import.meta.url), "utf8");
  const start = source.indexOf("export const Teresa = ");
  const end = source.indexOf("class PerkShopUpgradeState", start);
  const storage = { pouredAmount: 0 };
  let previousCharge = 0;
  let unlockChecks = 0;
  const currency = {
    value: new Decimal(1e18),
    subtract(amount) { previousCharge = amount; this.value = this.value.minus(amount); },
  };
  const teresa = vm.runInNewContext(`${source.slice(start, end).replace(/^export /, "")}\nTeresa;`, {
    player: { celestials: { teresa: storage } }, Quotes: {}, Currency: { realityMachines: currency },
    TeresaUnlocks: { all: [{ unlock() { unlockChecks++; } }] },
  });
  storage.pouredAmount = teresa.pouredAmountCap - 1e16;
  const remaining = teresa.pouredAmountCap - storage.pouredAmount;
  const balance = currency.value;
  teresa.pourRM(1);
  assert.equal(storage.pouredAmount, teresa.pouredAmountCap);
  assert.equal(previousCharge, remaining);
  assert.equal(currency.value.eq(balance.minus(remaining)), true);
  assert.equal(unlockChecks, 1);
  teresa.pourRM(1);
  assert.equal(unlockChecks, 1);
  assert.equal(currency.value.eq(balance.minus(remaining)), true);
});

test("无名氏的真实时间储存遵守解锁条件和精确上限", () => {
  const source = readFileSync(new URL("../../src/core/celestials/enslaved.js", import.meta.url), "utf8");
  const start = source.indexOf("export const Enslaved = ");
  const end = source.indexOf("class EnslavedProgressState", start);
  const storage = { isStoringReal: false, isStoring: true, storedReal: 0 };
  const eternity = { isUnlocked: false };
  const player = { lastUpdate: 0, celestials: { enslaved: storage } };
  const enslaved = vm.runInNewContext(`${source.slice(start, end).replace(/^export /, "")}\nEnslaved;`, {
    Quotes: {}, player, EffarigUnlock: { eternity }, Pelle: { isDoomed: false },
    Ra: { unlocks: { improvedStoredTime: { effects: { realTimeCap: { effectOrDefault: () => 0 } } } } },
    Date: { now: () => 10 },
  });
  enslaved.toggleStoreReal();
  assert.equal(storage.isStoringReal, false);
  assert.equal(storage.isStoring, true);
  assert.equal(enslaved.isStoredRealTimeCapped, false);
  eternity.isUnlocked = true;
  enslaved.toggleStoreReal();
  assert.equal(enslaved.isStoringRealTime, true);
  assert.equal(storage.isStoring, false);
  storage.storedReal = enslaved.storedRealTimeCap - 7;
  enslaved.storeRealTime();
  assert.equal(enslaved.isStoredRealTimeCapped, true);
  assert.equal(storage.isStoringReal, false);
  assert.equal(enslaved.isStoringRealTime, false);
  enslaved.toggleStoreReal();
  assert.equal(storage.isStoringReal, false);
  storage.isStoringReal = true;
  storage.isStoring = true;
  eternity.isUnlocked = false;
  enslaved.toggleStoreReal();
  assert.equal(storage.isStoringReal, false);
  assert.equal(storage.isStoring, true);
});

test("Decimal 符文软上限保留超大幅度并按数值标记截断", () => {
  const source = readFileSync(new URL("../../src/core/glyph-effects.js", import.meta.url), "utf8");
  const start = source.indexOf("class GlyphEffectConfig");
  const end = source.indexOf("export const realityGlyphEffectLevelThresholds", start);
  assert.ok(start >= 0 && end > start);
  const setupCombine = vm.runInNewContext(`${source.slice(start, end)}\nGlyphEffectConfig.setupCombine;`, { Decimal });
  const ceiling = new Decimal("1e500");
  const combine = setupCombine({
    combine: values => values.reduce((total, value) => total.times(value), new Decimal(1)),
    softcap: value => new Decimal(Decimal.min(value, ceiling)),
  });
  for (const [exponent, capped] of [[450, false], [500, false], [550, true]]) {
    const result = combine([new Decimal(`1e${exponent - 100}`), new Decimal("1e100")]);
    assert.ok(result.value.eq(`1e${Math.min(exponent, 500)}`));
    assert.equal(result.capped, capped);
  }
});

test("读取旧档最高位掩码时只统计 32 位并及时结束", () => {
  const source = readFileSync(new URL("../../src/core/glyphs/glyph-effects.js", import.meta.url), "utf8");
  const start = source.indexOf("export function countValuesFromBitmask");
  const end = source.indexOf("// Returns both effect value", start);
  const counts = vm.runInNewContext(`${source.slice(start, end).replace(/^export /, "")}\n` +
    "JSON.stringify([0, 0x7fffffff, 0x80000000, -2147483647, -1].map(countValuesFromBitmask));",
  {}, { timeout: 250 });
  assert.deepEqual(JSON.parse(counts), [0, 31, 1, 2, 32]);
});

test("撤回符文时解码旧档有符号掩码的全部位", () => {
  const source = readFileSync(new URL("../../src/core/extensions.js", import.meta.url), "utf8");
  const start = source.indexOf("Array.fromBitmask =");
  const end = source.indexOf("String.isWhiteSpace", start);
  assert.ok(start >= 0 && end > start);
  const decoded = vm.runInNewContext(`${source.slice(start, end)}\n` +
    "JSON.stringify([0, 5, 0x80000000, -2147483647, -1].map(Array.fromBitmask));",
  {}, { timeout: 250 });
  assert.deepEqual(JSON.parse(decoded), [[], [0, 2], [31], [0, 31], Array.from({ length: 32 }, (_, index) => index)]);
});

test("退役商店标签后，初次进入佩勒仍恢复标签、显示台词并存档", () => {
  const source = readFileSync(new URL("../../src/core/celestials/pelle/pelle.js", import.meta.url), "utf8");
  const start = source.indexOf("  initializeRun() {");
  const end = source.indexOf("  get displayName()", start);
  const options = { confirmations: {}, hiddenTabBits: -1, hiddenSubtabBits: [1, 1, 1] };
  const player = {
    options,
    reality: { automator: { state: {} } },
    celestials: { pelle: { doomed: false } },
    auto: { antimatterDims: {} },
    records: {},
  };
  const events = [];
  const sandbox = {
    player,
    Glyphs: { harshAutoClean() {}, unequipAll: () => true, freeInventorySpace: 5,
      addToInventory() {}, refreshActive() {} },
    BASIC_GLYPH_TYPES: ["time", "dilation", "replication", "infinity", "power"],
    GlyphGenerator: { doomedGlyph: type => ({ type }) },
    BlackHoles: { arePaused: false },
    respecTimeStudies() {},
    Currency: { infinityPoints: { reset() {} } },
    Autobuyer: { bigCrunch: {} },
    AUTO_CRUNCH_MODE: { AMOUNT: 0 },
    disChargeAll() {},
    clearCelestialRuns() {},
    AlchemyResources: { all: [] },
    AutomatorBackend: { stop() {} },
    GameDatabase: { tabs: [{ key: "dimensions", id: 0 }, { key: "statistics", id: 1 }, { key: "options", id: 2 }] },
    GameStorage: { save: silent => events.push(["save", silent]) },
    markReset: entering => events.push(["armageddon", entering]),
    showQuote: () => events.push(["quote"]),
  };
  vm.runInNewContext(`const Pelle = { ${source.slice(start, end)}
    get isDoomed() { return player.celestials.pelle.doomed; },
    armageddon: markReset, quotes: { initial: { show: showQuote } } };
    Pelle.initializeRun();`, sandbox);
  assert.equal(player.celestials.pelle.doomed, true);
  assert.equal(options.hiddenTabBits, 0);
  assert.deepEqual(options.hiddenSubtabBits, [0, 1, 0]);
  assert.deepEqual(events, [["armageddon", false], ["quote"], ["save", true]]);
});

test("薇的困难目标未解锁时保留纪录并及时返回", () => {
  const source = readFileSync(new URL("../../src/core/celestials/V.js", import.meta.url), "utf8");
  const start = source.indexOf("class VRunUnlockState");
  const end = source.indexOf("class VUnlockState", start);
  const playerData = { runUnlocks: [0], runRecords: [0], runGlyphs: [[]], goalReductionSteps: [0] };
  const notifications = [];
  const sandbox = {
    GameMechanicState: class {
      constructor(config) { this.config = config; this.id = config.id; }
    },
    Decimal,
    player: { celestials: { v: playerData } },
    Glyphs: { active: [], copyForRecords: glyphs => glyphs },
    V: { isFlipped: false, updateTotalRunUnlocks() {}, quotes: { all: [] } },
    GameUI: { notify: { success: message => notifications.push(message) } },
    formatInt: String,
    goal: { id: 0, isHard: true, values: [10, 20], currentValue: () => 20, condition: () => true },
  };
  vm.createContext(sandbox);
  vm.runInContext(`${source.slice(start, end)}\nconst unlock = new VRunUnlockState(goal);`, sandbox);
  vm.runInContext("unlock.tryComplete();", sandbox, { timeout: 250 });
  assert.equal(playerData.runRecords[0], 20);
  assert.equal(playerData.runUnlocks[0], 0);
  assert.deepEqual(notifications, []);

  sandbox.V.isFlipped = true;
  vm.runInContext("unlock.tryComplete(); unlock.tryComplete();", sandbox, { timeout: 250 });
  assert.equal(playerData.runUnlocks[0], 2);
  assert.equal(notifications.length, 2);
});

test("实际高阶进度保留旧存档的打破无限和复制器可见性", () => {
  const source = readFileSync(new URL("../../src/core/player-progress.js", import.meta.url), "utf8")
    .replace(/^export /gm, "");
  const save = { break: false, eternities: 0, realities: 0 };
  const replicanti = { areUnlocked: false };
  const progress = vm.runInNewContext(`${source}\nPlayerProgress;`, { player: save, Replicanti: replicanti, Decimal });
  assert.equal(progress.hasBroken(), false);
  assert.equal(progress.replicantiUnlocked(), false);
  save.break = true;
  assert.equal(progress.hasBroken(), true);
  assert.equal(progress.replicantiUnlocked(), false);
  save.break = false;
  replicanti.areUnlocked = true;
  assert.equal(progress.replicantiUnlocked(), true);
  replicanti.areUnlocked = false;
  save.eternities = 1;
  assert.equal(progress.hasBroken(), true);
  assert.equal(progress.replicantiUnlocked(), true);
  save.eternities = 0;
  save.realities = 1;
  assert.equal(progress.hasBroken(), true);
  assert.equal(progress.replicantiUnlocked(), true);
});

test("导入保留已解锁的逐枚符文颜色和类型配色", () => {
  const source = readFileSync(new URL("../../src/core/glyphs/glyph-cosmetics.js", import.meta.url), "utf8")
    .replace(/^export /gm, "");
  const unlockedColor = "B#336699";
  const lockedColor = "W#bb66aa";
  const equipped = { symbol: "★", color: unlockedColor };
  const stored = { symbol: "◆", color: lockedColor };
  const cosmetics = {
    unlockedFromNG: ["earned"],
    symbolMap: { time: "★", power: "◆" },
    colorMap: { time: unlockedColor, power: lockedColor },
  };
  vm.runInNewContext(`${source}\nGlyphAppearanceHandler.clearInvalidCosmetics();`, {
    GameDatabase: { reality: {
      glyphTypes: {},
      cosmeticGlyphs: {},
      glyphCosmeticSets: {
        earned: { id: "earned", symbol: ["★"], color: [unlockedColor] },
        locked: { id: "locked", symbol: ["◆"], color: [lockedColor] },
      },
    } },
    mapGameDataToObject: () => ({}),
    player: { reality: { glyphs: { active: [equipped], inventory: [stored], cosmetics } } },
    ShopPurchase: { allCosmeticSets: 0 },
    ShopPurchaseData: { unlockedCosmetics: [] },
  });
  assert.deepEqual(equipped, { symbol: "★", color: unlockedColor, cosmetic: undefined });
  assert.deepEqual(stored, { symbol: undefined, color: undefined, cosmetic: undefined });
  assert.deepEqual(cosmetics.colorMap, { time: unlockedColor, power: undefined });
  assert.deepEqual(cosmetics.symbolMap, { time: "★", power: undefined });
});

test("原版卸装无法入库时保留符文，成功时只通知完整状态", () => {
  const source = readFileSync(new URL("../../src/core/glyphs/glyph-core.js", import.meta.url), "utf8");
  const start = source.indexOf("export const Glyphs = ");
  const end = source.indexOf("class GlyphSacrificeState", start);
  const glyph = { idx: 0, id: 10, type: "time", strength: 2 };
  const occupant = { idx: 0, id: 20 };
  const state = { active: [glyph], inventory: [occupant], protectedRows: 0 };
  const events = [];
  const gameEvents = { GLYPHS_CHANGED: "changed", GLYPHS_EQUIPPED_CHANGED: "equipped" };
  const glyphs = vm.runInNewContext(`${source.slice(start, end).replace(/^export /, "")}\nGlyphs;`, {
    player: {
      reality: { glyphs: state },
      records: { bestReality: { glyphStrength: 1 } },
      requirementChecks: { reality: { maxGlyphs: 1 } },
    },
    Ra: { unlocks: { allGamespeedGlyphs: { canBeApplied: false } } },
    Math: { clampMin: Math.max, max: Math.max },
    GAME_EVENT: gameEvents,
    EventHub: { dispatch: event => {
      assert.ok(state.active.includes(glyph) !== state.inventory.includes(glyph));
      events.push(event);
    } },
  });
  glyphs.active = [glyph];
  glyphs.inventory = [occupant];
  assert.equal(glyphs.unequip(0), false);
  assert.equal(state.active[0], glyph);
  assert.equal(glyphs.active[0], glyph);
  assert.deepEqual(events, []);
  glyphs.inventory.push(null);
  assert.equal(glyphs.unequip(0), true);
  assert.equal(state.active.length, 0);
  assert.equal(glyphs.active[0], null);
  assert.equal(glyphs.inventory[1], glyph);
  assert.deepEqual(state.inventory, [occupant, glyph]);
  assert.ok(events.includes(gameEvents.GLYPHS_EQUIPPED_CHANGED));
});

test("虚幻升级 25 无法安全卸装时保全背包和符文", () => {
  const source = readFileSync(new URL("../../src/core/oreki-endgame-automation.js", import.meta.url), "utf8")
    .replace(/^import .*;\r?$/gm, "").replace(/^export const OrekiEndgameAutomation/m, "const OrekiEndgameAutomation");
  const equipped = [{ idx: 0 }, { idx: 1 }, { idx: 2 }];
  const stored = [{ idx: 10 }];
  let freeSpace = 1;
  const sandbox = {
    Glyphs: {
      get activeWithoutCompanion() { return equipped; },
      get freeInventorySpace() { return freeSpace; },
      unequip(index) {
        assert.ok(freeSpace > 0);
        freeSpace--;
        stored.push(...equipped.splice(equipped.findIndex(glyph => glyph.idx === index), 1));
        return true;
      },
    },
  };
  vm.runInNewContext(source, sandbox);
  const { OrekiEndgameAutomation: automation } = sandbox;
  assert.equal(automation.prepareIu25Glyphs(), false);
  assert.deepEqual(equipped.map(glyph => glyph.idx), [0, 1, 2]);
  assert.deepEqual(stored.map(glyph => glyph.idx), [10]);
  freeSpace = 2;
  assert.equal(automation.prepareIu25Glyphs(), true);
  assert.deepEqual(equipped.map(glyph => glyph.idx), [0]);
  assert.deepEqual(stored.map(glyph => glyph.idx), [10, 1, 2]);
});

test("虚幻升级 25 尝试结束时同拍退出莱特拉并释放现实", () => {
  const source = readFileSync(new URL("../../src/core/oreki-endgame-automation.js", import.meta.url), "utf8")
    .replace(/^import .*;\r?$/gm, "").replace(/^export const OrekiEndgameAutomation/m, "const OrekiEndgameAutomation");
  for (const outcome of ["余额不足", "拒绝", "解锁异常", "购买异常", "成功"]) {
    let running = false;
    let closed = 0;
    let paid = false;
    const upgrade = {
      get isBought() { return paid; },
      isAvailableForPurchase: outcome !== "解锁异常",
      tryUnlock() { throw new Error("解锁错误"); },
      purchase() {
        if (outcome === "购买异常") throw new Error("购买错误");
        paid = outcome === "成功";
        return paid;
      },
    };
    const sandbox = {
      Date: { now: () => 10000 },
      player: { records: { thisReality: { realTime: 1000 } }, celestials: { laitela: { entropy: 0 } } },
      Pelle: { isDoomed: false, isUnlocked: false },
      Laitela: {
        isUnlocked: true, difficultyTier: 8, maxAllowedDimension: 0,
        get isRunning() { return running; },
        initializeRun() { running = true; },
      },
      TimeStudy: { reality: { isBought: true } },
      Currency: { imaginaryMachines: { value: outcome === "余额不足" ? 4 : 5 } },
      MachineHandler: { currentIMCap: 10 },
      OREKI_IU25_COST: 5,
      Glyphs: { activeWithoutCompanion: [] },
      ImaginaryUpgrade: () => upgrade,
      clearCelestialRuns() { closed++; running = false; },
    };
    vm.runInNewContext(source, sandbox);
    sandbox.OrekiEndgameAutomation.driveLaitela();
    assert.equal(running, false, outcome);
    assert.equal(closed, outcome === "余额不足" ? 0 : 1, outcome);
    assert.equal(sandbox.OrekiEndgameAutomation.holdForLaitela, false, outcome);
    assert.equal(paid, outcome === "成功", outcome);
  }
});

test("莱特拉低熵超时退出只影响本存档中由调度器启动的挑战", () => {
  const source = readFileSync(new URL("../../src/core/oreki-endgame-automation.js", import.meta.url), "utf8")
    .replace(/^import .*;\r?$/gm, "").replace(/^export const OrekiEndgameAutomation/m, "const OrekiEndgameAutomation");
  const makePlayer = () => ({
    antimatter: { exponent: 1e9 },
    records: { thisReality: { realTime: 120000 } },
    celestials: { laitela: { entropy: 0.1 } },
  });
  let now = 10000;
  let running = false;
  let exits = 0;
  const sandbox = {
    Date: { now: () => now },
    player: makePlayer(),
    Pelle: { isDoomed: false, isUnlocked: false },
    Laitela: {
      isUnlocked: true, difficultyTier: 1, maxAllowedDimension: 7, entropyGainPerSecond: 0.08,
      get isRunning() { return running; },
      initializeRun() { running = true; },
    },
    OREKI_LAITELA_TIER_WINDOW_SEC: 300,
    ImaginaryUpgrade: () => ({ isBought: false }),
    clearCelestialRuns() { exits++; running = false; },
  };
  vm.runInNewContext(source, sandbox);
  const { OrekiEndgameAutomation: automation } = sandbox;
  automation.driveLaitela();
  assert.equal(running, true);
  now += 8100;
  automation.driveLaitela();
  assert.equal(exits, 0, "按实际速率能在窗口内完成，继续运行");
  assert.equal(automation.holdForLaitela, true);
  sandbox.Laitela.entropyGainPerSecond = 0.0001;
  now += 500;
  automation.driveLaitela();
  assert.equal(exits, 1, "低熵无法在当前窗口完成，应先释放维度");
  assert.equal(automation.holdForLaitela, false);
  now += 500;
  automation.driveLaitela();
  assert.equal(running, true);
  sandbox.player = makePlayer();
  now += 8100;
  automation.driveLaitela();
  assert.equal(exits, 1, "切换存档后不得撤销另一个玩家对象的挑战");
});

test("四符文升级沿用已装备的合格符文，并保护背包空间", t => {
  const originalGlyphs = globalThis.Glyphs;
  t.after(() => { globalThis.Glyphs = originalGlyphs; });
  const glyph = (idx, effects, type = "time") => ({ idx, effects, type, level: 20, strength: 1.5 });
  const retained = [glyph(0, 3), glyph(1, 3)];
  const replaced = [glyph(2, 1), glyph(3, 1)];
  const companion = glyph(4, 3, "companion");
  const stored = [glyph(7, 3), glyph(8, 3)];
  const active = [...retained, ...replaced, companion];
  const inventory = [...stored];
  let space = 1;
  const equips = [];
  const unequips = [];
  globalThis.Glyphs = {
    active,
    activeSlotCount: active.length,
    inventoryList: inventory,
    get activeWithoutCompanion() { return active.filter(item => item && item.type !== "companion"); },
    get activeList() { return active.filter(Boolean); },
    get freeInventorySpace() { return space; },
    equip(item, slot) {
      assert.equal(active[slot], null, "自动装备不得触发已占用槽的现实重置");
      assert.ok(inventory.includes(item));
      inventory.splice(inventory.indexOf(item), 1);
      item.idx = slot;
      active[slot] = item;
      equips.push(item);
    },
    unequip(slot) {
      assert.ok(active[slot] && space > 0);
      space--;
      inventory.push(active[slot]);
      unequips.push(active[slot]);
      active[slot] = null;
    },
  };
  const qualifies = item => item.effects === 3;
  assert.equal(OrekiRealityAutomation._glyphFormFour(qualifies), 0);
  assert.deepEqual(unequips, []);
  space = 2;
  assert.equal(OrekiRealityAutomation._glyphFormFour(qualifies), 2);
  assert.deepEqual(equips, stored);
  assert.deepEqual(unequips, replaced);
  assert.deepEqual(active, [...retained, ...stored, companion]);
  assert.equal(OrekiRealityAutomation._glyphFormFour(qualifies), 0);
});

test("膨胀研究以实际时间之理总量达标，单次获得量只计一次", () => {
  const currencySource = readFileSync(new URL("../../src/core/currency.js", import.meta.url), "utf8")
    .replace(/^import .*;\r?$/gm, "").replace(/^export /gm, "");
  const studySource = readFileSync(
    new URL("../../src/core/secret-formula/eternity/time-studies/dilation-time-studies.js", import.meta.url), "utf8",
  ).replace(/^export /gm, "");
  const timeStudy = Object.assign(id => ({ isBought: id === 231 }), {
    dilation: { totalTimeTheoremRequirement: 12900 },
  });
  const unlocked = vm.runInNewContext(`${currencySource}\n${studySource}\n` +
    `Currency.timeTheorems.add(1);
     const below = { total: Currency.timeTheorems.max.toNumber(), eligible: dilationTimeStudies[0].requirement() };
     Currency.timeTheorems.add(new Decimal(1));
     const reached = { total: Currency.timeTheorems.max.toNumber(), eligible: dilationTimeStudies[0].requirement() };
     JSON.stringify({ below, reached });`, {
    Decimal,
    window: {},
    player: { timestudy: { theorem: new Decimal(12878), maxTheorem: new Decimal(12898) } },
    TimeTheorems: { calculateTimeStudiesCost: () => 20 },
    TimeStudy: timeStudy,
    Ra: { unlocks: { autoUnlockDilation: { canBeApplied: false } } },
    Perk: { bypassECDilation: { canBeApplied: false } },
    EternityChallenge: id => ({ isFullyCompleted: id === 11 || id === 12 }),
  });
  assert.deepEqual(JSON.parse(unlocked), {
    below: { total: 12899, eligible: false },
    reached: { total: 12900, eligible: true },
  });
});

test("成就工具的无效范围不预览或写入任何成就", async t => {
  const previousWindow = globalThis.window;
  globalThis.window = {};
  t.after(() => { globalThis.window = previousWindow; });
  const { OrekiAchievementTool } = await import("../../src/core/oreki-tools.js");
  const getPool = t.mock.method(OrekiAchievementTool, "getPool", () => [
    { id: 11, isUnlocked: false }, { id: 12, isUnlocked: true }, { id: 13, isUnlocked: false },
  ]);
  for (const invalid of [NaN, Infinity, "", "12", undefined, -1, 1.5]) {
    const opts = { scope: "normal", from: invalid, to: 13 };
    assert.deepEqual(OrekiAchievementTool.preview(opts), { pending: 0, done: 0 });
    assert.deepEqual(OrekiAchievementTool.unlockRange(opts), { unlocked: 0, already: 0, considered: 0 });
  }
  assert.equal(getPool.mock.callCount(), 0);
  assert.deepEqual(OrekiAchievementTool.preview({ scope: "normal", from: 13, to: 12 }), { pending: 1, done: 1 });
});

test("现实等待遵守绝对时限并识别全部深层挑战的进展", () => {
  const source = readFileSync(new URL("../../src/core/oreki-dilation-automation.js", import.meta.url), "utf8");
  const moduleSource = source.replace(/^import .*;\r?$/gm, "").replace(/^export const OrekiDilationAutomation/m, "const OrekiDilationAutomation");
  let now = 1_000;
  let dilation = false;
  let realities = 59;
  let realityAvailable = false;
  const completions = new Map();
  const automation = vm.runInNewContext(`${moduleSource}\nOrekiDilationAutomation;`, {
    Date: { now: () => now },
    OREKI_V_UNLOCK_REALITIES: 60,
    OREKI_V_UNLOCK_DILATED_TIME: new Decimal("1e30"),
    Decimal,
    player: {
      auto: { autobuyersOn: true },
      records: { thisReality: { maxDT: new Decimal("1e31") } },
    },
    Pelle: { isDoomed: false },
    ImaginaryUpgrade: () => ({ isBought: false }),
    VUnlocks: { vAchievementUnlock: { isUnlocked: false } },
    Laitela: { isUnlocked: false },
    Currency: { realities: { get value() { return realities; } } },
    EternityChallenge: id => {
      const completed = completions.get(id) ?? 5;
      return { completions: completed, isFullyCompleted: completed === 5 };
    },
    Perk: { bypassECDilation: { canBeApplied: false } },
    PlayerProgress: { dilationUnlocked: () => dilation, realityUnlocked: () => realities > 0 },
    isRealityAvailable: () => realityAvailable,
  });
  assert.equal(automation.hold, true);
  now += 44_000;
  dilation = true;
  assert.equal(automation.hold, true);
  now += 999;
  assert.equal(automation.hold, true);
  now += 1;
  assert.equal(automation.hold, false);
  assert.equal(automation._lastRelease, "timeout");
  assert.equal(automation._earlyHoldUsedMs, 45_000);
  now += 30_000;
  automation._earlyHoldUsedMs = 119_000;
  assert.equal(automation.hold, true);
  now += 1_000;
  assert.equal(automation.hold, false);
  assert.equal(automation._earlyHoldUsedMs, 120_000);

  now += 30_000;
  dilation = false;
  realities = 60;
  completions.set(8, 0);
  completions.set(11, 0);
  assert.equal(automation.hold, true);
  now += 80_000;
  completions.set(8, 1);
  assert.equal(automation.hold, true);
  now += 11_000;
  assert.equal(automation.hold, true, "EC8 有进展后不应沿用旧的停滞起点");
  now += 80_000;
  assert.equal(automation.hold, false, "没有新的挑战完成应结束等待");
  assert.equal(automation._lastRelease, "stall");

  now += 30_000;
  realities = 0;
  completions.set(11, 5);
  automation._earlyHoldUsedMs = 0;
  assert.equal(automation.hold, true, "首次现实尚未满足条件时继续保护合法进度");
  realityAvailable = true;
  assert.equal(automation.hold, false, "符合原版条件时将第一次结算机会还给现实调度");
  assert.equal(automation._lastRelease, "first-reality-ready");
  realities = 1;
  assert.equal(automation.hold, true, "完成首次现实后保持既有的深层保护");
});

test("佩勒快速复制只保留购买星系重置之后的增长", () => {
  const source = readFileSync(new URL("../../src/core/replicanti.js", import.meta.url), "utf8");
  const fastPath = source.slice(source.indexOf("function addReplicantiGalaxies("),
    source.indexOf("// When the amount is exactly the cap")).replace(/^export /gm, "");
  const threshold = Decimal.NUMBER_MAX_VALUE.log10();
  function run({ initial, growth, doomed = true, max = 5, bulk = false, locked = false }) {
    const player = { replicanti: { timer: 9, galaxies: 0 }, requirementChecks: { eternity: { noRG: true } } };
    const Replicanti = {
      amount: Decimal.pow10(initial),
      galaxies: {
        max,
        get canBuyMore() {
          return Replicanti.amount.gte(Decimal.NUMBER_MAX_VALUE) && player.replicanti.galaxies < max;
        },
        get gain() {
          return bulk ? Math.min(max, Math.floor(Replicanti.amount.log10() / threshold)) : 1;
        },
      },
    };
    const fast = vm.runInNewContext(`${fastPath}\nfastReplicantiBelow308;`, {
      player, Replicanti, Decimal, LOG10_MAX_VALUE: threshold,
      DC: { D1: new Decimal(1), E1: new Decimal(10) },
      Pelle: { isDoomed: doomed },
      RealityUpgrade: () => ({ isLockingMechanics: locked }),
      Achievement: () => ({ isUnlocked: bulk }),
      PelleUpgrade: { replicantiGalaxyEM40: { canBeApplied: true } },
      EternityMilestone: { replicantiNoReset: { isReached: true } },
      replicantiCap: () => Decimal.NUMBER_MAX_VALUE,
    });
    const remaining = fast(new Decimal(growth), true);
    return { galaxies: player.replicanti.galaxies, timer: player.replicanti.timer,
      amountExp: Math.round(Replicanti.amount.log10()), remaining: Math.round(remaining.toNumber()) };
  }
  assert.deepEqual(run({ initial: threshold + 60, growth: 2 }),
    { galaxies: 1, timer: 0, amountExp: 2, remaining: 0 });
  assert.deepEqual(run({ initial: threshold * 2 + 60, growth: 2, bulk: true }),
    { galaxies: 2, timer: 0, amountExp: 2, remaining: 0 });
  assert.deepEqual(run({ initial: threshold - 2, growth: threshold + 5 }),
    { galaxies: 2, timer: 0, amountExp: 3, remaining: 0 });
  assert.deepEqual(run({ initial: threshold + 60, growth: threshold + 2, max: 1 }),
    { galaxies: 1, timer: 0, amountExp: 308, remaining: 2 });
  assert.equal(run({ initial: threshold - 2, growth: 5, locked: true }).galaxies, 0);
  assert.deepEqual(run({ initial: threshold + 60, growth: 2, doomed: false }),
    { galaxies: 1, timer: 9, amountExp: 62, remaining: 0 });
});

test("永恒挑战研究只有满足门槛并真实扣费后才记为曾解锁", () => {
  const source = readFileSync(new URL("../../src/core/time-studies/ec-time-study.js", import.meta.url), "utf8");
  const classSource = source.slice(source.indexOf("class ECTimeStudyState"), source.indexOf("ECTimeStudyState.studies ="));
  let theoremBalance = 0;
  let primaryStudyBought = false;
  const eternity = { current: 0, unlocked: 0, requirementBits: 0 };
  const challenge = { hasUnlocked: false };
  const studies = [];
  let navigated = false;
  const ECTimeStudyState = vm.runInNewContext(`${classSource}\nECTimeStudyState;`, {
    TimeStudyState: class {
      constructor(config) { this.config = config; }
      get id() { return this.config.id; }
      get cost() { return this.config.cost; }
      get isAffordable() { return theoremBalance >= this.cost; }
    },
    TIME_STUDY_TYPE: { ETERNITY_CHALLENGE: 1 },
    player: { challenge: { eternity } },
    GameEnd: { creditsEverClosed: false },
    EternityChallenge: () => challenge,
    ui: {},
    TimeStudy: Object.assign(() => ({ isBought: primaryStudyBought }), { eternityChallenge: id => id }),
    Currency: { timeTheorems: { subtract: cost => { theoremBalance -= cost; } } },
    TimeStudyTree: { commitToGameState: selected => studies.push(...selected) },
    Tab: { challenges: { eternity: { show() { navigated = challenge.hasUnlocked; } } } },
  });
  const study = new ECTimeStudyState({ id: 2, cost: 10, requirement: [171] });
  Object.defineProperty(study, "allSecondaryRequirementsMet", { value: true });
  assert.equal(study.purchase(false), false);
  assert.equal(challenge.hasUnlocked, false);
  theoremBalance = 12;
  assert.equal(study.purchase(false), false);
  assert.equal(challenge.hasUnlocked, false);
  assert.equal(theoremBalance, 12);
  assert.equal(eternity.unlocked, 0);
  primaryStudyBought = true;
  assert.equal(study.purchase(false), true);
  assert.equal(challenge.hasUnlocked, true);
  assert.equal(eternity.unlocked, 2);
  assert.equal(eternity.requirementBits, 1 << 2);
  assert.equal(theoremBalance, 2);
  assert.deepEqual(studies, [2]);
  assert.equal(navigated, true);
});

test("佩勒裂痕只扣除实际填入量并保留最后一单位复制器", () => {
  const source = readFileSync(new URL("../../src/core/celestials/pelle/rifts.js", import.meta.url), "utf8");
  const classSource = source.slice(source.indexOf("class RiftMilestoneState"), source.indexOf("export const PelleRifts"));
  const RiftState = vm.runInNewContext(`${classSource}\nRiftState;`, {
    Decimal,
    GameMechanicState: class {
      constructor(config) { this.config = config; }
    },
    Pelle: { riftDrainPercent: 0.5 },
    PelleRifts: { vacuum: { milestones: [{ canBeApplied: false }] } },
  });
  function fill({ available, filled, capacity, ms }) {
    const currency = { value: available };
    const rift = new RiftState({ currency: () => currency, milestones: [] });
    const data = { active: true, fill: filled };
    Object.defineProperties(rift, {
      rift: { value: data },
      isMaxed: { value: false },
      maxValue: { value: capacity },
    });
    rift.fill(ms);
    const number = value => value instanceof Decimal ? value.toNumber() : value;
    return [number(currency.value), number(data.fill)];
  }
  const decimal = n => new Decimal(n);
  assert.deepEqual(fill({ available: decimal(100), filled: decimal(99), capacity: decimal(100), ms: 1000 }), [99, 100]);
  assert.deepEqual(fill({ available: 0.6, filled: 9.75, capacity: 10, ms: 2000 }), [0.35, 10]);
  assert.deepEqual(fill({ available: decimal(2), filled: decimal(0), capacity: decimal(100), ms: 100000 }), [1, 1]);
  assert.deepEqual(fill({ available: 0.6, filled: 10, capacity: 10, ms: 1000 }), [0.6, 10]);
});

test("轮回裂痕低于挑战完成门槛时保留有限的中性倍率", () => {
  const source = readFileSync(new URL("../../src/core/secret-formula/celestials/rifts.js", import.meta.url), "utf8");
  const configSource = source.slice(source.indexOf("export const pelleRifts")).replace(/^export /, "");
  const challenges = { completions: 0 };
  const effect = vm.runInNewContext(`${configSource}\npelleRifts.recursion.milestones[1].effect;`, {
    DC: { E1500: new Decimal("1e1500") },
    EternityChallenges: challenges,
  });

  for (const completions of [0, 24, 25, 45]) {
    challenges.completions = completions;
    assert.equal(effect().eq(completions === 45 ? "1e1500" : 1), true);
  }
});

test("现实升级九依据单次真实永恒收益和符文条件解锁", () => {
  const source = readFileSync(new URL("../../src/core/secret-formula/reality/reality-upgrades.js", import.meta.url), "utf8");
  const configSource = source.replace(/^import .*;$/m, "").replace(/^export const realityUpgrades/m, "const realityUpgrades");
  const glyphs = { activeWithoutCompanion: [{ level: 3 }] };
  const check = vm.runInNewContext(`${configSource}\nrealityUpgrades.find(upgrade => upgrade.id === 9).checkRequirement;`, {
    DC: { E4000: new Decimal("1e4000") },
    GAME_EVENT: {},
    Currency: { eternityPoints: { exponent: 10000 } },
    Glyphs: glyphs,
  });
  assert.equal(check(), false);
  assert.equal(check({ awardedEP: new Decimal(0) }), false);
  assert.equal(check({ awardedEP: new Decimal("9.99e3999") }), false);
  assert.equal(check({ awardedEP: new Decimal("1e4000") }), true);
  glyphs.activeWithoutCompanion[0].level = 2;
  assert.equal(check({ awardedEP: new Decimal("1e4000") }), false);
  glyphs.activeWithoutCompanion = [{ level: 3 }, { level: 3 }];
  assert.equal(check({ awardedEP: new Decimal("1e4000") }), false);
});

test("永恒奖励和历史记录共用本次计算的 EP", () => {
  const source = readFileSync(new URL("../../src/core/eternity.js", import.meta.url), "utf8");
  const rewardSource = source.slice(source.indexOf("function giveEternityRewards("), source.indexOf("export function"));
  const expectedEP = new Decimal("1e4000");
  let gainCalls = 0;
  let credited;
  let recorded;
  const zero = new Decimal(0);
  const giveRewards = vm.runInNewContext(`${rewardSource}\ngiveEternityRewards;`, {
    inGameTimeOf: value => value.time,
    gainedEternityPoints() { return ++gainCalls === 1 ? expectedEP : zero; },
    gainedEternities: () => new Decimal(1),
    addEternityTime: (_time, _wall, ep) => { recorded = ep; },
    player: { records: {
      thisEternity: { time: 10, realTime: 10, bestEPmin: zero },
      bestEternity: { time: 20, realTime: 20, bestEPminReality: zero },
      thisReality: { bestEternitiesPerMs: zero },
    } },
    Currency: {
      eternityPoints: { add: ep => { credited = ep; } },
      eternities: { eq: () => false, value: new Decimal(10), add() {} },
      infinitiesBanked: { value: { plusEffectsOf: () => zero } },
    },
    EternityChallenge: { isRunning: false },
    Effarig: { isRunning: false },
    Achievement: () => ({ effects: {} }),
    TimeStudy: () => ({}),
    Math: Object.assign(Object.create(Math), { clampMin: Math.max }),
  });
  assert.equal(giveRewards(false), expectedEP);
  assert.equal(credited, expectedEP);
  assert.equal(recorded, expectedEP);
  assert.equal(gainCalls, 1);
});

test("旧 Android 原生备份得到可操作的提示且不触碰当前存档", async t => {
  const previous = { Modal: globalThis.Modal, GameStorage: globalThis.GameStorage, window: globalThis.window };
  const previousError = GameStorage.lastImportError;
  t.after(() => {
    Object.assign(globalThis, previous);
    GameStorage.lastImportError = previousError;
  });
  globalThis.window = {};
  const { OrekiSaveTool } = await import("../../src/core/oreki-tools.js");
  const messages = [];
  globalThis.Modal = { message: { show: message => messages.push(message) } };
  globalThis.GameStorage = GameStorage;
  const recovery = t.mock.method(GameStorage, "recoverCarryoverBeforeLoad", () => true);
  const save = t.mock.method(GameStorage, "save", () => true);
  const nativeExport = "\uFEFF AntimatterDimensionsAndroidSaveFormatAAA\n";
  const legacyAndroidMessage = ImportSaveModal.computed.legacyAndroidMessage.call({ input: nativeExport });
  const guidance = ImportSaveModal.computed.saveCheckString.call({ legacyAndroidMessage });

  assert.match(guidance, /导出到网页或Steam版/);
  assert.equal(GameStorage.import(nativeExport), false);
  assert.deepEqual(messages, [guidance]);
  assert.deepEqual(OrekiSaveTool.importText(nativeExport), { ok: false, message: guidance });
  assert.equal(GameStorage.legacyAndroidImportMessage(GameSaveSerializer.serialize({ antimatter: "10" })), "");
  assert.equal(recovery.mock.callCount(), 0);
  assert.equal(save.mock.callCount(), 0);
});

test("备份弹窗恢复失败保留槽位及临时标志，重试成功后继续加载", t => {
  const previousGlobals = { player: globalThis.player, GameStorage: globalThis.GameStorage,
    GameUI: globalThis.GameUI, Modal: globalThis.Modal, localStorage: globalThis.localStorage,
    GameSaveSerializer: globalThis.GameSaveSerializer };
  const previousStorage = Object.fromEntries(["saves", "currentSlot", "carryoverResetBlocked",
    "ignoreBackupTimer", "offlineEnabled", "oldBackupTimer"].map(key => [key, GameStorage[key]]));
  t.after(() => { Object.assign(globalThis, previousGlobals); Object.assign(GameStorage, previousStorage); });
  const backup = { id: "backup" };
  const slots = { 0: { id: "current" }, 1: { id: "other" } };
  const disk = new Map([["current", "current disk"], ["backup", "backup disk"]]);
  const notices = [];
  let hidden = 0;
  let reserveWrites = 0;
  const saveCalls = [];
  let loaded;
  let failure = true;
  Object.assign(globalThis, {
    GameStorage, GameSaveSerializer,
    player: { options: { loadBackupWithoutOffline: true }, backupTimer: 42 },
    GameUI: { notify: { error: message => notices.push(message), info() {} } },
    Modal: { hide() { hidden++; } },
    localStorage: { getItem: () => disk.get("backup"), setItem(key, value) { disk.set(key, value); } }
  });
  t.mock.method(GameSaveSerializer, "deserialize", () => backup);
  t.mock.method(GameStorage, "restoreCarryoverReset", () => {
    if (failure) throw new Error("rollback failed");
    GameStorage.carryoverResetBlocked = false;
  });
  t.mock.method(GameStorage, "saveToReserveSlot", () => { reserveWrites++; });
  t.mock.method(GameStorage, "loadPlayerObject", value => { loaded = value; });
  t.mock.method(GameStorage, "loadBackupTimes", () => {});
  t.mock.method(GameStorage, "resetBackupTimer", () => {});
  t.mock.method(GameStorage, "save", (...args) => { saveCalls.push(args); return true; });
  GameStorage.saves = slots;
  GameStorage.currentSlot = 0;
  GameStorage.carryoverResetBlocked = true;
  GameStorage.ignoreBackupTimer = false;
  GameStorage.offlineEnabled = true;
  GameStorage.oldBackupTimer = 999;
  const entry = { slotData: { id: 1 }, get save() { return BackupEntry.computed.save.call(this); } };

  BackupEntry.methods.load.call(entry);
  assert.equal(hidden, 0);
  assert.equal(reserveWrites, 0);
  assert.deepEqual(saveCalls, []);
  assert.equal(loaded, undefined);
  assert.deepEqual(GameStorage.saves, slots);
  assert.deepEqual(GameStorage.saves, { 0: { id: "current" }, 1: { id: "other" } });
  assert.equal(GameStorage.currentSlot, 0);
  assert.equal(GameStorage.ignoreBackupTimer, false);
  assert.equal(GameStorage.offlineEnabled, true);
  assert.equal(GameStorage.oldBackupTimer, 999);
  assert.equal(GameStorage.carryoverResetBlocked, true);
  assert.match(notices[0], /原存档恢复失败/);
  assert.deepEqual([...disk], [["current", "current disk"], ["backup", "backup disk"]]);

  failure = false;
  BackupEntry.methods.load.call(entry);
  assert.equal(hidden, 1);
  assert.equal(reserveWrites, 1);
  assert.deepEqual(saveCalls, [[true]]);
  assert.equal(loaded, backup);
  assert.equal(GameStorage.carryoverResetBlocked, false);
});

test("佩勒终局判据、存档失败恢复和旧通关标记", async t => {
  let now = 100000;
  t.mock.method(Date, "now", () => now);
  globalThis.player = { isGameEnd: false, celestials: { pelle: { records: {} } } };
  globalThis.ui = { $viewModel: { modal: {} } };
  Object.assign(globalThis, {
    GameStorage, GameEnd, END_STATE_MARKERS,
    GlyphSelection: { active: false },
    GameIntervals: { save: { restart() {} } },
    GameSaveSerializer,
    GameUI: { notify: { error() { notifications++; } } },
    localStorage: { values: {}, setItem(key, value) { this.values[key] = value; } },
  });
  let notifications = 0;
  GameStorage.currentSlot = 0;
  GameStorage.saves[0] = player;
  GameEnd._additionalEnd = 0;
  GameEnd.removeAdditionalEnd = false;

  for (const exponent of [1000, 180000, 8.9e15]) {
    player.celestials.pelle.records.totalAntimatter = Decimal.pow10(exponent);
    assert.ok(GameEnd.endState < 1, `exponent ${exponent}`);
    GameEnd.gameLoop(50);
    assert.equal(player.isGameEnd, false);
  }
  assert.equal(localStorage.values[GameStorage.localStorageKey], undefined);

  player.celestials.pelle.records.totalAntimatter = Decimal.pow10(9.1e15);
  assert.ok(GameEnd.endState >= 1);
  ui.$viewModel.modal.progressBar = {};
  GameEnd.gameLoop(50);
  assert.equal(player.isGameEnd, false);
  delete ui.$viewModel.modal.progressBar;
  GlyphSelection.active = true;
  GameEnd.gameLoop(50);
  assert.equal(player.isGameEnd, false);
  assert.equal(localStorage.values[GameStorage.localStorageKey], undefined);
  GlyphSelection.active = false;
  const setItem = localStorage.setItem;
  let failedWrites = 0;
  localStorage.setItem = () => { failedWrites++; throw new Error("storage unavailable"); };
  assert.doesNotThrow(() => GameEnd.gameLoop(50));
  assert.equal(player.isGameEnd, false);
  assert.equal(notifications, 1);
  GameEnd.gameLoop(50);
  assert.equal(failedWrites, 1);
  localStorage.setItem = setItem;
  now += 30000;
  GameEnd.gameLoop(50);
  assert.equal(player.isGameEnd, true);
  assert.equal(GameSaveSerializer.deserialize(localStorage.values[GameStorage.localStorageKey]).saves[0].isGameEnd, true);

  // 超大单拍仍须走正常存档门禁，再从终局动画起点开始。
  player.isGameEnd = false;
  GameEnd._additionalEnd = 0;
  localStorage.values = {};
  player.celestials.pelle.records.totalAntimatter = Decimal.pow10(1e28);
  assert.equal(GameEnd.endState, 1);
  GlyphSelection.active = true;
  assert.equal(GameStorage.canSave(), false);
  GameEnd.gameLoop(50);
  assert.equal(player.isGameEnd, false);
  GlyphSelection.active = false;
  assert.equal(GameStorage.canSave(), true);
  GameEnd.gameLoop(50);
  assert.equal(player.isGameEnd, true);
  const saved = GameSaveSerializer.deserialize(localStorage.values[GameStorage.localStorageKey]);
  assert.equal(saved.saves[0].isGameEnd, true);
  // break_infinity 的上限是指数 9e15，超出后存档编码为 Infinity。
  assert.equal(saved.saves[0].celestials.pelle.records.totalAntimatter, "Infinity");
  assert.equal(new Decimal(saved.saves[0].celestials.pelle.records.totalAntimatter).log10(), 9e15);
  assert.ok(GameEnd.endState > 1 && GameEnd.endState < END_STATE_MARKERS.INTERACTIVITY_DISABLED);

  // 老存档可能没有记录标记的来源；允许继续片尾，不改通关标志或完成次数。
  player.records = { fullGameCompletions: 2 };
  player.celestials.pelle.records.totalAntimatter = Decimal.pow10(1000);
  GameEnd._additionalEnd = 0;
  localStorage.values = {};
  assert.equal(GameEnd.endState, 1);
  GameEnd.gameLoop(50);
  assert.equal(player.isGameEnd, true);
  assert.equal(player.records.fullGameCompletions, 2);
  assert.ok(GameEnd.endState > 1);
  assert.equal(localStorage.values[GameStorage.localStorageKey], undefined);
  const { evaluateCondition } = await import("../../src/core/oreki-smart-strategy.js");
  const spec = JSON.parse(readFileSync(new URL("../../src/core/oreki-smart-strategy.json", import.meta.url)));
  const milestone = spec.goals.find(goal => goal.id === "reach-end-state").done;
  assert.equal(evaluateCondition(milestone), false);
  player.celestials.pelle.records.totalAntimatter = Decimal.pow10(9e15);
  assert.equal(evaluateCondition(milestone), true);
});

test("旧档片尾不补发剧终成就或通关结算，真实达标仍正常结算", async t => {
  globalThis.Decimal = Decimal;
  globalThis.window = globalThis;
  globalThis.GAME_EVENT = new Proxy({}, { get: (_, name) => name });
  globalThis.GameEnd = GameEnd;
  globalThis.END_STATE_MARKERS = END_STATE_MARKERS;
  const { normalAchievements } = await import("../../src/core/secret-formula/achievements/normal-achievements.js");
  const { NG } = await import("../../src/core/new-game.js");
  const { default: NewGame } = await import("../../src/components/tabs/celestial-pelle/NewGame.js");
  globalThis.NG = NG;
  const achievement = normalAchievements.find(item => item.id === 188);
  let unlocks = 0;
  globalThis.GlyphAppearanceHandler = { lockedSets: [{}], chosenFromModal: null, unlockSet() { unlocks++; } };
  globalThis.GameStorage = { save() {}, commitCarryoverReset(fn) { fn(); return true; } };
  t.mock.method(globalThis, "setTimeout", () => 0);
  t.mock.method(NG, "restartWithCarryover", () => {});

  for (const [exponent, eligible] of [[1000, false], [9e15, true]]) {
    globalThis.player = {
      isGameEnd: true,
      celestials: { pelle: { doomed: true, records: { totalAntimatter: Decimal.pow10(exponent) } } },
      records: { fullGameCompletions: 2 },
      speedrun: { isActive: true, previousRuns: {}, records: [], achievementTimes: {} }
    };
    GameEnd.removeAdditionalEnd = false;
    GameEnd._additionalEnd = 13;
    GlyphAppearanceHandler.chosenFromModal = { name: "待选皮肤" };
    const view = NewGame.data();
    NewGame.methods.update.call(view);
    assert.equal(view.completedOriginalEnd, eligible);
    assert.equal(achievement.checkRequirement(), eligible);
    NewGame.methods.startNewGame();
    assert.equal(player.records.fullGameCompletions, eligible ? 3 : 2);
    assert.equal(Object.keys(player.speedrun.previousRuns).length, eligible ? 1 : 0);
    assert.equal(unlocks, eligible ? 1 : 0);
    if (!eligible) assert.equal(GlyphAppearanceHandler.chosenFromModal, null);
  }
});

test("携带重置只写完整存档，失败后禁止自动保存覆盖原档", async t => {
  const { NG } = await import("../../src/core/new-game.js");
  const priorPlayer = () => ({
    antimatter: 10,
    options: { confirmations: {}, animations: {}, news: { enabled: false }, notation: "test", notationDigits: { comma: 3, notation: 6 } },
    secretUnlocks: {}, secretAchievementBits: [3],
    reality: { automator: { constants: { k: 1 }, constantSortOrder: [], scripts: { a: "carry" } },
      glyphs: { cosmetics: { unlockedFromNG: ["old"] } } },
    records: { fullGameCompletions: 2, previousRunRealTime: 10, realTimePlayed: 20 },
    speedrun: { previousRuns: { 1: { name: "run" } }, isUnlocked: true },
    isGameEnd: true, celestials: { pelle: { doomed: true } },
    timestudy: { presets: [{ name: "preset" }] }
  });
  const freshPlayer = () => ({
    options: { confirmations: {}, news: {} }, secretUnlocks: {}, secretAchievementBits: [],
    reality: { automator: {}, glyphs: {} }, records: { fullGameCompletions: 0 }, speedrun: {}, timestudy: {}
  });
  let disk, failWrite = false, failBeforeWrite = false, failRestore = false, notices = 0, writes = 0;
  Object.assign(globalThis, {
    DEV: false, GameStorage, GameSaveSerializer, Player: { defaultStart: {} },
    Modal: { hideAll() {} }, Quote: { clearAll() {} }, Glyphs: { allGlyphs: [] },
    Tab: { dimensions: { show() {}, antimatter: { show() {} } } },
    Tabs: { findRestorableTab() {} }, Cloud: { resetTempState() {} },
    Achievements: { updateSteamStatus() {} },
    ui: { view: {}, $viewModel: { modal: {} } },
    Themes: { find: () => ({ set() { if (failBeforeWrite) throw new Error("interrupted"); } }) },
    Theme: { currentName: () => "test" }, Notations: { all: [{ name: "test", setAsCurrent() {} }] },
    GameIntervals: { save: { restart() {} } }, GlyphSelection: { active: false },
    GameEnd: { endState: 0, removeAdditionalEnd: false, hasReachedOriginalEnd: false }, END_STATE_MARKERS,
    GlyphAppearanceHandler: { chosenFromModal: null },
    GameUI: { notify: { error() { notices++; }, info() {} } },
    localStorage: { setItem(key, value) { writes++; if (failWrite) throw new Error("storage unavailable"); disk = value; } }
  });
  t.mock.method(GameStorage, "loadPlayerObject", value => {
    if (failRestore && value !== Player.defaultStart) throw new Error("restore failed");
    globalThis.player = value === Player.defaultStart ? freshPlayer() : value;
    GameStorage.saves[GameStorage.currentSlot] = player;
  });
  t.mock.method(GameStorage, "loadBackupTimes", () => {});
  t.mock.method(GameStorage, "backupOfflineSlots", () => {});
  const resetScenario = () => {
    globalThis.player = priorPlayer();
    GameStorage.currentSlot = 0;
    GameStorage.saves = { 0: player };
    GameStorage.carryoverResetBlocked = false;
    GameStorage.carryoverResetSnapshot = undefined;
    disk = GameSaveSerializer.serialize({ current: 0, saves: GameStorage.saves });
    writes = 0;
  };
  resetScenario();
  const before = disk;
  failBeforeWrite = true;
  failRestore = true;
  assert.equal(GameStorage.commitCarryoverReset(() => NG.restartWithCarryover()), false);
  assert.equal(writes, 0);
  assert.equal(disk, before);
  GameStorage.save(true);
  assert.equal(writes, 0);
  assert.equal(disk, before);
  failBeforeWrite = false;

  // 切槽恢复失败必须继续锁定且留在原槽；恢复成功后保存不得把半成品写入原槽。
  GameStorage.saves[1] = priorPlayer();
  GameStorage.saves[1].records.fullGameCompletions = 7;
  failRestore = true;
  GameStorage.loadSlot(1);
  assert.equal(GameStorage.currentSlot, 0);
  assert.equal(GameStorage.carryoverResetBlocked, true);
  assert.equal(disk, before);
  failRestore = false;
  GameStorage.loadSlot(1);
  assert.equal(GameStorage.currentSlot, 1);
  assert.equal(GameStorage.carryoverResetBlocked, false);
  player.records.fullGameCompletions = 8;
  GameStorage.save(true);
  const switched = GameSaveSerializer.deserialize(disk);
  assert.equal(switched.saves[0].records.fullGameCompletions, 2);
  assert.equal(switched.saves[0].reality.automator.scripts.a, "carry");
  assert.equal(switched.saves[1].records.fullGameCompletions, 8);

  resetScenario();
  const beforeNewGameFailure = disk;
  player.secretAchievementBits.push(188); // 这项进度晚于磁盘存档。
  failBeforeWrite = true;
  NG.startNewGame();
  failBeforeWrite = false;
  assert.deepEqual(player.secretAchievementBits, [3, 188]);
  assert.equal(GameStorage.saves[0], player);
  assert.equal(GameStorage.carryoverResetBlocked, false);
  assert.equal(disk, beforeNewGameFailure);
  GameStorage.save(true);
  assert.deepEqual(GameSaveSerializer.deserialize(disk).saves[0].secretAchievementBits, [3, 188]);

  resetScenario();
  const beforeFailure = disk;
  failWrite = true;
  assert.equal(GameStorage.commitCarryoverReset(() => NG.restartWithCarryover()), false);
  assert.equal(disk, beforeFailure);
  assert.equal(notices, 4);
  assert.equal(player.records.fullGameCompletions, 2);
  failWrite = false;
  GameStorage.save(true);
  assert.equal(GameSaveSerializer.deserialize(disk).saves[0].records.fullGameCompletions, 2);
  GameStorage.saves[1] = priorPlayer();
  GameStorage.loadSlot(1);
  player.records.fullGameCompletions = 9;
  GameStorage.save(true);
  const afterWriteFailure = GameSaveSerializer.deserialize(disk);
  assert.equal(afterWriteFailure.saves[0].records.fullGameCompletions, 2);
  assert.equal(afterWriteFailure.saves[1].records.fullGameCompletions, 9);

  resetScenario();
  assert.equal(GameStorage.commitCarryoverReset(() => NG.restartWithCarryover()), true);
  assert.equal(writes, 1);
  const complete = GameSaveSerializer.deserialize(disk).saves[0];
  assert.equal(complete.records.fullGameCompletions, 2);
  assert.equal(complete.reality.automator.scripts.a, "carry");
  assert.equal(complete.timestudy.presets[0].name, "preset");
  assert.deepEqual(complete.reality.glyphs.cosmetics.unlockedFromNG, ["old"]);

  // 执行生产速通方法；仅替换模块依赖和外部成就服务，保留其实际方法体。
  const speedrunSource = readFileSync(new URL("../../src/core/speedrun.js", import.meta.url), "utf8")
    .replace(/^import .*;\n/gm, "").replaceAll("export const ", "const ");
  class FakeMechanic { static createAccessor() { return {}; } }
  const speedrun = new Function("GameDatabase", "GameMechanicState", `${speedrunSource}\nreturn Speedrun;`)(
    { speedrunMilestones: [] }, FakeMechanic);
  let failAchievement = false;
  Object.assign(globalThis, { NG, SPEEDRUN_SEED_STATE: { FIXED: 1 }, Achievement: id => ({
    unlock() {
      GameStorage.save(true);
      if (failAchievement) throw new Error("speedrun initialization failed");
      player.secretAchievementBits.push(id);
    }
  }) });
  resetScenario();
  failAchievement = true;
  speedrun.prepareSave("test speedrun");
  failAchievement = false;
  GameStorage.save(true);
  assert.equal(GameSaveSerializer.deserialize(disk).saves[0].speedrun.isActive, undefined);
  resetScenario();
  const beforeSpeedrun = disk;
  failWrite = true;
  speedrun.prepareSave("test speedrun");
  assert.equal(disk, beforeSpeedrun);
  assert.equal(player.speedrun.isActive, undefined);
  failWrite = false;
  GameStorage.save(true);
  assert.equal(GameSaveSerializer.deserialize(disk).saves[0].speedrun.isActive, undefined);
  resetScenario();
  speedrun.prepareSave("test speedrun");
  assert.equal(writes, 1);
  const speedrunSave = GameSaveSerializer.deserialize(disk).saves[0];
  assert.equal(speedrunSave.speedrun.isActive, true);
  assert.equal(speedrunSave.speedrun.name, "test speedrun");
  assert.equal(speedrunSave.speedrun.initialSeed, speedrun.officialFixedSeed);
  assert.equal(speedrunSave.records.fullGameCompletions, 2);
  assert.deepEqual(speedrunSave.secretAchievementBits, [3, 22, 35, 76]);

  resetScenario();
  GameStorage.hardReset();
  assert.equal(writes, 1);
  assert.equal(GameSaveSerializer.deserialize(disk).saves[0].records.fullGameCompletions, 0);
});

test("切槽回滚不启动旧槽异步离线补算", async t => {
  const now = Date.now();
  const makePlayer = (id, lastUpdate) => ({
    id, antimatter: 10, version: migrations.firstRealityMigration, lastUpdate,
    options: { news: {}, notation: "test", notationDigits: { comma: 3, notation: 6 }, offlineProgress: true, updateRate: 73 },
    speedrun: { offlineTimeUsed: 0 }, celestials: { enslaved: {} }
  });
  const original = makePlayer("A", now - 60000);
  const target = makePlayer("B", now);
  let simulated = [];
  let restarts = 0;
  Object.assign(globalThis, {
    player: original, GameSaveSerializer, Player: { defaultStart: {} },
    ui: { view: {}, $viewModel: { modal: {} } }, GlyphSelection: { active: false },
    GameEnd: { endState: 0, removeAdditionalEnd: false }, END_STATE_MARKERS,
    GameIntervals: { restart() { restarts++; }, save: { restart() {} } },
    GameUI: { update() {}, notify: { error() {}, info() {} } }, AlchemyResources: { all: [] },
    localStorage: { setItem() {} },
    ECTimeStudyState: { invalidateCachedRequirements() {} }, recalculateAllGlyphs() {}, checkPerkValidity() {},
    V: { updateTotalRunUnlocks() {} }, Enslaved: {}, Theme: { currentName: () => "test", set() {} },
    Glyphs: {}, Notations: { find: () => ({ setAsCurrent() {} }) },
    EventHub: { dispatch() {} }, GAME_EVENT: {}, AutomatorBackend: { initializeFromSave() {} },
    Lazy: { invalidateAll() {} }, Speedrun: { isPausedAtStart: () => false },
    Achievement: () => ({ tryUnlock() {} }),
    Tabs: { findRestorableTab() {} }, Tab: { dimensions: { show() {} } },
    Modal: { hideAll() {} }, Cloud: { resetTempState() {} }, Achievements: { updateSteamStatus() {} },
    simulateTime() {
      simulated.push(player.id);
      setImmediate(() => { player.id += "-离线补算"; });
    }
  });
  t.mock.method(migrations, "patchPreReality", value => value);
  t.mock.method(migrations, "patchPostReality", value => value);
  t.mock.method(GameStorage, "loadBackupTimes", () => {});
  t.mock.method(GameStorage, "backupOfflineSlots", () => {});
  GameStorage.offlineEnabled = undefined;
  GameStorage.currentSlot = 0;
  GameStorage.saves = { 0: original, 1: target };

  // 对照：生产加载超过 50 秒的旧槽会安排延后工作，随后切换全局玩家可被污染。
  GameStorage.loadPlayerObject(original);
  globalThis.player = target;
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(simulated, ["A"]);
  assert.equal(target.id, "B-离线补算");

  target.id = "B";
  simulated = [];
  GameStorage.saves = { 0: makePlayer("半成品", now), 1: target };
  globalThis.player = GameStorage.saves[0];
  GameStorage.carryoverResetSnapshot = GameSaveSerializer.serialize(original);
  GameStorage.carryoverResetBlocked = true;
  GameStorage.loadSlot(1);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(simulated, []);
  assert.equal(player.id, "B");
  assert.equal(GameStorage.saves[0].id, "A");
  assert.equal(GameStorage.currentSlot, 1);
  assert.equal(GameStorage.carryoverResetBlocked, false);

  // 目标槽自身的离线补算仍按原有流程启动。
  simulated = [];
  const offlineTarget = makePlayer("B", now - 60000);
  GameStorage.currentSlot = 0;
  GameStorage.saves = { 0: makePlayer("半成品", now), 1: offlineTarget };
  globalThis.player = GameStorage.saves[0];
  GameStorage.carryoverResetSnapshot = GameSaveSerializer.serialize(original);
  GameStorage.carryoverResetBlocked = true;
  GameStorage.loadSlot(1);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(simulated, ["B"]);
  assert.equal(player.id, "B-离线补算");
  assert.equal(GameStorage.saves[0].id, "A");

  // 磁盘落后于内存时，生产加载入口须原地恢复快照，且不启动旧档补算。
  simulated = [];
  const unsaved = makePlayer("A", now - 60000);
  unsaved.options.updateRate = 137;
  unsaved.achievementBits = [188];
  unsaved.isGameEnd = true;
  GameStorage.currentSlot = 0;
  GameStorage.saves = { 0: unsaved };
  globalThis.player = unsaved;
  GameStorage.carryoverResetBlocked = false;
  globalThis.GameEnd = GameEnd;
  GameEnd.removeAdditionalEnd = false;
  globalThis.GameEnd.additionalEnd = 13;
  globalThis.GameEnd.creditsClosed = true;
  globalThis.GameEnd.creditsEverClosed = true;
  globalThis.GlyphAppearanceHandler = { chosenFromModal: "旧选择" };
  const olderDisk = GameSaveSerializer.serialize({ current: 0, saves: { 0: makePlayer("A", now) } });
  let disk = olderDisk;
  localStorage.setItem = (_, value) => { disk = value; };
  Enslaved.nextTickDiff = 73;
  const restartsBeforeRollback = restarts;
  assert.equal(GameStorage.commitCarryoverReset(() => {
    globalThis.GameEnd.creditsClosed = false;
    globalThis.GameEnd.creditsEverClosed = false;
    GlyphAppearanceHandler.chosenFromModal = null;
    player = makePlayer("半成品", now);
    GameStorage.saves[0] = player;
    throw new Error("恢复中断");
  }), false);
  assert.deepEqual(player.achievementBits, [188]);
  assert.equal(GameStorage.saves[0], player);
  assert.equal(globalThis.GameEnd.additionalEnd, 13);
  assert.equal(globalThis.GameEnd.creditsClosed, true);
  assert.equal(globalThis.GameEnd.creditsEverClosed, true);
  assert.equal(GlyphAppearanceHandler.chosenFromModal, "旧选择");
  assert.equal(GameStorage.carryoverResetBlocked, false);
  assert.ok(restarts > restartsBeforeRollback);
  assert.equal(Enslaved.nextTickDiff, 137);
  assert.equal(disk, olderDisk);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(simulated, []);
  assert.ok(GameEnd.endState >= END_STATE_MARKERS.SAVE_DISABLED);
  GameStorage.save(true);
  assert.equal(disk, olderDisk);

  // 导入入口先恢复事务；恢复的同步收尾失败时，不能替换玩家或报告导入成功。
  globalThis.GameEnd = { endState: 0, removeAdditionalEnd: false };
  const pending = makePlayer("待恢复", now - 60000);
  const imported = makePlayer("导入", now);
  GameStorage.saves = { 0: makePlayer("半成品", now) };
  player = GameStorage.saves[0];
  GameStorage.carryoverResetSnapshot = GameSaveSerializer.serialize(pending);
  GameStorage.carryoverResetEndState = undefined;
  GameStorage.carryoverResetBlocked = true;
  let errors = 0;
  let successes = 0;
  GameUI.notify.error = () => { errors++; };
  GameUI.notify.info = () => { successes++; };
  GameUI.update = () => { throw new Error("同步恢复失败"); };
  let secretChecks = 0;
  globalThis.tryImportSecret = () => { secretChecks++; return false; };
  Theme.tryUnlock = () => false;
  const encodedImport = GameSaveSerializer.serialize(imported);
  GameStorage.import(encodedImport);
  assert.equal(errors, 1);
  assert.equal(successes, 0);
  assert.equal(secretChecks, 0);
  assert.equal(player.id, "待恢复");
  assert.equal(GameStorage.carryoverResetBlocked, true);
  assert.ok(GameStorage.carryoverResetSnapshot);
  assert.equal(disk, olderDisk);
  GameStorage.save(true);
  assert.equal(disk, olderDisk);
  let hidden = false;
  Modal.hide = () => { hidden = true; };
  BackupEntry.methods.load.call({ save: imported, slotData: { id: 1 } });
  assert.equal(hidden, false);
  assert.equal(successes, 0);
  assert.equal(GameStorage.carryoverResetBlocked, true);
  assert.equal(disk, olderDisk);
  GameStorage.overwriteSlot(0, imported);
  assert.equal(GameStorage.saves[0].id, "待恢复");
  assert.equal(GameStorage.carryoverResetBlocked, true);

  // 同步恢复成功后，真实导入入口可以加载并序列化新档，不安排旧档离线任务。
  GameUI.update = () => {};
  Modal.message = { show() { throw new Error("导入被错误拒绝"); } };
  globalThis.Quote = { clearAll() {} };
  AutomatorBackend.clearEditor = () => {};
  GlyphAppearanceHandler.clearInvalidCosmetics = () => {};
  Tab.options = { subtabs: [{ show() {} }] };
  t.mock.method(GameStorage, "resetBackupTimer", () => {});
  simulated = [];
  const beforeRecoveryRestarts = restarts;
  GameStorage.import(encodedImport);
  assert.equal(GameStorage.carryoverResetBlocked, false);
  assert.equal(player.id, "导入");
  assert.equal(GameSaveSerializer.deserialize(disk).saves[0].id, "导入");
  assert.equal(successes, 1);
  assert.ok(restarts > beforeRecoveryRestarts);
  assert.equal(Enslaved.nextTickDiff, 73);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(simulated, []);

  // 工具入口使用真实单份备份与导入通道；回滚失败不能覆盖备份或报告成功。
  const backupValues = new Map();
  globalThis.window = { localStorage: {
    getItem(key) { return backupValues.get(key) ?? null; },
    setItem(key, value) { backupValues.set(key, value); }
  } };
  globalThis.GameStorage = GameStorage;
  Player.defaultStart.version = migrations.firstRealityMigration;
  const { OrekiSaveTool } = await import("../../src/core/oreki-tools.js");
  const backupText = JSON.stringify({ data: encodedImport, reason: "原备份", date: now });
  window.localStorage.setItem(OrekiSaveTool.backupKey, backupText);
  GameStorage.carryoverResetSnapshot = GameSaveSerializer.serialize(pending);
  GameStorage.carryoverResetBlocked = true;
  GameUI.update = () => { throw new Error("同步恢复失败"); };
  assert.equal((await OrekiSaveTool.restoreBackup()).ok, false);
  assert.equal(OrekiSaveTool.importText(encodedImport).ok, false);
  assert.equal(OrekiSaveTool.resetWithBackup().ok, false);
  assert.equal(window.localStorage.getItem(OrekiSaveTool.backupKey), backupText);
  assert.equal(GameStorage.carryoverResetBlocked, true);
  assert.equal(GameSaveSerializer.deserialize(disk).saves[0].id, "导入");

  GameUI.update = () => {};
  assert.equal((await OrekiSaveTool.restoreBackup()).ok, true);
  assert.equal(GameStorage.carryoverResetBlocked, false);
  assert.equal(GameSaveSerializer.deserialize(disk).saves[0].id, "导入");
  const savedBeforeRestore = JSON.parse(window.localStorage.getItem(OrekiSaveTool.backupKey));
  assert.equal(GameSaveSerializer.deserialize(savedBeforeRestore.data).id, "待恢复");
  assert.equal(OrekiSaveTool.importText(encodedImport).ok, true);
  assert.equal(GameSaveSerializer.deserialize(disk).saves[0].id, "导入");
  // 已载入但未落盘也必须完成各项收尾，且不能提示成功。
  const diskBeforeOfflineImport = disk;
  const pendingEncoded = GameSaveSerializer.serialize(makePlayer("待保存导入", now));
  const writeBeforePending = localStorage.setItem;
  let pendingWrites = 0;
  localStorage.setItem = (...args) => { writeBeforePending(...args); pendingWrites++; };
  const cleanup = { cloud: 0, backup: 0, tab: 0, achievements: 0 };
  Cloud.resetTempState = () => { cleanup.cloud++; };
  GameStorage.resetBackupTimer = () => { cleanup.backup++; };
  Tab.options.subtabs[0].show = () => { cleanup.tab++; };
  let resolveSteam, rejectSteam;
  Achievements.updateSteamStatus = () => {
    cleanup.achievements++;
    return new Promise((resolve, reject) => { resolveSteam = resolve; rejectSteam = reject; });
  };
  const successesBeforePending = successes;
  ui.$viewModel.modal.progressBar = {};
  const pendingImport = OrekiSaveTool.importText(pendingEncoded);
  assert.equal(pendingImport.ok, false);
  assert.match(pendingImport.message, /载入内存但尚未写入/);
  assert.match(pendingImport.message, /保存成功前不要刷新或关闭页面/);
  assert.deepEqual(cleanup, { cloud: 1, backup: 1, tab: 1, achievements: 0 });
  assert.equal(successes, successesBeforePending);
  assert.equal(disk, diskBeforeOfflineImport);
  assert.equal(pendingWrites, 0);
  assert.equal(GameStorage.save(true), false);

  // 使用生产保存定时器和受控回调：门禁期间不写，解除后下一次回调才写入。
  const previousIntervals = globalThis.GameIntervals;
  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  let timerCallback;
  globalThis.setInterval = callback => { timerCallback = callback; return 1; };
  globalThis.clearInterval = () => {};
  globalThis.setTimeout = callback => { timerCallback = callback; return 2; };
  globalThis.clearTimeout = () => {};
  globalThis.GameIntervals = RealGameIntervals;
  player.options.autosaveInterval = 30000;
  try {
    RealGameIntervals.save.start();
    timerCallback();
    assert.equal(disk, diskBeforeOfflineImport);
    assert.equal(pendingWrites, 0);
    ui.$viewModel.modal.progressBar = undefined;
    const countPendingWrites = localStorage.setItem;
    localStorage.setItem = () => { throw new Error("storage unavailable"); };
    assert.throws(() => timerCallback(), /storage unavailable/);
    assert.equal(cleanup.achievements, 0);
    localStorage.setItem = countPendingWrites;
    timerCallback();
    assert.equal(pendingWrites, 1);
    assert.notEqual(disk, diskBeforeOfflineImport);
    assert.equal(GameSaveSerializer.deserialize(disk).saves[0].id, "待保存导入");
    assert.equal(cleanup.achievements, 1);
    timerCallback();
    assert.equal(cleanup.achievements, 1);
    rejectSteam(new Error("Steam unavailable"));
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(GameStorage.pendingImportSteamSync);
    timerCallback();
    assert.equal(cleanup.achievements, 2);
    resolveSteam();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(GameStorage.pendingImportSteamSync, undefined);
  } finally {
    localStorage.setItem = writeBeforePending;
    RealGameIntervals.save.stop();
    globalThis.GameIntervals = previousIntervals;
    globalThis.setInterval = originalSetInterval;
    globalThis.clearInterval = originalClearInterval;
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
  }

  Achievements.updateSteamStatus = () => { cleanup.achievements++; };
  // 片尾门禁和写盘异常也要收尾，保留旧磁盘且不得提示成功。
  const savedEnd = globalThis.GameEnd;
  const savedSetItem = localStorage.setItem;
  const diskBeforeFailure = disk;
  globalThis.GameEnd = { endState: END_STATE_MARKERS.SAVE_DISABLED, removeAdditionalEnd: false };
  assert.equal(GameStorage.import(encodedImport), false);
  assert.equal(disk, diskBeforeFailure);
  globalThis.GameEnd = savedEnd;
  localStorage.setItem = () => { throw new Error("storage unavailable"); };
  try {
    assert.equal(GameStorage.import(encodedImport), false);
    assert.equal(disk, diskBeforeFailure);
  } finally {
    localStorage.setItem = savedSetItem;
  }
  assert.deepEqual(cleanup, { cloud: 3, backup: 3, tab: 3, achievements: 2 });
  assert.equal(successes, successesBeforePending);

  // 已写入的导入仍会同步 Steam 成就。
  assert.equal(GameStorage.import(encodedImport), true);
  assert.equal(GameSaveSerializer.deserialize(disk).saves[0].id, "导入");
  assert.deepEqual(cleanup, { cloud: 4, backup: 4, tab: 4, achievements: 3 });

  // 待同步的导入被另一玩家替换后，不能在该玩家保存时同步旧导入。
  ui.$viewModel.modal.progressBar = {};
  assert.equal(GameStorage.import(pendingEncoded), false);
  assert.equal(cleanup.achievements, 3);
  GameStorage.loadPlayerObject(makePlayer("另一玩家", now));
  ui.$viewModel.modal.progressBar = undefined;
  assert.equal(GameStorage.save(true), true);
  assert.equal(GameSaveSerializer.deserialize(disk).saves[0].id, "另一玩家");
  assert.equal(cleanup.achievements, 3);

  // 旧请求完成不得清除换档后新导入的待同步记录。
  let resolveOld;
  Achievements.updateSteamStatus = () => new Promise(resolve => { resolveOld = resolve; });
  ui.$viewModel.modal.progressBar = {};
  assert.equal(GameStorage.import(pendingEncoded), false);
  ui.$viewModel.modal.progressBar = undefined;
  assert.equal(GameStorage.save(true), true);
  ui.$viewModel.modal.progressBar = {};
  assert.equal(GameStorage.import(encodedImport), false);
  const newerPending = GameStorage.pendingImportSteamSync;
  resolveOld();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(GameStorage.pendingImportSteamSync, newerPending);
  ui.$viewModel.modal.progressBar = undefined;
  GameStorage.loadPlayerObject(makePlayer("另一玩家", now));

  // 首次写盘成功也可重试；批次部分失败时不能重发仍在途的请求。
  let rejectFirst, resolveSecond;
  const first = new Promise((resolve, reject) => { rejectFirst = reject; });
  const second = new Promise(resolve => { resolveSecond = resolve; });
  const previousGlobals = {
    Achievements: globalThis.Achievements, GameDatabase: globalThis.GameDatabase,
    mapGameData: globalThis.mapGameData, Lazy: globalThis.Lazy,
    EventHub: globalThis.EventHub, GAME_EVENT: globalThis.GAME_EVENT
  };
  globalThis.GameDatabase = { achievements: { normal: [] } };
  globalThis.mapGameData = () => ({ compact: () => [] });
  globalThis.Lazy = class { constructor() {} static invalidateAll() {} };
  globalThis.EventHub = { logic: { on() {} }, dispatch() {} };
  globalThis.GAME_EVENT = { PERK_BOUGHT: "perk" };
  const { Achievements: realAchievements } = await import("../../src/core/achievements/normal-achievement.js");
  const { SteamRuntime } = await import("../../src/steam/steam-runtime.js");
  realAchievements.all = [{ id: 11, isUnlocked: true }, { id: 12, isUnlocked: true }];
  globalThis.Achievements = realAchievements;
  const calls = [];
  t.mock.method(SteamRuntime, "activateAchievement", id => {
    calls.push(id);
    if (calls.length > 2) return Promise.resolve();
    return id === 11 ? first : second;
  });
  try {
    assert.equal(GameStorage.import(encodedImport), true);
    assert.equal(GameSaveSerializer.deserialize(disk).saves[0].id, "导入");
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls, [11, 12]);
    rejectFirst(new Error("Steam unavailable"));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(GameStorage.save(true), true);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls, [11, 12]);
    resolveSecond();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(GameStorage.save(true), true);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls, [11, 12, 11]);
    assert.equal(GameStorage.pendingImportSteamSync, undefined);
  } finally {
    Object.assign(globalThis, previousGlobals);
  }

  const importSave = GameStorage.import;
  try {
    GameStorage.import = () => false;
    assert.equal(OrekiSaveTool.importText(encodedImport).ok, false);
    assert.equal((await OrekiSaveTool.restoreBackup()).ok, false);
  } finally {
    GameStorage.import = importSave;
  }
  const lastBackup = window.localStorage.getItem(OrekiSaveTool.backupKey);
  window.localStorage.setItem = () => { throw new Error("备份空间不足"); };
  assert.equal((await OrekiSaveTool.restoreBackup()).ok, false);
  assert.equal(window.localStorage.getItem(OrekiSaveTool.backupKey), lastBackup);
});


test("恢复快照在设备确认前保留还原源与原玩家快照", async t => {
  const globals = { window: globalThis.window, player: globalThis.player, GameStorage: globalThis.GameStorage,
    GameSaveSerializer: globalThis.GameSaveSerializer };
  t.after(() => Object.assign(globalThis, globals));
  const data = new Map();
  const storage = {
    getItem(key) { return data.get(key) ?? null; },
    setItem(key, value) { data.set(key, value); },
  };
  globalThis.window = { localStorage: storage };
  globalThis.player = { id: "还原前玩家" };
  globalThis.GameSaveSerializer = { serialize: JSON.stringify };
  const { OrekiSaveTool } = await import("../../src/core/oreki-tools.js");
  const key = OrekiSaveTool.backupKey;
  const source = JSON.stringify({ id: "备份中的玩家" });
  storage.setItem(key, JSON.stringify({ date: 1, data: source, reason: "manual" }));
  let resolveWrite, rejectWrite;
  const storageApi = {
    currentSlot: 0,
    lastImportError: "存档导入被拒绝",
    recoverCarryoverBeforeLoad: () => true,
    import: () => false,
  };
  globalThis.GameStorage = storageApi;
  assert.equal((await OrekiSaveTool.restoreBackup()).ok, false);
  assert.equal(JSON.parse(storage.getItem(key)).data, source);

  storageApi.clientSaveJournal = {};
  storageApi.import = encoded => {
    globalThis.player = JSON.parse(encoded);
    storageApi.clientSaveCommit = new Promise((resolve, reject) => {
      resolveWrite = resolve;
      rejectWrite = reject;
    });
    return true;
  };
  const failed = OrekiSaveTool.restoreBackup();
  assert.equal(JSON.parse(storage.getItem(key)).data, source);
  assert.equal((await OrekiSaveTool.restoreBackup()).ok, false, "同一事务仍在写盘时不能再次还原");
  rejectWrite(new Error("设备拒绝写入"));
  assert.equal((await failed).ok, false);
  assert.equal(JSON.parse(storage.getItem(key)).data, source);
  const retry = OrekiSaveTool.restoreBackup();
  assert.equal(JSON.parse(storage.getItem(key)).data, source);
  resolveWrite();
  assert.equal((await retry).ok, true);
  const undo = JSON.parse(storage.getItem(key));
  assert.deepEqual(JSON.parse(undo.data), { id: "还原前玩家" });
  assert.equal(undo.reason, "before-restore");
});

test("重置界面仅在事务成功时报告成功", async t => {
  const { OrekiSaveTool } = await import("../../src/core/oreki-tools.js");
  const { default: Modal } = await import("../../src/components/modals/OrekiSaveModal.js");
  let status, infos = 0, errors = 0, actualBackup = "旧快照";
  globalThis.GameUI = { notify: { info() { infos++; }, error() { errors++; } } };
  t.mock.method(OrekiSaveTool, "getInfo", () => ({}));
  t.mock.method(OrekiSaveTool, "getBackupInfo", () => actualBackup);
  const state = {
    resetArmed: true, resetTimer: 0, backupInfo: actualBackup,
    setStatus(message, kind) { status = { message, kind }; },
    refresh: Modal.methods.refresh
  };
  const reset = t.mock.method(OrekiSaveTool, "resetWithBackup", () => {
    actualBackup = "重置前新快照";
    return { ok: false, message: "新游戏存档失败" };
  });
  Modal.methods.armReset.call(state);
  assert.deepEqual(status, { message: "新游戏存档失败", kind: "bad" });
  assert.equal(infos, 0); assert.equal(errors, 1);
  assert.equal(state.backupInfo, "重置前新快照");
  reset.mock.mockImplementation(() => ({ ok: true }));
  state.resetArmed = true;
  Modal.methods.armReset.call(state);
  assert.equal(status.kind, "ok"); assert.equal(infos, 1);

  // 导入或恢复后，界面须回读实际快照，而非假定结果。
  t.mock.method(OrekiSaveTool, "restoreBackup", () => {
    actualBackup = "原备份仍在";
    return { ok: false, message: "还原未落盘" };
  });
  await Modal.methods.doRestore.call(state);
  assert.equal(state.backupInfo, "原备份仍在");
  assert.deepEqual(status, { message: "还原未落盘", kind: "bad" });
  state.canImport = true;
  state.importText = "待导入存档";
  t.mock.method(OrekiSaveTool, "importText", () => {
    actualBackup = "导入前新快照";
    return { ok: false, message: "已载入但未落盘" };
  });
  Modal.methods.doImport.call(state);
  assert.equal(state.backupInfo, "导入前新快照");
  assert.deepEqual(status, { message: "已载入但未落盘", kind: "bad" });
  assert.equal(state.importText, "待导入存档");
});

test("Steam 批量同步等待全部请求结束后才允许重试", async () => {
  let rejectFirst, resolveSecond, finished = false;
  const first = new Promise((resolve, reject) => { rejectFirst = reject; });
  const second = new Promise(resolve => { resolveSecond = resolve; });
  const result = waitForSteamAchievements([first, second]);
  result.catch(() => { finished = true; });
  rejectFirst(new Error("Steam unavailable"));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(finished, false);
  resolveSecond();
  await assert.rejects(result, /Steam unavailable/);
  assert.equal(finished, true);
});

test("原版膨胀复兴只免除其法定挑战前置，保留研究和花费", () => {
  const automationSource = readFileSync(new URL("../../src/core/oreki-dilation-automation.js", import.meta.url), "utf8")
    .replace(/^import .*;\r?$/gm, "").replace(/^export const OrekiDilationAutomation/m, "const OrekiDilationAutomation");
  const studySource = readFileSync(
    new URL("../../src/core/secret-formula/eternity/time-studies/dilation-time-studies.js", import.meta.url), "utf8"
  ).replace(/^export const dilationTimeStudies/m, "const dilationTimeStudies");
  const sandbox = {
    stage: { perk: false, prerequisites: false, budget: 4999, paid: 0, bought: false },
    Date: { now: () => 10000 },
    Decimal,
    OREKI_V_UNLOCK_REALITIES: 60,
    player: { auto: { autobuyersOn: true } },
    Pelle: { isDoomed: false },
    ImaginaryUpgrade: () => ({ isBought: false }),
    VUnlocks: { vAchievementUnlock: { isUnlocked: false } },
    Laitela: { isUnlocked: false },
    Ra: { unlocks: { autoUnlockDilation: { canBeApplied: false } } },
    EternityChallenge: () => ({ isFullyCompleted: false }),
    OrekiEternityAutomation: { buyTimeStudies() {} },
  };
  const automation = vm.runInNewContext(`${studySource}\n${automationSource}\n` + `
    const Perk = { bypassECDilation: { get canBeApplied() { return stage.perk; } } };
    const Currency = { realities: { value: 10 }, timeTheorems: { max: new Decimal(12900) } };
    const PlayerProgress = { dilationUnlocked: () => stage.bought };
    const TimeStudy = () => ({ isBought: stage.prerequisites, purchase: () => false });
    TimeStudy.dilation = { totalTimeTheoremRequirement: 12900 };
    const data = dilationTimeStudies[0];
    const study = {
      get isBought() { return stage.bought; },
      get canBeBought() { return data.requirement() && stage.budget >= data.cost; },
      purchase() {
        if (!this.canBeBought) return false;
        stage.paid += data.cost;
        stage.budget -= data.cost;
        stage.bought = true;
        return true;
      },
    };
    const DilationTimeStudyState = { studies: [null, study] };
    OrekiDilationAutomation;
  `, sandbox);

  const run = () => {
    automation._lastDriveMs = 0;
    return automation.tick();
  };
  sandbox.stage.prerequisites = true;
  sandbox.stage.budget = 5000;
  assert.equal(run(), null);
  assert.equal(sandbox.stage.paid, 0);
  sandbox.stage.perk = true;
  assert.equal(automation.ecDepthNeeded, false);
  sandbox.stage.prerequisites = false;
  assert.equal(run(), null);
  sandbox.stage.prerequisites = true;
  sandbox.stage.budget = 4999;
  assert.equal(run(), null);
  assert.equal(sandbox.stage.paid, 0);
  sandbox.stage.budget = 5000;
  assert.equal(run()?.ds1, true);
  assert.deepEqual(sandbox.stage, { perk: true, prerequisites: true, budget: 0, paid: 5000, bought: true });
});

test("按阶段优先进入已满足条件的 EC10", () => {
  const source = readFileSync(new URL("../../src/core/oreki-eternity-automation.js", import.meta.url), "utf8")
    .replace(/^import .*;\r?$/gm, "").replace(/^export const OrekiEternityAutomation/m, "const OrekiEternityAutomation");

  const tryChallenges = overrides => {
    const state = {
      current: 0, unlocked: 0, completed7: 0, completed10: 0, eligible10: true, perk: true,
      afterReality: true, dilation: false, balance: 600, allowStart: true, ...overrides,
    };
    const actions = [];
    const challenges = id => ({
      get isUnlocked() { return state.unlocked === id; },
      completions: ({ 7: state.completed7, 10: state.completed10 })[id] ?? 0,
      maxCompletions: 5,
      start(auto) {
        assert.equal(auto, true);
        actions.push(["进入", id]);
        state.current = id;
        return true;
      },
    });
    Object.defineProperty(challenges, "isRunning", { get: () => state.current !== 0 });
    const TimeStudy = () => ({ isBought: true });
    TimeStudy.eternityChallenge = id => ({
      get isBought() { return state.unlocked === id; },
      get canBeBought() {
        return state.unlocked === 0 && state.balance >= (id === 10 ? 550 : 100) &&
          (id === 4 || (id === 10 && state.eligible10));
      },
      purchase() {
        if (!this.canBeBought) return false;
        state.balance -= id === 10 ? 550 : 100;
        state.unlocked = id;
        actions.push(["购买", id]);
        return true;
      },
    });
    const automation = vm.runInNewContext(`${source}\nOrekiEternityAutomation;`, {
      player: { challenge: { eternity: state } },
      TimeStudy,
      EternityChallenge: challenges,
      PlayerProgress: { realityUnlocked: () => state.afterReality, dilationUnlocked: () => state.dilation },
      Perk: { bypassECDilation: { canBeApplied: state.perk } },
    });
    automation.realEternityAllowed = () => state.allowStart;
    return { ok: automation.buyEcStudiesAndStart(), state, actions };
  };

  const preferred = tryChallenges();
  assert.equal(preferred.ok, true);
  assert.deepEqual(preferred.actions, [["购买", 10], ["进入", 10]]);
  assert.equal(preferred.state.balance, 50);
  assert.equal(preferred.state.completed10, 0);

  for (const state of [
    { eligible10: false }, { perk: false }, { afterReality: false },
    { dilation: true }, { completed10: 1 }, { balance: 549 },
  ]) {
    const fallback = tryChallenges(state);
    assert.deepEqual(fallback.actions, [["购买", 4], ["进入", 4]], JSON.stringify(state));
  }

  const beforeReality = { afterReality: false, completed7: 1, perk: false };
  const earlyEc10 = tryChallenges(beforeReality);
  assert.deepEqual(earlyEc10.actions, [["购买", 10], ["进入", 10]]);
  assert.equal(earlyEc10.state.completed10, 0);
  for (const unavailable of [{ completed7: 2 }, { eligible10: false }, { completed10: 1 }, { balance: 549 }]) {
    assert.deepEqual(tryChallenges({ ...beforeReality, ...unavailable }).actions, [["购买", 4], ["进入", 4]]);
  }
  assert.deepEqual(tryChallenges({ ...beforeReality, current: 7, unlocked: 7 }).actions, []);
  assert.deepEqual(tryChallenges({ ...beforeReality, unlocked: 7 }).actions, [["进入", 7]]);

  const running = tryChallenges({ current: 4, unlocked: 4 });
  assert.deepEqual(running.actions, []);
  const alreadyUnlocked = tryChallenges({ unlocked: 4 });
  assert.deepEqual(alreadyUnlocked.actions, [["进入", 4]]);
  const closed = tryChallenges({ allowStart: false });
  assert.equal(closed.ok, false);
  assert.deepEqual(closed.actions, [["购买", 10]]);
});
