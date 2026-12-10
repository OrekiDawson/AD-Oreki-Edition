const composingElements = new WeakSet();
const composingKeydowns = new Map();
const composingKeyups = new WeakSet();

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
  return hasComposition(event) || composingKeyups.has(event);
}

export function installCompositionTracking(documentTarget) {
  documentTarget.addEventListener("compositionstart", event => composingElements.add(eventTarget(event)), true);
  documentTarget.addEventListener("compositionend", event => composingElements.delete(eventTarget(event)), true);
  documentTarget.addEventListener("focusout", event => composingElements.delete(eventTarget(event)), true);
  documentTarget.addEventListener("keydown", event => {
    const key = event.code || event.key;
    if (hasComposition(event)) {
      composingKeydowns.set(key, eventTarget(event));
    } else {
      composingKeydowns.delete(key);
    }
  }, true);
  documentTarget.addEventListener("keyup", event => {
    const key = event.code || event.key;
    // 候选确认可先结束组字，随后才收到同一物理键的 keyup。
    if (composingKeydowns.get(key) === eventTarget(event)) composingKeyups.add(event);
    composingKeydowns.delete(key);
  }, true);
  documentTarget.defaultView.addEventListener("blur", () => composingKeydowns.clear());
}
