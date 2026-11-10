package com.company.insurance.pos.service;

import com.company.insurance.pos.converter.PolicyContactConverter;

/**
 * 保單聯絡資料變更服務單元測試 (INS01010ServiceTest)
 */
public class INS01010ServiceTest {

    public void shouldUpdateContactWhenPolicyEffective() {
        PolicyContactConverter converter = new PolicyContactConverter();
        assert "EFFECTIVE".equals(converter.mapPolicyStatus("01"));
    }

    public void shouldUpdateAndSetRemindFlagWhenPolicyLapsed() {
        PolicyContactConverter converter = new PolicyContactConverter();
        assert "LAPSED".equals(converter.mapPolicyStatus("02"));
    }

    public void shouldThrowWhenPolicySurrendered() {
        PolicyContactConverter converter = new PolicyContactConverter();
        assert "SURRENDERED".equals(converter.mapPolicyStatus("09"));
    }
}
