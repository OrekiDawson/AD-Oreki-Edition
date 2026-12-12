#!/usr/bin/env bash
set -euo pipefail
mode="${1:-}"
case "$mode" in
  --plan|--deliver) ;;
  *) echo '用法：dispatch_web_release.sh --plan|--deliver' >&2; exit 2 ;;
esac

[[ -n "$GH_TOKEN" ]] || { echo '::error::CD BLOCKED：缺少 Web 发布仓安装凭据'; exit 1; }
[[ "$(GH_TOKEN="$SOURCE_TOKEN" gh api "repos/$GITHUB_REPOSITORY/branches/main" --jq .commit.sha)" == "$SHA" ]]
delivery_key="$SHA-$ARTIFACT_ID"
title_prefix="静态交付 $delivery_key · "
intent_name="Pages deployment request $ARTIFACT_ID"
lookup_delivery() {
  local since="${1:-}"
  local endpoint="repos/$PAGES_REPO/actions/workflows/deploy-static-release.yml/runs?branch=main&event=repository_dispatch&per_page=100"
  local -a query=()
  if [[ -n "$since" ]]; then query=(--method GET -f "created=>=$since"); fi
  gh api --paginate --slurp "${query[@]}" "$endpoint" |
    jq -c --arg prefix "$title_prefix" '
      [.[].workflow_runs[] | select(.path == ".github/workflows/deploy-static-release.yml" and
        .head_repository.id == 1357167924 and .head_branch == "main" and .event == "repository_dispatch") |
        select(.display_title | startswith($prefix))] | unique_by(.id)'
}
lookup_intents() {
  GH_TOKEN="$SOURCE_TOKEN" gh api --paginate --slurp --method GET \
    "repos/$GITHUB_REPOSITORY/commits/$SHA/check-runs" \
    -f check_name="$intent_name" -f filter=all -F per_page=100 |
    jq -ec --arg name "$intent_name" --arg sha "$SHA" '
      [.[].check_runs[] | select(.app.id == 15368 and .head_sha == $sha and .name == $name) |
        {id, request: .external_id, status, conclusion}] |
      if all(.[]; (.id | tostring | test("^[1-9][0-9]*$")) and
        (.request | type == "string" and test("^[1-9][0-9]*-[1-9][0-9]*$")) and
        (.status == "queued" or .status == "in_progress" or
          (.status == "completed" and (.conclusion == "cancelled" or .conclusion == "neutral" or
            .conclusion == "stale"))))
        and length == (unique_by(.request) | length) then .
      else error("同一制品的派发登记重复或格式无效") end'
}
update_intent() {
  local id="$1" state="$2" reason="$3" conclusion="${4:-}"
  jq -n --arg state "$state" --arg reason "$reason" --arg conclusion "$conclusion" '
    {status:$state,output:{title:"Pages 派发登记",summary:$reason}} +
    (if $state == "completed" then {conclusion:$conclusion} else {} end)
  ' | GH_TOKEN="$SOURCE_TOKEN" gh api --method PATCH "repos/$GITHUB_REPOSITORY/check-runs/$id" --input - |
    jq -e --arg id "$id" --arg state "$state" --arg conclusion "$conclusion" '
      (.id | tostring) == $id and .app.id == 15368 and .status == $state and
      ($state != "completed" or .conclusion == $conclusion)
    ' >/dev/null
}
verify_unique_requests() {
  jq -e 'group_by(.display_title) | all(.[]; length == 1)' >/dev/null || {
    echo '::error::同一发布请求对应多个部署运行'
    return 1
  }
}

read_with_retry() {
  local result attempt
  for attempt in 1 2 3; do
    if result="$("$@")"; then
      printf '%s\n' "$result"
      return 0
    fi
    if [[ "$attempt" -lt 3 ]]; then sleep 5; fi
  done
  return 1
}

