import assert from "node:assert/strict";

export async function verifyAndroidWebViewWasm(page, expectedSha256) {
  assert.equal(new URL(page.url()).hostname, "tauri.localhost");
  return verifyLoadedHostingWasm(page, expectedSha256);
}

export async function verifyLoadedHostingWasm(page, expectedSha256) {
  assert.match(expectedSha256 ?? "", /^[a-f0-9]{64}$/);
  await page.waitForFunction(() => window.OrekiSmartExecutor?.debugState()?.hosting?.backend === "wasm",
    null, { timeout: 30_000 });
  const hosting = await page.evaluate(() => window.OrekiSmartExecutor.debugState().hosting);
  assert.equal(hosting.backend, "wasm", "核验时 WASM 后端已回退");
  assert.match(hosting.wasmSha256 ?? "", /^[a-f0-9]{64}$/, "缺少实际加载的 WASM 摘要");
  assert.equal(hosting.wasmSha256, expectedSha256, "已加载的 WASM 与同次构建不符");
  return hosting.wasmSha256;
}
