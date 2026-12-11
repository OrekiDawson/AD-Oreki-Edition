import { expect, test } from "@playwright/test";

async function mountSlider(page, options) {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async options => {
    GameIntervals.stop();
    const { default: Slider } = await import("/src/components/SliderComponent.js");
    const app = new Vue({
      data: () => ({ value: options.value }),
      render(create) {
        return create("section", [
          create(Slider, {
            ref: "slider", props: { ...options, value: this.value, width: "270px" },
            on: { input: value => { this.value = value; } },
          }),
          create("button", { attrs: { id: "slider-outside" } }, "滑块外部"),
        ]);
      },
    }).$mount();
    app.$el.id = "slider-probe";
    Object.assign(app.$el.style, {
      position: "fixed", top: "130px", left: "40px", background: "#fff", zIndex: 10000,
    });
    document.body.append(app.$el);
    window.sliderProbe = app;
    await Vue.nextTick();
  }, options);
}

test("单值滑块取消触摸后重新接收外部值，点击外部后释放方向键", async ({ page }) => {
  await mountSlider(page, { value: 40, useKeyboard: true });
  const dot = page.locator("#slider-probe .l-ad-slider__dot");
  const target = await dot.boundingBox();
  const x = target.x + target.width / 2;
  const y = target.y + target.height / 2;
  const touch = await page.context().newCDPSession(page);
  const point = { x, y, id: 1 };
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...point, x: x + 20 }] });
  await expect(dot).toHaveClass(/--dragging/u);
  await touch.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await page.evaluate(() => { window.sliderProbe.value = 45; });
  await expect(dot).not.toHaveClass(/--dragging/u);
  await expect.poll(() => page.evaluate(() => window.sliderProbe.$refs.slider.getValue())).toBe(45);

  await dot.click();
  const afterClick = await page.evaluate(() => window.sliderProbe.value);
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => window.sliderProbe.value)).toBe(afterClick + 1);
  await page.locator("#slider-outside").click();
  const outside = await page.evaluate(() => window.sliderProbe.value);
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => window.sliderProbe.value)).toBe(outside);
});

test("取消惰性滑块的拖动会还原已提交值", async ({ page }) => {
  await mountSlider(page, { value: 40, lazy: true });
  const dot = page.locator("#slider-probe .l-ad-slider__dot");
  const bounds = await dot.boundingBox();
  const point = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2, id: 1 };
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...point, x: point.x + 40 }] });
  const displayed = () => page.evaluate(() => window.sliderProbe.$refs.slider.getValue());
  await expect.poll(displayed).toBeGreaterThan(40);
  await touch.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await expect.poll(displayed).toBe(40);
  expect(await page.evaluate(() => window.sliderProbe.value)).toBe(40);
});

test("第二触点的移动、取消和结束不影响惰性滑块的原拖动", async ({ page }) => {
  await mountSlider(page, { value: 40, lazy: true, stopPropagation: true });
  const result = await page.evaluate(() => {
    const app = window.sliderProbe;
    const slider = app.$refs.slider;
    const handle = app.$el.querySelector(".l-ad-slider__dot");
    const bounds = handle.getBoundingClientRect();
    const makeTouch = (identifier, offset) => new Touch({
      identifier, target: handle, clientX: bounds.x + bounds.width / 2 + offset,
      clientY: bounds.y + bounds.height / 2,
    });
    const dispatch = (type, changedTouches, touches) => handle.dispatchEvent(new TouchEvent(type, {
      bubbles: true, cancelable: true, changedTouches, touches, targetTouches: touches,
    }));
    const bubbledStarts = [];
    app.$el.addEventListener("touchstart", event => bubbledStarts.push(event.changedTouches[0].identifier));
    const start = makeTouch(0, 0);
    const second = makeTouch(1, -30);
    const dragged = makeTouch(0, 40);
    dispatch("touchstart", [start], [start]);
    dispatch("touchmove", [dragged], [dragged]);
    const draggedValue = slider.getValue();
    dispatch("touchstart", [second], [dragged, second]);
    dispatch("touchmove", [second], [second, dragged]);
    const valueAfterSecondMoved = slider.getValue();
    dispatch("touchcancel", [second], [dragged]);
    dispatch("touchstart", [second], [dragged, second]);
    dispatch("touchend", [second], [dragged]);
    const beforeOwnerEnd = { displayed: slider.getValue(), committed: app.value };
    dispatch("touchend", [dragged], []);
    return { draggedValue, valueAfterSecondMoved, beforeOwnerEnd, committed: app.value, bubbledStarts };
  });
  expect(result.draggedValue).toBeGreaterThan(40);
  expect(result.valueAfterSecondMoved).toBe(result.draggedValue);
  expect(result.beforeOwnerEnd).toEqual({ displayed: result.draggedValue, committed: 40 });
  expect(result.committed).toBe(result.draggedValue);
  expect(result.bubbledStarts).toEqual([]);
});

test("范围滑块销毁时停止合并提示的轮询", async ({ page }) => {
  await mountSlider(page, { value: [10, 70], speed: 1 });
  const result = await page.evaluate(() => {
    const app = window.sliderProbe;
    const slider = app.$refs.slider;
    const track = slider.$refs.elem;
    const bounds = track.getBoundingClientRect();
    track.dispatchEvent(new MouseEvent("click", {
      bubbles: true, clientX: bounds.x + bounds.width / 2, clientY: bounds.y + bounds.height / 2,
    }));
    const { tooltipInterval, tooltipTimeout } = slider;
    const clearInterval = window.clearInterval;
    const clearTimeout = window.clearTimeout;
    const clearedIntervals = [];
    const clearedTimeouts = [];
    window.clearInterval = id => {
      clearedIntervals.push(id);
      clearInterval(id);
    };
    window.clearTimeout = id => {
      clearedTimeouts.push(id);
      clearTimeout(id);
    };
    try {
      app.$destroy();
    } finally {
      window.clearInterval = clearInterval;
      window.clearTimeout = clearTimeout;
    }
    return {
      intervalReleased: Number.isInteger(tooltipInterval) && clearedIntervals.includes(tooltipInterval),
      timeoutReleased: Number.isInteger(tooltipTimeout) && clearedTimeouts.includes(tooltipTimeout),
    };
  });
  expect(result).toEqual({ intervalReleased: true, timeoutReleased: true });
});
