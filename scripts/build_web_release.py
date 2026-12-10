"""从精确 Git 提交构建可部署的 Web 静态产物。"""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile

from check_mod_version import ROOT, verify_mod_version
from check_pages_staging import validate_site
from font_assets import NATIVE_STYLESHEET, stage_fonts
from prepare_tauri_assets import ASSETS, BUILD_PROFILE, WASM_HEADER, WASM_NAME, build_shared_wasm


def build(destination: Path, run_id: str, run_attempt: str) -> None:
    if destination.exists() or destination.is_symlink():
        raise ValueError("Web 产物的目标目录必须尚未存在")
    sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    # Cargo 构建读取当前工作树。确保证据对应的 Rust 输入与 Git 提交一致。
    subprocess.run(["git", "diff", "--exit-code", "HEAD", "--", "crates/oreki-core",
                    "VERSION", "src-tauri/Cargo.toml", "src-tauri/Cargo.lock",
                    "src-tauri/tauri.conf.json"], cwd=ROOT, check=True)
    version = verify_mod_version(ROOT)
    wasm = build_shared_wasm().read_bytes()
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
