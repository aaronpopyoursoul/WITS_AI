package com.company.insurance.pos.converter;

import com.company.insurance.pos.dto.BillingAuthReqDto;
import com.company.insurance.pos.dto.BillingAuthRespDto;
import com.company.insurance.pos.entity.DTAUD009Entity;
import com.company.insurance.pos.entity.DTPAY003Entity;
import com.company.insurance.pos.entity.DTPOL001Entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 續期扣款授權資料轉換器 (BillingAuthConverter)
 * 負責 DTPOL001 / DTPAY003 實體與 BillingAuthDto 之間的欄位對應、狀態轉換與銀行帳號遮罩。
 */
public class BillingAuthConverter {

    private static final BigDecimal HIGH_AMOUNT_THRESHOLD = new BigDecimal("100000");

    /**
     * 將保單主檔與扣款授權實體轉為回應 DTO
     */
    public BillingAuthRespDto toRespDto(DTPOL001Entity policy, DTPAY003Entity payment) {
        BillingAuthRespDto dto = new BillingAuthRespDto();
        dto.setPolicyNo(policy.getPolNo());
        dto.setMaskedHolderId(maskIdNumber(policy.getInsIdNo()));
        String status = mapPolicyStatus(policy.getPolStsCd());
        dto.setPolicyStatus(status);
        dto.setRemindReinstatement("LAPSED".equals(status));

        if (payment != null) {
            dto.setBankCode(payment.getBnkCd());
            dto.setMaskedAccountNo(maskBankAccount(payment.getAcctNo()));
            dto.setAuthStatus(mapAuthStatus(payment.getAuthStsCd()));
            dto.setDdaLimitAmount(payment.getDdaLmtAmt());
            dto.setUpdatedAt(payment.getUpdTs());
            boolean highAmount = payment.getDdaLmtAmt() != null
                    && payment.getDdaLmtAmt().compareTo(HIGH_AMOUNT_THRESHOLD) >= 0;
            dto.setRequiresManagerApproval(highAmount);
        }
        return dto;
    }

    /**
     * 將請求 DTO 轉換為 DTPAY003Entity 供資料庫寫入
     */
    public DTPAY003Entity toPaymentEntity(String policyNo, BillingAuthReqDto req, String operatorId) {
        DTPAY003Entity entity = new DTPAY003Entity();
        entity.setPolNo(policyNo);
        entity.setBnkCd(req.getBankCode());
        entity.setAcctNo(req.getAccountNo());
        entity.setAuthStsCd(mapAuthStatusToCode(req.getAuthStatus()));
        entity.setDdaLmtAmt(req.getDdaLimitAmount());
        entity.setUpdUsrId(operatorId);
        entity.setUpdTs(req.getExpectedUpdatedAt() != null ? req.getExpectedUpdatedAt() : LocalDateTime.now());
        return entity;
    }

    /**
     * 建立保全變更稽核紀錄實體（敏感帳號已遮罩）
     */
    public DTAUD009Entity toAuditEntity(String policyNo, BillingAuthRespDto before, BillingAuthRespDto after, String operatorId) {
        DTAUD009Entity audit = new DTAUD009Entity();
        audit.setPolNo(policyNo);
        audit.setChgType("BILLING_AUTH_UPDATE");
        audit.setBeforeJson(before != null ? before.getBankCode() + ":" + before.getMaskedAccountNo() : "NONE");
        audit.setAfterJson(after.getBankCode() + ":" + after.getMaskedAccountNo());
        audit.setOprUsrId(operatorId);
        audit.setCreatedAt(LocalDateTime.now());
        return audit;
    }

    /**
     * 依據個資規範：銀行帳號僅保留前 4 碼與後 4 碼，中間遮罩為 ****
     */
    public String maskBankAccount(String rawAcct) {
        if (rawAcct == null || rawAcct.length() < 10) {
            return "****";
        }
        return rawAcct.substring(0, 4) + "****" + rawAcct.substring(rawAcct.length() - 4);
    }

    /**
     * 依據 BR-POS02010-03：要保人身分證字號第 4～7 碼遮罩為 *
     */
    public String maskIdNumber(String rawId) {
        if (rawId == null || rawId.length() < 7) {
            return "****";
        }
        return rawId.substring(0, 3) + "****" + rawId.substring(7);
    }

    public String mapPolicyStatus(String code) {
        if ("01".equals(code)) return "EFFECTIVE";
        if ("02".equals(code)) return "LAPSED";
        if ("09".equals(code)) return "SURRENDERED";
        return "UNKNOWN";
    }

    public String mapAuthStatus(String code) {
        if ("A".equals(code)) return "ACTIVE";
        if ("P".equals(code)) return "PENDING_REVIEW";
        if ("R".equals(code)) return "REJECTED";
        return "NONE";
    }

    public String mapAuthStatusToCode(String status) {
        if ("ACTIVE".equals(status)) return "A";
        if ("PENDING_REVIEW".equals(status)) return "P";
        if ("REJECTED".equals(status)) return "R";
        return "P";
    }
}
