#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
selector="$root/scripts/select_kody_review_receipt.jq"
sha="0123456789abcdef0123456789abcdef01234567"

select_id() {
  jq -er --arg sha "$sha" -f "$selector" | jq -er '.id'
}

check() {
  local id=$1 conclusion=$2 status=${3:-completed} app=${4:-413034} head=${5:-$sha}
  printf '{"id":%s,"status":"%s","conclusion":"%s","head_sha":"%s","name":"Kody Code Review","app":{"id":%s,"slug":"kody-ai"}}' \
    "$id" "$status" "$conclusion" "$head" "$app"
}

run_case() {
  local name=$1 expected=$2 input=$3 actual
  actual="$(printf '%s' "$input" | select_id)" || {
    echo "FAIL: $name: no receipt selected" >&2
    return 1
  }
  if [[ "$actual" != "$expected" ]]; then
    echo "FAIL: $name: expected $expected, got $actual" >&2
    return 1
  fi
  echo "PASS: $name"
}

run_case "later skip does not erase successful review" 1 \
  "$(printf '[{"check_runs":[%s,%s]}]' "$(check 1 success)" "$(check 2 skipped | jq -c '.output={title:"Code Review Skipped",summary:"No changed files in this pull request."}')")"
run_case "later failure overrides successful review" 2 \
  "$(printf '[{"check_runs":[%s,%s]}]' "$(check 1 success)" "$(check 2 failure)")"
run_case "later cancellation overrides successful review" 3 \
  "$(printf '[{"check_runs":[%s,%s,%s]}]' "$(check 1 success)" "$(check 2 skipped)" "$(check 3 cancelled)")"
run_case "later in-progress review blocks previous success" 2 \
  "$(printf '[{"check_runs":[%s,%s]}]' "$(check 1 success)" "$(check 2 null in_progress)")"
run_case "unknown skip does not reuse previous success" 2 \
  "$(printf '[{"check_runs":[%s,%s]}]' "$(check 1 success)" "$(check 2 skipped)")"
run_case "confirmed no-change skips select the highest ID" 3 \
  "$(printf '%s\n' "$(check 2 skipped)" "$(check 3 skipped)" "$(check 1 skipped)" | \
    jq -cs '[{check_runs: map(.output={title:"Code Review Skipped",summary:"No changed files in this pull request."})}]')"
run_case "skip-only receipt remains explicit skip" 2 \
  "$(printf '[{"check_runs":[%s]}]' "$(check 2 skipped)")"
run_case "foreign app and different head are ignored" 1 \
  "$(printf '[{"check_runs":[%s,%s,%s]}]' "$(check 1 success)" \
    "$(check 2 failure completed 999)" \
    "$(check 3 failure completed 413034 1111111111111111111111111111111111111111)")"

unexpected="$(printf '[{"check_runs":[%s,%s]}]' \
  "$(check 1 success 4 999)" "$(check 2 failure 4 413034 1111111111111111111111111111111111111111)")"
if printf '%s' "$unexpected" | select_id >/dev/null 2>&1; then
  echo "FAIL: unrelated receipts must not be selected" >&2
  exit 1
fi
echo "PASS: unrelated receipts are rejected"

temp_dir="$(mktemp -d)"
trap 'rm -rf "$temp_dir"' EXIT
cp "$root/scripts/check_kody_review.sh" "$temp_dir/check_kody_review.sh"
if output="$(GITHUB_REPOSITORY=owner/repo bash "$temp_dir/check_kody_review.sh" "$sha" 1 2>&1)"; then
  echo "FAIL: missing helper must block" >&2
  exit 1
fi
if [[ "$output" != *"缺少 select_kody_review_receipt.jq"* ]]; then
  echo "FAIL: missing helper must identify the dependency" >&2
  exit 1
fi
echo "PASS: missing helper is reported"


