import { expect, test } from "@playwright/test";

test("分帧渲染时最后一行仍按原始行号判断毁灭前可见性", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const rendered = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: AchievementsTab } = await import(
      "/src/components/tabs/normal-achievements/NormalAchievementsTab.js"
    );
    const renderRows = async doomed => {
      player.celestials.pelle.doomed = doomed;
      const tab = new (Vue.extend(AchievementsTab))().$mount();
      document.body.append(tab.$el);
      cancelAnimationFrame(tab.renderAnimationId);
      try {
        // 模拟其余较早的行仍在动画帧队列中的状态。
        tab.renderedRowIndices = [0, 17];
        await Vue.nextTick();
        await GameUI.flushPromise;
        return [...tab.$el.querySelectorAll(".l-achievement-grid__row")].map(row => ({
          visible: row.querySelectorAll(".o-achievement:not(.o-achievement--hidden)").length,
          obscured: row.querySelectorAll(".o-achievement--hidden").length,
        }));
      } finally {
        tab.$destroy();
        tab.$el.remove();
      }
    };
    const wasDoomed = player.celestials.pelle.doomed;
    try {
      return { beforeDoom: await renderRows(false), afterDoom: await renderRows(true) };
    } finally {
      player.celestials.pelle.doomed = wasDoomed;
    }
  });
  const visibleRow = { visible: 8, obscured: 0 };
  expect(rendered.beforeDoom).toEqual([visibleRow, { visible: 0, obscured: 8 }]);
  expect(rendered.afterDoom).toEqual([visibleRow, visibleRow]);
});

test("成就 135 按每秒计数频率判定严格边界", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const outcomes = await page.evaluate(() => {
    GameIntervals.stop();
    const tickspeed = Object.getOwnPropertyDescriptor(Tickspeed, "current");
    const achievement = Achievement(135);
    const threshold = new Decimal("1e8296262");
    try {
      return ["2e-8296259", "1e-8296259", "5e-8296260"].map(milliseconds => {
        achievement.lock();
        Object.defineProperty(Tickspeed, "current", {
          configurable: true, get: () => new Decimal(milliseconds),
        });
        achievement.tryUnlock();
        return { exceedsThreshold: Tickspeed.perSecond.gt(threshold), unlocked: achievement.isUnlocked };
      });
    } finally {
      Object.defineProperty(Tickspeed, "current", tickspeed);
    }
  });
  expect(outcomes).toEqual([
    { exceedsThreshold: false, unlocked: false },
    { exceedsThreshold: false, unlocked: false },
    { exceedsThreshold: true, unlocked: true },
  ]);
});
