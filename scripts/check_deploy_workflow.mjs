// Fail closed if a future edit makes Web production use moving source or bypass tested CI.
// The protected Pages repository independently verifies the exact CI run before deployment.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const deploy = readFileSync(new URL("../.github/workflows/deploy.yml", import.meta.url), "utf8");
const dispatch = readFileSync(new URL("./dispatch_web_release.sh", import.meta.url), "utf8");
assert.match(deploy, /approved_sha:/);
assert.match(deploy, /workflow_run:\s+workflows: \[Web 持续集成, Web 静态制品验证, Web 云端真实新档长跑, 核验 Kody 审查\]/);
assert.match(deploy, /github\.event\.workflow_run\.event == 'push'/);
assert.match(deploy, /ref: \$\{\{ inputs\.approved_sha \|\| github\.sha \}\}/);
assert.match(deploy, /github\.ref == 'refs\/heads\/main'/);
assert.match(deploy, /github\.event\.workflow_run\.head_repository\.id == 1457557422/);
assert.match(deploy, /git rev-parse HEAD/);
assert.match(deploy, /branches\/main/);
assert.match(deploy, /actions\/workflows\/ci\.yml\/runs\?head_sha=/);
assert.match(deploy, /event=push/);
assert.match(deploy, /if \[\[ "\$scope" == non-web \]\]; then[\s\S]*?exit 0[\s\S]*?fi/);
assert.match(deploy, /^      ready: \$\{\{ steps\.wasm\.outputs\.ready \}\}$/m);
assert.match(deploy, /--release-run-id "\$WEB_LONG_RUN_ID" --release-wasm-sha256 "\$TESTED_WASM"/);
assert.match(deploy, /if \[\[ "\$actual" != "\$TESTED_WASM" \]\]; then[\s\S]*?exit 1[\s\S]*?fi/);
assert.match(deploy, /^  dispatch:\n    name: [^\n]+\n    needs: gate\n    if: needs\.gate\.outputs\.ready == 'true'$/m);
assert.match(deploy, /environment: web-production/);
assert.match(deploy, /^        id: acceptance\n        if: steps\.ci\.outputs\.sha != ''\n        env:\n(?:          .+\n)+        run: bash scripts\/check_web_release_acceptance\.sh$/m);
assert.match(deploy, /actions\/create-github-app-token@/);
assert.match(deploy, /id: upload_approval\n        if: steps\.plan\.outputs\.required == 'true'/);
assert.match(deploy, /APPROVAL_UPLOADED: \$\{\{ steps\.upload_approval\.outputs\.artifact-id \}\}/);
assert.match(dispatch, /approved-static-deployment/);
assert.match(dispatch, /artifact_digest:\$digest/);
assert.match(dispatch, /build_run_id:\$build/);
assert.match(dispatch, /ci_run_id:\$ci/);
assert.match(dispatch, /delivery_key:\$key/);
assert.match(deploy, /^          repositories: OrekiDawson\.github\.io$/m);
assert.match(deploy, /^          PAGES_REPO: OrekiDawson\/OrekiDawson\.github\.io$/m);
assert.doesNotMatch(deploy, /per_page=1\b|PAGES_DEPLOY_TOKEN/);
assert.doesNotMatch(deploy, /git -C pages-site push|rsync -a --delete .*pages-site/);

const deploymentRoot = fileURLToPath(new URL("../", import.meta.url));
const ciGateBody = deploy.match(/^        id: ci\n(?:^          .*\n|^        env:\n)*^        run: \|\n((?:^ {10}.*\n|^\n)+)/m)
  ?.[1].replace(/^ {10}/gm, "");
