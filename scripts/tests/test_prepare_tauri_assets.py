import importlib.util
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from os import environ
from pathlib import Path
import subprocess
import sys
import tempfile
from threading import Event, Thread
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / "prepare_tauri_assets.py"
spec = importlib.util.spec_from_file_location("prepare_tauri_assets", SCRIPT)
assets = importlib.util.module_from_spec(spec)
sys.path.insert(0, str(SCRIPT.parent))
try:
    spec.loader.exec_module(assets)
    import font_assets
finally:
    sys.path.remove(str(SCRIPT.parent))


class FontDownloadTest(unittest.TestCase):
    def test_concurrent_windows_cache_publication_reuses_the_verified_entry(self):
        payload = b"verified font"
        with tempfile.TemporaryDirectory() as directory:
            cache = Path(directory)
            expected = cache / "font.bin"

            def competing_publication(source, target):
                self.assertEqual(target, expected)
                expected.write_bytes(payload)
                raise PermissionError("another build has the entry open")

            with (patch.object(font_assets, "download", side_effect=lambda dest, *_: dest.write_bytes(payload)) as get,
                  patch.object(Path, "replace", autospec=True, side_effect=competing_publication)):
                cached = font_assets.cached_file(cache, expected.name, "https://example.invalid/font",
                                                sha256(payload).hexdigest(), len(payload))
            self.assertEqual(cached.read_bytes(), payload)
            self.assertEqual(list(cache.iterdir()), [expected])
            self.assertEqual(get.call_count, 1)

    def test_unannounced_overflow_is_rejected_before_writing_it(self):
        response = BytesIO(b"too long")
        response.headers = {}
        with tempfile.TemporaryDirectory() as directory, patch.object(font_assets, "urlopen", return_value=response):
            output = Path(directory) / "font.part"
            with self.assertRaisesRegex(ValueError, "超过锁定长度"):
                font_assets.transfer(output, "https://example.invalid/font", 3, 300)
            self.assertEqual(output.stat().st_size, 0)

    def test_successive_reads_cannot_continue_past_the_deadline(self):
        response = BytesIO(b"abc")
        response.headers = {"Content-Length": "3"}
        with (tempfile.TemporaryDirectory() as directory, patch.object(font_assets, "urlopen", return_value=response),
              patch.object(font_assets, "monotonic", side_effect=[0, 1, font_assets.MAX_DOWNLOAD_SECONDS + 1])):
            output = Path(directory) / "font.part"
            with self.assertRaises(TimeoutError):
                font_assets.transfer(output, "https://example.invalid/font", 3, 300)
            self.assertEqual(output.stat().st_size, 0)

    def test_large_archive_allows_progress_at_five_megabits_per_second(self):
        with patch.object(font_assets.subprocess, "run") as launch:
            font_assets.download(Path("font.part"), "https://example.invalid/font", 227_880_072)
            self.assertGreater(launch.call_args.kwargs["timeout"], 365)

    def test_web_noto_font_allows_one_megabit_per_second(self):
        size = font_assets.OPEN_FILES["NotoSansCJKsc-Regular.otf"][2]
        response = BytesIO(b"a" * size)
        response.headers = {"Content-Length": str(size)}
        times = [0] + [131 + tick / 256 for tick in range(256)]
        with (tempfile.TemporaryDirectory() as directory, patch.object(font_assets, "urlopen", return_value=response),
              patch.object(font_assets, "monotonic", side_effect=times),
              patch.object(font_assets.subprocess, "run") as launch):
            output = Path(directory) / "font.part"
            font_assets.download(output, "https://example.invalid/font", size)
            font_assets.transfer(output, "https://example.invalid/font", size, launch.call_args.kwargs["timeout"])
            self.assertEqual(output.stat().st_size, size)

    def test_total_timeout_terminates_a_blocking_transfer(self):
        streaming = Event()
        release = Event()

        class PendingResponse(BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(200)
                self.send_header("Content-Length", "3")
                self.end_headers()
                self.wfile.write(b"a")
                self.wfile.flush()
                streaming.set()
                release.wait(5)

            def log_message(self, *_):
                pass

        with tempfile.TemporaryDirectory() as directory, ThreadingHTTPServer(("127.0.0.1", 0), PendingResponse) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                bypass = ",".join(filter(None, (environ.get("no_proxy") or environ.get("NO_PROXY"), "127.0.0.1")))
                with (patch.object(font_assets, "MAX_DOWNLOAD_SECONDS", 1.5),
                      patch.dict(environ, {"no_proxy": bypass, "NO_PROXY": bypass})):
                    with self.assertRaisesRegex(TimeoutError, "整次尝试时限"):
                        font_assets.download(Path(directory) / "font.part", f"http://127.0.0.1:{server.server_port}", 3)
                self.assertTrue(streaming.is_set())
            finally:
                release.set()
                server.shutdown()
                thread.join()

    def test_legacy_io_encoding_keeps_the_real_transfer_failure_retryable(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "字体.bin"
            source.write_bytes(b"too long")
            cache = Path(directory) / "cache"
            with (patch.dict(environ, {"PYTHONIOENCODING": "cp936", "OREKI_FONT_OFFLINE": "0"}),
                  patch.object(font_assets, "sleep") as wait):
                with self.assertRaisesRegex(RuntimeError, "字体资源声明的长度与锁定值不符"):
                    font_assets.cached_file(cache, "font.bin", source.as_uri(), sha256(b"a").hexdigest(), 1)
            self.assertEqual(wait.call_count, 2)
            self.assertEqual(list(cache.iterdir()), [])

    def test_corrupt_locked_entry_reuses_download_until_publication_recovers(self):
        payload = b"verified font"
        with tempfile.TemporaryDirectory() as directory:
            cache = Path(directory)
            expected = cache / "font.bin"
            expected.write_bytes(b"corrupt")
            replace = Path.replace
            attempts = 0

            def release_after_two_attempts(source, target):
                nonlocal attempts
                attempts += 1
                if attempts < 3:
                    raise PermissionError("cache entry open")
                return replace(source, target)

            with (patch.object(font_assets, "download", side_effect=lambda dest, *_: dest.write_bytes(payload)) as get,
                  patch.object(font_assets, "sleep"),
                  patch.object(Path, "replace", autospec=True, side_effect=release_after_two_attempts)):
                cached = font_assets.cached_file(cache, expected.name, "https://example.invalid/font",
                                                sha256(payload).hexdigest(), len(payload))
            self.assertEqual(cached.read_bytes(), payload)
            self.assertEqual(get.call_count, 1)
            self.assertEqual(attempts, 3)


class PrepareTauriAssetsTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.output = self.root / ".tauri-assets"
        self.wasm = self.root / "core.wasm"
        self.wasm.write_bytes(assets.WASM_HEADER)
        self.root_patch = patch.object(assets, "ROOT", self.root)
        self.output_patch = patch.object(assets, "DESTINATION", self.output)
        self.root_patch.start()
        self.output_patch.start()
        self.addCleanup(self.root_patch.stop)
        self.addCleanup(self.output_patch.stop)
        stage_font_assets = patch.object(assets, "stage_fonts")
        self.stage_fonts = stage_font_assets.start()
        self.addCleanup(stage_font_assets.stop)
        for name in assets.ASSETS:
            path = self.root / name
            if name in ("src", "modules", "public"):
                path.mkdir()
                (path / "asset.txt").write_text(name, encoding="utf-8")
            else:
                path.write_text(name, encoding="utf-8")
        self.web_profile = self.root / assets.BUILD_PROFILE
        self.web_profile.write_bytes(b'export const DEFAULT_HOSTING_CLOCK = "javascript";\n')
        self.checkpoint = self.root / assets.CHECKPOINT_MODULE
        self.checkpoint.parent.mkdir(parents=True)
        self.checkpoint.write_bytes(b'export function installClientCheckpoint() {}\n')

    def test_replaces_only_generated_directory_and_excludes_other_files(self):
        (self.root / "private.txt").write_text("private", encoding="utf-8")
        assets.prepare(self.wasm)
        (self.output / "stale.txt").write_text("old", encoding="utf-8")
        assets.prepare(self.wasm)
        self.assertFalse((self.output / "stale.txt").exists())
        self.assertFalse((self.output / "private.txt").exists())
        self.assertTrue(all(call.kwargs == {"native": True} for call in self.stage_fonts.call_args_list))
        self.assertEqual(self.stage_fonts.call_count, 2)
        self.assertEqual((self.output / "src" / "asset.txt").read_text(encoding="utf-8"), "src")
        self.assertEqual((self.output / "LICENSE").read_text(encoding="utf-8"), "LICENSE")
        self.assertEqual((self.output / "VERSION").read_bytes(), (self.root / "VERSION").read_bytes())
        self.assertEqual((self.output / "public" / assets.WASM_NAME).read_bytes(), assets.WASM_HEADER)
        self.assertIn(b'DEFAULT_HOSTING_CLOCK = "wasm"', (self.output / assets.BUILD_PROFILE).read_bytes())
        self.assertIn(b'installClientCheckpoint();', (self.output / assets.BUILD_PROFILE).read_bytes())
        self.assertEqual((self.output / assets.CHECKPOINT_MODULE).read_bytes(), self.checkpoint.read_bytes())
        self.assertEqual(self.web_profile.read_bytes(), b'export const DEFAULT_HOSTING_CLOCK = "javascript";\n')

    def test_missing_build_profile_preserves_existing_bundle(self):
        assets.prepare(self.wasm)
        self.web_profile.unlink()
        with self.assertRaisesRegex(RuntimeError, "Web 构建配置缺失"):
            assets.prepare(self.wasm)
        self.assertIn(b'DEFAULT_HOSTING_CLOCK = "wasm"', (self.output / assets.BUILD_PROFILE).read_bytes())

    def test_missing_checkpoint_module_preserves_previous_bundle(self):
        assets.prepare(self.wasm)
        self.checkpoint.unlink()
        with self.assertRaisesRegex(RuntimeError, "客户端检查点模块缺失"):
            assets.prepare(self.wasm)
        self.assertTrue((self.output / assets.CHECKPOINT_MODULE).is_file())

    def test_refuses_to_replace_unmarked_directory(self):
        self.output.mkdir()
        sentinel = self.output / "keep.txt"
        sentinel.write_text("keep", encoding="utf-8")
        with self.assertRaises(RuntimeError):
            assets.prepare(self.wasm)
        self.assertEqual(sentinel.read_text(encoding="utf-8"), "keep")

    def test_refuses_directory_with_an_unrecognized_marker(self):
        self.output.mkdir()
        (self.output / assets.MARKER).write_text("unrelated", encoding="utf-8")
        with self.assertRaises(RuntimeError):
            assets.prepare(self.wasm)
        self.assertEqual((self.output / assets.MARKER).read_text(encoding="utf-8"), "unrelated")

    def test_missing_input_leaves_previous_bundle_intact(self):
        assets.prepare(self.wasm)
        (self.root / "index.html").unlink()
        with self.assertRaises(FileNotFoundError):
            assets.prepare(self.wasm)
        self.assertEqual((self.output / "index.html").read_text(encoding="utf-8"), "index.html")

    def test_invalid_wasm_preserves_existing_bundle(self):
        assets.prepare(self.wasm)
        self.wasm.write_bytes(b"not wasm")
        with self.assertRaises(RuntimeError):
            assets.prepare(self.wasm)
        self.assertEqual((self.output / "public" / assets.WASM_NAME).read_bytes(), assets.WASM_HEADER)

    def test_failed_build_preserves_existing_bundle(self):
        assets.prepare(self.wasm)
        with patch.object(assets.subprocess, "run", side_effect=subprocess.CalledProcessError(1, "cargo")):
            with self.assertRaises(subprocess.CalledProcessError):
                assets.prepare(assets.build_shared_wasm())
        self.assertEqual((self.output / "public" / assets.WASM_NAME).read_bytes(), assets.WASM_HEADER)

    def test_public_name_collision_does_not_replace_existing_bundle(self):
        assets.prepare(self.wasm)
        (self.root / "public" / assets.WASM_NAME).write_bytes(b"user file")
        with self.assertRaises(RuntimeError):
            assets.prepare(self.wasm)
        self.assertEqual((self.root / "public" / assets.WASM_NAME).read_bytes(), b"user file")
        self.assertEqual((self.output / "public" / assets.WASM_NAME).read_bytes(), assets.WASM_HEADER)

    def test_failed_install_and_rollback_preserve_previous_bundle(self):
        assets.prepare(self.wasm)
        (self.output / "sentinel.txt").write_text("preserve", encoding="utf-8")
        rename = Path.rename

        def reject_install_and_rollback(path, destination):
            if path.name in ("assets", "previous"):
                raise OSError("simulated rename failure")
            return rename(path, destination)

        with patch.object(Path, "rename", new=reject_install_and_rollback):
            with self.assertRaisesRegex(RuntimeError, "旧资源保留在"):
                assets.prepare(self.wasm)
        candidates = list(self.root.glob(".tauri-stage-*/previous/sentinel.txt"))
        self.assertEqual(len(candidates), 1)
        self.assertEqual(candidates[0].read_text(encoding="utf-8"), "preserve")

    def test_failed_install_restores_previous_bundle(self):
        assets.prepare(self.wasm)
        (self.output / "sentinel.txt").write_text("preserve", encoding="utf-8")
        rename = Path.rename

        def reject_install(path, destination):
            if path.name == "assets":
                raise OSError("simulated install failure")
            return rename(path, destination)

        with patch.object(Path, "rename", new=reject_install):
            with self.assertRaises(OSError):
                assets.prepare(self.wasm)
        self.assertEqual((self.output / "sentinel.txt").read_text(encoding="utf-8"), "preserve")
        self.assertEqual(list(self.root.glob(".tauri-stage-*")), [])


if __name__ == "__main__":
    unittest.main()
