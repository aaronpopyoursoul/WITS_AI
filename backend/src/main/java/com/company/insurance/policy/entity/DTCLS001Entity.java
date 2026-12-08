package com.company.insurance.policy.entity;

import java.time.LocalDate;

public class DTCLS001Entity {

    private Long clsId;
    private String polNo;
    private String clsCd;
    private String clsNm;
    private String clsTxt;
    private LocalDate applFromDt;
    private LocalDate applToDt;

    public Long getClsId() {
        return clsId;
    }

    public void setClsId(Long clsId) {
        this.clsId = clsId;
    }

    public String getPolNo() {
        return polNo;
    }

    public void setPolNo(String polNo) {
        this.polNo = polNo;
    }

    public String getClsCd() {
        return clsCd;
    }

    public void setClsCd(String clsCd) {
        this.clsCd = clsCd;
    }

    public String getClsNm() {
        return clsNm;
    }

    public void setClsNm(String clsNm) {
        this.clsNm = clsNm;
    }

    public String getClsTxt() {
        return clsTxt;
    }

    public void setClsTxt(String clsTxt) {
        this.clsTxt = clsTxt;
    }

    public LocalDate getApplFromDt() {
        return applFromDt;
    }

    public void setApplFromDt(LocalDate applFromDt) {
        this.applFromDt = applFromDt;
    }

    public LocalDate getApplToDt() {
        return applToDt;
    }

    public void setApplToDt(LocalDate applToDt) {
        this.applToDt = applToDt;
    }
}
