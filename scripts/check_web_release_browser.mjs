import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chromium, devices } from "@playwright/test";

const [origin, sourceSha, version, wasmSha] = process.argv.slice(2);
const site = new URL(origin);
assert.ok(site.protocol === "https:" || (site.protocol === "http:" && site.hostname === "127.0.0.1"));
assert.match(sourceSha, /^[a-f0-9]{40}$/);
assert.match(wasmSha, /^[a-f0-9]{64}$/);

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ ...devices["Pixel 7"], locale: "zh-CN" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const manifestResponse = await page.request.get(new URL(`release.json?${sourceSha}`, site).href);
  assert.ok(manifestResponse.ok(), `读取发布清单失败：HTTP ${manifestResponse.status()}`);
  const manifest = await manifestResponse.json();
  assert.equal(manifest.source_sha, sourceSha);
  assert.equal(manifest.version, version);
  assert.equal(manifest.wasm_sha256, wasmSha);

  const pageUrl = new URL(site);
  pageUrl.searchParams.set("release", sourceSha);
  const wasmUrl = new URL("public/oreki-core.wasm", site).href;
  const [wasmResponse, navigation] = await Promise.all([
    page.waitForResponse(response => response.url() === wasmUrl, { timeout: 45_000 }),
    page.goto(pageUrl.href, { waitUntil: "domcontentloaded", timeout: 45_000 }),
  ]);
  assert.ok(navigation?.ok(), "游戏入口未能正常加载");
  assert.ok(wasmResponse.ok(), `加载 WASM 失败：HTTP ${wasmResponse.status()}`);
  assert.match(wasmResponse.headers()["content-type"] ?? "", /^application\/wasm(?:;|$)/i);
  assert.equal(createHash("sha256").update(await wasmResponse.body()).digest("hex"), wasmSha);
  await page.waitForFunction(
    () => window.GameUI?.initialized && window.OrekiSmartExecutor?.debugState()?.hosting?.backend === "wasm",
    null,
    { timeout: 30_000 },
  );
  assert.deepEqual(errors, []);
  console.log(`移动浏览器已启动 ${version}（${sourceSha}），实际使用 WASM ${wasmSha}`);
} finally {
  await browser.close();
}