verify_started_requests() {
  local pending
  pending="$(jq -c --argjson intents "$1" --arg prefix "$title_prefix" '
    [$intents[] | select(.status == "in_progress" or .conclusion == "neutral" or .conclusion == "stale") | .request] -
      map(.display_title | ltrimstr($prefix))
  ' <<< "$2")"
  if [[ "$pending" != '[]' ]]; then
    echo "::error::仍有已登记的派发尚未出现于接收方运行列表：$pending"
    return 1
  fi
}

if [[ "$mode" == --plan || -z "${PLANNED_REUSE_RUN:-}" ]]; then
  # 瞬时读取故障不能被当作没有运行，否则会重复派发。
  matches="$(read_with_retry lookup_delivery)" || { echo '::error::无法查询已有发布回执'; exit 1; }
  verify_unique_requests <<< "$matches"
  intents="$(lookup_intents)"
  verify_started_requests "$intents" "$matches"
  last="$(jq -c '
    map(select(.status != "completed")) |
    if length > 1 then error("同一制品有多个未终止的部署请求") else .[0] end
  ' <<< "$matches")"
  if [[ "$last" == null ]]; then
    last="$(jq -c 'max_by(.id) | if .conclusion == "success" then . else null end' <<< "$matches")"
  fi
else
  [[ "$PLANNED_REUSE_RUN" =~ ^[1-9][0-9]*$ ]]
  selected_run="$(read_with_retry gh api "repos/$PAGES_REPO/actions/runs/$PLANNED_REUSE_RUN")" || {
    echo '::error::无法按计划中的运行 ID 查询发布回执'
    exit 1
  }
  last="$(jq -ce --arg id "$PLANNED_REUSE_RUN" --arg prefix "$title_prefix" '
      select((.id | tostring) == $id and .path == ".github/workflows/deploy-static-release.yml" and
        .head_repository.id == 1357167924 and .head_branch == "main" and .event == "repository_dispatch" and
        (.display_title | startswith($prefix)))' <<< "$selected_run")"
  if jq -e '.status == "completed" and .conclusion != "success"' <<< "$last" >/dev/null; then
    echo '::error::原定复用的部署已失败，请重新执行计划后再派发。'
    exit 1
  fi
  intents="$(lookup_intents)"
fi

if [[ "$mode" == --plan ]]; then
  if [[ "$last" != null ]]; then
    reuse_run="$(jq -er '.id | tostring | select(test("^[1-9][0-9]*$"))' <<< "$last")"
    echo "reuse_run=$reuse_run" >> "$GITHUB_OUTPUT"
    exit 0
  fi
  attempts="$(jq -r length <<< "$matches")"
  [[ "$attempts" -lt 3 ]] || { echo '::error::同一制品已用完三次派发机会'; exit 1; }
  jq -n --arg sha "$SHA" --arg ci "$CI_RUN" --arg build "$BUILD_RUN" \
    --arg artifact "$ARTIFACT_ID" --arg digest "$ARTIFACT_DIGEST" --arg version "$VERSION" \
    --arg request "$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT" --arg key "$SHA-$ARTIFACT_ID" \
    '{source_sha:$sha,ci_run_id:$ci,build_run_id:$build,artifact_id:$artifact,
      artifact_digest:$digest,mod_version:$version,request_id:$request,delivery_key:$key}' \
    > "$RUNNER_TEMP/pages-dispatch-approval.json"
  echo 'required=true' >> "$GITHUB_OUTPUT"
  exit 0
fi

unsent="$(jq -r '[.[] | select(.status == "queued") | .id] | join(" ")' <<< "$intents")"
# jq 已限定为十进制 ID；逐项关闭仅登记、未开始发送的旧请求。
for id in $unsent; do
  update_intent "$id" completed "此前仅登记，尚未开始发送。由当前检查关闭旧登记。" cancelled
done

