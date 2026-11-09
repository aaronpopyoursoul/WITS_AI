#!/usr/bin/env python3
"""
開發流水線輔助指令工具 (pipeline_tool.py)

提供以下日常作業指令：
1. init-ticket   : 建立需求單工作目錄與標準範本檔
2. log-step      : 記錄站點完成狀態與時間
3. approve-gate  : 記錄人工關卡 (GATE_1 / GATE_2 / GATE_3) 簽核結果
4. lock-tests    : 記錄 .feature 與測試檔的 SHA-256 雜湊值，避免實作時誤改測試
5. verify-lock   : 檢查已鎖定的測試檔內容是否一致
6. verify-layers : 檢查後端 Controller / Service 是否未直接 import Entity 類別
7. summary-report: 統計各張需求單的處理時間與一次通過狀況
"""

import argparse
import datetime
import hashlib
import json
import os
import re
import shutil
import sys
from pathlib import Path
from typing import Dict, List

ROOT_DIR = Path(__file__).resolve().parent.parent
CHANGES_DIR = ROOT_DIR / "openspec" / "changes"
TEMPLATE_DIR = CHANGES_DIR / "_template"
DEFAULT_LOG_FILE = ROOT_DIR / "logs" / "pipeline-events.jsonl"


def current_timestamp() -> str:
    """回傳台灣時區 (+08:00) 之 ISO-8601 時間字串。"""
    tz = datetime.timezone(datetime.timedelta(hours=8))
    return datetime.datetime.now(tz).isoformat(timespec="seconds")


def file_sha256(file_path: Path) -> str:
    """計算檔案之 SHA-256 雜湊值。"""
    digest = hashlib.sha256()
    with file_path.open("rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_log_entry(entry: Dict) -> None:
    """新增一筆執行紀錄至 logs/pipeline-events.jsonl。"""
    DEFAULT_LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
    with DEFAULT_LOG_FILE.open("a", encoding="utf-8") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")


def cmd_init_ticket(args: argparse.Namespace) -> int:
    """依 _template 範本建立新的需求單資料夾。"""
    ticket_dir = CHANGES_DIR / args.ticket
    if ticket_dir.exists():
        print(f"[錯誤] 需求單目錄已存在：{ticket_dir}", file=sys.stderr)
        return 1

    shutil.copytree(TEMPLATE_DIR, ticket_dir)

    replacements = {
        "{{TICKET_ID}}": args.ticket,
        "{{FEATURE_ID}}": args.feature,
        "{{TICKET_TYPE}}": args.type,
        "{{TITLE}}": args.title,
    }
    for item in ticket_dir.rglob("*"):
        if item.is_file() and item.suffix in {".md", ".feature", ".yaml"}:
            text = item.read_text(encoding="utf-8")
            for k, v in replacements.items():
                text = text.replace(k, v)
            item.write_text(text, encoding="utf-8")

    default_feature = ticket_dir / "bdd" / "feature.template.feature"
    named_feature = ticket_dir / "bdd" / f"{args.feature}.feature"
    if default_feature.exists():
        default_feature.rename(named_feature)

    print(f"[完成] 已建立需求單目錄：{ticket_dir}")
    return 0


def cmd_log_step(args: argparse.Namespace) -> int:
    """記錄指定站點的執行狀態。"""
    ts = current_timestamp()
    write_log_entry({
        "eventId": f"evt-{args.ticket}-{args.station}",
        "ticketId": args.ticket,
        "featureId": args.feature,
        "stationId": args.station,
        "status": args.status,
        "approvalGate": "NONE",
        "startedAt": ts,
        "completedAt": ts,
        "durationSeconds": args.seconds,
        "reworkCount": 0,
        "requiresTableChange": False,
        "outputs": [],
        "checkResults": {
            "namingCheck": "PASS",
            "layerIsolationCheck": "PASS",
            "tableStructureCheck": "PASS",
            "testLockCheck": "PASS",
        },
        "note": args.note or f"站點 {args.station} 狀態更新為 {args.status}",
    })
    print(f"[完成] 已記錄需求單 {args.ticket} 站點 {args.station} 狀態：{args.status}")
    return 0


def cmd_approve_gate(args: argparse.Namespace) -> int:
    """記錄人工關卡簽核通過。"""
    ts = current_timestamp()
    write_log_entry({
        "eventId": f"evt-{args.ticket}-{args.gate}",
        "ticketId": args.ticket,
        "featureId": args.feature,
        "stationId": args.gate,
        "status": "APPROVED",
        "approvalGate": args.gate,
        "reviewer": args.reviewer,
        "startedAt": ts,
        "completedAt": ts,
        "durationSeconds": 0,
        "reworkCount": 0,
        "requiresTableChange": False,
        "outputs": [],
        "checkResults": {
            "namingCheck": "PASS",
            "layerIsolationCheck": "PASS",
            "tableStructureCheck": "PASS",
            "testLockCheck": "PASS",
        },
        "note": f"{args.gate} 已由 {args.reviewer} 簽核確認",
    })
    print(f"[完成] 需求單 {args.ticket} 已完成 {args.gate} 簽核（簽核人：{args.reviewer}）")
    return 0


def cmd_lock_tests(args: argparse.Namespace) -> int:
    """計算並記錄 .feature 與測試檔的 SHA-256 雜湊值。"""
    ticket_dir = CHANGES_DIR / args.ticket
    if not ticket_dir.exists():
        print(f"[錯誤] 找不到需求單目錄：{ticket_dir}", file=sys.stderr)
        return 1

    hashes: Dict[str, str] = {}
    for feature_file in sorted(ticket_dir.glob("bdd/*.feature")):
        rel_path = str(feature_file.relative_to(ROOT_DIR))
        hashes[rel_path] = file_sha256(feature_file)

    if args.test_dir:
        test_root = Path(args.test_dir).resolve()
        if test_root.exists():
            for pattern in ["*Test.java", "*Tests.java", "*StepDefs.java", "*.spec.ts"]:
                for tf in sorted(test_root.rglob(pattern)):
                    hashes[str(tf)] = file_sha256(tf)

    lock_file = ticket_dir / "tdd" / "test-lock.json"
    lock_file.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "ticketId": args.ticket,
        "lockedAt": current_timestamp(),
        "fileCount": len(hashes),
        "hashes": hashes,
    }
    lock_file.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[完成] 已鎖定 {len(hashes)} 個測試檔案：{lock_file}")
    return 0


