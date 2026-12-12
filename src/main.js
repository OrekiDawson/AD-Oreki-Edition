import "./core/speed-config.js";
import "../modules/drag-drop-touch.js";
import "./shims.js";
import "./merge-globals.js";
import "./core/oreki-tools.js";
import { browserCheck, init } from "./game.js";
import { GameStorage } from "./core/storage/storage.js";
import { DEFAULT_HOSTING_CLOCK } from "./oreki-build-profile.js";
import { installWasmOfflineSimulationPolicy, installWasmOfflineTickBudget } from "./core/storage/oreki-offline-simulation-policy.js";

function showStartupFailure(text) {
  const loading = document.getElementById("loading");
  Object.assign(loading.style, {
    display: "block", boxSizing: "border-box", overflow: "auto",
    background: "#141416", color: "#f3f3f4", padding: "2rem",
  });
  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  message.textContent = text;
  loading.replaceChildren(message);
  return loading;
}

if (browserCheck()) {
  // 迁移期保留显式对照入口。未指定有效值时，使用当前构建的默认时钟。
  const requestedClock = new URL(window.location.href).searchParams.get("oreki-hosting-clock");
  const hostingClock = requestedClock === "wasm" || requestedClock === "javascript"
    ? requestedClock : DEFAULT_HOSTING_CLOCK;
  if (hostingClock === "wasm") {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const { createWasmHostingClock } = await import("./core/oreki-hosting-clock-wasm.js");
      const url = new URL("./public/oreki-core.wasm", document.baseURI);
      const clock = await createWasmHostingClock(url, resource => fetch(resource, { signal: controller.signal }));
      try {
        OrekiSmartExecutor.installWasmHostingClock(clock);
      } catch (error) {
        clock.dispose();
        throw error;
      }
      installWasmOfflineSimulationPolicy(clock.offlineSimulationMode);
      installWasmOfflineTickBudget(clock);
    } catch (error) {
      console.warn("WASM 托管时钟不可用，继续使用原有调度器", error);
    } finally {
      clearTimeout(timer);
    }
  }
  if (window.__TAURI_INTERNALS__ && location.hostname === "tauri.localhost" && /\bAndroid\b/i.test(navigator.userAgent)) {
    try {
      const { openAndroidSaveJournal } = await import("./core/storage/oreki-android-save-journal.js");
      const journal = await openAndroidSaveJournal();
      await GameStorage.installClientSaveJournal(journal);
    } catch (error) {
      console.error("无法打开 Android 存档，请重启应用", error);
      const loading = showStartupFailure("无法打开持久存档，游戏已暂停。请重启应用。");
      loading.dataset.saveRecovery = "true";

      let previousSave;
      try {
        previousSave = localStorage.getItem(GameStorage.localStorageKey);
      } catch (storageError) {
        console.warn("无法读取 WebView 留存的存档副本", storageError);
      }
      if (previousSave) {
        const label = document.createElement("label");
        label.htmlFor = "android-recovery-save";
        label.textContent = "WebView 留存的存档副本（可能早于最后一次游戏进度）";
        const backup = document.createElement("textarea");
        backup.id = label.htmlFor;
        backup.readOnly = true;
        backup.rows = 5;
        backup.style.width = "min(100%, 48rem)";
        backup.value = previousSave;
        const select = document.createElement("button");
        select.type = "button";
        select.textContent = "选中副本以便复制";
        select.addEventListener("click", () => {
          backup.focus();
          backup.select();
        });
        loading.append(label, document.createElement("br"), backup, document.createElement("br"), select);
      }
      throw error;
    }
  }
  try {
    init();
  } catch (error) {
    GameIntervals.stop();
    showStartupFailure("游戏未能启动。请刷新页面或重新打开应用。");
    throw error;
  }
} else {
  GameIntervals.stop();
  document.getElementById("loading").style.display = "none";
  document.getElementById("browser-warning").style.display = "flex";
}
