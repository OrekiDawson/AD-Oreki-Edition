import PrimaryButton from "../PrimaryButton.js";

export default {
  name: "ModalCloseButton",
  components: {
    PrimaryButton
  },
  data() {
    return { iconFontReady: false };
  },
  mounted() {
    document.fonts?.load('400 1em "Oreki Material Symbols Rounded"', "\uE5CD").then(faces => {
      this.iconFontReady = faces.length > 0;
    }, () => {});
  },
  template: `
  <PrimaryButton
    class="o-primary-btn--modal-close c-modal__close-btn"
    aria-label="关闭"
    @click="emitClick"
  >
    <span v-if="iconFontReady" class="oreki-material-icon" aria-hidden="true">&#xE5CD;</span>
    <span v-else aria-hidden="true">&times;</span>
  </PrimaryButton>
  `
};
