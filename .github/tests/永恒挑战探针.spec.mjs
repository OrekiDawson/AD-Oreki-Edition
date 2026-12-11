import { expect, test } from "@playwright/test";

test("挑战九采样不会修改游戏记录的入口资源峰值", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const readings = await page.evaluate(async () => {
    GameIntervals.stop();
    const { installOrekiEcProbe } = await import("/src/core/oreki-ec-probe.js");
    const study = TimeStudy.eternityChallenge(9);
    const probe = installOrekiEcProbe({ intervalMs: 50 });
    const sample = () => {
      const count = window.__orekiEcProbe.length;
      probe.context.lastSampleAt = -1_000;
      EventHub.logic.dispatch(GAME_EVENT.GAME_TICK_AFTER, []);
      if (window.__orekiEcProbe.length !== count + 1) throw new Error("未生成唯一探针样本");
      const latest = window.__orekiEcProbe.at(-1);
      return {
        live: latest.infPowerL,
        recorded: latest.ecReqCached9L,
        projected: latest.ecReqCur9L,
        cacheAfterSample: study.cachedCurrentRequirement?.log10() ?? null,
      };
    };
    try {
      study.invalidateRequirement();
      Currency.infinityPower.value = new Decimal("1e62");
      const uncached = sample();
      Currency.infinityPower.value = new Decimal("1e15");
      study.invalidateRequirement();
      study.requirementCurrent;
      Currency.infinityPower.value = new Decimal("1e62");
      const liveAboveCache = sample();
      Currency.infinityPower.value = new Decimal("1e9");
      return { uncached, liveAboveCache, liveBelowCache: sample() };
    } finally {
      probe.stop();
    }
  });
  expect(readings).toEqual({
    uncached: { live: 62, recorded: null, projected: 62, cacheAfterSample: null },
    liveAboveCache: { live: 62, recorded: 15, projected: 62, cacheAfterSample: 15 },
    liveBelowCache: { live: 9, recorded: 15, projected: 15, cacheAfterSample: 15 },
  });
});
