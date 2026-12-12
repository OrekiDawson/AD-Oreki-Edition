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
        deploy = (ROOT / ".github/workflows/deploy.yml").read_text(encoding="utf-8")
        gate_path = "scripts/web_ci_release_scope.jq"
        gate = (ROOT / gate_path).read_text(encoding="utf-8")
        self.assertIn(f"-f {gate_path}", deploy)
        for job in ("Node checks", "Mobile Chromium smoke"):
            with self.subTest(job=job):
                self.assertIn(f"    name: {job}\n", ci)
                self.assertIn(f'job("{job}")', gate)


if __name__ == "__main__":
    unittest.main()
