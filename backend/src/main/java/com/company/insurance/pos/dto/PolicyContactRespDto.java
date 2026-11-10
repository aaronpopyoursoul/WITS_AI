package com.company.insurance.pos.dto;

import java.time.LocalDateTime;

/**
 * 保單聯絡資料回應 DTO (INS01010)
 */
public class PolicyContactRespDto {
    private String policyNo;
    private String maskedHolderId;
    private String policyStatus;
    private String mobilePhone;
    private String zipCode;
    private String mailingAddress;
    private boolean remindReinstatement;
    private LocalDateTime updatedAt;

    public String getPolicyNo() { return policyNo; }
    public void setPolicyNo(String policyNo) { this.policyNo = policyNo; }

    public String getMaskedHolderId() { return maskedHolderId; }
    public void setMaskedHolderId(String maskedHolderId) { this.maskedHolderId = maskedHolderId; }

    public String getPolicyStatus() { return policyStatus; }
    public void setPolicyStatus(String policyStatus) { this.policyStatus = policyStatus; }

    public String getMobilePhone() { return mobilePhone; }
    public void setMobilePhone(String mobilePhone) { this.mobilePhone = mobilePhone; }

    public String getZipCode() { return zipCode; }
    public void setZipCode(String zipCode) { this.zipCode = zipCode; }

    public String getMailingAddress() { return mailingAddress; }
    public void setMailingAddress(String mailingAddress) { this.mailingAddress = mailingAddress; }

    public boolean isRemindReinstatement() { return remindReinstatement; }
    public void setRemindReinstatement(boolean remindReinstatement) { this.remindReinstatement = remindReinstatement; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
