#!/usr/bin/env bash
set -euo pipefail

head_sha=$1
number=$2
[[ "$head_sha" =~ ^[0-9a-f]{40}$ ]]
[[ "$number" =~ ^[1-9][0-9]*$ ]]
helper="$(dirname "$0")/select_kody_review_receipt.jq"
[[ -r "$helper" ]] || { echo '缺少 select_kody_review_receipt.jq，请同步共享 checker 的全部文件' >&2; exit 1; }
receipts="$(gh api --paginate --slurp "repos/$GITHUB_REPOSITORY/commits/$head_sha/check-runs?check_name=Kody%20Code%20Review&filter=all&per_page=100")" ||
  { echo '不可用 · 无法读取 GitHub 官方 Kody 回执'; exit 3; }
receipt="$(jq -er --arg sha "$head_sha" -f "$helper" <<< "$receipts")" ||
  { echo '未执行 · 当前 HEAD 尚无完整官方 Kody 回执'; exit 4; }
check="$(jq -er '.id' <<< "$receipt")"
if ! jq -e '.status == "completed"' <<< "$receipt" >/dev/null; then
  echo '等待中 · 最新官方 Kody 审查尚未完成'
  exit 2
fi

if jq -e '(.pull_requests // []) | length == 0' <<< "$receipt" >/dev/null; then
  pr="$(gh api "repos/$GITHUB_REPOSITORY/pulls/$number")"
  if ! jq -e --arg sha "$head_sha" --arg repo "$GITHUB_REPOSITORY" '
    .head.sha == $sha and .base.repo.full_name == $repo and .base.ref == "main" and
    (.state == "open" or (.merged_at != null and (.merge_commit_sha | test("^[0-9a-f]{40}$"))))
  ' <<< "$pr" >/dev/null; then
    echo '目标 PR 的受审 HEAD 或主干信息不匹配'
    exit 1
  fi
  merged="$(jq -c '.merged_at != null' <<< "$pr")"
  association_sha="$(jq -r 'if .merged_at != null then .merge_commit_sha else .head.sha end' <<< "$pr")"
  if ! gh api --paginate --slurp "repos/$GITHUB_REPOSITORY/commits/$association_sha/pulls?per_page=100" |
    jq -e --arg sha "$head_sha" --arg repo "$GITHUB_REPOSITORY" --argjson number "$number" \
      --arg association "$association_sha" --argjson merged "$merged" '
      [.[][] | select(.base.repo.full_name == $repo and .base.ref == "main" and .head.sha == $sha and
        (if $merged then .merged_at != null and .merge_commit_sha == $association
         else .state == "open" end)) | .number] | unique == [$number]
    ' >/dev/null; then
    echo '官方 Kody 回执缺少可唯一验证的 PR 关联'
    exit 1
  fi
elif ! jq -e --arg sha "$head_sha" --argjson number "$number" --arg repo_id "${GITHUB_REPOSITORY_ID:-}" '
  ($repo_id | test("^[1-9][0-9]*$")) and
  (.pull_requests | (map(.number) | unique == [$number]) and
    all(.[]; .head.sha == $sha and .base.ref == "main" and (.base.repo.id | tostring) == $repo_id))
' <<< "$receipt" >/dev/null; then
  echo '官方 Kody 回执与当前 PR、受审 HEAD 或目标仓库不一致'
  exit 1
fi

