package com.company.insurance.pos.entity;

import java.time.LocalDate;

/**
 * 保單主檔實體 (DTPOL001)
 * 僅供 Mapper 與 Converter 層存取，禁止直接暴露於 Service 與 Controller。
 */
public class DTPOL001Entity {
    private String polNo;
    private String insIdNo;
    private String polStsCd;
    private LocalDate effDt;

    public String getPolNo() { return polNo; }
    public void setPolNo(String polNo) { this.polNo = polNo; }

    public String getInsIdNo() { return insIdNo; }
    public void setInsIdNo(String insIdNo) { this.insIdNo = insIdNo; }

    public String getPolStsCd() { return polStsCd; }
    public void setPolStsCd(String polStsCd) { this.polStsCd = polStsCd; }

    public LocalDate getEffDt() { return effDt; }
    public void setEffDt(LocalDate effDt) { this.effDt = effDt; }
}
