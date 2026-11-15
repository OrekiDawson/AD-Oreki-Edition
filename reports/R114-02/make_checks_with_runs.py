#!/usr/bin/env python3
# R114-02: 合并 AVD checks 输入 + 真实 completion_runs 生成 build_acceptance_json 的 checks-file
import json, sys, pathlib
AD = pathlib.Path('/home/oreki/AD-Oreki-Unified/android/AD_Oreki_Edition_Android')
ACC = AD/'docs/avd-acceptance/2026-11-16-a12b5cd6'
def main():
    ev = sys.argv[1]  # evidence commit B
    out = ACC/'checks-with-runs.json'
    base = json.loads((ACC/'acceptance-input.json').read_text())
    android = json.loads((ACC/'run-180min'/'android-completion.json').read_text())
    android['evidence_commit_sha'] = ev
    web = {
        'platform': 'web',
        'source_sha': 'fffd66fb4569068c52dc2f9ac60624c83c6cc1d1',
        'evidence_commit_sha': '48c81dd001d3a339e770d112238cecf0cf549ff5',
        'started_at': '2026-11-16T01:06:02+08:00',
        'finished_at': '2026-11-16T01:41:13+08:00',
        'elapsed_seconds': 2111.2,
        'fresh_save': True,
        'game_end': True,
        'evidence': [
            {'path':'reports/R104/web/run-20261116-010600/summary.json','git_blob_sha':'dd632bb89bf1ee5040a068f791efd8ff1e380ece','size_bytes':30591},
        ],
    }
    doc = {
        'device': base['device'],
        'accepted_at': base.get('accepted_at') or '2026-11-16T01:10:00+08:00',
        'checks': base['checks'],
        'screenshots': base.get('screenshots') or [f'docs/avd-acceptance/2026-11-16-a12b5cd6/screenshots/{n}' for n in ('01-main.png','03-new-save.png','12-cold-start.png','20-fresh-negative.png','21-imported-eternity.png','22-restart.png')],
        'completion_runs': [android, web],
    }
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=1))
    print(json.dumps({'out': str(out), 'android_evidence_commit': ev, 'web_evidence_commit': web['evidence_commit_sha'], 'android_elapsed': android['elapsed_seconds'], 'game_end': android['game_end'], 'checks': len(doc['checks'])}, ensure_ascii=False))
if __name__ == '__main__': main()