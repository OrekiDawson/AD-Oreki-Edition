#!/usr/bin/env python3
"""只读检查本机是否允许启动新的开发或重型任务。"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path


KIB = 1024
MIB = 1024 * KIB
GIB = 1024 * MIB

DEFAULT_LIMITS = {
    "min_mem_available_kib": 4 * GIB // KIB,
    "min_swap_free_kib": 1 * GIB // KIB,
    "max_memory_full_avg10": 10.0,
    "max_io_some_avg10": 30.0,
    "max_io_full_avg10": 10.0,
}

UNITS = (
    "twinny-4b0622468eb54bb4.service",
    "hermes-gateway.service",
    "dsh-web.service",
    "development.slice",
    "development-codex.slice",
)


def read_meminfo(path: Path) -> dict[str, int]:
    wanted = {
        "MemAvailable",
        "SwapTotal",
        "SwapFree",
        "Dirty",
        "Writeback",
    }
    values: dict[str, int] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        key, _, rest = line.partition(":")
        if key not in wanted:
            continue
        match = re.search(r"\d+", rest)
        if match:
            values[key] = int(match.group())
    missing = sorted(wanted - values.keys())
    if missing:
        raise ValueError(f"meminfo 缺少字段：{', '.join(missing)}")
    return values


def read_psi(path: Path) -> dict[str, float]:
    result: dict[str, float] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        fields = line.split()
        if not fields:
            continue
        kind = fields[0]
        values = dict(field.split("=", 1) for field in fields[1:])
        result[f"{kind}_avg10"] = float(values["avg10"])
    if "some_avg10" not in result or "full_avg10" not in result:
        raise ValueError(f"PSI 缺少 some/full：{path}")
    return result


def read_d_state(proc_root: Path) -> list[dict[str, object]]:
    processes: list[dict[str, object]] = []
    for stat_path in proc_root.glob("[0-9]*/stat"):
        try:
            line = stat_path.read_text(encoding="utf-8")
        except (FileNotFoundError, PermissionError, ProcessLookupError):
            continue
        close = line.rfind(")")
        if close < 0 or close + 3 >= len(line):
            continue
        state = line[close + 2]
        if state != "D":
            continue
        comm = line[line.find("(") + 1 : close]
        processes.append({"pid": int(stat_path.parent.name), "comm": comm})
    return sorted(processes, key=lambda item: int(item["pid"]))


def read_unit(unit: str) -> dict[str, str]:
    command = ["systemctl", "show", unit, "--no-pager"]
    if unit != "dsh-web.service":
        command.insert(2, "--user")
    props = (
        "ActiveState",
        "MemoryCurrent",
        "MemoryHigh",
        "MemoryMax",
        "MemorySwapMax",
        "Restart",
        "OOMPolicy",
    )
    command.extend(f"--property={prop}" for prop in props)
    result = subprocess.run(
        command,
        check=True,
        capture_output=True,
        text=True,
        timeout=5,
    )
    values: dict[str, str] = {}
    for line in result.stdout.splitlines():
        key, separator, value = line.partition("=")
        if separator:
            values[key] = value
    return values


def collect_snapshot() -> dict[str, object]:
    meminfo = read_meminfo(Path("/proc/meminfo"))
    memory = read_psi(Path("/proc/pressure/memory"))
    io = read_psi(Path("/proc/pressure/io"))
    cpu = read_psi(Path("/proc/pressure/cpu"))
    return {
        "meminfo": meminfo,
        "memory_psi": memory,
        "io_psi": io,
        "cpu_psi": cpu,
        "d_state": read_d_state(Path("/proc")),
        "units": {unit: read_unit(unit) for unit in UNITS},
    }


def evaluate(
    snapshot: dict[str, object],
    limits: dict[str, float] | None = None,
) -> list[str]:
    active_limits = DEFAULT_LIMITS | (limits or {})
    meminfo = snapshot["meminfo"]
    memory_psi = snapshot["memory_psi"]
    io_psi = snapshot["io_psi"]
    d_state = snapshot["d_state"]
    units = snapshot["units"]
    failures: list[str] = []

    if not isinstance(meminfo, dict) or not isinstance(memory_psi, dict):
        return ["快照字段类型错误"]
    if not isinstance(io_psi, dict) or not isinstance(d_state, list):
        return ["快照字段类型错误"]
    if not isinstance(units, dict):
        return ["快照字段类型错误"]

    if int(meminfo["MemAvailable"]) < int(active_limits["min_mem_available_kib"]):
        failures.append(
            f"MemAvailable {meminfo['MemAvailable']} KiB "
            f"< {int(active_limits['min_mem_available_kib'])} KiB"
        )
    if int(meminfo["SwapFree"]) < int(active_limits["min_swap_free_kib"]):
        failures.append(
            f"SwapFree {meminfo['SwapFree']} KiB "
            f"< {int(active_limits['min_swap_free_kib'])} KiB"
        )
    if float(memory_psi["full_avg10"]) > float(
        active_limits["max_memory_full_avg10"]
    ):
        failures.append(
            f"memory full avg10 {memory_psi['full_avg10']} "
            f"> {active_limits['max_memory_full_avg10']}"
        )
    if float(io_psi["some_avg10"]) > float(active_limits["max_io_some_avg10"]):
        failures.append(
            f"io some avg10 {io_psi['some_avg10']} "
            f"> {active_limits['max_io_some_avg10']}"
        )
    if float(io_psi["full_avg10"]) > float(active_limits["max_io_full_avg10"]):
        failures.append(
            f"io full avg10 {io_psi['full_avg10']} "
            f"> {active_limits['max_io_full_avg10']}"
        )
    if d_state:
        rendered = ", ".join(
            f"{item['pid']}:{item['comm']}" for item in d_state
        )
        failures.append(f"存在 D 状态进程：{rendered}")

    for unit, values in units.items():
        if not isinstance(values, dict):
            failures.append(f"{unit} 配置读取失败")
            continue
        if values.get("ActiveState") not in {"active", "inactive"}:
            failures.append(f"{unit} ActiveState={values.get('ActiveState')}")
        for prop in ("MemoryHigh", "MemoryMax", "MemorySwapMax"):
            if values.get(prop) == "infinity":
                failures.append(f"{unit} {prop}=infinity")
        if unit.endswith(".service"):
            if values.get("Restart") == "always":
                failures.append(f"{unit} Restart=always")
            if values.get("OOMPolicy") != "stop":
                failures.append(f"{unit} OOMPolicy={values.get('OOMPolicy')}")

    return failures


def render(snapshot: dict[str, object], failures: list[str]) -> str:
    meminfo = snapshot["meminfo"]
    memory_psi = snapshot["memory_psi"]
    io_psi = snapshot["io_psi"]
    d_state = snapshot["d_state"]
    lines = [
        f"MemAvailable={meminfo['MemAvailable']} KiB",
        f"SwapFree={meminfo['SwapFree']} KiB",
        f"memory_full_avg10={memory_psi['full_avg10']}",
        f"io_some_avg10={io_psi['some_avg10']}",
        f"io_full_avg10={io_psi['full_avg10']}",
        f"d_state_count={len(d_state)}",
        f"status={'PASS' if not failures else 'BLOCKED'}",
    ]
    lines.extend(f"failure={failure}" for failure in failures)
    return "\n".join(lines)


def self_test() -> None:
    healthy = {
        "meminfo": {
            "MemAvailable": 8 * GIB // KIB,
            "SwapFree": 2 * GIB // KIB,
            "SwapTotal": 8 * GIB // KIB,
            "Dirty": 0,
            "Writeback": 0,
        },
        "memory_psi": {"some_avg10": 0.0, "full_avg10": 0.0},
        "io_psi": {"some_avg10": 0.0, "full_avg10": 0.0},
        "cpu_psi": {"some_avg10": 0.0, "full_avg10": 0.0},
        "d_state": [],
        "units": {
            unit: {
                "ActiveState": "active",
                "MemoryHigh": "3221225472",
                "MemoryMax": "4718592000",
                "MemorySwapMax": "1310720000",
                "Restart": "on-failure",
                "OOMPolicy": "stop",
            }
            for unit in UNITS
        },
    }
    if evaluate(healthy):
        raise AssertionError("健康快照未通过自检")

    blocked = json.loads(json.dumps(healthy))
    blocked["io_psi"] = {"some_avg10": 60.0, "full_avg10": 50.0}
    blocked["d_state"] = [{"pid": 24329, "comm": "mount.ntfs-3g"}]
    failures = evaluate(blocked)
    if len(failures) != 3:
        raise AssertionError(f"阻断快照应产生 3 项失败，实际 {failures}")
    print("SELF_TEST=PASS")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="只读检查本机开发资源准入；BLOCKED 时退出码为 2。"
    )
    parser.add_argument("--json", action="store_true", help="输出 JSON")
    parser.add_argument("--self-test", action="store_true", help="运行合成快照自检")
    args = parser.parse_args()

    if args.self_test:
        self_test()
        return 0

    try:
        snapshot = collect_snapshot()
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        print(f"资源门禁探测失败：{exc}", file=sys.stderr)
        return 1

    failures = evaluate(snapshot)
    if args.json:
        print(json.dumps({"snapshot": snapshot, "failures": failures}, ensure_ascii=False))
    else:
        print(render(snapshot, failures))
    return 0 if not failures else 2


if __name__ == "__main__":
    raise SystemExit(main())
