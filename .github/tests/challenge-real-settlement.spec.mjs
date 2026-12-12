import { test, expect } from "@playwright/test";

test("复兴调度用实际余额购买批量挑战路线的相邻节点", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const 结果 = await page.evaluate(() => {
    GameIntervals.stop();
    player.realities = 1;
    player.auto.autobuyersOn = true;
    Currency.perkPoints.value = 3;
    Perk.firstPerk.purchase();
    Perk.bypassEC5Lock.purchase();
    const 检查点 = GameSaveSerializer.serialize(player);
    GameStorage.loadPlayerObject(GameSaveSerializer.deserialize(检查点), { skipOffline: true });
    GameIntervals.stop();
    const 托管 = OrekiPerkAutomation;
    const 批量节点 = Perk.studyECBulk;
    const 直接购买被阻止 = !批量节点.canBeBought;
    const 选择 = 托管._pickNext();
    const 已购相邻节点 = 托管.buyPerks();
    return {
      直接购买被阻止,
      目标是批量节点: 选择.targetId === 批量节点.id,
      已购相邻节点,
      相邻节点正确: Perk.studyPassive.isBought,
      批量节点仍未购买: !批量节点.isBought,
      余额: Currency.perkPoints.value,
    };
  });
  expect(结果).toEqual({
    直接购买被阻止: true,
    目标是批量节点: true,
    已购相邻节点: true,
    相邻节点正确: true,
    批量节点仍未购买: true,
    余额: 0,
  });
});

test("初始路线先买四步可达的膨胀复兴相邻节点", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const 结果 = await page.evaluate(() => {
    GameIntervals.stop();
    player.realities = 1;
    player.auto.autobuyersOn = true;
    Currency.perkPoints.value = 2;
    Perk.firstPerk.purchase();
    const 检查点 = GameSaveSerializer.serialize(player);
    GameStorage.loadPlayerObject(GameSaveSerializer.deserialize(检查点), { skipOffline: true });
    GameIntervals.stop();
    const 托管 = OrekiPerkAutomation;
    const 距离 = 托管._bfsFromOwned().dist;
    const 目标 = 托管._pickNext();
    const 直接购买被阻止 = !Perk.bypassECDilation.canBeBought;
    const 已购相邻节点 = 托管.buyPerks();
    return {
      直接购买被阻止,
      批量距离: 距离.get(Perk.studyECBulk.id),
      膨胀距离: 距离.get(Perk.bypassECDilation.id),
      选择膨胀: 目标.targetId === Perk.bypassECDilation.id,
      已购相邻节点,
      永恒升级一复兴已购买: Perk.autounlockEU1.isBought,
      膨胀复兴仍未购买: !Perk.bypassECDilation.isBought,
      余额: Currency.perkPoints.value,
    };
  });
  expect(结果).toEqual({
    直接购买被阻止: true,
    批量距离: 5,
    膨胀距离: 4,
    选择膨胀: true,
    已购相邻节点: true,
    永恒升级一复兴已购买: true,
    膨胀复兴仍未购买: true,
    余额: 0,
test("表情记数法的累计星系数等于实际购买量", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const results = await page.evaluate(async () => {
    GameIntervals.stop();
    const { requestGalaxyReset } = await import("/src/core/galaxy.js");
    player.eternities = new Decimal(9);
    player.break = true;
    const buy = (bulk, limit, amount) => {
      AntimatterDimension(Galaxy.requiredTier).amount = new Decimal(amount);
      const before = player.galaxies;
      const recordedBefore = player.requirementChecks.permanent.emojiGalaxies;
      const purchased = requestGalaxyReset(bulk, limit);
      return {
        purchased,
        gained: player.galaxies - before,
        recorded: player.requirementChecks.permanent.emojiGalaxies - recordedBefore,
      };
    };
    Notation.emoji.setAsCurrent(true);
    const single = buy(false, 1, 1000);
    const cappedBulk = buy(true, 2, 1000);
    const multi = buy(true, 5, 1000);
    const insufficient = buy(true, 8, 0);
    Notation.scientific.setAsCurrent(true);
    const scientific = buy(true, 7, 1000);
    return { single, cappedBulk, multi, insufficient, scientific };
  });
  expect(results).toEqual({
    single: { purchased: true, gained: 1, recorded: 1 },
    cappedBulk: { purchased: true, gained: 1, recorded: 1 },
    multi: { purchased: true, gained: 3, recorded: 3 },
    insufficient: { purchased: false, gained: 0, recorded: 0 },
    scientific: { purchased: true, gained: 2, recorded: 0 },
  });
});

test("running challenge is not completed without reaching its goal", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#ui")).toBeVisible({ timeout: 45_000 });
  await expect.poll(
    () => page.evaluate(() => typeof player !== "undefined" && Boolean(player.challenge)),
    { timeout: 45_000 },
  ).toBe(true);

  const before = await page.evaluate(() => {
    player.challenge.normal.current = 1;
    player.challenge.normal.completedBits = 0;
    return {
      realTime: player.records.realTimePlayed,
      completedBits: player.challenge.normal.completedBits,
    };
  });

  await expect.poll(
    () => page.evaluate(beforeTime => player.records.realTimePlayed > beforeTime, before.realTime),
    { timeout: 10_000, message: "游戏主循环没有继续推进" },
  ).toBe(true);

  const after = await page.evaluate(() => ({
    current: player.challenge.normal.current,
    completedBits: player.challenge.normal.completedBits,
  }));
  expect(after.completedBits).toBe(0);
  expect(after.current).toBe(1);
  expect(pageErrors, "Unhandled browser errors").toEqual([]);
});

test("C11 matter growth uses bounded global-speed compensation", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#ui")).toBeVisible({ timeout: 45_000 });

  const result = await page.evaluate(async () => {
    const module = await import("/src/core/normal-challenges.js");
    return {
      original: module.c11MatterGrowthPower(1800, 1),
      compensated: module.c11MatterGrowthPower(1800, 1800),
      infinityChallenge: module.c11MatterGrowthPower(1800, 1800, true),
      invalidFallback: module.c11MatterGrowthPower(1800, 0),
    };
  });

  expect(result.original).toBe(90);
  expect(result.compensated).toBeCloseTo(90 / (1800 * Math.sqrt(1800)), 12);
  expect(result.compensated).toBeLessThan(result.original);
  expect(result.infinityChallenge).toBeCloseTo(90 / 1800, 12);
  expect(result.invalidFallback).toBe(90);
});

