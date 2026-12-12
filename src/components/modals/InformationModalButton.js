import { openExternalLink } from "../../utility/open-external-link.js";

export default {
  name: "InformationModalButton",
  props: {
    name: {
      type: String,
      required: true
    },
    icon: {
      type: String,
      required: true
    },
    link: {
      type: String,
      required: false,
      default: null
    },
    showModal: {
      type: String,
      required: false,
      default: null
    },
  },
  methods: {
    openAssociatedModal() {
      Modal[this.showModal].show();
    },
    openLink() {
      openExternalLink(this.link);
    }
  },
  template: `
  <span
    :ach-tooltip="name"
    class="c-socials--icon__wrapper"
    data-v-information-modal-button
  >
    <button
      type="button"
      class="c-socials--icon"
      :aria-label="name"
      data-v-information-modal-button
      @click="link ? openLink() : openAssociatedModal()"
    >
      <i :class="icon" aria-hidden="true" />
    </button>
  </span>
  `
};