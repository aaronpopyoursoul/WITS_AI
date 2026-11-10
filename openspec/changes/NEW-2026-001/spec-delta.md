# 影響範圍分析與規格變更說明書 — NEW-2026-001 (POS02010)

- **產出站點**：站點 2 (`s2-ssd-impact-and-spec`)
- **確認關卡**：Gate 1 — 已由 SA 確認通過
- **是否異動資料表結構**：否（完全沿用 `DTPOL001`、`DTPAY003`、`DTAUD009` 既有結構）

---

## 第一部分：影響範圍分析

1. **資料表存取盤點**：
   - `DTPOL001`（唯讀）：讀取 `pol_no`、`pol_sts_cd`、`ins_id_no`
   - `DTPAY003`（讀寫）：讀寫 `bnk_cd`、`acct_no`、`auth_sts_cd`、`dda_lmt_amt`、`upd_usr_id`、`upd_ts`
   - `DTAUD009`（新增）：寫入 `BILLING_AUTH_UPDATE` 異動稽核紀錄
2. **迴歸測試關聯功能**：`INS01010`（共用 `DTPOL001` 保單主檔查詢）

---

## 第二部分：新增系統規格內容 (Spec Delta)

### `[新增]` BR-POS02010-01（保單狀態檢查）
- 允許 `EFFECTIVE` (`'01'`) 與 `LAPSED` (`'02'`) 保單辦理續期扣款授權；`SURRENDERED` (`'09'`) 保單回傳 HTTP `422`（`ERR_POLICY_SURRENDERED`）。

### `[新增]` BR-POS02010-02（銀行代碼與帳號格式檢查）
- `bankCode` 須為 3 碼數字（`^[0-9]{3}$`）；`accountNo` 須為 10～14 碼數字（`^[0-9]{10,14}$`）。

### `[新增]` BR-POS02010-03（雙重個資遮罩）
- `BillingAuthConverter` 將 `ins_id_no` 遮罩第 4～7 碼為 `maskedHolderId`，並將 `acct_no` 遮罩中間碼為 `maskedAccountNo`（僅留前 4 碼與後 4 碼）。

### `[新增]` BR-POS02010-04（樂觀鎖與交易稽核）
- 更新 `DTPAY003` 時比對 `expectedUpdatedAt`，並同步寫入遮罩後快照至 `DTAUD009`。

---

## Gate 1 人工確認紀錄
- [x] 舊系統 `SCR-POS201` 所有欄位皆已對應至標準 DTO 與資料字典
- [x] 未異動任何既有資料表結構
- **確認人員 / 日期**：SA（2026-11-10）
