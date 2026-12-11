import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import test from "node:test";
import { sha512_256 } from "../../modules/sha512.js";

const digest = value => createHash("sha512-256").update(value).digest("hex");
const mac = (key, value) => createHmac("sha512-256", key).update(value).digest("hex");

test("二进制输入按 DataView 的字节偏移和长度计算", () => {
  const bytes = Uint8Array.from({ length: 272 }, (_, index) => index % 251);
  const message = new DataView(bytes.buffer, 7, 128);
  const shortKey = new DataView(bytes.buffer, 9, 13);
  const longKey = new DataView(bytes.buffer, 73, 160);
  assert.equal(sha512_256(message), digest(message));
  assert.equal(sha512_256.hmac(shortKey, message), mac(shortKey, message));
  assert.equal(sha512_256.hmac(longKey, message), mac(longKey, message));
});

test("文本摘要采用标准 UTF-8 且保留孤立代理项后的字符", () => {
  const inputs = ["", "维度 🌀", "\uD800维度", "\uDC00ABC", "存档\uD800", "\uD800\uD800\uDC00"];
  for (const input of inputs) {
    assert.equal(sha512_256(input), digest(input));
    assert.equal(sha512_256.hmac(input, "反物质维度"), mac(input, "反物质维度"));
  }
});

test("克隆跨块的多字节摘要和 HMAC 保留各自的完整前缀", () => {
  const key = "维度";
  const prefix = "A".repeat(127) + "🌀";
  const suffix = "反物质";
  const hash = sha512_256.update(prefix);
  const authentication = sha512_256.hmac.update(key, prefix);
  assert.equal(hash.clone().hex(), digest(prefix));
  assert.equal(authentication.clone().hex(), mac(key, prefix));
  assert.equal(hash.update(suffix).hex(), digest(prefix + suffix));
  assert.equal(authentication.update(suffix).hex(), mac(key, prefix + suffix));
});
