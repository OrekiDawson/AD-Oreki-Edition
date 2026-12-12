export const OFFLINE_SIMULATION_MODE = Object.freeze({
  NEXT_TICK: 0,
  FAST: 1,
  FULL: 2,
});

const FAST_OFFLINE_TICKS = 50;
let wasmPolicy = null;
let wasmTickBudget = null;

export function installWasmOfflineSimulationPolicy(policy) {
  wasmPolicy = policy;
}

export function installWasmOfflineTickBudget(budget) {
  wasmTickBudget = budget;
}

function takeWasmTickBudget(operation, args, expectedTicks) {
  if (!wasmTickBudget || !args.every(Number.isFinite)) return null;
  try {
    const ticks = wasmTickBudget[operation](...args);
    if (Number.isFinite(ticks) && (expectedTicks === undefined || ticks === expectedTicks)) return ticks;
    throw new RangeError("共享核心返回无效的离线间隔数");
  } catch (error) {
    wasmTickBudget = null;
    console.warn("共享间隔预算不可用，继续沿用浏览器兼容预算", error);
    return null;
  }
}

function compatibilityTickLimit(simulatedMs, configuredTicks) {
  return Math.min(configuredTicks, Math.floor(simulatedMs / 33), 1e6);
}

export function offlineTickLimit(simulatedMs, configuredTicks) {
  return takeWasmTickBudget("offlineTickLimit", [Number(simulatedMs), Number(configuredTicks)]) ??
    compatibilityTickLimit(simulatedMs, configuredTicks);
}

export function offlineSimulationTicks(scaledSeconds, speedFactor, configuredTicks, fast) {
  const budget = takeWasmTickBudget("offlineSimulationTicks", [
    scaledSeconds, speedFactor, Number(configuredTicks), Number(Boolean(fast)),
  ], fast ? FAST_OFFLINE_TICKS : undefined);
  if (budget !== null) return budget;
  if (fast) return FAST_OFFLINE_TICKS;
  const naturalTicks = Math.floor(scaledSeconds / speedFactor * 20);
  const limit = compatibilityTickLimit(1_000 * scaledSeconds / speedFactor, configuredTicks);
  return naturalTicks > limit ? limit : naturalTicks;
}

export function offlineSimulationMode(remainingMs) {
  const { NEXT_TICK, FAST, FULL } = OFFLINE_SIMULATION_MODE;
  if (!Number.isFinite(remainingMs)) return NEXT_TICK;
  if (wasmPolicy) {
    try {
      const mode = wasmPolicy(remainingMs);
      if (mode === NEXT_TICK || mode === FAST || mode === FULL) return mode;
      throw new RangeError("共享离线策略返回未知模式");
    } catch (error) {
      wasmPolicy = null;
      console.warn("共享离线策略不可用，继续使用原有离线流程", error);
    }
  }
  // 普通浏览器与 WASM 不可用时的迁移期对照。
  if (remainingMs <= 10000) return NEXT_TICK;
  return remainingMs < 50000 ? FAST : FULL;
}
