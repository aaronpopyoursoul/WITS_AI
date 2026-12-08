package com.company.insurance.policy.dto;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class ClaimablePolicyQueryRespDto {

    private String claimRequest;
    private List<ClaimablePolicyItemDto> policies = new ArrayList<>();

    public String getClaimRequest() {
        return claimRequest;
    }

    public void setClaimRequest(String claimRequest) {
        this.claimRequest = claimRequest;
    }

    public List<ClaimablePolicyItemDto> getPolicies() {
        return policies;
    }

    public void setPolicies(List<ClaimablePolicyItemDto> policies) {
        this.policies = policies;
    }

    public static class ClaimablePolicyItemDto {

        private String policyNo;
        private String maskedHolderId;
        private String policyStatus;
        private LocalDate effectiveDate;
        private int matchRank;
        private String matchedClauseCode;
        private String matchedClauseName;

        public String getPolicyNo() {
            return policyNo;
        }

        public void setPolicyNo(String policyNo) {
            this.policyNo = policyNo;
        }

        public String getMaskedHolderId() {
            return maskedHolderId;
        }

        public void setMaskedHolderId(String maskedHolderId) {
            this.maskedHolderId = maskedHolderId;
        }

        public String getPolicyStatus() {
            return policyStatus;
        }

        public void setPolicyStatus(String policyStatus) {
            this.policyStatus = policyStatus;
        }

        public LocalDate getEffectiveDate() {
            return effectiveDate;
        }

        public void setEffectiveDate(LocalDate effectiveDate) {
            this.effectiveDate = effectiveDate;
        }

        public int getMatchRank() {
            return matchRank;
        }

        public void setMatchRank(int matchRank) {
            this.matchRank = matchRank;
        }

        public String getMatchedClauseCode() {
            return matchedClauseCode;
        }

        public void setMatchedClauseCode(String matchedClauseCode) {
            this.matchedClauseCode = matchedClauseCode;
        }

        public String getMatchedClauseName() {
            return matchedClauseName;
        }

        public void setMatchedClauseName(String matchedClauseName) {
            this.matchedClauseName = matchedClauseName;
        }
    }
}
