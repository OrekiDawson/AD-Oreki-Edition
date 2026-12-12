import { expect, test } from "@playwright/test";

test("导入后下一轮按名称重新绑定研究预设槽位", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const unlock = Object.getOwnPropertyDescriptor(Player, "automatorUnlocked");
    const originalTree = window.TimeStudyTree;
    const loads = [];
    Object.defineProperty(Player, "automatorUnlocked", { configurable: true, value: true });
    window.TimeStudyTree = class extends originalTree {
      constructor(studies) {
        if (typeof studies === "string") loads.push(studies);
        super(studies);
      }
    };
    try {
      const backend = AutomatorBackend;
      player.timestudy.presets[0] = { name: "Pace", studies: "11|0" };
      const script = backend.newScript();
      backend.saveScript(script.id, "studies nowait load name Pace");
      backend.state.repeat = true;
      if (!backend.start(script.id)) throw new Error("测试脚本无法执行");
      const oldFrame = backend.stack.top;
      const data = backend.serializeAutomatorData(["待修复", "0:Different:21|0*1:Pace:11,21|0", "", "not a command"]);
      const adopted = backend.importFullScriptData(GameSaveSerializer.encodeText(data, "automator data"), {});
      const keptFrame = oldFrame === backend.stack.top;
      loads.length = 0;
      backend.singleStep();
      backend.singleStep();
      return { adopted, keptFrame, loads: loads.filter(studies => studies === "21|0" || studies === "11,21|0") };
    } finally {
      window.TimeStudyTree = originalTree;
      Object.defineProperty(Player, "automatorUnlocked", unlock);
    }
  });
  expect(result).toEqual({ adopted: false, keptFrame: true, loads: ["21|0", "11,21|0"] });
});

test("导入共享常量后，运行中的脚本在下一轮才应用新值", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    GameIntervals.stop();
    const unlock = Object.getOwnPropertyDescriptor(Player, "automatorUnlocked");
    Object.defineProperty(Player, "automatorUnlocked", { configurable: true, value: true });
    try {
      const backend = AutomatorBackend;
      backend.modifyConstant("delaySeconds", "0");
      const script = backend.newScript();
      backend.saveScript(script.id, "pause delaySeconds");
      backend.state.repeat = true;
      if (!backend.start(script.id)) throw new Error("测试脚本无法执行");
      const originalFrame = backend.stack.top;
      const data = backend.serializeAutomatorData(["待修复", "", "delaySeconds:7", "not a command"]);
      const adopted = backend.importFullScriptData(GameSaveSerializer.encodeText(data, "automator data"), {});
      const previousRoundKept = backend.stack.top === originalFrame;
      backend.singleStep();
      const nextFrame = backend.stack.top;
      backend.singleStep();
      return {
        adopted,
        previousRoundKept,
        previousRoundFinished: nextFrame !== originalFrame,
        newDelayApplied: nextFrame === backend.stack.top && nextFrame.commandState?.timeMs === 0,
        sameRunningScript: backend.state.topLevelScript === script.id,
      };
    } finally {
      Object.defineProperty(Player, "automatorUnlocked", unlock);
    }
  });
  expect(result).toEqual({ adopted: false, previousRoundKept: true, previousRoundFinished: true,
    newDelayApplied: true, sameRunningScript: true });
});

test("自动机 NOWAIT 仍尝试一次合法挑战解锁", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const results = await page.evaluate(() => {
    GameIntervals.stop();
    const unlock = Object.getOwnPropertyDescriptor(Player, "automatorUnlocked");
    const study = TimeStudy.eternityChallenge(1);
    const originalPurchase = study.purchase;
    Object.defineProperty(Player, "automatorUnlocked", { configurable: true, value: true });
    try {
      return [[true, true], [true, false], [false, false]].map(([nowait, available]) => {
        const attempts = [];
        study.purchase = auto => { attempts.push(auto); return available; };
        const script = AutomatorBackend.newScript();
        const command = nowait ? "unlock nowait ec 1" : "unlock ec 1";
        AutomatorBackend.saveScript(script.id, `${command}\nnotify "后续"`);
        if (!AutomatorBackend.start(script.id, AUTOMATOR_MODE.PAUSE)) throw new Error("测试脚本无法执行");
        AutomatorBackend.singleStep();
        const line = AutomatorBackend.currentLineNumber;
        AutomatorBackend.stop();
        return { attempts, line };
      });
    } finally {
      study.purchase = originalPurchase;
      Object.defineProperty(Player, "automatorUnlocked", unlock);
    }
  });
  expect(results).toEqual([{ attempts: [true], line: 2 }, { attempts: [true], line: 2 },
    { attempts: [true], line: 1 }]);
});

test("自动机外层 UNTIL 接收嵌套子块运行期间的重置事件", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const lines = await page.evaluate(() => {
    GameIntervals.stop();
    const unlock = Object.getOwnPropertyDescriptor(Player, "automatorUnlocked");
    Object.defineProperty(Player, "automatorUnlocked", { configurable: true, value: true });
    try {
      const script = AutomatorBackend.newScript();
      AutomatorBackend.saveScript(script.id,
        'until infinity {\nif AM >= 0 {\nnotify "子块"\n}\n}\nnotify "已退出"');
      if (!AutomatorBackend.start(script.id, AUTOMATOR_MODE.PAUSE)) throw new Error("测试脚本无法执行");
      AutomatorBackend.singleStep();
      AutomatorBackend.singleStep();
      const inside = AutomatorBackend.currentLineNumber;
      // 只传递事件，不执行或模拟结算。这是自动机控制流回归。
      EventHub.logic.dispatch(GAME_EVENT.BIG_CRUNCH_AFTER, []);
      AutomatorBackend.singleStep();
      const loop = AutomatorBackend.currentLineNumber;
      AutomatorBackend.singleStep();
      return { inside, loop, after: AutomatorBackend.currentLineNumber };
    } finally {
      Object.defineProperty(Player, "automatorUnlocked", unlock);
    }
  });
  expect(lines).toEqual({ inside: 3, loop: 1, after: 6 });
});

