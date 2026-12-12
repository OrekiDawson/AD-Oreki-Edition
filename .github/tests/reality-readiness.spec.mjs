import { test, expect } from "@playwright/test";

test("系统取消长按特蕾莎进贡时停止扣除现实机器", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    GameIntervals.stop();
    Currency.realityMachines.value = new Decimal(1e6);
    const { default: TeresaTab } = await import("/src/components/tabs/celestial-teresa/TeresaTab.js");
    const Widget = Vue.extend(TeresaTab);
    const widget = new Widget().$mount();
    widget.$el.id = "teresa-pour-test";
    widget.$el.style.cssText = "position:fixed;inset:0;z-index:100000;background:white;overflow:auto";
    document.body.append(widget.$el);
    window.teresaPourProbe = widget;
  });
  const button = page.locator("#teresa-pour-test .c-teresa-pour");
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const session = await page.context().newCDPSession(page);
  const advance = () => page.evaluate(() => {
    const widget = window.teresaPourProbe;
    widget.time -= 500;
    widget.update();
    return { balance: Currency.realityMachines.value.toNumber(), poured: Teresa.pouredAmount };
  });
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  const first = await advance();
  expect(first.poured).toBeGreaterThan(0);
  await session.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  expect(await advance()).toEqual(first);
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  const second = await advance();
  expect(second.balance).toBeLessThan(first.balance);
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  expect(await advance()).toEqual(second);
});

test("关闭终局片尾后不能通过按钮或公共入口请求时间膨胀", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: DilationButton } = await import("/src/components/tabs/time-dilation/DilationButton.js");
    player.dilation.studies = [1];
    player.options.confirmations.dilation = true;
    const Button = Vue.extend(DilationButton);
    const component = new Button().$mount();
    component.update();
    document.body.append(component.$el);
  });
  const button = page.locator(".o-dilation-btn");
  await expect(button).toContainText("进入时间膨胀");
  await button.click();
  expect(await page.evaluate(() => Modal.enterDilation.isOpen)).toBe(true);
  await page.evaluate(() => {
    Modal.hide();
    GameEnd.creditsEverClosed = true;
  });
  await button.click();
  const afterClick = await page.evaluate(() => Modal.enterDilation.isOpen);
  const directRequests = await page.evaluate(() => {
    Modal.hide();
    startDilatedEternityRequest();
    const entered = Modal.enterDilation.isOpen;
    Modal.hide();
    player.dilation.active = true;
    startDilatedEternityRequest();
    const exited = Modal.exitDilation.isOpen;
    const reset = eternity(false, false, { switchingDilation: true });
    return { entered, exited, reset, stillActive: player.dilation.active };
  });
  expect(afterClick).toBe(false);
  expect(directRequests).toEqual({ entered: false, exited: false, reset: false, stillActive: true });
});

test("佩勒地图按实际虚幻升级价格和莱特拉资格显示进度", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const node = GameDatabase.celestials.navigation["pelle-unlock"];
    const upgrade = ImaginaryUpgrade(25);
    player.reality.iMCap = upgrade.cost;
    Currency.eternityPoints.value = new Decimal(0);
    Currency.imaginaryMachines.value = 0;
    const empty = node.complete();
    Laitela.difficultyTier = 8;
    Currency.imaginaryMachines.value = upgrade.cost;
    Currency.eternityPoints.value = new Decimal("1e2000");
    const outsideChallenge = node.complete();
    Laitela.initializeRun();
    const partialChallenge = node.complete();
    Currency.eternityPoints.value = new Decimal(0);
    const funded = node.complete();
    const legend = node.node.legend.text(funded);
    player.dilation.studies = [6];
    upgrade.tryUnlock();
    const qualified = upgrade.isAvailableForPurchase;
    const ready = node.complete();
    Currency.imaginaryMachines.value = 0.5;
    const belowOne = node.complete();
    Currency.imaginaryMachines.value = 0;
    Laitela.celestial.run = false;
    const spent = node.complete();
    return {
      empty, outsideChallenge, partialChallenge, funded, legend, qualified, ready, belowOne, spent,
      costText: format(upgrade.cost, 2),
    };
  });
  expect(result.empty).toBe(0);
  expect(result.outsideChallenge).toBe(0.5);
  expect(result.partialChallenge).toBe(0.75);
  expect(result.funded).toBe(0.5);
  expect(result.legend.join(" ")).toContain(`/ ${result.costText} 虚幻机器`);
  expect(result.qualified).toBe(true);
  expect(result.ready).toBe(1);
  expect(result.belowOne).toBe(0.5);
  expect(result.spent).toBe(0.5);
});

