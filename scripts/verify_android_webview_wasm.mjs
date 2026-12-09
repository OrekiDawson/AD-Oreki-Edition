import assert from "node:assert/strict";
import { createHash } from "node:crypto";

// 真实 WebView 从 Tauri 内嵌资源读取模块，并确认实际使用 WASM 后端。
export async function verifyAndroidWebViewWasm(page, expectedSha256) {
  assert.match(expectedSha256 ?? "", /^[a-f0-9]{64}$/);
  assert.equal(new URL(page.url()).hostname, "tauri.localhost");
  await page.waitForFunction(() => window.OrekiSmartExecutor?.debugState()?.hosting?.backend === "wasm",
    null, { timeout: 30_000 });
  const bytes = await page.evaluate(async () => {
    const url = new URL("public/oreki-core.wasm", document.baseURI);
    if (url.origin !== location.origin) throw new Error("Android WASM 资源不属于本应用");
    const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`Android WASM 读取失败：HTTP ${response.status}`);
    return Array.from(new Uint8Array(await response.arrayBuffer()));
  });
  const actualSha256 = createHash("sha256").update(Buffer.from(bytes)).digest("hex");
  assert.equal(actualSha256, expectedSha256, "Android WebView 中的 WASM 与同次构建不符");
  return actualSha256;
}
