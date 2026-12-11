#!/usr/bin/env python3
"""读取 AD MOD 的开放 PR，按首次创建时间排列收口队列。"""

import argparse
import json
import re
import subprocess
import sys
from datetime import datetime
from time import monotonic

from oreki_time import iso_utc, now_local


ACTIVE_REPOSITORIES = (
    "Antimatter-Dimensions-Hyperfast",
    "AD-Oreki-Edition-Web",
    "AD-Hyperfast-Wiki",
    "OrekiDawson.github.io",
)
ARCHIVED_ANDROID = "AD-Oreki-Edition-Android"
REPOSITORY_NAMES = {name.casefold(): name for name in (*ACTIVE_REPOSITORIES, ARCHIVED_ANDROID)}
REPOSITORY_NAMES.update({
    "ad-oreki-edition-workspace": "Antimatter-Dimensions-Hyperfast",
    "ad-oreki-edition": "Antimatter-Dimensions-Hyperfast",
    "ad-oreki-wiki": "AD-Hyperfast-Wiki",
})
OPEN_LIMIT = 5
HANDOFF_BATCH_SIZE = 20
HANDOFF_BUDGET_SECONDS = 30
GRAPHQL_INT_MAX = 2_147_483_647
READ_ERRORS = (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError)
PULL_REFERENCE = re.compile(r"([A-Za-z0-9_.-]+)#([1-9][0-9]*)")
OPEN_PULLS_QUERY = """
query($repository: String!, $endCursor: String) {
  repository(owner: "OrekiDawson", name: $repository) {
    pullRequests(states: OPEN, first: 100, after: $endCursor) {
      nodes { number title url headRefOid createdAt isDraft }
      pageInfo { hasNextPage endCursor }
    }
  }
}
"""


def read_open_pulls(repository: str, observed_at: datetime) -> list[dict]:
    result = subprocess.run(
        ["gh", "api", "graphql", "--paginate", "--slurp",
         "-f", f"query={OPEN_PULLS_QUERY}", "-f", f"repository={repository}"],
        check=True, capture_output=True, encoding="utf-8", timeout=45,
    )
    rows = []
    for page in json.loads(result.stdout):
        for pull in page["data"]["repository"]["pullRequests"]["nodes"]:
            created_at = datetime.fromisoformat(pull["createdAt"].replace("Z", "+00:00"))
            rows.append({
                "repository": repository,
                "number": pull["number"],
                "title": pull["title"],
                "url": pull["url"],
                "head_sha": pull["headRefOid"],
                "created_at": pull["createdAt"],
                "draft": pull["isDraft"],
                **lifecycle_age(created_at, observed_at),
            })
    return rows


def lifecycle_age(created_at: datetime, observed_at: datetime) -> dict:
    age_seconds = max(0, int((observed_at - created_at).total_seconds()))
    action = ("处理阻断" if age_seconds >= 4 * 3600 else
              "冻结扩张并收口" if age_seconds >= 2 * 3600 else "按已锁范围推进")
    return {"age_seconds": age_seconds, "action": action}


def read_handoff_pulls(references: list[str]) -> dict[str, dict]:
    """在共享时间预算内回读去重的交接引用，保留 GraphQL 已返回的有效节点。"""
    deadline = monotonic() + HANDOFF_BUDGET_SECONDS
    queryable = []
    for reference in references:
        repository, number = PULL_REFERENCE.fullmatch(reference).groups()
        # 超范围的编号无法送入 GraphQL，调用方会保留其未核实状态。
        if len(number) <= 10 and int(number) <= GRAPHQL_INT_MAX:
            queryable.append((reference, repository, number))
    found = {}
    for offset in range(0, len(queryable), HANDOFF_BATCH_SIZE):
        batch = queryable[offset:offset + HANDOFF_BATCH_SIZE]
        selections = []
        for index, (_, repository, number) in enumerate(batch):
            selections.append(
                f'p{index}: repository(owner: "OrekiDawson", name: {json.dumps(repository)}) '
                f'{{ pullRequest(number: {number}) {{ state createdAt }} }}'
            )
        remaining = deadline - monotonic()
        if remaining <= 0:
            break
        try:
            result = subprocess.run(
                ["gh", "api", "graphql", "-f", "query=query { " + " ".join(selections) + " }"],
                capture_output=True, encoding="utf-8", timeout=remaining,
            )
            # 单个 PR 不可访问时，GitHub 可能同时返回 errors 与其余有效节点。
            response = json.loads(result.stdout)
            data = response.get("data") if isinstance(response, dict) else None
        except READ_ERRORS:
            continue
        if not isinstance(data, dict):
            continue
        for index, (reference, _, _) in enumerate(batch):
            repository_node = data.get(f"p{index}")
            pull = repository_node.get("pullRequest") if isinstance(repository_node, dict) else None
            if isinstance(pull, dict):
                found[reference] = pull
    return found


