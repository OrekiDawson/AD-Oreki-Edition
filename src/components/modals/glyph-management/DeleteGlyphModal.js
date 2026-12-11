import ModalWrapperChoice from "../ModalWrapperChoice.js";

export default {
  name: "DeleteGlyphModal",
  components: {
    ModalWrapperChoice
  },
  props: {
    getSelectedGlyph: {
      type: Function,
      required: true
    }
  },
  methods: {
    update() {
      if (Modal.glyphDelete.isOpen && !this.getSelectedGlyph()) this.selectedGlyphChanged();
    },
    selectedGlyphChanged() {
      this.emitClose();
      Modal.message.show("选中的符文改变了位置或发生了其他变化！");
    },
    handleYesClick() {
      if (!Modal.glyphDelete.isOpen) return;
      const glyph = this.getSelectedGlyph();
      if (!glyph) {
        this.selectedGlyphChanged();
        return;
      }
      this.emitClose();
      Glyphs.removeFromInventory(glyph);
    },
  },
  template: `
  <ModalWrapperChoice :confirm-fn="handleYesClick">
    <template #header>
      你将要移除符文
    </template>
    <div class="c-modal-message__text">
      删除符文将使其从你的仓库中永久移除！
      <div class="c-modal-hard-reset-danger">
        在解锁符文献祭功能前，删除符文没有任何益处！
      </div>
    </div>
  </ModalWrapperChoice>
  `
};
