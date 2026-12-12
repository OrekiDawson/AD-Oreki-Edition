import { UpgradeableAutobuyerState } from "./autobuyer.js";
import { PlayerProgress } from "../player-progress.js";
import { DC } from "../constants.js";
import { OrekiCrunchPolicy } from "../oreki-crunch-policy.js";

export class BigCrunchAutobuyerState extends UpgradeableAutobuyerState {
  get data() {
    return player.auto.bigCrunch;
  }

  get name() {
    return `Infinity`;
  }

  get isUnlocked() {
    // [Oreki AU4] 完成过首次无限后即可运行：原版锁在普通挑战 12 之后，
    // 而挑战 10-12 需要 16 次无限才解锁，导致每轮都要手点大坍缩。
    if (Pelle.isDoomed) return PelleStrikes.infinity.hasStrike;
    return this.canBeUpgraded || PlayerProgress.infinityUnlocked();
  }

  get canBeUpgraded() {
    return NormalChallenge(12).isCompleted;
  }

  get baseInterval() {
    return Player.defaultStart.auto.bigCrunch.interval;
  }

  get mode() {
    return this.data.mode;
  }

  set mode(value) {
    this.data.mode = value;
  }

  get hasAdditionalModes() {
    return EternityMilestone.bigCrunchModes.isReached;
  }

  get increaseWithMult() {
    return this.data.increaseWithMult;
  }

  set increaseWithMult(value) {
    this.data.increaseWithMult = value;
  }

  get amount() {
    return this.data.amount;
  }

  // This is unused mechanically, but should be zero to suppress the "Current bulk:" text
  get bulk() {
    return 0;
  }

  set amount(value) {
    this.data.amount = value;
  }

  get time() {
    return this.data.time;
  }

  set time(value) {
    this.data.time = value;
  }

  get xHighest() {
    return this.data.xHighest;
  }

  set xHighest(value) {
    this.data.xHighest = value;
  }

  autoInfinitiesAvailable(considerMilestoneReached) {
    return (considerMilestoneReached || EternityMilestone.autoInfinities.isReached) &&
      !EternityChallenge(4).isRunning && !EternityChallenge(12).isRunning && !Player.isInAntimatterChallenge &&
      player.auto.autobuyersOn && this.data.isActive &&
      !Autobuyer.eternity.isActive && this.mode === AUTO_CRUNCH_MODE.TIME && this.time <= 5 &&
      !Autobuyer.eternity.autoEternitiesAvailable();
  }

  upgradeInterval(free) {
    super.upgradeInterval(free);
    TabNotification.breakInfinity.tryTrigger();
  }

  bumpAmount(mult) {
    if (this.isUnlocked && this.increaseWithMult) {
      this.amount = this.amount.times(mult);
    }
  }

  get canTick() {
    return Player.canCrunch && super.canTick;
  }

  get resetTickOn() {
    return PRESTIGE_EVENT.ETERNITY;
  }

  get highestPrevPrestige() {
    return player.records.thisEternity.maxIP;
  }

  get timeToNextTick() {
    return Math.clampMin(this.time - Time.thisInfinityRealTime.totalSeconds, 0);
  }

