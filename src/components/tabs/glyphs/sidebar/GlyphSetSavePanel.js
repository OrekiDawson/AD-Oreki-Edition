import GlyphSetPreview from "../../../GlyphSetPreview.js";
import ToggleButton from "../../../ToggleButton.js";

export default {
  name: "GlyphSetSavePanel",
  components: {
    ToggleButton,
    GlyphSetPreview
  },
  data() {
    return {
      hasEquipped: true,
      glyphSets: [],
      names: [],
      effects: false,
      rarity: false,
      level: false,
    };
  },
  computed: {
    questionmarkTooltip() {
      return `符文预设类似于时间研究预设，允许你一次性装备整套先前保存的符文。`;
    },
    noSet() {
      return `该槽位中无符文预设`;
    },
  },
  watch: {
    effects(newValue) {
      player.options.ignoreGlyphEffects = newValue;
    },
    rarity(newValue) {
      player.options.ignoreGlyphRarity = newValue;
    },
    level(newValue) {
      player.options.ignoreGlyphLevel = newValue;
    },
  },
  created() {
    this.on$(GAME_EVENT.GLYPHS_EQUIPPED_CHANGED, this.refreshGlyphSets);
    this.on$(GAME_EVENT.GLYPH_SET_SAVE_CHANGE, this.refreshGlyphSets);
    this.refreshGlyphSets();
    for (let i = 0; i < player.reality.glyphs.sets.length; i++) {
      this.names[i] = player.reality.glyphs.sets[i].name;
    }
  },
  methods: {
    update() {
      this.hasEquipped = Glyphs.activeList.length > 0;
      this.effects = player.options.ignoreGlyphEffects;
      this.rarity = player.options.ignoreGlyphRarity;
      this.level = player.options.ignoreGlyphLevel;
    },
    refreshGlyphSets() {
      this.glyphSets = player.reality.glyphs.sets.map(g => Glyphs.copyForRecords(g.glyphs));
    },
    setName(id) {
      const name = this.names[id] === "" ? "" : `：${this.names[id]}`;
      return `符文配置 #${id + 1} ${name}`;
    },
    saveGlyphSet(id) {
      if (!this.hasEquipped || player.reality.glyphs.sets[id].glyphs.length) return;
      player.reality.glyphs.sets[id].glyphs = Glyphs.active.compact();
      this.refreshGlyphSets();
      EventHub.dispatch(GAME_EVENT.GLYPH_SET_SAVE_CHANGE);
    },
    loadGlyphSet(set, id) {
      if (!this.setLengthValid(set)) return;
      const matchRules = {
        level: this.level ? -1 : 0,
        strength: this.rarity ? -1 : 0,
        effects: this.effects ? -1 : 0,
      };
      const presetSlots = set.map((glyph, index) => ({ ...glyph, presetSlot: index }));
      const blockedGlyphs = new Set();
      const options = new Map();
      let missingGlyphs;
      for (;;) {
        const matches = new Map();
        const tryMatch = (glyph, seen) => {
          if (!options.has(glyph)) {
            options.set(glyph, Glyphs.findByValues(glyph, presetSlots, matchRules).map(preset => preset.presetSlot));
          }
          for (const index of options.get(glyph)) {
            if (seen.has(index)) continue;
            seen.add(index);
            if (!matches.has(index) || tryMatch(matches.get(index), seen)) {
              matches.set(index, glyph);
              return true;
            }
          }
          return false;
        };
        for (const glyph of Glyphs.active.compact()) tryMatch(glyph, new Set());

        missingGlyphs = set.length - matches.size;
        const slot = Glyphs.active.indexOf(null);
        if (missingGlyphs === 0 || slot === -1) break;
        // 增广匹配允许把已装备符文分配给另一个预设槽位，不会卸下或替换实际装备。
        const next = Glyphs.sortedInventoryList.find(glyph => !blockedGlyphs.has(glyph) && tryMatch(glyph, new Set()));
        if (!next) break;
        Glyphs.equip(next, slot);
        if (Glyphs.active[slot] !== next) blockedGlyphs.add(next);
      }

      if (missingGlyphs > 0) {
        GameUI.notify.error(`无法基于符文配置 ${this.setName(id)} 找到或装备 ${missingGlyphs} 个符合条件的符文`);
      } else {
        GameUI.notify.success(`${this.setName(id)} 加载成功`);
      }
    },
    deleteGlyphSet(id) {
      if (!player.reality.glyphs.sets[id].glyphs.length) return;
      if (player.options.confirmations.deleteGlyphSetSave) Modal.glyphSetSaveDelete.show({ glyphSetId: id });
      else {
        player.reality.glyphs.sets[id].glyphs = [];
        this.refreshGlyphSets();
        EventHub.dispatch(GAME_EVENT.GLYPH_SET_SAVE_CHANGE);
      }
    },
    nicknameBlur(event) {
      player.reality.glyphs.sets[event.target.id].name = event.target.value.slice(0, 20);
      this.names[event.target.id] = player.reality.glyphs.sets[event.target.id].name;
      this.refreshGlyphSets();
    },
    setLengthValid(set) {
      return set.length && set.length <= Glyphs.activeSlotCount;
    },
    loadingTooltip(set) {
      return this.setLengthValid(set) && this.hasEquipped
        ? "由于你已装备了一些符文，此预设可能无法正确加载。"
        : null;
    },
    glyphSetKey(set, index) {
      return `${index} ${Glyphs.hash(set)}`;
    }
  },
  template: `
  <div class="l-glyph-sacrifice-options c-glyph-sacrifice-options l-glyph-sidebar-panel-size">
    <span
      v-tooltip="questionmarkTooltip"
      class="l-glyph-sacrifice-options__help c-glyph-sacrifice-options__help o-questionmark"
    >
      ?
    </span>
    <div
      class="l-glyph-set-save__header"
      data-v-glyph-set-save-panel
    >
      加载符文预设时，将尝试匹配以下属性。“匹配”模式只会装备与预设完全相同的符文。 使用其他的设置，能在对应的位置上装备“更好的”符文。
    </div>
    <div class="c-glyph-set-save-container">
      <ToggleButton
        v-model="effects"
        class="c-glyph-set-save-setting-button"
        label="词条："
        on="包含"
        off="匹配"
      />
      <ToggleButton
        v-model="level"
        class="c-glyph-set-save-setting-button"
        label="等级："
        on="增加"
        off="匹配"
      />
      <ToggleButton
        v-model="rarity"
        class="c-glyph-set-save-setting-button"
        label="稀有度："
        on="增加"
        off="匹配"
      />
    </div>
    <div
      v-for="(set, id) in glyphSets"
      :key="id"
      class="c-glyph-single-set-save"
      data-v-glyph-set-save-panel
    >
      <div
        class="c-glyph-set-preview-area"
        data-v-glyph-set-save-panel
      >
        <GlyphSetPreview
          :key="glyphSetKey(set, id)"
          :text="setName(id)"
          :text-hidden="true"
          :glyphs="set"
          :flip-tooltip="true"
          :none-text="noSet"
        />
      </div>
      <div
        class="c-glyph-single-set-save-flexbox"
        data-v-glyph-set-save-panel
      >
        <div ach-tooltip="Set a custom name (up to 20 characters)">
          <input
            :id="id"
            type="text"
            size="20"
            maxlength="20"
            placeholder="自定义预设名称"
            class="c-glyph-sets-save-name__input"
            :value="names[id]"
            @blur="nicknameBlur"
          >
        </div>
        <div
          class="c-glyph-single-set-save-flexbox-buttons"
          data-v-glyph-set-save-panel
        >
          <button
            class="c-glyph-set-save-button"
            :class="{'c-glyph-set-save-button--unavailable': !hasEquipped || set.length}"
            @click="saveGlyphSet(id)"
          >
            保存
          </button>
          <button
            v-tooltip="loadingTooltip(set)"
            class="c-glyph-set-save-button"
            :class="{'c-glyph-set-save-button--unavailable': !setLengthValid(set)}"
            @click="loadGlyphSet(set, id)"
          >
            加载
          </button>
          <button
            class="c-glyph-set-save-button"
            :class="{'c-glyph-set-save-button--unavailable': !set.length}"
            @click="deleteGlyphSet(id)"
          >
            删除
          </button>
        </div>
      </div>
    </div>
  </div>
  `
};