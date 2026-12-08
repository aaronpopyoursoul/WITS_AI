package com.company.insurance.policy.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class ClaimablePolicyQueryReqDto {

    @NotBlank
    @Size(max = 50)
    private String claimRequest;

    public String getClaimRequest() {
        return claimRequest;
    }

    public void setClaimRequest(String claimRequest) {
        this.claimRequest = claimRequest;
    }
}
