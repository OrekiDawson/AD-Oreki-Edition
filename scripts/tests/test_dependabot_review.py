"""Dependency-only exemptions depend on verified metadata and official gates."""
import sys
from pathlib import Path
from unittest import TestCase, mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from check_dependabot_review import evaluate, kody_skipped_for_license, stable_manifest, trusted_scope


REPO = "OrekiDawson/AD-Oreki-Edition"
REPO_ID = 1457557422
SOURCE = "a" * 40
BOT = {"id": 49699333, "login": "dependabot[bot]", "type": "Bot"}


class DependabotReviewTests(TestCase):
    def test_account_identity_is_bound_to_the_github_id(self):
        spoof = {"state": "open", "draft": False, "user": {**BOT, "id": 9}}
        with mock.patch("check_dependabot_review.github", return_value=spoof):
            self.assertEqual(evaluate(REPO, REPO_ID, 20, SOURCE), ("ordinary", "", ""))

    def test_exact_bot_commit_and_manifest_lock_scope(self):
        pr = {"number": 20, "changed_files": 2, "commits": 1}
        files = [{"filename": name, "status": "modified"} for name in ("package.json", "package-lock.json")]
        commit = {"sha": SOURCE, "author": BOT, "commit": {"verification": {"verified": True, "reason": "valid"}}}
        with mock.patch("check_dependabot_review.paginated", side_effect=[[files], [[commit]]]):
            self.assertEqual(trusted_scope(REPO, pr, SOURCE), {"npm"})
        with mock.patch("check_dependabot_review.paginated", return_value=[[files[0], {
            "filename": ".github/workflows/deploy.yml", "status": "modified",
        }]]):
            self.assertEqual(trusted_scope(REPO, pr, SOURCE), set())
        with mock.patch("check_dependabot_review.paginated", side_effect=[[files], [[{**commit, "sha": "b"*40}]]]):
            self.assertEqual(trusted_scope(REPO, pr, SOURCE), set())

    def test_manifest_keeps_scripts_and_cargo_package_version(self):
        first = b'{"scripts":{"build":"node build.js"},"devDependencies":{"foo":"1.0.0"}}'
        second = b'{"scripts":{"build":"node changed.js"},"devDependencies":{"foo":"1.0.1"}}'
        self.assertNotEqual(stable_manifest(first, "package.json", {"devDependencies"}),
                            stable_manifest(second, "package.json", {"devDependencies"}))
        cargo = b'[package]\nversion="0.1.0"\n[dependencies]\nfoo="2"'
        self.assertEqual(stable_manifest(cargo, "Cargo.toml", {"dependencies"}), {"package": {"version": "0.1.0"}})

    def test_only_latest_substantive_official_license_skip_qualifies(self):
        license_skip = {
            "id": 11, "head_sha": SOURCE, "name": "Kody Code Review",
            "app": {"id": 413034, "slug": "kody-ai"}, "status": "completed", "conclusion": "skipped",
            "output": {"title": "Code Review Skipped", "summary": "User Not Licensed — Assign seat to user"},
        }
        duplicate = {
            **license_skip, "id": 12,
            "output": {**license_skip["output"], "summary": "No changed files in this pull request."},
        }
        failed = {**license_skip, "id": 13, "conclusion": "failure"}
        foreign = {**license_skip, "id": 14, "app": {"id": 99, "slug": "kody-ai"}}
        with mock.patch("check_dependabot_review.paginated") as read:
            for checks, expected in (
                ([], False), ([foreign], False), ([license_skip, duplicate], True),
                ([license_skip, duplicate, failed, foreign], False),
                ([{**license_skip, "head_sha": "b" * 40}], False),
            ):
                with self.subTest(checks=checks):
                    read.return_value = [{"check_runs": checks}]
                    self.assertEqual(kody_skipped_for_license(REPO, SOURCE), expected)

    def test_long_run_requires_a_legitimate_in_budget_pass(self):
        from hashlib import sha256
        from io import BytesIO
        import json
        from zipfile import ZipFile
        from find_long_run_result import proves_result

        summary = {
            "source": {"sha": SOURCE, "dirtyTracked": ""},
            "environment": {"actionsRunId": "3", "platform": "web"},
            "runConfiguration": {"hostingBackend": "wasm", "wasmSha256": "0" * 64},
            "timing": {"endIso": "now", "maxWallSeconds": 10_800, "gameEndWallSeconds": 10_799},
            "freshness": {"verified": True},
            "gates": {
                "pacing": "NOT RUN", "endgame": "PASS", "postEndgame": "NOT RUN",
                "firstReality": {"status": "PASS-BAND", "wallSeconds": 4_450},
            },
            "confirm": {"requiredSeconds": 120, "observedSeconds": 120, "regressions": 0},
            "result": "GAMEEND-PASS",
        }

        def check(required=True):
            buffer = BytesIO()
            with ZipFile(buffer, "w") as archive:
                archive.writestr("summary.json", json.dumps(summary))
            raw = buffer.getvalue()
            return proves_result(raw, "sha256:" + sha256(raw).hexdigest(), 3, SOURCE, "web", "wasm",
                                 require_pass=required)

        self.assertTrue(check())
        summary["timing"]["gameEndWallSeconds"] = 10_801
        self.assertFalse(check())
        summary["result"] = "PACING-FAIL"
        self.assertFalse(check())
        self.assertTrue(check(required=False))
