---
name: s1-requirement-proposal
description: 站點 1（需求整理）：讀取原始需求單 ticket.yaml，對照資料字典整理本次處理範圍，產出 proposal.md。
station: S1
stage: SSD
owner_role: PM / SA
approval_gate: NONE
---

# 站點 1 操作說明：需求單整理與範圍確認 (`s1-requirement-proposal`)

## 1. 站點用途說明
收到新增功能單（`NEW-*`）或需求變更單（`CR-*`）時，先將業務端填寫的需求背景與修改項目整理成格式一致的 `proposal.md`，統一業務名詞，並明確區分「本次要做什麼（In Scope）」與「本次不做什麼（Out of Scope）」，作為後續規格分析的依據。

## 2. 執行前檢查 (Pre-Check)
1. 確認已建立需求單工作目錄 `openspec/changes/<需求單號>/`，且內含填寫完成的 `ticket.yaml`（欄位符合 `schemas/ticket-intake.schema.json`）。
2. 確認 `ticket.yaml` 中不含任何真實客戶個資。

## 3. 輸入檔案清單 (Inputs)
- `openspec/changes/<需求單號>/ticket.yaml`
- `docs/rules/00-project-conventions.md`
- `openspec/specs/data-dictionary.md`
- 若為既有功能變更單（`CHANGE_REQUEST`），一併讀取 `openspec/specs/<FeatureID>-*/spec.md`

## 4. 作業步驟 (Steps)
1. **確認功能代號與資料表代號**：
   - 變更單：核對對應的既有 `FeatureID`（例如 `INS01010`）及使用的 `TableID`。
   - 新增單：依 `00-project-conventions.md` 編碼規則編列新的 `FeatureID`，並盤點可使用的既有資料表。
2. **整理需求背景與目的**：用簡明清楚的繁體中文說明目前作業痛點與調整後的預期效果。
3. **明確列出處理範圍**：
   - `本次處理範圍 (In Scope)`：逐條列出可具體檢驗的修改項目。
   - `不在本次處理範圍 (Out of Scope)`：將相關但不在本單處理範圍的功能寫清楚，避免後續規格或程式開發超出需求單範圍。
4. **初步檢查資料表欄位是否足夠**：對照 `data-dictionary.md` 現有欄位，初步判斷是否可在既有資料表結構下完成；若疑似缺少欄位，於文件中註記提醒站點 2 進一步確認。

## 5. 輸出檔案與完成檢查 (Outputs & Post-Check)
- **產出檔案**：`openspec/changes/<需求單號>/proposal.md`
- **記錄站點完成**：
  ```bash
  python3 scripts/pipeline_tool.py log-step --ticket <需求單號> --station S1 --status COMPLETED
  ```
- **完成檢查項目**：
  - [ ] `proposal.md` 已標明唯一的 `FeatureID` 與相關 `TableID`。
  - [ ] 文件內的業務專有名詞與 `data-dictionary.md` 完全一致。