test("自动机单步进入 IF 或 WHILE 时停在块内首条命令", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const lines = await page.evaluate(() => {
    GameIntervals.stop();
    const unlock = Object.getOwnPropertyDescriptor(Player, "automatorUnlocked");
    Object.defineProperty(Player, "automatorUnlocked", { configurable: true, value: true });
    try {
      return ["if", "while"].map(command => {
        const script = AutomatorBackend.newScript();
        AutomatorBackend.saveScript(script.id, `${command} AM >= 0 {\nnotify "块内"\n}\nnotify "块外"`);
        if (!AutomatorBackend.start(script.id, AUTOMATOR_MODE.PAUSE)) throw new Error("测试脚本无法执行");
        AutomatorBackend.singleStep();
        const inside = AutomatorBackend.currentLineNumber;
        AutomatorBackend.singleStep();
        const after = AutomatorBackend.currentLineNumber;
        AutomatorBackend.stop();
        return { inside, after };
      });
    } finally {
      Object.defineProperty(Player, "automatorUnlocked", unlock);
    }
  });
  expect(lines).toEqual([{ inside: 2, after: 4 }, { inside: 2, after: 1 }]);
});

test("脚本导入核对完整片段及研究预设槽位", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    const backend = AutomatorBackend;
    const encode = (parts, type) => GameSaveSerializer.encodeText(backend.serializeAutomatorData(parts), type);
    const originalPresets = JSON.stringify(player.timestudy.presets);
    const originalScripts = JSON.stringify(player.reality.automator.scripts);
    const accepts = backend.parseScriptContents(encode(["节奏脚本", "pause 1s"], "automator script"));
    const oneField = encode(["无正文"], "automator script");
    const extraField = encode(["节奏脚本", "pause 1s", "多余内容"], "automator script");
    const truncated = GameSaveSerializer.encodeText("00004内容", "automator script");
    const full = encode(["研究脚本", "0:首槽:11|0*5:末槽:21|0", "", "pause 1s"], "automator data");
    const outside = encode(["研究脚本", "6:越界:11|0", "", "pause 1s"], "automator data");
    return {
      accepts,
      rejectsIncomplete: backend.importScriptContents(oneField) === false,
      rejectsExtra: backend.parseScriptContents(extraField) === null,
      rejectsTruncated: backend.parseScriptContents(truncated) === null,
      legalPresetIndexes: backend.parseFullScriptData(full)?.presets.map(preset => preset.id),
      rejectsOutside: backend.importFullScriptData(outside, {}) === false,
      preserved: originalPresets === JSON.stringify(player.timestudy.presets) &&
        originalScripts === JSON.stringify(player.reality.automator.scripts),
    };
  });
  expect(result).toEqual({
    accepts: { name: "节奏脚本", content: "pause 1s" },
    rejectsIncomplete: true,
    rejectsExtra: true,
    rejectsTruncated: true,
    legalPresetIndexes: [0, 5],
    rejectsOutside: true,
    preserved: true,
  });
});

test("无效导入保留在运行的脚本，有效导入继承暂停状态", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(() => {
    const backend = AutomatorBackend;
    const encode = (name, content) => GameSaveSerializer.encodeText(
      backend.serializeAutomatorData([name, content]), "automator script",
    );
    GameIntervals.stop();
    const unlock = Object.getOwnPropertyDescriptor(Player, "automatorUnlocked");
    Object.defineProperty(Player, "automatorUnlocked", { configurable: true, value: true });
    try {
      const original = backend.newScript();
      backend.saveScript(original.id, "pause 1s");
      const started = backend.start(original.id);
      const previousStack = backend.stack.top;
      const rejected = backend.importScriptContents(encode("待修改", "not a command"));
      const draft = backend.findRawScriptObject(backend.state.editorScript);
      const runningPreserved = backend.isRunning && backend.state.topLevelScript === original.id &&
        previousStack === backend.stack.top;
      backend.pause();
      const adopted = backend.importScriptContents(encode("新脚本", "pause 2s"));
      const suspended = backend.isOn && !backend.isRunning && backend.state.topLevelScript === backend.state.editorScript &&
        backend.currentRunningScript.name === "新脚本";
      backend.stop();
      const stoppedImport = backend.importScriptContents(encode("仅编辑", "pause 3s"));
      return { started, rejected, draft: draft.name, runningPreserved, adopted, suspended,
        stopped: stoppedImport === false && !backend.isOn };
    } finally {
      Object.defineProperty(Player, "automatorUnlocked", unlock);
    }
  });
  expect(result).toEqual({ started: true, rejected: false, draft: "待修改", runningPreserved: true,
    adopted: true, suspended: true, stopped: true });
});

test("automator editor views preserve execution until the running script changes", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    const [{ default: controls }, { default: row }, { default: input }] = await Promise.all([
      import("/src/components/tabs/automator/AutomatorControls.js"),
      import("/src/components/tabs/automator/AutomatorBlockSingleRow.js"),
      import("/src/components/tabs/automator/AutomatorBlockSingleInput.js"),
    ]);
    GameIntervals.stop();
    const unlock = Object.getOwnPropertyDescriptor(Player, "automatorUnlocked");
    const backend = AutomatorBackend;
    Object.defineProperty(Player, "automatorUnlocked", { configurable: true, value: true });
    try {
      const running = backend.newScript();
      backend.saveScript(running.id, "pause 1s");
      player.reality.automator.state.editorScript = running.id;
      backend.start(running.id);
      const started = backend.isRunning;
      row.created.call({});
      input.created.call({
        b: {}, block: { id: "regression" }, dropdownOptions: [], initialSelection: "",
        validateInput() {}, recalculateErrorCount() { backend.stop(); },
      });
      row.destroyed.call({});
      backend.saveScript(running.id, running.text);
      const viewPreservedExecution = backend.isRunning;
      backend.pause();

      const other = backend.newScript();
      backend.saveScript(other.id, "not a command");
      player.reality.automator.state.editorScript = other.id;
      AutomatorData.recalculateErrors();
      const hasErrors = AutomatorData.currentErrors().length > 0;
      controls.methods.play.call({ hasErrors, currentScriptID: other.id });
      const resumedOriginal = backend.isRunning && backend.currentRunningScript.id === running.id;
      backend.saveScript(running.id, "pause 2s");
      const editStoppedExecution = !backend.isOn;
      controls.methods.play.call({ hasErrors, currentScriptID: other.id });
      const invalidNeverStarted = !backend.isOn;
      return { started, viewPreservedExecution, hasErrors, resumedOriginal, editStoppedExecution, invalidNeverStarted };
    } finally {
      Object.defineProperty(Player, "automatorUnlocked", unlock);
    }
  });
  expect(result).toEqual({
    started: true,
    viewPreservedExecution: true,
    hasErrors: true,
    resumedOriginal: true,
    editStoppedExecution: true,
    invalidNeverStarted: true,
  });
});

