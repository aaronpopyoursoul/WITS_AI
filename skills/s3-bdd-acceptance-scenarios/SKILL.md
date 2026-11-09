---
name: s3-bdd-acceptance-scenarios
description: 站點 3（BDD 驗收測試情境產出）：依據已簽核的規格書撰寫 Gherkin .feature 驗收情境與前後端自動化測試步驟骨架。
station: S3
stage: BDD
owner_role: QA / SA
approval_gate: NONE
---

# 站點 3 操作說明：BDD 驗收測試情境產出 (`s3-bdd-acceptance-scenarios`)

## 1. 站點用途說明
將站點 2 簽核確認後的 `spec-delta.md` 轉換為標準 Gherkin 格式的 `.feature` 驗收測試檔，並建立對應的後端 Cucumber Step Definitions 與前端 Playwright E2E 測試骨架，讓業務驗收條件可以直接透過自動化測試執行驗證。

## 2. 執行前檢查 (Pre-Check)
1. 確認該需求單於 `logs/pipeline-events.jsonl` 中已完成 **`GATE_1` 簽核（`APPROVED`）**。
2. 確認 `openspec/changes/<需求單號>/spec-delta.md` 已定案。

## 3. 輸入檔案清單 (Inputs)
- `openspec/changes/<需求單號>/spec-delta.md`
- `openspec/changes/<需求單號>/impact-report.json`
- `docs/rules/02-frontend-vue3.md`
- `docs/rules/03-testing-workflow.md`
- `openspec/specs/data-dictionary.md`

## 4. 作業步驟 (Steps)
1. **整理測試案例情境**：
   - 逐項核對 `spec-delta.md` 中所有 `[新增]` 與 `[修改]` 的規則，同時保留既有主規格中不可被破壞的重要功能情境。
   - 確認至少涵蓋四種情境：正常成功流程（`@happy-path`）、商業規則與欄位邊界拒絕（`@validation-boundary`）、權限不足拒絕（`@security-authz`）、查無資料或更新衝突（`@not-found-or-conflict`）。
2. **撰寫 `.feature` 驗收情境檔**：
   - 關鍵字使用英文（`Feature`, `Background`, `Scenario`, `Given`, `When`, `Then`, `And`），不加 `# language:` 標記。
   - 步驟內容使用清楚的繁體中文，測試資料全數使用模擬假資料（如保單號碼 `P20260001`）。
3. **產生測試步驟骨架**：
   - 後端：於測試目錄產生 `<FeatureID>StepDefs.java` 骨架（注入 `<FeatureID>Service` 並搭配 Spring Security 測試權限設定，不在類別上加 `@Component`）。
   - 前端（若有畫面修改）：產生 `frontend/tests/e2e/<FeatureID>.spec.ts` 骨架，統一使用 `page.getByTestId(...)` 定位畫面元素。

## 5. 輸出檔案與完成檢查 (Outputs & Post-Check)
- **產出檔案**：
  1. `openspec/changes/<需求單號>/bdd/<FeatureID>.feature`
  2. 後端 Cucumber StepDefs 骨架與前端 Playwright E2E 測試骨架
- **記錄站點完成**：
  ```bash
  python3 scripts/pipeline_tool.py log-step --ticket <需求單號> --station S3 --status COMPLETED
  ```
- **完成檢查項目**：
  - [ ] `.feature` 檔案語法正確，且每一條規格變更項目皆有對應的 `Scenario` 驗證。
