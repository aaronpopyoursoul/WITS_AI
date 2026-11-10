package com.company.insurance.pos.mapper;

import com.company.insurance.pos.entity.DTPOL001Entity;

/**
 * 保單主檔 Mapper (DTPOL001)
 */
public interface DTPOL001Mapper {
    DTPOL001Entity selectByPolicyNo(String polNo);
}
