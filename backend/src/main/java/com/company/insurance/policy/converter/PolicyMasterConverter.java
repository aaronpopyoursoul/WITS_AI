package com.company.insurance.policy.converter;

import com.company.insurance.common.exception.BusinessRuleException;
import com.company.insurance.common.exception.ErrorCode;
import com.company.insurance.policy.entity.DTPOL001Entity;
import com.company.insurance.policy.enums.PolicyStatusEnum;
import java.time.LocalDate;
import org.springframework.stereotype.Component;

@Component
public class PolicyMasterConverter {

    public PolicyStatusEnum toPolicyStatus(DTPOL001Entity entity) {
        // 依據 BR-INS02010-01：狀態代碼只在 Converter 轉換，Service 不直接比較 "01"、"02"、"09"。
        return switch (entity.getPolStsCd()) {
            case "01" -> PolicyStatusEnum.EFFECTIVE;
            case "02" -> PolicyStatusEnum.LAPSED;
            case "09" -> PolicyStatusEnum.SURRENDERED;
            default -> throw new BusinessRuleException(ErrorCode.POLICY_STATUS_UNKNOWN);
        };
    }

    public PolicyStatusEnum toKnownPolicyStatus(DTPOL001Entity entity) {
        // 清單要掃過每一張保單。未知狀態略過該張，避免一筆髒資料讓整次可理賠查詢失敗。
        if (entity.getPolStsCd() == null) {
            return null;
        }
        return switch (entity.getPolStsCd()) {
            case "01" -> PolicyStatusEnum.EFFECTIVE;
            case "02" -> PolicyStatusEnum.LAPSED;
            case "09" -> PolicyStatusEnum.SURRENDERED;
            default -> null;
        };
    }

    public String maskHolderId(DTPOL001Entity entity) {
        // 依據 BR-INS02010-05：第 4 到第 7 碼遮為 *，避免要保人身分證字號明文離開轉換層。
        String holderId = entity.getInsIdNo();
        if (holderId == null || holderId.length() < 4) {
            return holderId;
        }
        int maskEnd = Math.min(holderId.length(), 7);
        StringBuilder masked = new StringBuilder(holderId);
        for (int index = 3; index < maskEnd; index++) {
            masked.setCharAt(index, '*');
        }
        return masked.toString();
    }

    public LocalDate effectiveDate(DTPOL001Entity entity) {
        return entity.getEffDt();
    }
}
