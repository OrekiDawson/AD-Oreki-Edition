/**
 * 加载共享核心中的托管时钟和无状态离线策略。调用方负责释放时钟实例。
 */
export async function createWasmHostingClock(url, fetchResource = globalThis.fetch) {
  if (typeof fetchResource !== "function") throw new TypeError("缺少 WASM 资源加载器");
  const response = await fetchResource(url);
  if (!response.ok) throw new Error(`无法加载托管时钟 WASM：HTTP ${response.status}`);
  const bytes = await response.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes);
  const exports = instance.exports;
  for (const name of [
    "oreki_hosting_clock_new", "oreki_hosting_clock_free", "oreki_hosting_clock_advance",
    "oreki_hosting_clock_advanced", "oreki_hosting_clock_anchor", "oreki_offline_simulation_mode",
    "oreki_offline_tick_limit", "oreki_offline_simulation_ticks", "oreki_offline_time_to_store_ms",
  ]) {
    if (typeof exports[name] !== "function") throw new Error(`托管时钟 WASM 缺少接口：${name}`);
  }
  // 普通 HTTP 下浏览器可能不提供 Web Crypto，保留游戏运行并让验收明确缺少摘要。
  const digest = await globalThis.crypto?.subtle?.digest("SHA-256", bytes);
  const wasmSha256 = digest
    ? Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
    : null;
  let handle = exports.oreki_hosting_clock_new();
  if (!handle) throw new Error("无法创建托管时钟实例");

  return {
    get wasmSha256() { return wasmSha256; },
    offlineSimulationMode(remainingMs) {
      return exports.oreki_offline_simulation_mode(remainingMs);
    },
    offlineTickLimit(simulatedMs, configuredTicks) {
      return exports.oreki_offline_tick_limit(simulatedMs, configuredTicks);
    },
    offlineSimulationTicks(scaledSeconds, speedFactor, configuredTicks, fast) {
      return exports.oreki_offline_simulation_ticks(scaledSeconds, speedFactor, configuredTicks, fast);
    },
    offlineTimeToStoreMs(elapsedMs, storedMs, capacityMs, efficiency) {
      return exports.oreki_offline_time_to_store_ms(elapsedMs, storedMs, capacityMs, efficiency);
    },
    advance(enabled, nowMs, intervalSeconds) {
      if (!handle) throw new Error("托管时钟已释放");
      if (typeof enabled !== "boolean" || !Number.isFinite(nowMs) ||
          !Number.isInteger(intervalSeconds) || intervalSeconds < 1 || intervalSeconds > 60) {
        throw new TypeError("托管时钟输入无效");
      }
      const sequence = exports.oreki_hosting_clock_advance(handle, Number(enabled), nowMs, intervalSeconds);
      return {
        sequence,
        advanced: exports.oreki_hosting_clock_advanced(handle) === 1,
        anchorMs: exports.oreki_hosting_clock_anchor(handle),
      };
    },
    dispose() {
      if (handle) {
        exports.oreki_hosting_clock_free(handle);
        handle = 0;
      }
    },
  };
}