test("星系升级的上限估算计入当前可用星系与剩余产量", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: PelleUpgradeView } = await import("/src/components/tabs/celestial-pelle/PelleUpgrade.js");
    const upgrade = GalaxyGeneratorUpgrades.multiplicative;
    const generator = player.celestials.pelle.galaxyGenerator;
    generator.unlocked = true;
    generator.generatedGalaxies = 800;
    player.celestials.pelle.remnants = 1;
    GalaxyGeneratorUpgrades.additive.boughtAmount = 1;
    upgrade.boughtAmount = 3;
    const Upgrade = Vue.extend(PelleUpgradeView);
    const component = new Upgrade({ propsData: { upgrade, galaxyGenerator: true } }).$mount();
    const estimate = (spent, ordinary) => {
      generator.spentGalaxies = spent;
      player.galaxies = ordinary;
      component.update();
      return { blockedByCap: component.notAffordable, purchasable: component.canBuy };
    };
    const cap = GalaxyGenerator.generationCap;
    const cost = upgrade.cost;
    const estimates = [estimate(0, 0), estimate(150, 0), estimate(150, 150), estimate(0, 200)];
    component.$destroy();
    return { cap, cost, estimates };
  });
  expect(result).toEqual({
    cap: 1000, cost: 1000,
    estimates: [
      { blockedByCap: false, purchasable: false },
      { blockedByCap: true, purchasable: false },
      { blockedByCap: false, purchasable: false },
      { blockedByCap: false, purchasable: true },
    ],
  });
});

test("末日中的复制器只在真空第二个里程碑生效后显示解除上限", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    player.infinities = new Decimal(1);
    player.replicanti.unl = true;
    player.celestials.pelle.doomed = true;
    PelleRifts.vacuum.totalFill = new Decimal(0);
    Tab.infinity.replicanti.show(true);
  });
  const description = page.locator(".l-replicanti-tab");
  const notice = description.getByText("已移除复制器上限。", { exact: false });
  await expect(description.getByText("你拥有", { exact: false })).toBeVisible();
  await expect(notice).toHaveCount(0);
  const milestone = await page.evaluate(() => {
    PelleRifts.vacuum.totalFill = new Decimal("1e130");
    return PelleRifts.vacuum.milestones[1].canBeApplied;
  });
  expect(milestone).toBe(true);
  await expect(notice).toBeVisible();
});

test("复制器星系容量在真空裂隙折扣下批买和单买使用同价", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const results = await page.evaluate(() => {
    GameIntervals.stop();
    const upgrade = ReplicantiUpgrade.galaxies;
    const vacuum = PelleRifts.vacuum;
    player.celestials.pelle.doomed = true;
    function buy(initialIP, bulk) {
      upgrade.value = 0;
      upgrade.baseCost = upgrade.baseCostAfterCount(0);
      Currency.infinityPoints.value = new Decimal(initialIP);
      if (bulk) upgrade.autobuyerTick();
      else for (let index = 0; index < 4 && upgrade.canBeBought; index++) upgrade.purchase();
      return { count: upgrade.value, base: upgrade.baseCost, balance: Currency.infinityPoints.value };
    }
    return [false, true].map(discount => {
      vacuum.totalFill = new Decimal(discount ? "1e130" : 0);
      const milestoneApplied = vacuum.milestones[1].canBeApplied;
      const budget = discount ? "1.2e95" : "1.2e225";
      const single = buy(budget, false);
      const bulk = buy(budget, true);
      return {
        milestoneApplied,
        single: single.count,
        bulk: bulk.count,
        sameNextBaseCost: bulk.base.eq(single.base),
        balanceRatio: bulk.balance.div(single.balance).toNumber(),
      };
    });
  });
  for (const [index, result] of results.entries()) {
    expect(result).toMatchObject({
      milestoneApplied: index === 1, single: 3, bulk: 3, sameNextBaseCost: true,
    });
    expect(result.balanceRatio).toBeCloseTo(1, 12);
  }
});