def canonical_pull_reference(reference: str) -> tuple[str, str] | None:
    match = PULL_REFERENCE.fullmatch(reference)
    if not match:
        return None
    repository, number = match.groups()
    canonical_name = REPOSITORY_NAMES.get(repository.casefold())
    if canonical_name is None:
        return None
    return canonical_name, f"{canonical_name}#{number}"


def apply_handoffs(pulls: list[dict], handoffs: list[str], observed_at: datetime) -> dict[str, list]:
    open_pulls = {f"{pull['repository']}#{pull['number']}": pull for pull in pulls}
    closed_successors = []
    unverified_successors = []
    registered_handoffs = {}
    for handoff in handoffs:
        successor, separator, origin = handoff.partition("=")
        successor_match = canonical_pull_reference(successor)
        origin_match = canonical_pull_reference(origin)
        if not separator or not successor_match or not origin_match:
            raise ValueError(f"无效的 PR 计时交接：{handoff}")
        successor_repository, successor = successor_match
        _, origin = origin_match
        if successor == origin:
            raise ValueError(f"接续 PR 与原 PR 相同：{handoff}")
        if successor_repository not in ACTIVE_REPOSITORIES:
            raise ValueError(f"接续 PR 不属于活跃队列：{successor}")
        if successor in registered_handoffs:
            raise ValueError(f"重复登记接续 PR：{successor}")
        registered_handoffs[successor] = origin

    # 先核实活跃接续项的原始时间，再读取历史接续项的状态。
    active_origins = [origin for successor, origin in registered_handoffs.items() if successor in open_pulls]
    historical_successors = [successor for successor in registered_handoffs if successor not in open_pulls]
    results = read_handoff_pulls(list(dict.fromkeys(active_origins + historical_successors)))
    for successor, origin in registered_handoffs.items():
        if successor not in open_pulls:
            state = results.get(successor, {}).get("state")
            if state in ("CLOSED", "MERGED"):
                closed_successors.append(successor)
            else:
                unverified_successors.append({
                    "successor": successor, "original_pull": origin, "state": "open" if state == "OPEN" else None,
                })
            continue
        pull = open_pulls[successor]
        original_created_at = results.get(origin, {}).get("createdAt")
        if not isinstance(original_created_at, str):
            unverified_successors.append({"successor": successor, "original_pull": origin, "state": "open"})
            pull["action"] = "优先核实原 PR 创建时间"
            continue
        started_at = datetime.fromisoformat(original_created_at.replace("Z", "+00:00"))
        if started_at > datetime.fromisoformat(pull["created_at"].replace("Z", "+00:00")):
            raise ValueError(f"原 PR 晚于接续 PR：{successor}={origin}")
        pull.update(lifecycle_age(started_at, observed_at))
        pull.update(original_pull=origin, original_created_at=original_created_at)
    return {"closed_successors": closed_successors, "unverified_successors": unverified_successors}


def run_pr_lifecycle() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reserved", type=int, default=0, help="已登记但尚未创建的 PR 名额")
    parser.add_argument("--inherits", action="append", default=[], metavar="接续仓#号=原仓#号",
                        help="Issue #20 登记的拆分交接，使用最早原 PR 的 GitHub 创建时间")
    args = parser.parse_args()
    if args.reserved < 0:
        parser.error("预留名额不能为负数")

    observed_at = now_local()
    try:
        active = [pull for repo in ACTIVE_REPOSITORIES for pull in read_open_pulls(repo, observed_at)]
        handoff_status = apply_handoffs(active, args.inherits, observed_at)
    except READ_ERRORS as error:
        print(f"无法核对完整 PR 队列，暂停分配新名额：{error}", file=sys.stderr)
        return 1

    archived_error = None
    try:
        archived = sorted(read_open_pulls(ARCHIVED_ANDROID, observed_at), key=lambda pull: pull["created_at"])
    except READ_ERRORS as error:
        archived = None
        archived_error = f"归档 Android 历史 PR 未能回读：{error}"

    slot_allocation_blocked = bool(handoff_status["unverified_successors"])
    print(json.dumps({
        "observed_at": iso_utc(observed_at),
        "open_limit": OPEN_LIMIT,
        "open": len(active),
        "reserved": args.reserved,
        "available_slots": 0 if slot_allocation_blocked else max(0, OPEN_LIMIT - len(active) - args.reserved),
        "slot_allocation_blocked": slot_allocation_blocked,
        "pulls": sorted(active, key=lambda pull: -pull["age_seconds"]),
        "handoffs": handoff_status,
        "archived_android": archived,
        "archived_android_error": archived_error,
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(run_pr_lifecycle())
