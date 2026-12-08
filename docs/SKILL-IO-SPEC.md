# 各站點 Skill 輸入與輸出格式說明書 (Skill I/O Specification)

本說明書定義交付流水線中 6 個作業站點（Station 1 ～ Station 6）的標準輸入檔案、輸出檔案、檢查條件與執行紀錄格式。新增或調整任何站點的 Skill 時，請依照本規範設定輸入與輸出介面，確保上下游站點能順利銜接。

---

## 1. 作業目錄與檔案傳遞方式

每一張需求單皆以 `openspec/changes/<需求單號>/` 資料夾作為工作目錄，各站點依序讀取前一站產出的檔案，並將本站結果寫入同一資料夾或專案程式碼目錄中；同時將各站開始與完成時間記錄於 `logs/pipeline-events.jsonl`，方便追蹤處理進度與計算作業耗時。

```text
openspec/changes/<需求單號>/
├── ticket.yaml            # [輸入] 原始需求單內容（符合 schemas/ticket-intake.schema.json）
├── proposal.md            # [站點 1 產出] 需求整理與範圍界定說明
├── impact-report.json     # [站點 2 產出] 受影響資料表與允許修改的檔案清單（符合 schemas/impact-report.schema.json）
├── spec-delta.md          # [站點 2 產出] 本次新增或修改的系統規格說明（經 Gate 1 人工確認）
├── bdd/
│   └── <FeatureID>.feature # [站點 3 產出] Gherkin 格式驗收測試情境
├── tdd/
│   ├── test-plan.md       # [站點 4/5 產出] 單元測試項目與執行結果紀錄
│   └── test-lock.json     # [站點 4 產出] 測試檔案雜湊鎖定紀錄，防止實作階段誤改測試
└── review-report.md       # [站點 6 產出] 程式碼審查報告（經 Gate 2 與 Gate 3 人工確認後歸檔）
```

---

## 2. 六大站點輸入與輸出總表

| 站點 | Skill 目錄名稱 | 對應階段 | 必要輸入檔案 (Inputs) | 產出檔案 (Outputs) | 出口檢查與人工確認關卡 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **站點 1** | `s1-requirement-proposal` | **SDD**（需求整理） | `ticket.yaml`、`openspec/specs/data-dictionary.md` | `proposal.md` | 檢查必填欄位完整、業務名詞與資料字典一致 |
| **站點 2** | `s2-sdd-impact-and-spec` | **SDD**（規格設計） | `proposal.md`、`openspec/specs/` 現況規格、專案原始碼目錄 | `impact-report.json`、`spec-delta.md`（若需改表結構則附異動申請單） | **人工關卡 Gate 1（SA / SD）**：確認影響檔案清單與規格內容無誤 |
| **站點 3** | `s3-bdd-acceptance-scenarios` | **BDD**（驗收情境） | 已簽核的 `spec-delta.md`、`docs/rules/03-testing-workflow.md` | `bdd/<FeatureID>.feature`、Cucumber StepDefs 與 Playwright 測試骨架 | **QA / SA** 確認正向、反向、權限與邊界情境齊全 |
| **站點 4** | `s4-tdd-skeleton-and-tests` | **TDD**（建立測試） | `spec-delta.md`、`impact-report.json`、`bdd/<FeatureID>.feature` | Java `DTO/Converter/Service/Controller` 空骨架、`*Test.java`、`tdd/test-lock.json` | 自動確認編譯通過、執行測試為「未通過（紅燈）」，並完成測試檔鎖定 |
| **站點 5** | `s5-tdd-implementation` | **TDD**（程式實作） | 已鎖定的測試檔、程式空骨架、`spec-delta.md` | 完成實作之前後端程式碼、更新 `tdd/test-plan.md` | 自動檢查：`verify-lock` 測試未遭更動 + `verify-layers` 分層合規 + 測試全數通過 |
| **站點 6** | `s6-code-review-and-release` | **審查與發布** | `git diff`、`spec-delta.md`、`.feature`、JaCoCo / Cucumber / Playwright 測試報告 | `review-report.md`、合併更新 `openspec/specs/` 主規格並移入 `archive/` | **人工關卡 Gate 2（Tech Lead CR）** 與 **Gate 3（QA / PM UAT 驗收）** |

---

## 3. 各站點 Skill 標準檔案結構

