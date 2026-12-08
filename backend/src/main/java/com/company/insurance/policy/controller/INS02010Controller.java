package com.company.insurance.policy.controller;

import com.company.insurance.common.exception.BusinessRuleException;
import com.company.insurance.common.exception.ErrorCode;
import com.company.insurance.policy.dto.ClaimablePolicyQueryReqDto;
import com.company.insurance.policy.dto.ClaimablePolicyQueryRespDto;
import com.company.insurance.policy.dto.PolicyClauseQueryReqDto;
import com.company.insurance.policy.dto.PolicyClauseQueryRespDto;
import com.company.insurance.policy.service.INS02010Service;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Valid;
import jakarta.validation.Validator;
import jakarta.validation.constraints.NotBlank;
import java.util.Set;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class INS02010Controller {

    private final INS02010Service ins02010Service;
    private final Validator validator;

    public INS02010Controller(INS02010Service ins02010Service, Validator validator) {
        this.ins02010Service = ins02010Service;
        this.validator = validator;
    }

    @GetMapping("/api/v1/policies/{policyNo}/clauses")
    @PreAuthorize("hasAnyRole('POLICY_OFFICER', 'CS_VIEWER')")
    public PolicyClauseQueryRespDto query(
            @PathVariable String policyNo,
            @RequestParam(required = false) String keyword) {
        PolicyClauseQueryReqDto request = new PolicyClauseQueryReqDto();
        request.setPolicyNo(policyNo);
        request.setKeyword(keyword == null ? null : keyword.trim());
        return ins02010Service.query(validate(request));
    }

    @GetMapping("/api/v1/policies/claimable")
    @PreAuthorize("hasAnyRole('POLICY_OFFICER', 'CS_VIEWER')")
    public ClaimablePolicyQueryRespDto listClaimable(@RequestParam(required = false) String claimRequest) {
        ClaimablePolicyQueryReqDto request = new ClaimablePolicyQueryReqDto();
        request.setClaimRequest(claimRequest == null ? null : claimRequest.trim());
        return ins02010Service.listClaimable(validateClaim(request));
    }

    private PolicyClauseQueryReqDto validate(@Valid PolicyClauseQueryReqDto request) {
        Set<ConstraintViolation<PolicyClauseQueryReqDto>> violations = validator.validate(request);
        if (violations.isEmpty()) {
            return request;
        }
        boolean invalidPolicyNo = violations.stream()
                .anyMatch(violation -> "policyNo".equals(violation.getPropertyPath().toString()));
        if (invalidPolicyNo) {
            throw new BusinessRuleException(ErrorCode.INVALID_POLICY_NO);
        }
        throw new BusinessRuleException(ErrorCode.KEYWORD_TOO_LONG);
    }

    private ClaimablePolicyQueryReqDto validateClaim(@Valid ClaimablePolicyQueryReqDto request) {
        Set<ConstraintViolation<ClaimablePolicyQueryReqDto>> violations = validator.validate(request);
        if (violations.isEmpty()) {
            return request;
        }
        boolean blank = violations.stream().anyMatch(violation ->
                "claimRequest".equals(violation.getPropertyPath().toString())
                        && violation.getConstraintDescriptor().getAnnotation() instanceof NotBlank);
        if (blank) {
            throw new BusinessRuleException(ErrorCode.CLAIM_REQUEST_REQUIRED);
        }
        throw new BusinessRuleException(ErrorCode.CLAIM_REQUEST_TOO_LONG);
    }
}
