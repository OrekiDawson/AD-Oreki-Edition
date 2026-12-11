import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../../src/core/reality.js", import.meta.url), "utf8");
const eventHubSource = readFileSync(new URL("../../src/core/event-hub.js", import.meta.url), "utf8");
const production = [
  source.slice(source.indexOf("function processAutoGlyph"), source.indexOf("export function getRealityProps")),
  source.slice(source.indexOf("export function beginProcessReality"), source.indexOf("export function finishProcessReality"))
    .replace(/^export /, ""),
].join("\n");

function setup() {
  const events = [];
  const retained = [];
  const raritySacrifice = { time: 0 };
  let savedSeed = 7;
  let complete;
  const rng = {
    seed: savedSeed,
    finalize() { savedSeed = this.seed; },
  };
  const sandbox = {
    GameUI: { dispatch() {} },
    GlyphGenerator: { getRNG: () => rng },
    finishProcessReality: () => events.push("reset"),
    gainedGlyphLevel: () => 25,
    GlyphSelection: {
      choiceCount: 1,
      generate() { events.push("unused generation"); },
      glyphList(count, level, config) {
        assert.equal(config.rng, rng);
        return [{ id: ++rng.seed, level, type: "time" }];
      },
    },
    EffarigUnlock: { glyphFilter: { isUnlocked: true } },
    AutoGlyphProcessor: { pick: glyphs => glyphs[0], wouldKeep: () => true },
    GlyphSacrificeHandler: { glyphSacrificeGain: () => 12 },
    AUTO_GLYPH_SCORE: { LOWEST_SACRIFICE: 1 },
    GameCache: { glyphInventorySpace: { value: 12 } },
    Glyphs: {
      addToInventory(glyph) { retained.push(glyph.id); },
      processSortingAfterReality() { events.push("sort"); },
    },
    player: { reality: { glyphs: { sac: raritySacrifice } } },
    generatedTypes: ["time"],
    GameIntervals: { stop: () => events.push("stop"), start: () => events.push("start") },
    ui: { $viewModel: { modal: {} } },
    Async: {
      run(generate, amount, options) {
        options.progress.maxIter = amount;
        options.progress.remaining = amount;
        options.asyncEntry(0);
        const [fast, skip] = sandbox.ui.$viewModel.modal.progressBar.buttons;
        fast.click();
        generate();
        options.progress.remaining--;
        skip.click();
        assert.equal(options.progress.remaining, 0);
        complete = () => {
          options.asyncExit();
          options.then();
        };
      },
    },
    normalDistribution() { throw new Error("取消快速模式后不应发放推算收益"); },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(eventHubSource, sandbox);
  vm.runInContext(production, sandbox);
  return {
    begin: sandbox.beginProcessReality, events, retained, raritySacrifice,
    savedSeed: () => savedSeed,
    complete: () => complete(),
    switchSave: () => {
      sandbox.player = { reality: { glyphs: { sac: { time: 34 } } } };
      sandbox.EventHub.dispatch(sandbox.GAME_EVENT.GAME_LOAD);
    },
    progressBar: () => sandbox.ui.$viewModel.modal.progressBar,
  };
}

test("短批符文筛选使用并提交实际消费的随机序列", () => {
  const game = setup();
  game.begin({ simulatedRealities: 2, alreadyGotGlyph: false, gainedGlyphLevel: 25 });
  assert.deepEqual(game.events, ["reset", "sort"]);
  assert.deepEqual(game.retained, [8, 9, 10]);
  assert.equal(game.savedSeed(), 10);
});

test("跳过长批快速符文时取消待发收益并在最后整理", () => {
  const game = setup();
  game.begin({ simulatedRealities: 20000, alreadyGotGlyph: false, gainedGlyphLevel: 25 });
  assert.deepEqual(game.events, ["reset", "stop"]);
  game.complete();
  assert.deepEqual(game.events, ["reset", "stop", "start", "sort"]);
  assert.deepEqual(game.retained, []);
  assert.equal(game.raritySacrifice.time, 0);
  assert.equal(game.savedSeed(), 8);
});

test("存档更换后不会提交前一个槽的待处理随机状态和排序", () => {
  const game = setup();
  game.begin({ simulatedRealities: 20000, alreadyGotGlyph: false, gainedGlyphLevel: 25 });
  game.switchSave();
  assert.equal(game.progressBar(), undefined);
  game.complete();
  assert.deepEqual(game.events, ["reset", "stop"]);
  assert.equal(game.savedSeed(), 7);
});
