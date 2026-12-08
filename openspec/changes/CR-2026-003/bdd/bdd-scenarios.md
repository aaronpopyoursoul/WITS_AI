# BDD 驗收測試情境規格書 — CR-2026-003 (POS02010)

- **產出站點**：站點 3 (`s3-bdd-acceptance-scenarios`)
- **對應 `.feature` 檔案**：`openspec/changes/CR-2026-003/bdd/POS02010.feature`
- **最後確認人**：PM Aaron

---

## 1. 驗收情境覆蓋矩陣

| 情境標籤 | 情境名稱 | 測試保單號碼 | 保單狀態 | 預期 HTTP 狀態與關鍵結果 |
| :--- | :--- | :--- | :--- | :--- |
| `@happy-path @cr-delta` | 停效保單更新續期扣款帳號成功並回傳復效提醒 | `P20260002` | `LAPSED` (`02`) | `200 OK`、`remindReinstatement = true`、顯示 `pos02010-reinstatement-alert` |
| `@validation-boundary` | 已解約保單申請更新續期扣款帳號應拒絕 | `P20260099` | `SURRENDERED` (`09`) | `422 Unprocessable Entity` (`ERR_POLICY_SURRENDERED`) |
| `@guardrail-check` | 架構護欄驗證（禁止竄改測試檔與禁止越權引用 Entity） | `N/A` | `CI_CHECK` | `verify-lock` 與 `verify-layers` 皆為 `PASS` |

---

## 2. Gherkin 驗收測試劇本 (`POS02010.feature`)

```gherkin
@POS02010 @CR-2026-003
Feature: POS02010 停效保單變更續期扣款帳號同步顯示復效提醒
  為了在停效保戶更新扣款帳號時同步引導辦理保單復效
  作為一名保全櫃檯經辦人員 (ROLE_POS_OFFICER)
  我希望能於停效保單扣款授權異動完成後看到明確的復效提醒訊息

  @happy-path @cr-delta
  Scenario: 停效保單更新續期扣款帳號時回傳復效提醒旗標並顯示提示框
    Given 系統存在保單 "P20260002"，保單狀態代碼為 "02" (LAPSED)
    When 操作人員送出保單 "P20260002" 扣款授權變更，銀行代碼為 "812"，帳號為 "123456789012"，單筆限額為 50000
    Then 系統應回傳狀態碼 200
    And 回應內容的 remindReinstatement 應為 true
    And 前端畫面應顯示 data-testid 為 "pos02010-reinstatement-alert" 的復效提醒區塊
```
