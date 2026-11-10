package com.company.insurance.pos.service;

import com.company.insurance.pos.converter.PolicyContactConverter;
import com.company.insurance.pos.dto.PolicyContactReqDto;
import com.company.insurance.pos.dto.PolicyContactRespDto;
import com.company.insurance.pos.entity.DTAUD009Entity;
import com.company.insurance.pos.entity.DTCUS002Entity;
import com.company.insurance.pos.entity.DTPOL001Entity;
import com.company.insurance.pos.mapper.DTAUD009Mapper;
import com.company.insurance.pos.mapper.DTCUS002Mapper;
import com.company.insurance.pos.mapper.DTPOL001Mapper;
import com.company.insurance.pos.service.impl.INS01010ServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 保單聯絡資料變更服務單元測試 (INS01010ServiceTest — 迴歸測試案例)
 */
public class INS01010ServiceTest {

    private INS01010Service service;
    private final Map<String, DTPOL001Entity> policyStore = new HashMap<>();
    private final Map<String, DTCUS002Entity> contactStore = new HashMap<>();

    @BeforeEach
    void setUp() {
        DTPOL001Entity p1 = new DTPOL001Entity();
        p1.setPolNo("P20260001");
        p1.setInsIdNo("A123456789");
        p1.setPolStsCd("01");
        policyStore.put("P20260001", p1);

        DTPOL001Entity p2 = new DTPOL001Entity();
        p2.setPolNo("P20260002");
        p2.setInsIdNo("B223456789");
        p2.setPolStsCd("02");
        policyStore.put("P20260002", p2);

        DTPOL001Entity p99 = new DTPOL001Entity();
        p99.setPolNo("P20260099");
        p99.setInsIdNo("C198765432");
        p99.setPolStsCd("09");
        policyStore.put("P20260099", p99);

        DTPOL001Mapper policyMapper = policyStore::get;
        DTCUS002Mapper contactMapper = new DTCUS002Mapper() {
            @Override
            public DTCUS002Entity selectByPolicyNo(String polNo) {
                return contactStore.get(polNo);
            }

            @Override
            public int updateWithOptimisticLock(DTCUS002Entity entity) {
                contactStore.put(entity.getPolNo(), entity);
                return 1;
            }
        };
        DTAUD009Mapper auditMapper = (DTAUD009Entity entity) -> 1;

        service = new INS01010ServiceImpl(policyMapper, contactMapper, auditMapper, new PolicyContactConverter());
    }

    @Test
    @DisplayName("UT-INS01010-01 [Regression]: 有效保單更新聯絡資料成功且不顯示復效提醒")
    public void shouldUpdateContactWhenPolicyEffective() {
        PolicyContactReqDto req = new PolicyContactReqDto();
        req.setMobilePhone("0912345678");
        req.setZipCode("110");
        req.setMailingAddress("台北市信義區松仁路100號");

        PolicyContactRespDto resp = service.updatePolicyContact("P20260001", req, "EMP001");
        assertEquals("EFFECTIVE", resp.getPolicyStatus());
        assertFalse(resp.isRemindReinstatement());
    }

    @Test
    @DisplayName("UT-INS01010-02 [Regression]: 停效保單更新聯絡資料成功並回傳 remindReinstatement=true")
    public void shouldUpdateAndSetRemindFlagWhenPolicyLapsed() {
        PolicyContactReqDto req = new PolicyContactReqDto();
        req.setMobilePhone("0987654321");
        req.setZipCode("407");
        req.setMailingAddress("台中市西屯區台灣大道三段99號");

        PolicyContactRespDto resp = service.updatePolicyContact("P20260002", req, "EMP001");
        assertEquals("LAPSED", resp.getPolicyStatus());
        assertTrue(resp.isRemindReinstatement());
    }

    @Test
    @DisplayName("UT-INS01010-03 [Regression]: 已解約保單更新聯絡資料時應拋出 ERR_POLICY_SURRENDERED")
    public void shouldThrowWhenPolicySurrendered() {
        PolicyContactReqDto req = new PolicyContactReqDto();
        req.setMobilePhone("0912345678");
        req.setZipCode("110");
        req.setMailingAddress("台北市信義區松仁路100號");

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> service.updatePolicyContact("P20260099", req, "EMP001")
        );
        assertEquals("ERR_POLICY_SURRENDERED", ex.getMessage());
    }
}
