import { expect, test } from "@playwright/test";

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
