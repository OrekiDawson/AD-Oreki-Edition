import { expect, test } from "@playwright/test";

const SVG = `<!doctype html><meta charset=utf-8>
<svg id="map" xmlns="http://www.w3.org/2000/svg" width="300" height="240" viewBox="0 0 300 240">
  <g><rect x="12" y="12" width="275" height="215"/></g>
</svg>`;

test.beforeEach(async ({ page }) => {
  await page.route("**/celestial-map-fixture", route => route.fulfill({ contentType: "text/html", body: SVG }));
  await page.goto("/celestial-map-fixture");
});

test("天神地图只在滚轮提供垂直位移时缩放", async ({ page }) => {
  const observation = await page.evaluate(async () => {
    const { default: createMap } = await import("/modules/svg-pan-zoom.js");
    const svg = document.querySelector("#map");
    const map = createMap(svg, { fit: false, center: false });
    const before = map.getZoom();

    function wheel(deltaX, deltaY) {
      const result = new WheelEvent("wheel", {
        deltaX, deltaY, bubbles: true, cancelable: true, clientX: 70, clientY: 70,
      });
      svg.dispatchEvent(result);
      return result.defaultPrevented;
    }

    const horizontalPrevented = wheel(24, 0);
    const afterHorizontal = map.getZoom();
    const verticalPrevented = wheel(0, -24);
    return { before, afterHorizontal, afterVertical: map.getZoom(), horizontalPrevented, verticalPrevented };
  });

  expect(observation.afterHorizontal).toBe(observation.before);
  expect(observation.horizontalPrevented).toBe(false);
  expect(observation.afterVertical).toBeGreaterThan(observation.before);
  expect(observation.verticalPrevented).toBe(true);
});

test("绕点缩放先核对原平移，再一次提交获准的矩阵", async ({ page }) => {
  const observation = await page.evaluate(async () => {
    const { default: createMap } = await import("/modules/svg-pan-zoom.js");
    const map = createMap(document.querySelector("#map"), { fit: false, center: false });
    map.pan({ x: 17, y: 22 });
    const original = map.getPan();
    const zoom = map.getZoom();
    const calls = [];
    map.setBeforePan((before, target) => {
      calls.push({ event: "beforePan", before, target });
      return false;
    });
    map.setOnZoom(scale => calls.push({ event: "zoom", scale, pan: map.getPan() }));
    map.setOnPan(pan => calls.push({ event: "pan", pan }));

    map.zoomAtPointBy(1.5, { x: 90, y: 120 });
    return { original, final: map.getPan(), beforeZoom: zoom, finalZoom: map.getZoom(), calls };
  });

  expect(observation.calls.map(call => call.event)).toEqual(["beforePan", "zoom"]);
  expect(observation.calls[0].before).toEqual(observation.original);
  expect(observation.calls[0].target).not.toEqual(observation.original);
  expect(observation.final).toEqual(observation.original);
  expect(observation.calls[1].pan).toEqual(observation.final);
  expect(observation.finalZoom).toBeCloseTo(observation.beforeZoom * 1.5);
});

test("贴边缩小时按获准的新倍率应用数值限位", async ({ page }) => {
  const observation = await page.evaluate(async () => {
    const { default: createMap } = await import("/modules/svg-pan-zoom.js");
    const map = createMap(document.querySelector("#map"), { fit: false, center: false });
    map.zoom(1.5);
    const { width, height, viewBox } = map.getSizes();
    const boundary = scale => ({
      x: width - (viewBox.x + viewBox.width) * scale,
      y: height - (viewBox.y + viewBox.height) * scale,
    });
    const oldPan = boundary(map.getSizes().realZoom);
    map.pan(oldPan);

    let callback;
    map.setBeforePan((original, requested, approvedScale) => {
      const previousScale = map.getSizes().realZoom;
      const limited = boundary(approvedScale ?? previousScale);
      callback = { original, requested, approvedScale, previousScale };
      return limited;
    });
    map.zoomAtPointBy(0.85, { x: 0, y: 0 });
    const scale = map.getSizes().realZoom;
    return { oldPan, callback, scale, expected: boundary(scale), final: map.getPan() };
  });
  expect(observation.callback.original).toEqual(observation.oldPan);
  expect(observation.callback.approvedScale).toBeCloseTo(observation.scale);
  expect(observation.callback.previousScale).toBeGreaterThan(observation.scale);
  expect(observation.callback.requested.x).toBeLessThan(observation.expected.x);
  expect(observation.final).toEqual(observation.expected);
});

