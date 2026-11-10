package com.company.insurance.pos.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 續期保費自動扣款帳號授權更新請求 DTO (POS02010)
 */
public class BillingAuthReqDto {
    private String bankCode;
    private String accountNo;
    private String authStatus;
    private BigDecimal ddaLimitAmount;
    private LocalDateTime expectedUpdatedAt;

    public String getBankCode() { return bankCode; }
    public void setBankCode(String bankCode) { this.bankCode = bankCode; }

    public String getAccountNo() { return accountNo; }
    public void setAccountNo(String accountNo) { this.accountNo = accountNo; }

    public String getAuthStatus() { return authStatus; }
    public void setAuthStatus(String authStatus) { this.authStatus = authStatus; }

    public BigDecimal getDdaLimitAmount() { return ddaLimitAmount; }
    public void setDdaLimitAmount(BigDecimal ddaLimitAmount) { this.ddaLimitAmount = ddaLimitAmount; }

    public LocalDateTime getExpectedUpdatedAt() { return expectedUpdatedAt; }
    public void setExpectedUpdatedAt(LocalDateTime expectedUpdatedAt) { this.expectedUpdatedAt = expectedUpdatedAt; }
}
