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
  const original = String(text).replace(/\r\n/g, "\n");
  if (/^\s*current_time_reminder\s*=/mu.test(original) &&
      !original.includes(KEY)) {
    throw new Error("检测到旧式 current_time_reminder 配置，拒绝混用两种声明形式");
  }
  const heading = /^\[features\.current_time_reminder\][ \t]*$/gmu;
  const found = [...original.matchAll(heading)];
  if (found.length > 1) throw new Error("检测到重复的 Codex 时间提醒配置段");
  if (!found.length) return (original.trim() ? original.replace(/\s*$/u, "\n") + "\n" : "") + BLOCK + "\n";
  const start = found[0].index;
  const after = start + found[0][0].length;
  const remainder = original.slice(after);
  const nextHeader = /^[ \t]*\[[^\]\r\n]+\][ \t]*$/mu.exec(remainder);
  const end = nextHeader ? after + nextHeader.index : original.length;
  const prefix = original.slice(0, start);
  const beforeBlock = prefix.trim() ? prefix.replace(/\s*$/u, "\n") + "\n" : "";
  const suffix = original.slice(end).replace(/^\s*/u, "");
  return beforeBlock + BLOCK + "\n" + (suffix ? "\n" + suffix : "");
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
