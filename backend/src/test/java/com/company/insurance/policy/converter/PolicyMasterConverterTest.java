package com.company.insurance.policy.converter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.company.insurance.common.exception.BusinessRuleException;
import com.company.insurance.common.exception.ErrorCode;
import com.company.insurance.policy.entity.DTPOL001Entity;
import com.company.insurance.policy.enums.PolicyStatusEnum;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class PolicyMasterConverterTest {

    private final PolicyMasterConverter converter = new PolicyMasterConverter();

    @Test
    void shouldMapEffectiveCode() {
        assertThat(converter.toPolicyStatus(policy("01", "A120000789")))
                .isEqualTo(PolicyStatusEnum.EFFECTIVE);
    }

    @Test
    void shouldMapLapsedCode() {
        assertThat(converter.toPolicyStatus(policy("02", "A120000789")))
                .isEqualTo(PolicyStatusEnum.LAPSED);
    }

    @Test
    void shouldMapSurrenderedCode() {
        assertThat(converter.toPolicyStatus(policy("09", "A120000789")))
                .isEqualTo(PolicyStatusEnum.SURRENDERED);
    }

    @Test
    void shouldRejectUnknownStatusCode() {
        assertThatThrownBy(() -> converter.toPolicyStatus(policy("99", "A120000789")))
                .isInstanceOf(BusinessRuleException.class)
                .extracting(ex -> ((BusinessRuleException) ex).getErrorCode())
                .isEqualTo(ErrorCode.POLICY_STATUS_UNKNOWN);
    }

    @Test
    void shouldMaskMiddleDigitsOfHolderId() {
        DTPOL001Entity entity = policy("01", "A120000789");

        assertThat(converter.maskHolderId(entity)).isEqualTo("A12****789");
        assertThat(converter.effectiveDate(entity)).isEqualTo(LocalDate.of(2026, 1, 1));
    }

    @Test
    void shouldMaskThroughEndWhenIdShorterThanSeven() {
        assertThat(converter.maskHolderId(policy("01", "A123456"))).isEqualTo("A12****");
        assertThat(converter.maskHolderId(policy("01", "A1234"))).isEqualTo("A12**");
    }

    @Test
    void shouldLeaveShortIdUnmasked() {
        assertThat(converter.maskHolderId(policy("01", "A12"))).isEqualTo("A12");
    }

    private static DTPOL001Entity policy(String statusCode, String holderId) {
        DTPOL001Entity entity = new DTPOL001Entity();
        entity.setPolNo("P20260001");
        entity.setPolStsCd(statusCode);
        entity.setInsIdNo(holderId);
        entity.setEffDt(LocalDate.of(2026, 1, 1));
        return entity;
    }
}
