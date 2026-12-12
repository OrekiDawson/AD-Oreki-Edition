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
      jq -nc --arg sha "$TEST_REVIEW_SHA" --argjson repo_id "$TEST_RECEIPT_REPO_ID" '
        [{check_runs: [{
          id: 1, status: "completed", conclusion: "success", head_sha: $sha,
          name: "Kody Code Review", app: {id: 413034, slug: "kody-ai"},
          pull_requests: [{number: 1, head: {sha: $sha}, base: {ref: "main", repo: {id: $repo_id}}}]
        }]}]'
      ;;
    *'/annotations?'*) printf '%s\n' '[[]]' ;;
    *'/issues/1/comments?'*) printf '%s\n' "${TEST_PR_COMMENTS:-[[]]}" ;;
    *' graphql '*)
      [[ -z "${TEST_THREAD_LOG:-}" ]] || printf 'graphql\n' >> "$TEST_THREAD_LOG"
      if [[ "$*" == *'endCursor=next'* ]]; then
        case "${TEST_THREADS:-pass}" in
          blocked) return 91 ;;
          repeated) jq -nc --arg sha "$TEST_REVIEW_SHA" '
            {data: {repository: {pullRequest: {headRefOid: $sha, reviewThreads:
              {nodes: [], pageInfo: {hasNextPage: true, endCursor: "next"}}}}}}' ;;
          *) jq -nc --arg sha "$TEST_REVIEW_SHA" '
            {data: {repository: {pullRequest: {headRefOid: $sha, reviewThreads:
              {nodes: [{isResolved: true}], pageInfo: {hasNextPage: false, endCursor: null}}}}}}' ;;
        esac
      else
        jq -nc --arg sha "$TEST_REVIEW_SHA" --arg mode "${TEST_THREADS:-pass}" '
          {data: {repository: {pullRequest: {headRefOid: $sha, reviewThreads:
            {nodes: [{isResolved: ($mode != "blocked")}],
             pageInfo: {hasNextPage: ($mode != "pass"), endCursor: "next"}}}}}}'
      fi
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

finding=$(jq -nc '{id: 19, user: {login: "kody-ai[bot]"}, body: "severity_level-high-"}')
dispositions() {
  jq -nc --argjson finding "$finding" --arg role "$1" --arg sha "$2" --arg decoration "$3" '
    [[$finding], [{author_association: $role, body: ("说明\n" + $decoration + "Kody disposition 19 " + $sha)}]]
  '
}
export TEST_RECEIPT_REPO_ID=12345
TEST_PR_COMMENTS="$(dispositions OWNER "$sha" '')" bash "$root/scripts/check_kody_review.sh" "$sha" 1
crlf_disposition="$(dispositions OWNER "$sha" '' |
  jq -c '.[1][0].body |= (gsub("\n"; "\r\n") + "\r\n")')"
TEST_PR_COMMENTS="$crlf_disposition" bash "$root/scripts/check_kody_review.sh" "$sha" 1
for entries in "$(dispositions MEMBER "$sha" '')" \
  "$(dispositions OWNER ffffffffffffffffffffffffffffffffffffffff '')" \
  "$(dispositions OWNER "$sha" '> ')"; do
  if output="$(TEST_PR_COMMENTS="$entries" bash "$root/scripts/check_kody_review.sh" "$sha" 1 2>&1)"; then
    echo 'FAIL: ineligible disposition satisfied the gate' >&2
    exit 1
  fi
  [[ "$output" == *'Kody 主评论中有未处置的阻断发现'* ]]
done
echo 'PASS: current-head owner dispositions are indexed with exact-line semantics'

thread_log="$temp_dir/thread-calls"
if output="$(TEST_THREADS=blocked TEST_THREAD_LOG="$thread_log" bash "$root/scripts/check_kody_review.sh" "$sha" 1 2>&1)"; then
  echo 'FAIL: unresolved thread satisfied gate' >&2
  exit 1
fi
[[ "$output" == *'存在未解决线程'* && "$(wc -l < "$thread_log")" -eq 1 ]]
: > "$thread_log"
TEST_THREADS=paged TEST_THREAD_LOG="$thread_log" bash "$root/scripts/check_kody_review.sh" "$sha" 1
[[ "$(wc -l < "$thread_log")" -eq 2 ]]
if output="$(TEST_THREADS=repeated bash "$root/scripts/check_kody_review.sh" "$sha" 1 2>&1)"; then
  echo 'FAIL: repeated cursor satisfied gate' >&2
  exit 1
fi
[[ "$output" == *'分页没有前进'* ]]
echo 'PASS: blocked first page stops immediately, valid pages are consumed, repeated cursor fails closed'
