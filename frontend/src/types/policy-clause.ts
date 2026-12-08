export interface PolicyClauseItem {
  clauseCode: string
  clauseName: string
  excerpt: string
  matchRank: number
  applicableFrom: string
  applicableTo: string | null
}

export interface PolicyClauseQueryResp {
  policyNo: string
  maskedHolderId: string
  policyStatus: 'EFFECTIVE' | 'LAPSED' | 'SURRENDERED'
  effectiveDate: string
  clauses: PolicyClauseItem[]
}

export interface ClaimablePolicyItem {
  policyNo: string
  maskedHolderId: string
  policyStatus: 'EFFECTIVE' | 'LAPSED' | 'SURRENDERED'
  effectiveDate: string
  matchRank: number
  matchedClauseCode: string
  matchedClauseName: string
}

export interface ClaimablePolicyQueryResp {
  claimRequest: string
  policies: ClaimablePolicyItem[]
}
