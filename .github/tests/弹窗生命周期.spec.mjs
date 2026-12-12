import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
});

test("替换消息后保护新的优先级，事件关闭后可再次显示普通消息", async ({ page }) => {
  const result = await page.evaluate(() => {
    Modal.hideAll();
    Modal.message.show("普通消息", {}, 1);
    Modal.message.show("优先消息", { closeEvent: GAME_EVENT.BIG_CRUNCH_AFTER }, 3);
    Modal.message.show("应被延后的消息", { closeEvent: GAME_EVENT.ETERNITY_RESET_AFTER }, 2);
    const visible = ui.view.modal.current.message;

    EventHub.ui.dispatch(GAME_EVENT.BIG_CRUNCH_AFTER);
    const closedByEvent = ui.view.modal.current === undefined;
    Modal.message.show("下一条普通消息", {}, 0);
    return { visible, closedByEvent, next: ui.view.modal.current?.message };
  });

  expect(result).toEqual({ visible: "优先消息", closedByEvent: true, next: "下一条普通消息" });
});

test("手动关闭弹窗释放该次事件订阅，重开后只留当前订阅", async ({ page }) => {
  const counts = await page.evaluate(() => {
    Modal.hideAll();
    const matchingListeners = () => EventHub.ui._handlers[GAME_EVENT.GAME_LOAD]
      ?.filter(handler => handler.target === Modal.confirmationOptions.component).length ?? 0;
    const before = matchingListeners();
    Modal.confirmationOptions.show({ closeEvent: GAME_EVENT.GAME_LOAD });
    const opened = matchingListeners();
    Modal.hide();
    const closed = matchingListeners();
    Modal.confirmationOptions.show({ closeEvent: GAME_EVENT.GAME_LOAD });
    const reopened = matchingListeners();
    EventHub.ui.dispatch(GAME_EVENT.GAME_LOAD);
    return { before, opened, closed, reopened, ended: matchingListeners() };
  });

  expect(counts).toEqual({ before: 0, opened: 1, closed: 0, reopened: 1, ended: 0 });
});
