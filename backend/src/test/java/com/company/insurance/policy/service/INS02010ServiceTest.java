package com.company.insurance.policy.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import com.company.insurance.common.exception.BusinessRuleException;
import com.company.insurance.common.exception.ErrorCode;
import com.company.insurance.policy.converter.PolicyClauseConverter;
import com.company.insurance.policy.converter.PolicyMasterConverter;
import com.company.insurance.policy.dto.PolicyClauseQueryReqDto;
import com.company.insurance.policy.dto.PolicyClauseQueryRespDto;
import com.company.insurance.policy.dto.PolicyClauseRecordDto;
import com.company.insurance.policy.entity.DTCLS001Entity;
import com.company.insurance.policy.entity.DTPOL001Entity;
import com.company.insurance.policy.enums.PolicyStatusEnum;
import com.company.insurance.policy.mapper.DTCLS001Mapper;
import com.company.insurance.policy.mapper.DTPOL001Mapper;
import com.company.insurance.policy.service.impl.INS02010ServiceImpl;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class INS02010ServiceTest {

    private static final Clock CLOCK = Clock.fixed(
            LocalDate.of(2026, 11, 15).atStartOfDay(ZoneId.of("Asia/Taipei")).toInstant(),
            ZoneId.of("Asia/Taipei"));
    private static final String BODY_WINDOW =
            "一二三四五六七八九十甲乙丙丁戊己庚辛壬癸子丑寅卯辰傷害巳午未申酉戌亥天地玄黃宇宙洪荒日月盈昃辰宿";
    private static final String BODY_EXCERPT =
            "…六七八九十甲乙丙丁戊己庚辛壬癸子丑寅卯辰傷害巳午未申酉戌亥天地玄黃宇宙洪荒日月盈昃辰…";

    @Mock
    private DTPOL001Mapper policyMapper;
    @Mock
    private DTCLS001Mapper clauseMapper;
    @Mock
    private PolicyMasterConverter masterConverter;
    @Mock
    private PolicyClauseConverter clauseConverter;

    private INS02010ServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new INS02010ServiceImpl(
                policyMapper, clauseMapper, masterConverter, clauseConverter, CLOCK);
    }

    @Test
    void shouldListApplicableClausesByCodeWithoutKeyword() {
        stubConverters();
        when(policyMapper.selectByPolicyNo("P20260001")).thenReturn(policy("P20260001", "01", LocalDate.of(2026, 1, 1)));
        when(clauseMapper.selectByPolicyNo("P20260001")).thenReturn(List.of(
                clause("CL-B", "醫療給付", "短文", LocalDate.of(2026, 1, 1), null),
                clause("CL-NEW", "未生效條款", "尚未生效", LocalDate.of(2026, 11, 16), null),
                clause("CL-A", "意外傷害", "甲".repeat(90), LocalDate.of(2026, 11, 15), LocalDate.of(2026, 11, 15)),
                clause("CL-OLD", "舊條款", "已過期", LocalDate.of(2026, 1, 1), LocalDate.of(2026, 11, 14))));

        PolicyClauseQueryRespDto response = service.query(request("P20260001", null));

        assertThat(response.getPolicyNo()).isEqualTo("P20260001");
        assertThat(response.getPolicyStatus()).isEqualTo("EFFECTIVE");
        assertThat(response.getEffectiveDate()).isEqualTo(LocalDate.of(2026, 1, 1));
        assertThat(response.getMaskedHolderId()).isEqualTo("A12****789");
        assertThat(response.getMaskedHolderId()).doesNotContain("0000");
        assertThat(response.getClauses())
                .extracting("clauseCode", "matchRank", "excerpt")
                .containsExactly(
                        tuple("CL-A", 0, "甲".repeat(80) + "…"),
                        tuple("CL-B", 0, "短文"));
        verify(clauseMapper).selectByPolicyNo("P20260001");
        verifyNoMoreInteractions(clauseMapper);
    }

    @Test
    void shouldQueryLapsedPolicy() {
        stubConverters();
        when(policyMapper.selectByPolicyNo("P20260002")).thenReturn(policy("P20260002", "02", LocalDate.of(2026, 1, 1)));
        when(clauseMapper.selectByPolicyNo("P20260002")).thenReturn(List.of(
                clause("CL-B", "醫療給付", "短文", LocalDate.of(2026, 1, 1), null)));

        PolicyClauseQueryRespDto response = service.query(request("P20260002", null));

        assertThat(response.getPolicyStatus()).isEqualTo(PolicyStatusEnum.LAPSED.name());
        assertThat(response.getClauses()).extracting("clauseCode").containsExactly("CL-B");
    }

    @Test
    void shouldQuerySurrenderedPolicy() {
        stubConverters();
        when(policyMapper.selectByPolicyNo("P20260003")).thenReturn(policy("P20260003", "09", LocalDate.of(2026, 1, 1)));
        when(clauseMapper.selectByPolicyNo("P20260003")).thenReturn(List.of(
                clause("CL-B", "醫療給付", "短文", LocalDate.of(2026, 1, 1), null)));

        PolicyClauseQueryRespDto response = service.query(request("P20260003", null));

        assertThat(response.getPolicyStatus()).isEqualTo(PolicyStatusEnum.SURRENDERED.name());
        assertThat(response.getClauses()).extracting("clauseCode").containsExactly("CL-B");
    }

    @Test
    void shouldRankKeywordMatches() {
        stubConverters();
        when(policyMapper.selectByPolicyNo("P20260011")).thenReturn(policy("P20260011", "01", LocalDate.of(2026, 1, 1)));
        when(clauseMapper.selectByPolicyNo("P20260011")).thenReturn(List.of(
                clause("CL-02", "意外傷害", "丙".repeat(10), LocalDate.of(2026, 1, 1), null),
                clause("CL-04", "保費豁免", "無此關鍵字", LocalDate.of(2026, 1, 1), null),
                clause("CL-01", "傷害", "傷害" + "乙".repeat(90), LocalDate.of(2026, 1, 1), null),
                clause("CL-03", "醫療給付", BODY_WINDOW, LocalDate.of(2026, 1, 1), null)));

        PolicyClauseQueryRespDto response = service.query(request("P20260011", "  傷害  "));

        assertThat(response.getClauses())
                .extracting("clauseCode", "matchRank", "excerpt")
                .containsExactly(
                        tuple("CL-01", 1, "傷害" + "乙".repeat(78) + "…"),
                        tuple("CL-02", 2, "丙".repeat(10)),
                        tuple("CL-03", 3, BODY_EXCERPT));
        assertThat(response.getClauses())
                .extracting("excerpt")
                .noneMatch(excerpt -> String.valueOf(excerpt).contains("乙".repeat(90)));
    }

    @Test
    void shouldReturnEmptyListWhenNoClauseIsApplicable() {
        stubConverters();
        when(policyMapper.selectByPolicyNo("P20260014"))
                .thenReturn(policy("P20260014", "01", LocalDate.of(2026, 3, 1)));
        when(clauseMapper.selectByPolicyNo("P20260014")).thenReturn(List.of(
                clause("CL-OLD", "舊條款", "已過期", LocalDate.of(2026, 1, 1), LocalDate.of(2026, 11, 14))));

        PolicyClauseQueryRespDto response = service.query(request("P20260014", null));

        assertThat(response.getPolicyStatus()).isEqualTo("EFFECTIVE");
        assertThat(response.getEffectiveDate()).isEqualTo(LocalDate.of(2026, 3, 1));
        assertThat(response.getMaskedHolderId()).isEqualTo("A12****789");
        assertThat(response.getClauses()).isEmpty();
    }

    @Test
    void shouldReturnEmptyListWhenKeywordMisses() {
        stubConverters();
        when(policyMapper.selectByPolicyNo("P20260013")).thenReturn(policy("P20260013", "01", LocalDate.of(2026, 1, 1)));
        when(clauseMapper.selectByPolicyNo("P20260013")).thenReturn(List.of(
                clause("CL-B", "醫療給付", "短文", LocalDate.of(2026, 1, 1), null)));

        PolicyClauseQueryRespDto response = service.query(request("P20260013", "不存在的詞"));

        assertThat(response.getPolicyNo()).isEqualTo("P20260013");
        assertThat(response.getClauses()).isEmpty();
    }

    @Test
    void shouldTreatBlankKeywordAsNoFilter() {
        stubConverters();
        when(policyMapper.selectByPolicyNo("P20260001")).thenReturn(policy("P20260001", "01", LocalDate.of(2026, 1, 1)));
        when(clauseMapper.selectByPolicyNo("P20260001")).thenReturn(List.of(
                clause("CL-B", "醫療給付", "短文", LocalDate.of(2026, 1, 1), null),
                clause("CL-A", "意外傷害", "甲".repeat(90), LocalDate.of(2026, 11, 15), LocalDate.of(2026, 11, 15))));

        PolicyClauseQueryRespDto response = service.query(request("P20260001", "   "));

        assertThat(response.getClauses())
                .extracting("clauseCode", "matchRank")
                .containsExactly(tuple("CL-A", 0), tuple("CL-B", 0));
    }

    @Test
    void shouldTreatPercentSignAsLiteral() {
        stubConverters();
        when(policyMapper.selectByPolicyNo("P20260012")).thenReturn(policy("P20260012", "01", LocalDate.of(2026, 1, 1)));
        when(clauseMapper.selectByPolicyNo("P20260012")).thenReturn(List.of(
                clause("CL-PCT", "比例說明", "費率10%起", LocalDate.of(2026, 1, 1), null),
                clause("CL-U", "A_B項目", "底線說明", LocalDate.of(2026, 1, 1), null),
                clause("CL-TXT", "其他說明", "一般文字", LocalDate.of(2026, 1, 1), null)));

        PolicyClauseQueryRespDto response = service.query(request("P20260012", "%"));

        assertThat(response.getClauses())
                .extracting("clauseCode", "matchRank", "excerpt")
                .containsExactly(tuple("CL-PCT", 3, "費率10%起"));
        verify(clauseMapper).selectByPolicyNo("P20260012");
        verifyNoMoreInteractions(clauseMapper);
    }

    @Test
    void shouldTreatUnderscoreAsLiteral() {
        stubConverters();
        when(policyMapper.selectByPolicyNo("P20260012")).thenReturn(policy("P20260012", "01", LocalDate.of(2026, 1, 1)));
        when(clauseMapper.selectByPolicyNo("P20260012")).thenReturn(List.of(
                clause("CL-PCT", "比例說明", "費率10%起", LocalDate.of(2026, 1, 1), null),
                clause("CL-U", "A_B項目", "底線說明", LocalDate.of(2026, 1, 1), null),
                clause("CL-TXT", "其他說明", "一般文字", LocalDate.of(2026, 1, 1), null)));

        PolicyClauseQueryRespDto response = service.query(request("P20260012", "_"));

        assertThat(response.getClauses())
                .extracting("clauseCode", "matchRank", "excerpt")
                .containsExactly(tuple("CL-U", 2, "底線說明"));
    }

    @Test
    void shouldRejectMissingPolicy() {
        when(policyMapper.selectByPolicyNo("P20260000")).thenReturn(null);

        assertThatThrownBy(() -> service.query(request("P20260000", null)))
                .isInstanceOf(BusinessRuleException.class)
                .extracting(ex -> ((BusinessRuleException) ex).getErrorCode())
                .isEqualTo(ErrorCode.POLICY_NOT_FOUND);
        verify(policyMapper).selectByPolicyNo("P20260000");
        verifyNoMoreInteractions(policyMapper, clauseMapper);
    }

    @Test
    void shouldRejectUnknownPolicyStatus() {
        stubConverters();
        when(policyMapper.selectByPolicyNo("P20260077")).thenReturn(policy("P20260077", "99", LocalDate.of(2026, 1, 1)));

        assertThatThrownBy(() -> service.query(request("P20260077", null)))
                .isInstanceOf(BusinessRuleException.class)
                .extracting(ex -> ((BusinessRuleException) ex).getErrorCode())
                .isEqualTo(ErrorCode.POLICY_STATUS_UNKNOWN);
    }

    private void stubConverters() {
        when(masterConverter.toPolicyStatus(any())).thenAnswer(invocation -> {
            DTPOL001Entity entity = invocation.getArgument(0);
            return switch (entity.getPolStsCd()) {
                case "01" -> PolicyStatusEnum.EFFECTIVE;
                case "02" -> PolicyStatusEnum.LAPSED;
                case "09" -> PolicyStatusEnum.SURRENDERED;
                default -> throw new BusinessRuleException(ErrorCode.POLICY_STATUS_UNKNOWN);
            };
        });
        when(masterConverter.maskHolderId(any())).thenReturn("A12****789");
        when(masterConverter.effectiveDate(any())).thenAnswer(invocation -> {
            DTPOL001Entity entity = invocation.getArgument(0);
            return entity.getEffDt();
        });
        when(clauseConverter.toRecord(any())).thenAnswer(invocation -> {
            DTCLS001Entity entity = invocation.getArgument(0);
            PolicyClauseRecordDto record = new PolicyClauseRecordDto();
            record.setClauseCode(entity.getClsCd());
            record.setClauseName(entity.getClsNm());
            record.setClauseText(entity.getClsTxt());
            record.setApplicableFrom(entity.getApplFromDt());
            record.setApplicableTo(entity.getApplToDt());
            return record;
        });
    }

    private static PolicyClauseQueryReqDto request(String policyNo, String keyword) {
        PolicyClauseQueryReqDto request = new PolicyClauseQueryReqDto();
        request.setPolicyNo(policyNo);
        request.setKeyword(keyword);
        return request;
    }

    private static DTPOL001Entity policy(String policyNo, String statusCode, LocalDate effectiveDate) {
        DTPOL001Entity entity = new DTPOL001Entity();
        entity.setPolNo(policyNo);
        entity.setPolStsCd(statusCode);
        entity.setInsIdNo("A120000789");
        entity.setEffDt(effectiveDate);
        return entity;
    }

    private static DTCLS001Entity clause(
            String clauseCode, String clauseName, String clauseText, LocalDate from, LocalDate to) {
        DTCLS001Entity entity = new DTCLS001Entity();
        entity.setPolNo("P20260001");
        entity.setClsCd(clauseCode);
        entity.setClsNm(clauseName);
        entity.setClsTxt(clauseText);
        entity.setApplFromDt(from);
        entity.setApplToDt(to);
        return entity;
    }
}
