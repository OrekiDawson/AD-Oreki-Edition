import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile


with patch.object(sys, "path", [str(Path(__file__).resolve().parents[1]), *sys.path]):
    from verify_android_candidate import apk_metadata, configured_android_version_code


class AndroidCandidateTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.apk = Path(folder.name) / "fixture.apk"
        self.fields = {
            "application-id": "net.oreki.antimatterdimensions.debug", "debuggable": "true",
            "min-sdk": "32", "version-name": "0.1.0-rc.1", "version-code": "30210004",
        }
        self.signed = False

    def fake_command(self, tool, action, query, *values):
        if tool == "apkanalyzer" and action == "manifest" and values == (str(self.apk),):
            return self.fields[query]
        if (tool, action, query, *values) == ("apksigner", "verify", "--min-sdk-version", "32", str(self.apk)):
            self.signed = True
            return ""
        raise AssertionError("unexpected Android SDK invocation")

    def build_fixture(self, libraries=None):
        if libraries is None:
            libraries = ["lib/arm64-v8a/liboreki_client_lib.so", "lib/x86_64/liboreki_client_lib.so"]
        with ZipFile(self.apk, "w") as archive:
            for file in libraries:
                archive.writestr(file, b"library fixture")

    def verify(self):
        with patch("verify_android_candidate.command", self.fake_command):
            return apk_metadata(self.apk, "apkanalyzer", "apksigner", "0.1.0-rc.1", 30_210_004)

    def test_debug_candidate_keeps_install_and_production_signing_unverified(self):
        self.build_fixture()
        result = self.verify()
        self.assertEqual(result["abis"], ["arm64-v8a", "x86_64"])
        self.assertEqual(result["install_acceptance"], "NOT RUN")
        self.assertEqual(result["production_signing"], "NOT RUN")
        self.assertTrue(self.signed)

    def test_rejects_wrong_package_metadata_before_verifying_signature(self):
        self.build_fixture()
        for key, value in (("application-id", "net.oreki.antimatterdimensions"), ("debuggable", "false"),
                           ("min-sdk", "24"), ("version-name", "0.1.0"), ("version-code", "1000")):
            with self.subTest(key=key):
                with patch.dict(self.fields, {key: value}), self.assertRaises(ValueError):
                    self.verify()
        self.assertFalse(self.signed)

    def test_rejects_missing_client_library_and_32_bit_payload(self):
        for paths in (["lib/arm64-v8a/liboreki_client_lib.so", "lib/x86_64/libother.so"],
                      ["lib/arm64-v8a/liboreki_client_lib.so", "lib/x86_64/liboreki_client_lib.so",
                       "lib/armeabi-v7a/liboreki_client_lib.so"]):
            with self.subTest(paths=paths):
                self.build_fixture(paths)
                with self.assertRaises(ValueError):
                    self.verify()
        self.assertFalse(self.signed)

    def test_version_code_requires_explicit_value_above_verified_legacy_release(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            config = root / "src-tauri/tauri.conf.json"
            config.parent.mkdir()
            for value, auto_increment in ((None, False), (30_210_003, False), ("30210004", False),
                                          (2_100_000_001, False), (30_210_004, True), (30_210_004, False)):
                with self.subTest(value=value, auto_increment=auto_increment):
                    android = {"versionCode": value, "autoIncrementVersionCode": auto_increment}
                    config.write_text(json.dumps({"bundle": {"android": android}}), encoding="utf-8")
                    if value == 30_210_004 and not auto_increment:
                        self.assertEqual(configured_android_version_code(root), value)
                    else:
                        with self.assertRaises(ValueError):
                            configured_android_version_code(root)

    def test_failed_apk_signature_verification_blocks_candidate(self):
        self.build_fixture()

        def signature_failure(tool, *arguments):
            if tool == "apksigner":
                raise subprocess.CalledProcessError(1, [tool, *arguments])
            return self.fake_command(tool, *arguments)

        with patch("verify_android_candidate.command", signature_failure):
            with self.assertRaises(subprocess.CalledProcessError):
                apk_metadata(self.apk, "apkanalyzer", "apksigner", "0.1.0-rc.1", 30_210_004)
