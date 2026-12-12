import { test, expect } from "@playwright/test";

test("休眠恢复只结算一次真实时间收益和备份计时", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.clock.setFixedTime(new Date("2026-01-01T12:00:00Z"));
  const result = await page.evaluate(() => new Promise(resolve => {
    GameIntervals.stop();
    GameSpeed.set(16);
    player.options.hibernationCatchup = true;
    player.options.offlineTicks = 10;
    GameStorage.ignoreBackupTimer = false;
    const backupBefore = player.backupTimer;
    let darkMatterMs = 0;
    let memoryMs = 0;
    const darkTick = DarkMatterDimensions.tick.bind(DarkMatterDimensions);
    const memoryTick = Ra.memoryTick.bind(Ra);
    DarkMatterDimensions.tick = elapsed => {
      darkMatterMs += elapsed;
      return darkTick(elapsed);
    };
    Ra.memoryTick = (elapsed, ...args) => {
      memoryMs += elapsed;
      return memoryTick(elapsed, ...args);
    };
    const postLoad = GameStorage.postLoadStuff.bind(GameStorage);
    GameStorage.postLoadStuff = () => {
      postLoad();
      GameIntervals.stop();
      resolve({ darkMatterMs, memoryMs, backupDelta: player.backupTimer - backupBefore });
    };
    player.lastUpdate = Date.now() - 65000;
    gameLoop();
  }));
  expect(result.backupDelta).toBeCloseTo(65000, 7);
  expect(result.darkMatterMs).toBeCloseTo(result.backupDelta * 4, 4);
  expect(result.memoryMs).toBeCloseTo(result.backupDelta * 4, 4);
});

test("离线黑洞估算、微步切分与实际相位推进采用同一时间轴", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    GameSpeed.set(16);
    player.blackHole[0].unlocked = true;
    player.blackHole[0].phase = BlackHole(1).interval - 10;
    player.blackHolePause = false;
    const projected = [];
    const remaining = [];
    let advancedPhaseMs = 0;
    const estimate = BlackHoles.calculateGameTimeFromRealTime.bind(BlackHoles);
    BlackHoles.calculateGameTimeFromRealTime = (...args) => {
      projected.push(args[0]);
      return estimate(...args);
    };
    const split = BlackHoles.calculateOfflineTick.bind(BlackHoles);
    BlackHoles.calculateOfflineTick = (...args) => {
      remaining.push(args[0]);
      return split(...args);
    };
    const advance = BlackHoles.updatePhases.bind(BlackHoles);
    BlackHoles.updatePhases = phaseMs => {
      advancedPhaseMs += phaseMs;
      return advance(phaseMs);
    };
    simulateTime(10, false, true);
    GameIntervals.stop();
    return { projectedFirst: projected[0], splitFirst: remaining[0], splits: remaining.length, advancedPhaseMs };
  });
  expect(result.projectedFirst).toBe(40);
  expect(result.splitFirst).toBe(40);
  expect(result.splits).toBe(50);
  expect(result.advancedPhaseMs).toBeCloseTo(40000, 4);
});

test("离线黑洞活跃段保留非黑洞的基础速度倍率", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    player.celestials.pelle.rebuyables.timeSpeedMult = 2;
    player.records.realTimePlayed = 60000;
    player.blackHolePause = false;
    player.blackHole[0].unlocked = true;
    player.blackHole[0].phase = BlackHole(1).interval - 2;
    const base = getGameSpeedupFactor();
    const withBlackHole = getGameSpeedupFactor(undefined, 1);
    const speedups = BlackHoles.calculateSpeedups();
    const gameTime = BlackHoles.calculateGameTimeFromRealTime(4, speedups);
    const [tickSeconds, tickSpeedup] = BlackHoles.calculateOfflineTick(4, 1, 0.0001);
    return { base, withBlackHole, speedups, gameTime, tickSeconds, tickSpeedup };
  });
  expect(result.base).toBeGreaterThan(1);
  expect(result.withBlackHole).toBeGreaterThan(result.base);
  expect(result.speedups[0]).toBeCloseTo(result.base, 8);
  expect(result.speedups[1]).toBeCloseTo(result.withBlackHole, 8);
  expect(result.gameTime).toBeCloseTo(2 * (result.base + result.withBlackHole), 8);
  expect(result.tickSeconds).toBe(4);
  expect(result.tickSpeedup).toBeCloseTo(result.gameTime / 4, 8);
});

test("第二黑洞的启动倒计时不包含达到目标后的冷却", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();

  const samples = await page.evaluate(() => {
    GameIntervals.stop();
    const [first, second] = [BlackHole(1), BlackHole(2)];
    player.blackHole[0].unlocked = true;
    player.blackHole[1].unlocked = true;
    const duration = first.duration;
    const interval = first.interval;
    const partialRemaining = duration / 2;
    const firstState = player.blackHole[0];
    const secondState = player.blackHole[1];
    const setNeeded = required => {
      secondState.active = false;
      secondState.phase = second.interval - required;
      return second.timeToNextStateChange;
    };
    firstState.active = true;
    firstState.phase = partialRemaining;
    const exactPartial = setNeeded(partialRemaining);
    const pastPartial = setNeeded(partialRemaining + 1);
    firstState.active = false;
    firstState.phase = interval - 10;
    const zero = setNeeded(0);
    const exactCycle = setNeeded(duration);
    const twoCycles = setNeeded(duration * 2);
    const partialCycle = setNeeded(duration + 1);
    return {
      actual: [exactPartial, pastPartial, zero, exactCycle, twoCycles, partialCycle],
      expected: [partialRemaining, partialRemaining + interval + 1, 0, 10 + duration,
        10 + 2 * duration + interval, 11 + duration + interval],
    };
  });

  for (const [index, seconds] of samples.actual.entries()) {
    expect(seconds).toBeCloseTo(samples.expected[index], 8);
  }
});
