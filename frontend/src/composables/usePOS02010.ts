import { ref, computed } from 'vue'
import type { BillingAuthReq, BillingAuthResp } from '@/types/billing-auth'

/**
 * POS02010 續期保費自動扣款帳號授權組合式函式
 * @returns 畫面響應式狀態與查詢、更新方法
 */
export function usePOS02010() {
  const billingAuth = ref<BillingAuthResp | null>(null)
  const isLoading = ref(false)
  const errorMessage = ref('')

  // 依據 CR-2026-002：是否顯示高額扣款主管覆核提示框
  const showManagerApprovalAlert = computed(
    () => billingAuth.value?.requiresManagerApproval === true
  )

  // 依據停效狀態：是否顯示復效提醒提示框
  const showReinstatementAlert = computed(
    () => billingAuth.value?.remindReinstatement === true
  )

  /**
   * 依保單號碼查詢續期扣款授權資料
   * @param policyNo 保單號碼
   */
  async function fetchBillingAuth(policyNo: string): Promise<void> {
    isLoading.value = true
    errorMessage.value = ''
    try {
      const resp = await fetch(`/api/v1/policies/${encodeURIComponent(policyNo)}/billing-auth`)
      if (!resp.ok) {
        errorMessage.value = `查詢失敗 (${resp.status})`
        return
      }
      billingAuth.value = (await resp.json()) as BillingAuthResp
    } finally {
      isLoading.value = false
    }
  }

  /**
   * 送出續期扣款授權變更申請
   * @param policyNo 保單號碼
   * @param payload 更新請求內容
   */
  async function submitBillingAuth(policyNo: string, payload: BillingAuthReq): Promise<void> {
    isLoading.value = true
    errorMessage.value = ''
    try {
      const resp = await fetch(`/api/v1/policies/${encodeURIComponent(policyNo)}/billing-auth`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ code: 'ERR_UNKNOWN' }))
        errorMessage.value = err.code || `更新失敗 (${resp.status})`
        return
      }
      billingAuth.value = (await resp.json()) as BillingAuthResp
    } finally {
      isLoading.value = false
    }
  }

  return {
    billingAuth,
    isLoading,
    errorMessage,
    showManagerApprovalAlert,
    showReinstatementAlert,
    fetchBillingAuth,
    submitBillingAuth,
  }
}
