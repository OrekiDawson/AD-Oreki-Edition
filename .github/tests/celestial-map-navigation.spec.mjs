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
