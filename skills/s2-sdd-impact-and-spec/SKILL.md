---
name: s2-sdd-impact-and-spec
description: 站點 2（SDD 影響範圍分析與規格撰寫）：盤點受影響的程式碼與資料表，產出允許修改檔案清單與規格變更書，送交 SA/SD 簽核。
station: S2
stage: SDD
owner_role: SA / SD
approval_gate: GATE_1
---

# 站點 2 操作說明：SDD 影響範圍分析與規格書撰寫 (`s2-sdd-impact-and-spec`)

## 1. 站點用途說明
在動手寫測試與程式碼之前，先依據 `proposal.md` 比對系統現況規格與專案原始碼，找出本次需要新增或修改的所有檔案、檢查是否影響其他共用同一張資料表的功能，並撰寫詳細的 API 欄位、DTO 格式與商業規則說明（`spec-delta.md`）。

## 2. 執行前檢查 (Pre-Check)
1. 確認 `openspec/changes/<需求單號>/proposal.md` 已完成。
2. 確認可讀取系統現況規格目錄 `openspec/specs/` 及前後端程式碼目錄。

## 3. 輸入檔案清單 (Inputs)
- `openspec/changes/<需求單號>/ticket.yaml`
- `openspec/changes/<需求單號>/proposal.md`
- `docs/rules/00-project-conventions.md`
- `docs/rules/01-backend-java.md`
- `docs/rules/02-frontend-vue3.md`
- `openspec/specs/data-dictionary.md`
- `openspec/specs/<FeatureID>-*/spec.md`（變更單必讀）

## 4. 作業步驟 (Steps)
1. **盤點程式碼與資料表影響範圍**：
   - 依 `FeatureID` 搜尋對應的前端 `View` / `Composable` 與後端 `Controller` / `Service`。
   - 依 `TableID` 搜尋對應的 `Entity` / `Mapper` / `Converter`，並找出專案內同樣讀取或寫入該資料表的其他功能代號，列入 `regressionFeatures` 迴歸測試清單。
   - 確認現有資料表欄位是否足夠。若確實需要新增或修改資料表欄位，須將 `requiresTableChange` 設為 `true`，並另外撰寫 `table-change-request.md`（資料表結構異動申請單）。
2. **建立允許修改檔案清單 (`impact-report.json`)**：
   - 依 `schemas/impact-report.schema.json` 格式，逐一列出本次允許建立（`CREATE`）或修改（`MODIFY`）的檔案完整路徑與原因。
3. **撰寫規格變更說明 (`spec-delta.md`)**：
   - 以 `[新增]`、`[修改]`、`[移除]` 分類寫明商業規則與現況規格的差異。
   - 明確列出 `ReqDto`、`RespDto` 的屬性名稱、型別、驗證註解（如 `@NotBlank`、`@Pattern`）、錯誤狀態碼，以及 `Converter` 的代碼轉換與個資遮罩邏輯。
   - 若包含前端修改，一併列出畫面調整項目與對應的 `data-testid` 名稱。

## 5. 輸出檔案與人工簽核關卡 (Outputs & Gate 1)
- **產出檔案**：
  1. `openspec/changes/<需求單號>/impact-report.json`
  2. `openspec/changes/<需求單號>/spec-delta.md`
  3. （需要異動資料表結構時才產出）`openspec/changes/<需求單號>/table-change-request.md`
- **人工關卡 Gate 1（SA / SD 審閱確認）**：
  由 SA 或 SD 檢查影響檔案清單無遺漏、商業規則清楚無歧義後，執行簽核指令放行：
  ```bash
  python3 scripts/pipeline_tool.py approve-gate --ticket <需求單號> --gate GATE_1 --reviewer "SA"
  ```
  未完成 `GATE_1` 簽核前，請勿進入站點 3。
