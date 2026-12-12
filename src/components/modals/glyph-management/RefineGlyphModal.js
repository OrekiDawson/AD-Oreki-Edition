import ModalWrapperChoice from "../ModalWrapperChoice.js";

export default {
  name: "RefineGlyphModal",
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
      resourceAmount: 0,
      resourceUnlocked: false,
      resourceName: "",
      after: 0,
      cap: 0
    };
  },
  methods: {
    update() {
      if (!Modal.glyphRefine.isOpen) return;
      const glyph = this.getSelectedGlyph();
      if (!glyph) {
        this.selectedGlyphChanged();
        return;
      }
      const resource = GlyphSacrificeHandler.glyphAlchemyResource(glyph);
      this.resourceName = resource.name;
      this.resourceAmount = resource.amount;
      this.resourceUnlocked = resource.isUnlocked;
      this.cap = GlyphSacrificeHandler.glyphEffectiveCap(glyph);
      this.after = resource.amount + GlyphSacrificeHandler.glyphRefinementGain(glyph);
    },
    selectedGlyphChanged() {
      this.emitClose();
      Modal.message.show("选中的符文改变了位置或发生了其他变化。");
    },
    handleYesClick() {
      if (!Modal.glyphRefine.isOpen) return;
      const glyph = this.getSelectedGlyph();
      if (!glyph) {
        this.selectedGlyphChanged();
        return;
      }
      this.emitClose();
      GlyphSacrificeHandler.refineGlyph(glyph);
    },
  },
  template: `
  <ModalWrapperChoice
    option="glyphRefine"
    :confirm-fn="handleYesClick"
  >
    <template #header>
      你即将精炼符文
    </template>
    <div
      v-if="resourceUnlocked"
      class="c-modal-message__text"
    >
      精炼一个符文会将其从你的仓库中移除，同时你将使 {{ resourceName }} 炼金资源从 {{ format(resourceAmount, 2, 2) }} 提升至 {{ format(after, 2, 2) }}。该符文最多可将你的 {{ resourceName }} 资源提升至 {{ format(cap, 2, 2) }}。
    </div>
    <div
      v-else
      class="c-modal-message__text"
    >
     你无法获得任何 {{ resourceName }} 炼金资源，因为你尚未解锁该符文的资源。你仍然可以进行精炼，但不会有任何效果。建议改为献祭该符文。
    </div>
  </ModalWrapperChoice>
  `
};