#!/usr/bin/env python3
"""读取 AD MOD 的开放 PR，按首次创建时间排列收口队列。"""

import argparse
import json
import subprocess
import sys
from datetime import datetime

from oreki_time import iso_utc, now_local


ACTIVE_REPOSITORIES = (
    "AD-Oreki-Edition",
    "AD-Oreki-Edition-Web",
    "AD-Oreki-Wiki",
    "OrekiDawson.github.io",
)
ARCHIVED_ANDROID = "AD-Oreki-Edition-Android"
OPEN_LIMIT = 5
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
            age_seconds = max(0, int((observed_at - created_at).total_seconds()))
            deadline = ("处理阻断" if age_seconds >= 4 * 3600 else
                        "冻结扩张并收口" if age_seconds >= 2 * 3600 else "按已锁范围推进")
            rows.append({
                "repository": repository,
                "number": pull["number"],
                "title": pull["title"],
                "url": pull["url"],
                "head_sha": pull["headRefOid"],
                "created_at": pull["createdAt"],
                "draft": pull["isDraft"],
                "age_seconds": age_seconds,
                "action": deadline,
            })
    return rows


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reserved", type=int, default=0, help="已登记但尚未创建的 PR 名额")
    args = parser.parse_args()
    if args.reserved < 0:
        parser.error("预留名额不能为负数")

    observed_at = now_local()
    try:
        active = [pull for repo in ACTIVE_REPOSITORIES for pull in read_open_pulls(repo, observed_at)]
        archived = read_open_pulls(ARCHIVED_ANDROID, observed_at)
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError) as error:
        print(f"无法核对完整 PR 队列，暂停分配新名额：{error}", file=sys.stderr)
        return 1

    print(json.dumps({
        "observed_at": iso_utc(observed_at),
        "open_limit": OPEN_LIMIT,
        "open": len(active),
        "reserved": args.reserved,
        "available_slots": max(0, OPEN_LIMIT - len(active) - args.reserved),
        "pulls": sorted(active, key=lambda pull: pull["created_at"]),
        "archived_android": sorted(archived, key=lambda pull: pull["created_at"]),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
