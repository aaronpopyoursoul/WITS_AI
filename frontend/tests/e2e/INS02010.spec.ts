import { expect, test } from '@playwright/test'

test.describe('INS02010 保單條款智慧查詢', () => {
  test('有效保單依條款代號顯示摘要與摘錄', async ({ page }) => {
    await page.goto('/policy-clauses')
    await page.getByTestId('ins02010-policy-no-input').fill('P20260001')
    await page.getByTestId('ins02010-keyword-input').fill('')
    await page.getByTestId('ins02010-search-btn').click()

    await expect(page.getByTestId('ins02010-policy-status')).toHaveText('有效')
    await expect(page.getByTestId('ins02010-effective-date')).toHaveText('2026-01-01')
    await expect(page.getByTestId('ins02010-masked-holder-id')).toHaveText('A12****789')
    await expect(page.getByTestId('ins02010-clause-row')).toHaveCount(2)
    await expect(page.getByTestId('ins02010-clause-excerpt').first()).toContainText('…')
    await expect(page.getByTestId('ins02010-error-message')).toHaveCount(0)
    await expect(page.getByTestId('ins02010-submit-btn')).toHaveCount(0)
  })

  test('關鍵字查詢依相符程度排列條款列', async ({ page }) => {
    await page.goto('/policy-clauses')
    await page.getByTestId('ins02010-policy-no-input').fill('P20260011')
    await page.getByTestId('ins02010-keyword-input').fill('傷害')
    await page.getByTestId('ins02010-search-btn').click()

    const rows = page.getByTestId('ins02010-clause-row')
    await expect(rows).toHaveCount(3)
    await expect(rows.nth(0)).toContainText('CL-01')
    await expect(rows.nth(1)).toContainText('CL-02')
    await expect(rows.nth(2)).toContainText('CL-03')
    await expect(page.getByTestId('ins02010-clause-excerpt').nth(2)).toContainText('傷害')
  })

  test('沒有適用條款時仍顯示保單摘要與空結果', async ({ page }) => {
    await page.goto('/policy-clauses')
    await page.getByTestId('ins02010-policy-no-input').fill('P20260014')
    await page.getByTestId('ins02010-search-btn').click()

    await expect(page.getByTestId('ins02010-policy-status')).toHaveText('有效')
    await expect(page.getByTestId('ins02010-effective-date')).toHaveText('2026-03-01')
    await expect(page.getByTestId('ins02010-masked-holder-id')).toHaveText('A12****789')
    await expect(page.getByTestId('ins02010-empty-result')).toBeVisible()
    await expect(page.getByTestId('ins02010-clause-row')).toHaveCount(0)
  })

  test('查無保單時只顯示錯誤訊息', async ({ page }) => {
    await page.goto('/policy-clauses')
    await page.getByTestId('ins02010-policy-no-input').fill('P20260000')
    await page.getByTestId('ins02010-search-btn').click()

    await expect(page.getByTestId('ins02010-error-message')).toBeVisible()
    await expect(page.getByTestId('ins02010-policy-status')).toHaveCount(0)
    await expect(page.getByTestId('ins02010-empty-result')).toHaveCount(0)
  })
})
