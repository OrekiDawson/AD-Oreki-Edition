import InformationModalButton from "./InformationModalButton.js";
import ModalCloseButton from "./ModalCloseButton.js";

export default {
  name: "InformationModal",
  components: {
    ModalCloseButton,
    InformationModalButton
  },
  template: `
  <div
    class="l-information-modal c-information-modal"
    data-v-information-modal
  >
    <ModalCloseButton @click="emitClose" />
    <div
      class="l-h2p-header"
      data-v-information-modal
    >
      <div
        class="c-h2p-title"
        data-v-information-modal
      >
        关于反物质维度：极速版
      </div>
    </div>
    <div
      class="c-info-body"
      data-v-information-modal
    >
      《反物质维度》是由芬兰开发者 Hevipelle 创作的放置增量游戏，最初是 2016 年的个人项目，后由大型开发测试团队共同完善。
      <br>
      <br>
      游戏采用渐进式分层玩法，包含多重声望系统。“游戏帮助”按钮提供进度攻略指南。
      <br>
      <br>
      <span lang="en">Antimatter Dimensions: Hyperfast</span>（AD Hyperfast）是基于<a href="https://ivark.github.io/AntimatterDimensions/" target="_blank" rel="noopener noreferrer"> Antimatter Dimensions </a>的非官方 MOD。可在<a href="https://github.com/OrekiDawson/Antimatter-Dimensions-Hyperfast" target="_blank" rel="noopener noreferrer">极速版主工程</a>查看源码与更新。中文内容沿用安卓版译文并持续补充。
      <br>
      <br>
      特别感谢安卓版翻译者对反物质维度中文社区做出的贡献。
      <br>
      <br>
      界面使用小米 MiSans 字体。<a href="https://hyperos.mi.com/font/zh/download/" target="_blank" rel="noopener noreferrer">字体与许可协议</a>。
    </div>
    <div
      class="l-socials"
      data-v-information-modal
    >
      <InformationModalButton
        name="原版 GitHub 仓库"
        icon="fa-brands fa-github"
        link="https://github.com/IvarK/AntimatterDimensionsSourceCode"
      />
      <InformationModalButton
        name="Reddit 社区"
        icon="fa-brands fa-reddit-alien"
        link="https://www.reddit.com/r/AntimatterDimensions/"
      />
      <InformationModalButton
        name="Discord 服务器"
        icon="fa-brands fa-discord"
        link="https://discord.gg/ST9NaXa"
      />
      <InformationModalButton
        name="Google Play 商店"
        icon="fa-brands fa-google-play"
        link="https://play.google.com/store/apps/details?id=kajfosz.antimatterdimensions"
      />
      <InformationModalButton
        name="App Store"
        icon="fa-brands fa-app-store-ios"
        link="https://apps.apple.com/us/app/antimatter-dimensions/id6738206800"
      />
      <InformationModalButton
        name="Steam 平台"
        icon="fa-brands fa-steam"
        link="https://store.steampowered.com/app/1399720/Antimatter_Dimensions/"
      />
      <InformationModalButton
        name="开发团队"
        icon="fa-solid fa-users"
        show-modal="credits"
      />
      <InformationModalButton
        name="更新日志"
        icon="fa-solid fa-file-lines"
        show-modal="changelog"
      />
    </div>
  </div>
  `
};