test("地图外层经过 CSS 缩放时仍跟随指针的屏幕位移", async ({ page }) => {
  const start = await page.evaluate(async () => {
    const { default: createMap } = await import("/modules/svg-pan-zoom.js");
    const svg = document.querySelector("#map");
    const wrapper = document.createElement("div");
    wrapper.style.transform = "scale(1.5)";
    wrapper.style.transformOrigin = "0 0";
    svg.before(wrapper);
    wrapper.append(svg);
    const map = createMap(svg, { fit: false, center: false, dblClickZoomEnabled: false });
    map.zoom(1.2);
    window.readPan = () => map.getPan();
    const bounds = svg.getBoundingClientRect();
    return { x: bounds.left + 70, y: bounds.top + 70, pan: map.getPan() };
  });
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 60, start.y + 30, { steps: 3 });
  await page.mouse.up();
  const end = await page.evaluate(() => window.readPan());
  expect(end.x - start.pan.x).toBeCloseTo(40);
  expect(end.y - start.pan.y).toBeCloseTo(20);
});

test("天神地图忽略缺失和不可逆的矩阵，恢复后继续响应", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const observed = await page.evaluate(async () => {
    const { default: createMap } = await import("/modules/svg-pan-zoom.js");
    const svg = document.querySelector("#map");
    const map = createMap(svg, { fit: false, center: false, dblClickZoomEnabled: false });
    const nativeScreenMatrix = svg.getScreenCTM.bind(svg);
    const state = () => ({ pan: map.getPan(), zoom: map.getZoom() });
    const original = state();
    function mouse(type, x, y) {
      svg.dispatchEvent(new MouseEvent(type, { button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    }
    function drag() {
      mouse("mousedown", 50, 50);
      mouse("mousemove", 80, 70);
      mouse("mouseup", 80, 70);
    }

    svg.getScreenCTM = () => null;
    drag();
    const hidden = state();

    svg.getScreenCTM = nativeScreenMatrix;
    mouse("mousedown", 50, 50);
    svg.style.transform = "scale(0)";
    mouse("mousemove", 80, 70);
    const collapsedWhileDragging = state();
    mouse("mouseup", 80, 70);
    drag();
    const wheel = new WheelEvent("wheel", { deltaY: -1, clientX: 80, clientY: 70, bubbles: true, cancelable: true });
    svg.dispatchEvent(wheel);
    const collapsed = state();
    svg.style.transform = "";
    drag();
    return { original, hidden, collapsed, collapsedWhileDragging, recovered: state(), wheelPrevented: wheel.defaultPrevented };
  });
  expect(errors).toEqual([]);
  expect(observed.hidden).toEqual(observed.original);
  expect(observed.collapsedWhileDragging).toEqual(observed.original);
  expect(observed.collapsed).toEqual(observed.original);
  expect(observed.wheelPrevented).toBe(false);
  expect(observed.recovered.pan.x - observed.original.pan.x).toBeCloseTo(30);
  expect(observed.recovered.pan.y - observed.original.pan.y).toBeCloseTo(20);
  expect(observed.recovered.zoom).toBe(observed.original.zoom);
});

test("无效按下不参与双击，恢复后的首次有效按下可拖动", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { default: createMap } = await import("/modules/svg-pan-zoom.js");
    const svg = document.querySelector("#map");
    const map = createMap(svg, { fit: false, center: false });
    const getScreenMatrix = svg.getScreenCTM.bind(svg);
    const initial = map.getZoom();
    function mouse(type, point, detail = 1) {
      svg.dispatchEvent(new MouseEvent(type, {
        button: 0, clientX: point.x, clientY: point.y, detail, bubbles: true, cancelable: true,
      }));
    }

    const start = { x: 80, y: 80 };
    const end = { x: 110, y: 95 };
    svg.getScreenCTM = () => null;
    mouse("mousedown", start);
    mouse("mouseup", start);
    svg.getScreenCTM = getScreenMatrix;
    mouse("mousedown", start, 2);
    mouse("mousemove", end, 0);
    mouse("mouseup", end, 2);
    const afterDrag = { pan: map.getPan(), zoom: map.getZoom() };

    mouse("mousedown", end);
    mouse("mouseup", end);
    mouse("mousedown", end, 2);
    mouse("mouseup", end, 2);
    return { initial, afterDrag, afterDoubleClick: map.getZoom() };
  });
  expect(result.afterDrag.zoom).toBe(result.initial);
  expect(result.afterDrag.pan.x).toBeCloseTo(30);
  expect(result.afterDrag.pan.y).toBeCloseTo(15);
  expect(result.afterDoubleClick).toBeGreaterThan(result.initial);
});

test("天神地图没有有效坐标时仍遵循按下事件的默认行为设置", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { default: createMap } = await import("/modules/svg-pan-zoom.js");
    const svg = document.querySelector("#map");
    svg.getScreenCTM = () => null;
    return [true, false].map(preventMouseEventsDefault => {
      const map = createMap(svg, { eventsListenerElement: document.body, preventMouseEventsDefault });
      const events = [
        new MouseEvent("mousedown", { button: 0, bubbles: true, cancelable: true }),
        new TouchEvent("touchstart", { bubbles: true, cancelable: true }),
      ];
      for (const event of events) document.body.dispatchEvent(event);
      map.destroy();
      return events.map(event => event.defaultPrevented);
    });
  });
  expect(result).toEqual([[true, true], [false, false]]);
});
