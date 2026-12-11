import HintText from "../../HintText.js";
import TimeStudyButton from "./TimeStudyButton.js";

export default {
  name: "ECTimeStudy",
  components: {
    TimeStudyButton,
    HintText
  },
  props: {
    setup: {
      type: Object,
      required: true
    }
  },
  data() {
    return {
      hasRequirement: false,
      requirement: {
        current: new Decimal(),
        total: new Decimal()
      },
      completions: 0,
      showTotalCompletions: false,
      isRunning: false,
      isUnlocked: false,
      lastStartClickAt: null,
    };
  },
  computed: {
    study() {
      return this.setup.study;
    },
    id() {
      return this.study.id;
    },
    config() {
      return this.study.config;
    },
    hasNumberRequirement() {
      return typeof this.study.requirementCurrent === "number";
    },
    formatValue() {
      return this.config.secondary.formatValue;
    },
    // Linebreaks added to avoid twitching in scientific notation
    needsFirstLinebreak() {
      return this.study.id === 7;
    },
    needsSecondLinebreak() {
      return [3, 4, 7].includes(this.study.id);
    }
  },
  created() {
    this.on$(GAME_EVENT.GAME_LOAD, () => { this.lastStartClickAt = null; });
  },
  methods: {
    handleUnlockedClick() {
      if (EternityChallenge.isRunning || GameEnd.creditsEverClosed) {
        this.lastStartClickAt = null;
        return;
      }
      const now = performance.now();
      if (this.lastStartClickAt !== null && now - this.lastStartClickAt < 750) {
        this.lastStartClickAt = null;
        this.study.challenge.requestStart();
      } else {
        this.lastStartClickAt = now;
      }
    },
    update() {
      const id = this.id;
      const study = this.study;
      const ec = EternityChallenge(id);
      this.hasRequirement = !Perk.studyECRequirement.isBought && !study.wasRequirementPreviouslyMet;
      this.completions = ec.completions;
      this.showTotalCompletions = !Enslaved.isRunning || id !== 1;
      this.isRunning = EternityChallenge.current?.id === id;
      this.isUnlocked = ec.isUnlocked;
      if (!this.hasRequirement || id > 10) return;
      const requirement = this.requirement;
      if (this.hasNumberRequirement) {
        requirement.total = study.requirementTotal;
        requirement.current = Math.min(study.requirementCurrent, requirement.total);
      } else {
        requirement.total.copyFrom(study.requirementTotal);
        requirement.current.copyFrom(study.requirementCurrent.min(requirement.total));
      }
    }
  },
  template: `
  <TimeStudyButton :setup="setup" :special-click="handleUnlockedClick">
    <HintText
      type="studies"
      class="l-hint-text--time-study"
    >
      永恒挑战{{ id }}
    </HintText>
    永恒挑战 {{ id }}
    ({{ formatInt(completions) }}<span v-if="showTotalCompletions">/{{ formatInt(5) }}</span>)
    <template v-if="hasRequirement">
      <br>
      要求：
      <br v-if="needsFirstLinebreak">
      <span v-if="config.secondary.path">仅使用{{ config.secondary.path }}路径</span>
      <span v-else>
        {{ formatValue(requirement.current) }}/{{ formatValue(requirement.total) }}
        <br v-if="needsSecondLinebreak">
        {{ config.secondary.resource }}
      </span>
    </template>
    <span v-if="isUnlocked && !isRunning"><br>双击以开始</span>
    <span v-else-if="isRunning"><br>正在进行</span>
  </TimeStudyButton>
  `
};
