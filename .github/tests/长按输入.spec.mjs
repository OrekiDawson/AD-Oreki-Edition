import { expect, test } from "@playwright/test";

test("长按只接受主键，滚动后的触摸沿用视口坐标并可点到子元素", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();

  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    const hits = [];
    const app = new Vue({
      render(create) {
        return create("button", {
          attrs: { id: "long-press-test" },
          style: { position: "fixed", top: "150px", left: "20px", zIndex: 99999, padding: "15px" },
          directives: [{ name: "long-press", value: { delay: 25 } }],
          on: { longpress: () => hits.push("长按") },
        }, [create("span", "长按区域")]);
      },
    }).$mount();
    document.body.appendChild(app.$el);
    const button = app.$el;
    const child = button.firstElementChild;
    const wait = () => new Promise(resolve => setTimeout(resolve, 80));
    for (const mouseButton of [2, 1]) {
      child.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: mouseButton }));
      await wait();
      child.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
    }
    const afterSecondaryButtons = hits.length;
    child.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
    await wait();
    child.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
    const afterPrimaryButton = hits.length;

    const bounds = child.getBoundingClientRect();
    const touch = new Touch({
      identifier: 0, target: child, clientX: bounds.x + bounds.width / 2, clientY: bounds.y + bounds.height / 2,
      pageX: bounds.x + bounds.width / 2, pageY: bounds.y + bounds.height / 2 + 700,
    });
    for (const type of ["touchstart", "touchmove"]) {
      child.dispatchEvent(new TouchEvent(type, {
        bubbles: true, cancelable: true, changedTouches: [touch], touches: [touch], targetTouches: [touch],
      }));
    }
    await wait();
    const afterTouchMove = hits.length;
    app.$destroy();
    button.remove();
    return { afterSecondaryButtons, afterPrimaryButton, afterTouchMove };
  });

  expect(result).toEqual({ afterSecondaryButtons: 0, afterPrimaryButton: 1, afterTouchMove: 2 });
});
