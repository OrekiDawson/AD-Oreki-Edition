const composingElements = new WeakSet();
const heldKeys = new Map();
const compositionEvents = new WeakSet();
const editorEvents = new WeakSet();
let unidentifiedCandidate = false;

function eventTarget(event) {
  return event.composedPath()[0] ?? event.target;
}

export function isEditingControl(target) {
  return target?.nodeType === 1 && (
    target.isContentEditable || !!target.closest("input, textarea, select, [role='textbox'], .CodeMirror")
  );
}

function hasComposition(event) {
  return event.isComposing || event.keyCode === 229 || event.key === "Process" ||
    composingElements.has(eventTarget(event));
}

export function isCompositionKey(event) {
  return hasComposition(event) || compositionEvents.has(event);
}

export function isEditorShortcut(event) {
  return editorEvents.has(event) || isEditingControl(eventTarget(event));
}

function physicalKey(event) {
  return event.code && event.code !== "Unidentified" ? event.code : event.key;
}

export function installCompositionTracking(documentTarget) {
  documentTarget.addEventListener("compositionstart", event => composingElements.add(eventTarget(event)), true);
  documentTarget.addEventListener("compositionend", event => composingElements.delete(eventTarget(event)), true);
  documentTarget.addEventListener("focusout", event => composingElements.delete(eventTarget(event)), true);
  documentTarget.addEventListener("keydown", event => {
    const key = physicalKey(event);
    if (hasComposition(event)) {
      if (key === "Process" || key === "Unidentified" || !key) {
        unidentifiedCandidate = true;
      } else {
        heldKeys.set(key, compositionEvents);
      }
    } else if (!event.repeat) {
      // 新的物理按键不继承已丢失的释放事件。
      unidentifiedCandidate = false;
      heldKeys.delete(key);
      if (isEditingControl(eventTarget(event))) heldKeys.set(key, editorEvents);
    }
    heldKeys.get(key)?.add(event);
  }, true);
  documentTarget.addEventListener("keyup", event => {
    const key = physicalKey(event);
    const owner = heldKeys.get(key);
    owner?.add(event);
    heldKeys.delete(key);
    // 某些输入法不提供候选按下的物理键标识，释放时才报告 Enter 或 Escape。
    if (!owner && unidentifiedCandidate && !["Shift", "Alt", "Control", "Meta"].includes(event.key)) {
      unidentifiedCandidate = false;
      if (["Enter", "Escape", "Process", "Unidentified"].includes(event.key)) compositionEvents.add(event);
    }
  }, true);
  documentTarget.defaultView.addEventListener("blur", () => {
    unidentifiedCandidate = false;
    heldKeys.clear();
  });
}
