import { ref } from 'vue'
import type { ClaimablePolicyQueryResp, PolicyClauseQueryResp } from '@/types/policy-clause'

export function useINS02010() {
  const policyNo = ref('')
  const keyword = ref('')
  const result = ref<PolicyClauseQueryResp | null>(null)
  const errorMessage = ref('')
  const claimRequest = ref('')
  const claimable = ref<ClaimablePolicyQueryResp | null>(null)
  const claimableError = ref('')

  async function search(): Promise<void> {
    errorMessage.value = ''
    result.value = null
    const trimmedPolicyNo = policyNo.value.trim()
    if (trimmedPolicyNo === '') {
      errorMessage.value = '請輸入保單號碼'
      return
    }
    const trimmedKeyword = keyword.value.trim()
    const queryStr = trimmedKeyword ? `?keyword=${encodeURIComponent(trimmedKeyword)}` : ''
    const response = await fetch(`/api/v1/policies/${encodeURIComponent(trimmedPolicyNo)}/clauses${queryStr}`)
    if (response.status === 404) {
      errorMessage.value = '查無此保單號碼'
      return
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      errorMessage.value = body?.errorCode ?? '查詢失敗'
      return
    }
    result.value = await response.json()
  }

  async function searchClaimable(): Promise<void> {
    claimableError.value = ''
    claimable.value = null
    const trimmed = claimRequest.value.trim()
    if (trimmed === '') {
      claimableError.value = '請輸入理賠情境，例如：車禍'
      return
    }
    const params = new URLSearchParams({ claimRequest: trimmed })
    const response = await fetch(`/api/v1/policies/claimable?${params.toString()}`)
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      claimableError.value = body?.errorCode === 'ERR_CLAIM_REQUEST_TOO_LONG'
        ? '理賠情境不得超過 50 字'
        : (body?.errorCode ?? '查詢失敗')
      return
    }
    claimable.value = await response.json()
  }

  return {
    policyNo,
    keyword,
    result,
    errorMessage,
    search,
    claimRequest,
    claimable,
    claimableError,
    searchClaimable,
  }
}
