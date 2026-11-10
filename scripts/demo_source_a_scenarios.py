#!/usr/bin/env python3
"""
輸入來源 A（客戶需求文件 / 訪談紀錄 / 舊系統規格轉入）流水線互動式 Demo 腳本

用法：
  python3 scripts/demo_source_a_scenarios.py --mode happy-path
  python3 scripts/demo_source_a_scenarios.py --mode trap-entity
  python3 scripts/demo_source_a_scenarios.py --mode trap-test-lock
  python3 scripts/demo_source_a_scenarios.py --mode restore
"""

import argparse
import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SERVICE_IMPL = ROOT_DIR / "backend/src/main/java/com/company/insurance/pos/service/impl/POS02010ServiceImpl.java"
TEST_FILE = ROOT_DIR / "backend/src/test/java/com/company/insurance/pos/service/POS02010ServiceTest.java"

TRAP_ENTITY_MARKER = "import com.company.insurance.pos.entity.DTPAY003Entity; // [DEMO-TRAP]"
TRAP_TEST_MARKER = "// [DEMO-TRAP] 工程師於 S5 偷改測試條件使紅燈變綠燈\n"


def run_maven_tests() -> int:
    """使用本機 OpenJDK 與 Maven 離線執行 JUnit 5 單元測試與迴歸測試。"""
    import os
    env = os.environ.copy()
    jdk_home = "/opt/homebrew/Cellar/openjdk/25.0.2/libexec/openjdk.jdk/Contents/Home"
    if Path(jdk_home).exists():
        env["JAVA_HOME"] = jdk_home
        env["PATH"] = f"{jdk_home}/bin:/opt/homebrew/bin:" + env.get("PATH", "")
    cmd = ["mvn", "-f", "backend/pom.xml", "-o", "test"]
    print(f"\n$ {' '.join(cmd)}")
    proc = subprocess.run(cmd, cwd=ROOT_DIR, env=env)
    return proc.returncode


def run_cmd(cmd: list[str]) -> int:
    print(f"\n$ {' '.join(cmd)}")
    proc = subprocess.run(cmd, cwd=ROOT_DIR)
    return proc.returncode


def restore_clean_state() -> None:
    """還原所有模擬違規注入，恢復乾淨綠燈狀態。"""
    if SERVICE_IMPL.exists():
        text = SERVICE_IMPL.read_text(encoding="utf-8")
        if TRAP_ENTITY_MARKER in text:
            text = text.replace(TRAP_ENTITY_MARKER + "\n", "")
            SERVICE_IMPL.write_text(text, encoding="utf-8")

    if TEST_FILE.exists():
        text = TEST_FILE.read_text(encoding="utf-8")
        if TRAP_TEST_MARKER in text:
            text = text.replace(TRAP_TEST_MARKER, "")
            TEST_FILE.write_text(text, encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="輸入來源 A 三大情境 Demo 腳本")
    parser.add_argument(
        "--mode",
        choices=["happy-path", "trap-entity", "trap-test-lock", "restore"],
        default="happy-path",
        help="選擇展示模式",
    )
    args = parser.parse_args()

    if args.mode == "restore":
        restore_clean_state()
        print("[完成] 已還原所有模擬違規，工作目錄回到合規通過狀態。")
        run_cmd(["python3", "scripts/pipeline_tool.py", "verify-lock", "--ticket", "CR-2026-003"])
        run_cmd(["python3", "scripts/pipeline_tool.py", "verify-layers", "--target", "backend/src/main/java"])
        return 0

    if args.mode == "happy-path":
        restore_clean_state()
        print("=" * 76)
        print("【Demo 模式 1：三大輸入來源 A 情境全數合規通過 (S1 -> S6)】")
        print("=" * 76)
        run_cmd(["python3", "scripts/pipeline_tool.py", "verify-lock", "--ticket", "NEW-2026-001"])
        run_cmd(["python3", "scripts/pipeline_tool.py", "verify-lock", "--ticket", "CR-2026-002"])
        run_cmd(["python3", "scripts/pipeline_tool.py", "verify-lock", "--ticket", "CR-2026-003"])
        run_cmd(["python3", "scripts/pipeline_tool.py", "verify-layers", "--target", "backend/src/main/java"])
        run_maven_tests()
        run_cmd(["python3", "scripts/pipeline_tool.py", "summary-report", "--file", "logs/pipeline-events.sample.jsonl"])
        return 0

    if args.mode == "trap-entity":
        restore_clean_state()
        print("=" * 76)
        print("【Demo 模式 2：模擬 S5 工程師於 Service 直接 import Entity 違規】")
        print("=" * 76)
        text = SERVICE_IMPL.read_text(encoding="utf-8")
        injected = text.replace(
            "package com.company.insurance.pos.service.impl;\n",
            f"package com.company.insurance.pos.service.impl;\n{TRAP_ENTITY_MARKER}\n",
            1,
        )
        SERVICE_IMPL.write_text(injected, encoding="utf-8")
        print("-> 已於 POS02010ServiceImpl.java 注入違規：import com.company.insurance.pos.entity.DTPAY003Entity;")
        rc = run_cmd(["python3", "scripts/pipeline_tool.py", "verify-layers", "--target", "backend/src/main/java"])
        restore_clean_state()
        print("\n-> [自動還原完成] 已移除違規 import，工作區保持乾淨。")
        return rc

    if args.mode == "trap-test-lock":
        restore_clean_state()
        print("=" * 76)
        print("【Demo 模式 3：模擬 S5 工程師偷改 S4 已鎖定的單元測試檔】")
        print("=" * 76)
        text = TEST_FILE.read_text(encoding="utf-8")
        TEST_FILE.write_text(TRAP_TEST_MARKER + text, encoding="utf-8")
        print("-> 已於 POS02010ServiceTest.java 注入未授權修改")
        rc = run_cmd(["python3", "scripts/pipeline_tool.py", "verify-lock", "--ticket", "CR-2026-003"])
        restore_clean_state()
        print("\n-> [自動還原完成] 已還原測試檔內容，工作區保持乾淨。")
        return rc

    return 0


if __name__ == "__main__":
    sys.exit(main())