test("自动机等待条件保留大写科学记数法的完整指数", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    const { compile } = await import("/src/core/automator/compiler.js");
    player.reality.automator.constants.RealityTarget = "1E400";
    return ["1e400", "1E400", "RealityTarget"].map(target => {
      const { compiled, errors } = compile("wait ip >= " + target);
      if (errors.length) return { target, errors };
      Currency.infinityPoints.value = new Decimal("9e399");
      AutomatorBackend.clearWaitingState();
      compiled[0].run();
      const waitsBelow = AutomatorData.isWaiting;
      Currency.infinityPoints.value = new Decimal("1e400");
      compiled[0].run();
      return { target, waitsBelow, waitsAt: AutomatorData.isWaiting };
    });
  });
  expect(result).toEqual([
    { target: "1e400", waitsBelow: true, waitsAt: false },
    { target: "1E400", waitsBelow: true, waitsAt: false },
    { target: "RealityTarget", waitsBelow: true, waitsAt: false },
  ]);
});

test("自动机资料面板只提供克隆积木，说明区域不能接收脚本积木", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    const { default: AutomatorBlocks } = await import("/src/components/tabs/automator/AutomatorBlocks.js");
    const palette = new Vue(AutomatorBlocks).$mount();
    document.body.append(palette.$el);
    try {
      const paletteList = palette.$el.querySelector(".block-container").__vue__._sortable;
      const group = paletteList.options.group;
      const editor = { options: { group: { name: "code-blocks" } } };
      return {
        isDropTarget: palette.$children.some(child => child.$el === palette.$el &&
          child._sortable?.options.group.checkPut(child._sortable, editor)),
        pull: group.checkPull(editor, paletteList),
        put: group.checkPut(paletteList, editor),
      };
    } finally {
      palette.$destroy();
      palette.$el.remove();
    }
  });
  expect(result).toEqual({ isDropTarget: false, pull: "clone", put: false });
});

test("积木移动检查可处理没有 Vue 实例的目标容器", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const found = await page.evaluate(async () => {
    const { default: draggable } = await import("/modules/vuedraggable.js");
    const target = document.createElement("div");
    const context = draggable.methods.getRelatedContextFromMoveEvent.call(draggable.methods, { to: target });
    return typeof context.component;
  });
  expect(found).toBe("undefined");
});

test("触屏能够拖动自动机分栏，系统取消后可以重新拖动", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    const { default: AutomatorTab } = await import("/src/components/tabs/automator/AutomatorTab.js");
    const panel = new Vue({
      render(create) {
        return create(AutomatorTab.components.SplitPane, {
          props: { split: "vertical", minPercent: 44, defaultPercent: 50 },
        });
      },
    }).$mount();
    const wrapper = document.createElement("div");
    wrapper.className = "c-automator-split-pane";
    wrapper.id = "split-test";
    Object.assign(wrapper.style, {
      position: "fixed", left: "20px", top: "80px", width: "360px", height: "120px", zIndex: 10000,
    });
    wrapper.append(panel.$el);
    document.body.append(wrapper);
  });
  const handle = page.locator("#split-test .splitter-pane-resizer");
  const leftPane = page.locator("#split-test .splitter-paneL");
  const getPercentage = () => leftPane.evaluate(pane => Number.parseFloat(pane.style.width));
  const touch = await page.context().newCDPSession(page);
  const bounds = await page.locator("#split-test").boundingBox();

  async function send(type, x) {
    const touchPoints = x === undefined ? [] : [{ x, y: bounds.y + 50, id: 1 }];
    await touch.send("Input.dispatchTouchEvent", { type, touchPoints });
  }

  expect(await getPercentage()).toBe(50);
  await send("touchStart", bounds.x + bounds.width * 0.5);
  await send("touchMove", bounds.x + bounds.width * 0.55);
  await expect.poll(getPercentage).toBeGreaterThan(53);
  await send("touchCancel");
  await expect(handle).toBeVisible();
  const position = await handle.boundingBox();
  await send("touchStart", position.x + position.width / 2);
  await send("touchMove", bounds.x + bounds.width * 0.45);
  await send("touchEnd");
  await expect.poll(getPercentage).toBeLessThan(47);

  const positionAfterTouch = await handle.boundingBox();
  await page.mouse.move(positionAfterTouch.x + positionAfterTouch.width / 2, bounds.y + 50);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.54, bounds.y + 50, { steps: 3 });
  await page.mouse.up();
  await expect.poll(getPercentage).toBeGreaterThan(53);

  // 让第二个输入可命中分隔条，即使上游鼠标遮罩已经显示。
  await page.addStyleTag({ content: "#split-test .vue-splitter-container-mask { pointer-events: none; }" });
  for (const finish of ["touchEnd", "touchCancel"]) {
    const grip = await handle.boundingBox();
    const leftBefore = await getPercentage();
    const gripX = grip.x + grip.width / 2;
    await page.mouse.move(gripX, bounds.y + 50);
    await page.mouse.down();
    await send("touchStart", gripX);
    await send("touchMove", bounds.x + bounds.width * (leftBefore > 50 ? 0.46 : 0.54));
    await send(finish);
    expect(await getPercentage()).toBe(leftBefore);
    const mouseTarget = leftBefore > 50 ? 46 : 54;
    await page.mouse.move(bounds.x + bounds.width * mouseTarget / 100, bounds.y + 50, { steps: 3 });
    await expect.poll(getPercentage).toBeCloseTo(mouseTarget, 0);
    await page.mouse.up();
  }
});

