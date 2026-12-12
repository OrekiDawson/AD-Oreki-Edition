export default {
  name: "AutomatorDocsTemplateList",
  data() {
    return {
      isBlock: false,
      blockTemplates: [],
    };
  },
  computed: {
    templates: () => GameDatabase.reality.automator.templates.scripts,
    pasteText() {
      return this.isBlock
        ? `创建一个特殊积木块，将其拖拽至自动机中的目标位置，该积木块将自动填充模板所需的所有独立积木块。`
        : `此面板将把脚本模板复制到剪贴板，你可以随时将脚本模板直接粘贴到自动机中。`;
    }
  },
  methods: {
    update() {
      this.isBlock = player.reality.automator.type === AUTOMATOR_TYPE.BLOCK;
      this.blockTemplates = AutomatorData.blockTemplates;
    },
    showModal(template) {
      Modal.automatorScriptTemplate.show(template);
    },
    cloneTemplate(template) {
      return { templateBlocks: template.blocks };
    }
  },
  template: `
  <div>
    这些脚本模板能让你在自动机中做一些更普遍的操作。脚本模板可能比手写脚本略慢，但你无需具备编程经验。点击以下任一按钮都会弹出一个提示窗口，你需要在其中输入一些内容。输入需要的内容后，将会生成一个能粘贴到自动机中的脚本模板。
    <button
      v-for="template in templates"
      :key="template.name"
      class="o-primary-btn c-automator-docs-template--button l-automator__button"
      @click="showModal(template)"
      data-v-automator-docs-template-list
    >
      模板：{{ template.name }}
    </button>
    由于你当前处于{{ isBlock ? "积木块" : "文本" }}编辑器，此面板将{{ pasteText }}
    <br>
    <br>
    <draggable
      v-if="isBlock"
      :key="blockTemplates.length"
      class="template-container"
      :list="blockTemplates"
      :group="{ name: 'code-blocks', pull: 'clone', put: false }"
      :sort="false"
      :clone="cloneTemplate"
      data-v-automator-docs-template-list
    >
      <div
        v-for="(template, i) in blockTemplates"
        :key="i"
        class="o-automator-command o-automator-block-list draggable-blocks"
        data-v-automator-docs-template-list
      >
        {{ template.name }}
      </div>
    </draggable>
  </div>
  `
};
