package com.company.insurance.pos.mapper;

import com.company.insurance.pos.entity.DTAUD009Entity;

/**
 * 保全變更稽核紀錄檔 Mapper (DTAUD009)
 */
public interface DTAUD009Mapper {
    int insertAuditLog(DTAUD009Entity entity);
}
