import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
});

test("统计界面在质子体积边界两侧均能估算", async ({ page }) => {
  const text = await page.evaluate(async () => {
    const { MatterScale } = await import("/src/components/tabs/statistics/matter-scale.js");
    const planckVolume = new Decimal("4.22419e-105");
    const boundary = MatterScale.proton.div(planckVolume);
    if (!boundary.times(planckVolume).eq(MatterScale.proton)) throw new Error("夹具未精确命中质子体积");
    return [boundary.times(0.99), boundary, boundary.times(1.01)].map(amount =>
      MatterScale.estimate(amount).join(" "));
  });
  expect(text[0]).toContain("制作一个质子");
  expect(text[1]).toContain("个质子");
  expect(text[2]).toContain("个质子");
});

test("研究 21 在复制器刚解锁时显示有限倍率", async ({ page }) => {
  const result = await page.evaluate(() => {
    const study = TimeStudy(21);
    return [1, 2, 1024].map(amount => {
      Replicanti.amount = new Decimal(amount);
      const base = Decimal.pow(Decimal.log2(Replicanti.amount), 2);
      const gain = study.config.effect();
      const expected = formatX(base.plus(gain).clampMin(1).div(base.clampMin(1)), 2, 2);
      const divide = Decimal.prototype.div;
      let zeroDivisions = 0;
      try {
        Decimal.prototype.div = function(divisor) {
          if (new Decimal(divisor).eq(0)) zeroDivisions++;
          return divide.call(this, divisor);
        };
        return { shown: study.config.formatEffect(gain), expected, zeroDivisions };
      } finally {
        Decimal.prototype.div = divide;
      }
    });
  });
  for (const { shown, expected, zeroDivisions } of result) {
    expect(shown).toBe(expected);
    expect(zeroDivisions).toBe(0);
  }
});

test("研究 82 的公式弹窗使用实际无限维度倍率上限", async ({ page }) => {
  const { limit, belowLimit, atLimit } = await page.evaluate(() => {
    const config = TimeStudy(82).config;
    Modal.formulaGraph.show({ config });
    return {
      limit: config.cap.exponent,
      belowLimit: config.formula.formula(1_000_000).exponent,
      atLimit: config.formula.formula(2_000_000).exponent,
    };
  });

  expect(belowLimit).toBeGreaterThan(1_000_000);
  expect(belowLimit).toBeLessThan(limit);
  expect(atLimit).toBe(limit);
  await expect(page.getByText(/公式：min/)).toContainText("1e" + limit);
});

test("公式图表在同一次更新内只用更新后的参数重绘一次", async ({ page }) => {
  const redraws = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: FormulaGraphModal } = await import("/src/components/modals/FormulaGraphModal.js");
    let first = 1;
    let second = 2;
    const config = {
      description: "公式重绘回归",
      formatEffect: String,
      formula: {
        text: "x + a + b",
        xAxis: "x",
        rangeX: [0, 5],
        x: () => 1,
        formatX: String,
        params: [
          { name: "a", value: () => first, format: String },
          { name: "b", value: () => second, format: String },
        ],
        formula: x => Number(x) + first + second,
      },
    };
    const modal = new (Vue.extend(FormulaGraphModal))({ propsData: { config } }).$mount();
    document.body.append(modal.$el);
    modal.update();
    const initSample = modal.initSample;
    const samples = [];
    modal.initSample = function() {
      samples.push([...this.params]);
      return initSample();
    };
    try {
      first = 3;
      second = 4;
      modal.update();
      modal.update();
      return samples;
    } finally {
      modal.u?.destroy();
      modal.$destroy();
      modal.$el.remove();
    }
  });
  expect(redraws).toEqual([[3, 4]]);
});
