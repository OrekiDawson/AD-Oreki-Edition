import { expect, test } from "@playwright/test";

test("公式问号只打开图表，点击升级才会扣除无限点数", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    GameIntervals.stop();
    Currency.infinityPoints.value = new Decimal(10);
    const { default: InfinityUpgradeButton } = await import("/src/components/InfinityUpgradeButton.js");
    const upgrade = InfinityUpgrade.totalTimeMult;
    if (!upgrade.canBeBought) throw new Error("无限升级夹具无法实际购买");
    const Button = Vue.extend(InfinityUpgradeButton);
    const widget = new Button({ propsData: { upgrade } }).$mount();
    widget.chargePossible = true;
    widget.isCharged = true;
    widget.$el.id = "infinity-upgrade-formula";
    document.body.append(widget.$el);
  });
  const receipt = () => page.evaluate(() => ({
    upgrade: InfinityUpgrade.totalTimeMult.isBought,
    points: Currency.infinityPoints.value.toString(),
    formula: Modal.formulaGraph.isOpen,
  }));
  const button = page.locator("#infinity-upgrade-formula");
  await button.locator(".o-show-formula-button").click();
  await expect.poll(receipt).toEqual({ upgrade: false, points: "10", formula: true });
  await page.evaluate(() => Modal.hideAll());
  await button.click({ position: { x: 8, y: 8 } });
  await expect.poll(receipt).toEqual({ upgrade: true, points: "9", formula: false });
});
