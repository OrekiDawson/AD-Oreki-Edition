import { expect, test } from "@playwright/test";

test("UI events coalesce the current batch and deliver reentrant events in the next batch", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    await GameUI.flushPromise;
    const listener = {};
    const uiEvents = [];
    const logicEvents = [];
    const refreshed = "test:refresh";
    const intervening = "test:intervening";
    const followUp = "test:follow-up";
    EventHub.logic.on(refreshed, ([value]) => logicEvents.push(value), listener);
    EventHub.ui.on(refreshed, ([value]) => uiEvents.push(value), listener);
    EventHub.ui.on(intervening, () => {
      uiEvents.push("intervening");
      EventHub.dispatch(followUp);
    }, listener);
    EventHub.ui.on(followUp, () => uiEvents.push("follow-up"), listener);
    EventHub.ui.on(GAME_EVENT.UPDATE, () => uiEvents.push("update"), listener);
    try {
      EventHub.dispatch(refreshed, "first");
      EventHub.dispatch(intervening);
      EventHub.dispatch(refreshed, "last");
      GameUI.update();
      GameUI.update();
      await GameUI.flushPromise;
      await GameUI.flushPromise;
      return { uiEvents, logicEvents };
    } finally {
      EventHub.ui.offAll(listener);
      EventHub.logic.offAll(listener);
    }
  });
  expect(result).toEqual({
    uiEvents: ["intervening", "last", "update", "follow-up", "update"],
    logicEvents: ["first", "last"],
  });
});