# Exercise the full checker with a receipt for the same PR number and HEAD in two repositories.
export TEST_REVIEW_SHA="$sha"
export GITHUB_REPOSITORY=owner/repo GITHUB_REPOSITORY_ID=12345
gh() {
  case "$*" in
    *'/commits/'*'/check-runs?'*)
      [[ "${TEST_RECEIPT_STATE:-success}" != unreachable ]] || return 1
      jq -nc --arg sha "$TEST_REVIEW_SHA" --argjson repo_id "$TEST_RECEIPT_REPO_ID" \
        --arg state "${TEST_RECEIPT_STATE:-success}" '
        [{check_runs: [{
          id: 1, status: (if $state == "waiting" then "in_progress" else "completed" end),
          conclusion: (if $state == "license" or $state == "exempt" then "skipped" else $state end), head_sha: $sha,
          name: "Kody Code Review", app: {id: 413034, slug: "kody-ai"},
          output: {title: "Code Review Skipped", summary: (if $state == "license" then
            "User Not Licensed — Assign seat to user" else "All Files Ignored — (Ignored: AGENTS.md)" end)},
          pull_requests: [{number: 1, head: {sha: $sha}, base: {ref: "main", repo: {id: $repo_id}}}]
        }]}] | if $state == "missing" then [ {check_runs: []} ] else . end'
      ;;
    *'/pulls/1/files?'*) printf '%s\n' '[[{"filename":"AGENTS.md","status":"modified"}]]' ;;
    *'/annotations?'*)
      [[ "${TEST_GATE_STATE:-clear}" != annotation_api_down ]] || return 1
      if [[ "${TEST_GATE_STATE:-clear}" == blocking_annotation ]]; then
        printf '%s\n' '[[{"annotation_level":"failure"}]]'
      else
        printf '%s\n' '[[]]'
      fi
      ;;
    *'/issues/1/comments?'*)
      [[ "${TEST_GATE_STATE:-clear}" != comment_api_down ]] || return 1
      printf '%s\n' '[[]]'
      ;;
    *' graphql '*)
      [[ "${TEST_GATE_STATE:-clear}" != thread_api_down ]] || return 1
      jq -nc --arg sha "$TEST_REVIEW_SHA" --arg gate "${TEST_GATE_STATE:-clear}" '
        if $gate == "thread_data_missing" then [{data: {repository: null}}]
        else [{data: {repository: {pullRequest: {headRefOid: $sha, reviewThreads: {
          nodes: (if $gate == "unresolved_thread" then [{isResolved: false}] else [] end)
        }}}}}] end'
      ;;
    *) echo "Unexpected GitHub API call: $*" >&2; return 1 ;;
  esac
}
export -f gh

TEST_RECEIPT_REPO_ID=12345 bash "$root/scripts/check_kody_review.sh" "$sha" 1
echo "PASS: receipt associated with this repository is accepted"
if output="$(TEST_RECEIPT_REPO_ID=67890 bash "$root/scripts/check_kody_review.sh" "$sha" 1 2>&1)"; then
  echo "FAIL: receipt associated with another repository must block" >&2
  exit 1
fi
if [[ "$output" != *'官方 Kody 回执与当前 PR、受审 HEAD 或目标仓库不一致'* ]]; then
  echo "FAIL: repository mismatch must be identified: $output" >&2
  exit 1
fi
echo "PASS: receipt associated with another repository is rejected"

for state_and_code in failure:1 waiting:2 unreachable:3 license:3 missing:4 exempt:5; do
  state="${state_and_code%:*}"
  expected="${state_and_code#*:}"
  actual=0
  TEST_RECEIPT_STATE="$state" TEST_RECEIPT_REPO_ID=12345 bash "$root/scripts/check_kody_review.sh" "$sha" 1 || actual=$?
  [[ "$actual" == "$expected" ]] || { echo "FAIL: $state expected $expected, got $actual"; exit 1; }
done
echo "PASS: official review status and verified exemption remain distinct"

for state_and_code in annotation_api_down:3 blocking_annotation:1 thread_api_down:3 thread_data_missing:3 \
  unresolved_thread:1 comment_api_down:3; do
  state="${state_and_code%:*}"
  expected="${state_and_code#*:}"
  actual=0
  TEST_GATE_STATE="$state" TEST_RECEIPT_REPO_ID=12345 bash "$root/scripts/check_kody_review.sh" "$sha" 1 || actual=$?
  [[ "$actual" == "$expected" ]] || { echo "FAIL: $state expected $expected, got $actual"; exit 1; }
done
echo "PASS: additional evidence read failures remain distinct from actual merge blockers"
