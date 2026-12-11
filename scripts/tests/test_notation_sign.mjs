import assert from "node:assert/strict";
import test from "node:test";

import Decimal from "../../modules/break_infinity.js";
import { ADNotations } from "../../modules/notations.js";

test("全部记数法保留超大负数的原始幅度", () => {
  const original = ADNotations.Settings.isInfinite;
  ADNotations.Settings.isInfinite = () => false;
  try {
    const all = new ADNotations.AllNotation();
    const first = new Decimal("-1e400");
    const second = new Decimal("-1e410");
    const firstText = all.format(first, 2);
    const secondText = all.format(second, 2);
    assert.equal(firstText, all.formatDecimal(first, 2));
    assert.equal(secondText, all.formatDecimal(second, 2));
    assert.notEqual(firstText, secondText);
    assert.equal(first.toString(), "-1e+400");
  } finally {
    ADNotations.Settings.isInfinite = original;
  }
});

test("负无穷使用各记数法自己的负向标记", () => {
  for (const notation of [new ADNotations.ScientificNotation(), new ADNotations.HexNotation()]) {
    assert.notEqual(notation.negativeInfinite, notation.infinite);
    assert.equal(notation.format(-Infinity), notation.negativeInfinite);
    assert.equal(notation.format(Infinity), notation.infinite);
    assert.equal(notation.format(NaN), notation.infinite);
  }
});
