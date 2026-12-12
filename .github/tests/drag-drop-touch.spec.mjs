import { expect, test } from "@playwright/test";

const fixture = `
  <!doctype html>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    #source, #drop-zone { width: 90px; height: 70px; }
    #drop-zone { position: absolute; left: 140px; top: 8px; }
    #plain { position: absolute; top: 100px; height: 70px; width: 90px; }
  </style>
  <button id="source" draggable="true">可拖动</button>
  <div id="drop-zone">放置区</div>
  <div id="plain">普通内容</div>
  <script type="module" src="/modules/drag-drop-touch.js"></script>
`;

test.beforeEach(async ({ page }) => {
  await page.route("**/drag-touch-fixture", route => route.fulfill({ contentType: "text/html", body: fixture }));
  await page.goto("/drag-touch-fixture");
  await page.evaluate(() => {
    const source = document.querySelector("#source");
    const target = document.querySelector("#drop-zone");
    const plain = document.querySelector("#plain");
    const events = [];
    const state = { events, cancelStart: false, cancelRelease: false };
    for (const name of ["click", "contextmenu", "dragstart", "dragend"]) {
      source.addEventListener(name, event => {
        events.push(name);
        if (name !== "dragstart") return;
        if (state.cancelStart) {
          event.preventDefault();
          return;
        }
        const transfer = event.dataTransfer;
        transfer.setData("text/plain", "旧值");
        transfer.setData("text/uri-list", "https://example.test/");
        transfer.clearData("text/uri-list");
        state.filteredTypes = transfer.types;
        transfer.clearData();
        state.emptyTypes = transfer.types;
        transfer.setData("text/plain", "新值");
      });
    }

    source.addEventListener("mouseup", event => {
      events.push("mouseup");
      if (state.cancelRelease) event.preventDefault();
    });
    for (const name of ["dragenter", "dragover", "drop"]) {
      target.addEventListener(name, event => {
        events.push(name);
        if (name === "dragover") event.preventDefault();
        if (name === "drop") state.dropped = event.dataTransfer.getData("text/plain");
      });
    }
    plain.addEventListener("mousemove", () => events.push("scroll-mousemove"));
    window.dragProbe = {
      state,
      emit(name, target, identifier = 1, currentLocation = target) {
        const element = document.getElementById(target);
        const bounds = document.getElementById(currentLocation).getBoundingClientRect();
        const x = bounds.x + bounds.width / 2;
        const y = bounds.y + bounds.height / 2;
        const touch = new Touch({
          identifier, target: element, clientX: x, clientY: y, pageX: x, pageY: y,
        });
        const touches = name === "touchend" || name === "touchcancel" ? [] : [touch];
        element.dispatchEvent(new TouchEvent(name, { bubbles: true, cancelable: true, touches, changedTouches: [touch] }));
      },
    };
  });
});

test("取消触摸、正常点按及普通滚动互不串用手势状态", async ({ page }) => {
  const events = await page.evaluate(() => {
    dragProbe.emit("touchstart", "source");
    dragProbe.emit("touchcancel", "source");
    dragProbe.emit("touchstart", "source", 2);
    dragProbe.emit("touchend", "source", 2);
    dragProbe.emit("touchmove", "plain", 3);
    dragProbe.emit("touchend", "plain", 3);
    return dragProbe.state.events;
  });
  expect(events).toEqual(["mouseup", "click"]);
});

test("原生处理取消拖动或取消释放时都清理拖影", async ({ page }) => {
  const result = await page.evaluate(() => {
    dragProbe.state.cancelStart = true;
    dragProbe.emit("touchstart", "source");
    dragProbe.emit("touchmove", "source", 1, "drop-zone");
    dragProbe.emit("touchend", "source", 1, "drop-zone");
    const afterCancelStart = dragProbe.state.events.splice(0);
    const countAfterCancel = document.querySelectorAll("button").length;

    dragProbe.state.cancelStart = false;
    dragProbe.state.cancelRelease = true;
    dragProbe.emit("touchstart", "source", 2);
    dragProbe.emit("touchmove", "source", 2, "drop-zone");
    dragProbe.emit("touchend", "source", 2, "drop-zone");
    const afterCancelRelease = dragProbe.state.events.splice(0);
    const countAfterRelease = document.querySelectorAll("button").length;

    dragProbe.state.cancelRelease = false;
    dragProbe.emit("touchstart", "source", 3);
    dragProbe.emit("touchmove", "source", 3, "drop-zone");
    dragProbe.emit("touchcancel", "source", 3, "drop-zone");
    return {
      afterCancelStart,
      countAfterCancel,
      afterCancelRelease,
      countAfterRelease,
      afterCancelTouch: dragProbe.state.events,
      countAfterTouch: document.querySelectorAll("button").length,
    };
  });
  expect(result).toEqual({
    afterCancelStart: ["dragstart"],
    countAfterCancel: 1,
    afterCancelRelease: ["dragstart", "dragenter", "dragover", "mouseup", "dragend"],
    countAfterRelease: 1,
    afterCancelTouch: ["dragstart", "dragenter", "dragover", "dragend"],
    countAfterTouch: 1,
  });
});

test("进入目标一次且清除拖放数据后仍可完成放置", async ({ page }) => {
  const state = await page.evaluate(() => {
    dragProbe.emit("touchstart", "source");
    dragProbe.emit("touchmove", "source", 1, "drop-zone");
    dragProbe.emit("touchmove", "source", 1, "drop-zone");
    dragProbe.emit("touchend", "source", 1, "drop-zone");
    return dragProbe.state;
  });
  expect(state.events).toEqual(["dragstart", "dragenter", "dragover", "dragover", "mouseup", "drop", "dragend"]);
  expect(state.filteredTypes).toEqual(["text/plain"]);
  expect(state.emptyTypes).toEqual([]);
  expect(state.dropped).toBe("新值");
});

test("上一次点按的计时器不能提前触发本次长按", async ({ page }) => {
  const start = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await page.evaluate(() => {
    dragProbe.emit("touchstart", "source");
    dragProbe.emit("touchend", "source");
  });
  await page.clock.runFor(500);
  await page.evaluate(() => dragProbe.emit("touchstart", "source", 2));
  await page.clock.runFor(500);
  expect(await page.evaluate(() => dragProbe.state.events)).toEqual(["mouseup", "click"]);
  await page.clock.runFor(400);
  expect(await page.evaluate(() => dragProbe.state.events)).toEqual(["mouseup", "click", "contextmenu"]);
});
