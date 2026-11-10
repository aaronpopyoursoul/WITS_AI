@POS02010 @CR-2026-003
Feature: POS02010 停效保單扣款授權變更復效提醒與護欄防呆驗證
  為了讓停效保戶更新扣款帳號時能同步獲知復效提醒並確保系統分層合規
  作為一名保全櫃檯經辦人員 (ROLE_POS_OFFICER)
  我希望能為停效保單更新扣款帳號並看到復效提醒訊息

  Background:
    Given 操作人員已登入且具備 "ROLE_POS_OFFICER" 權限

  @happy-path @cr-delta
  Scenario: 停效保單更新扣款帳號成功並顯示復效提醒訊息
    Given 系統存在保單 "P20260002"，保單狀態代碼為 "02" (LAPSED)
    When 操作人員送出保單 "P20260002" 扣款授權變更，銀行代碼為 "812"，帳號為 "123456789012"，單筆限額為 50000
    Then 系統應回傳狀態碼 200
    And 回應內容的 policyStatus 應為 "LAPSED" 且 remindReinstatement 應為 true
    And 前端畫面應顯示 data-testid 為 "pos02010-reinstatement-alert" 的復效提醒區塊

  @validation-boundary
  Scenario: 已解約保單申請變更扣款帳號時應予拒絕
    Given 系統存在保單 "P20260099"，保單狀態代碼為 "09" (SURRENDERED)
    When 操作人員送出保單 "P20260099" 扣款授權變更，銀行代碼為 "812"，帳號為 "123456789012"，單筆限額為 50000
    Then 系統應回傳狀態碼 422 且錯誤代碼為 "ERR_POLICY_SURRENDERED"
