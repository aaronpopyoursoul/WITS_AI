package com.company.insurance.common.exception;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(BusinessRuleException.class)
    public ResponseEntity<Map<String, String>> handleBusinessRule(BusinessRuleException exception) {
        HttpStatus status = switch (exception.getErrorCode()) {
            case INVALID_POLICY_NO, KEYWORD_TOO_LONG, CLAIM_REQUEST_REQUIRED, CLAIM_REQUEST_TOO_LONG ->
                    HttpStatus.BAD_REQUEST;
            case POLICY_NOT_FOUND -> HttpStatus.NOT_FOUND;
            case POLICY_STATUS_UNKNOWN -> HttpStatus.UNPROCESSABLE_ENTITY;
        };
        return ResponseEntity.status(status).body(Map.of("errorCode", exception.getErrorCode().code()));
    }
}