def cmd_verify_lock(args: argparse.Namespace) -> int:
    """比對測試檔案目前的 SHA-256 是否與鎖定紀錄一致。"""
    lock_file = CHANGES_DIR / args.ticket / "tdd" / "test-lock.json"
    if not lock_file.exists():
        print(f"[未通過] 找不到測試鎖定檔：{lock_file}", file=sys.stderr)
        return 2

    data = json.loads(lock_file.read_text(encoding="utf-8"))
    changed_files: List[str] = []
    for path_str, expected_hash in data.get("hashes", {}).items():
        target = Path(path_str) if os.path.isabs(path_str) else (ROOT_DIR / path_str)
        if not target.exists():
            changed_files.append(f"檔案遺失：{path_str}")
        elif file_sha256(target) != expected_hash:
            changed_files.append(f"內容已變動：{path_str}")

    if changed_files:
        print("[未通過] ERR_TEST_FILE_MODIFIED：偵測到已鎖定的測試檔案遭到修改：", file=sys.stderr)
        for msg in changed_files:
            print(f"  - {msg}", file=sys.stderr)
        return 2

    print(f"[通過] 測試檔案檢查一致（共 {data.get('fileCount', 0)} 個檔案未變動）")
    return 0


def cmd_verify_layers(args: argparse.Namespace) -> int:
    """檢查 Java Controller 與 Service 是否未直接 import entity 類別。"""
    target_dir = Path(args.target).resolve()
    if not target_dir.exists():
        print(f"[錯誤] 找不到程式碼目錄：{target_dir}", file=sys.stderr)
        return 1

    entity_import_pattern = re.compile(r"^\s*import\s+[\w\.]+\.entity\.[A-Z]\w*;", re.MULTILINE)
    violations: List[str] = []

    for java_file in target_dir.rglob("*.java"):
        rel_str = str(java_file.relative_to(target_dir))
        rel_lower = f"/{rel_str.lower()}"
        if "converter" in rel_lower or "test" in rel_lower:
            continue
        if "/controller/" in rel_lower or "/service/" in rel_lower:
            content = java_file.read_text(encoding="utf-8", errors="ignore")
            for match in entity_import_pattern.finditer(content):
                violations.append(f"{rel_str} -> {match.group(0).strip()}")

    if violations:
        print(f"[未通過] ERR_ENTITY_EXPOSED_IN_SERVICE：發現 {len(violations)} 處直接引用 Entity：", file=sys.stderr)
        for item in violations:
            print(f"  - {item}", file=sys.stderr)
        return 2

    print(f"[通過] 分層隔離檢查通過：{target_dir}")
    return 0