test("EC8 automation preserves purchases for locked infinity dimensions", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#ui")).toBeVisible({ timeout: 45_000 });
  await expect.poll(
    () => page.evaluate(() => typeof OrekiEternityAutomation !== "undefined"),
    { timeout: 45_000 },
  ).toBe(true);

  const result = await page.evaluate(() => {
    Pelle.isDoomed = false;
    player.challenge.eternity.current = 8;
    player.eterc8ids = 50;
    player.eterc8repl = 40;
    player.auto.autobuyersOn = true;
    player.auto.eternity.isActive = true;
    Currency.infinityPoints.value = Decimal.pow(10, 130);
    player.records.thisEternity.maxAM = Decimal.pow(10, 2400);
    InfinityDimensions.fullReset();
    for (let tier = 1; tier <= 3; tier++) InfinityDimension(tier).isUnlocked = true;

    const acted = OrekiEternityAutomation.tryEternityChallenge8Purchases();
    return {
      acted,
      remaining: player.eterc8ids,
      purchases: InfinityDimensions.all.map(dimension => dimension.purchases),
    };
  });

  expect(result.acted).toBe(true);
  expect(result.remaining).toBeGreaterThanOrEqual(5);
  expect(result.purchases.slice(0, 3).every(purchases => purchases > 0)).toBe(true);
  expect(result.purchases.slice(3)).toEqual([0, 0, 0, 0, 0]);
  expect(pageErrors, "Unhandled browser errors").toEqual([]);
});

