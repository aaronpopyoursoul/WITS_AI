package com.company.insurance.pos.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 續期扣款授權檔實體 (DTPAY003)
 * 供 POS02010 續期保費自動扣款帳號授權作業使用。
 */
public class DTPAY003Entity {
    private String polNo;
    private String bnkCd;
    private String acctNo;
    private String authStsCd;
    private BigDecimal ddaLmtAmt;
    private String updUsrId;
    private LocalDateTime updTs;

    public String getPolNo() { return polNo; }
    public void setPolNo(String polNo) { this.polNo = polNo; }

    public String getBnkCd() { return bnkCd; }
    public void setBnkCd(String bnkCd) { this.bnkCd = bnkCd; }

    public String getAcctNo() { return acctNo; }
    public void setAcctNo(String acctNo) { this.acctNo = acctNo; }

    public String getAuthStsCd() { return authStsCd; }
    public void setAuthStsCd(String authStsCd) { this.authStsCd = authStsCd; }

    public BigDecimal getDdaLmtAmt() { return ddaLmtAmt; }
    public void setDdaLmtAmt(BigDecimal ddaLmtAmt) { this.ddaLmtAmt = ddaLmtAmt; }

    public String getUpdUsrId() { return updUsrId; }
    public void setUpdUsrId(String updUsrId) { this.updUsrId = updUsrId; }

    public LocalDateTime getUpdTs() { return updTs; }
    public void setUpdTs(LocalDateTime updTs) { this.updTs = updTs; }
}