test("积木索引重建按 DOM 顺序映射，并保留过渡与页脚语义", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const observed = await page.evaluate(async () => {
    const { default: draggable } = await import("/modules/vuedraggable.js");
    const parent = document.createElement("div");
    const nodes = Array.from({ length: 384 }, () => document.createElement("span"));
    const slots = nodes.map(elm => ({ elm }));
    slots.push({ elm: nodes[0] });
    parent.append(document.createElement("div"), ...nodes.slice().reverse(), document.createElement("footer"));
    const state = {
      getChildrenNodes: () => slots,
      rootContainer: parent,
      transitionMode: false,
      footerOffset: 1,
      $nextTick: callback => callback(),
    };
    const indexOf = Array.prototype.indexOf;
    let scans = 0;
    Array.prototype.indexOf = function(element) {
      if (this.length === slots.length && this[0] === nodes[0]) scans++;
      return indexOf.call(this, element);
    };
    try {
      draggable.methods.computeIndexes.call(state);
      const plain = state.visibleIndexes;
      state.transitionMode = true;
      draggable.methods.computeIndexes.call(state);
      return { plain, transition: state.visibleIndexes, scans };
    } finally {
      Array.prototype.indexOf = indexOf;
    }
  });
  const mapped = Array.from({ length: 384 }, (_, index) => 383 - index);
  expect(observed.plain).toEqual([-1, ...mapped, 385]);
  expect(observed.transition).toEqual([...mapped, 385]);
  expect(observed.scans).toBe(0);
});

test("仅新增自动机常量时显示额外数据提示并尊重忽略选项", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const encoded = await page.evaluate(() => {
    AutomatorBackend.modifyConstant("legacyDelay", "2");
    const data = AutomatorBackend.serializeAutomatorData(["附带常量", "", "newDelay:4", 'notify "已运行"']);
    Modal.importScriptData.show();
    return GameSaveSerializer.encodeText(data, "automator data");
  });
  await page.locator(".c-modal-import__input").fill(encoded);
  await expect(page.getByText("脚本名称：附带常量", { exact: false })).toBeVisible();
  const notice = page.getByText("这将导入与该自动机脚本相关的额外数据。", { exact: true });
  await expect(notice).toBeVisible();
  await page.getByRole("button", { name: "将导入常量" }).click();
  await expect(notice).toBeHidden();
  await page.getByRole("button", { name: "将忽略常量" }).click();
  await expect(notice).toBeVisible();
});

test("自动机事件日志正常显示距上次事件的时间", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    GameIntervals.stop();
    AutomatorData.clearEventLog();
    AutomatorData.logCommandEvent("上一条真实日志", 1);
    AutomatorData.logCommandEvent("下一条真实日志", 2);
    const { default: EventLog } = await import("/src/components/tabs/automator/AutomatorEventLog.js");
    const Log = Vue.extend(EventLog);
    const widget = new Log().$mount();
    document.body.append(widget.$el);
    widget.update();
  });
  const log = page.locator(".c-automator-docs-page");
  await expect(log.getByText("下一条真实日志", { exact: true })).toBeVisible({ timeout: 4000 });
  await log.locator("button.fa-arrow-left").click();
  await expect(log.getByText("第一个已记录的事件", { exact: false })).toBeVisible();
  await expect(log.getByText(/上一事件 .* 后/u)).toBeVisible();
  await log.locator("button.fa-angle-up").click();
  await expect(log.locator(".c-automator-docs-page__indented").first()).toHaveText("下一条真实日志");
  expect(await page.evaluate(() => AutomatorData.eventLog.map(event => event.message)))
    .toEqual(["上一条真实日志", "下一条真实日志"]);
});

test("载入同编号脚本的存档后以目标存档文本继续编辑", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: TextEditor, AutomatorTextUI } =
      await import("/src/components/tabs/automator/AutomatorTextEditor.js");
    const id = AutomatorBackend.newScript().id;
    player.reality.automator.state.editorScript = id;
    ui.view.tabs.reality.automator.editorScriptID = id;
    AutomatorBackend.saveScript(id, 'notify "前一存档"');
    const target = GameSaveSerializer.deserialize(GameSaveSerializer.serialize(player));
    target.reality.automator.scripts[id].content = 'notify "目标存档"';

    const Editor = Vue.extend(TextEditor);
    const widget = new Editor({ propsData: { currentScriptId: id } }).$mount();
    document.body.append(widget.$el);
    await Vue.nextTick();
    const firstDocument = AutomatorTextUI.editor.getDoc();
    const before = firstDocument.getValue();
    GameStorage.loadPlayerObject(target, { skipOffline: true });
    GameIntervals.stop();
    await GameUI.flushPromise;
    await Vue.nextTick();

    const doc = AutomatorTextUI.editor.getDoc();
    const loaded = doc.getValue();
    const distinctDocument = doc !== firstDocument;
    const undoAfterLoad = AutomatorData.undoBuffer.length;
    doc.replaceRange('\nnotify "新编辑"', { line: 0, ch: loaded.length }, undefined, "+input");
    const saved = player.reality.automator.scripts[id].content;
    widget.$destroy();
    return { before, loaded, distinctDocument, undoAfterLoad, saved };
  });
  expect(result).toEqual({
    before: 'notify "前一存档"',
    loaded: 'notify "目标存档"',
    distinctDocument: true,
    undoAfterLoad: 0,
    saved: 'notify "目标存档"\nnotify "新编辑"',
  });
});

