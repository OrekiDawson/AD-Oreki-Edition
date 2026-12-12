import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createWasmHostingClock } from "../src/core/oreki-hosting-clock-wasm.js";
import {
  OFFLINE_SIMULATION_MODE, installWasmOfflineSimulationPolicy, offlineSimulationMode,
  installWasmOfflineBudget, offlineSimulationTicks, offlineTickLimit, offlineTimeToStoreMs,
} from "../src/core/storage/oreki-offline-simulation-policy.js";

const wasm = await readFile(process.argv[2] ?? new URL(
  "../crates/oreki-core/target/wasm32-unknown-unknown/release/oreki_core.wasm", import.meta.url,
));
const fetchWasm = async () => new Response(wasm, { status: 200 });
const first = await createWasmHostingClock("fixture.wasm", fetchWasm);
// 合法自定义段改变字节身份，但不改变同一个核心的执行逻辑。
const otherWasm = Buffer.concat([wasm, Buffer.from([0, 2, 1, 65])]);
const second = await createWasmHostingClock("other.wasm", async () => new Response(otherWasm));
try {
  assert.equal(first.wasmSha256, createHash("sha256").update(wasm).digest("hex"));
  assert.equal(second.wasmSha256, createHash("sha256").update(otherWasm).digest("hex"));
  assert.notEqual(first.wasmSha256, second.wasmSha256);
  assert.deepEqual(first.advance(true, 0, 10), { sequence: 1, advanced: true, anchorMs: 0 });
  assert.deepEqual(first.advance(true, 9_999, 10), { sequence: 1, advanced: false, anchorMs: 0 });
  assert.deepEqual(first.advance(true, 10_000, 10), { sequence: 2, advanced: true, anchorMs: 10_000 });
  assert.deepEqual(first.advance(false, 20_000, 10), { sequence: 2, advanced: false, anchorMs: 10_000 });
  assert.deepEqual(second.advance(true, 42, 1), { sequence: 1, advanced: true, anchorMs: 42 });
  for (const args of [[true, NaN, 10], [true, 0, 0], [true, 0, 61], [true, 0, 1.5], [1, 0, 10]]) {
    assert.throws(() => first.advance(...args), TypeError);
  }
  assert.deepEqual(first.advance(true, 20_000, 10), { sequence: 3, advanced: true, anchorMs: 20_000 });

  const values = [NaN, Infinity, -Infinity, -1, 0, 9999.75, 10000, 10000.25, 49999.75, 50000, 50000.25];
  let rng = 0x589b2468;
  for (let i = 0; i < 512; i++) {
    rng ^= rng << 13;
    rng ^= rng >>> 17;
    rng ^= rng << 5;
    values.push((rng >>> 0) % 80000 - 1000 + (i % 4) / 4);
  }
  const baseline = values.map(offlineSimulationMode);
  assert.deepEqual(values.map(first.offlineSimulationMode), baseline);
  installWasmOfflineSimulationPolicy(first.offlineSimulationMode);
  assert.deepEqual(values.map(offlineSimulationMode), baseline);

  const elapsedValues = [0, 32.99, 33, 49.99, 50, 10_000.25, 50_000, 90_000_000, ...values.slice(11)];
  installWasmOfflineBudget(first);
  for (const elapsedMs of elapsedValues) {
    for (const speed of [1, 21, 3_000, 100_000]) {
      for (const cap of [0, 50, 240, 100_000, 2_000_000]) {
        const scaled = elapsedMs / 1000 * speed;
        const previousLimit = Math.min(cap, Math.min(Math.floor(1000 * scaled / speed / 33), 1e6));
        const previousTicks = Math.floor(scaled / speed * 20);
        const expected = previousTicks > previousLimit ? previousLimit : previousTicks;
        assert.equal(first.offlineSimulationTicks(scaled, speed, cap, 0), expected);
        assert.equal(offlineSimulationTicks(scaled, speed, cap, false), expected);
        assert.equal(offlineSimulationTicks(scaled, speed, cap, true), 50);
        assert.equal(offlineTickLimit(elapsedMs, cap), Math.min(cap, Math.floor(elapsedMs / 33), 1e6));
      }
    }
  }

  for (const elapsed of elapsedValues.filter(value => value >= 0)) {
    for (const stored of [0, 9_300, 9_930, 10_000, 10_030]) {
      const capacity = 10_000;
      const efficiency = 0.7;
      const previous = Math.min(elapsed, Math.max(0, (capacity - stored) / efficiency));
      assert.equal(first.offlineTimeToStoreMs(elapsed, stored, capacity, efficiency), previous);
      assert.equal(offlineTimeToStoreMs(elapsed, stored, capacity, efficiency), previous);
    }
  }

  // 错误结果不能丢掉恢复流程，也不能让以后每次恢复都调用已失败的策略。
  let calls = 0;
  const previousWarn = console.warn;
  const warnings = [];
  console.warn = message => warnings.push(message);
  try {
    installWasmOfflineSimulationPolicy(() => {
      calls++;
      return 99;
    });
    assert.equal(offlineSimulationMode(40000), OFFLINE_SIMULATION_MODE.FAST);
    assert.equal(offlineSimulationMode(50000), OFFLINE_SIMULATION_MODE.FULL);
    assert.equal(calls, 1);
    assert.equal(warnings.length, 1);
    installWasmOfflineBudget({ offlineSimulationTicks: () => Infinity });
    assert.equal(offlineSimulationTicks(60, 1, 100, false), 100);
    assert.equal(offlineTickLimit(33, 240), 1);
    assert.equal(warnings.length, 2);
    installWasmOfflineBudget({ offlineSimulationTicks: () => 0, offlineTickLimit: () => 99 });
    assert.equal(offlineSimulationTicks(15, 1, 240, true), 50, "快速离线遇到零步预算时保留 50 步");
    assert.equal(offlineTickLimit(33, 240), 1, "非法预算使后续调用继续走兼容流程");
    assert.equal(warnings.length, 3);
    let storageCalls = 0;
    let tickCalls = 0;
    installWasmOfflineBudget({
      offlineTimeToStoreMs: elapsed => {
        storageCalls++;
        return elapsed;
      },
      offlineSimulationTicks: (...inputs) => {
        tickCalls++;
        return first.offlineSimulationTicks(...inputs);
      },
      offlineTickLimit: (...inputs) => {
        tickCalls++;
        return first.offlineTickLimit(...inputs);
      },
    });
    assert.equal(offlineTimeToStoreMs(1_000, 9_930, 10_000, 0.7), 100);
    assert.equal(offlineTimeToStoreMs(1_000, 9_930, 10_000, 0.7), 100);
    assert.equal(storageCalls, 1);
    assert.equal(offlineSimulationTicks(15, 1, 240, true), 50);
    assert.equal(offlineTickLimit(33, 240), 1);
    assert.equal(tickCalls, 2, "储存额度回退后，离线步数仍由 WASM 执行");
    assert.equal(warnings.length, 4);
    installWasmOfflineBudget({
      offlineTimeToStoreMs: () => 0,
      offlineTickLimit: (...inputs) => {
        tickCalls++;
        return first.offlineTickLimit(...inputs);
      },
    });
    assert.equal(offlineTimeToStoreMs(1_000, 9_930, 10_000, 0.7), 100,
      "过小的预算不得跳过应储存的离线时长");
    assert.equal(offlineTickLimit(33, 240), 1);
    assert.equal(tickCalls, 3);
    assert.equal(warnings.length, 5);
    installWasmOfflineBudget({ offlineTimeToStoreMs: () => "100" });
    assert.equal(offlineTimeToStoreMs(1_000, 9_930, 10_000, 0.7), 100,
      "字符串预算不得拼接到游戏墙钟时间戳");
    assert.equal(warnings.length, 6);
  } finally {
    installWasmOfflineSimulationPolicy(null);
    installWasmOfflineBudget(null);
    console.warn = previousWarn;
  }
} finally {
  first.dispose();
  second.dispose();
}
first.dispose();
assert.throws(() => first.advance(true, 0, 10), /已释放/);

