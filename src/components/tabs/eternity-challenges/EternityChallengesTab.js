import ChallengeGrid from "../../ChallengeGrid.js";
import ChallengeTabHeader from "../../ChallengeTabHeader.js";
import EternityChallengeBox from "./EternityChallengeBox.js";

export default {
  name: "EternityChallengesTab",
  components: {
    ChallengeTabHeader,
    ChallengeGrid,
    EternityChallengeBox
  },
  data() {
    return {
      unlockedCount: 0,
      showAllChallenges: false,
      autoEC: false,
      isAutoECVisible: false,
      hasUpgradeLock: false,
      remainingECTiers: 0,
      hasAutoECTarget: false,
      autoECIsImmediate: false,
      isECRunning: false,
      untilNextEC: TimeSpan.zero,
      hasECR: false,
    };
  },
  computed: {
    challenges() {
      return EternityChallenges.all;
    },
    upgradeLockNameText() {
      return RealityUpgrade(12).isLockingMechanics
        ? RealityUpgrade(12).name
        : ImaginaryUpgrade(15).name;
    },
    nextECText() {
      if (!this.autoEC) return "已暂停";
      if (this.isECRunning) return "等待当前挑战结束";
      if (!this.hasAutoECTarget) return "请先解锁一个未完成的挑战";
      if (this.autoECIsImmediate || this.untilNextEC.totalMilliseconds === 0) return "可尝试启动";
      return "还需 " + this.untilNextEC + "（游戏内计时）";
    }
  },
  methods: {
    update() {
      this.showAllChallenges = player.options.showAllChallenges;
      this.unlockedCount = EternityChallenges.all
        .filter(this.isChallengeVisible)
        .length;
      this.isAutoECVisible = Perk.autocompleteEC1.canBeApplied;
      this.autoEC = player.reality.autoEC;
      const autoStart = EternityChallenges.autoComplete;
      this.hasUpgradeLock = autoStart.hasUpgradeLock;
      this.remainingECTiers = EternityChallenges.remainingCompletions;
      this.hasAutoECTarget = Boolean(autoStart.nextChallenge);
      this.autoECIsImmediate = autoStart.isImmediate;
      this.isECRunning = EternityChallenge.isRunning;
      if (this.isAutoECVisible && this.hasAutoECTarget) {
        this.untilNextEC.setFrom(Math.max(autoStart.interval - player.reality.lastAutoEC, 0));
      }
      this.hasECR = Perk.studyECRequirement.isBought;
    },
    isChallengeVisible(challenge) {
      return challenge.completions > 0 || challenge.isUnlocked || challenge.hasUnlocked ||
        (this.showAllChallenges && PlayerProgress.realityUnlocked());
    }
  },
  template: `
  <div class="l-challenges-tab">
    <ChallengeTabHeader />
    <div v-if="isAutoECVisible">
      启用自动启动后，计时到期会尝试进入当前已解锁且未完成的永恒挑战。达到挑战目标并满足限制后，才可正常结算。
    </div>
    <div
      v-if="isAutoECVisible && remainingECTiers > 0"
      class="c-challenges-tab__auto-ec-info l-challenges-tab__auto-ec-info"
    >
      <div class="l-challenges-tab__auto-ec-timers">
        <span
          v-if="hasUpgradeLock"
          class="l-emphasis"
          data-v-eternity-challenges-tab
        >
          因升级“{{ upgradeLockNameText }}”的条件锁，暂时禁用自动启动永恒挑战。
        </span>
        <span v-else>
          自动启动状态：{{ nextECText }}
        </span>
        <br>
      </div>
    </div>
    <div>
      再次完成永恒挑战可获得更高奖励，最多可重复 {{ formatInt(5) }} 次。<br>
      奖励效果永久生效，也无需购买对应的永恒挑战时间研究。
    </div>
    <div v-if="!hasECR">  
  当你重置已解锁的永恒挑战时，无需重新达成次要解锁条件即可再次解锁（直至完成该挑战）；仅需消耗时间之理数。  
    </div>  
    <div v-if="unlockedCount !== 12">  
      你已解锁 {{ formatInt(unlockedCount) }} / {{ formatInt(12) }} 个永恒挑战。  
    </div>  
    <div v-else>  
      你已解锁全部 {{ formatInt(12) }} 个永恒挑战。  
    </div>
    <ChallengeGrid
      v-slot="{ challenge }"
      :challenges="challenges"
      :is-challenge-visible="isChallengeVisible"
    >
      <EternityChallengeBox :challenge="challenge" />
    </ChallengeGrid>
  </div>
  `
};