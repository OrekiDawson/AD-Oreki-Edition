import { execFileSync, spawn } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export function observedOutcome(summary, exit) {
  if (!exit) return { status: "RUNNING", reason: null };
  if (exit.code === 124) return { status: "RUNNER-TIMEOUT", reason: "运行器超时，游戏结果未验证" };
  if (exit.code === 137 || exit.signal) {
    return { status: "RUNNER-INTERRUPTED", reason: "运行器被中断，游戏结果未验证" };
  }
  if ((exit.code === 0 && summary?.result === "GAMEEND-PASS") ||
      (exit.code === 2 && summary?.result && summary.result !== "GAMEEND-PASS")) {
    return { status: summary.result, reason: summary.resultReason ?? null };
  }
  return { status: "RUNNER-ERROR", reason: exit.error ?? "运行器没有给出可核验的终态" };
}

export async function run({ core, github, context }) {
  const { GITHUB_SHA, GITHUB_RUN_ATTEMPT, RUNNER_TEMP, RUN_BACKEND, RUN_PLATFORM } = process.env;
  const isAndroid = RUN_PLATFORM === "android";
  if (execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim() !== GITHUB_SHA) {
    throw new Error("检出的源码与 Actions SHA 不一致");
  }
  const artifactModule = path.join(RUNNER_TEMP, "web-observer", "load-artifact.mjs");
  await writeFile(artifactModule, 'export { DefaultArtifactClient } from "@actions/artifact";\n');
  const { DefaultArtifactClient } = await import(pathToFileURL(artifactModule).href);
  const artifacts = new DefaultArtifactClient();
  const evidence = path.join(RUNNER_TEMP, "oreki-android-device-evidence");
  const out = isAndroid ? path.join(evidence, "gameplay") : path.join(RUNNER_TEMP, "web-gameplay");
  if (!isAndroid) await mkdir(out);
  const checkpointDir = path.join(out, "存档快照");
  const uploaded = new Set();
  const issueNumber = Number(process.env.OREKI_LONG_RUN_ISSUE);
  const issue = Number.isSafeInteger(issueNumber) && issueNumber > 0
    ? { ...context.repo, issue_number: issueNumber }
    : null;
  const marker = `<!-- web-gameplay-run:${context.runId} -->`;
  let commentId;
  let nextCommentAt = 0;
  let lastMilestoneCount = 0;
  let reportingAvailable = issue !== null;
  if (!reportingAvailable) core.warning("尚未配置长跑跟踪 Issue，进度继续写入 Actions 与制品");
  let checkpointUploadAvailable = true;

  const webCommand = ["timeout",
    "--kill-after=30s", "190m", "node", "scripts/run-r124-full-web.mjs",
    "--out", out, "--max-min", "180", "--sample-ms", "10000", "--shot-ms", "300000",
    "--confirm-sec", "120", "--hosting-backend", RUN_BACKEND,
  ];
  if (process.env.OREKI_WEB_STATIC_ROOT) {
    webCommand.push("--web-root", process.env.OREKI_WEB_STATIC_ROOT);
  }
  const androidCommand = ["bash", "scripts/test_android_candidate_emulator.sh",
    path.join(RUNNER_TEMP, "oreki-android-debug"), evidence, "full"];
  const [command, ...args] = isAndroid ? androidCommand : webCommand;
  const child = spawn(command, args, { stdio: "inherit" });
  const finished = new AbortController();
  const result = new Promise(resolve => {
    child.once("error", error => resolve({ error: error.message, code: 1 }));
    child.once("close", (code, signal) => resolve({ code, signal }));
  }).finally(() => finished.abort());

  async function updateIssue(finalOutcome) {
    if (!reportingAvailable) return;
    try {
      const raw = await readFile(path.join(out, "summary.json"), "utf8").catch(error => {
        if (error.code !== "ENOENT") throw error;
        return null;
      });
      const summary = raw ? JSON.parse(raw) : null;
      const milestones = summary?.events ?? [];
      if (!finalOutcome && Date.now() < nextCommentAt && milestones.length === lastMilestoneCount) return;
      if (commentId === undefined) {
        const matches = await github.paginate(github.rest.issues.listComments, { ...issue, per_page: 100 });
        commentId = matches.find(item => item.user?.login === "github-actions[bot]"
          && item.body?.startsWith(marker))?.id ?? null;
      }
      const status = {
        platform: isAndroid ? "android-webview" : "web",
        sha: GITHUB_SHA,
        backend: RUN_BACKEND,
        attempt: GITHUB_RUN_ATTEMPT,
        ...observedOutcome(summary, finalOutcome),
        progress: summary?.progress ?? null,
        milestones,
        exit: finalOutcome,
      };
      const url = `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${context.runId}`;
      const body = `${marker}\n[${isAndroid ? "Android" : "Web"} 真实新档长跑](${url})\n\n\`\`\`json\n${JSON.stringify(status, null, 2)}\n\`\`\``;
      if (commentId === null) {
        commentId = (await github.rest.issues.createComment({ ...issue, body })).data.id;
      } else {
        await github.rest.issues.updateComment({ ...context.repo, comment_id: commentId, body });
      }
      lastMilestoneCount = milestones.length;
      nextCommentAt = Date.now() + 60_000;
    } catch (error) {
      reportingAvailable = false;
      core.warning(`运行 Issue 暂无法更新，进度仍记录在 Actions：${error.message}`);
    }
  }

  // 元数据由运行器在序列化完成后原子发布。诊断归档失败不改变游戏结论。
  async function uploadCheckpoints() {
    const files = await readdir(checkpointDir).catch(error => {
      if (error.code !== "ENOENT") throw error;
      return [];
    });
    for (const name of files.sort()) {
      const index = name.match(/^\d+-周期检查点-(\d+)\.json$/)?.[1];
      if (!index || uploaded.has(index)) continue;
      const paths = [path.join(checkpointDir, name)];
      const save = name.replace(/\.json$/, ".txt");
      if (files.includes(save)) paths.push(path.join(checkpointDir, save));
      await artifacts.uploadArtifact(
        `${isAndroid ? "android" : "web"}-checkpoint-${GITHUB_RUN_ATTEMPT}-${index.padStart(2, "0")}`,
        paths, checkpointDir, { retentionDays: 7 },
      );
      uploaded.add(index);
    }
  }

  while (!finished.signal.aborted) {
    await delay(5000, undefined, { signal: finished.signal }).catch(error => {
      if (error.name !== "AbortError") throw error;
    });
    if (finished.signal.aborted) break;
    const upload = checkpointUploadAvailable ? uploadCheckpoints().catch(error => {
      checkpointUploadAvailable = false;
      core.warning(`运行中检查点上传失败，将保留末尾归档：${error.message}`);
    }) : Promise.resolve();
    await Promise.all([upload, updateIssue()]);
  }
  const outcome = await result;
  await mkdir(isAndroid ? evidence : out, { recursive: true });
  await writeFile(path.join(isAndroid ? evidence : out, "runner-exit.json"), JSON.stringify(outcome, null, 2) + "\n");
  await updateIssue(outcome);
  if (outcome.code === 124 || outcome.code === 137 || outcome.signal) {
    core.setFailed("运行器超时或被中断，游戏结果未由此判定");
  } else if (outcome.code !== 0) {
    core.setFailed(outcome.error ?? `新档运行器退出码 ${outcome.code}，详见运行报告`);
  }
}
