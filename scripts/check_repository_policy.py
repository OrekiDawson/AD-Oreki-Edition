#!/usr/bin/env python3
"""Guard new tracked content without failing solely on historical repository debt.

This check is intentionally narrow: it detects explicit private key/token
markers, sensitive file additions, CRLF in changed textual files, and (Android)
new Java/Smali payload files. It cannot prove a code change is safe or honest.
"""
from __future__ import annotations

import argparse
from collections import Counter
from contextlib import contextmanager
from pathlib import Path
import re
import subprocess

TEXT_SUFFIXES = {
    ".kt", ".java", ".smali", ".py", ".js", ".mjs", ".cjs", ".ts", ".tsx",
    ".json", ".md", ".txt", ".yml", ".yaml", ".xml", ".html", ".css",
    ".sh", ".gradle", ".kts", ".properties", ".toml", ".svg",
}
BLOCKED_NEW_NAMES = {
    "id_rsa", "id_ed25519", "id_ecdsa", "id_dsa", ".env",
    "credentials.json", "service-account.json",
}
BLOCKED_NEW_SUFFIXES = {".jks", ".keystore", ".p12", ".pfx", ".key"}
SECRET_MARKERS = re.compile(
    rb"github_pat_[A-Za-z0-9_]{20,}"
    rb"|gh[pousr]_[A-Za-z0-9]{20,}"
    rb"|sk-proj-[A-Za-z0-9_-]{20,}"
    rb"|AKIA[A-Z0-9]{16}"
)
PEM_BOUNDARY = re.compile(rb"-----(BEGIN|END) ((?:[A-Z0-9 ]+ )?PRIVATE KEY)-----")
SHA = re.compile(r"[0-9a-f]{40}\Z")


def git(*args: str) -> bytes:
    result = subprocess.run(["git", *args], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode:
        raise RuntimeError("Git comparison failed: " + result.stderr.decode("utf-8", "replace").strip())
    return result.stdout


def changed_paths(base: str, filter_name: str) -> set[str]:
    raw = git("diff", "--no-ext-diff", "--find-renames", "--find-copies", "--name-only", "-z",
              f"--diff-filter={filter_name}",
              base, "HEAD", "--")
    return {name.decode("utf-8") for name in raw.split(b"\0") if name}


def tree_blobs(ref: str) -> dict[str, bytes]:
    result = {}
    for entry in git("ls-tree", "-rz", ref).split(b"\0"):
        if not entry:
            continue
        metadata, path = entry.split(b"\t", 1)
        _, kind, object_id = metadata.split(b" ")
        if kind == b"blob":
            result[path.decode("utf-8")] = object_id
    return result


@contextmanager
def read_blobs():
    with subprocess.Popen(["git", "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE) as process:
        def read(object_id: bytes) -> bytes:
            process.stdin.write(object_id + b"\n")
            process.stdin.flush()
            header = process.stdout.readline().split()
            if len(header) != 3 or header[:2] != [object_id, b"blob"]:
                raise RuntimeError("Git did not return the expected tracked blob")
            size = int(header[2])
            blob = process.stdout.read(size)
            if len(blob) != size or process.stdout.read(1) != b"\n":
                raise RuntimeError("Git returned an incomplete tracked blob")
            return blob

        yield read


def credential_markers(blob: bytes) -> Counter[bytes]:
    markers = Counter(SECRET_MARKERS.findall(blob))
    opening = None
    for boundary in PEM_BOUNDARY.finditer(blob):
        if boundary[1] == b"BEGIN":
            if opening is not None:
                markers[opening[0]] += 1
            opening = boundary
        elif opening is not None and boundary[2] == opening[2]:
            markers[blob[opening.start():boundary.end()]] += 1
            opening = None
    if opening is not None:
        markers[opening[0]] += 1
    return markers


def inspect(path: str, blob: bytes, previous: bytes, is_new: bool, policy: str) -> list[str]:
    issues = []
    name = Path(path).name.lower()
    suffix = Path(path).suffix.lower()
    if is_new and (name in BLOCKED_NEW_NAMES or suffix in BLOCKED_NEW_SUFFIXES
                   or (name.startswith(".env.") and not name.endswith((".example", ".sample", ".template")))):
        issues.append("sensitive credential/key filename added")
    if policy == "android" and is_new and path.startswith("scripts/payload/") and suffix in {".java", ".smali"}:
        issues.append("new Android Java/Smali payload prohibited; Kotlin business only")
    if suffix in TEXT_SUFFIXES and b"\r" in blob:
        issues.append("modified text contains CR instead of LF-only lines")
    # Compare tracked bytes independently of Git's text/binary classification.
    # Preserve the existing allowance for unchanged markers in modified text.
    markers = credential_markers(blob)
    if markers and (is_new or b"\x00" in blob or markers - credential_markers(previous)):
        issues.append("new or binary content contains a private-key or credential-shaped marker")
    return issues


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True, help="Trusted full 40-digit Git base commit")
    parser.add_argument("--policy", required=True, choices=["android", "web", "private", "pages"])
    args = parser.parse_args()
    if not SHA.fullmatch(args.base):
        parser.error("--base must be an exact 40-character lowercase SHA")
    # Fail closed if a caller supplied an unresolved/stale comparison base.
    git("cat-file", "-e", f"{args.base}^{{commit}}")
    current = changed_paths(args.base, "ACMR")
    # Treat a rename/copy to a credential filename like creating that filename.
    # An unchanged blob is still dangerous when made visible at config/.env.
    added_paths = changed_paths(args.base, "ACR")
    failures = []
    current_blobs = tree_blobs("HEAD")
    previous_blobs = tree_blobs(args.base)
    with read_blobs() as read:
        for path in sorted(current):
            if path not in current_blobs:
                raise RuntimeError(f"Changed path does not refer to a tracked blob: {path}")
            blob = read(current_blobs[path])
            is_new = path in added_paths
            previous_id = previous_blobs.get(path)
            previous = (
                read(previous_id)
                if previous_id and not is_new and b"\x00" not in blob
                and (b"PRIVATE KEY-----" in blob or SECRET_MARKERS.search(blob))
                else b""
            )
            for issue in inspect(path, blob, previous, is_new, args.policy):
                failures.append((path, issue))
    if failures:
        for path, issue in failures:
            print(f"FAIL: {path}: {issue}")
        print(f"FAIL: {len(failures)} newly introduced repository policy violation(s)")
        return 1
    print(f"PASS: {len(current)} changed files checked; no new credential/LF/"
          f"{args.policy} source-format violations")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
