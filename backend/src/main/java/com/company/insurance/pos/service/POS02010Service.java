package com.company.insurance.pos.service;

import com.company.insurance.pos.dto.BillingAuthReqDto;
import com.company.insurance.pos.dto.BillingAuthRespDto;

/**
 * 續期保費自動扣款帳號授權服務介面 (POS02010)
 */
public interface POS02010Service {
    BillingAuthRespDto getBillingAuth(String policyNo);
    BillingAuthRespDto updateBillingAuth(String policyNo, BillingAuthReqDto reqDto, String operatorId);
}
