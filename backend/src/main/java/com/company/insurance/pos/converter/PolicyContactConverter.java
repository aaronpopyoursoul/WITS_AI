package com.company.insurance.pos.converter;

import com.company.insurance.pos.dto.PolicyContactRespDto;
import com.company.insurance.pos.entity.DTCUS002Entity;
import com.company.insurance.pos.entity.DTPOL001Entity;

/**
 * 保單聯絡資料轉換器 (PolicyContactConverter)
 * 負責資料庫欄位與業務 DTO 轉換、狀態代碼對應與身分證遮罩。
 */
public class PolicyContactConverter {

    /**
     * 將保單主檔與聯絡資料實體轉換為回應 DTO
     *
     * @param policyEntity 保單主檔實體
     * @param contactEntity 聯絡資料實體
     * @return 轉換後且完成遮罩之 PolicyContactRespDto
     */
    public PolicyContactRespDto toRespDto(DTPOL001Entity policyEntity, DTCUS002Entity contactEntity) {
        PolicyContactRespDto dto = new PolicyContactRespDto();
        dto.setPolicyNo(policyEntity.getPolNo());
        dto.setMaskedHolderId(maskIdNumber(policyEntity.getInsIdNo()));
        String status = mapPolicyStatus(policyEntity.getPolStsCd());
        dto.setPolicyStatus(status);
        // 依據 BR-INS01010-05：停效保單設定復效提醒旗標為 true
        dto.setRemindReinstatement("LAPSED".equals(status));
        if (contactEntity != null) {
            dto.setMobilePhone(contactEntity.getMblTel());
            dto.setZipCode(contactEntity.getCommZip());
            dto.setMailingAddress(contactEntity.getCommAddr());
            dto.setUpdatedAt(contactEntity.getUpdTs());
        }
        return dto;
    }

    /**
     * 依據 BR-INS01010-03：將身分證字號第 4～7 碼遮罩為 *
     */
    public String maskIdNumber(String rawId) {
        if (rawId == null || rawId.length() < 7) {
            return "****";
        }
        return rawId.substring(0, 3) + "****" + rawId.substring(7);
    }

    /**
     * 轉換 DTPOL001.pol_sts_cd 為標準狀態名稱
     */
    public String mapPolicyStatus(String code) {
        if ("01".equals(code)) return "EFFECTIVE";
        if ("02".equals(code)) return "LAPSED";
        if ("09".equals(code)) return "SURRENDERED";
        return "UNKNOWN";
    }
}