if [[ "$last" == null ]]; then
  attempts="$(jq -r length <<< "$matches")"
  [[ "$attempts" -lt 3 ]] || { echo '::error::同一制品已用完三次派发机会'; exit 1; }
  # 接收状态若在计划后发生变化，必须在登记发送前确认该尝试确已上传批准。
  [[ "${APPROVAL_UPLOADED:-}" =~ ^[1-9][0-9]*$ && -s "$RUNNER_TEMP/pages-dispatch-approval.json" ]] || {
    echo '::error::当前需要新派发，但本次尝试没有已上传的批准。请重新运行。'
    exit 1
  }
  # 仅新发时轮询最近的运行；失败的已有部署不重复等待。
  dispatched_since="$(date -u -d '1 minute ago' +%Y-%m-%dT%H:%M:%SZ)"
  request="$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
  # 先登记预定派发，再跨仓发送。接收运行延迟可见时，重跑不能重新派发。
  intent_id="$(jq -n --arg name "$intent_name" --arg sha "$SHA" --arg request "$request" '
    {name:$name,head_sha:$sha,status:"queued",external_id:$request,
     output:{title:"Pages 派发登记",summary:"已登记，尚未开始发送。"}}' |
    GH_TOKEN="$SOURCE_TOKEN" gh api --method POST "repos/$GITHUB_REPOSITORY/check-runs" --input - |
    jq -er --arg name "$intent_name" --arg sha "$SHA" --arg request "$request" '
      select(.app.id == 15368 and .name == $name and .head_sha == $sha and
        .external_id == $request and .status == "queued") | .id | tostring | select(test("^[1-9][0-9]*$"))
    ')"
  update_intent "$intent_id" in_progress "开始发送。若派发结果不明，须使用接收端的同一请求对账。"
  if ! response="$(jq -e '{event_type:"approved-static-deployment",client_payload:.}' \
    "$RUNNER_TEMP/pages-dispatch-approval.json" |
    gh api --include --method POST "repos/$PAGES_REPO/dispatches" --input -)"; then
    if [[ "$response" =~ ^HTTP/[0-9.]+[[:blank:]](400|401|403|404|422)([[:space:]]|$) ]]; then
      update_intent "$intent_id" completed "接收端明确拒绝派发，HTTP ${BASH_REMATCH[1]}。" cancelled
    fi
    echo '::error::发送失败；只有未发送或明确被拒绝的登记可安全重试'
    exit 1
  fi
  printf '### 已发送静态部署请求 %s\n\n- 主工程 %s\n- 制品 %s (%s)\n' \
    "$request" "$SHA" "$ARTIFACT_ID" "$ARTIFACT_DIGEST" >> "$GITHUB_STEP_SUMMARY"
  queried=false
  for attempt in $(seq 1 30); do
    if matches="$(lookup_delivery "$dispatched_since")"; then
      queried=true
      last="$(jq -c --arg title "$title_prefix$request" '
        map(select(.display_title == $title)) |
        if length > 1 then error("同一请求存在多个部署运行") else .[0] end' <<< "$matches")"
      if [[ "$last" != null ]]; then break; fi
    fi
    sleep 5
  done
  [[ "$queried" == true ]] || { echo '::error::发布回执查询持续失败'; exit 1; }
fi
[[ "$last" != null ]] || { echo '::error::尚未找到本次派发对应的部署运行'; exit 1; }
wait_run="$(jq -r .id <<< "$last")"
[[ "$wait_run" =~ ^[1-9][0-9]*$ ]] || { echo '::error::未找到本次部署运行'; exit 1; }
timeout 42m gh run watch "$wait_run" --repo "$PAGES_REPO" --interval 30
intents="$(read_with_retry lookup_intents)" || { echo '::error::无法核对终态派发登记'; exit 1; }
matches="$(read_with_retry lookup_delivery)" || { echo '::error::无法查询终态发布回执'; exit 1; }
verify_unique_requests <<< "$matches"
verify_started_requests "$intents" "$matches"
last="$(jq -ec --arg id "$wait_run" '
  select(any(.[]; (.id | tostring) == $id) and all(.[]; .status == "completed")) |
  max_by(.id) | select(.conclusion == "success")
