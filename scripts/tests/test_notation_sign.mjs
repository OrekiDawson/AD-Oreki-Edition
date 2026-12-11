import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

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

test("超长定点显示回退到完整科学记数并保留指数", () => {
  const scope = {
    END_STATE_MARKERS: { END_NUMBERS: 1, FADE_AWAY: 0 },
    GameEnd: { endState: 0 },
    Notations: { current: { isPainful: false } },
    player: { celestials: { pelle: { doomed: false } } },
  };
  scope.window = scope;
  const formatSource = readFileSync(new URL("../../src/core/format.js", import.meta.url), "utf8");
  runInNewContext(formatSource, scope);

  assert.equal(scope.formatFloat(new Decimal("1e1200"), 2), "1e+1200");
  assert.equal(scope.formatFloat(new Decimal("-1.234e1200"), 2), "-1.234e+1200");
  assert.equal(scope.formatFloat(new Decimal("1234.5"), 2), "1,234.50");
  assert.equal(new Decimal("-1.23e17").toFixed(2), "-123000000000000000.00");
  assert.equal(new Decimal("1e1023").toFixed(0).length, 1024);
  assert.equal(new Decimal("1e1024").toFixed(0), "1e+1024");
});

test("质数记数法保留合法因子并识别非有限值", () => {
  const prime = new ADNotations.PrimeNotation();
  assert.deepEqual(prime.primesFromInt(360), [2, 2, 2, 3, 3, 5]);
  assert.deepEqual(prime.primesFromInt(9973), [9973]);
  assert.match(prime.formatDecimal(new Decimal("1e1000")), /^\(.+\)\^\(.+\)$/u);
  assert.equal(prime.formatDecimal(new Decimal(NaN)), prime.infinite);
  assert.equal(prime.formatDecimal(new Decimal(Infinity)), prime.infinite);
  assert.equal(prime.formatDecimal(new Decimal(-Infinity)), prime.negativeInfinite);
});
