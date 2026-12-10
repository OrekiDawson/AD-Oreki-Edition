const composingElements = new WeakSet();
const composingKeydowns = new Set();
const suppressedKeyEvents = new WeakSet();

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
  return hasComposition(event) || suppressedKeyEvents.has(event);
}

export function installCompositionTracking(documentTarget) {
  documentTarget.addEventListener("compositionstart", event => composingElements.add(eventTarget(event)), true);
  documentTarget.addEventListener("compositionend", event => composingElements.delete(eventTarget(event)), true);
  documentTarget.addEventListener("focusout", event => composingElements.delete(eventTarget(event)), true);
  documentTarget.addEventListener("keydown", event => {
    const key = event.code || event.key;
    if (hasComposition(event)) {
      composingKeydowns.add(key);
    } else if (!event.repeat) {
      // 新的物理按键不继承已丢失的释放事件。
      composingKeydowns.delete(key);
    }
    if (composingKeydowns.has(key)) suppressedKeyEvents.add(event);
  }, true);
  documentTarget.addEventListener("keyup", event => {
    const key = event.code || event.key;
    // 关闭模态框或移动焦点后，候选键的释放仍属于原来的物理按键。
    if (composingKeydowns.delete(key)) suppressedKeyEvents.add(event);
  }, true);
  documentTarget.defaultView.addEventListener("blur", () => composingKeydowns.clear());
}
