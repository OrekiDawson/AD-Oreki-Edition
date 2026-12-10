import assert from "node:assert/strict";
import test from "node:test";
import Decimal from "../../modules/break_infinity.js";

test("零的正指数幂在指数低于 Number 范围时仍为零", () => {
  assert.ok(Decimal.pow(0, 2).eq(0));
  assert.ok(Decimal.pow(0, new Decimal("1e-400")).eq(0));
  assert.ok(Decimal.pow(0, new Decimal(0)).eq(1));
  assert.ok(Decimal.pow(10, 500).eq("1e500"));
});

test("立方根按十进制负指数的正确余数缩放", () => {
  for (const value of ["0", "0.1", "0.01", "-0.1", "1e-1000", "-1e-1001", "1e1001"]) {
    const original = new Decimal(value);
    const roundTrip = original.cbrt().cube();
    const absoluteError = roundTrip.minus(original).abs();
    assert.ok(absoluteError.lte(original.abs().times(1e-12)), `${value} → ${roundTrip}`);
  }
});
