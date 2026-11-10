/**
 * POS02010 續期保費自動扣款帳號授權 Playwright E2E 驗收測試規格
 * 鎖定於 test-lock.json，驗證 data-testid 屬性與畫面互動行為。
 */
export const pos02010E2eScenarios = [
  {
    id: 'E2E-POS02010-01',
    title: '有效保單設定一般額度扣款帳號應立即生效',
    testIds: [
      'pos02010-policy-no-input',
      'pos02010-search-btn',
      'pos02010-bank-code-input',
      'pos02010-account-no-input',
      'pos02010-limit-amount-input',
      'pos02010-submit-btn',
    ],
  },
  {
    id: 'E2E-POS02010-02',
    title: '單筆扣款限額達 10 萬以上應顯示待主管覆核提示框',
    expectedAlertTestId: 'pos02010-manager-approval-alert',
  },
]