test("自动机解析负数时保留时间研究范围分隔符", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  expect(pageErrors).toEqual([]);
  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    const { lexer } = await import("/src/core/automator/lexer.js");
    const { compile } = await import("/src/core/automator/compiler.js");
    const details = input => {
      const tokens = lexer.tokenize(input);
      return { errors: tokens.errors.length, signedOrRange: tokens.tokens
        .filter(token => ["Dash", "NumberLiteral"].includes(token.tokenType.name))
        .map(token => [token.tokenType.name, token.image]) };
    };
    const condition = 'if AM > -1E-3 {\n  notify "负数比较已执行"\n}';
    const reports = [];
    const notify = GameUI.notify.automator;
    GameUI.notify.automator = message => reports.push(message);
    try {
      const compiled = compile(condition);
      if (compiled.errors.length === 0) {
        player.reality.automator.forceUnlock = true;
        const script = AutomatorBackend.newScript();
        AutomatorBackend.saveScript(script.id, condition);
        if (AutomatorBackend.start(script.id, AUTOMATOR_MODE.PAUSE)) {
          AutomatorBackend.singleStep();
          AutomatorBackend.singleStep();
        }
      }
      return {
        condition: details(condition),
        amount: details("auto infinity -2e5 IP"),
        ranges: details("studies purchase 11-22, 31 - 33"),
        execution: reports.some(message => message.includes("负数比较已执行")),
      };
    } finally {
      GameUI.notify.automator = notify;
    }
  });
  expect(pageErrors).toEqual([]);
  expect(result).toEqual({
    condition: { errors: 0, signedOrRange: [["NumberLiteral", "-1E-3"]] },
    amount: { errors: 0, signedOrRange: [["NumberLiteral", "-2e5"]] },
    ranges: { errors: 0, signedOrRange: [
      ["NumberLiteral", "11"], ["Dash", "-"], ["NumberLiteral", "22"],
      ["NumberLiteral", "31"], ["Dash", "-"], ["NumberLiteral", "33"],
    ] },
    execution: true,
  });
});

test("自动机模板拒绝不存在的预设，并在直接输入时清除旧预设", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.evaluate(async () => {
    GameIntervals.stop();
    player.timestudy.presets[0] = { name: "旧树", studies: "11,21" };
    const { default: Template } = await import("/src/components/modals/AutomatorScriptTemplate.js");
    const TemplateWidget = Vue.extend(Template);
    const widget = new TemplateWidget({
      propsData: GameDatabase.reality.automator.templates.scripts[1],
    }).$mount();
    document.body.append(widget.$el);
    window.automatorTemplateProbe = widget;
  });
  const panel = page.locator(".c-automator-template-container");
  const input = panel.locator(".c-automator-template-textbox").first();
  const readTreeChoice = () => page.evaluate(() => {
    const widget = window.automatorTemplateProbe;
    return { current: widget.currentPreset, choice: widget.templateProps.treePreset, tree: widget.templateProps.treeStudies };
  });
  await panel.getByRole("button", { name: "旧树", exact: true }).click();
  expect(await readTreeChoice()).toEqual({ current: "旧树", choice: "旧树", tree: "NAME 旧树" });
  await input.fill("NAME 不存在");
  expect(await readTreeChoice()).toEqual({ current: "", choice: null, tree: "NAME 不存在" });
  await expect(input).toHaveClass(/--invalid/u);
  await input.fill("ID 0");
  expect(await readTreeChoice()).toEqual({ current: "", choice: null, tree: "ID 0" });
  await expect(input).toHaveClass(/--invalid/u);
  await input.fill("ID 1");
  expect(await readTreeChoice()).toEqual({ current: "1", choice: "1", tree: "ID 1" });
  await expect(input).toHaveClass(/--preset/u);

  await panel.getByRole("button", { name: "旧树", exact: true }).click();
  await input.fill("11,22");
  expect(await readTreeChoice()).toEqual({ current: "", choice: null, tree: "11,22" });
  await expect(input).not.toHaveClass(/--preset/u);
  await panel.locator(".c-automator-template-textbox").nth(1).fill("2");
  await panel.locator(".c-automator-template-textbox").nth(2).fill("500");
  const script = await page.evaluate(() => window.automatorTemplateProbe.templateScript.script);
  expect(script).toContain("purchase 11,22");
  expect(script).not.toContain("load name 旧树");
  expect(errors).toEqual([]);
});

