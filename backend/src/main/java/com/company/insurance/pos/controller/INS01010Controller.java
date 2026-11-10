package com.company.insurance.pos.controller;

import com.company.insurance.pos.dto.PolicyContactReqDto;
import com.company.insurance.pos.dto.PolicyContactRespDto;
import com.company.insurance.pos.service.INS01010Service;

/**
 * 保單聯絡資料查詢與變更 API 控制器 (INS01010Controller)
 */
public class INS01010Controller {

    private final INS01010Service service;

    public INS01010Controller(INS01010Service service) {
        this.service = service;
    }

    public PolicyContactRespDto getContact(String policyNo) {
        return service.getPolicyContact(policyNo);
    }

    public PolicyContactRespDto updateContact(String policyNo, PolicyContactReqDto reqDto, String operatorId) {
        return service.updatePolicyContact(policyNo, reqDto, operatorId);
    }
}
