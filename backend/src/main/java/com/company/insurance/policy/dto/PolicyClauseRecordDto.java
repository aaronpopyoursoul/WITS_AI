package com.company.insurance.policy.dto;

import java.time.LocalDate;

public class PolicyClauseRecordDto {

    private String clauseCode;
    private String clauseName;
    private String clauseText;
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

    public String getClauseText() {
        return clauseText;
    }

    public void setClauseText(String clauseText) {
        this.clauseText = clauseText;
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