test.describe("自动机积木模板拖放", () => {
  test.use({ isMobile: false, viewport: { width: 1024, height: 720 } });

  test("取消不改动脚本，模板展开和嵌套积木移动按实际落点写入", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#loading")).toBeHidden();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const initial = await page.evaluate(async () => {
      GameIntervals.stop();
      const { default: Docs } = await import("/src/components/tabs/automator/AutomatorDocsTemplateList.js");
      const { default: Editor } = await import("/src/components/tabs/automator/AutomatorBlockEditor.js");
      const { blockifyTextAutomator, AUTOMATOR_TYPE } = await import("/src/core/automator/index.js");
      const source = 'notify "开头"\nif AM > 0 {\n  notify "分支"\n}\nif AM > 0 {\n  notify "目标"\n}\nnotify "结尾"';
      const script = AutomatorBackend.newScript();
      AutomatorBackend.saveScript(script.id, source);
      ui.view.tabs.reality.automator.editorScriptID = script.id;
      player.reality.automator.type = AUTOMATOR_TYPE.BLOCK;
      BlockAutomator.updateEditor(source);
      AutomatorData.blockTemplates = [{
        name: "验证模板",
        blocks: blockifyTextAutomator('if AM > 0 {\n  notify "模板"\n}\nnotify "追加"').blocks
      }];
      const fixture = new Vue({
        render(createElement) {
          return createElement("div", { attrs: { id: "template-drop-test" } }, [
            createElement(Editor), createElement(Docs), createElement("div", { attrs: { id: "outside-drop" } })
          ]);
        }
      }).$mount();
      document.body.append(fixture.$el);
      fixture.$children[1].update();
      await Vue.nextTick();
      window.templateDragEvents = [];
      window.templateScriptWrites = 0;
      const parseText = BlockAutomator.parseTextFromBlocks;
      BlockAutomator.parseTextFromBlocks = function(...args) {
        window.templateScriptWrites++;
        return parseText.apply(this, args);
      };
      for (const type of ["start", "add", "end"]) {
        fixture.$el.addEventListener(type, event => {
          window.templateDragEvents.push([type, event.from.className, event.to.className]);
        });
      }
      return { source, ids: BlockAutomator._idArray };
    });
    await page.addStyleTag({ content: `
      #template-drop-test {
        position: fixed; inset: 0; z-index: 100000; display: grid;
        grid-template-columns: 46% 46%; gap: 16px; padding: 16px; background: white; touch-action: none;
      }
      #template-drop-test .c-automator-block-editor--container,
      #template-drop-test .c-automator-block-editor { height: 600px; }
      #template-drop-test .c-automator-blocks { min-height: 420px; padding-bottom: 20px; }
      #template-drop-test .l-automator-nested-block { min-height: 90px; }
      #template-drop-test .template-container { min-height: 100px; }
      #template-drop-test #outside-drop { height: 60px; }
    ` });

    const readScript = () => page.evaluate(() => {
      const script = player.reality.automator.scripts[ui.view.tabs.reality.automator.editorScriptID];
      return { source: script.content, ids: BlockAutomator._idArray };
    });
    const template = page.locator("#template-drop-test .template-container .draggable-blocks");
    const touch = await page.context().newCDPSession(page);
    const dragBlock = async (block, target, arrivalSelector, verticalPosition = 0.75) => {
      const source = await block.boundingBox();
      const destination = await target.boundingBox();
      const from = { x: source.x + 30, y: source.y + 12 };
      const to = {
        x: destination.x + 40,
        y: destination.y + destination.height * verticalPosition,
      };
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchMove", touchPoints: [{ x: from.x - 24, y: from.y }]
      });
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [to] });
      if (arrivalSelector) await expect(target.locator(arrivalSelector)).toHaveCount(1);
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const events = () => page.evaluate(() => window.templateDragEvents.map(([type]) => type));
    await dragBlock(template, page.locator("#outside-drop"));
    await expect.poll(events).toEqual(["start", "end"]);
    expect(await readScript()).toEqual(initial);
    expect(await page.evaluate(() => window.templateScriptWrites)).toBe(0);

    const topLevel = page.locator("#template-drop-test .c-automator-blocks > .c-automator-block-row--container");
    await expect(topLevel).toHaveCount(4);
    const nested = topLevel.nth(1).locator(".l-automator-nested-block").first();
    await dragBlock(template, nested, ":scope > .draggable-blocks");
    await expect.poll(events).toEqual(["start", "end", "start", "add", "end"]);
    await expect(nested.locator(":scope > .c-automator-block-row--container")).toHaveCount(3);
    await expect(topLevel).toHaveCount(4);

    const beforeMove = await readScript();
    const target = topLevel.nth(2).locator(".l-automator-nested-block").first();
    // 固定源区在此次手势中的高度，避免移除拖动项后下面的目标区离开指针位置。
    await nested.evaluate(list => { list.style.minHeight = `${list.offsetHeight}px`; });
    await dragBlock(nested.locator(":scope > .c-automator-block-row--container").first(),
      target, ":scope > .sortable-ghost", 0.55);
    await expect(nested.locator(":scope > .c-automator-block-row--container")).toHaveCount(2);
    await expect(target.locator(":scope > .c-automator-block-row--container")).toHaveCount(2);
    await expect(topLevel).toHaveCount(4);
    const moved = await readScript();
    expect(moved.source).toMatch(/"目标"\n\tNOTIFY "分支"\n\}/u);
    expect(moved.source.match(/"分支"/gu)).toHaveLength(1);
    expect(new Set(moved.ids.filter(Number.isInteger))).toEqual(new Set(beforeMove.ids.filter(Number.isInteger)));
    expect(await page.evaluate(() => window.templateScriptWrites)).toBe(2);

    const mainList = page.locator("#template-drop-test .c-automator-blocks");
    await dragBlock(template, mainList, ":scope > .draggable-blocks", 0.98);
    await expect(topLevel).toHaveCount(6);
    await expect(template).toHaveCount(1);
    const result = await readScript();
    expect(result.source.match(/"模板"/gu)).toHaveLength(2);
    expect(result.source.match(/"追加"/gu)).toHaveLength(2);
    expect(result.source.match(/"(?:开头|目标|分支|结尾)"/gu)).toEqual(['"开头"', '"目标"', '"分支"', '"结尾"']);
    const ids = result.ids.filter(Number.isInteger);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter(id => moved.ids.includes(id))).toEqual(moved.ids.filter(Number.isInteger));
    expect(await page.evaluate(() => window.templateScriptWrites)).toBe(3);
    expect(errors).toEqual([]);
  });
});

