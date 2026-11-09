---
name: s4-tdd-skeleton-and-tests
description: 站點 4（TDD 建立程式骨架與單元測試）：建立分層空殼與完整的 JUnit 5 單元測試，確認測試執行為未通過（紅燈）後鎖定測試檔。
station: S4
stage: TDD
owner_role: PG
approval_gate: NONE
---

# 站點 4 操作說明：TDD 程式骨架與單元測試建立 (`s4-tdd-skeleton-and-tests`)

## 1. 站點用途說明
在正式撰寫商業邏輯前，先依 `impact-report.json` 允許的檔案清單建立 Java 各分層的類別與方法空殼，並根據規格書寫好完整的 JUnit 5 單元測試案例。確認專案可順利編譯、且單元測試因尚未填入商業邏輯而呈現「未通過（紅燈）」後，將測試檔案鎖定，確保後續實作階段不會誤改測試標準。

## 2. 執行前檢查 (Pre-Check)
1. 確認 `openspec/changes/<需求單號>/impact-report.json`、`spec-delta.md` 與 `bdd/<FeatureID>.feature` 皆已備齊。
2. 核對預計新增或修改的檔案路徑均列於 `impact-report.json` 的 `allowedFiles` 清單中。

## 3. 輸入檔案清單 (Inputs)
- `openspec/changes/<需求單號>/spec-delta.md`
- `openspec/changes/<需求單號>/impact-report.json`
- `openspec/changes/<需求單號>/bdd/<FeatureID>.feature`
- `docs/rules/00-project-conventions.md`
- `docs/rules/01-backend-java.md`
- `docs/rules/02-frontend-vue3.md`
- `docs/rules/03-testing-workflow.md`

## 4. 作業步驟 (Steps)
1. **建立分層空骨架（尚不撰寫商業邏輯）**：
   - 建立或更新 `DTO`（含 `@NotBlank`、`@Pattern` 等輸入驗證註解）、`Entity`、`Mapper` 介面、`Converter` 介面、`Service` 介面與 `Controller` 路由方法簽名。
   - `ServiceImpl` 與 `Converter` 的實作方法暫時拋出 `new UnsupportedOperationException("Pending implementation")`，確保型別與呼叫關係完整可編譯。
2. **撰寫 JUnit 5 單元測試**：
   - 建立 `<FeatureID>ServiceTest.java`（使用 Mockito 模擬 `Mapper`）與 `<業務名稱>ConverterTest.java`。
   - 為正常情況、各種商業規則攔截例外、欄位狀態碼轉換與身分證遮罩撰寫明確的 AssertJ 斷言（`assertThat` / `assertThatThrownBy`），不得留空方法或標註 `@Disabled`。
3. **驗證編譯通過且測試為紅燈**：
   - 執行 `mvn test-compile` 確認無語法或型別錯誤。
   - 執行 `mvn test` 確認新增的單元測試確實執行失敗（代表測試斷言有實際發生作用）。
4. **鎖定測試檔案**：
   - 執行以下指令，記錄 `.feature` 與所有測試檔的 SHA-256 雜湊值：
     ```bash
     python3 scripts/pipeline_tool.py lock-tests --ticket <需求單號> --test-dir backend/src/test
     ```

## 5. 輸出檔案與完成檢查 (Outputs & Post-Check)
- **產出檔案**：
  1. 後端與前端分層空骨架程式碼、JUnit 5 單元測試檔
  2. `openspec/changes/<需求單號>/tdd/test-plan.md`
  3. `openspec/changes/<需求單號>/tdd/test-lock.json`
- **記錄站點完成**：
  ```bash
  python3 scripts/pipeline_tool.py log-step --ticket <需求單號> --station S4 --status COMPLETED
  ```
