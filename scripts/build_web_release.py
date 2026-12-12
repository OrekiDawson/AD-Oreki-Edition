"""从精确 Git 提交构建可部署的 Web 静态产物。"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile

from check_mod_version import ROOT, verify_mod_version
from check_pages_staging import validate_site
from font_assets import NATIVE_STYLESHEET, stage_fonts
from prepare_tauri_assets import ASSETS, BUILD_PROFILE, WASM_HEADER, WASM_NAME, build_shared_wasm


def build_release_wasm(sha: str) -> tuple[str, bytes]:
    inputs = ("crates/oreki-core", "VERSION", "src-tauri/Cargo.toml", "src-tauri/Cargo.lock",
              "src-tauri/tauri.conf.json")
    with tempfile.TemporaryDirectory(prefix="oreki-wasm-source-") as temporary:
        workspace = Path(temporary).resolve()
        source = workspace / "source"
        source.mkdir()
        for parent in source.parents:
            for filename in ("config", "config.toml"):
                config = parent / ".cargo" / filename
                if config.exists() or config.is_symlink():
                    raise ValueError(f"临时目录继承了外部 Cargo 配置，请使用独立的临时目录：{config}")
        archive = workspace / "source.tar"
        with archive.open("wb") as output:
            subprocess.run(["git", "archive", sha, "--", *inputs], cwd=ROOT, stdout=output, check=True)
        with tarfile.open(archive) as source_tree:
            if any(not (entry.isdir() or entry.isfile()) for entry in source_tree.getmembers()):
                raise ValueError("WASM 构建输入必须是 Git 提交中的普通文件或目录")
            source_tree.extractall(source, filter="data")

        cargo_env = {
            key: value for key, value in os.environ.items()
            if not key.startswith(("CARGO_", "RUSTC")) and key not in {"RUSTFLAGS", "RUSTDOCFLAGS"}
        }
        # 当前共享核心无外部依赖，发布构建无需读取工作树或用户的 Cargo 配置与缓存。
        cargo_env["CARGO_HOME"] = str(workspace / "cargo-home")
        return verify_mod_version(source), build_shared_wasm(source, cargo_env=cargo_env).read_bytes()


def build(destination: Path, run_id: str, run_attempt: str) -> None:
    if destination.exists() or destination.is_symlink():
        raise ValueError("Web 产物的目标目录必须尚未存在")
    sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    subprocess.run(["git", "diff", "--exit-code", sha, "--", "scripts/build_web_release.py",
                    "scripts/check_mod_version.py", "scripts/check_pages_staging.py",
                    "scripts/prepare_tauri_assets.py", "scripts/font_assets.py"], cwd=ROOT, check=True)
    version, wasm = build_release_wasm(sha)
    if not wasm.startswith(WASM_HEADER):
        raise ValueError("共享核心 WASM 文件头无效")

    destination = destination.resolve()
    with tempfile.TemporaryDirectory(prefix="oreki-web-", dir=destination.parent) as temporary:
        stage = Path(temporary) / "site"
        stage.mkdir()
        archive = Path(temporary) / "assets.tar"
        with archive.open("wb") as output:
            subprocess.run(["git", "archive", sha, "--", *ASSETS, ".nojekyll"],
                           cwd=ROOT, stdout=output, check=True)
        with tarfile.open(archive) as asset_tree:
            for entry in asset_tree.getmembers():
                name = Path(entry.name)
                if name.as_posix() == NATIVE_STYLESHEET.as_posix() or (
                    "misans" in name.name.casefold() and name.suffix.lower() in {".otf", ".ttf", ".woff", ".woff2", ".zip"}
                ):
                    raise ValueError(f"公开 Web 产物不能包含原生 MiSans 资源：{entry.name}")
                if not (entry.isdir() or entry.isfile()) or any(
                    part.startswith(".") and part != ".nojekyll" for part in name.parts
                ) or name.suffix.lower() in {".jks", ".keystore", ".key", ".p12", ".pfx", ".pem", ".log", ".apk"}:
                    raise ValueError(f"Web 产物包含不适用的文件：{entry.name}")
            asset_tree.extractall(stage, filter="data")

        stage_fonts(stage)
        wasm_file = stage / "public" / WASM_NAME
        with wasm_file.open("xb") as output:
            output.write(wasm)
        (stage / BUILD_PROFILE).write_bytes(b'export const DEFAULT_HOSTING_CLOCK = "wasm";\n')
        (stage / "CNAME").write_bytes(b"oreki.net\n")
        (stage / "release.json").write_text(json.dumps({
            "version": version,
            "source_sha": sha,
            "build_run_id": run_id,
            "build_run_attempt": run_attempt,
            "wasm_sha256": hashlib.sha256(wasm).hexdigest(),
        }, indent=2) + "\n", encoding="utf-8", newline="\n")
        if errors := validate_site(stage):
            raise ValueError("\n".join(errors))
        stage.rename(destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--run-id", default="local")
    parser.add_argument("--run-attempt", default="local")
    arguments = parser.parse_args()
    build(arguments.destination, arguments.run_id, arguments.run_attempt)
