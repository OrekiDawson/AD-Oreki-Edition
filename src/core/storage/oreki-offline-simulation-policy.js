export const OFFLINE_SIMULATION_MODE = Object.freeze({
  NEXT_TICK: 0,
  FAST: 1,
  FULL: 2,
});

const FAST_OFFLINE_TICKS = 50;
let wasmPolicy = null;
let wasmOfflineBudget = null;
let wasmStoredTimeBudget = null;

export function installWasmOfflineSimulationPolicy(policy) {
  wasmPolicy = policy;
}

export function installWasmOfflineBudget(budget) {
  wasmOfflineBudget = budget;
  wasmStoredTimeBudget = typeof budget?.offlineTimeToStoreMs === "function"
    ? budget.offlineTimeToStoreMs.bind(budget) : null;
}

function takeWasmBudget(operation, args, { lower = -Infinity, upper = Infinity } = {}) {
  if (!wasmOfflineBudget || !args.every(Number.isFinite)) return null;
  try {
    const budget = wasmOfflineBudget[operation](...args);
    if (Number.isFinite(budget) && budget >= lower && budget <= upper) return budget;
    throw new RangeError("共享核心返回无效的离线预算");
  } catch (error) {
    wasmOfflineBudget = null;
    console.warn("共享离线预算不可用，继续沿用浏览器兼容预算", error);
    return null;
  }
}

function compatibilityTickLimit(simulatedMs, configuredTicks) {
  return Math.min(configuredTicks, Math.floor(simulatedMs / 33), 1e6);
}

export function offlineTickLimit(simulatedMs, configuredTicks) {
  return takeWasmBudget("offlineTickLimit", [Number(simulatedMs), Number(configuredTicks)]) ??
    compatibilityTickLimit(simulatedMs, configuredTicks);
}

export function offlineSimulationTicks(scaledSeconds, speedFactor, configuredTicks, fast) {
  const budget = takeWasmBudget("offlineSimulationTicks", [
    scaledSeconds, speedFactor, Number(configuredTicks), Number(Boolean(fast)),
  ], fast ? { lower: FAST_OFFLINE_TICKS, upper: FAST_OFFLINE_TICKS } : undefined);
  if (budget !== null) return budget;
  if (fast) return FAST_OFFLINE_TICKS;
  const naturalTicks = Math.floor(scaledSeconds / speedFactor * 20);
  const limit = compatibilityTickLimit(1_000 * scaledSeconds / speedFactor, configuredTicks);
  return naturalTicks > limit ? limit : naturalTicks;
}

export function offlineTimeToStoreMs(elapsedMs, storedMs, capacityMs, efficiency) {
  const inputs = [elapsedMs, storedMs, capacityMs, efficiency];
  if (wasmStoredTimeBudget && inputs.every(Number.isFinite) && efficiency > 0 && elapsedMs >= 0) {
    try {
      const 用于储存的离线毫秒数 = wasmStoredTimeBudget(...inputs);
      if (!Number.isFinite(用于储存的离线毫秒数)) {
        throw new RangeError("共享核心返回了无效的储存用量");
      }
      const remainingCapacity = Math.max(0, capacityMs - storedMs);
      const deposited = 用于储存的离线毫秒数 * efficiency;
      // 合法结果须用完离线时间或填满剩余容量，乘回容量时允许浮点舍入。
      const 舍入容差毫秒数 = 2 * Number.EPSILON * Math.max(remainingCapacity, deposited);
      if (Number.isFinite(deposited) && Number.isFinite(remainingCapacity) &&
          用于储存的离线毫秒数 >= 0 && 用于储存的离线毫秒数 <= elapsedMs &&
          deposited - remainingCapacity <= 舍入容差毫秒数 &&
          (用于储存的离线毫秒数 === elapsedMs || remainingCapacity - deposited <= 舍入容差毫秒数)) {
        return 用于储存的离线毫秒数;
      }
      throw new RangeError("共享核心返回的储存用量未满足离线时长或容量约束");
    } catch (error) {
      wasmStoredTimeBudget = null;
      console.warn("共享储存用量不可用，继续使用浏览器兼容计算", error);
    }
  }
  return Math.min(elapsedMs, Math.max(0, (capacityMs - storedMs) / efficiency));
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
