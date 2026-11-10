package com.company.insurance.pos.mapper;

import com.company.insurance.pos.entity.DTCUS002Entity;

/**
 * 保戶聯絡資料檔 Mapper (DTCUS002)
 */
public interface DTCUS002Mapper {
    DTCUS002Entity selectByPolicyNo(String polNo);
    int updateWithOptimisticLock(DTCUS002Entity entity);
}