// 用同一可执行模块去掉新导出名，模拟发布缓存里仍在使用的旧接口。
const previousAbi = Buffer.from(wasm);
const newExport = Buffer.from("oreki_offline_time_to_store_ms");
const exportOffset = previousAbi.indexOf(newExport);
assert.notEqual(exportOffset, -1);
previousAbi[exportOffset] = "_".charCodeAt(0);
assert.ok(!WebAssembly.Module.exports(new WebAssembly.Module(previousAbi)).some(({ name }) =>
  name === newExport.toString()));
const olderClock = await createWasmHostingClock("previous-abi.wasm", async () => new Response(previousAbi));
try {
  installWasmOfflineBudget(olderClock);
  assert.equal(olderClock.offlineTimeToStoreMs, undefined);
  assert.deepEqual(olderClock.advance(true, 0, 10), { sequence: 1, advanced: true, anchorMs: 0 });
  assert.equal(olderClock.offlineSimulationMode(15_000), OFFLINE_SIMULATION_MODE.FAST);
  assert.equal(offlineSimulationTicks(15, 1, 240, true), 50);
  assert.equal(offlineTimeToStoreMs(1_000, 9_930, 10_000, 0.7), 100);
} finally {
  installWasmOfflineBudget(null);
  olderClock.dispose();
}
await assert.rejects(() => createWasmHostingClock("missing", async () => new Response(null, { status: 404 })), /HTTP 404/);
await assert.rejects(() => createWasmHostingClock("bad", async () => new Response("bad")), WebAssembly.CompileError);
await assert.rejects(
  () => createWasmHostingClock("empty", async () => new Response(Uint8Array.from([0, 97, 115, 109, 1, 0, 0, 0]))),
  /缺少接口/,
);
await assert.rejects(() => createWasmHostingClock("offline", async () => { throw new Error("offline"); }), /offline/);
console.log("WASM 适配器：托管时钟、523 个离线策略差分输入及失败回退通过");
