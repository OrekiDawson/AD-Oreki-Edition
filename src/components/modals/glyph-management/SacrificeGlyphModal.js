import ModalWrapperChoice from "../ModalWrapperChoice.js";

export default {
  name: "SacrificeGlyphModal",
  components: {
    ModalWrapperChoice
  },
  props: {
    getSelectedGlyph: {
      type: Function,
      required: true
    }
  },
  data() {
    return {
      currentGlyphSacrifice: 0,
      gain: 0,
      glyphType: ""
    };
  },
  computed: {
    message() {
      return `你真的要献祭这个符文吗？你献祭的${this.glyphType}符文总值将从 ${format(this.currentGlyphSacrifice, 2, 2)} 提升至 ${format(this.currentGlyphSacrifice + this.gain, 2, 2)}。`;
    }
  },
  methods: {
    update() {
      if (!Modal.glyphSacrifice.isOpen) return;
      const glyph = this.getSelectedGlyph();
      if (!glyph) {
        this.selectedGlyphChanged();
        return;
      }
      this.glyphType = glyph.type;
      this.currentGlyphSacrifice = player.reality.glyphs.sac[glyph.type];
      this.gain = GlyphSacrificeHandler.glyphSacrificeGain(glyph);
    },
    selectedGlyphChanged() {
      this.emitClose();
      Modal.message.show("选中的符文改变了位置或发生了其他变化。");
    },
    handleYesClick() {
      if (!Modal.glyphSacrifice.isOpen) return;
      const glyph = this.getSelectedGlyph();
      if (!glyph) {
        this.selectedGlyphChanged();
        return;
      }
      this.emitClose();
      GlyphSacrificeHandler.sacrificeGlyph(glyph, true);
    },
  },
  template: `
  <ModalWrapperChoice
    option="glyphSacrifice"
    :confirm-fn="handleYesClick"
  >
    <template #header>
      你将要献祭一个符文。
    </template>
    <div class="c-modal-message__text">
      {{ message }}
    </div>
  </ModalWrapperChoice>
  `
};