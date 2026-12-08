# BDD 驗收測試情境規格書 — NEW-2026-003 (INS02010)

- **產出站點**：站點 3 (`s3-bdd-acceptance-scenarios`)
- **對應 `.feature` 檔案**：`openspec/changes/archive/NEW-2026-003/bdd/INS02010.feature`
- **對應 Playwright E2E**：`frontend/tests/e2e/INS02010.spec.ts`
- **最後確認人**：PM Aaron

---

## 1. 驗收情境覆蓋矩陣

| 情境標籤 | 情境名稱 | 測試保單號碼 / 理賠情境 | 保單狀態 | 預期 HTTP 狀態與關鍵結果 |
| :--- | :--- | :--- | :--- | :--- |
| `@happy-path` | 有效保單查詢適用條款、遮罩要保人身分證字號，且不改寫既有資料 | `P20260001` / `P20260031` | `EFFECTIVE` (`01`) | `200 OK`、`maskedHolderId` 遮罩為 `A12****789`、過濾非適用期間條款 |
| `@happy-path` | 停效與已解約保單皆可唯讀查詢保單條款 | `P20260002` / `P20260003` | `LAPSED` (`02`) / `SURRENDERED` (`09`) | `200 OK`、顯示對應「停效」與「已解約」狀態標籤 |
| `@happy-path` | 關鍵字依相符程度排序，條款名稱命中優先於條款內文 | `P20260011`（關鍵字：`傷害`） | `EFFECTIVE` (`01`) | `200 OK`、依 `matchRank` 1 -> 2 -> 3 排序並回傳 20 字視窗 `excerpt` |
| `@happy-path` | 輸入本次理賠情境（如「車禍」或「住院」）列出有效可理賠保單 | 理賠情境：`車禍` / `住院` | `EFFECTIVE` (`01`) | `200 OK`、命中 `P20260032`（`PA117` 安心旅行平安保險）與 `P20260031`（`HPCHI2` 全心溢靠2醫療保險），排除停效與已解約保單 |
| `@validation-boundary` | 保單號碼格式不符或關鍵字/理賠需求超過 50 字拒絕查詢 | `20260001` / 51 字關鍵字 | — | `400 Bad Request` (`ERR_INVALID_POLICY_NO` / `ERR_KEYWORD_TOO_LONG` / `ERR_CLAIM_REQUEST_TOO_LONG`) |
| `@security-authz` | 保單行政與客服查詢角色可存取，無權限角色拒絕存取 | `P20260001` | `EFFECTIVE` (`01`) | `ROLE_POLICY_OFFICER` / `ROLE_CS_VIEWER` 回 `200`，其餘回 `403` |
| `@not-found-or-conflict` | 查無保單號碼時回傳 404 且不寫入任何資料 | `P20260000` | — | `404 Not Found` (`ERR_POLICY_NOT_FOUND`)，畫面顯示 `data-testid="ins02010-error-message"` |

---

## 2. Gherkin 驗收測試劇本 (`INS02010.feature`)

```gherkin
@INS02010 @NEW-2026-003
Feature: INS02010 保單條款智慧查詢與可理賠保單清單
  為了讓保單行政客服人員依保單號碼找出該保單適用的保單條款，並依理賠情境篩選出有效可理賠保單
  作為一名保單行政人員 (ROLE_POLICY_OFFICER)
  我希望能用關鍵字依相符程度查到條款摘錄與可理賠保單清單，且不改寫保單主檔與保戶聯絡資料

  Background:
    Given 查詢日固定為 "2026-11-15"，時區為 "Asia/Taipei"
    And 操作人員已登入且具備 "ROLE_POLICY_OFFICER" 權限

  @happy-path
  Scenario: 有效保單查詢適用條款、遮罩要保人身分證字號，且不改寫既有資料
    Given 系統存在保單 "P20260001"，保單狀態代碼為 "01"，保單狀態為 "EFFECTIVE"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    And 保單 "P20260001" 有適用條款，條款代號 "CL-A"，條款名稱 "意外傷害"，條款內文為 90 個 "甲"，適用起日 "2026-11-15"，適用迄日 "2026-11-15"
    And 保單 "P20260001" 有適用條款，條款代號 "CL-B"，條款名稱 "醫療給付"，條款內文 "短文"，適用起日 "2026-01-01"，適用迄日為空
    When 操作人員查詢保單 "P20260001" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 200
    And 回應的 policyNo 應為 "P20260001"
    And 回應的 maskedHolderId 應為 "A12****789"
    And 畫面應顯示 data-testid 為 "ins02010-policy-status" 且內容為 "有效"
    And 畫面應顯示 data-testid 為 "ins02010-effective-date" 且內容為 "2026-01-01"
    And 畫面應顯示 data-testid 為 "ins02010-masked-holder-id" 且內容為 "A12****789"
    And 畫面應顯示 data-testid 為 "ins02010-clause-row" 共 2 列

  @happy-path
  Scenario: 輸入本次理賠情境列出有效且適用中條款相符的可理賠保單清單
    Given 系統存在有效保單 "P20260031"（含條款 "HPCHI2 南山人壽全心溢靠2醫療保險"）與 "P20260032"（含條款 "PA117 南山人壽安心旅行平安保險"）
    When 操作人員於 data-testid="ins02010-claim-request-input" 輸入理賠情境 "車禍" 並點擊 data-testid="ins02010-claimable-search-btn"
    Then 系統應回傳狀態碼 200
    And 畫面應顯示 data-testid 為 "ins02010-claimable-row"
    And 畫面應顯示 data-testid 為 "ins02010-claimable-policy-no" 且包含有效保單與遮罩後身分證字號 "A12****789"

  @validation-boundary
  Scenario Outline: 保單號碼格式不符時拒絕查詢
    When 操作人員查詢保單 "<policyNo>" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 400 且錯誤代碼為 "ERR_INVALID_POLICY_NO"

    Examples:
      | policyNo   |
      | 20260001   |
      | P2026000   |
      | P202600011 |
      | p20260001  |

  @security-authz
  Scenario: 無權限角色查詢保單條款時拒絕存取
    Given 操作人員改以角色 "ROLE_POS_OFFICER" 登入系統
    When 操作人員查詢保單 "P20260001" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 403
```