exempt=false
case "$(jq -r '.conclusion' <<< "$receipt")" in
  success) ;;
  skipped)
    if jq -e '[(.output.title // ""), (.output.summary // "")] | join(" ") |
      test("User Not Licensed|BYOK Configuration Required"; "i")' <<< "$receipt" >/dev/null; then
      echo '不可用 · 官方 Kody 跳过，许可证或 BYOK 不可用'
      exit 3
    fi
    if ! jq -e '.output.title == "Code Review Skipped" and
      (.output.summary | startswith("All Files Ignored — ") and endswith("(Ignored: AGENTS.md)"))' \
      <<< "$receipt" >/dev/null ||
      ! gh api --paginate --slurp "repos/$GITHUB_REPOSITORY/pulls/$number/files?per_page=100" |
        jq -e '([.[][]] | length == 1 and .[0].filename == "AGENTS.md" and
          (.[0].status == "modified" or .[0].status == "added"))' >/dev/null; then
      echo '未执行 · 官方 Kody 跳过，未满足纯 AGENTS.md 例外'
      exit 4
    fi
    exempt=true
    ;;
  *) echo '失败 · 官方 Kody 审查未通过'; exit 1 ;;
esac

if ! annotations="$(gh api --paginate --slurp "repos/$GITHUB_REPOSITORY/check-runs/$check/annotations?per_page=100")" ||
  ! jq -e 'type == "array" and length > 0 and all(.[]; type == "array" and
    all(.[]; .annotation_level | type == "string"))' <<< "$annotations" >/dev/null; then
  echo '不可用 · 无法读取 Kody 回执注释'
  exit 3
fi
if ! jq -e 'all(.[][]; .annotation_level != "failure")' <<< "$annotations" >/dev/null; then
  echo '失败 · Kody 回执含阻断注释'
  exit 1
fi

# GraphQL variables are expanded by GitHub.
# shellcheck disable=SC2016
query='query($owner:String!, $repo:String!, $number:Int!, $endCursor:String) {
  repository(owner:$owner,name:$repo) { pullRequest(number:$number) {
    headRefOid reviewDecision
    reviewThreads(first:100,after:$endCursor) {
      nodes { isResolved }
      pageInfo { hasNextPage endCursor }
    }
  } }
}'
if ! review_pages="$(gh api graphql --paginate --slurp -f query="$query" -f owner="${GITHUB_REPOSITORY%/*}" \
  -f repo="${GITHUB_REPOSITORY#*/}" -F number="$number")" ||
  ! jq -e 'type == "array" and length > 0 and all(.[];
    ((.errors // []) | length == 0) and
    (.data.repository.pullRequest | (.headRefOid | type == "string") and
      (.reviewThreads.nodes | type == "array" and all(.[]; .isResolved | type == "boolean"))))
  ' <<< "$review_pages" >/dev/null; then
  echo '不可用 · 无法完整读取 PR 审查线程'
  exit 3
fi
if ! jq -e --arg sha "$head_sha" 'all(.[].data.repository.pullRequest;
    .headRefOid == $sha and .reviewDecision != "CHANGES_REQUESTED" and all(.reviewThreads.nodes[]; .isResolved == true))
  ' <<< "$review_pages" >/dev/null; then
  echo '失败 · PR HEAD 已变化或仍有未解决线程、变更请求'
  exit 1
fi

# A top-level Kody finding has no review thread to resolve. Require the owner
# to record the disposition against both its comment ID and the reviewed SHA.
if ! comments="$(gh api --paginate --slurp "repos/$GITHUB_REPOSITORY/issues/$number/comments?per_page=100")"; then
  echo '不可用 · 无法读取 PR 主评论'
  exit 3
fi
if ! jq -e --arg sha "$head_sha" '
    [.[][]] as $comments |
    all($comments[] | select(.user.login == "kody-ai[bot]" and
      ((.body | split("\n")[0]) | test("severity_level-(critical|high|medium|blocker)-"; "i")));
      .id as $id | any($comments[]; .author_association == "OWNER" and
        (.body | split("\n") | index("Kody disposition " + ($id|tostring) + " " + $sha)) != null))
  ' <<< "$comments" >/dev/null; then
  echo 'Kody 主评论中有未处置的阻断发现'
  exit 1
fi

if [[ "$exempt" == true ]]; then
  echo '不适用 · 官方确认仅 AGENTS.md 的范围跳过，审查决定与线程已核验'
  exit 5
fi
