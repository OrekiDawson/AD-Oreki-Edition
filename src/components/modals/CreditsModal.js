import CreditsDisplay from "../CreditsDisplay.js";
import ModalWrapper from "./ModalWrapper.js";

export default {
  name: "CreditsModal",
  components: {
    CreditsDisplay,
    ModalWrapper
  },
  template: `
  <ModalWrapper
    class="l-credits-modal c-credits-modal"
    data-v-credits-modal
  >
    <template #header>
      <h1 class="c-game-header__antimatter">
        反物质维度：极速版
      </h1>
    </template>
    <div
      class="c-credits-modal__body"
      data-v-credits-modal
    >
      <p lang="en">Antimatter Dimensions: Hyperfast</p>
      <p>AD Hyperfast 是基于 Antimatter Dimensions 的非官方 MOD。</p>
      <CreditsDisplay :is-modal="true" />
    </div>
  </ModalWrapper>
  `
};