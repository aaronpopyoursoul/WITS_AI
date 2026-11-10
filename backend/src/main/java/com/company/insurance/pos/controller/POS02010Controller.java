package com.company.insurance.pos.controller;

import com.company.insurance.pos.dto.BillingAuthReqDto;
import com.company.insurance.pos.dto.BillingAuthRespDto;
import com.company.insurance.pos.service.POS02010Service;

/**
 * 續期保費自動扣款帳號授權 API 控制器 (POS02010Controller)
 */
public class POS02010Controller {

    private final POS02010Service service;

    public POS02010Controller(POS02010Service service) {
        this.service = service;
    }

    public BillingAuthRespDto getBillingAuth(String policyNo) {
        return service.getBillingAuth(policyNo);
    }

    public BillingAuthRespDto updateBillingAuth(String policyNo, BillingAuthReqDto reqDto, String operatorId) {
        return service.updateBillingAuth(policyNo, reqDto, operatorId);
    }
}
