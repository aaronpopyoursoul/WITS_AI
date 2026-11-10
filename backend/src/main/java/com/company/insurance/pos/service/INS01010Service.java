package com.company.insurance.pos.service;

import com.company.insurance.pos.dto.PolicyContactReqDto;
import com.company.insurance.pos.dto.PolicyContactRespDto;

/**
 * 保單聯絡資料查詢與變更服務介面 (INS01010)
 */
public interface INS01010Service {
    PolicyContactRespDto getPolicyContact(String policyNo);
    PolicyContactRespDto updatePolicyContact(String policyNo, PolicyContactReqDto reqDto, String operatorId);
}
