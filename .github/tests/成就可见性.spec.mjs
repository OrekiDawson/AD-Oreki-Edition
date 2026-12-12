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

test("成就列表快速切换后只保留最新渲染帧，离开时全部取消", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const counts = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: AchievementsTab } = await import(
      "/src/components/tabs/normal-achievements/NormalAchievementsTab.js"
    );
    const originalRequest = window.requestAnimationFrame;
    const originalCancel = window.cancelAnimationFrame;
    const pending = new Set();
    window.requestAnimationFrame = callback => {
      const id = originalRequest(time => {
        pending.delete(id);
        callback(time);
      });
      pending.add(id);
      return id;
    };
    window.cancelAnimationFrame = id => {
      pending.delete(id);
      originalCancel(id);
    };
    const tab = new (Vue.extend(AchievementsTab))();
    try {
      tab.hideCompletedRows = true;
      await Vue.nextTick();
      tab.hideCompletedRows = false;
      await Vue.nextTick();
      const whileMounted = pending.size;
      tab.$destroy();
      return { whileMounted, afterDestroy: pending.size };
    } finally {
      for (const id of pending) originalCancel(id);
      window.requestAnimationFrame = originalRequest;
      window.cancelAnimationFrame = originalCancel;
    }
  });
  expect(counts).toEqual({ whileMounted: 1, afterDestroy: 0 });
});

test("查询新闻已读状态不会将未读消息写进存档", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const readings = await page.evaluate(() => {
    GameIntervals.stop();
    const width = NewsHandler.BITS_PER_MASK;
    player.news.seen = { a: [0] };
    const before = JSON.stringify(player.news);
    const pending = NewsHandler.hasSeenNews("a1");
    const atBoundary = NewsHandler.hasSeenNews("a" + width);
    const kept = before === JSON.stringify(player.news);
    NewsHandler.addSeenNews("a1");
    return { pending, atBoundary, kept, explicitlySeen: NewsHandler.hasSeenNews("a1") };
  });
  expect(readings).toEqual({ pending: false, atBoundary: false, kept: true, explicitlySeen: true });
});
