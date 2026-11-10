package com.company.insurance.pos.entity;

import java.time.LocalDateTime;

/**
 * 保全變更稽核紀錄檔實體 (DTAUD009)
 */
public class DTAUD009Entity {
    private Long audId;
    private String polNo;
    private String chgType;
    private String beforeJson;
    private String afterJson;
    private String oprUsrId;
    private LocalDateTime createdAt;

    public Long getAudId() { return audId; }
    public void setAudId(Long audId) { this.audId = audId; }

    public String getPolNo() { return polNo; }
    public void setPolNo(String polNo) { this.polNo = polNo; }

    public String getChgType() { return chgType; }
    public void setChgType(String chgType) { this.chgType = chgType; }

    public String getBeforeJson() { return beforeJson; }
    public void setBeforeJson(String beforeJson) { this.beforeJson = beforeJson; }

    public String getAfterJson() { return afterJson; }
    public void setAfterJson(String afterJson) { this.afterJson = afterJson; }

    public String getOprUsrId() { return oprUsrId; }
    public void setOprUsrId(String oprUsrId) { this.oprUsrId = oprUsrId; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