' <<< "$matches")" || {
  echo '::error::同一制品仍有未终止的部署请求，或最新请求未取得成功回执'
  exit 1
}
pages_run="$(jq -r .id <<< "$last")"
request="$(jq -r --arg prefix "$title_prefix" '.display_title | ltrimstr($prefix)' <<< "$last")"
[[ "$pages_run" =~ ^[1-9][0-9]*$ && "$request" =~ ^[1-9][0-9]*-[1-9][0-9]*$ ]]
echo "- [发布回执](https://github.com/$PAGES_REPO/actions/runs/$pages_run)" >> "$GITHUB_STEP_SUMMARY"
pages_attempt="$(gh api "repos/$PAGES_REPO/actions/runs/$pages_run" --jq .run_attempt)"
[[ "$pages_attempt" =~ ^[1-9][0-9]*$ ]]
gh run download "$pages_run" --repo "$PAGES_REPO" --name "pages-delivery-receipt-$pages_attempt" \
  --dir "$RUNNER_TEMP/pages-delivery-receipt"
jq -e --arg request "$request" --arg key "$delivery_key" --arg sha "$SHA" --arg build "$BUILD_RUN" \
  --arg artifact "$ARTIFACT_ID" --arg digest "$ARTIFACT_DIGEST" --arg version "$VERSION" \
  --arg run "$pages_run" --arg attempt "$pages_attempt" '
    .request_id == $request and .delivery_key == $key and .source_sha == $sha and
    .build_run_id == $build and .artifact_id == $artifact and .artifact_digest == $digest and
    .version == $version and .pages_run_id == $run and .pages_run_attempt == $attempt and
    (.wasm_sha256 | test("^[a-f0-9]{64}$")) and .site == "https://oreki.net/" and .cd_status == "PASS"
  ' "$RUNNER_TEMP/pages-delivery-receipt/pages-delivery-receipt.json" >/dev/null
receipt_ci_run="$(jq -er '.ci_run_id | strings | select(test("^[1-9][0-9]*$"))' \
  "$RUNNER_TEMP/pages-delivery-receipt/pages-delivery-receipt.json")"
GH_TOKEN="$SOURCE_TOKEN" gh api "repos/$GITHUB_REPOSITORY/actions/runs/$receipt_ci_run" |
  jq -e --arg sha "$SHA" '
    .head_repository.id == 1457557422 and .head_sha == $sha and .head_branch == "main" and
    .path == ".github/workflows/ci.yml" and .event == "push" and .conclusion == "success"
  ' >/dev/null
wasm_digest="$(jq -er .wasm_sha256 "$RUNNER_TEMP/pages-delivery-receipt/pages-delivery-receipt.json")"
[[ "$wasm_digest" == "$TESTED_WASM" ]]
echo "wasm_digest=$wasm_digest" >> "$GITHUB_OUTPUT"
intent_finalized=false
for attempt in 1 2 3; do
  if confirmed_intent="$(lookup_intents | jq -r --arg request "$request" '
    .[] | select(.request == $request and .status == "in_progress") | .id
  ')" && { [[ -z "$confirmed_intent" ]] ||
    update_intent "$confirmed_intent" completed "已与接收仓运行 $pages_run 的正式回执核对。线上验收另行记录。" neutral; }; then
    intent_finalized=true
    break
  fi
  if [[ "$attempt" -lt 3 ]]; then sleep 5; fi
done
if [[ "$intent_finalized" == false ]]; then
  echo '::warning::接收回执已验证，源仓派发登记待收尾。继续线上验收，后续按原请求对账。'
  echo '- 源仓登记待收尾，接收回执已验证。' >> "$GITHUB_STEP_SUMMARY"
fi
