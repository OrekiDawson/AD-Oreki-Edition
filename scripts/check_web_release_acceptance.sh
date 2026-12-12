#!/usr/bin/env bash
set -euo pipefail

receipt=.github/web-release.json
if [[ ! -e "$receipt" ]]; then
  echo 'ready=false' >> "$GITHUB_OUTPUT"
  echo '::notice::CD BLOCKED：等待经审查的五项 Web 发布验收回执'
  printf '### CI PASS · CD BLOCKED\n\n等待经审查的五项 Web 发布验收回执。\n' >> "$GITHUB_STEP_SUMMARY"
  exit 0
fi

version="$(git show HEAD:VERSION)"
if ! jq -e --arg version "$version" '
  (.tested_sha | strings | test("^[a-f0-9]{40}$")) and
  (.wasm_sha256 | strings | test("^[a-f0-9]{64}$")) and
  (.web_long_run_id | strings | test("^[1-9][0-9]*$")) and
  (.mod_version | strings | . == $version and test("^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(-(alpha|beta|rc)\\.[1-9][0-9]*)?$")) and
  (.gates as $g | all(["gameplayLegality", "pacing", "endgame", "postEndgame", "saveCompatibility"][];
    $g[.].status == "PASS" and ($g[.].evidence | strings | test("^https://[^[:space:]]+$"))))
' "$receipt" >/dev/null; then
  echo '::error::BLOCKED：版本、受测 SHA 或五项游戏验收证据不完整'
  exit 1
fi

tested_sha="$(jq -r .tested_sha "$receipt")"
long_run_id="$(jq -r .web_long_run_id "$receipt")"
if [[ "${TRIGGER_WORKFLOW:-}" == .github/workflows/gameplay-long-run.yml &&
      "${TRIGGER_RUN_ID:-}" != "$long_run_id" ]]; then
  echo 'ready=false' >> "$GITHUB_OUTPUT"
  exit 0
fi
git merge-base --is-ancestor "$tested_sha" HEAD
if ! git diff --quiet "$tested_sha" HEAD -- index.html src modules public .nojekyll VERSION LICENSE MOD-LICENSE NOTICE.md \
  crates/oreki-core scripts/check_mod_version.py scripts/prepare_tauri_assets.py scripts/build_web_release.py scripts/font_assets.py \
  .github/workflows/oreki-core-ci.yml .github/workflows/web-static-candidate.yml; then
  echo '::error::BLOCKED：候选部署内容与五项验收所测版本不同'
  exit 1
fi
echo "version=$version" >> "$GITHUB_OUTPUT"
echo "tested_sha=$tested_sha" >> "$GITHUB_OUTPUT"
echo "wasm_sha256=$(jq -r .wasm_sha256 "$receipt")" >> "$GITHUB_OUTPUT"
echo "web_long_run_id=$long_run_id" >> "$GITHUB_OUTPUT"
echo 'ready=true' >> "$GITHUB_OUTPUT"
