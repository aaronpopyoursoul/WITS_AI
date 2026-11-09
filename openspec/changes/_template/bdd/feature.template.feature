@{{FEATURE_ID}} @{{TICKET_ID}}
Feature: {{FEATURE_ID}} {{TITLE}}
  為了滿足業務作業需求並確保資料正確
  作為一名授權作業人員
  我希望能依規定完成查詢或異動作業

  Background:
    Given 測試環境基礎資料已準備完成
    And 操作人員已登入且具備對應操作角色權限

  @happy-path
  Scenario: 正常輸入資料並完成作業
    When 操作人員送出符合規定的請求資料
    Then 系統應回傳狀態碼 200 且處理結果符合預期

  @validation-boundary
  Scenario: 資料狀態或欄位格式不符規定時予以拒絕
    When 操作人員送出違反商業規則的請求資料
    Then 系統應拒絕處理並回傳對應的錯誤代碼

  @security-authz
  Scenario: 無修改權限的角色嘗試執行異動時予以拒絕
    Given 操作人員以唯讀角色登入系統
    When 操作人員嘗試送出修改請求
    Then 系統應回傳狀態碼 403
