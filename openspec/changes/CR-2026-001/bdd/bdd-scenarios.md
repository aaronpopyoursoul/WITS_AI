# BDD 驗收測試情境規格書 — CR-2026-001 (INS01010)

- **產出站點**：站點 3 (`s3-bdd-acceptance-scenarios`)
- **對應 `.feature` 檔案**：`openspec/changes/CR-2026-001/bdd/INS01010.feature`
- **最後確認人**：PM Aaron

---

## 1. 驗收情境覆蓋矩陣

| 情境標籤 | 情境名稱 | 測試保單號碼 | 保單狀態 | 預期 HTTP 狀態與關鍵結果 |
| :--- | :--- | :--- | :--- | :--- |
| `@happy-path` | 有效保單更新聯絡資料成功且不顯示復效提醒 | `P20260001` | `EFFECTIVE` (`01`) | `200 OK`、`remindReinstatement = false`、寫入 `DTAUD009` |
| `@happy-path @cr-delta` | 停效保單更新聯絡資料成功並回傳復效提醒旗標 | `P20260002` | `LAPSED` (`02`) | `200 OK`、`remindReinstatement = true`、顯示 `ins01010-reinstatement-alert` |
| `@validation-boundary` | 已解約保單申請更新聯絡資料時應予拒絕 | `P20260099` | `SURRENDERED` (`09`) | `422 Unprocessable Entity` (`ERR_POLICY_SURRENDERED`) |
| `@security-authz` | 唯讀客服角色嘗試修改聯絡資料時應拒絕存取 | `P20260001` | `EFFECTIVE` (`01`) | `403 Forbidden` |

---

## 2. Gherkin 驗收測試劇本 (`INS01010.feature`)

```gherkin
@INS01010 @CR-2026-001
Feature: INS01010 保單聯絡資料變更支援停效保單與復效提醒
  為了讓停效保戶搬遷後仍能順利更新通訊地址以利寄發復效通知
  作為一名保全櫃檯經辦人員 (ROLE_POS_OFFICER)
  我希望能為有效與停效保單更新通訊地址與手機，並在停效保單異動完成時看到復效提醒訊息

  Background:
    Given 操作人員已登入且具備 "ROLE_POS_OFFICER" 權限

  @happy-path
  Scenario: 有效保單更新聯絡資料成功且不顯示復效提醒
    Given 系統存在保單 "P20260001"，保單狀態代碼為 "01" (EFFECTIVE)
    When 操作人員送出保單 "P20260001" 聯絡變更，手機為 "0912345678"，郵遞區號為 "110"，地址為 "台北市信義區松仁路100號"
    Then 系統應回傳狀態碼 200
    And 回應內容的 policyStatus 應為 "EFFECTIVE" 且 remindReinstatement 應為 false

  @happy-path @cr-delta
  Scenario: 停效保單更新聯絡資料成功並回傳復效提醒旗標
    Given 系統存在保單 "P20260002"，保單狀態代碼為 "02" (LAPSED)
    When 操作人員送出保單 "P20260002" 聯絡變更，手機為 "0987654321"，郵遞區號為 "407"，地址為 "台中市西屯區台灣大道三段99號"
    Then 系統應回傳狀態碼 200
    And 回應內容的 policyStatus 應為 "LAPSED" 且 remindReinstatement 應為 true
    And 前端畫面應顯示 data-testid 為 "ins01010-reinstatement-alert" 的復效提醒區塊

  @validation-boundary
  Scenario: 已解約保單申請更新聯絡資料時應予拒絕
    Given 系統存在保單 "P20260099"，保單狀態代碼為 "09" (SURRENDERED)
    When 操作人員送出保單 "P20260099" 聯絡變更，手機為 "0912345678"，郵遞區號為 "110"，地址為 "台北市信義區松仁路100號"
    Then 系統應回傳狀態碼 422 且錯誤代碼為 "ERR_POLICY_SURRENDERED"
```
