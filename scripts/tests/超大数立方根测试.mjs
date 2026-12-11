import assert from "node:assert/strict";
import test from "node:test";

import Decimal from "../../modules/break_infinity.js";

test("立方根在正负指数与超大数范围内保留原值", () => {
  for (const 指数 of [-1001, -1000, -999, -2, -1, 0, 1, 2, 999, 1000, 1001]) {
    for (const 符号 of [-1, 1]) {
      const 原值 = Decimal.fromMantissaExponent(符号 * 7.5, 指数);
      const 立方根 = Decimal.cbrt(原值);
      assert.equal(Math.sign(立方根.mantissa), 符号, 原值.toString());
      const 还原值 = 立方根.cube();
      assert.equal(还原值.exponent, 指数, 原值.toString());
      assert.ok(Math.abs(还原值.mantissa - 原值.mantissa) < 1e-12, 原值.toString());
    }
  }
  assert.equal(Decimal.cbrt(0).toNumber(), 0);
});