assert.ok(ciGateBody, "部署工作流缺少 CI 核验步骤的 Bash 主体");
const fixtureSha = "a".repeat(40);
const ciGateStubs = `
git() {
  [[ "$*" == 'rev-parse HEAD' ]] || return 1
  printf '%s\\n' "$SHA"
}
gh() {
  [[ "$1" == api ]] || return 1
  case "$2" in
    */branches/main) printf '%s\\n' "$SHA" ;;
    */actions/workflows/ci.yml/runs\\?*) printf '%s\\n' 42 ;;
    */actions/runs/42) printf '%s\\n' "$CI_RUN" ;;
    */actions/runs/42/jobs\\?*) printf '%s\\n' "$CI_JOBS" ;;
    *) return 1 ;;
  esac
}
jq() {
  if [[ "$#" -eq 3 && "$1" == -er && "$2" == -f && "$3" == scripts/web_ci_release_scope.jq ]]; then
    printf '%s\\n' evaluated >> "$CI_GATE_TRACE"
  fi
  command jq "$@"
}
`;
const ciScopeFixture = ({ node = "success", browser = "success", nonWebMarker = "skipped" } = {}) => ({
  jobs: [
    { name: "Node checks", conclusion: node,
      steps: [{ name: "变更与 Web 游戏无关，无需 Web 发布", conclusion: nonWebMarker }] },
    { name: "Mobile Chromium smoke", conclusion: browser },
  ],
});
const workspace = mkdtempSync(join(tmpdir(), "web-release-gate-"));
try {
  const output = join(workspace, "output");
  const summary = join(workspace, "summary");
  const trace = join(workspace, "ci-gate-trace");
  const classifyRelease = (jobs) => {
    for (const path of [output, summary, trace]) rmSync(path, { force: true });
    const result = spawnSync("bash", ["-c", ciGateStubs + ciGateBody], {
      cwd: deploymentRoot, encoding: "utf8", timeout: 10_000,
      env: {
        ...process.env,
        SHA: fixtureSha, GITHUB_REPOSITORY: "fixture/ad",
        GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary, CI_GATE_TRACE: trace,
        CI_RUN: JSON.stringify({
          head_sha: fixtureSha, head_branch: "main", head_repository: { full_name: "fixture/ad" },
          event: "push", path: ".github/workflows/ci.yml", conclusion: "success",
        }),
        CI_JOBS: JSON.stringify(jobs),
      },
    });
    assert.ifError(result.error);
    assert.ok(existsSync(trace), `部署步骤未实际调用发布 jq 过滤器：${result.stderr}`);
    assert.equal(readFileSync(trace, "utf8"), "evaluated\n");
    return result;
  };
  assert.equal(classifyRelease(ciScopeFixture()).status, 0);
  assert.equal(readFileSync(output, "utf8"), `sha=${fixtureSha}\nci_run_id=42\n`);
  assert.equal(classifyRelease(ciScopeFixture({ browser: "skipped", nonWebMarker: "success" })).status, 0);
  assert.equal(existsSync(output), false);
  assert.match(readFileSync(summary, "utf8"), /Web CD NOT APPLICABLE/);
  for (const invalid of [ciScopeFixture({ browser: "skipped" }), ciScopeFixture({ browser: "failure" }),
    ciScopeFixture({ node: "failure", browser: "skipped", nonWebMarker: "success" }),
    ciScopeFixture({ nonWebMarker: "success" }), { jobs: [ciScopeFixture().jobs[0]] }]) {
    assert.notEqual(classifyRelease(invalid).status, 0);
    assert.equal(existsSync(output), false);
  }

  const acceptance = fileURLToPath(new URL("./check_web_release_acceptance.sh", import.meta.url));
  const checkReceipt = (event = {}) => {
    rmSync(output, { force: true });
    const result = spawnSync("bash", [acceptance], {
      cwd: workspace,
      env: { ...process.env, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary, ...event },
      encoding: "utf8",
    });
    assert.ifError(result.error);
    return result;
  };
  const git = (...args) => execFileSync("git", ["-c", "user.name=CD test", "-c", "user.email=cd-test@example.invalid",
    "-c", "commit.gpgsign=false", ...args], { cwd: workspace, encoding: "utf8" }).trim();
  const missing = checkReceipt();
  assert.equal(missing.status, 0, missing.stderr);
  assert.equal(readFileSync(output, "utf8"), "ready=false\n");
  assert.match(readFileSync(summary, "utf8"), /CD BLOCKED/);

  mkdirSync(join(workspace, ".github"));
  git("init", "-q");
  git("commit", "-qm", "Before test", "--allow-empty");
  const before = git("rev-parse", "HEAD");
  writeFileSync(join(workspace, "index.html"), "<!doctype html>");
  writeFileSync(join(workspace, "VERSION"), "1.2.3\n");
  git("add", "index.html", "VERSION");
  git("commit", "-qm", "Tested content");
  const tested = git("rev-parse", "HEAD");
  const other = git("commit-tree", "HEAD^{tree}", "-p", before, "-m", "Unmerged candidate");
  git("commit", "-qm", "Publish metadata only", "--allow-empty");

  const gates = Object.fromEntries(["gameplayLegality", "pacing", "endgame", "postEndgame", "saveCompatibility"]
    .map(gate => [gate, { status: "PASS", evidence: "https://example.invalid/test" }]));
  const wasmSha256 = "c".repeat(64);
  const runId = "42";
  const writeReceipt = (sha, results = gates, version = "1.2.3", wasm = wasmSha256, run = runId) =>
    writeFileSync(join(workspace, ".github/web-release.json"),
      JSON.stringify({ tested_sha: sha, mod_version: version, gates: results, wasm_sha256: wasm, web_long_run_id: run }));
  const accepted = `version=1.2.3\ntested_sha=${tested}\nwasm_sha256=${wasmSha256}\nweb_long_run_id=${runId}\nready=true\n`;
  writeReceipt(tested);
  const valid = checkReceipt();
  assert.equal(valid.status, 0, valid.stdout + valid.stderr);
  assert.equal(readFileSync(output, "utf8"), accepted);

  const longRun = { TRIGGER_WORKFLOW: ".github/workflows/gameplay-long-run.yml", TRIGGER_RUN_ID: "41" };
  assert.equal(checkReceipt(longRun).status, 0);
  assert.equal(readFileSync(output, "utf8"), "ready=false\n");
  assert.equal(checkReceipt({ ...longRun, TRIGGER_RUN_ID: runId }).status, 0);
  assert.equal(readFileSync(output, "utf8"), accepted);

  for (const [wasm, run] of [["", runId], [wasmSha256, ""]]) {
    writeReceipt(tested, gates, "1.2.3", wasm, run);
    assert.notEqual(checkReceipt().status, 0);
    assert.equal(existsSync(output), false);
  }

  writeReceipt(tested, gates, "1.2.4");
  assert.notEqual(checkReceipt().status, 0);
  assert.equal(existsSync(output), false);

  writeFileSync(join(workspace, "VERSION"), "1.2.4\n");
  git("commit", "-qam", "Change release version");
  writeReceipt(tested, gates, "1.2.4");
  const versionDrift = checkReceipt();
  assert.notEqual(versionDrift.status, 0);
  assert.match(versionDrift.stdout, /候选部署内容与五项验收所测版本不同/);
  writeFileSync(join(workspace, "VERSION"), "1.2.3\n");
  git("commit", "-qam", "Restore tested release version");

  writeReceipt(before);
  const changed = checkReceipt();
  assert.notEqual(changed.status, 0);
  assert.match(changed.stdout, /候选部署内容与五项验收所测版本不同/);
  assert.equal(existsSync(output), false);

  writeReceipt(other);
  assert.equal(checkReceipt().status, 1);
  assert.equal(existsSync(output), false);

  writeReceipt(tested, { ...gates, pacing: { ...gates.pacing, status: "FAIL" } });
  const failedGate = checkReceipt();
  assert.notEqual(failedGate.status, 0);
  assert.match(failedGate.stdout, /五项游戏验收证据不完整/);
  assert.equal(existsSync(output), false);

  // 共享核心或其构建验证工作流变更后，旧游戏验收不能覆盖新 WASM。
  writeReceipt(tested);
  mkdirSync(join(workspace, "scripts"));
  writeFileSync(join(workspace, "scripts/native_font_lock.py"), "# isolated native input\n");
  git("add", "scripts/native_font_lock.py");
  git("commit", "-qm", "Change native-only font input");
  const nativeOnly = checkReceipt();
  assert.equal(nativeOnly.status, 0, nativeOnly.stdout + nativeOnly.stderr);
  assert.equal(readFileSync(output, "utf8"), accepted);
  for (const changedPath of ["crates/oreki-core/src/lib.rs", "scripts/prepare_tauri_assets.py", "scripts/check_mod_version.py",
    "scripts/build_web_release.py", "scripts/font_assets.py", ".github/workflows/oreki-core-ci.yml",
    ".github/workflows/web-static-candidate.yml"]) {
    const file = join(workspace, changedPath);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, "changed\n");
    git("add", changedPath);
    git("commit", "-qm", "Change shared core input");
    const changedCore = checkReceipt();
    assert.notEqual(changedCore.status, 0, `${changedPath} must invalidate the receipt`);
    assert.match(changedCore.stdout, /候选部署内容与五项验收所测版本不同/);
    assert.equal(existsSync(output), false);
    git("rm", "-q", changedPath);
    git("commit", "-qm", "Restore shared core input");
    const restored = checkReceipt();
    assert.equal(restored.status, 0, restored.stdout + restored.stderr);
    assert.equal(readFileSync(output, "utf8"), accepted);
  }

  writeFileSync(join(workspace, "派发回归脚本.sh"), dispatch);
  const fakeActions = String.raw`
gh() {
  case "$*" in
    *"/branches/main"*) printf '%s\n' "$SHA" ;;
    *"/commits/$SHA/check-runs"*)
      [[ "$GH_TOKEN" == "$SOURCE_TOKEN" ]] || return 1
      if [[ "$DELIVERY_MODE" == 计划登记读取失败 ]]; then return 1; fi
      if [[ "$DELIVERY_MODE" == 登记收尾读取失败 && -e receipt_downloaded ]]; then
        printf 'read\n' >> cleanup_attempts
        return 1
      fi
      if [[ "$DELIVERY_MODE" == 迟到的发送登记 && -e watched ]]; then
        jq -cn --arg name "Pages deployment request $ARTIFACT_ID" --arg sha "$SHA" '
          [{check_runs:[{id:211,app:{id:15368},head_sha:$sha,name:$name,
            external_id:"99-3",status:"in_progress",conclusion:null}]}]'
        return
      fi
      if [[ -e 派发登记.jsonl ]]; then
        jq -cs '[{check_runs:.}]' 派发登记.jsonl
      else
        printf '[{"check_runs":[]}]\n'
      fi ;;
    *"/check-runs --input -"*)
      [[ "$GH_TOKEN" == "$SOURCE_TOKEN" ]] || return 1
      local intent_count=0
      if [[ -e 派发登记.jsonl ]]; then intent_count="$(wc -l < 派发登记.jsonl)"; fi
      jq -c --argjson id "$((200 + intent_count))" '. + {id:$id,app:{id:15368}}' | tee -a 派发登记.jsonl ;;
    *"/check-runs/"*"--input -"*)
      [[ "$GH_TOKEN" == "$SOURCE_TOKEN" && -e 派发登记.jsonl ]] || return 1
      local target update
      target="$(basename "$4")"
      update="$(cat)"
      if [[ "$DELIVERY_MODE" == 登记收尾更新失败 && -e receipt_downloaded ]]; then
        printf 'update\n' >> cleanup_attempts
        return 1
      fi
      if [[ "$DELIVERY_MODE" == 登记后中断 && ! -e interrupted &&
          "$(jq -r .status <<< "$update")" == in_progress ]]; then
        touch interrupted
        return 1
      fi
      jq -c --argjson target "$target" --argjson update "$update" '
        if .id == $target then . + $update else . end
      ' 派发登记.jsonl > 更新后派发登记.jsonl || return 1
      mv 更新后派发登记.jsonl 派发登记.jsonl
      jq -c --argjson target "$target" 'select(.id == $target)' 派发登记.jsonl ;;
    *"repos/OrekiDawson/OrekiDawson.github.io/actions/workflows/deploy-static-release.yml/runs?"*)
      local request_id='99-2'
      case "$DELIVERY_MODE" in fresh|temporary_query_failure|retry_failed_delivery|duplicate_new_request|接收回执延迟|登记收尾读取失败|登记收尾更新失败) request_id='100-1' ;; esac
      if [[ "$DELIVERY_MODE" == 登记收尾读取失败 || "$DELIVERY_MODE" == 登记收尾更新失败 ]]; then
        if [[ ! -e dispatched ]]; then printf '[{"workflow_runs":[]}]\n'; return 0; fi
      fi
      if [[ "$DELIVERY_MODE" == 登记后中断 || "$DELIVERY_MODE" == 派发明确拒绝 ]]; then
        request_id="100-$GITHUB_RUN_ATTEMPT"
        if [[ ! -e dispatched ]]; then printf '[{"workflow_runs":[]}]\n'; return 0; fi
      fi
      if [[ "$DELIVERY_MODE" == temporary_query_failure && -e dispatched && ! -e checked ]]; then
        touch checked
        return 1
      fi
      if [[ "$DELIVERY_MODE" == 接收回执延迟 && ! -e receiver_visible ]] ||
        [[ ( "$DELIVERY_MODE" == fresh || "$DELIVERY_MODE" == temporary_query_failure || "$DELIVERY_MODE" == duplicate_new_request ) && ! -e dispatched ]]; then
        printf '[{"workflow_runs":[]}]\n'
      elif [[ "$DELIVERY_MODE" == retry_failed_delivery && ! -e dispatched ]]; then
        jq -cn --arg title "静态交付 $SHA-$ARTIFACT_ID · 99-2" '
          [{workflow_runs:[{id:122,path:".github/workflows/deploy-static-release.yml",head_branch:"main",
           head_repository:{id:1357167924},event:"repository_dispatch",display_title:$title,
           status:"completed",conclusion:"failure"}]}]'
      elif [[ "$DELIVERY_MODE" == 历史成功仍有部署 || "$DELIVERY_MODE" == 迟到的活跃部署 ||
          "$DELIVERY_MODE" == 迟到的失败回执 || "$DELIVERY_MODE" == 迟到的重复回执 ]]; then
        local second_status='in_progress' second_conclusion='null' second_request='99-3'
        case "$DELIVERY_MODE" in
          历史成功仍有部署)
            if [[ -e watched ]]; then second_status='completed'; second_conclusion='"success"'; fi ;;
          迟到的活跃部署)
            if [[ ! -e watched ]]; then second_status='absent'; fi ;;
          迟到的失败回执)
            second_status='absent'
            if [[ -e watched ]]; then second_status='completed'; second_conclusion='"failure"'; fi ;;
          迟到的重复回执)
            second_status='absent'; second_request='99-2'
            if [[ -e watched ]]; then second_status='completed'; second_conclusion='"success"'; fi ;;
        esac
        jq -cn --arg prefix "静态交付 $SHA-$ARTIFACT_ID · " --arg second "$second_status" \
          --argjson second_conclusion "$second_conclusion" --arg second_request "$second_request" '
          {id:123,path:".github/workflows/deploy-static-release.yml",head_branch:"main",
           head_repository:{id:1357167924},event:"repository_dispatch",display_title:($prefix + "99-2"),
           status:"completed",conclusion:"success"} |
          if $second == "absent" then [.] else [.,(. | .id=125 | .display_title=($prefix + $second_request) |
            .status=$second | .conclusion=$second_conclusion)] end |
          [{workflow_runs:.}]'
      else
        jq -cn --arg title "静态交付 $SHA-$ARTIFACT_ID · $request_id" --arg mode "$DELIVERY_MODE" '
          {id:123, path:".github/workflows/deploy-static-release.yml", head_branch:"main",
           head_repository:{id:1357167924},event:"repository_dispatch",display_title:$title,
           status:"completed",conclusion:"success"} |
          if $mode == "duplicate_new_request" or $mode == "duplicate_historical_request"
          then [.,(. | .id=124 | .status="in_progress" | .conclusion=null)]
          else [.] end | [{workflow_runs:.}]'
      fi
      ;;
    *"repos/OrekiDawson/OrekiDawson.github.io/dispatches --input -"*)
      cat > request-payload
      local expected_request
      expected_request="$(jq -er .client_payload.request_id request-payload)"
      jq -es --arg request "$expected_request" 'any(.[]; .external_id == $request and .status == "in_progress")' \
        派发登记.jsonl >/dev/null || return 1
      if [[ "$DELIVERY_MODE" == 派发明确拒绝 && ! -e rejected ]]; then
        touch rejected
        printf 'HTTP/2.0 403 Forbidden\n'
        return 1
      fi
      cp request-payload dispatched
      printf '%s\n' dispatched >> sends ;;
    *"run watch"*) printf '%s\n' "$3" > watched ;;
    *"/actions/runs/123 --jq"*|*"/actions/runs/125 --jq"*) printf '2\n' ;;
    *"/actions/runs/123"|*"/actions/runs/125")
      local id request_id='99-2' status='completed' conclusion='success'
      id="$(basename "$2")"
      if [[ "$DELIVERY_MODE" == 计划内复核暂时失败 || "$DELIVERY_MODE" == 计划内复核持续失败 ]]; then
        printf 'read\n' >> 精确运行查询
        if [[ "$DELIVERY_MODE" == 计划内复核持续失败 || ! -e checked ]]; then
          touch checked
          return 1
        fi
      fi
      if [[ "$id" == 125 ]]; then request_id='99-3'; status='in_progress'; conclusion=''; fi
      if [[ "$DELIVERY_MODE" == 计划内复用部署失败 ]]; then conclusion='failure'; fi
      jq -cn --argjson id "$id" --arg title "静态交付 $SHA-$ARTIFACT_ID · $request_id" \
        --arg status "$status" --arg conclusion "$conclusion" '
        {id:$id,path:".github/workflows/deploy-static-release.yml",head_branch:"main",head_repository:{id:1357167924},
         event:"repository_dispatch",display_title:$title,status:$status,conclusion:$conclusion}' ;;
    *"/actions/runs/88"*) jq -cn --arg sha "$SHA" '
      {head_sha:$sha,head_repository:{id:1457557422},head_branch:"main",
       path:".github/workflows/ci.yml",event:"push",conclusion:"success"}' ;;
    *"run download"*)
      local request_id='99-2' tested="$TESTED_WASM" run=123
      case "$DELIVERY_MODE" in fresh|temporary_query_failure|retry_failed_delivery|接收回执延迟|登记收尾读取失败|登记收尾更新失败) request_id='100-1' ;; esac
      if [[ "$DELIVERY_MODE" == 登记后中断 || "$DELIVERY_MODE" == 派发明确拒绝 ]]; then
        request_id="100-$GITHUB_RUN_ATTEMPT"
      fi
      if [[ "$DELIVERY_MODE" == 历史成功仍有部署 && "$3" == 125 ]]; then request_id='99-3'; run=125; fi
      [[ "$DELIVERY_MODE" != bad_wasm ]] || tested="$(printf '%064d' 0)"
      mkdir -p pages-delivery-receipt
      jq -cn --arg request "$request_id" --arg key "$SHA-$ARTIFACT_ID" --arg sha "$SHA" \
        --arg digest "$ARTIFACT_DIGEST" --arg wasm "$tested" --arg run "$run" '
        {request_id:$request,delivery_key:$key,source_sha:$sha,ci_run_id:"88",build_run_id:"45",artifact_id:"46",
         artifact_digest:$digest,version:"1.2.3",pages_run_id:$run,pages_run_attempt:"2",
         wasm_sha256:$wasm,site:"https://oreki.net/",cd_status:"PASS"}' > pages-delivery-receipt/pages-delivery-receipt.json
      touch receipt_downloaded
      ;;
    *) printf 'Unexpected GitHub fixture call: %s\n' "$*" >&2; return 1 ;;
  esac
}
timeout() { shift; "$@"; }
sleep() { :; }
`;
  const runDelivery = (scenario, attempt = "1", approvalAvailable = true) => {
    rmSync(output, { force: true });
    const planOutput = join(workspace, "派发计划输出");
    rmSync(planOutput, { force: true });
    rmSync(join(workspace, "pages-dispatch-approval.json"), { force: true });
    const env = {
      ...process.env, GH_TOKEN: "receiver-fixture", SOURCE_TOKEN: "source-fixture", SHA: tested, TESTED_WASM: wasmSha256,
      GITHUB_RUN_ID: "100", GITHUB_RUN_ATTEMPT: attempt, PAGES_REPO: "OrekiDawson/OrekiDawson.github.io",
      GITHUB_REPOSITORY: "OrekiDawson/Antimatter-Dimensions-Hyperfast", CI_RUN: "89", BUILD_RUN: "45", ARTIFACT_ID: "46",
      ARTIFACT_DIGEST: `sha256:${"a".repeat(64)}`, VERSION: "1.2.3", DELIVERY_MODE: scenario,
      RUNNER_TEMP: ".", GITHUB_OUTPUT: "output", GITHUB_STEP_SUMMARY: "summary",
    };
    const run = (mode, environment) => spawnSync("bash", ["-s"], {
      cwd: workspace, input: `${fakeActions}\nsource ./派发回归脚本.sh ${mode}`,
      env: environment, encoding: "utf8",
    });
    const plan = run("--plan", { ...env, GITHUB_OUTPUT: "派发计划输出" });
    assert.ifError(plan.error);
    if (plan.status !== 0) return plan;
    const result = Object.fromEntries(readFileSync(planOutput, "utf8").trim().split("\n").map(row => row.split("=")));
    const 派发执行结果 = run("--deliver", {
      ...env, PLANNED_REUSE_RUN: result.reuse_run ?? "",
      APPROVAL_UPLOADED: result.required === "true" && approvalAvailable ? "500" : "",
    });
    assert.ifError(派发执行结果.error);
    return 派发执行结果;
  };
  const clearDelivery = () => {
    for (const name of ["dispatched", "watched", "checked", "派发登记.jsonl", "sends", "receiver_visible",
      "interrupted", "rejected", "request-payload", "receipt_downloaded", "cleanup_attempts", "精确运行查询"]) {
      rmSync(join(workspace, name), { force: true });
    }
  };
  for (const scenario of ["fresh", "existing", "temporary_query_failure", "retry_failed_delivery",
    "duplicate_new_request", "duplicate_historical_request", "bad_wasm", "历史成功仍有部署", "迟到的活跃部署",
    "迟到的失败回执", "迟到的重复回执"]) {
    clearDelivery();
    const delivery = runDelivery(scenario);
    const success = !["duplicate_new_request", "duplicate_historical_request", "bad_wasm", "迟到的活跃部署",
      "迟到的失败回执", "迟到的重复回执"].includes(scenario);
    assert.equal(delivery.status === 0, success, `${scenario}: ${delivery.stderr} ${delivery.stdout}`);
    assert.equal(existsSync(output), success);
    assert.equal(existsSync(join(workspace, "dispatched")),
      !["existing", "duplicate_historical_request", "bad_wasm", "历史成功仍有部署", "迟到的活跃部署",
        "迟到的失败回执", "迟到的重复回执"].includes(scenario));
    if (scenario === "历史成功仍有部署") {
      assert.equal(readFileSync(join(workspace, "watched"), "utf8").trim(), "125");
    }
    if (scenario === "迟到的活跃部署") {
      assert.match(delivery.stdout, /同一制品仍有未终止的部署请求/);
    }
    if (scenario === "迟到的失败回执") {
      assert.match(delivery.stdout, /最新请求未取得成功回执/);
    }
    if (scenario === "duplicate_historical_request" || scenario === "迟到的重复回执") {
      assert.match(delivery.stdout, /同一发布请求对应多个部署运行/);
    } else if (scenario === "duplicate_new_request") {
      assert.match(delivery.stderr, /同一请求存在多个部署运行/);
    }
    if (scenario === "fresh") {
      const payload = JSON.parse(readFileSync(join(workspace, "dispatched"), "utf8")).client_payload;
      assert.equal(payload.delivery_key, `${tested}-46`);
      assert.equal(payload.request_id, "100-1");
      assert.deepEqual(payload, JSON.parse(readFileSync(join(workspace, "pages-dispatch-approval.json"), "utf8")));
    }
    if (scenario === "existing" || scenario === "历史成功仍有部署") {
      assert.match(readFileSync(join(workspace, "派发计划输出"), "utf8"), /^reuse_run=\d+\n$/);
      assert.equal(existsSync(join(workspace, "pages-dispatch-approval.json")), false);
    }
  }
  clearDelivery();
  const missingApproval = runDelivery("fresh", "1", false);
  assert.notEqual(missingApproval.status, 0);
  assert.match(missingApproval.stdout, /本次尝试没有已上传的批准/);
  assert.equal(existsSync(join(workspace, "派发登记.jsonl")), false);
  assert.equal(existsSync(join(workspace, "dispatched")), false);

  clearDelivery();
  const existingWithoutUpload = runDelivery("existing", "1", false);
  assert.equal(existingWithoutUpload.status, 0, existingWithoutUpload.stderr);
  assert.equal(readFileSync(join(workspace, "派发计划输出"), "utf8"), "reuse_run=123\n");

  clearDelivery();
  const failedPlan = runDelivery("计划登记读取失败");
  assert.notEqual(failedPlan.status, 0);
  assert.equal(existsSync(join(workspace, "pages-dispatch-approval.json")), false);
  assert.equal(existsSync(join(workspace, "dispatched")), false);

  clearDelivery();
  const failedReuse = runDelivery("计划内复用部署失败");
  assert.notEqual(failedReuse.status, 0);
  assert.match(failedReuse.stdout, /原定复用的部署已失败/);
  assert.equal(existsSync(join(workspace, "dispatched")), false);

  for (const scenario of ["计划内复核暂时失败", "计划内复核持续失败"]) {
    clearDelivery();
    const result = runDelivery(scenario);
    const recovered = scenario === "计划内复核暂时失败";
    assert.equal(result.status === 0, recovered, result.stderr + result.stdout);
    assert.equal(readFileSync(join(workspace, "精确运行查询"), "utf8"), "read\n".repeat(recovered ? 2 : 3));
    assert.equal(existsSync(join(workspace, "dispatched")), false);
    assert.equal(existsSync(output), recovered);
  }
  clearDelivery();
  const lateIntent = runDelivery("迟到的发送登记");
  assert.notEqual(lateIntent.status, 0);
  assert.match(lateIntent.stdout, /已登记的派发尚未出现于接收方运行列表.*99-3/);
  assert.equal(existsSync(join(workspace, "receipt_downloaded")), false);
  assert.equal(existsSync(join(workspace, "dispatched")), false);
  assert.equal(existsSync(output), false);

  clearDelivery();
  const pending = runDelivery("接收回执延迟");
  assert.notEqual(pending.status, 0);
  assert.match(pending.stdout, /尚未找到本次派发对应的部署运行/);
  assert.equal(readFileSync(join(workspace, "sends"), "utf8").trim(), "dispatched");
  const retry = runDelivery("接收回执延迟", "2");
  assert.notEqual(retry.status, 0);
  assert.match(retry.stdout, /已登记的派发尚未出现于接收方运行列表/);
  assert.equal(readFileSync(join(workspace, "sends"), "utf8").trim(), "dispatched");
  const ledgerFile = join(workspace, "派发登记.jsonl");
  const expireIntent = JSON.parse(readFileSync(ledgerFile, "utf8"));
  writeFileSync(ledgerFile, JSON.stringify({ ...expireIntent, status: "completed", conclusion: "stale" }) + "\n");
  const staleWithNoReceipt = runDelivery("接收回执延迟", "3");
  assert.notEqual(staleWithNoReceipt.status, 0);
  assert.match(staleWithNoReceipt.stdout, /已登记的派发尚未出现于接收方运行列表/);
  writeFileSync(join(workspace, "receiver_visible"), "ready");
  const recovered = runDelivery("接收回执延迟", "4");
  assert.equal(recovered.status, 0, recovered.stderr + recovered.stdout);
  assert.equal(readFileSync(join(workspace, "sends"), "utf8").trim(), "dispatched");
  for (const scenario of ["登记后中断", "派发明确拒绝"]) {
    clearDelivery();
    const interrupted = runDelivery(scenario);
    assert.notEqual(interrupted.status, 0);
    assert.equal(existsSync(join(workspace, "sends")), false);
    const recovered = runDelivery(scenario, "2");
    assert.equal(recovered.status, 0, scenario + ": " + recovered.stderr + recovered.stdout);
    const intents = readFileSync(join(workspace, "派发登记.jsonl"), "utf8").trim()
      .split("\n").map(row => JSON.parse(row));
    assert.equal(intents.length, 2);
    assert.equal(intents[0].conclusion, "cancelled");
    assert.match(intents[0].output.summary, scenario === "登记后中断" ? /尚未开始发送/ : /HTTP 403/);
    assert.equal(intents[1].status, "completed");
    assert.equal(intents[1].conclusion, "neutral");
    assert.equal(readFileSync(join(workspace, "sends"), "utf8").trim(), "dispatched");
  }
  for (const scene of ["登记收尾读取失败", "登记收尾更新失败"]) {
    clearDelivery();
    const result = runDelivery(scene);
    const operation = scene === "登记收尾读取失败" ? "read" : "update";
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.equal(readFileSync(output, "utf8"), `wasm_digest=${wasmSha256}\n`);
    assert.match(result.stdout, /源仓派发登记待收尾/);
    assert.deepEqual(readFileSync(join(workspace, "cleanup_attempts"), "utf8").trim().split("\n"),
      Array(3).fill(operation));
    assert.equal(JSON.parse(readFileSync(ledgerFile, "utf8")).status, "in_progress");
  }
} finally {
  rmSync(workspace, { recursive: true });
}

console.log("PASS: Web production dispatch reuses exact source CI and cannot directly push Pages main");
