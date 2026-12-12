import ImportFilterSingleType from "./ImportFilterSingleType.js";
import ModalWrapperChoice from "./ModalWrapperChoice.js";
import PrimaryButton from "../PrimaryButton.js";

export default {
  name: "ImportFilterModal",
  components: {
    ModalWrapperChoice,
    PrimaryButton,
    ImportFilterSingleType
  },
  data() {
    return {
      currentSettings: {},
      input: "",
    };
  },
  computed: {
    inputIsValid() {
      return this.parsedSettings !== null;
    },
    parsedSettings() {
      let parts;
      try {
        parts = GameSaveSerializer.decodeText(this.input, "glyph filter").split("|");
      } catch {
        return null;
      }
      const types = ALCHEMY_BASIC_GLYPH_TYPES;
      if (parts.length !== 3 + types.length) return null;
      const isNumber = value => /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/u.test(value) &&
        Number.isFinite(Number(value));
      const general = parts.slice(0, 3);
      if (!general.every(isNumber)) return null;
      const [select, simple, trash] = general.map(Number);
      const simpleIsValid = Number.isSafeInteger(simple) || (simple >= 0 && simple <= 8);
      if (!Object.values(AUTO_GLYPH_SCORE).includes(select) ||
          !Object.values(AUTO_GLYPH_REJECT).includes(trash) || !simpleIsValid) return null;

      const typeInfo = {};
      for (const [index, type] of types.entries()) {
        const fields = parts[index + 3].split(",");
        if (fields.length !== 5 || !fields.slice(0, 4).every(isNumber)) return null;
        const scores = fields[4].split("/");
        const effectCountForType = Player.defaultStart.reality.glyphs.filter.types[type].effectScores.length;
        if (scores.length !== effectCountForType || !scores.every(isNumber)) return null;
        const [rarity, score, effectCount, specifiedMask] = fields.slice(0, 4).map(Number);
        if (!Number.isSafeInteger(effectCount) || !Number.isSafeInteger(specifiedMask)) return null;
        typeInfo[type] = { rarity, score, effectCount, specifiedMask, effectScores: scores.map(Number) };
      }
      return { select, simple, trash, types: typeInfo };
    },
    selectStr() {
      return this.changedValue(this.currentSettings.select, this.parsedSettings.select,
        x => AutoGlyphProcessor.filterModeName(x));
    },
    basicCountStr() {
      return this.changedValue(this.currentSettings.simple, this.parsedSettings.simple,
        value => Number.isInteger(value) ? formatInt(value) : String(value));
    },
    trashStr() {
      return this.changedValue(this.currentSettings.trash, this.parsedSettings.trash,
        x => AutoGlyphProcessor.trashModeDesc(x));
    },
    // Hide effarig if it hasn't been unlocked yet
    availableTypes() {
      return ALCHEMY_BASIC_GLYPH_TYPES.filter(t => !GlyphTypes.locked.map(e => e.id).includes(t));
    },
    settingTooltipText() {
      return `将鼠标悬停在各框上可查看更多详情。✔ 和 ✘ 符号分别表示该词条在“指定词条模式”下被选中或未被选中。`;
    }
  },
  mounted() {
    this.$refs.input.select();
  },
  methods: {
    update() {
      this.currentSettings = JSON.parse(JSON.stringify(player.reality.glyphs.filter));
    },
    changedValue(oldVal, newVal, applyFn) {
      if (oldVal === newVal) return "（无变化）";
      return `${applyFn(oldVal)} ➜ ${applyFn(newVal)}`;
    },
    importFilter(event) {
      if (event?.isComposing || event?.keyCode === 229) return;
      if (this.parsedSettings === null) return;
      this.emitClose();
      player.reality.glyphs.filter = this.parsedSettings;
    },
  },
  template: `
  <ModalWrapperChoice
    :show-cancel="!inputIsValid"
    :show-confirm="false"
  >
    <template #header>
      导入符文筛选设置
    </template>
    注意：除当前选择的模式外，导入的符文筛选设置将覆盖所有模式的设置。
    <input
      ref="input"
      v-model="input"
      type="text"
      class="c-modal-input c-modal-import__input"
      @keydown.enter="importFilter"
      @keyup.esc="emitClose"
    >
    <div class="c-modal-import__save-info">
      <div v-if="!input" />
      <div v-else-if="inputIsValid">
        <b>选择模式：</b> {{ selectStr }}
        <br>
        <b>效果数量：</b> {{ basicCountStr }}
        <br>
        <b>不符合的符文：</b> {{ trashStr }}
        <br>
        <u><b>按符文类型分别设置</b></u> <span :ach-tooltip="settingTooltipText">
          <i class="fas fa-question-circle" />
        </span>
        <br>
        <ImportFilterSingleType
          v-for="type in availableTypes"
          :key="type"
          class="c-single-type"
          :type="type"
          :curr-settings="currentSettings.types[type]"
          :new-settings="parsedSettings.types[type]"
          data-v-import-filter-modal
        />
      </div>
      <div v-else>
        导入的符文筛选无效
      </div>
    </div>

    <PrimaryButton
      v-if="inputIsValid"
      class="o-primary-btn--width-medium c-modal-message__okay-btn c-modal__confirm-btn"
      @click="importFilter"
    >
      导入
    </PrimaryButton>
  </ModalWrapperChoice>
  `
};
