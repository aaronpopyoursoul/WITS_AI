package com.company.insurance.common.exception;

public enum ErrorCode {
    INVALID_POLICY_NO("ERR_INVALID_POLICY_NO"),
    KEYWORD_TOO_LONG("ERR_KEYWORD_TOO_LONG"),
    POLICY_NOT_FOUND("ERR_POLICY_NOT_FOUND"),
    POLICY_STATUS_UNKNOWN("ERR_POLICY_STATUS_UNKNOWN"),
    CLAIM_REQUEST_REQUIRED("ERR_CLAIM_REQUEST_REQUIRED"),
    CLAIM_REQUEST_TOO_LONG("ERR_CLAIM_REQUEST_TOO_LONG");

    private final String code;

    ErrorCode(String code) {
        this.code = code;
    }

    public String code() {
        return code;
    }
}