test("虚幻机器余额清零后仍显示已取得的上限记录", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const expected = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: GlyphRecords } = await import("/src/components/tabs/glyph-set-records/GlyphSetRecordsTab.js");
    player.reality.iMCap = 1234;
    Currency.imaginaryMachines.value = 0;
    const Records = Vue.extend(GlyphRecords);
    const records = new Records().$mount();
    records.update();
    records.$el.id = "glyph-record-test";
    document.body.append(records.$el);
    return `${format(1234, 2, 2)} 虚幻机器`;
  });
  const row = page.locator("#glyph-record-test .l-glyph-set-entry").filter({ hasText: "虚幻机器数量上限的最大值" });
  await expect(row).toBeVisible();
  await expect(row).toContainText(expected);
});

test("虚幻机器余额等于上限并已足够时等待时间为零", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    player.reality.iMCap = 1000;
    const cap = MachineHandler.currentIMCap;
    Currency.imaginaryMachines.value = cap;
    const readyAtCap = MachineHandler.estimateIMTimer(cap);
    Currency.imaginaryMachines.value = cap / 2;
    return {
      readyAtCap,
      unreachableAtCap: MachineHandler.estimateIMTimer(cap) === Infinity,
      nextHalfLife: MachineHandler.estimateIMTimer(cap * 0.75),
      halfLife: MachineHandler.scaleTimeForIM,
    };
  });
  expect(result.readyAtCap).toBe(0);
  expect(result.unreachableAtCap).toBe(true);
  expect(result.nextHalfLife).toBeCloseTo(result.halfLife);
});

test("下一轮现实重新开始膨胀准备窗口", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const automation = OrekiRealityAutomation;
    function makeRealityAvailable() {
      Currency.eternityPoints.value = new Decimal("1e4000");
      player.records.thisReality.maxEP = Currency.eternityPoints.value;
      player.dilation.studies = [6];
    }
    player.realities = 1;
    makeRealityAvailable();
    automation._readySince = Date.now() - 60_000;
    automation._lastRealityAt = 0;
    const previousReady = automation._readySince;
    const settled = automation.tryReality();
    const realities = player.realities;
    const cleared = automation._readySince;
    // 再次满足条件即检查，中途没有一拍调用 shouldReality() 看到未就绪。
    makeRealityAvailable();
    automation._lastRealityAt = 0;
    const startedNext = automation.shouldReality();
    return { settled, realities, cleared, previousReady, currentReady: automation._readySince, startedNext };
  });

  expect(result.settled).toBe(true);
  expect(result.realities).toBeGreaterThan(1);
  expect(result.cleared).toBe(0);
  expect(result.startedNext).toBe(false);
  expect(result.currentReady).toBeGreaterThan(result.previousReady);
});

test("存档重新载入时不继承现实准备或上次自动现实时间", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const state = await page.evaluate(() => {
    GameIntervals.stop();
    const automation = OrekiRealityAutomation;
    const serialized = GameSaveSerializer.serialize(player);
    automation._readySince = Date.now() - 2000;
    automation._lastRealityAt = Date.now() - 1000;
    const result = GameStorage.import(serialized);
    return { result, ready: automation._readySince, last: automation._lastRealityAt };
  });
  expect(state.result).not.toBe(false);
  expect(state.ready).toBe(0);
  expect(state.last).toBe(0);
});


