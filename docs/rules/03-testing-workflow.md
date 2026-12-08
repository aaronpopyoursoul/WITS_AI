# 03 — 測試作業規範：SDD → BDD → TDD 操作流程

本文件說明如何依序透過 **規格驅動開發 (SDD)**、**行為驗收情境 (BDD)** 與 **測試驅動開發 (TDD)** 完成功能開發與驗證，確保規格書、程式碼與測試案例內容一致。

---

## 1. 三階段推進順序說明

開發或變更任何功能時，請固定依照以下三個步驟依序進行：

| 順序 | 階段名稱 | 主要目的 | 產出檔案 | 負責與確認角色 |
| :--- | :--- | :--- | :--- | :--- |
| **第 1 步** | **SDD（規格驅動開發）** | 先釐清變更影響範圍、API 欄位格式與商業規則，確認無誤後才進入測試與開發 | `proposal.md`、`impact-report.json`、`spec-delta.md` | SA / SD 撰寫與簽核確認 |
| **第 2 步** | **BDD（行為驅動開發）** | 將規格書中的驗收條件寫成業務與開發人員都看得懂的 `.feature` 測試情境 | `bdd/<FeatureID>.feature`、Cucumber StepDefs / Playwright 測試檔 | QA / SA 確認測試情境無遺漏 |
| **第 3 步** | **TDD（測試驅動開發）** | 先建立程式空殼與 JUnit 單元測試，確認測試執行為「未通過（紅燈）」後鎖定測試檔，再撰寫商業邏輯讓測試全部通過（綠燈） | `*ServiceTest.java`、`*ConverterTest.java`、`test-lock.json` 與正式程式碼 | PG 開發實作、Tech Lead 審查 |

---

## 2. BDD 驗收情境 (`.feature`) 撰寫規定

1. **語法規則**：
   - Gherkin 關鍵字統一使用英文：`Feature`、`Background`、`Scenario`、`Scenario Outline`、`Examples`、`Given`、`When`、`Then`、`And`。
   - **請勿加上 `# language: zh-TW`**（避免不同測試套件解析異常）。
   - 情境標題與步驟描述使用清楚的**繁體中文**，名詞需與 `openspec/specs/data-dictionary.md` 一致。
2. **必備測試情境類型**（每個功能至少需涵蓋下列四種情境）：
   - `@happy-path`：正常輸入且符合資格，驗證處理成功與回傳結果正確。
   - `@validation-boundary`：欄位格式錯誤、數值超出範圍，或保單狀態不符合規定（如已解約保單不可變更）時的攔截訊息。
   - `@security-authz`：無權限角色（如唯讀客服帳號嘗試執行修改）應回傳 HTTP 403 拒絕存取。
   - `@not-found-or-conflict`：查無保單號碼（HTTP 404）或多人同時修改衝突（HTTP 409）的處理結果。

### `.feature` 撰寫範例

```gherkin
@INS01010 @CR-2026-001
Feature: INS01010 保單聯絡資料變更作業
  為了讓有效與停效保單的保戶能維持正確的通訊資料
  作為一名保全櫃檯經辦人員 (ROLE_POS_OFFICER)
  我希望能查詢並更新保戶的聯絡手機與通訊地址

  Background:
    Given 操作人員已登入且具備 "ROLE_POS_OFFICER" 權限

  @happy-path
  Scenario: 停效保單成功更新聯絡地址並收到復效提醒旗標
    Given 系統存在保單 "P20260002"，目前保單狀態為 "LAPSED"
    When 操作人員送出保單 "P20260002" 聯絡變更，手機為 "0987654321"，郵遞區號為 "407"，地址為 "台中市西屯區台灣大道三段99號"
    Then 系統應回傳狀態碼 200
    And 回應內容的 policyStatus 應為 "LAPSED" 且 remindReinstatement 應為 true

  @validation-boundary
  Scenario: 已解約保單申請變更聯絡地址時應予拒絕
    Given 系統存在保單 "P20260099"，目前保單狀態為 "SURRENDERED"
    When 操作人員送出保單 "P20260099" 聯絡變更，手機為 "0912345678"，郵遞區號為 "110"，地址為 "台北市信義區松仁路100號"
    Then 系統應回傳狀態碼 422 且錯誤代碼為 "ERR_POLICY_SURRENDERED"
```

---

## 3. TDD 執行步驟與測試檔案防改保護

為了確保單元測試能真正檢驗商業邏輯，避免在實作程式時順手把測試條件改鬆，站點 4 與站點 5 分為兩個明確步驟：

1. **站點 4 — 建立空骨架與單元測試（紅燈確認與鎖定）**
   - 先建立 `DTO`、`Converter`、`Service`、`Controller` 的類別與方法空殼（方法內容暫時拋出 `UnsupportedOperationException("TODO")`）。
   - 依照規格書為 `Service` 與 `Converter` 撰寫完整的 JUnit 5 + Mockito 單元測試案例。
   - 執行 `mvn test-compile` 確認**語法編譯通過**；再執行 `mvn test` 確認測試**因尚未實作商業邏輯而失敗（紅燈）**。
   - 執行鎖定指令，記錄 `.feature` 與所有測試檔案的雜湊值（寫入 `test-lock.json`）：
     ```bash
     python3 scripts/pipeline_tool.py lock-tests --ticket <需求單號> --test-dir backend/src/test
     ```

2. **站點 5 — 撰寫商業邏輯直到測試通過（綠燈與程式整理）**
   - **注意**：在此階段不得修改任何 `.feature`、`*Test.java` 或 `*.spec.ts` 測試檔案。若發現測試案例本身確實寫錯，必須退回站點 4 修正並重新執行鎖定。
   - 依序完成 `Converter` 資料轉換、`ServiceImpl` 商業規則、`Controller` API 及前端 Vue 頁面實作。
   - 執行後端 `mvn verify`（含 JUnit 單元測試、Cucumber 整合測試與 JaCoCo 覆蓋率報告，目標覆蓋率 ≥ 80%）與前端 `npx playwright test`，直到所有測試通過。
   - 最後執行檢查指令，確認測試檔未被更動且 Service/Controller 未違規直接使用 Entity：
     ```bash
     python3 scripts/pipeline_tool.py verify-lock --ticket <需求單號>
     python3 scripts/pipeline_tool.py verify-layers --target backend/src/main/java
     ```
