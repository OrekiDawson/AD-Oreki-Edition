#!/usr/bin/env node
// Codex 全局时间提醒安装器：保留所有其他配置；无法被 Codex 接受时回滚。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const KEY = "[features.current_time_reminder]";
const BLOCK = [
  KEY,
  "enabled = true",
  "reminder_interval_seconds = 300",
  'clock_source = "system"',
  'delivery_mode = "after_user_or_tool_output"',
  "sleep_tool = false",
].join("\n");

export function configure(text) {
  const source = String(text).replace(/\r\n/g, "\n");
  // 对已有配置只更新本表的五个标量键，绝不解析/重写相邻 Provider、Skill 或其他 TOML 表。
  if (/^[ \t]*current_time_reminder[ \t]*=/mu.test(source)) {
    throw new Error("检测到旧式 current_time_reminder 布尔配置，请先手动迁移");
  }
  const lines = source.split("\n");
  const header = /^[ \t]*\[features\.current_time_reminder\][ \t]*(?:#.*)?$/u;
  const starts = lines.flatMap((line, index) => header.test(line) ? [index] : []);
  if (starts.length > 1) throw new Error("检测到重复的 Codex 时间提醒配置段");
  if (!starts.length) {
    const prefix = source.replace(/\s*$/u, "");
    return (prefix ? prefix + "\n\n" : "") + BLOCK + "\n";
  }
  const begin = starts[0];
  let end = lines.length;
  // 任何以 [ 开头的表头（含 [[数组表]] 和带 # 注释的表头）都是边界。
  for (let i = begin + 1; i < lines.length; i += 1) {
    if (/^[ \t]*\[/.test(lines[i])) { end = i; break; }
  }
  const required = new Map(BLOCK.split("\n").slice(1).map(line =>
    [line.split(" = ")[0], line]));
  const seen = new Set();
  for (let i = begin + 1; i < end; i += 1) {
    const match = /^[ \t]*([A-Za-z_][A-Za-z_\d]*)[ \t]*=/.exec(lines[i]);
    if (!match || !required.has(match[1])) continue;
    if (seen.has(match[1])) throw new Error("重复的时间提醒字段 " + match[1]);
    seen.add(match[1]);
    lines[i] = required.get(match[1]);
  }
  const missing = [...required].filter(([key]) => !seen.has(key)).map(([, value]) => value);
  lines.splice(end, 0, ...missing);
  return lines.join("\n");
}

export function main() {
  const home = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
  const file = path.join(home, "config.toml");
  const exists = fs.existsSync(file);
  const previous = exists ? fs.readFileSync(file, "utf8") : "";
  const content = configure(previous);
  if (content === previous) { console.log("Codex 时间提醒配置已存在，无须再次写入"); return; }
  if (process.argv.includes("--dry-run")) {
    console.log("检查通过；将修改 " + file + "，其他 Provider/密钥配置不受影响。");
    return;
  }
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  const suffix = new Date().toISOString().replace(/[:.]/gu, "-");
  const backup = exists ? file + ".backup-" + suffix : null;
  const temporary = file + ".new-" + process.pid;
  if (backup) fs.copyFileSync(file, backup, fs.constants.COPYFILE_EXCL);
  try {
    fs.writeFileSync(temporary, content, { mode: 0o600, flag: "wx" });
    fs.renameSync(temporary, file);
    const check = spawnSync("codex", ["features", "list"], {
      encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"],
    });
    if (check.error || check.status !== 0) {
      throw new Error("Codex 未通过本机兼容性检查，已申请回滚；请升级到支持 current_time_reminder 的版本");
    }
    console.log("已启用 Codex 每300秒推理边界时间提醒；sleep_tool=false。");
    if (backup) console.log("原配置备份：" + backup);
  } catch (error) {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
    if (backup) fs.copyFileSync(backup, file);
    else if (fs.existsSync(file)) fs.unlinkSync(file);
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
