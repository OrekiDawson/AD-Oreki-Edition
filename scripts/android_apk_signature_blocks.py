"""检查 Android APK 签名块结构，密码学验签由官方 apksig 完成。"""

import re
import struct
import zipfile
from pathlib import Path

V2_ID = 0x7109871A
V3_ID = 0xF05368C0
V31_ID = 0x1B93AD61
MAGIC = b"APK Sig Block 42"


def signing_block_ids(apk: Path) -> set[int]:
    """读取 ZIP 中央目录前的实际 APK Signing Block；拒绝损坏结构。"""
    try:
        with zipfile.ZipFile(apk) as archive:
            for name in archive.namelist():
                if re.fullmatch(r"META-INF/(?:[^/]+\.(?:SF|RSA|DSA|EC)|SIG-[^/]+)", name, re.I):
                    raise ValueError("存在 V1 JAR 签名文件")
            central = archive.start_dir
        with apk.open("rb") as stream:
            if central < 32:
                raise ValueError("缺少 APK Signing Block")
            stream.seek(central - 24)
            footer = stream.read(24)
            if len(footer) != 24 or footer[8:] != MAGIC:
                raise ValueError("缺少 APK Signing Block magic")
            size = struct.unpack_from("<Q", footer)[0]
            if size < 24 or size + 8 > central:
                raise ValueError("APK Signing Block 长度非法")
            start = central - size - 8
            stream.seek(start)
            if struct.unpack("<Q", stream.read(8))[0] != size:
                raise ValueError("APK Signing Block 首尾长度不一致")
            end = central - 24
            ids = set()
            while stream.tell() < end:
                if end - stream.tell() < 12:
                    raise ValueError("APK Signing Block 条目截断")
                length, block_id = struct.unpack("<QI", stream.read(12))
                if length < 4 or length - 4 > end - stream.tell() or block_id in ids:
                    raise ValueError("APK Signing Block 条目长度非法或 ID 重复")
                ids.add(block_id)
                stream.seek(length - 4, 1)
            if stream.tell() != end:
                raise ValueError("APK Signing Block 条目边界错误")
            return ids
    except (zipfile.BadZipFile, struct.error) as exc:
        raise ValueError("APK 签名结构损坏") from exc