  get willInfinity() {
    if (!player.break || Player.isInAntimatterChallenge) return true;
    // [Oreki AD3b] 首次 ID1 突破：IP 已经够了（AD3 兜底已到账）之后，别再坍缩，
    // 让 thisEternity.maxAM 一路爬过 ID1 的反物质门槛（1e1100）。
    // 否则「每轮坍缩把反物质打回低位」会让 maxAM 永远停在 1e3xx，
    // 而 ID1 的 canUnlock 要求 maxAM ≥ 1e1100 —— 与 IP 无关，所以只补 IP 永远解锁不了。
    // [R96] 目标驱动按需结算（与 Android OrekiCrunchPolicy 等价）：
    // 挑战运行中一律放行；永恒前为「IP 已够、只差反物质峰值」的下一个 ID 保护窗口。
    //
    // [R117-01-03] MOD 总开关关闭时必须完全让路：该闸门属于受托管策略，
    // 关闭后不得继续拦截玩家自己的大坍缩自动购买器（Android
    // OrekiStageAuto.applyCrunchPolicy() 在调度器关闭时直接 return，不参与原生判定）。
    // 取不到执行器（Node 夹具）时按开启处理，保持既有夹具语义。
    const orekiExecutor = globalThis.OrekiSmartExecutor;
    if ((!orekiExecutor || orekiExecutor.enabled !== false) &&
      !OrekiCrunchPolicy.decide().allow) return false;
    // [Oreki AD14 已回退] 曾在这里挂「仅 EC3 时暂停坍缩」的窄保护。
    // 实测证明这条路是死锁：不坍缩就没有 IP → 没有无限维度乘数 → 反物质上不去 →
    // 第八反物质维度根本买不起。加保护后 40~100 秒整局冻结（et 恒 388、AD8 恒 0）。
    // 已改用 AD15 的 EC 入口门槛缩放（ec-time-study.js 的 requirementTotal）。
    // [Oreki AD12 已回退] 曾在这里挂「EC 入口资源未满足时暂停坍缩」，
    // 但实测反向亏损：EC1 的入口门槛就是**永恒次数**，暂停坍缩只会让永恒次数涨得更慢；
    // 实测 90 秒时 TT 8.3 万、et 仅 21、EC 一次都没完成（挂钩前 49 秒就能完成 EC1/EC2）。
    // 因此撤掉挂钩，保留原版的 10× 最高 IP 节奏。
    // 需要时 OrekiEternityAutomation.shouldHoldReset 仍可单独调用。

    switch (this.mode) {
      case AUTO_CRUNCH_MODE.AMOUNT:
        return gainedInfinityPoints().gte(this.amount);
      case AUTO_CRUNCH_MODE.TIME:
        return Time.thisInfinityRealTime.totalSeconds > this.time;
      case AUTO_CRUNCH_MODE.X_HIGHEST:
      default:
        return gainedInfinityPoints().gte(this.highestPrevPrestige.times(this.xHighest));
    }
  }

  /**
   * [Oreki AD3b] 是否应该「攒着不坍缩，等反物质爬到 ID1 门槛」。
   * 只读判断；窗口：已 Break / 未解锁永恒 / 非挑战 / 非毁灭 / IP 已 ≥ 1e8 / maxAM 还没到 1e1100。
   */
  get waitingForId1Peak() {
    try {
      if (!player.break) return false;
      // [Oreki R26] 原来这里是 `if (PlayerProgress.eternityUnlocked()) return false;`。
      // 现实重置会把无限维度整体 `fullReset()`（ID1 重新锁定，门槛仍是 1e1100），
      // 而永久进度标志永远为 true → 第一次现实之后这个「攒着别坍缩」的保护消失，
      // 每次坍缩都把反物质打回低位，ID1 的反物质门槛再也爬不到。
      // 改用真实状态：ID1 已解锁才停手。挑战里 `player.break` 为 false，已在上面返回。
      if (InfinityDimension(1).isUnlocked) return false;
      if (NormalChallenge.isRunning || InfinityChallenge.isRunning) return false;
      if (Pelle.isDoomed) return false;
      if (Currency.infinityPoints.value.lt(DC.E8)) return false;
      return player.records.thisEternity.maxAM.lt(DC.E1100);
    } catch (e) {
      return false;
    }
  }

  tick() {
    super.tick();
    if (this.willInfinity) bigCrunchResetRequest(true);
  }

  reset() {
    super.reset();
    if (EternityMilestone.bigCrunchModes.isReached) return;
    // 额外模式未解锁时恢复新档的成长策略，避免固定小额坍缩打断进度。
    this.mode = Player.defaultStart.auto.bigCrunch.mode;
    this.data.xHighest = Player.defaultStart.auto.bigCrunch.xHighest;
  }
}
