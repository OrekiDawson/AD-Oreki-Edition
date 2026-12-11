// AD: Oreki Edition — 极简本地静态服务器
// 用途：index.html 用 <script type="module"> 加载，浏览器不允许在 file:// 下加载 ES 模块，
//       所以必须通过 http:// 访问。这个脚本不依赖任何 npm 包。
//
// 用法：node serve.mjs [端口] [--no-open]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exec } from "node:child_process";

const ROOT = fs.realpathSync(path.dirname(fileURLToPath(import.meta.url)));
const PUBLIC_DIRECTORIES = new Set(["src", "modules", "public"]);
const PUBLIC_ROOT_FILES = new Set(["index.html", "VERSION", "LICENSE", "MOD-LICENSE", "NOTICE.md"]);
const PORT = Number(process.argv[2] || 8080);
const openBrowser = !process.argv.includes("--no-open");
const exposeTauriAssets = process.argv.includes("--with-tauri-assets");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webm": "video/webm",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".eot": "application/vnd.ms-fontobject",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".cur": "image/x-icon",
  ".icns": "image/icns",
};

function isInsideRoot(candidate) {
  const relative = path.relative(ROOT, candidate);
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function isPublicFile(candidate) {
  const relative = path.relative(ROOT, candidate);
  const parts = relative.split(path.sep);
  if (exposeTauriAssets && parts[0] === ".tauri-assets") parts.shift();
  if (parts.length === 1) return PUBLIC_ROOT_FILES.has(parts[0]);
  return PUBLIC_DIRECTORIES.has(parts[0]) && parts.every(part => !part.startsWith(".")) &&
    Object.hasOwn(MIME, path.extname(relative).toLowerCase());
}

const server = http.createServer(async (req, res) => {
  let rel;
  try {
    rel = decodeURIComponent(req.url.split("?")[0]);
    if (rel.includes("\0")) throw new URIError("NUL in path");
  } catch {
    res.writeHead(400).end("Bad Request");
    return;
  }
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.join(ROOT, rel);

  if (!isInsideRoot(file)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  const notFound = () => res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("找不到文件");
  if (!isPublicFile(file)) {
    notFound();
    return;
  }

  let handle;
  try {
    const realFile = await fs.promises.realpath(file);
    if (!isInsideRoot(realFile) || !isPublicFile(realFile)) {
      notFound();
      return;
    }
    handle = await fs.promises.open(realFile, "r");
    const metadata = await handle.stat();
    if (res.destroyed) return;
    if (!metadata.isFile()) {
      notFound();
      return;
    }

    res.writeHead(200, {
      "Content-Type": MIME[path.extname(realFile).toLowerCase()] || "text/plain; charset=utf-8",
      "Content-Length": metadata.size,
      "Cache-Control": "no-cache",
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }

    const stream = handle.createReadStream();
    handle = undefined;
    stream.on("error", () => res.destroy());
    res.once("close", () => stream.destroy());
    stream.pipe(res);
  } catch {
    if (res.destroyed) return;
    if (res.headersSent) res.destroy();
    else notFound();
  } finally {
    await handle?.close().catch(() => {});
  }
});

server.on("error", e => {
  if (e.code === "EADDRINUSE") {
    console.error(`\n端口 ${PORT} 已被占用。换个端口试试：node serve.mjs ${PORT + 1}\n`);
  } else {
    console.error(e);
  }
  process.exit(1);
});

server.listen(PORT, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  console.log(`\n  AD: Oreki Edition`);
  console.log(`  已经在 ${url} 启动。${openBrowser ? "浏览器会自动打开。" : ""}`);
  console.log(`  关掉这个窗口即可停止服务器。\n`);
  // 尽量自动打开浏览器；失败也不影响服务
  const cmd = process.platform === "win32" ? `start "" "${url}"`
    : process.platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`;
  if (openBrowser) exec(cmd, () => {});
});
