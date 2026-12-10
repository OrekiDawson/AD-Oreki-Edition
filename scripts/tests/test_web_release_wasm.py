"""Regression coverage for the release artifact and its tested WASM identity."""

from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import sys
import tarfile
from tempfile import TemporaryDirectory
from unittest import TestCase
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from find_long_run_result import proves_result
from verify_web_static_wasm import ARCHIVE_NAME, read_wasm_digest


class WebReleaseWasmTests(TestCase):
    wasm = b"\x00asm\x01\x00\x00\x00"
    wasm_digest = sha256(wasm).hexdigest()
    source = "a" * 40

    def test_release_checks_the_archived_bytes_and_refuses_duplicate_wasm(self):
        def write_artifact(path, names):
            tar_bytes = BytesIO()
            with tarfile.open(fileobj=tar_bytes, mode="w:gz") as site:
                for name in names:
                    entry = tarfile.TarInfo(name)
                    entry.size = len(self.wasm)
                    site.addfile(entry, BytesIO(self.wasm))
            with ZipFile(path, "w") as package:
                package.writestr(ARCHIVE_NAME, tar_bytes.getvalue())
            return "sha256:" + sha256(path.read_bytes()).hexdigest()

        with TemporaryDirectory() as directory:
            path = Path(directory) / "release.zip"
            digest = write_artifact(path, ["./public/oreki-core.wasm"])
            self.assertEqual(read_wasm_digest(path, digest), self.wasm_digest)
            with self.assertRaisesRegex(ValueError, "摘要不同"):
                read_wasm_digest(path, "sha256:" + "0" * 64)
            digest = write_artifact(path, ["./public/oreki-core.wasm", "public/oreki-core.wasm"])
            with self.assertRaisesRegex(ValueError, "无效或重复"):
                read_wasm_digest(path, digest)

    def test_only_the_tested_binary_and_passing_fresh_run_satisfy_release(self):
        summary = {
            "source": {"sha": self.source, "dirtyTracked": ""},
            "environment": {"actionsRunId": "7", "platform": "web"},
            "runConfiguration": {"hostingBackend": "wasm", "wasmSha256": self.wasm_digest},
            "freshness": {"verified": True},
            "timing": {"endIso": "now", "maxWallSeconds": 10_800, "gameEndWallSeconds": 10_799},
            "result": "GAMEEND-PASS",
            "gates": {
                "pacing": "NOT RUN", "endgame": "PASS", "postEndgame": "NOT RUN",
                "firstReality": {"status": "PASS-BAND", "wallSeconds": 4_450},
            },
            "confirm": {"requiredSeconds": 120, "observedSeconds": 120, "regressions": 0},
        }

        def verify(expected_digest=self.wasm_digest, run_id=7):
            zipped = BytesIO()
            with ZipFile(zipped, "w") as package:
                package.writestr("summary.json", json.dumps(summary))
            data = zipped.getvalue()
            return proves_result(data, "sha256:" + sha256(data).hexdigest(), run_id,
                                 self.source, "web", "wasm", require_pass=True, wasm_sha256=expected_digest)

        self.assertTrue(verify())
        self.assertFalse(verify("0" * 64))
        self.assertFalse(verify(run_id=8))
        summary["confirm"]["observedSeconds"] = 119
        self.assertFalse(verify())
        summary["confirm"]["observedSeconds"] = 120
        summary["gates"]["firstReality"]["wallSeconds"] = 4_199
        self.assertFalse(verify())
        summary["gates"]["firstReality"]["wallSeconds"] = 4_450
        summary["gates"]["postEndgame"] = "FAIL"
        self.assertFalse(verify())
        summary["gates"]["postEndgame"] = "NOT RUN"
        summary["timing"]["gameEndWallSeconds"] = 10_801
        self.assertFalse(verify())
        summary["timing"]["gameEndWallSeconds"] = 10_799
        summary["result"] = "PACING-FAIL"
        self.assertFalse(verify())
