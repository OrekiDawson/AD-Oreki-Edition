import { expect, test } from "@playwright/test";

for (const scenario of ["片尾关闭", "门槛失效", "结算成功"]) {
  test(`永恒动画的后续操作只接受成功结算：${scenario}`, async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#loading")).toBeHidden();
    const result = await page.evaluate(async scenario => {
      GameIntervals.stop();
      player.dilation.active = scenario !== "门槛失效";
      player.options.animations.dilation = true;
      player.options.animations.eternity = true;
      Currency.infinityPoints.value = new Decimal("1e350");
      Currency.timeTheorems.value = new Decimal(100);
      TimeStudy(11).purchase();
      const sequence = [];
      EventHub.logic.on(GAME_EVENT.ETERNITY_RESET_AFTER, () => sequence.push("结算"));
      const animated = animateAndEternity(() => sequence.push("后续"), { respecStudies: true });
      if (scenario === "片尾关闭") GameEnd.creditsEverClosed = true;
      if (scenario === "门槛失效") {
        Currency.infinityPoints.value = new Decimal(0);
        player.records.thisEternity.maxIP = new Decimal(0);
      }
      await new Promise(resolve => setTimeout(resolve, scenario === "门槛失效" ? 2300 : 1050));
      return { animated, sequence, studies: [...player.timestudy.studies], respec: player.respec };
    }, scenario);
    const settled = scenario === "结算成功";
    expect(result).toEqual({
      animated: true, sequence: settled ? ["结算", "后续"] : [], studies: settled ? [] : [11], respec: false,
    });
  });
}

for (const scenario of ["普通永恒", "退出膨胀", "进入膨胀"]) {
  test(`切换存档后原档的${scenario}动画不结算到新档`, async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#loading")).toBeHidden();
    const result = await page.evaluate(async scenario => {
      GameIntervals.stop();
      player.dilation.studies = [1];
      player.dilation.active = scenario === "退出膨胀";
      player.options.animations.dilation = true;
      player.options.animations.eternity = true;
      Currency.infinityPoints.value = new Decimal("1e350");
      const target = GameSaveSerializer.deserialize(GameSaveSerializer.serialize(player));
      target.options.saveFileName = "目标存档";
      let resets = 0;
      let followups = 0;
      EventHub.logic.on(GAME_EVENT.ETERNITY_RESET_AFTER, () => resets++);
      if (scenario === "进入膨胀") animateAndDilate();
      else animateAndEternity(() => { followups++; }, { respecStudies: true });
      GameStorage.loadPlayerObject(target, { skipOffline: true });
      GameIntervals.stop();
      const before = Currency.infinityPoints.value.toString();
      await new Promise(resolve => setTimeout(resolve, scenario === "普通永恒" ? 2400 : 1150));
      return {
        before, after: Currency.infinityPoints.value.toString(), resets, followups,
        name: player.options.saveFileName, dilated: player.dilation.active,
      };
    }, scenario);
    expect(result).toEqual({
      before: "1e+350", after: "1e+350", resets: 0, followups: 0,
      name: "目标存档", dilated: scenario === "退出膨胀",
    });
  });
}

test("a failed eternity challenge study purchase leaves the challenge locked", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const challenge = EternityChallenge(2);
    const before = player.reality.unlockedEC;
    const purchased = TimeStudy.eternityChallenge(2).purchase(false);
    return {
      purchased,
      everUnlocked: challenge.hasUnlocked,
      unlockBitsUnchanged: player.reality.unlockedEC === before,
      activeSlot: player.challenge.eternity.unlocked,
    };
  });
  expect(result).toEqual({ purchased: false, everUnlocked: false, unlockBitsUnchanged: true, activeSlot: 0 });
});

test("normal challenges read their own unlock threshold, including the final challenge", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const thresholds = await page.evaluate(() => [9, 10, 12].map(
    id => NormalChallenge(id).lockedAt.toNumber()
  ));
  expect(thresholds).toEqual([0, 16, 16]);
});

