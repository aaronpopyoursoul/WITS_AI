package com.company.insurance.pos.entity;

import java.time.LocalDateTime;

/**
 * 保戶聯絡資料檔實體 (DTCUS002)
 */
public class DTCUS002Entity {
    private String polNo;
    private String mblTel;
    private String commZip;
    private String commAddr;
    private String updUsrId;
    private LocalDateTime updTs;

    public String getPolNo() { return polNo; }
    public void setPolNo(String polNo) { this.polNo = polNo; }

    public String getMblTel() { return mblTel; }
    public void setMblTel(String mblTel) { this.mblTel = mblTel; }

    public String getCommZip() { return commZip; }
    public void setCommZip(String commZip) { this.commZip = commZip; }

    public String getCommAddr() { return commAddr; }
    public void setCommAddr(String commAddr) { this.commAddr = commAddr; }

    public String getUpdUsrId() { return updUsrId; }
    public void setUpdUsrId(String updUsrId) { this.updUsrId = updUsrId; }

    public LocalDateTime getUpdTs() { return updTs; }
    public void setUpdTs(LocalDateTime updTs) { this.updTs = updTs; }
}
