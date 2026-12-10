/**
 * 客户端后台切换和页面退出的保存检查点。主动计时器在后台挂起，
 * 回前台由 GameStorage 处理真实经过的时间。
 */
export function installClientCheckpoint({
  documentTarget = globalThis.document,
  pageTarget = globalThis.window,
  getStorage = () => globalThis.GameStorage,
  getIntervals = () => globalThis.GameIntervals,
  onSaveError = error => console.warn("客户端后台检查点未保存；保留现有存档", error),
} = {}) {
  let savedWhileHidden = false;
  let background = false;
  let nativePaused = false;
  let checkpointGeneration = 0;

  function checkpoint() {
    if (savedWhileHidden || getIntervals()?.gameLoop?.isRequested !== true) return;
    const storage = getStorage();
    try {
      if (!storage?.canSave() || storage.save() === false) return;
    } catch (error) {
      onSaveError(error);
      return;
    }
    savedWhileHidden = true;
    if (!storage.clientSaveCommit) {
      pageTarget.dispatchEvent(new Event("oreki-client-checkpoint-saved"));
      return;
    }
    const generation = checkpointGeneration;
    storage.clientSaveCommit.then(() => {
      if (generation === checkpointGeneration) {
        pageTarget.dispatchEvent(new Event("oreki-client-checkpoint-saved"));
      }
    }, error => {
      if (generation === checkpointGeneration) savedWhileHidden = false;
      onSaveError(error);
    });
  }

  function enterBackground() {
    checkpoint();
    if (background) return;
    background = true;
    getIntervals()?.suspendForBackground();
  }

  function resumeWhenVisible() {
    if (nativePaused || documentTarget.visibilityState !== "visible" || !background) return;
    background = false;
    savedWhileHidden = false;
    checkpointGeneration++;
    pageTarget.dispatchEvent(new Event("oreki-client-resuming"));
    getStorage()?.resumeClientAfterBackground();
    getIntervals()?.resumeFromBackground();
  }

  function onVisibilityChange() {
    if (documentTarget.visibilityState === "hidden") enterBackground();
    else resumeWhenVisible();
  }

  function onNativePause() {
    nativePaused = true;
    enterBackground();
  }

  function onNativeResume() {
    nativePaused = false;
    resumeWhenVisible();
  }

  documentTarget.addEventListener("visibilitychange", onVisibilityChange);
  pageTarget.addEventListener("pagehide", enterBackground);
  pageTarget.addEventListener("pageshow", resumeWhenVisible);
  pageTarget.addEventListener("oreki-client-pause", onNativePause);
  pageTarget.addEventListener("oreki-client-resume", onNativeResume);
  if (documentTarget.visibilityState === "hidden") enterBackground();
  return () => {
    checkpointGeneration++;
    documentTarget.removeEventListener("visibilitychange", onVisibilityChange);
    pageTarget.removeEventListener("pagehide", enterBackground);
    pageTarget.removeEventListener("pageshow", resumeWhenVisible);
    pageTarget.removeEventListener("oreki-client-pause", onNativePause);
    pageTarget.removeEventListener("oreki-client-resume", onNativeResume);
  };
}
