# BDD 驗收測試情境規格書 — NEW-2026-002 (POS02010)

- **產出站點**：站點 3 (`s3-bdd-acceptance-scenarios`)

## Gherkin 驗收劇本
```gherkin
@POS02010 @NEW-2026-002 @happy-path @validation-boundary
Feature: POS02010 舊系統轉入：跨行數位帳戶續期保費自動扣款授權檢核作業
  Scenario: 正常執行業務變更作業並檢視前端驗證元件
    Given 系統存在有效保單 "P20260001"
    When 操作人員於畫面點擊 data-testid="pos02010-submit-btn" 送出變更請求
    Then 系統應回傳狀態碼 200 且畫面顯示 data-testid="pos02010-result-alert"
```