test("EC8 automation preserves purchases for unlocked but unaffordable dimensions", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#ui")).toBeVisible({ timeout: 45_000 });
  await expect.poll(
    () => page.evaluate(() => typeof OrekiEternityAutomation !== "undefined"),
    { timeout: 45_000 },
  ).toBe(true);

  const result = await page.evaluate(() => {
    Pelle.isDoomed = false;
    player.challenge.eternity.current = 8;
    player.eterc8ids = 50;
    player.eterc8repl = 40;
    player.auto.autobuyersOn = true;
    player.auto.eternity.isActive = true;
    Currency.infinityPoints.value = Decimal.pow(10, 130);
    player.records.thisEternity.maxAM = Decimal.pow(10, 60000);
    InfinityDimensions.fullReset();
    for (let tier = 1; tier <= 8; tier++) InfinityDimension(tier).isUnlocked = true;

    const acted = OrekiEternityAutomation.tryEternityChallenge8Purchases();
    return {
      acted,
      remaining: player.eterc8ids,
      purchases: InfinityDimensions.all.map(dimension => dimension.purchases),
    };
  });

  expect(result.acted).toBe(true);
  expect(result.remaining).toBeGreaterThanOrEqual(4);
  expect(result.purchases.slice(4)).toEqual([0, 0, 0, 0]);
  expect(pageErrors, "Unhandled browser errors").toEqual([]);

  const afterUnlockAffordability = await page.evaluate(() => {
    Currency.infinityPoints.value = Decimal.pow(10, 1000);
    const acted = OrekiEternityAutomation.tryEternityChallenge8Purchases();
    return {
      acted,
      purchases: InfinityDimensions.all.map(dimension => dimension.purchases),
    };
  });

  expect(afterUnlockAffordability.acted).toBe(true);
  expect(
    afterUnlockAffordability.purchases.slice(4).every(purchases => purchases > 0),
  ).toBe(true);
  expect(pageErrors, "Unhandled browser errors").toEqual([]);
});

test("EC automation settles through the original eternity entry after the goal is reached", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#ui")).toBeVisible({ timeout: 45_000 });
  await expect.poll(
    () => page.evaluate(() => typeof OrekiEternityAutomation !== "undefined"),
    { timeout: 45_000 },
  ).toBe(true);

  const result = await page.evaluate(() => {
    player.break = true;
    player.auto.autobuyersOn = true;
    player.auto.eternity.isActive = true;
    player.eternities = new Decimal(100);
    player.challenge.eternity.current = 1;
    player.challenge.eternity.unlocked = 1;
    player.eternityChalls.eterc1 = 0;
    player.records.thisEternity.maxIP = EternityChallenge(1).initialGoal.times(10);
    Currency.infinityPoints.value = Decimal.pow(10, 500);
    player.records.thisEternity.maxAM = Decimal.pow(10, 1e4);
    const before = {
      canEternity: Player.canEternity,
      canBeCompleted: EternityChallenge(1).canBeCompleted,
      completions: EternityChallenge(1).completions,
      current: player.challenge.eternity.current,
    };
    const acted = OrekiEternityAutomation.tickEternity();
    return {
      before,
      acted,
      after: {
        completions: EternityChallenge(1).completions,
        current: player.challenge.eternity.current,
        eternities: player.eternities.toString(),
      },
    };
  });

  expect(result.before).toEqual({
    canEternity: true,
    canBeCompleted: true,
    completions: 0,
    current: 1,
  });
  expect(result.acted).toBe(true);
  expect(result.after.completions).toBe(1);
  expect(result.after.current).toBe(0);
  expect(Number(result.after.eternities)).toBeGreaterThan(100);
  expect(pageErrors, "Unhandled browser errors").toEqual([]);
});

