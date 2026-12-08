package com.company.insurance.policy.entity;

import java.time.LocalDate;

public class DTPOL001Entity {

    private String polNo;
    private String insIdNo;
    private String polStsCd;
    private LocalDate effDt;

    public String getPolNo() {
        return polNo;
    }

    public void setPolNo(String polNo) {
        this.polNo = polNo;
    }

    public String getInsIdNo() {
        return insIdNo;
    }

    public void setInsIdNo(String insIdNo) {
        this.insIdNo = insIdNo;
    }

    public String getPolStsCd() {
        return polStsCd;
    }

    public void setPolStsCd(String polStsCd) {
        this.polStsCd = polStsCd;
    }

    public LocalDate getEffDt() {
        return effDt;
    }

    public void setEffDt(LocalDate effDt) {
        this.effDt = effDt;
    }
}