test("四符文升级保留三枚已装备符文，只替换不合格的槽", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    player.reality.upgradeBits |= 1 << RealityUpgrade(9).id;
    Glyphs.refreshActive();
    function createGlyph(strength) {
      const glyph = GlyphGenerator.startingGlyph(20);
      glyph.strength = strength;
      Glyphs.addToInventory(glyph);
      return glyph;
    }

    const retained = [0, 1, 2].map(slot => {
      const glyph = createGlyph(1.6);
      Glyphs.equip(glyph, slot);
      return glyph;
    });
    const replaced = createGlyph(1.1);
    Glyphs.equip(replaced, 3);
    const replacement = createGlyph(1.7);

    const previousReality = player.realities;
    const previousRun = player.records.thisReality;
    const equipped = OrekiRealityAutomation._glyphFormFour(glyph => glyph.strength >= 1.5);
    return {
      equipped,
      retained: retained.every((glyph, index) => Glyphs.active[index] === glyph),
      newSlot: Glyphs.active[3] === replacement,
      oldSlotSaved: Glyphs.inventoryList.includes(replaced),
      sameReality: player.realities === previousReality && player.records.thisReality === previousRun,
    };
  });

  expect(result).toEqual({ equipped: 1, retained: true, newSlot: true, oldSlotSaved: true, sameReality: true });
});

test("导入存档后旧符文批次停止，保留新存档的进度和计时器", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    const { beginProcessReality, getRealityProps } = await import("/src/core/reality.js");
    GameIntervals.stop();
    const originalPlayer = player;
    const restore = GameSaveSerializer.serialize(player);
    const { run, runForTime, sleepPromise } = Async;
    let pending;
    let release;
    let sleeps = 0;
    Async.run = (...args) => {
      pending = run.call(Async, ...args);
      return pending;
    };
    Async.runForTime = (fun, count, config) =>
      runForTime.call(Async, fun, count, { ...config, batchSize: 1, maxTime: 0 });
    Async.sleepPromise = () => {
      sleeps++;
      return sleeps === 1 ? new Promise(resolve => { release = resolve; }) : Promise.resolve();
    };
    try {
      beginProcessReality({ ...getRealityProps(false), simulatedRealities: 100 });
      const glyphRun = pending;
      const previousProgress = ui.$viewModel.modal.progressBar;
      const imported = GameStorage.import(restore);
      const newPlayer = player;
      const glyphState = JSON.stringify(player.reality.glyphs);
      ui.$viewModel.modal.progressBar = { label: "新存档进度", current: 7 };
      const newProgress = ui.$viewModel.modal.progressBar;
      release();
      await glyphRun;
      return {
        imported, switched: newPlayer !== originalPlayer, previousProgress: previousProgress?.label,
        sleeps, progressKept: ui.$viewModel.modal.progressBar === newProgress && newProgress.current === 7,
        glyphsKept: JSON.stringify(newPlayer.reality.glyphs) === glyphState,
        timerRunning: GameIntervals.gameLoop.isRequested, runnerAvailable: Async.enabled,
      };
    } finally {
      Object.assign(Async, { run, runForTime, sleepPromise });
      ui.$viewModel.modal.progressBar = undefined;
      GameIntervals.stop();
    }
  });
  expect(result).toEqual({
    imported: true, switched: true, previousProgress: "模拟扩增现实", sleeps: 1,
    progressKept: true, glyphsKept: true, timerRunning: true, runnerAvailable: true,
  });
});

