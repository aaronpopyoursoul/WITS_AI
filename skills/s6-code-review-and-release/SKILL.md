---
name: s6-code-review-and-release
description: 站點 6（程式碼審查、CI/CD 測試報告與規格歸檔）：核對規格與程式差異產出審查報告，通過 CR 與 UAT 簽核後將規格變更合併回主規格書。
station: S6
stage: RELEASE
owner_role: Tech Lead / QA / PM
approval_gate: GATE_2_AND_3
---

# 站點 6 操作說明：程式碼審查、CI/CD 測試報告與規格歸檔 (`s6-code-review-and-release`)

## 1. 站點用途說明
在提交合併與部署至測試環境前，交叉核對「規格書 (`spec-delta.md`)」、「驗收情境 (`.feature`)」、「程式碼變更 (`git diff`)」與「自動化測試報告」，產出結構化的程式碼審查報告（`review-report.md`）。待 Tech Lead 完成程式碼審查（Gate 2）且 QA/PM 完成 UAT 驗收（Gate 3）後，將本次規格變更同步更新至 `openspec/specs/` 系統現況規格書並完成歸檔。

## 2. 執行前檢查 (Pre-Check)
1. 確認站點 5 的 `verify-lock` 與 `verify-layers` 檢查皆已通過。
2. 確認已產出 JaCoCo 覆蓋率報告、Cucumber HTML 測試報告與 Playwright 測試報告。

## 3. 輸入檔案清單 (Inputs)
- `openspec/changes/<需求單號>/spec-delta.md` 與 `impact-report.json`
- `openspec/changes/<需求單號>/bdd/<FeatureID>.feature`
- 本次修改之 `git diff`
- 後端 `target/cucumber-html-reports/`、`target/site/jacoco/` 與前端 `playwright-report/`

## 4. 作業步驟 (Steps)
1. **執行六項程式碼審查檢查**：
   - **編號與檔案範圍**：檔名是否符合 `FeatureID` / `TableID` 規範？變更檔案是否皆在 `impact-report.json` 允許清單內？
   - **分層隔離**：`Controller` 與 `Service` 是否完全未直接操作 `Entity`？是否未包含未經核准的 DDL 變更？
   - **資訊安全**：API 是否有 `@PreAuthorize` 與 `@Valid`？SQL 是否皆使用 `#{}`？個資欄位是否已遮罩？
   - **程式品質與錯誤處理**：是否有潛在 `NullPointerException`、交易未回滾或例外被忽略的情況？
   - **測試完整性**：測試鎖是否一致？所有驗收情境與邊界條件是否皆有對應測試且通過？
2. **產出程式碼審查報告 (`review-report.md`)**：
   - 依嚴重程度分列 `[BLOCKER]`（必須修正方可合併）、`[SUGGESTION]`（建議優化）與 `[DISCUSSION]`（後續架構討論）。若有 `[BLOCKER]` 項目，退回站點 5 修正。
3. **人工關卡 Gate 2（Tech Lead 程式碼審查簽核）**：
   - Tech Lead 審閱通過後執行簽核，並由 CI/CD 流水線打包部署至 SIT / UAT 環境：
     ```bash
     python3 scripts/pipeline_tool.py approve-gate --ticket <需求單號> --gate GATE_2 --reviewer "TechLead"
     ```
4. **人工關卡 Gate 3（UAT 驗收簽核）與規格歸檔**：
   - QA 與業務單位依據測試報告完成 UAT 驗收簽核：
     ```bash
     python3 scripts/pipeline_tool.py approve-gate --ticket <需求單號> --gate GATE_3 --reviewer "QA_Lead"
     ```
   - 將 `spec-delta.md` 的新增/修改內容合併更新至 `openspec/specs/<FeatureID>-*/spec.md`，並將 `openspec/changes/<需求單號>/` 移至 `openspec/changes/archive/` 保存，確保主規格書隨時與線上系統一致。

## 5. 輸出檔案與時程統計報表 (Outputs)
- `openspec/changes/<需求單號>/review-report.md`
- 更新後的系統現況規格 `openspec/specs/<FeatureID>-*/spec.md`
- 可執行以下指令查看單據各階段處理時間與一次通過率統計：
  ```bash
  python3 scripts/pipeline_tool.py summary-report
  ```