test("spent eternity currency preserves evidence of a completed Eternity", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect.poll(
    () => page.evaluate(() => typeof OrekiEternityAutomation !== "undefined"),
    { timeout: 45_000 },
  ).toBe(true);

  const result = await page.evaluate(() => {
    const automation = OrekiEternityAutomation;
    automation._firstEternityEverSeen = false;
    player.eternities = new Decimal(0);
    player.realities = 0;
    player.records.gameCreatedTime = 987654321;
    player.records.bestEternity = {
      time: 12_345,
      realTime: Number.MAX_VALUE,
    };
    player.records.recentEternities = Array.from(
      { length: 10 },
      () => [Number.MAX_VALUE, Number.MAX_VALUE, new Decimal(0), new Decimal(0), "", new Decimal(0)],
    );
    const bestRecordIsPast = automation._everEternitied();

    automation._firstEternityEverSeen = false;
    player.records.bestEternity = {
      time: Number.MAX_VALUE,
      realTime: Number.MAX_VALUE,
    };
    player.records.recentEternities[9][0] = 12_345;
    const recentRecordIsPast = automation._everEternitied();

    return {
      bestRecordIsPast,
      recentRecordIsPast,
    };
  });

  expect(result).toEqual({
    bestRecordIsPast: true,
    recentRecordIsPast: true,
  });
  expect(pageErrors, "Unhandled browser errors").toEqual([]);
});


test("周期永恒挑战在期限到达时选择已解锁挑战并且只在成功后扣除间隔", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    player.reality.perks.add(Perk.autocompleteEC1.id);
    player.reality.autoEC = true;
    const autoEC = EternityChallenges.autoComplete;
    const interval = autoEC.interval;
    player.challenge.eternity.unlocked = 7;
    TimeDimension(1).amount = new Decimal(1);
    ImaginaryUpgrade(15).hasPlayerLock = true;
    const restrictionActive = ImaginaryUpgrade(15).isLockingMechanics;
    player.reality.lastAutoEC = interval + 123;
    autoEC.tick();
    const denied = { current: player.challenge.eternity.current, elapsed: player.reality.lastAutoEC };
    for (const ec of EternityChallenges.all.slice(0, 6)) ec.completions = ec.maxCompletions;
    player.challenge.eternity.unlocked = 8;
    player.reality.lastAutoEC = interval;
    const lockForOtherChallenge = autoEC.upgradeLock?.id ?? null;
    autoEC.tick();
    const unrelated = player.challenge.eternity.current;
    player.challenge.eternity.current = 0;
    player.challenge.eternity.unlocked = 7;

    ImaginaryUpgrade(15).hasPlayerLock = false;
    player.reality.lastAutoEC = interval - 1;
    autoEC.tick();
    const notDue = { current: player.challenge.eternity.current, elapsed: player.reality.lastAutoEC };

    player.reality.lastAutoEC = interval;
    autoEC.tick();
    return {
      restrictionActive,
      interval,
      denied,
      lockForOtherChallenge,
      unrelated,
      notDue,
      started: player.challenge.eternity.current,
      left: player.reality.lastAutoEC,
      completions: EternityChallenge(7).completions,
    };
  });

  expect(result.restrictionActive).toBe(true);
  expect(result.denied).toEqual({ current: 0, elapsed: result.interval + 123 });
  expect(result.lockForOtherChallenge).toBeNull();
  expect(result.unrelated).toBe(8);
  expect(result.notDue).toEqual({ current: 0, elapsed: result.interval - 1 });
  expect(result.started).toBe(7);
  expect(result.left).toBe(0);
  expect(result.completions).toBe(0);

  await page.evaluate(() => {
    Tab.challenges.eternity.show(true);
    GameUI.update();
  });
  await expect(page.getByRole("button", { name: "自动启动永恒挑战： 开启" })).toBeVisible();
  await expect(page.getByText("自动启动状态：等待当前挑战结束")).toBeVisible();
});

test("普通挑战 9 批量购买计数频率接受等额余额并遵守挑战目标", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    player.challenge.normal.current = 9;
    AntimatterDimension(2).bought = 1;
    const cost = Tickspeed.cost;
    Currency.antimatter.value = cost.minus(1);
    buyMaxTickSpeed();
    const below = player.totalTickBought;
    Currency.antimatter.value = cost;
    buyMaxTickSpeed();
    const exact = { bought: player.totalTickBought, spent: Currency.antimatter.value.eq(0) };
    player.break = true;
    player.totalTickBought = 500;
    Currency.antimatter.value = Tickspeed.cost;
    const pricedBeyondGoal = Tickspeed.cost.gte(Player.infinityGoal);
    buyMaxTickSpeed();
    return { below, exact, pricedBeyondGoal, atGoal: player.totalTickBought };
  });
  expect(result).toEqual({ below: 0, exact: { bought: 1, spent: true }, pricedBeyondGoal: true, atGoal: 500 });
});