每個 `skills/<站點目錄>/SKILL.md` 皆固定包含以下五個段落，方便開發人員查閱與維護：

1. **站點用途說明**：說明本站點負責的工作內容與使用時機。
2. **執行前檢查 (Pre-Check)**：列出啟動本站點前必須先準備好的檔案或簽核狀態。
3. **輸入檔案清單 (Inputs)**：明確列出需要讀取的需求單檔案與 `docs/rules/` 規範檔。
4. **作業步驟 (Steps)**：條列本站點具體的分析、產生或檢查步驟。
5. **輸出檔案與完成檢查 (Outputs & Post-Check)**：列出產出檔案位置，以及完成後需執行的檢查指令。

---

## 4. 標準 JSON 格式說明

### 4.1 需求單輸入格式 (`schemas/ticket-intake.schema.json`)
供 PM 或 SA 填寫新增功能或變更需求時使用：

```yaml
ticketId: CR-2026-001
ticketType: CHANGE_REQUEST          # NEW_FEATURE (新增功能) 或 CHANGE_REQUEST (既有功能變更)
targetFeatureId: INS01010           # 功能代號
relatedTableIds:                    # 相關資料表代號
  - DTPOL001
  - DTCUS002
title: "開放停效保單變更通訊地址並顯示復效提醒"
domainModule: POS_CHANGE
requesterRole: 保全科經辦人員
priority: P1_HIGH
businessBackground: "說明業務背景與目前遇到的問題"
requestedChanges:
  - "具體修改項目 1"
  - "具體修改項目 2"
acceptanceHints:
  - "期望的驗收條件 1"
```

### 4.2 影響範圍清單格式 (`schemas/impact-report.schema.json`)
由站點 2 產出，明確記錄受影響的資料表、允許新增或修改的檔案清單（`allowedFiles`），以及共用同一張資料表而需一併執行迴歸測試的其他功能代號（`regressionFeatures`）。

### 4.3 站點執行紀錄格式 (`schemas/station-log.schema.json`)
每完成一個站點或人工簽核關卡，會在 `logs/pipeline-events.jsonl` 新增一筆紀錄，用於統計處理時間與退件次數：

```json
{
  "eventId": "evt-CR-2026-001-S2",
  "ticketId": "CR-2026-001",
  "featureId": "INS01010",
  "stationId": "S2",
  "status": "WAITING_APPROVAL",
  "approvalGate": "GATE_1",
  "startedAt": "2026-11-10T09:10:00+08:00",
  "completedAt": "2026-11-10T09:22:00+08:00",
  "durationSeconds": 720,
  "reworkCount": 0,
  "requiresTableChange": false,
  "outputs": [
    "openspec/changes/CR-2026-001/impact-report.json",
    "openspec/changes/CR-2026-001/spec-delta.md"
  ],
  "checkResults": {
    "namingCheck": "PASS",
    "layerIsolationCheck": "PASS",
    "tableStructureCheck": "PASS",
    "testLockCheck": "NOT_APPLICABLE"
  },
  "note": "已完成影響檔案盤點與規格書草稿，待 SA 確認簽核。"
}
```

---

## 5. 常見檢查未通過代碼與處理方式

| 錯誤代碼 | 發生原因 | 處理方式 |
| :--- | :--- | :--- |
| `ERR_TABLE_CHANGE_UNAPPROVED` | 偵測到新增或修改 SQL DDL 腳本，但尚未取得資料表結構異動簽核 | 暫停進入站點 3，先補齊資料表結構異動申請並經架構師/Tech Lead 簽核 |
| `ERR_ENTITY_EXPOSED_IN_SERVICE` | `Controller` 或 `Service` 直接 import 了 `entity.*` 類別，未透過 `DTO` 與 `Converter` 隔離 | 修改程式改用 `DTO` 傳遞資料，將欄位對應邏輯移入 `Converter` |
| `ERR_TEST_FILE_MODIFIED` | 站點 5 實作商業邏輯時，修改了站點 4 已鎖定的 `.feature` 或 `*Test.java` 測試檔 | 還原被改動的測試檔並修正商業邏輯；若確為測試筆誤，退回站點 4 修正後重新鎖定 |
| `ERR_FILE_OUT_OF_SCOPE` | 修改了 `impact-report.json` 允許清單以外的程式碼檔案 | 確認是否誤改其他模組；若確有必要修改，退回站點 2 更新影響範圍清單 |
