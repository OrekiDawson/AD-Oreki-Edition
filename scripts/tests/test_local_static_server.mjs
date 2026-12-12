import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("本地预览可加载 WASM，并在遇到错误请求后继续服务", { timeout: 10000 }, async () => {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), "oreki-server-")));
  writeFileSync(path.join(root, "index.html"), "preview");
  mkdirSync(path.join(root, "public"));
  mkdirSync(path.join(root, "docs"));
  mkdirSync(path.join(root, ".tauri-assets"));
  writeFileSync(path.join(root, ".tauri-assets", "index.html"), "staged");
  writeFileSync(path.join(root, "public", "oreki-core.wasm"), Buffer.from([0, 97, 115, 109, 1, 0, 0, 0]));
  writeFileSync(path.join(root, "docs", "internal.txt"), "fixture");
  symlinkSync(path.join(root, "docs"), path.join(root, "public", "private"), "junction");
  writeFileSync(path.join(root, "public", ".private.txt"), "fixture");
  writeFileSync(path.join(root, "public", "private.key"), "fixture");
  copyFileSync(fileURLToPath(new URL("../../serve.mjs", import.meta.url)), path.join(root, "serve.mjs"));

  const child = spawn(process.execPath, [path.join(root, "serve.mjs"), "0", "--no-open"],
    { cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  let errorOutput = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", chunk => { errorOutput += chunk; });
  const closed = once(child, "close");
  const get = (port, requestPath) => new Promise((resolve, reject) => {
    const request = http.get({ host: "127.0.0.1", port, path: requestPath }, response => {
      const chunks = [];
      response.on("data", chunk => chunks.push(chunk));
      response.on("end", () => resolve({ status: response.statusCode, body: Buffer.concat(chunks), headers: response.headers }));
    });
    request.on("error", reject);
  });
  let startupTimeout;
  try {
    const port = await Promise.race([
      new Promise(resolve => {
        let text = "";
        child.stdout.setEncoding("utf8");
        child.stdout.on("data", chunk => {
          text += chunk;
          const address = /http:\/\/127\.0\.0\.1:(\d+)\//.exec(text);
          if (address) resolve(Number(address[1]));
        });
      }),
      closed.then(([code]) => { throw new Error(`服务器提前退出: ${code} ${errorOutput}`); }),
      new Promise((_, reject) => { startupTimeout = setTimeout(() => reject(new Error("服务器启动超时")), 5000); }),
    ]);
    const normal = await get(port, "/?cache=1");
    assert.equal(normal.status, 200);
    assert.equal(normal.body.toString(), "preview");
    const wasm = await get(port, "/public/oreki-core.wasm");
    assert.equal(wasm.status, 200);
    assert.equal(wasm.headers["content-type"], "application/wasm");
    await WebAssembly.compile(wasm.body);
    assert.equal((await get(port, "/%zz")).status, 400);
    for (const restricted of [
      "/docs/internal.txt", "/serve.mjs", "/.tauri-assets/", "/public/.private.txt", "/public/private.key", "/public/private/internal.txt",
    ]) {
      assert.equal((await get(port, restricted)).status, 404, restricted);
    }
    assert.equal((await get(port, "/missing.txt")).status, 404);
    assert.equal((await get(port, "/")).status, 200);
  } finally {
    clearTimeout(startupTimeout);
    if (child.exitCode === null && child.signalCode === null) child.kill();
    try {
      await closed;
    } finally {
      if (path.dirname(root) !== realpathSync(tmpdir())) throw new Error("临时目录位置不安全");
      rmSync(root, { recursive: true, force: true });
    }
  }
});
