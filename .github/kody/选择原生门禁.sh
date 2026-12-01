#!/usr/bin/env bash
set -euo pipefail
sha=$1
number=$2
[[ "$sha" =~ ^[0-9a-f]{40}$ && "$number" =~ ^[1-9][0-9]*$ ]]
workflow_id="$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/kody-native-gate.yml" --jq '.id')"
checks="$(gh api --paginate --slurp "repos/$GITHUB_REPOSITORY/commits/$sha/check-runs?check_name=Kody%20Review%20Gate&filter=all&per_page=100")"
candidates="$(jq -c --arg sha "$sha" '[.[] .check_runs[] | select(.app.id == 15368 and .name == "Kody Review Gate" and .head_sha == $sha and (.external_id // "") != "" and (.details_url // "" | test("/actions/runs/[0-9]+/job/[0-9]+$")))] | sort_by(.id) | reverse | .[]' <<< "$checks")"
while IFS= read -r check; do
  [[ -n "$check" ]] || continue
  id="$(jq -r '.id' <<< "$check")"
  job="$(gh api "repos/$GITHUB_REPOSITORY/actions/jobs/$id")"
  run_id="$(jq -er '.run_id' <<< "$job")"
  run="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run_id")"
  if jq -e --arg sha "$sha" --arg repo "$GITHUB_REPOSITORY" --argjson number "$number" \
      --argjson workflow "$workflow_id" --argjson job "$job" --argjson check "$check" '
      .workflow_id == $workflow and .path == ".github/workflows/kody-native-gate.yml" and
      .event == "pull_request_target" and .repository.full_name == $repo and .head_sha == $sha and
      .check_suite_id == $check.check_suite.id and $job.id == $check.id and $job.run_id == .id and
      $job.head_sha == $sha and $job.name == "Kody Review Gate" and
      ([.pull_requests[] | select(.number == $number and .base.ref == "main" and .head.sha == $sha)] | length == 1)
    ' <<< "$run" >/dev/null; then
    printf '%s\n' "$check"
    exit 0
  fi
done <<< "$candidates"