test("符文筛选导入拒绝不完整的词条预览并保留玩家设置", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const fixture = await page.evaluate(() => {
    GameIntervals.stop();
    const current = player.reality.glyphs.filter;
    const altered = JSON.parse(JSON.stringify(current));
    const firstType = ALCHEMY_BASIC_GLYPH_TYPES[0];
    altered.types[firstType].effectScores[0] = -25;
    const groups = ALCHEMY_BASIC_GLYPH_TYPES.map(type => {
      const info = altered.types[type];
      return [info.rarity, info.score, info.effectCount, info.specifiedMask, info.effectScores.join("/")].join(",");
    });
    const encode = values => GameSaveSerializer.encodeText(
      [altered.select, altered.simple, altered.trash, ...values].join("|"), "glyph filter");
    const incomplete = groups.slice();
    incomplete[0] = incomplete[0].split(",").slice(0, 4).join(",");
    Modal.importFilter.show();
    return { noType: encode(groups.slice(0, -1)), noScore: encode(incomplete), valid: encode(groups), firstType };
  });
  const input = page.locator(".c-modal-import__input");
  for (const invalid of [fixture.noType, fixture.noScore]) {
    await input.fill(invalid);
    await expect(page.getByText("导入的符文筛选无效")).toBeVisible();
    await expect(page.getByRole("button", { name: "导入", exact: true })).toHaveCount(0);
    await input.press("Enter");
    expect(await page.evaluate(type => player.reality.glyphs.filter.types[type].effectScores[0], fixture.firstType)).toBe(0);
  }
  await input.fill(fixture.valid);
  await expect(page.getByRole("button", { name: "导入", exact: true })).toBeVisible();
  await input.blur();
  await page.keyboard.press("Enter");
  await expect(input).toBeVisible();
  expect(await page.evaluate(type => player.reality.glyphs.filter.types[type].effectScores[0], fixture.firstType)).toBe(0);
  await input.dispatchEvent("keydown", { key: "Enter", isComposing: true, bubbles: true });
  expect(await page.evaluate(type => player.reality.glyphs.filter.types[type].effectScores[0], fixture.firstType)).toBe(0);
  await input.press("Enter");
  expect(await page.evaluate(type => player.reality.glyphs.filter.types[type].effectScores[0], fixture.firstType)).toBe(-25);
  expect(errors).toEqual([]);
});

test("存档选择未解锁的符文面板时仍可管理仓库", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const savedSelection = await page.evaluate(() => {
    player.realities = 1;
    player.reality.showSidebarPanel = GLYPH_SIDEBAR_MODE.FILTER_SETTINGS;
    Tab.reality.glyphs.show(true);
    return player.reality.showSidebarPanel;
  });

  const inventory = page.locator(".l-glyph-inventory-management");
  const filterTab = page.getByRole("button", { name: "符文筛选", exact: true });
  const inventoryTab = page.getByRole("button", { name: "仓库管理", exact: true });
  await expect(inventory).toBeVisible();
  await expect(filterTab).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => player.reality.showSidebarPanel)).toBe(savedSelection);

  await page.evaluate(selection => {
    EffarigUnlock.setSaves.unlock();
    player.reality.showSidebarPanel = selection;
  }, savedSelection);
  await expect(inventoryTab).toHaveClass(/c-glyph-sidebar-button--active/);
  await expect(inventory).toBeVisible();

  await page.evaluate(() => EffarigUnlock.glyphFilter.unlock());
  await expect(filterTab).toHaveClass(/c-glyph-sidebar-button--active/);
  await expect(inventory).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => player.reality.showSidebarPanel)).toBe(savedSelection);
});

