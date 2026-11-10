package com.company.insurance.pos.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 續期保費自動扣款帳號授權回應 DTO (POS02010)
 */
public class BillingAuthRespDto {
    private String policyNo;
    private String maskedHolderId;
    private String policyStatus;
    private String bankCode;
    private String maskedAccountNo;
    private String authStatus;
    private BigDecimal ddaLimitAmount;
    private boolean requiresManagerApproval;
    private boolean remindReinstatement;
    private LocalDateTime updatedAt;

    public String getPolicyNo() { return policyNo; }
    public void setPolicyNo(String policyNo) { this.policyNo = policyNo; }

    public String getMaskedHolderId() { return maskedHolderId; }
    public void setMaskedHolderId(String maskedHolderId) { this.maskedHolderId = maskedHolderId; }

    public String getPolicyStatus() { return policyStatus; }
    public void setPolicyStatus(String policyStatus) { this.policyStatus = policyStatus; }

    public String getBankCode() { return bankCode; }
    public void setBankCode(String bankCode) { this.bankCode = bankCode; }

    public String getMaskedAccountNo() { return maskedAccountNo; }
    public void setMaskedAccountNo(String maskedAccountNo) { this.maskedAccountNo = maskedAccountNo; }

    public String getAuthStatus() { return authStatus; }
    public void setAuthStatus(String authStatus) { this.authStatus = authStatus; }

    public BigDecimal getDdaLimitAmount() { return ddaLimitAmount; }
    public void setDdaLimitAmount(BigDecimal ddaLimitAmount) { this.ddaLimitAmount = ddaLimitAmount; }

    public boolean isRequiresManagerApproval() { return requiresManagerApproval; }
    public void setRequiresManagerApproval(boolean requiresManagerApproval) { this.requiresManagerApproval = requiresManagerApproval; }

    public boolean isRequiresReinstatementReminder() { return remindReinstatement; }
    public void setRemindReinstatement(boolean remindReinstatement) { this.remindReinstatement = remindReinstatement; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
