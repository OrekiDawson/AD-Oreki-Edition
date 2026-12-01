#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
scratch="$(mktemp -d "${TMPDIR:-/tmp}/kody-native.XXXXXXXX")"
trap 'rm -rf "$scratch"' EXIT
cat > "$scratch/gh" <<'MOCK'
#!/usr/bin/env bash
case "$*" in
  *actions/workflows/kody-native-gate.yml*) echo 42 ;;
  *actions/workflows/kody-review-gate.yml*) echo 43 ;;
  *commits/*check-runs*) printf '%s\n' "$CHECKS" ;;
  *actions/jobs/11*) printf '%s\n' "$JOB" ;;
  *actions/runs/99*) printf '%s\n' "$RUN" ;;
  *) exit 1 ;;
esac
MOCK
chmod +x "$scratch/gh"
export PATH="$scratch:$PATH" GITHUB_REPOSITORY=owner/repo
sha=0123456789abcdef0123456789abcdef01234567
export CHECKS="$(jq -nc --arg sha "$sha" '[{check_runs:[{id:11,name:"Kody Review Gate",head_sha:$sha,app:{id:15368},external_id:"native",details_url:"https://github.com/owner/repo/actions/runs/99/job/11",check_suite:{id:7}}]}]')"
export JOB="$(jq -nc --arg sha "$sha" '{id:11,run_id:99,head_sha:$sha,name:"Kody Review Gate"}')"
export RUN="$(jq -nc --arg sha "$sha" '{id:99,workflow_id:42,path:".github/workflows/kody-native-gate.yml",event:"pull_request_target",repository:{full_name:"owner/repo"},head_sha:$sha,check_suite_id:7,pull_requests:[{number:1,base:{ref:"main"},head:{sha:$sha}}]}')"
select_gate() { bash "$root/.github/kody/选择原生门禁.sh" "$sha" 1; }
[[ "$(select_gate | jq -r .id)" == 11 ]]
for mutation in '.workflow_id=43' '.event="push"' '.path=".github/workflows/ci.yml"' '.check_suite_id=8' '.pull_requests[0].base.ref="other"' '.pull_requests[0].number=2' '.head_sha="bad"'; do
  original="$RUN"
  export RUN="$(jq -c "$mutation" <<< "$original")"
  [[ -z "$(select_gate)" ]] || { echo "FAIL: accepted $mutation" >&2; exit 1; }
  export RUN="$original"
done
export JOB="$(jq -c '.run_id=100' <<< "$JOB")"
if select_gate >/dev/null 2>&1; then echo 'FAIL: failed metadata query must block' >&2; exit 1; fi
echo 'PASS: native gate requires trusted workflow, event, suite, SHA and PR association'