test("符文筛选导入按当前到新值的顺序预览模式和勾选变化", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const fixture = await page.evaluate(() => {
    GameIntervals.stop();
    const current = player.reality.glyphs.filter;
    const updated = JSON.parse(JSON.stringify(current));
    updated.select = AUTO_GLYPH_SCORE.SPECIFIED_EFFECT;
    updated.trash = AUTO_GLYPH_REJECT.REFINE_TO_CAP;
    const firstType = ALCHEMY_BASIC_GLYPH_TYPES[0];
    const effectBit = 1 << AutoGlyphProcessor.bitmaskIndexOffset(firstType);
    updated.types[firstType].specifiedMask ^= effectBit;
    const typeRows = ALCHEMY_BASIC_GLYPH_TYPES.map(type => {
      const info = updated.types[type];
      return [info.rarity, info.score, info.effectCount, info.specifiedMask, info.effectScores.join("/")].join(",");
    });
    const effectScore = formatInt(current.types[firstType].effectScores[0]);
    const wasChecked = Boolean(current.types[firstType].specifiedMask & effectBit);
    Modal.importFilter.show();
    return {
      encoded: GameSaveSerializer.encodeText(
        [updated.select, updated.simple, updated.trash, ...typeRows].join("|"), "glyph filter"),
      select: `${AutoGlyphProcessor.filterModeName(current.select)} ➜ ${AutoGlyphProcessor.filterModeName(updated.select)}`,
      trash: `${AutoGlyphProcessor.trashModeDesc(current.trash)} ➜ ${AutoGlyphProcessor.trashModeDesc(updated.trash)}`,
      effect: wasChecked ? `✔${effectScore}➜✘${effectScore}` : `✘${effectScore}➜✔${effectScore}`,
    };
  });
  await page.locator(".c-modal-import__input").fill(fixture.encoded);
  const preview = page.locator(".c-modal-import__save-info");
  await expect(preview).toContainText(fixture.select);
  await expect(preview).toContainText(fixture.trash);
  await expect(preview.locator(".c-single-score.o-cell--changed")).toHaveText(fixture.effect);
});

test("符文筛选从界面导出后可重新导入小数词条阈值", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    player.realities = 1;
    EffarigUnlock.glyphFilter.unlock();
    AutoGlyphProcessor.scoreMode = AUTO_GLYPH_SCORE.EFFECT_COUNT;
    Tab.reality.glyphs.show(true);
    document.addEventListener("copy", event => {
      document.body.dataset.exportedGlyphFilter = document.activeElement.value;
      event.preventDefault();
    }, { once: true });
  });
  await page.getByRole("button", { name: "符文筛选", exact: true }).click();
  const effectCount = page.getByRole("spinbutton").and(page.locator(".c-auto-sac-effect-tab__input"));
  await effectCount.fill("2.5");
  await effectCount.blur();
  await page.locator(".c-filter-extra-btns .fa-file-export").click();
  const exported = await page.locator("body").getAttribute("data-exported-glyph-filter");
  expect(exported).toBeTruthy();
  await effectCount.fill("1");
  await effectCount.blur();
  await expect(effectCount).toHaveValue("1");

  await page.locator(".c-filter-extra-btns .fa-file-import").click();
  await page.locator(".c-modal-import__input").fill(exported);
  const importButton = page.getByRole("button", { name: "导入", exact: true });
  await expect(importButton).toBeVisible();
  await expect(page.locator(".c-modal-import__save-info")).toContainText("1 ➜ 2.5");
  await importButton.click();
  await expect(effectCount).toHaveValue("2.5");
});