test("现实升级 12 和 13 按本次永恒收益核对解锁条件", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    player.realities = 1;
    player.dilation.studies = [6];
    Currency.eternityPoints.value = new Decimal("1e5000");
    const upgrades = [RealityUpgrade(12), RealityUpgrade(13)];
    const unlocked = () => upgrades.map(upgrade => upgrade.isAvailableForPurchase);
    const settle = requested => {
      Currency.infinityPoints.value = requiredIPForEP(new Decimal(requested));
      const completed = eternity(false, true);
      return { completed, exponent: player.records.recentEternities[0][2].exponent, unlocked: unlocked() };
    };
    eternity(true, false);
    const noReward = unlocked();
    const low = settle("2e69");
    const first = settle("2e71");
    const both = settle("2e4001");
    return { noReward, low, first, both };
  });
  expect(result.noReward).toEqual([false, false]);
  expect(result.low).toEqual({ completed: true, exponent: 69, unlocked: [false, false] });
  expect(result.first).toEqual({ completed: true, exponent: 71, unlocked: [true, false] });
  expect(result.both).toEqual({ completed: true, exponent: 4001, unlocked: [true, true] });
});

test("achievement 71 rejects any additional antimatter dimension", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const results = await page.evaluate(() => {
    GameIntervals.stop();
    const challenge = NormalChallenge(2);
    Object.defineProperty(challenge, "isOnlyActiveChallenge", { configurable: true, value: true });
    try {
      const qualifies = Achievement(71).config.checkRequirement;
      for (const dimension of AntimatterDimensions.all) dimension.amount = new Decimal(0);
      AntimatterDimension(1).amount = new Decimal(1);
      player.dimensionBoosts = 0;
      player.galaxies = 0;
      const oneDimension = qualifies();
      const otherDimensions = AntimatterDimensions.all.slice(1).map(dimension => {
        dimension.amount = new Decimal(1);
        const accepted = qualifies();
        dimension.amount = new Decimal(0);
        return accepted;
      });
      return { oneDimension, otherDimensions };
    } finally {
      delete challenge.isOnlyActiveChallenge;
    }
  });
  expect(results).toEqual({ oneDimension: true, otherDimensions: Array(7).fill(false) });
});

test("an empty study preset cannot request an eternity respec", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    const { default: button } = await import("/src/components/tabs/time-studies/tt-shop/TimeStudySaveLoadButton.js");
    GameIntervals.stop();
    const getter = Object.getOwnPropertyDescriptor(Player, "canEternity");
    const original = window.animateAndEternity;
    const notices = [];
    const show = Modal.message.show;
    let eternityRequests = 0;
    try {
      Object.defineProperty(Player, "canEternity", { configurable: true, value: true });
      window.animateAndEternity = () => { eternityRequests++; };
      Modal.message.show = text => notices.push(text);
      for (const preset of ["", "   ", "|0"]) {
        button.methods.respecAndLoad.call({ hideContextMenu() {}, preset: { studies: preset } });
      }
      return { eternityRequests, respec: player.respec, notices };
    } finally {
      Object.defineProperty(Player, "canEternity", getter);
      window.animateAndEternity = original;
      Modal.message.show = show;
    }
  });
  expect(result).toEqual({
    eternityRequests: 0,
    respec: false,
    notices: Array(3).fill("该预设时间研究树目前没有时间研究"),
  });
});

