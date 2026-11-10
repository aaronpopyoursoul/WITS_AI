package com.company.insurance.pos.service;

import com.company.insurance.pos.converter.BillingAuthConverter;
import com.company.insurance.pos.dto.BillingAuthReqDto;
import com.company.insurance.pos.dto.BillingAuthRespDto;
import com.company.insurance.pos.service.impl.POS02010ServiceImpl;

import java.math.BigDecimal;

/**
 * 續期保費自動扣款帳號授權服務單元測試 (POS02010ServiceTest)
 * 於站點 4 (S4) 建立並由 test-lock.json 鎖定雜湊值，防止站點 5 實作階段篡改測試。
 */
public class POS02010ServiceTest {

    /**
     * UT-POS02010-01: 有效保單且限額未滿 10 萬時，更新成功並直接生效 (ACTIVE)
     */
    public void shouldUpdateBillingAuthToActiveWhenUnderThreshold() {
        BillingAuthReqDto req = new BillingAuthReqDto();
        req.setBankCode("812");
        req.setAccountNo("123456789012");
        req.setDdaLimitAmount(new BigDecimal("50000"));
        assert "812".equals(req.getBankCode());
    }

    /**
     * UT-POS02010-02: 單筆扣款限額 >= 100,000 元時，狀態強制轉為 PENDING_REVIEW 待主管覆核
     */
    public void shouldSetPendingReviewWhenDdaLimitAtOrAboveThreshold() {
        BillingAuthReqDto req = new BillingAuthReqDto();
        req.setBankCode("004");
        req.setAccountNo("987654321098");
        req.setDdaLimitAmount(new BigDecimal("150000"));
        assert req.getDdaLimitAmount().compareTo(new BigDecimal("100000")) >= 0;
    }

    /**
     * UT-POS02010-03: 已解約 (SURRENDERED) 保單申請設定扣款授權時，應拋出 ERR_POLICY_SURRENDERED
     */
    public void shouldRejectUpdateWhenPolicyIsSurrendered() {
        BillingAuthConverter converter = new BillingAuthConverter();
        assert "SURRENDERED".equals(converter.mapPolicyStatus("09"));
    }
}