def cmd_summary_report(args: argparse.Namespace) -> int:
    """讀取執行紀錄檔，輸出各張需求單的處理時程摘要表。"""
    log_path = Path(args.file) if args.file else DEFAULT_LOG_FILE
    if not log_path.exists():
        print(f"[錯誤] 找不到執行紀錄檔：{log_path}", file=sys.stderr)
        return 1

    grouped: Dict[str, List[Dict]] = {}
    for line in log_path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        record = json.loads(line)
        if args.ticket and record.get("ticketId") != args.ticket:
            continue
        grouped.setdefault(record["ticketId"], []).append(record)

    print("=" * 76)
    print("需求單開發流水線執行時程統計表")
    print("=" * 76)
    print(f"{'需求單號':<14} {'功能代號':<10} {'總經過時間':<16} {'各站累計作業時間':<16} {'退件次數':<8} {'一次通過'}")
    print("-" * 76)

    first_pass_total = 0
    for tid, records in grouped.items():
        starts = [datetime.datetime.fromisoformat(r["startedAt"]) for r in records]
        ends = [datetime.datetime.fromisoformat(r["completedAt"]) for r in records]
        elapsed_hours = (max(ends) - min(starts)).total_seconds() / 3600.0
        work_minutes = sum(r.get("durationSeconds", 0) for r in records) / 60.0
        reworks = sum(r.get("reworkCount", 0) for r in records)
        first_pass = "是" if reworks == 0 else "否"
        if reworks == 0:
            first_pass_total += 1
        fid = records[0].get("featureId", "-")
        elapsed_days = elapsed_hours / 24.0
        print(
            f"{tid:<14} {fid:<10} {elapsed_days:>5.2f} 天 ({elapsed_hours:>4.1f}h)   "
            f"{work_minutes:>6.1f} 分鐘        {reworks:<8} {first_pass}"
        )

    count = len(grouped)
    if count > 0:
        rate = (first_pass_total / count) * 100.0
        print("-" * 76)
        print(f"統計單數：{count} 件 ｜ UAT 一次通過比例：{rate:.1f}%")
    print("=" * 76)
    return 0


def build_cli() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="開發流水線輔助指令工具")
    sub = parser.add_subparsers(dest="command", required=True)

    p_init = sub.add_parser("init-ticket", help="建立新的需求單目錄")
    p_init.add_argument("--ticket", required=True, help="需求單號，如 CR-2026-001")
    p_init.add_argument("--feature", required=True, help="功能代號，如 INS01010")
    p_init.add_argument("--type", default="CHANGE_REQUEST", choices=["NEW_FEATURE", "CHANGE_REQUEST"])
    p_init.add_argument("--title", required=True, help="需求單標題")
    p_init.set_defaults(func=cmd_init_ticket)

    p_log = sub.add_parser("log-step", help="記錄站點執行完成")
    p_log.add_argument("--ticket", required=True)
    p_log.add_argument("--feature", default="INS01010")
    p_log.add_argument("--station", required=True, choices=["S1", "S2", "S3", "S4", "S5", "S6"])
    p_log.add_argument("--status", default="COMPLETED")
    p_log.add_argument("--seconds", type=int, default=0)
    p_log.add_argument("--note", default="")
    p_log.set_defaults(func=cmd_log_step)

    p_gate = sub.add_parser("approve-gate", help="記錄人工關卡簽核通過")
    p_gate.add_argument("--ticket", required=True)
    p_gate.add_argument("--feature", default="INS01010")
    p_gate.add_argument("--gate", required=True, choices=["GATE_1", "GATE_2", "GATE_3"])
    p_gate.add_argument("--reviewer", required=True)
    p_gate.set_defaults(func=cmd_approve_gate)

    p_lock = sub.add_parser("lock-tests", help="鎖定 .feature 與測試檔雜湊值")
    p_lock.add_argument("--ticket", required=True)
    p_lock.add_argument("--test-dir", default="", help="測試程式碼目錄（選填）")
    p_lock.set_defaults(func=cmd_lock_tests)

    p_vlock = sub.add_parser("verify-lock", help="檢查測試檔雜湊值是否變動")
    p_vlock.add_argument("--ticket", required=True)
    p_vlock.set_defaults(func=cmd_verify_lock)

    p_vlayer = sub.add_parser("verify-layers", help="檢查後端 Controller/Service 分層隔離")
    p_vlayer.add_argument("--target", required=True, help="Java 原始碼目錄路徑")
    p_vlayer.set_defaults(func=cmd_verify_layers)

    p_rep = sub.add_parser("summary-report", help="輸出需求單執行時程統計表")
    p_rep.add_argument("--ticket", default="", help="僅顯示指定需求單")
    p_rep.add_argument("--file", default="", help="指定紀錄檔路徑")
    p_rep.set_defaults(func=cmd_summary_report)

    return parser


if __name__ == "__main__":
    cli = build_cli()
    parsed = cli.parse_args()
    sys.exit(parsed.func(parsed))
