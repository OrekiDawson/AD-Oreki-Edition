//! 跨平台游戏核心：托管调度时钟与离线模拟策略。
//!
//! 时钟、开关及周期均由调用方提供；本模块不访问平台时间、存档或界面。

#[repr(i32)]
#[derive(Debug, PartialEq, Eq)]
pub enum OfflineSimulationMode {
    NextTick = 0,
    Fast = 1,
    Full = 2,
}

pub fn offline_simulation_mode(remaining_ms: f64) -> OfflineSimulationMode {
    if !remaining_ms.is_finite() || remaining_ms <= 10_000.0 {
        OfflineSimulationMode::NextTick
    } else if remaining_ms < 50_000.0 {
        OfflineSimulationMode::Fast
    } else {
        OfflineSimulationMode::Full
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn oreki_offline_simulation_mode(remaining_ms: f64) -> i32 {
    offline_simulation_mode(remaining_ms) as i32
}

pub fn offline_tick_limit(simulated_ms: f64, configured_ticks: f64) -> f64 {
    if simulated_ms.is_nan() || configured_ticks.is_nan() {
        return f64::NAN;
    }
    configured_ticks.min((simulated_ms / 33.0).floor().min(1_000_000.0))
}

pub fn offline_simulation_ticks(
    scaled_seconds: f64,
    speed_factor: f64,
    configured_ticks: f64,
    fast: bool,
) -> f64 {
    if fast {
        return 50.0;
    }
    let natural_ticks = (scaled_seconds / speed_factor * 20.0).floor();
    let limit = offline_tick_limit(1_000.0 * scaled_seconds / speed_factor, configured_ticks);
    if natural_ticks > limit {
        limit
    } else {
        natural_ticks
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn oreki_offline_tick_limit(simulated_ms: f64, configured_ticks: f64) -> f64 {
    offline_tick_limit(simulated_ms, configured_ticks)
}

#[unsafe(no_mangle)]
pub extern "C" fn oreki_offline_simulation_ticks(
    scaled_seconds: f64,
    speed_factor: f64,
    configured_ticks: f64,
    fast: i32,
) -> f64 {
    offline_simulation_ticks(scaled_seconds, speed_factor, configured_ticks, fast != 0)
}

/// Amount of actual wall time consumed to store real time without exceeding capacity.
pub fn offline_time_to_store_ms(
    elapsed_ms: f64,
    stored_ms: f64,
    capacity_ms: f64,
    efficiency: f64,
) -> f64 {
    if !elapsed_ms.is_finite()
        || !stored_ms.is_finite()
        || !capacity_ms.is_finite()
        || !efficiency.is_finite()
        || elapsed_ms < 0.0
        || efficiency <= 0.0
    {
        return f64::NAN;
    }
    elapsed_ms.min(((capacity_ms - stored_ms) / efficiency).max(0.0))
}

#[unsafe(no_mangle)]
pub extern "C" fn oreki_offline_time_to_store_ms(
    elapsed_ms: f64,
    stored_ms: f64,
    capacity_ms: f64,
    efficiency: f64,
) -> f64 {
    offline_time_to_store_ms(elapsed_ms, stored_ms, capacity_ms, efficiency)
}

#[derive(Default)]
pub struct HostingClock {
    sequence: f64,
    anchor_ms: f64,
    advanced: bool,
}

impl HostingClock {
    pub fn advance(&mut self, enabled: bool, now_ms: f64, interval_seconds: f64) -> f64 {
        self.advanced = false;
        if !enabled {
            return self.sequence;
        }
        if self.sequence == 0.0 {
            self.anchor_ms = now_ms;
            self.sequence = 1.0;
            self.advanced = true;
        } else if now_ms - self.anchor_ms >= interval_seconds * 1000.0 {
            // 恢复或长时间空档后只前进一拍，不累计补跑。
            self.anchor_ms = now_ms;
            self.sequence += 1.0;
            self.advanced = true;
        }
        self.sequence
    }
}

// WASM 接口只传递值和独立实例句柄，不读取浏览器或原生平台状态。
#[unsafe(no_mangle)]
pub extern "C" fn oreki_hosting_clock_new() -> *mut HostingClock {
    Box::into_raw(Box::new(HostingClock::default()))
}

/// # Safety
/// 句柄必须由 `oreki_hosting_clock_new` 创建，且只能释放一次。
#[unsafe(no_mangle)]
pub unsafe extern "C" fn oreki_hosting_clock_free(clock: *mut HostingClock) {
    if !clock.is_null() {
        unsafe { drop(Box::from_raw(clock)) };
    }
}

/// # Safety
/// 非空句柄必须指向尚未释放且没有并发访问的 `HostingClock`。
#[unsafe(no_mangle)]
pub unsafe extern "C" fn oreki_hosting_clock_advance(
    clock: *mut HostingClock,
    enabled: i32,
    now_ms: f64,
    interval_seconds: f64,
) -> f64 {
    match unsafe { clock.as_mut() } {
        Some(clock) => clock.advance(enabled != 0, now_ms, interval_seconds),
        None => f64::NAN,
    }
}

/// # Safety
/// 非空句柄必须指向尚未释放的 `HostingClock`。
#[unsafe(no_mangle)]
pub unsafe extern "C" fn oreki_hosting_clock_advanced(clock: *const HostingClock) -> i32 {
    match unsafe { clock.as_ref() } {
        Some(clock) => i32::from(clock.advanced),
        None => 0,
    }
}

/// # Safety
/// 非空句柄必须指向尚未释放的 `HostingClock`。
#[unsafe(no_mangle)]
pub unsafe extern "C" fn oreki_hosting_clock_anchor(clock: *const HostingClock) -> f64 {
    match unsafe { clock.as_ref() } {
        Some(clock) => clock.anchor_ms,
        None => f64::NAN,
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn storable_wall_time_respects_capacity_efficiency_and_elapsed_time() {
        assert_eq!(
            offline_time_to_store_ms(1_000.0, 1_250.0, 10_000.0, 0.7),
            1_000.0
        );
        assert_eq!(
            offline_time_to_store_ms(1_000.0, 9_930.0, 10_000.0, 0.7),
            100.0
        );
        assert_eq!(
            offline_time_to_store_ms(1_000.0, 10_000.0, 10_000.0, 0.7),
            0.0
        );
        assert_eq!(
            offline_time_to_store_ms(1_000.0, 10_030.0, 10_000.0, 0.7),
            0.0
        );
        assert!(offline_time_to_store_ms(1_000.0, 4.0, 10.0, 0.0).is_nan());
        assert!(offline_time_to_store_ms(f64::INFINITY, 4.0, 10.0, 0.7).is_nan());
    }

    use super::*;

    #[test]
    fn offline_tick_budget_preserves_speed_and_precision_limits() {
        assert_eq!(offline_tick_limit(32.99, 100.0), 0.0);
        assert_eq!(offline_tick_limit(33.0, 100.0), 1.0);
        assert_eq!(offline_tick_limit(90_000_000.0, 3_000_000.0), 1_000_000.0);
        assert!(offline_tick_limit(33.0, f64::NAN).is_nan());
        for factor in [1.0, 21.0, 3_000.0] {
            assert_eq!(
                offline_simulation_ticks(60.0 * factor, factor, 5_000.0, false),
                1_200.0
            );
            assert_eq!(
                offline_simulation_ticks(60.0 * factor, factor, 240.0, false),
                240.0
            );
            assert_eq!(
                offline_simulation_ticks(15.0 * factor, factor, 4.0, true),
                50.0
            );
        }
    }

    #[test]
    fn offline_simulation_preserves_thresholds_with_fractional_milliseconds() {
        assert_eq!(
            offline_simulation_mode(f64::NAN),
            OfflineSimulationMode::NextTick
        );
        assert_eq!(
            offline_simulation_mode(f64::INFINITY),
            OfflineSimulationMode::NextTick
        );
        assert_eq!(
            offline_simulation_mode(-1.0),
            OfflineSimulationMode::NextTick
        );
        assert_eq!(
            offline_simulation_mode(10_000.0),
            OfflineSimulationMode::NextTick
        );
        assert_eq!(
            offline_simulation_mode(10_000.25),
            OfflineSimulationMode::Fast
        );
        assert_eq!(
            offline_simulation_mode(49_999.75),
            OfflineSimulationMode::Fast
        );
        assert_eq!(
            offline_simulation_mode(50_000.0),
            OfflineSimulationMode::Full
        );
    }

    #[test]
    fn native_instances_keep_independent_state_and_do_not_catch_up() {
        let mut first = HostingClock::default();
        let mut second = HostingClock::default();
        assert_eq!(first.advance(true, 0.0, 10.0), 1.0);
        assert!(first.advanced);
        assert_eq!(first.advance(true, 9_999.0, 10.0), 1.0);
        assert!(!first.advanced);
        assert_eq!(second.advance(true, 500.0, 1.0), 1.0);
        assert_eq!(first.advance(true, 100_000.0, 10.0), 2.0);
        assert_eq!(first.anchor_ms, 100_000.0);
        assert_eq!(second.anchor_ms, 500.0);
        assert_eq!(first.advance(false, 200_000.0, 10.0), 2.0);
        assert!(!first.advanced);
        assert_eq!(first.advance(true, 200_000.0, 10.0), 3.0);
    }

    #[test]
    fn native_abi_rejects_null_and_manages_independent_handles() {
        let first = oreki_hosting_clock_new();
        let second = oreki_hosting_clock_new();
        unsafe {
            assert!(oreki_hosting_clock_advance(std::ptr::null_mut(), 1, 0.0, 1.0).is_nan());
            assert!(oreki_hosting_clock_anchor(std::ptr::null()).is_nan());
            assert_eq!(oreki_hosting_clock_advanced(std::ptr::null()), 0);
            assert_eq!(oreki_hosting_clock_advance(first, 1, 0.0, 1.0), 1.0);
            assert_eq!(oreki_hosting_clock_advance(first, 1, 1_000.0, 1.0), 2.0);
            assert_eq!(oreki_hosting_clock_advance(second, 1, 500.0, 10.0), 1.0);
            assert_eq!(oreki_hosting_clock_anchor(first), 1_000.0);
            assert_eq!(oreki_hosting_clock_anchor(second), 500.0);
            oreki_hosting_clock_free(first);
            oreki_hosting_clock_free(second);
            oreki_hosting_clock_free(std::ptr::null_mut());
        }
    }
}