test("challenge entry waiting preserves autobuyer settings and cannot carry them to another save", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();

  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const automation = OrekiEternityAutomation;
    const autobuyer = Autobuyer.eternity;
    autobuyer.mode = AUTO_ETERNITY_MODE.TIME;
    autobuyer.time = 0;
    const original = player.auto.eternity;
    const configBeforeWaiting = JSON.stringify(original);
    const checkEntry = automation.ecEntryPending;

    try {
      // Reproduce the entry wait without changing any resources, challenge flags or unlocks.
      const canResetBeforeWaiting = autobuyer.willEternity;
      automation.ecEntryPending = () => true;
      automation._manageEternityHoldForEcEntry();
      const waiting = automation.holdsEternityAutobuyerForEcEntry;
      const blocked = autobuyer.willEternity === false;
      const configWasUnchanged = JSON.stringify(original) === configBeforeWaiting;
      OrekiSmartExecutor.setEnabled(false);
      const canResetAfterDisable = autobuyer.willEternity;
      OrekiSmartExecutor.setEnabled(true);

      GameStorage.loadSlot(1);
      GameIntervals.stop();
      const holdDidNotFollowSlot = !automation.holdsEternityAutobuyerForEcEntry;
      const destination = player.auto.eternity;
      // A player-edited setting makes the destination observably different from the source.
      autobuyer.time = 37;
      automation.ecEntryPending = () => false;
      automation._manageEternityHoldForEcEntry();
      const destinationWasUnchanged = destination.time === 37 && destination !== original;
      const sourceWasUnchanged = JSON.stringify(original) === configBeforeWaiting;

      return {
        canResetBeforeWaiting, waiting, blocked, configWasUnchanged, canResetAfterDisable,
        holdDidNotFollowSlot, destinationWasUnchanged, sourceWasUnchanged,
      };
    } finally {
      automation.ecEntryPending = checkEntry;
    }
  });

  expect(result).toEqual({
    canResetBeforeWaiting: true,
    waiting: true,
    blocked: true,
    configWasUnchanged: true,
    canResetAfterDisable: true,
    holdDidNotFollowSlot: true,
    destinationWasUnchanged: true,
    sourceWasUnchanged: true,
  });
});

test("首次购买膨胀研究在真实扣费和解锁后才自动切页", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const results = await page.evaluate(() => {
    GameIntervals.stop();
    player.eternities = new Decimal(1);
    player.timestudy.studies = [231];
    GameCache.timeStudies.invalidate();
    player.eternityChalls.eterc11 = 5;
    player.eternityChalls.eterc12 = 5;
    Currency.timeTheorems.value = new Decimal(13000);
    const study = TimeStudy.dilation;
    const price = study.cost;
    const states = [];
    for (const [automatic, quiet] of [[true, false], [false, false], [true, true]]) {
      player.dilation.studies = [];
      player.options.automaticTabSwitching = automatic;
      Tab.eternity.studies.show(true);
      const before = Currency.timeTheorems.value;
      const purchased = study.purchase(quiet);
      states.push({
        purchased, unlocked: study.isBought, subtab: ui.view.subtab,
        paid: before.minus(Currency.timeTheorems.value).eq(price),
      });
    }
    return states;
  });
  expect(results).toEqual([
    { purchased: true, unlocked: true, subtab: "dilation", paid: true },
    { purchased: true, unlocked: true, subtab: "studies", paid: true },
    { purchased: true, unlocked: true, subtab: "studies", paid: true },
  ]);
});

test("薇未完成时批量购买末行研究只补一条合法前置", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const results = await page.evaluate(() => {
    GameIntervals.stop();
    const check = (targetId, upperStudy, ownedLowerStudy) => {
      player.timestudy.preferredPaths = [[TIME_STUDY_PATH.ANTIMATTER_DIM], TIME_STUDY_PATH.ACTIVE];
      player.timestudy.studies = [upperStudy, ...ownedLowerStudy];
      GameCache.timeStudies.invalidate();
      GameCache.currentStudyTree.invalidate();
      Currency.timeTheorems.value = new Decimal(1e6);
      const target = TimeStudy(targetId);
      target.purchaseUntil();
      return {
        fullyCompleted: V.isFullyCompleted,
        target: target.isBought,
        prerequisites: target.config.requirement.filter(id => TimeStudy(id).isBought),
        spentSpace: player.celestials.v.STSpent,
      };
    };
    return [check(231, 211, []), check(232, 212, [224]), check(233, 213, []), check(234, 214, [])];
  });
  expect(results).toEqual([
    { fullyCompleted: false, target: true, prerequisites: [221], spentSpace: 0 },
    { fullyCompleted: false, target: true, prerequisites: [224], spentSpace: 0 },
    { fullyCompleted: false, target: true, prerequisites: [225], spentSpace: 0 },
    { fullyCompleted: false, target: true, prerequisites: [227], spentSpace: 0 },
  ]);
});

