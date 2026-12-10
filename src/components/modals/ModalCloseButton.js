import PrimaryButton from "../PrimaryButton.js";

export default {
  name: "ModalCloseButton",
  components: {
    PrimaryButton
  },
  template: `
  <PrimaryButton
    class="o-primary-btn--modal-close c-modal__close-btn"
    aria-label="关闭"
    @click="emitClick"
  >
    <span class="oreki-material-icon" aria-hidden="true">&#xE5CD;</span>
    <span class="oreki-legacy-icon" aria-hidden="true">&times;</span>
  </PrimaryButton>
  `
};