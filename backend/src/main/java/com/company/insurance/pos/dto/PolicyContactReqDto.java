package com.company.insurance.pos.dto;

import java.time.LocalDateTime;

/**
 * 保單聯絡資料更新請求 DTO (INS01010)
 */
public class PolicyContactReqDto {
    private String mobilePhone;
    private String zipCode;
    private String mailingAddress;
    private LocalDateTime expectedUpdatedAt;

    public String getMobilePhone() { return mobilePhone; }
    public void setMobilePhone(String mobilePhone) { this.mobilePhone = mobilePhone; }

    public String getZipCode() { return zipCode; }
    public void setZipCode(String zipCode) { this.zipCode = zipCode; }

    public String getMailingAddress() { return mailingAddress; }
    public void setMailingAddress(String mailingAddress) { this.mailingAddress = mailingAddress; }

    public LocalDateTime getExpectedUpdatedAt() { return expectedUpdatedAt; }
    public void setExpectedUpdatedAt(LocalDateTime expectedUpdatedAt) { this.expectedUpdatedAt = expectedUpdatedAt; }
}
