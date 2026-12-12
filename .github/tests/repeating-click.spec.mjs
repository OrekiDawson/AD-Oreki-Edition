import { expect, test } from "@playwright/test";

test("unbinding controls cancels only their own press, including removal during a repeat", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(() => {
    const element = document.createElement("div");
    document.body.append(element);
    window.repeatingClickProbe = { repeated: 0, clicked: 0 };
    new Vue({
      el: element,
      data: { otherVisible: true },
      template: `
        <div id="repeating-click-probe">
          <button v-if="otherVisible" v-repeating-click="{ delay: 50 }">Other</button>
          <button v-repeating-click="{ delay: 50 }" @repeatclick="repeat" @firstclick="click">Target</button>
        </div>`,
      methods: {
        repeat() {
          window.repeatingClickProbe.repeated++;
          if (window.repeatingClickProbe.repeated === 1) this.otherVisible = false;
          else this.$destroy();
        },
        click() {
          window.repeatingClickProbe.clicked++;
        },
      },
    });
  });
  const controls = page.locator("#repeating-click-probe");
  const target = controls.getByRole("button", { name: "Target" });
  await target.dispatchEvent("mousedown", { button: 0 });
  await expect(controls.getByRole("button", { name: "Other" })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.repeatingClickProbe.repeated)).toBe(2);
  await target.dispatchEvent("click", { button: 0 });
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.repeatingClickProbe)).toEqual({ repeated: 2, clicked: 0 });
});