test("永恒点倍率的单次与批量购买都遵守现实升级保护", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    Currency.eternityPoints.value = new Decimal(1500);
    const multiplier = EternityUpgrade.epMult;
    const requirement = RealityUpgrade(15);
    requirement.setMechanicLock(true);
    const read = purchased => ({
      purchased, upgrades: multiplier.boughtAmount, ep: Currency.eternityPoints.value.toNumber(),
      warning: Modal.upgradeLock.isOpen,
    });
    const autoSingle = read(multiplier.purchase(true));
    Modal.hideAll();
    const autoBulk = read(multiplier.buyMax(true));
    Modal.hideAll();
    const manual = read(multiplier.purchase());
    Modal.hideAll();
    requirement.setMechanicLock(false);
    return { autoSingle, autoBulk, manual, unprotected: read(multiplier.purchase()) };
  });
  const blocked = { purchased: false, upgrades: 0, ep: 1500, warning: false };
  expect(result).toEqual({
    autoSingle: blocked, autoBulk: blocked, manual: { ...blocked, warning: true },
    unprotected: { purchased: true, upgrades: 1, ep: 1000, warning: false },
  });
});

test("批量购买末行研究为前置和目标保留足额时间之理", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    player.timestudy.preferredPaths = [[TIME_STUDY_PATH.ANTIMATTER_DIM], TIME_STUDY_PATH.ACTIVE];
    for (const id of [1, 2, 3, 10]) player.eternityChalls["eterc" + id] = 1;
    Currency.timeTheorems.value = new Decimal(1e6);
    for (const id of [214, 211, 212, 213]) TimeStudy(id).purchaseUntil();
    const initialStudies = [...player.timestudy.studies];
    if (!TimeStudy(211).isBought) throw new Error("缺少实际购买的前置研究 211");
    const totalCost = TimeStudy(221).cost + TimeStudy(231).cost;
    return [[1000, false], [totalCost - 1, false], [totalCost, false], [totalCost, true]]
      .map(([budget, spendBeforePair]) => {
        player.timestudy.studies = spendBeforePair ? initialStudies.filter(id => id !== 212) : [...initialStudies];
        GameCache.timeStudies.invalidate();
        GameCache.currentStudyTree.invalidate();
        Currency.timeTheorems.value = new Decimal(budget);
        TimeStudy(231).purchaseUntil();
        return {
          budget, spendBeforePair, remaining: Currency.timeTheorems.value.toNumber(),
          prerequisite: Boolean(TimeStudy(221).isBought), target: Boolean(TimeStudy(231).isBought),
        };
      });
  });
  expect(result).toEqual([
    { budget: 1000, spendBeforePair: false, remaining: 1000, prerequisite: false, target: false },
    { budget: 1399, spendBeforePair: false, remaining: 1399, prerequisite: false, target: false },
    { budget: 1400, spendBeforePair: false, remaining: 0, prerequisite: true, target: true },
    { budget: 1400, spendBeforePair: true, remaining: 1250, prerequisite: false, target: false },
  ]);
});