test("自动机拒绝负金额、倍数和时长，保留零阈值和超大金额精度", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const result = await page.evaluate(async () => {
    GameIntervals.stop();
    const { compile } = await import("/src/core/automator/compiler.js");
    Object.defineProperty(Autobuyer.bigCrunch, "isUnlocked", { value: true });
    Object.defineProperty(EternityMilestone.bigCrunchModes, "isReached", { value: true });
    const buyer = Autobuyer.bigCrunch;
    const invalid = ["auto infinity -2e5 IP", "auto infinity -1 x highest", "auto infinity -1 seconds"];
    const settings = () => [buyer.isActive, buyer.mode, buyer.time, buyer.amount.toString(), buyer.xHighest.toString()];
    const previous = settings();
    const errors = invalid.map(text => {
      const attempt = compile(text);
      attempt.compiled?.[0].run();
      return { errors: attempt.errors.map(error => error.info), compiled: Boolean(attempt.compiled) };
    });
    const afterInvalid = settings();
    const zero = compile("auto infinity 0 IP");
    const large = compile("auto infinity 2e500 IP");
    large.compiled?.[0].run();
    return { errors, previous, afterInvalid, zero: zero.errors, largeWritten: buyer.amount.eq(new Decimal("2e500")) };
  });
  for (const attempt of result.errors) {
    expect(attempt).toEqual({ errors: ["自动购买器阈值不能为负数"], compiled: false });
  }
  expect(result.afterInvalid).toEqual(result.previous);
  expect(result.zero).toEqual([]);
  expect(result.largeWritten).toBe(true);
});

test("刷永恒次数模板生成可编译的有限超大阈值", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const thresholds = await page.evaluate(async () => {
    GameIntervals.stop();
    const { ScriptTemplate, SCRIPT_TEMPLATE_NAMES } = await import("/src/core/automator/script-templates.js");
    const { compile } = await import("/src/core/automator/compiler.js");
    Object.defineProperty(Autobuyer.bigCrunch, "isUnlocked", { value: true });
    Object.defineProperty(EternityMilestone.bigCrunchModes, "isReached", { value: true });
    let startingIP;
    Object.defineProperty(Currency.infinityPoints, "startingValue", { get: () => startingIP });
    return ["0", "1", "1e130"].map(value => {
      startingIP = new Decimal(value);
      const template = new ScriptTemplate({
        treeStudies: "11",
        treeNowait: true,
        crunchesPerEternity: 1,
        eternities: new Decimal(1000)
      }, SCRIPT_TEMPLATE_NAMES.grindEternities);
      const command = template.lines.find(line => line.startsWith("auto infinity"));
      return { command, errors: compile(command).errors.map(error => error.info) };
    });
  });
  expect(thresholds).toEqual([
    { command: "auto infinity 8.99e308 x highest", errors: [] },
    { command: "auto infinity 8.99e308 x highest", errors: [] },
    { command: "auto infinity 8.99e178 x highest", errors: [] },
  ]);
});

test("同一已编译自动机条件会核对运行时的货币解锁状态", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const attempts = await page.evaluate(async () => {
    GameIntervals.stop();
    const { compile } = await import("/src/core/automator/compiler.js");
    const pushes = [];
    const originalPush = AutomatorBackend.push;
    const originalTheorems = V.spaceTheorems;
    try {
      V.spaceTheorems = 0;
      const script = 'if space theorems > 0 {\n  notify "已可使用空间定理"\n}';
      const { errors, compiled } = compile(script);
      if (errors.length !== 0) throw new Error(JSON.stringify(errors));
      AutomatorBackend.push = commands => pushes.push(commands.length);
      const run = () => compiled[0].run({ commandState: null });
      const before = run();
      V.spaceTheorems = 2;
      const after = run();
      V.spaceTheorems = 0;
      const again = run();
      return { before, after, again, pushed: pushes, next: AUTOMATOR_COMMAND_STATUS.NEXT_INSTRUCTION,
        stay: AUTOMATOR_COMMAND_STATUS.SAME_INSTRUCTION };
    } finally {
      V.spaceTheorems = originalTheorems;
      AutomatorBackend.push = originalPush;
    }
  });
  expect(attempts.before).toBe(attempts.next);
  expect(attempts.after).toBe(attempts.stay);
  expect(attempts.again).toBe(attempts.next);
  expect(attempts.pushed).toEqual([1]);
});

test("孤立右括号不会让积木预检抛错或把损坏脚本当成空白脚本", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const outcomes = await page.evaluate(async () => {
    GameIntervals.stop();
    const { compile, blockifyTextAutomator } = await import("/src/core/automator/compiler.js");
    const conversions = ["", "# 仅有注释", "}", '}\nnotify "不能截断保存"', 'notify "可转换"'].map(script => {
      const blockified = blockifyTextAutomator(script);
      return {
        hasErrors: compile(script, true).errors.length > 0,
        rejected: BlockAutomator.hasUnparsableCommands(script),
        blocks: blockified.blocks.length,
      };
    });
    const { AutomatorTextUI } = await import("/src/components/tabs/automator/AutomatorTextEditor.js");
    AutomatorTextUI.initialize();
    const script = AutomatorBackend.newScript();
    const broken = '}\nnotify "不能截断保存"';
    AutomatorBackend.saveScript(script.id, broken);
    AutomatorTextUI.editor.setValue(broken);
    player.reality.automator.type = AUTOMATOR_TYPE.TEXT;
    AutomatorBackend.changeModes(script.id);
    return {
      conversions,
      modePreserved: player.reality.automator.type === AUTOMATOR_TYPE.TEXT,
      textPreserved: player.reality.automator.scripts[script.id].content === broken,
    };
  });
  expect(outcomes.modePreserved).toBe(true);
  expect(outcomes.textPreserved).toBe(true);
  expect(outcomes.conversions).toEqual([
    { hasErrors: false, rejected: false, blocks: 0 },
    { hasErrors: false, rejected: false, blocks: 1 },
    { hasErrors: true, rejected: true, blocks: 0 },
    { hasErrors: true, rejected: true, blocks: 0 },
    { hasErrors: false, rejected: false, blocks: 1 },
  ]);
});

