import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

export async function withTimeout(operation, timeoutMs, description) {
  let watchdog;
  try {
    return await Promise.race([
      Promise.resolve().then(operation),
      new Promise((_, reject) => {
        watchdog = setTimeout(() => reject(new Error(`${description}超过 ${timeoutMs / 1000} 秒无响应`)), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(watchdog);
  }
}

export function readAndroidApplicationPid(device, applicationId) {
  const pid = execFileSync("adb", ["-s", device.serial(), "shell", "pidof", applicationId],
    { encoding: "utf8", timeout: 40_000 }).trim();
  assert.match(pid, /^\d+$/, "无法唯一识别候选应用进程");
  return pid;
}

export async function connectAndroidWebView(device, applicationId, pid) {
  assert.match(pid, /^\d+$/);
  const webView = await device.webView({ socketName: `webview_devtools_remote_${pid}` }, { timeout: 45_000 });
  assert.equal(webView.pid(), Number(pid));
  assert.equal(webView.pkg(), applicationId);
  // Playwright 的 AndroidWebView.page() 没有自身超时。
  const page = await withTimeout(() => webView.page(), 30_000, "连接 Android WebView 页面");
  await page.waitForURL(/^https?:\/\/tauri\.localhost(?:\/|$)/, { timeout: 30_000 });
  return page;
}