test("研究树导入只有有效目标才允许重新分配并永恒", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    GameIntervals.stop();
    player.break = true;
    player.eternities = new Decimal(1);
    player.options.animations.eternity = false;
    Currency.infinityPoints.value = new Decimal("1e500");
    player.records.thisEternity.maxIP = Currency.infinityPoints.value;
    Currency.timeTheorems.value = new Decimal(100);
    TimeStudy(11).purchase();
    TimeStudy(21).purchase();
    if (!Player.canEternity || !TimeStudy(21).isBought) throw new Error("测试存档未具备真实永恒和研究条件");
    Modal.studyString.show({ id: -1 });
  });
  const modal = page.locator(".c-modal-import-tree");
  const input = modal.locator(".c-modal-import-tree__input");
  await modal.locator(".c-modal__confirmation-toggle").click();
  const state = () => page.evaluate(() => ({
    studies: [...player.timestudy.studies],
    eternities: Currency.eternities.value.toString(),
    respec: player.respec,
    secret: SecretAchievement(37).isUnlocked,
  }));
  const original = await state();
  for (const value of ["", "错误研究树", "999", "22", "|0"]) {
    await input.fill(value);
    await input.press("Enter");
    expect(await state()).toEqual(original);
  }
  await input.fill("时间研究树");
  await input.press("Enter");
  expect(await state()).toEqual({ ...original, secret: true });
  await page.evaluate(() => Modal.studyString.show({ id: -1 }));
  await modal.locator(".c-modal__confirmation-toggle").click();
  await input.fill("011,022");
  await input.press("Enter");
  const final = await state();
  expect(final.studies).toEqual([11, 22]);
  expect(Number(final.eternities)).toBeGreaterThan(Number(original.eternities));
  expect(final.respec).toBe(false);
});

test("研究导入被永恒门禁拒绝时保留当前研究及原有洗点选项", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: StudyStringModal } = await import("/src/components/modals/StudyStringModal.js");
    const { default: PresetButton } =
      await import("/src/components/tabs/time-studies/tt-shop/TimeStudySaveLoadButton.js");
    Currency.infinityPoints.value = new Decimal("1e350");
    Currency.timeTheorems.value = new Decimal(100);
    TimeStudy(11).purchase();
    TimeStudy(21).purchase();
    RealityUpgrade(10).hasPlayerLock = true;
    if (!Player.canEternity || !RealityUpgrade(10).isLockingMechanics || !TimeStudy(21).isBought) {
      throw new Error("用例需要真实研究树和处于限制中的永恒");
    }
    const calls = [
      () => PresetButton.methods.respecAndLoad.call({ hideContextMenu() {}, preset: { studies: "11,22" } }),
      () => StudyStringModal.methods.confirm.call({
        isImporting: true, respecAndLoad: true, inputIsValidTree: true, truncatedInput: "11,22",
      }),
    ];
    return calls.flatMap(call => [false, true].map(alreadyRequested => {
      player.respec = alreadyRequested;
      call();
      return { alreadyRequested, respec: player.respec, studies: [...player.timestudy.studies] };
    }));
  });
  for (const outcome of result) {
    expect(outcome.studies).toEqual([11, 21]);
    expect(outcome.respec).toBe(outcome.alreadyRequested);
  }
});

test("可以从确认框删除无法解析的旧研究预设，并保留其他槽位", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    GameIntervals.stop();
    player.timestudy.presets[0] = { name: "旧格式", studies: "坏掉的研究树" };
    player.timestudy.presets[1] = { name: "保留", studies: "11,21" };
    Modal.studyString.show({ id: 0, deleting: true });
  });
  const modal = page.locator(".c-modal-import-tree");
  await expect(modal.locator(".c-modal-import-tree__input")).toBeDisabled();
  await expect(modal.getByRole("button", { name: "删除", exact: true })).toBeVisible({ timeout: 4000 });
  await modal.getByRole("button", { name: "删除", exact: true }).click();
  await expect(modal).toBeHidden();
  expect(await page.evaluate(() => player.timestudy.presets.slice(0, 2))).toEqual([
    { name: "", studies: "" }, { name: "保留", studies: "11,21" },
  ]);
});
