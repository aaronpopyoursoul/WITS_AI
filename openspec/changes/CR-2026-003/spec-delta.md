# 影響範圍分析與規格變更說明書 — CR-2026-003 (POS02010)

- **產出站點**：站點 2 (`s2-sdd-impact-and-spec`)
- **確認關卡**：Gate 1 — 已由 SA 確認通過
- **是否異動資料表結構**：否（已於 Gate 1 攔截並駁回非必要之 `DTPAY003` 加欄位要求）

---

## 第一部分：影響範圍分析
- 允許修改檔案：`BillingAuthConverter.java`、`POS02010ServiceImpl.java`、`POS02010View.vue`
- 嚴格禁止 `POS02010ServiceImpl` 直接引用 `DTPAY003Entity` 或 `DTPOL001Entity`

## 第二部分：規格變更內容 (Spec Delta)
- 當 `policyStatus == "LAPSED"` 時，`BillingAuthRespDto.remindReinstatement` 回傳 `true`，前端顯示 `data-testid="pos02010-reinstatement-alert"`。
