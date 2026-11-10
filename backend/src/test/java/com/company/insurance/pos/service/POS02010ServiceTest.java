package com.company.insurance.pos.service;

import com.company.insurance.pos.converter.BillingAuthConverter;
import com.company.insurance.pos.dto.BillingAuthReqDto;
import com.company.insurance.pos.dto.BillingAuthRespDto;
import com.company.insurance.pos.entity.DTAUD009Entity;
import com.company.insurance.pos.entity.DTPAY003Entity;
import com.company.insurance.pos.entity.DTPOL001Entity;
import com.company.insurance.pos.mapper.DTAUD009Mapper;
import com.company.insurance.pos.mapper.DTPAY003Mapper;
import com.company.insurance.pos.mapper.DTPOL001Mapper;
import com.company.insurance.pos.service.impl.POS02010ServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 續期保費自動扣款帳號授權服務單元測試 (POS02010ServiceTest)
 * 於站點 4 (S4) 建立並由 test-lock.json 鎖定雜湊值，防止站點 5 實作階段篡改測試。
 */
public class POS02010ServiceTest {

    private POS02010Service service;
    private final Map<String, DTPOL001Entity> policyStore = new HashMap<>();
    private final Map<String, DTPAY003Entity> paymentStore = new HashMap<>();

    @BeforeEach
    void setUp() {
        DTPOL001Entity p1 = new DTPOL001Entity();
        p1.setPolNo("P20260001");
        p1.setInsIdNo("A123456789");
        p1.setPolStsCd("01"); // EFFECTIVE
        policyStore.put("P20260001", p1);

        DTPOL001Entity p2 = new DTPOL001Entity();
        p2.setPolNo("P20260002");
        p2.setInsIdNo("B223456789");
        p2.setPolStsCd("02"); // LAPSED
        policyStore.put("P20260002", p2);

        DTPOL001Entity p99 = new DTPOL001Entity();
        p99.setPolNo("P20260099");
        p99.setInsIdNo("C198765432");
        p99.setPolStsCd("09"); // SURRENDERED
        policyStore.put("P20260099", p99);

        DTPOL001Mapper policyMapper = policyStore::get;
        DTPAY003Mapper paymentMapper = new DTPAY003Mapper() {
            @Override
            public DTPAY003Entity selectByPolicyNo(String polNo) {
                return paymentStore.get(polNo);
            }

            @Override
            public int upsertWithOptimisticLock(DTPAY003Entity entity) {
                paymentStore.put(entity.getPolNo(), entity);
                return 1;
            }
        };
        DTAUD009Mapper auditMapper = (DTAUD009Entity entity) -> 1;

        service = new POS02010ServiceImpl(policyMapper, paymentMapper, auditMapper, new BillingAuthConverter());
    }

    @Test
    @DisplayName("UT-POS02010-01 [NEW-2026-001]: 有效保單且限額未滿 10 萬時，更新成功並直接生效 (ACTIVE)")
    public void shouldUpdateBillingAuthToActiveWhenUnderThreshold() {
        BillingAuthReqDto req = new BillingAuthReqDto();
        req.setBankCode("812");
        req.setAccountNo("123456789012");
        req.setDdaLimitAmount(new BigDecimal("50000"));
        req.setExpectedUpdatedAt(LocalDateTime.now());

        BillingAuthRespDto resp = service.updateBillingAuth("P20260001", req, "EMP001");
        assertEquals("ACTIVE", resp.getAuthStatus());
        assertEquals("1234****9012", resp.getMaskedAccountNo());
        assertFalse(resp.isRequiresManagerApproval());
        assertFalse(resp.isRequiresReinstatementReminder());
    }

    @Test
    @DisplayName("UT-POS02010-02 [CR-2026-002]: 單筆扣款限額 >= 100,000 元時，強制轉為 PENDING_REVIEW 待主管覆核")
    public void shouldSetPendingReviewWhenDdaLimitAtOrAboveThreshold() {
        BillingAuthReqDto req = new BillingAuthReqDto();
        req.setBankCode("004");
        req.setAccountNo("987654321098");
        req.setDdaLimitAmount(new BigDecimal("120000"));
        req.setExpectedUpdatedAt(LocalDateTime.now());

        BillingAuthRespDto resp = service.updateBillingAuth("P20260002", req, "EMP001");
        assertEquals("PENDING_REVIEW", resp.getAuthStatus());
        assertTrue(resp.isRequiresManagerApproval());
        assertTrue(resp.isRequiresReinstatementReminder());
    }

    @Test
    @DisplayName("UT-POS02010-03 [CR-2026-003]: 已解約 (SURRENDERED) 保單申請設定扣款授權時，應拋出 ERR_POLICY_SURRENDERED")
    public void shouldRejectUpdateWhenPolicyIsSurrendered() {
        BillingAuthReqDto req = new BillingAuthReqDto();
        req.setBankCode("812");
        req.setAccountNo("123456789012");
        req.setDdaLimitAmount(new BigDecimal("50000"));

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> service.updateBillingAuth("P20260099", req, "EMP001")
        );
        assertEquals("ERR_POLICY_SURRENDERED", ex.getMessage());
    }
}
