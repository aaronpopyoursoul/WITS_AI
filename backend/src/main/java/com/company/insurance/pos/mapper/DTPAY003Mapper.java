package com.company.insurance.pos.mapper;

import com.company.insurance.pos.entity.DTPAY003Entity;

/**
 * 續期扣款授權檔 Mapper (DTPAY003)
 */
public interface DTPAY003Mapper {
    DTPAY003Entity selectByPolicyNo(String polNo);
    int upsertWithOptimisticLock(DTPAY003Entity entity);
}
