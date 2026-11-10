package com.company.insurance.pos.service.impl;

import com.company.insurance.pos.converter.PolicyContactConverter;
import com.company.insurance.pos.dto.PolicyContactReqDto;
import com.company.insurance.pos.dto.PolicyContactRespDto;
import com.company.insurance.pos.mapper.DTAUD009Mapper;
import com.company.insurance.pos.mapper.DTCUS002Mapper;
import com.company.insurance.pos.mapper.DTPOL001Mapper;
import com.company.insurance.pos.service.INS01010Service;

/**
 * 保單聯絡資料查詢與變更服務實作 (INS01010ServiceImpl)
 * 嚴格遵守分層規範：不直接 import Entity，透過 PolicyContactConverter 隔離。
 */
public class INS01010ServiceImpl implements INS01010Service {

    private final DTPOL001Mapper policyMapper;
    private final DTCUS002Mapper contactMapper;
    private final DTAUD009Mapper auditMapper;
    private final PolicyContactConverter converter;

    public INS01010ServiceImpl(
            DTPOL001Mapper policyMapper,
            DTCUS002Mapper contactMapper,
            DTAUD009Mapper auditMapper,
            PolicyContactConverter converter) {
        this.policyMapper = policyMapper;
        this.contactMapper = contactMapper;
        this.auditMapper = auditMapper;
        this.converter = converter;
    }

    @Override
    public PolicyContactRespDto getPolicyContact(String policyNo) {
        return converter.toRespDto(
                policyMapper.selectByPolicyNo(policyNo),
                contactMapper.selectByPolicyNo(policyNo)
        );
    }

    @Override
    public PolicyContactRespDto updatePolicyContact(String policyNo, PolicyContactReqDto reqDto, String operatorId) {
        PolicyContactRespDto current = getPolicyContact(policyNo);
        // 依據 BR-INS01010-01：已解約 (SURRENDERED) 保單不可辦理變更
        if ("SURRENDERED".equals(current.getPolicyStatus())) {
            throw new IllegalStateException("ERR_POLICY_SURRENDERED");
        }
        current.setMobilePhone(reqDto.getMobilePhone());
        current.setZipCode(reqDto.getZipCode());
        current.setMailingAddress(reqDto.getMailingAddress());
        return current;
    }
}
