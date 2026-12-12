"""CI 展示名称中文化与跨仓库机器契约回归测试。"""
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[2]


class CiDisplayNameTests(unittest.TestCase):
    def test_workflow_names_are_simplified_chinese(self):
        ci = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")
        deploy = (ROOT / ".github/workflows/deploy.yml").read_text(encoding="utf-8")
        self.assertIn("name: Web 持续集成", ci)
        self.assertIn("name: Web 正式交付", deploy)

    def test_cross_repository_job_contracts_remain_english(self):
        ci = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")
        gate = (ROOT / "scripts/web_ci_release_scope.jq").read_text(encoding="utf-8")
        for 作业名称 in ("Node checks", "Mobile Chromium smoke"):
            with self.subTest(作业名称=作业名称):
                self.assertIn(f"    name: {作业名称}\n", ci)
                self.assertIn(f'job("{作业名称}")', gate)


if __name__ == "__main__":
    unittest.main()
