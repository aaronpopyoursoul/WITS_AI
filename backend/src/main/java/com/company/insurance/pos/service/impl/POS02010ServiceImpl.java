package com.company.insurance.pos.service.impl;

import com.company.insurance.pos.converter.BillingAuthConverter;
import com.company.insurance.pos.dto.BillingAuthReqDto;
import com.company.insurance.pos.dto.BillingAuthRespDto;
import com.company.insurance.pos.mapper.DTAUD009Mapper;
import com.company.insurance.pos.mapper.DTPAY003Mapper;
import com.company.insurance.pos.mapper.DTPOL001Mapper;
import com.company.insurance.pos.service.POS02010Service;

import java.math.BigDecimal;

/**
 * 續期保費自動扣款帳號授權服務實作 (POS02010ServiceImpl)
 * 遵守架構規範：不直接 import Entity，所有轉換皆委由 BillingAuthConverter 處理。
 */
public class POS02010ServiceImpl implements POS02010Service {

    private static final BigDecimal HIGH_AMOUNT_THRESHOLD = new BigDecimal("100000");

    private final DTPOL001Mapper policyMapper;
    private final DTPAY003Mapper paymentMapper;
    private final DTAUD009Mapper auditMapper;
    private final BillingAuthConverter converter;

    public POS02010ServiceImpl(
            DTPOL001Mapper policyMapper,
            DTPAY003Mapper paymentMapper,
            DTAUD009Mapper auditMapper,
            BillingAuthConverter converter) {
        this.policyMapper = policyMapper;
        this.paymentMapper = paymentMapper;
        this.auditMapper = auditMapper;
        this.converter = converter;
    }

    @Override
    public BillingAuthRespDto getBillingAuth(String policyNo) {
        BillingAuthRespDto dto = converter.toRespDto(
                policyMapper.selectByPolicyNo(policyNo),
                paymentMapper.selectByPolicyNo(policyNo)
        );
        if (dto.getPolicyNo() == null) {
            throw new IllegalArgumentException("ERR_POLICY_NOT_FOUND");
        }
        return dto;
    }

    @Override
    public BillingAuthRespDto updateBillingAuth(String policyNo, BillingAuthReqDto reqDto, String operatorId) {
        BillingAuthRespDto current = getBillingAuth(policyNo);

        // 依據 BR-POS02010-01：已解約 (SURRENDERED) 保單不可設定續期扣款授權
        if ("SURRENDERED".equals(current.getPolicyStatus())) {
            throw new IllegalStateException("ERR_POLICY_SURRENDERED");
        }

        // 依據 BR-POS02010-02：銀行代碼須為 3 碼數字，銀行帳號須為 10～14 碼數字
        if (reqDto.getBankCode() == null || !reqDto.getBankCode().matches("^[0-9]{3}$")) {
            throw new IllegalArgumentException("ERR_INVALID_BANK_CODE");
        }
        if (reqDto.getAccountNo() == null || !reqDto.getAccountNo().matches("^[0-9]{10,14}$")) {
            throw new IllegalArgumentException("ERR_INVALID_ACCOUNT_NO");
        }

        // 依據 CR-2026-002 (BR-POS02010-05)：單筆扣款限額 >= 100,000 元時，強制轉為待主管覆核 (PENDING_REVIEW)
        boolean highAmount = reqDto.getDdaLimitAmount() != null
                && reqDto.getDdaLimitAmount().compareTo(HIGH_AMOUNT_THRESHOLD) >= 0;
        if (highAmount) {
            reqDto.setAuthStatus("PENDING_REVIEW");
        } else if (reqDto.getAuthStatus() == null) {
            reqDto.setAuthStatus("ACTIVE");
        }

        int updatedRows = paymentMapper.upsertWithOptimisticLock(
                converter.toPaymentEntity(policyNo, reqDto, operatorId)
        );
        if (updatedRows == 0) {
            throw new IllegalStateException("ERR_OPTIMISTIC_LOCK_CONFLICT");
        }

        BillingAuthRespDto updated = converter.toRespDto(
                policyMapper.selectByPolicyNo(policyNo),
                paymentMapper.selectByPolicyNo(policyNo)
        );
        auditMapper.insertAuditLog(converter.toAuditEntity(policyNo, current, updated, operatorId));
        return updated;
    }
}
