@POS02010 @CR-2026-002
Feature: POS02010 續期保費自動扣款高額限額轉待主管覆核
  為了防範高額續期保費自動扣款設定錯誤或盜扣風險
  作為一名保全櫃檯經辦人員 (ROLE_POS_OFFICER)
  我希望能於設定單筆扣款限額達拾萬元以上時，由系統自動轉為待主管覆核並顯示提醒訊息

  Background:
    Given 操作人員已登入且具備 "ROLE_POS_OFFICER" 權限

  @happy-path
  Scenario: 單筆扣款限額未滿拾萬元時直接生效且不顯示主管覆核提醒
    Given 系統存在保單 "P20260001"，保單狀態代碼為 "01" (EFFECTIVE)
    When 操作人員送出保單 "P20260001" 扣款授權變更，銀行代碼為 "812"，帳號為 "123456789012"，單筆限額為 50000
    Then 系統應回傳狀態碼 200
    And 回應內容的 authStatus 應為 "ACTIVE" 且 requiresManagerApproval 應為 false

  @happy-path @cr-delta
  Scenario: 單筆扣款限額達拾萬元以上時自動轉為待主管覆核並顯示提醒框
    Given 系統存在保單 "P20260002"，保單狀態代碼為 "02" (LAPSED)
    When 操作人員送出保單 "P20260002" 扣款授權變更，銀行代碼為 "004"，帳號為 "987654321098"，單筆限額為 120000
    Then 系統應回傳狀態碼 200
    And 回應內容的 authStatus 應為 "PENDING_REVIEW" 且 requiresManagerApproval 應為 true
    And 前端畫面應顯示 data-testid 為 "pos02010-manager-approval-alert" 的主管覆核提醒區塊

  @validation-boundary
  Scenario: 已解約保單申請設定高額扣款帳號時仍應予拒絕
    Given 系統存在保單 "P20260099"，保單狀態代碼為 "09" (SURRENDERED)
    When 操作人員送出保單 "P20260099" 扣款授權變更，銀行代碼為 "004"，帳號為 "987654321098"，單筆限額為 150000
    Then 系統應回傳狀態碼 422 且錯誤代碼為 "ERR_POLICY_SURRENDERED"

  @security-authz
  Scenario: 唯讀客服角色嘗試修改扣款限額時應拒絕存取
    Given 操作人員改以唯讀角色 "ROLE_CS_VIEWER" 登入系統
    And 系統存在保單 "P20260001"，保單狀態代碼為 "01" (EFFECTIVE)
    When 操作人員送出保單 "P20260001" 扣款授權變更，銀行代碼為 "812"，帳號為 "123456789012"，單筆限額為 100000
    Then 系統應回傳狀態碼 403
