#!/usr/bin/env python3
"""收集通过 Android SDK 工具核验的 Debug APK，禁止用作生产发行。"""

import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
from zipfile import ZipFile

from check_mod_version import ROOT, verify_mod_version


EXPECTED_APPLICATION = "net.oreki.antimatterdimensions.debug"
EXPECTED_ABIS = {"arm64-v8a", "x86_64"}
MIN_SDK = 32
# 来自归档 Android 预发布 32e5553f 的 APK 清单。正式发行仍须对照所有渠道的已用版本码。
LAST_VERIFIED_LEGACY_VERSION_CODE = 30_210_003
MAX_ANDROID_VERSION_CODE = 2_100_000_000
LIBRARY = "liboreki_client_lib.so"


def command(*arguments: str) -> str:
    return subprocess.check_output(arguments, cwd=ROOT, text=True, encoding="utf-8").strip()


def configured_android_version_code(root: Path) -> int:
    config = json.loads((root / "src-tauri/tauri.conf.json").read_text(encoding="utf-8"))
    android = config["bundle"]["android"]
    version_code = android.get("versionCode")
    if android.get("autoIncrementVersionCode", False) is not False:
        raise ValueError("Android versionCode 必须由版本控制中的固定值生成")
    if type(version_code) is not int or not LAST_VERIFIED_LEGACY_VERSION_CODE < version_code <= MAX_ANDROID_VERSION_CODE:
        raise ValueError("Android versionCode 必须显式配置并高于已验旧包版本码")
    return version_code


def apk_metadata(apk: Path, apkanalyzer: str, apksigner: str, version: str, expected_version_code: int) -> dict:
    def manifest(field: str) -> str:
        return command(apkanalyzer, "manifest", field, str(apk))

    application_id = manifest("application-id")
    if application_id != EXPECTED_APPLICATION or manifest("debuggable") != "true":
        raise ValueError("候选不是隔离包名下的 Android Debug APK")
    if manifest("min-sdk") != str(MIN_SDK) or manifest("version-name") != version:
        raise ValueError("APK 最低 API 或版本与候选契约不一致")
    version_code = manifest("version-code")
    if version_code != str(expected_version_code):
        raise ValueError("APK versionCode 与 Tauri 配置不一致")

    with ZipFile(apk) as archive:
        native_libraries = [entry for entry in archive.infolist() if not entry.is_dir()
                            and re.fullmatch(r"lib/[^/]+/[^/]+\.so", entry.filename)]
        actual_abis = {entry.filename.split("/")[1] for entry in native_libraries}
        if actual_abis != EXPECTED_ABIS:
            raise ValueError(f"APK 内 ABI 不符合双 64 位契约：{sorted(actual_abis)}")
        for abi in sorted(EXPECTED_ABIS):
            entries = [entry for entry in native_libraries if entry.filename == f"lib/{abi}/{LIBRARY}"]
            if len(entries) != 1 or entries[0].file_size == 0:
                raise ValueError(f"APK 缺少唯一的 {abi} 客户端库")

    command(apksigner, "verify", "--min-sdk-version", str(MIN_SDK), str(apk))
    return {
        "application_id": application_id, "mod_version": version,
        "version_code": int(version_code), "min_sdk": MIN_SDK, "abis": sorted(actual_abis),
        "production_signing": "NOT RUN", "install_acceptance": "NOT RUN",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk", type=Path)
    parser.add_argument("--apkanalyzer", required=True)
    parser.add_argument("--apksigner", required=True)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    apk = args.apk.resolve(strict=True)
    source = command("git", "rev-parse", "HEAD")
    if not re.fullmatch(r"[a-f0-9]{40}", source):
        raise ValueError("无法绑定候选源码 SHA")
    command("git", "diff", "--quiet", "HEAD", "--")
    version = verify_mod_version(ROOT)
    metadata = apk_metadata(apk, args.apkanalyzer, args.apksigner, version, configured_android_version_code(ROOT))
    args.output.mkdir(exist_ok=False)
    packaged = args.output / "oreki-android-debug.apk"
    shutil.copyfile(apk, packaged)
    with packaged.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    metadata.update(source_sha=source, apk=packaged.name, bytes=packaged.stat().st_size, sha256=digest)
    (args.output / "manifest.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
