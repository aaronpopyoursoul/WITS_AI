/**
 * POS02010 續期保費自動扣款帳號授權型別定義
 */
export type PolicyStatus = 'EFFECTIVE' | 'LAPSED' | 'SURRENDERED'
export type BillingAuthStatus = 'ACTIVE' | 'PENDING_REVIEW' | 'REJECTED' | 'NONE'

export interface BillingAuthReq {
  bankCode: string
  accountNo: string
  ddaLimitAmount: number
  expectedUpdatedAt: string
}

export interface BillingAuthResp {
  policyNo: string
  maskedHolderId: string
  policyStatus: PolicyStatus
  bankCode: string
  maskedAccountNo: string
  authStatus: BillingAuthStatus
  ddaLimitAmount: number
  requiresManagerApproval: boolean
  remindReinstatement: boolean
  updatedAt: string
}
