package com.company.insurance.policy.dto;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class PolicyClauseQueryRespDto {

    private String policyNo;
    private String maskedHolderId;
    private String policyStatus;
    private LocalDate effectiveDate;
    private List<PolicyClauseItemDto> clauses = new ArrayList<>();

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

    public List<PolicyClauseItemDto> getClauses() {
        return clauses;
    }

    public void setClauses(List<PolicyClauseItemDto> clauses) {
        this.clauses = clauses;
    }

    public static class PolicyClauseItemDto {

        private String clauseCode;
        private String clauseName;
        private String excerpt;
        private int matchRank;
        private LocalDate applicableFrom;
        private LocalDate applicableTo;

        public String getClauseCode() {
            return clauseCode;
        }

        public void setClauseCode(String clauseCode) {
            this.clauseCode = clauseCode;
        }

        public String getClauseName() {
            return clauseName;
        }

        public void setClauseName(String clauseName) {
            this.clauseName = clauseName;
        }

        public String getExcerpt() {
            return excerpt;
        }

        public void setExcerpt(String excerpt) {
            this.excerpt = excerpt;
        }

        public int getMatchRank() {
            return matchRank;
        }

        public void setMatchRank(int matchRank) {
            this.matchRank = matchRank;
        }

        public LocalDate getApplicableFrom() {
            return applicableFrom;
        }

        public void setApplicableFrom(LocalDate applicableFrom) {
            this.applicableFrom = applicableFrom;
        }

        public LocalDate getApplicableTo() {
            return applicableTo;
        }

        public void setApplicableTo(LocalDate applicableTo) {
            this.applicableTo = applicableTo;
        }
    }
}
