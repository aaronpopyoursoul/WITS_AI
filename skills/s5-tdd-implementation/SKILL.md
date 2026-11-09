---
name: s5-tdd-implementation
description: 站點 5（TDD 商業邏輯實作）：在不更動已鎖定測試檔的前提下，完成 Converter、Service、Controller 與 Vue 畫面實作，使所有測試通過。
station: S5
stage: TDD
owner_role: PG
approval_gate: NONE
---

# 站點 5 操作說明：TDD 商業邏輯實作與測試通過 (`s5-tdd-implementation`)

## 1. 站點用途說明
依據站點 2 的規格書與站點 4 已鎖定的測試案例，依序完成後端資料轉換器、商業邏輯、API 端點與前端 Vue 3 畫面開發，使單元測試、BDD 整合測試與前端 E2E 測試全數通過，並確認符合分層隔離規定。

## 2. 執行前檢查 (Pre-Check)
1. 確認 `openspec/changes/<需求單號>/tdd/test-lock.json` 已產生。
2. 讀取 `impact-report.json` 確認允許修改的檔案範圍。

## 3. 輸入檔案清單 (Inputs)
- `openspec/changes/<需求單號>/spec-delta.md`
- `openspec/changes/<需求單號>/bdd/<FeatureID>.feature`
- `openspec/changes/<需求單號>/tdd/test-lock.json`
- `docs/rules/01-backend-java.md`
- `docs/rules/02-frontend-vue3.md`

## 4. 作業步驟 (Steps)
1. **保持測試檔案不變**：
   - 開發過程中**請勿修改任何 `.feature`、`*Test.java` 或 `*.spec.ts` 測試檔案**。若發現測試案例本身確實有誤，請退回站點 4 修正後重新執行 `lock-tests`。
2. **完成後端與前端程式實作**：
   - **Converter 層**：完成 `Entity` 與 `DTO` 欄位對應、資料庫狀態碼（如 `"01"`/`"02"`/`"09"`）與 Enum 轉換，以及敏感欄位遮罩。
   - **Service 層**：使用 `DTO` 完成商業規則檢查、`@Transactional` 交易設定與 `DTAUD009` 稽核紀錄寫入。
   - **Controller 與 Mapper XML**：補齊預編譯 SQL（使用 `#{}`）及 `@PreAuthorize`、`@Valid` 註解。
   - **前端 Vue 3 頁面**：使用 `<script setup lang="ts">` 完成畫面與 `use<FeatureID>.ts` 串接，並補齊所有對應的 `data-testid`。
3. **執行測試與整理程式碼**：
   - 執行 `mvn verify` 與前端 `npx playwright test`，修正商業邏輯直到所有測試 100% 通過，且程式碼覆蓋率達 80% 以上。
   - 整理重複程式碼，並在複雜判斷處補上繁體中文註解說明規則原因。
4. **執行自動化合規檢查**：
   ```bash
   # 1. 檢查測試檔案雜湊值是否與站點 4 完全一致
   python3 scripts/pipeline_tool.py verify-lock --ticket <需求單號>

   # 2. 檢查 Controller 與 Service 是否未違規直接 import Entity
   python3 scripts/pipeline_tool.py verify-layers --target backend/src/main/java
   ```

## 5. 輸出檔案與完成檢查 (Outputs & Post-Check)
- **產出檔案**：
  1. 通過全部測試的前後端正式程式碼
  2. 更新完成狀態之 `openspec/changes/<需求單號>/tdd/test-plan.md`
- **記錄站點完成**：
  ```bash
  python3 scripts/pipeline_tool.py log-step --ticket <需求單號> --station S5 --status COMPLETED
  ```
