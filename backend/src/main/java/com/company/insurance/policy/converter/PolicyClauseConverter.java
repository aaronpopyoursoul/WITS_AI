package com.company.insurance.policy.converter;

import com.company.insurance.policy.dto.PolicyClauseRecordDto;
import com.company.insurance.policy.entity.DTCLS001Entity;
import org.springframework.stereotype.Component;

@Component
public class PolicyClauseConverter {

    public PolicyClauseRecordDto toRecord(DTCLS001Entity entity) {
        PolicyClauseRecordDto record = new PolicyClauseRecordDto();
        record.setClauseCode(entity.getClsCd());
        record.setClauseName(entity.getClsNm());
        record.setClauseText(entity.getClsTxt());
        record.setApplicableFrom(entity.getApplFromDt());
        record.setApplicableTo(entity.getApplToDt());
        return record;
    }
}
