import assert from "node:assert/strict";
import test from "node:test";
import TWEEN from "../../modules/tween.js";
import BlobSnowflake from "../../src/components/BlobSnowflake.js";

test("零时长补间在起始时刻完成并触发后继动画", t => {
  t.after(() => TWEEN.removeAll());
  const value = { x: 0 };
  const updates = [];
  const following = new TWEEN.Tween(value).to({ x: 4 }, 10).onStart(() => updates.push("后继"));
  new TWEEN.Tween(value).to({ x: 2 }, 0).chain(following)
    .onUpdate(progress => updates.push(progress)).start(15);
  TWEEN.update(14);
  assert.equal(value.x, 0);
  TWEEN.update(15);
  assert.equal(value.x, 2);
  assert.deepEqual(updates, [1, "后继"]);
  TWEEN.update(25);
  assert.equal(value.x, 4);
});

test("晚挂载雪花从当前动画时钟开始，不追赶历史帧", t => {
  const initialClock = globalThis.tweenTime;
  const initialEnd = globalThis.GameEnd;
  t.after(() => {
    TWEEN.removeAll();
    globalThis.tweenTime = initialClock;
    globalThis.GameEnd = initialEnd;
  });
  globalThis.tweenTime = 3_600_000;
  globalThis.GameEnd = { endState: 0 };
  const attributes = [];
  const snowflake = {
    bounds: { x: 800, y: 600 },
    $el: { setAttribute(name, value) { attributes.push([name, value]); } },
  };
  BlobSnowflake.methods.fly.call(snowflake);
  TWEEN.update(globalThis.tweenTime);
  assert.deepEqual(attributes, []);
  TWEEN.update(globalThis.tweenTime + 800);
  assert.deepEqual(attributes, []);
  TWEEN.update(globalThis.tweenTime + 12_000);
  assert.ok(attributes.some(([name]) => name === "x"));
  assert.ok(attributes.some(([name]) => name === "y"));
  assert.ok(attributes.every(([, value]) => typeof value !== "number" || Number.isFinite(value)));
  BlobSnowflake.beforeDestroy.call(snowflake);
  assert.equal(TWEEN.getAll().length, 0);
});