test("符文预设腾挪共有匹配并只报告实际装备成功", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    const { default: panel } = await import("/src/components/tabs/glyphs/sidebar/GlyphSetSavePanel.js");
    GameIntervals.stop();
    player.reality.upgradeBits |= 1 << RealityUpgrade(9).id;
    Glyphs.refreshActive();
    const glyph = (effects, level) => ({
      ...GlyphGenerator.startingGlyph({ actualLevel: level, rawLevel: level }),
      effects: makeGlyphEffectBitmask(effects),
    });
    const first = "powerpow";
    const second = "powermult";
    const third = "powerdimboost";
    const onlyFirst = glyph([first], 30);
    const shared = glyph([first, second, third], 30);
    const onlyLastTwo = glyph([second, third], 30);
    [onlyFirst, shared, onlyLastTwo].forEach(item => Glyphs.addToInventory(item));
    const reports = [];
    const notify = GameUI.notify;
    const originalSuccess = notify.success;
    const originalError = notify.error;
    notify.success = message => reports.push({ success: true, message });
    notify.error = message => reports.push({ success: false, message });
    const state = { ...panel.methods, effects: true, level: true, rarity: true, setName: () => "回归配置" };
    try {
      state.loadGlyphSet([glyph([first], 30), glyph([second], 29), glyph([third], 28)], 0);
      const equipped = [onlyFirst, onlyLastTwo, shared].map(item => Glyphs.active.includes(item));
      const firstSuccess = reports.at(-1)?.success;
      Glyphs.unequipAll();
      const restricted = { ...glyph(["effarigrm"], 30), type: "effarig" };
      Glyphs.addToInventory(restricted);
      player.celestials.pelle.doomed = true;
      PelleRifts.vacuum.totalFill = new Decimal("1e10");
      Glyphs.refreshActive();
      if (Glyphs.activeSlotCount !== 1) throw new Error("预设验收需要毁灭态已开放的基础符文槽");
      state.loadGlyphSet([{ ...restricted }], 0);
      return {
        equipped,
        firstSuccess,
        blockedAppearsMissing: reports.at(-1)?.success === false && reports.at(-1).message.includes("1 个"),
        blockedStaysInInventory: Glyphs.inventoryList.includes(restricted),
      };
    } finally {
      notify.success = originalSuccess;
      notify.error = originalError;
    }
  });
  expect(result).toEqual({
    equipped: [true, true, true], firstSuccess: true,
    blockedAppearsMissing: true, blockedStaysInInventory: true,
  });
});

test("同组五次现实保留基本符文词条覆盖与数量上限", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const missing = [];
    const level = { actualLevel: 10000, rawLevel: 10000 };
    for (const [bought, seed] of [false, true].flatMap(bought =>
      [7, 19, 43, 97, 271, 1013].map(seed => [bought, seed]))) {
      player.reality.upgradeBits = bought ? 1 << RealityUpgrade(17).id : 0;
      player.reality.initialSeed = seed;
      player.reality.seed = seed;
      player.reality.secondGaussian = 1e6;
      const rng = GlyphGenerator.getRNG(false);
      const coverage = {};
      for (let reality = 1; reality <= 5; reality++) {
        for (const glyph of GlyphGenerator.uniformGlyphs(level, rng, reality)) {
          coverage[glyph.type] = (coverage[glyph.type] ?? 0) | glyph.effects;
          const count = countValuesFromBitmask(glyph.effects);
          if (count > (bought ? 3 : 2)) missing.push({ seed, bought, type: glyph.type, count });
        }
      }
      for (const type of BASIC_GLYPH_TYPES) {
        const required = GlyphTypes[type].effects.reduce((mask, effect) => mask | (1 << effect.bitmaskIndex), 0);
        if ((coverage[type] & required) !== required) missing.push({ seed, type, required, coverage: coverage[type] });
      }
    }
    return missing;
  });
  expect(result).toEqual([]);
});

test("复兴页重新挂载后只有当前页处理购买刷新", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const refreshes = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: PerksTab, PerkNetwork } = await import("/src/components/tabs/perks/PerksTab.js");
    const Panel = Vue.extend(PerksTab);
    const first = new Panel().$mount();
    document.body.append(first.$el);
    first.$destroy();
    first.$el.remove();
    const current = new Panel().$mount();
    document.body.append(current.$el);

    let count = 0;
    const updatePerkColor = PerkNetwork.updatePerkColor;
    PerkNetwork.updatePerkColor = function() {
      count++;
      updatePerkColor.call(this);
    };
    try {
      EventHub.dispatch(GAME_EVENT.PERK_BOUGHT);
      await GameUI.flushPromise;
      const whileMounted = count;
      current.$destroy();
      current.$el.remove();
      EventHub.dispatch(GAME_EVENT.PERK_BOUGHT);
      await GameUI.flushPromise;
      return { whileMounted, afterUnmount: count - whileMounted };
    } finally {
      PerkNetwork.updatePerkColor = updatePerkColor;
    }
  });

  expect(refreshes).toEqual({ whileMounted: 1, afterUnmount: 0 });
});

