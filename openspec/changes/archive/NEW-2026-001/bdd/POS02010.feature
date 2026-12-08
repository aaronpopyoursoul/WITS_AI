@POS02010 @NEW-2026-001
Feature: POS02010 續期保費自動扣款帳號授權作業（舊系統規格轉入）
  為了讓保全櫃檯經辦人員能安全地線上辦理續期保費扣款帳號變更並保護保戶個資
  作為一名保全櫃檯經辦人員 (ROLE_POS_OFFICER)
  我希望能查詢並更新保單的自動扣款銀行帳號，且畫面上僅顯示遮罩後的敏感資訊

  Background:
    Given 操作人員已登入且具備 "ROLE_POS_OFFICER" 權限

  @happy-path
  Scenario: 有效保單成功設定續期扣款銀行帳號並回傳遮罩資訊
    Given 系統存在保單 "P20260001"，保單狀態代碼為 "01" (EFFECTIVE)
    When 操作人員送出保單 "P20260001" 扣款授權變更，銀行代碼為 "812"，帳號為 "123456789012"，單筆限額為 50000
    Then 系統應回傳狀態碼 200
    And 回應內容的 maskedAccountNo 應為 "1234****9012" 且 authStatus 應為 "ACTIVE"
    And 稽核紀錄表 "DTAUD009" 應新增一筆 changeType 為 "BILLING_AUTH_UPDATE" 的紀錄

  @validation-boundary
  Scenario: 已解約保單申請變更扣款帳號時應予拒絕
    Given 系統存在保單 "P20260099"，保單狀態代碼為 "09" (SURRENDERED)
    When 操作人員送出保單 "P20260099" 扣款授權變更，銀行代碼為 "812"，帳號為 "123456789012"，單筆限額為 50000
    Then 系統應回傳狀態碼 422 且錯誤代碼為 "ERR_POLICY_SURRENDERED"

  @security-authz
  Scenario: 唯讀客服角色嘗試修改扣款帳號時應拒絕存取
    Given 操作人員改以唯讀角色 "ROLE_CS_VIEWER" 登入系統
    And 系統存在保單 "P20260001"，保單狀態代碼為 "01" (EFFECTIVE)
    When 操作人員送出保單 "P20260001" 扣款授權變更，銀行代碼為 "812"，帳號為 "123456789012"，單筆限額為 50000
    Then 系統應回傳狀態碼 403

  @not-found-or-conflict
  Scenario: 多人同時修改同一張保單扣款授權時應觸發樂觀鎖攔截
    Given 系統存在保單 "P20260001"，且最新修改時間已變動為 "2026-11-10T10:05:00"
    When 操作人員以舊的 expectedUpdatedAt "2026-11-10T09:00:00" 送出保單 "P20260001" 扣款授權變更
    Then 系統應回傳狀態碼 409 且錯誤代碼為 "ERR_OPTIMISTIC_LOCK_CONFLICT"
