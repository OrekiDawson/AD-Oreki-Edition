"""Verify the WASM bytes in the immutable Actions artifact selected for Pages."""

import argparse
from hashlib import file_digest, sha256
from pathlib import Path, PurePosixPath
import tarfile
from zipfile import ZipFile


ARCHIVE_NAME = "oreki-site.tar.gz"
WASM_PATH = PurePosixPath("public/oreki-core.wasm")
MAX_WASM_BYTES = 16 * 1024 * 1024


def read_wasm_digest(artifact: Path, artifact_digest: str) -> str:
    with artifact.open("rb") as source:
        if "sha256:" + file_digest(source, "sha256").hexdigest() != artifact_digest:
            raise ValueError("静态制品与 GitHub 记录的摘要不同")
    with ZipFile(artifact) as package:
        if package.namelist() != [ARCHIVE_NAME]:
            raise ValueError("静态制品外层必须包含唯一站点归档")
        with package.open(ARCHIVE_NAME) as archive, tarfile.open(fileobj=archive, mode="r|gz") as site:
            wasm_digest = None
            for member in site:
                path = PurePosixPath(member.name)
                if path.is_absolute() or ".." in path.parts:
                    raise ValueError("静态站点归档包含越界路径")
                if path != WASM_PATH:
                    continue
                if wasm_digest is not None or not member.isfile() or not 8 <= member.size <= MAX_WASM_BYTES:
                    raise ValueError("静态站点的 WASM 条目无效或重复")
                wasm = site.extractfile(member).read()
                if not wasm.startswith(b"\x00asm\x01\x00\x00\x00"):
                    raise ValueError("静态站点的 WASM 文件头无效")
                wasm_digest = sha256(wasm).hexdigest()
            if wasm_digest is None:
                raise ValueError("静态站点缺少 WASM")
            return wasm_digest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("artifact", type=Path)
    parser.add_argument("artifact_digest")
    args = parser.parse_args()
    print(read_wasm_digest(args.artifact, args.artifact_digest))
