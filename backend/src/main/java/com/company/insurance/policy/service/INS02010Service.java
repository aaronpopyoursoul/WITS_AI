package com.company.insurance.policy.service;

import com.company.insurance.policy.dto.ClaimablePolicyQueryReqDto;
import com.company.insurance.policy.dto.ClaimablePolicyQueryRespDto;
import com.company.insurance.policy.dto.PolicyClauseQueryReqDto;
import com.company.insurance.policy.dto.PolicyClauseQueryRespDto;

public interface INS02010Service {

    PolicyClauseQueryRespDto query(PolicyClauseQueryReqDto request);

    ClaimablePolicyQueryRespDto listClaimable(ClaimablePolicyQueryReqDto request);
}