test("模式切换按钮拒绝部分可转换的损坏脚本并保留撤销记录", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const source = 'notify "第一行"\n}\nnotify "最后一行"';
  const valid = 'notify "第一行"\nnotify "最后一行"';
  const id = await page.evaluate(async ({ source, valid }) => {
    GameIntervals.stop();
    const { blockifyTextAutomator } = await import("/src/core/automator/compiler.js");
    const partial = blockifyTextAutomator(source);
    if (!partial.hasSyntaxErrors || partial.blocks.length === 0) throw new Error("用例没有生成部分积木");

    const { default: ModeSwitch } = await import("/src/components/tabs/automator/AutomatorModeSwitch.js");
    const { AutomatorTextUI } = await import("/src/components/tabs/automator/AutomatorTextEditor.js");
    const script = AutomatorBackend.newScript();
    player.reality.automator.state.editorScript = script.id;
    player.reality.automator.type = AUTOMATOR_TYPE.TEXT;
    player.options.confirmations.switchAutomatorMode = false;
    AutomatorTextUI.initialize();
    AutomatorTextUI.editor.setValue(source);
    AutomatorBackend.saveScript(script.id, source);
    AutomatorData.undoBuffer = [valid];
    AutomatorData.redoBuffer = ['notify "重做"'];
    const Switch = Vue.extend(ModeSwitch);
    const widget = new Switch().$mount();
    widget.update();
    const holder = document.createElement("div");
    holder.id = "automator-mode-switch-test";
    holder.style.cssText = "position:fixed;left:16px;top:16px;z-index:100000";
    holder.append(widget.$el);
    document.body.append(holder);
    return script.id;
  }, { source, valid });

  const button = page.locator("#automator-mode-switch-test button");
  await button.click();
  const state = () => page.evaluate(id => ({
    textMode: player.reality.automator.type === AUTOMATOR_TYPE.TEXT,
    source: player.reality.automator.scripts[id].content,
    undo: AutomatorData.undoBuffer,
    redo: AutomatorData.redoBuffer,
  }), id);
  expect(await state()).toEqual({ textMode: true, source, undo: [valid], redo: ['notify "重做"'] });

  await page.evaluate(() => { player.options.confirmations.switchAutomatorMode = true; });
  await button.click();
  expect(await page.evaluate(() => Modal.switchAutomatorEditorMode.isOpen)).toBe(false);
  expect(await state()).toEqual({ textMode: true, source, undo: [valid], redo: ['notify "重做"'] });

  await page.evaluate(async ({ id, valid }) => {
    const { AutomatorTextUI } = await import("/src/components/tabs/automator/AutomatorTextEditor.js");
    AutomatorTextUI.editor.setValue(valid);
    AutomatorBackend.saveScript(id, valid);
    AutomatorData.recalculateErrors();
  }, { id, valid });
  await button.click();
  expect(await state()).toEqual({ textMode: false, source: valid, undo: [], redo: [] });
});

test("自动机文档刷新不重复检查同一脚本，切换时才重新检查", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  const counts = await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: Docs } = await import("/src/components/tabs/automator/AutomatorDocs.js");
    const { AutomatorTextUI } = await import("/src/components/tabs/automator/AutomatorTextEditor.js");
    const first = AutomatorBackend.newScript().id;
    const second = AutomatorBackend.newScript().id;
    player.reality.automator.state.editorScript = first;
    ui.view.tabs.reality.automator.editorScriptID = first;
    AutomatorTextUI.initialize();

    const widget = new (Vue.extend(Docs))().$mount();
    document.body.append(widget.$el);
    await Vue.nextTick();
    await GameUI.flushPromise;
    const editor = AutomatorTextUI.editor;
    const performLint = editor.performLint;
    let calls = 0;
    editor.performLint = function(...args) {
      calls++;
      return performLint.apply(this, args);
    };
    try {
      widget.update();
      widget.update();
      const sameScript = calls;
      player.reality.automator.state.editorScript = second;
      widget.update();
      const switched = calls - sameScript;
      widget.update();
      return { sameScript, switched, unchangedAfterSwitch: calls - sameScript - switched };
    } finally {
      editor.performLint = performLint;
      widget.$destroy();
      widget.$el.remove();
    }
  });
  expect(counts).toEqual({ sameScript: 0, switched: 1, unchangedAfterSwitch: 0 });
});

test("常量变更后当前脚本即时更新诊断且不重复检查", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden();
  await page.evaluate(async () => {
    GameIntervals.stop();
    const { default: AutomatorTextEditor, AutomatorTextUI } =
      await import("/src/components/tabs/automator/AutomatorTextEditor.js");
    const script = AutomatorBackend.newScript();
    AutomatorBackend.saveScript(script.id, "pause proofDelay");
    player.reality.automator.state.editorScript = script.id;
    ui.view.tabs.reality.automator.editorScriptID = script.id;
    const widget = new (Vue.extend(AutomatorTextEditor))({ propsData: { currentScriptId: script.id } }).$mount();
    document.body.append(widget.$el);
    await Vue.nextTick();
    await GameUI.flushPromise;
    const editor = AutomatorTextUI.editor;
    const performLint = editor.performLint;
    const markCount = () => editor.getAllMarks().filter(mark => mark.__annotation).length;
    let calls = 0;
    editor.performLint = function() {
      calls++;
      return performLint.call(this);
    };
    window.constantLintTest = { markCount, callCount: () => calls, scriptId: script.id };
  });
  expect(await page.evaluate(() => window.constantLintTest.markCount())).toBeGreaterThan(0);
  const added = await page.evaluate(async () => {
    AutomatorBackend.addConstant("proofDelay", "2");
    AutomatorBackend.modifyConstant("proofDelay", "3");
    await GameUI.flushPromise;
    return { marks: constantLintTest.markCount(), calls: constantLintTest.callCount(),
      sameScript: AutomatorBackend.state.editorScript === constantLintTest.scriptId };
  });
  expect(added).toEqual({ marks: 0, calls: 1, sameScript: true });
  const deleted = await page.evaluate(async () => {
    AutomatorBackend.deleteConstant("proofDelay");
    await GameUI.flushPromise;
    return { marks: constantLintTest.markCount(), calls: constantLintTest.callCount() };
  });
  expect(deleted.marks).toBeGreaterThan(0);
  expect(deleted.calls).toBe(2);
});
