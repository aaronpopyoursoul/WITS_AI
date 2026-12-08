# BDD 驗收測試情境規格書 — CR-2026-007 (INS01010)

- **產出站點**：站點 3 (`s3-bdd-acceptance-scenarios`)

## Gherkin 驗收劇本
```gherkin
@INS01010 @CR-2026-007 @happy-path @validation-boundary
Feature: INS01010 緊急聯絡人行動電話國碼格式擴充與 DTAUD009 異動快照歸檔
  Scenario: 正常執行業務變更作業並檢視前端驗證元件
    Given 系統存在有效保單 "P20260001"
    When 操作人員於畫面點擊 data-testid="ins01010-submit-btn" 送出變更請求
    Then 系統應回傳狀態碼 200 且畫面顯示 data-testid="ins01010-result-alert"
```
