package com.company.insurance.policy.converter;

import static org.assertj.core.api.Assertions.assertThat;

import com.company.insurance.policy.dto.PolicyClauseRecordDto;
import com.company.insurance.policy.entity.DTCLS001Entity;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class PolicyClauseConverterTest {

    private final PolicyClauseConverter converter = new PolicyClauseConverter();

    @Test
    void shouldMapClauseColumns() {
        DTCLS001Entity entity = clause(LocalDate.of(2026, 11, 15));

        PolicyClauseRecordDto record = converter.toRecord(entity);

        assertThat(record.getClauseCode()).isEqualTo("CL-A");
        assertThat(record.getClauseName()).isEqualTo("意外傷害");
        assertThat(record.getClauseText()).isEqualTo("甲".repeat(90));
        assertThat(record.getApplicableFrom()).isEqualTo(LocalDate.of(2026, 11, 15));
        assertThat(record.getApplicableTo()).isEqualTo(LocalDate.of(2026, 11, 15));
    }

    @Test
    void shouldKeepOpenEndedApplicableTo() {
        DTCLS001Entity entity = clause(null);
        entity.setClsCd("CL-B");
        entity.setClsNm("醫療給付");
        entity.setClsTxt("短文");
        entity.setApplFromDt(LocalDate.of(2026, 1, 1));

        PolicyClauseRecordDto record = converter.toRecord(entity);

        assertThat(record.getClauseCode()).isEqualTo("CL-B");
        assertThat(record.getClauseName()).isEqualTo("醫療給付");
        assertThat(record.getClauseText()).isEqualTo("短文");
        assertThat(record.getApplicableFrom()).isEqualTo(LocalDate.of(2026, 1, 1));
        assertThat(record.getApplicableTo()).isNull();
    }

    private static DTCLS001Entity clause(LocalDate applicableTo) {
        DTCLS001Entity entity = new DTCLS001Entity();
        entity.setClsId(1L);
        entity.setPolNo("P20260001");
        entity.setClsCd("CL-A");
        entity.setClsNm("意外傷害");
        entity.setClsTxt("甲".repeat(90));
        entity.setApplFromDt(LocalDate.of(2026, 11, 15));
        entity.setApplToDt(applicableTo);
        return entity;
    }
}
