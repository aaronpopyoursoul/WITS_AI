# BDD 驗收測試情境規格書 — NEW-2026-001 (POS02010)

- **產出站點**：站點 3 (`s3-bdd-acceptance-scenarios`)
- **對應 `.feature` 檔案**：`openspec/changes/NEW-2026-001/bdd/POS02010.feature`
- **最後確認人**：PM Aaron

---

## 1. 驗收情境覆蓋矩陣

| 情境標籤 | 情境名稱 | 測試保單號碼 | 保單狀態 | 預期 HTTP 狀態與關鍵結果 |
| :--- | :--- | :--- | :--- | :--- |
| `@happy-path` | 有效保單辦理續期扣款授權成功並遮罩敏感個資 | `P20260001` | `EFFECTIVE` (`01`) | `200 OK`、帳號遮罩為 `1234****9012`、寫入 `DTAUD009` |
| `@validation-boundary` | 已解約保單申請扣款授權時拒絕變更 | `P20260099` | `SURRENDERED` (`09`) | `422 Unprocessable Entity` (`ERR_POLICY_SURRENDERED`) |
| `@security-authz` | 唯讀客服角色嘗試呼叫更新 API 拒絕存取 | `P20260001` | `EFFECTIVE` (`01`) | `403 Forbidden` |

---

## 2. Gherkin 驗收測試劇本 (`POS02010.feature`)

```gherkin
@POS02010 @NEW-2026-001
Feature: POS02010 續期保費自動扣款帳號授權新建作業
  為了將舊核心 AS/400 SCR-POS201 轉入現代化 Web 保全系統並落實雙重個資遮罩
  作為一名保全櫃檯經辦人員 (ROLE_POS_OFFICER)
  我希望能查詢與更新續期保費自動扣款銀行帳號與單筆限額

  @happy-path
  Scenario: 有效保單更新扣款銀行帳號成功並回傳遮罩後帳號
    Given 系統存在保單 "P20260001"，保單狀態代碼為 "01" (EFFECTIVE)
    When 操作人員送出保單 "P20260001" 扣款授權變更，銀行代碼為 "812"，帳號為 "123456789012"，單筆限額為 50000
    Then 系統應回傳狀態碼 200
    And 回應內容的 maskedAccountNo 應為 "1234****9012" 且 maskedHolderId 應為 "A12****789"
```
