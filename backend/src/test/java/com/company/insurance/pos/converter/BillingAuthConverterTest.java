package com.company.insurance.pos.converter;

import com.company.insurance.pos.dto.BillingAuthRespDto;
import com.company.insurance.pos.entity.DTPAY003Entity;
import com.company.insurance.pos.entity.DTPOL001Entity;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 續期扣款授權轉換器單元測試 (BillingAuthConverterTest)
 * 於站點 4 (S4) 建立並由 test-lock.json 鎖定雜湊值。
 */
public class BillingAuthConverterTest {

    private final BillingAuthConverter converter = new BillingAuthConverter();

    @Test
    @DisplayName("UT-CONV-01: 驗證要保人身分證第 4～7 碼遮罩與銀行帳號前4後4遮罩規則")
    public void shouldMaskHolderIdAndBankAccountCorrectly() {
        DTPOL001Entity policy = new DTPOL001Entity();
        policy.setPolNo("P20260001");
        policy.setInsIdNo("A123456789");
        policy.setPolStsCd("01");

        DTPAY003Entity payment = new DTPAY003Entity();
        payment.setPolNo("P20260001");
        payment.setBnkCd("812");
        payment.setAcctNo("123456789012");
        payment.setAuthStsCd("A");
        payment.setDdaLmtAmt(new BigDecimal("50000"));

        BillingAuthRespDto dto = converter.toRespDto(policy, payment);
        assertEquals("A12****789", dto.getMaskedHolderId());
        assertEquals("1234****9012", dto.getMaskedAccountNo());
        assertEquals("EFFECTIVE", dto.getPolicyStatus());
        assertFalse(dto.isRequiresManagerApproval());
        assertFalse(dto.isRequiresReinstatementReminder());
    }

    @Test
    @DisplayName("UT-CONV-02: 驗證單筆扣款限額 >= 100,000 元且為停效保單時，回傳主管覆核與復效提醒旗標")
    public void shouldFlagManagerApprovalWhenLimitExceedsThreshold() {
        DTPOL001Entity policy = new DTPOL001Entity();
        policy.setPolNo("P20260002");
        policy.setInsIdNo("B223456789");
        policy.setPolStsCd("02");

        DTPAY003Entity payment = new DTPAY003Entity();
        payment.setPolNo("P20260002");
        payment.setBnkCd("004");
        payment.setAcctNo("987654321098");
        payment.setAuthStsCd("P");
        payment.setDdaLmtAmt(new BigDecimal("120000"));

        BillingAuthRespDto dto = converter.toRespDto(policy, payment);
        assertTrue(dto.isRequiresManagerApproval());
        assertTrue(dto.isRequiresReinstatementReminder());
        assertEquals("PENDING_REVIEW", dto.getAuthStatus());
    }
}
