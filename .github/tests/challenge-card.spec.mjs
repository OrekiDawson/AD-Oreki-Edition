import { test, expect } from "@playwright/test";

test("双击已解锁的研究节点走永恒挑战的正式启动入口", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: ECTimeStudy } = await import("/src/components/tabs/time-studies/ECTimeStudy.js");
    const { default: SecretTimeStudy } = await import("/src/components/tabs/time-studies/SecretTimeStudy.js");
    player.options.confirmations.challenges = false;
    player.challenge.eternity.unlocked = 2;
    const Study = Vue.extend(ECTimeStudy);
    const widget = new Study({
      propsData: { setup: { study: TimeStudy.eternityChallenge(2), top: 0, left: 0 } },
    }).$mount();
    widget.$el.id = "challenge-study-start";
    widget.$el.style.cssText = "position:fixed;left:8px;top:8px;z-index:100000";
    document.body.append(widget.$el);
    player.secretUnlocks.viewSecretTS = true;
    const SecretStudy = Vue.extend(SecretTimeStudy);
    const secret = new SecretStudy({ propsData: { setup: { top: 0, left: 0 } } }).$mount();
    secret.$el.id = "secret-study-click";
    secret.$el.style.cssText = "position:fixed;left:8px;top:160px;z-index:100000";
    document.body.append(secret.$el);
  });
  const button = page.locator("#challenge-study-start");
  await expect(button).toContainText("双击以开始");
  await page.locator("#secret-study-click").click();
  await button.click();
  expect(await page.evaluate(() => player.challenge.eternity.current)).toBe(0);
  await button.dblclick();
  expect(await page.evaluate(() => player.challenge.eternity.current)).toBe(2);
});

test("挑战标题按实际挑战类型跳转，失败提示仅限永恒挑战四和十二", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: Header } = await import("/src/components/ui-modes/HeaderChallengeDisplay.js");
    player.realities = 1;
    player.dilation.studies = [1];
    const Display = Vue.extend(Header);
    const widget = new Display().$mount();
    widget.$el.id = "challenge-header-route";
    widget.$el.style.cssText = "position:fixed;left:8px;top:8px;z-index:100000;background:white";
    document.body.append(widget.$el);
    window.challengeHeaderProbe = widget;
  });
  const title = page.locator("#challenge-header-route .l-challenge-display");
  for (const [normal, infinity, eternity, dilation, tab, subtab, failable] of [
    [2, 0, 0, false, "challenges", "normal", false],
    [2, 0, 0, true, "challenges", "normal", false],
    [0, 3, 0, false, "challenges", "infinity", false],
    [0, 0, 4, false, "challenges", "eternity", true],
    [0, 0, 12, true, "challenges", "eternity", true],
    [0, 0, 1, true, "challenges", "eternity", false],
    [0, 0, 0, true, "eternity", "dilation", false],
  ]) {
    await page.evaluate(({ normal, infinity, eternity, dilation }) => {
      player.challenge.normal.current = normal;
      player.challenge.infinity.current = infinity;
      player.challenge.eternity.current = eternity;
      player.dilation.active = dilation;
      window.challengeHeaderProbe.update();
    }, { normal, infinity, eternity, dilation });
    await title.click();
    expect(await page.evaluate(() => ({
      tab: ui.view.tab, subtab: ui.view.subtab, failable: window.challengeHeaderProbe.isInFailableEC,
    }))).toEqual({ tab, subtab, failable });
  }
});

test("永恒挑战满级后移除下一档目标，仍显示完成次数", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    GameIntervals.stop();
    player.challenge.eternity.unlocked = 1;
    player.eternityChalls.eterc1 = EternityChallenge(1).maxCompletions - 1;
    Tab.challenges.eternity.show(true);
    GameUI.update();
  });
  const box = page.locator(".c-challenge-box--eternity")
    .filter({ has: page.getByText("永恒挑战1", { exact: true }) });
  await expect(box.getByText(/目标：/u)).toBeVisible();
  await expect(box.getByText("已完成 4 次")).toBeVisible();

  await page.evaluate(() => {
    player.eternityChalls.eterc1 = EternityChallenge(1).maxCompletions;
    GameUI.update();
  });
  await expect(box.getByText("已完成 5 次")).toBeVisible();
  await expect(box.getByText(/目标：/u)).toHaveCount(0);
  await expect(box.getByText("下一级", { exact: true })).toHaveCount(0);
});

test("揭示隐藏研究后立刻离开仍保留隐藏成就", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const state = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: SecretTimeStudy } = await import("/src/components/tabs/time-studies/SecretTimeStudy.js");
    const study = new (Vue.extend(SecretTimeStudy))({
      propsData: { setup: { top: 0, left: 0 } },
    }).$mount();
    document.body.append(study.$el);
    const unlockedBefore = SecretAchievement(21).isUnlocked;
    study.$el.click();
    study.$destroy();
    study.$el.remove();
    return {
      unlockedBefore,
      revealSaved: player.secretUnlocks.viewSecretTS,
      unlockedAfter: SecretAchievement(21).isUnlocked,
    };
  });
  expect(state).toEqual({ unlockedBefore: false, revealSaved: true, unlockedAfter: true });
});

test("旧档已揭示隐藏研究时补领未结算的成就", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const state = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: SecretTimeStudy } = await import("/src/components/tabs/time-studies/SecretTimeStudy.js");
    // 旧实现会在过渡前保存揭示标记，但此时还没有提交成就。
    player.secretUnlocks.viewSecretTS = true;
    const unlockedBefore = SecretAchievement(21).isUnlocked;
    const study = new (Vue.extend(SecretTimeStudy))({
      propsData: { setup: { top: 0, left: 0 } },
    }).$mount();
    const unlockedAfter = SecretAchievement(21).isUnlocked;
    study.$destroy();
    return { unlockedBefore, unlockedAfter };
  });
  expect(state).toEqual({ unlockedBefore: false, unlockedAfter: true });
});
