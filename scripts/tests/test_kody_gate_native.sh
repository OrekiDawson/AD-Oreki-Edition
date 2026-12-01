#!/usr/bin/env bash
set -euo pipefail
selector=.github/kody/select-native-gate.jq
fixture='{"check_runs":[
  {"id":10,"name":"Kody Review Gate","app":{"id":15368},"external_id":"","details_url":"https://github.com/o/r/runs/10"},
  {"id":11,"name":"Kody Review Gate","app":{"id":15368},"external_id":"job-a","details_url":"https://github.com/o/r/actions/runs/1/job/11","status":"completed","conclusion":"failure"},
  {"id":12,"name":"Kody Review Gate","app":{"id":15368},"external_id":"job-b","details_url":"https://github.com/o/r/actions/runs/2/job/12","status":"in_progress","conclusion":null},
  {"id":13,"name":"Kody Review Gate","app":{"id":999},"external_id":"job-c","details_url":"https://github.com/o/r/actions/runs/3/job/13"}
]}'
[[ "$(jq -r -f "$selector" <<< "$fixture" | jq -r .id)" == 12 ]]
[[ -z "$(jq -c '{check_runs:[.check_runs[0],.check_runs[3]]}' <<< "$fixture" | jq -cf "$selector")" ]]
echo 'PASS: native Gate selection ignores manual and foreign checks and picks the latest job'