test("永恒挑战入场不可绕过被拒绝的永恒结算", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    player.challenge.eternity.unlocked = 2;
    player.requirementChecks.reality.noEternities = true;
    RealityUpgrade(10).hasPlayerLock = true;
    Currency.infinityPoints.value = new Decimal("1e350");
    player.records.thisEternity.maxIP = Currency.infinityPoints.value;
    let resets = 0;
    EventHub.logic.on(GAME_EVENT.ETERNITY_RESET_AFTER, () => resets++);
    const challenge = EternityChallenge(2);
    const readyAndLocked = Player.canEternity && RealityUpgrade(10).isLockingMechanics;
    const denied = challenge.start(true);
    const blocked = {
      entered: denied, current: player.challenge.eternity.current, resets,
      pointsKept: Currency.infinityPoints.value.eq("1e350"),
    };
    RealityUpgrade(10).hasPlayerLock = false;
    const entered = challenge.start(true);
    return { readyAndLocked, blocked, allowed: { entered, active: challenge.isRunning, resets } };
  });
  expect(result).toEqual({
    readyAndLocked: true,
    blocked: { entered: false, current: 0, resets: 0, pointsKept: true },
    allowed: { entered: true, active: true, resets: 1 },
  });
});

test("隐藏成就 26 只统计同一永恒挑战的连续失败", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const achievement = SecretAchievement(26);
    const fail = (id, count) => {
      for (let attempt = 0; attempt < count; attempt++) {
        player.challenge.eternity.current = id;
        Currency.infinities.value = new Decimal(20);
        player.records.thisEternity.inGameTime = 5000;
        if (!EternityChallenge(id).tryFail()) throw new Error("测试挑战未实际失败");
      }
    };
    fail(4, 5);
    fail(12, 5);
    const differentChallenges = achievement.isUnlocked;
    player.challenge.eternity.current = 12;
    player.records.thisEternity.inGameTime = 100;
    Currency.infinityPoints.value = new Decimal("1e200000");
    player.records.thisEternity.maxIP = Currency.infinityPoints.value;
    const settled = eternity(false, true);
    fail(12, 9);
    const afterNine = achievement.isUnlocked;
    fail(12, 1);
    return { differentChallenges, settled, afterNine, afterTen: achievement.isUnlocked };
  });
  expect(result).toEqual({ differentChallenges: false, settled: true, afterNine: false, afterTen: true });
});

test("虚幻升级 17 只计算实际自动凝聚", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    Currency.realityMachines.value = MachineHandler.hardcapRM;
    Currency.singularities.value = 50;
    player.celestials.laitela.singularityCapIncreases = 1;
    const buyer = Autobuyer.singularity;
    const threshold = () => Singularity.cap * SingularityMilestone.autoCondense.effectValue;
    const gain = Singularity.singularitiesGained;
    const upgrade = ImaginaryUpgrade(17);
    Currency.darkEnergy.value = threshold();
    Singularity.perform();
    const manual = { available: upgrade.isAvailableForPurchase, total: Currency.singularities.value };
    Currency.darkEnergy.value = threshold() - 1;
    buyer.tick();
    const below = { available: upgrade.isAvailableForPurchase, total: Currency.singularities.value };
    Currency.darkEnergy.value = threshold();
    buyer.tick();
    return {
      gain, manual, below, automatic: {
        available: upgrade.isAvailableForPurchase,
        total: Currency.singularities.value,
        remainingEnergy: Currency.darkEnergy.value,
      },
    };
  });
  expect(result.gain).toBeGreaterThanOrEqual(20);
  expect(result.manual).toEqual({ available: false, total: 50 + result.gain });
  expect(result.below).toEqual(result.manual);
  expect(result.automatic).toEqual({
    available: true, total: 50 + 2 * result.gain, remainingEnergy: 0,
  });
});