test("现实弹窗一帧生成一次并按实际可选符文刷新预览", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: RealityModal } = await import("/src/components/modals/prestige/RealityModal.js");
    const ModalComponent = Vue.extend(RealityModal);
    for (let count = 1; count <= 24; count++) {
      player.realities = count;
      if (GlyphSelection.indexWithoutSTART > 0) break;
    }
    if (GlyphSelection.indexWithoutSTART === 0) throw new Error("没有选择到非首个候选");
    const widget = new ModalComponent().$mount();
    const glyphList = GlyphSelection.glyphList;
    const originalSeed = player.reality.seed;
    try {
      return [false, true].map(startOwned => {
        if (startOwned) player.reality.perks.add(Perk.firstPerk.id);
        const expectedGlyphs = GlyphSelection.upcomingGlyphs;
        widget.glyphs = expectedGlyphs.map(glyph => ({
          ...glyph,
          level: glyph.level - 1,
          effects: glyph.effects === 0 ? 1 : 0,
        }));
        const previews = widget.glyphs.slice();
        let generations = 0;
        GlyphSelection.glyphList = function(...args) {
          generations++;
          return glyphList.apply(this, args);
        };
        widget.update();
        GlyphSelection.glyphList = glyphList;
        const matches = widget.glyphs.every((glyph, index) =>
          glyph === previews[index] && glyph.level === expectedGlyphs[index].level &&
          glyph.effects === expectedGlyphs[index].effects);
        return { count: widget.glyphs.length, generations, matches, sameSeed: player.reality.seed === originalSeed };
      });
    } finally {
      GlyphSelection.glyphList = glyphList;
      widget.$destroy();
    }
  });
  expect(result).toEqual([
    { count: 1, generations: 1, matches: true, sameSeed: true },
    { count: 4, generations: 1, matches: true, sameSeed: true },
  ]);
});

test("莱特拉按钮可用键盘打开确认，毁灭状态仍拒绝", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: LaitelaRunButton } = await import("/src/components/tabs/celestial-laitela/LaitelaRunButton.js");
    const component = new (Vue.extend(LaitelaRunButton))().$mount();
    component.$el.style.cssText = "position:fixed; top:8px; left:8px; z-index:2";
    document.body.append(component.$el);
  });
  const action = page.locator("button.o-laitela-run-button");
  for (const key of ["Enter", "Space"]) {
    await action.focus();
    await action.press(key);
    await expect.poll(() => page.evaluate(() => Modal.celestials.isOpen)).toBe(true);
    await page.evaluate(() => Modal.hideAll());
  }
  await action.focus();
  const openedBeforeRefresh = await action.evaluate(button => {
    player.celestials.pelle.doomed = true;
    button.click();
    return Modal.celestials.isOpen;
  });
  expect(openedBeforeRefresh).toBe(false);
});

test("佩勒升级按钮的文案对应下一次操作", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    GameIntervals.stop();
    Pelle.cel.showBought = false;
    Pelle.cel.collapsed.upgrades = false;
    const { default: Panel } = await import("/src/components/tabs/celestial-pelle/PelleUpgradePanel.js");
    const view = new (Vue.extend(Panel))().$mount();
    document.body.append(view.$el);
  });
  const panel = page.locator(".l-pelle-panel-container");
  const show = panel.getByRole("button", { name: "显示已购买的升级", exact: true });
  await expect(show).toBeVisible();
  await show.evaluate(button => button.click());
  await page.evaluate(async () => {
    GameUI.update();
    await GameUI.flushPromise;
  });
  await expect(panel.getByRole("button", { name: "隐藏已购买的升级", exact: true })).toBeVisible();
  expect(await page.evaluate(() => Pelle.cel.showBought)).toBe(true);
});
