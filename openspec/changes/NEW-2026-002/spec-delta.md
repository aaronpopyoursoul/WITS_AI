# 影響範圍分析與規格變更說明書 — NEW-2026-002 (POS02010)

- **產出站點**：站點 2 (`s2-sdd-impact-and-spec`)
- **確認關卡**：Gate 1 — 規格與影響範圍確認
- **使用資料表**：`DTPOL001`、`DTPAY003`、`DTAUD009`
- **是否異動資料表結構**：否

---

## 第一部分：影響範圍分析
- 允許新增或修改的檔案清單 (`allowedFiles`)：
  - `backend/src/main/java/com/company/insurance/pos/dto/BillingAuthRespDto.java` (`MODIFY`)
  - `backend/src/main/java/com/company/insurance/pos/converter/BillingAuthConverter.java` (`MODIFY`)
  - `backend/src/main/java/com/company/insurance/pos/service/impl/POS02010ServiceImpl.java` (`MODIFY`)
  - `frontend/src/views/POS02010View.vue` (`MODIFY`)

## 第二部分：規格變更內容 (Spec Delta)
- **商業規則編號**：`BR-POS02010-06` — 舊系統轉入：跨行數位帳戶續期保費自動扣款授權檢核作業
- **DTO 與 Converter 遮罩規範**：由 `BillingAuthConverter` 集中處理 `maskedHolderId` 與敏感個資遮罩轉換，嚴禁 Controller 或 Service 直接暴露 Entity，並寫入 `DTAUD009` 稽核快照。
