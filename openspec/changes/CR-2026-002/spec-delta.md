# 影響範圍分析與規格變更說明書 — CR-2026-002 (POS02010)

- **產出站點**：站點 2 (`s2-ssd-impact-and-spec`)
- **確認關卡**：Gate 1 — 已由 SA 確認通過
- **是否異動資料表結構**：否

---

## 第一部分：影響範圍分析

### 1. 使用資料表清單
| 資料表代號 | 讀寫方式 | 使用欄位 | 是否需修改表結構 |
| :--- | :--- | :--- | :--- |
| `DTPOL001` | 唯讀 | `pol_no`, `pol_sts_cd`, `ins_id_no` | 否 |
| `DTPAY003` | 讀寫 | `pol_no`, `bnk_cd`, `acct_no`, `auth_sts_cd`, `dda_lmt_amt`, `upd_usr_id`, `upd_ts` | 否 |
| `DTAUD009` | 新增 | `pol_no`, `chg_type`, `before_json`, `after_json`, `opr_usr_id`, `created_at` | 否 |

### 2. 允許新增或修改的檔案清單 (`allowedFiles`)
- `backend/src/main/java/com/company/insurance/pos/dto/BillingAuthRespDto.java` (`MODIFY`)
- `backend/src/main/java/com/company/insurance/pos/converter/BillingAuthConverter.java` (`MODIFY`)
- `backend/src/main/java/com/company/insurance/pos/service/impl/POS02010ServiceImpl.java` (`MODIFY`)
- `frontend/src/views/POS02010View.vue` (`MODIFY`)

### 3. 建議一併執行迴歸測試的關聯功能
- `INS01010`（共用 `DTPOL001` 保單狀態判斷）
- `INSB0010`（每日續期保費扣款批次，僅撈取 `DTPAY003.auth_sts_cd = 'A'` 之保單）

---

## 第二部分：規格變更內容 (Spec Delta)

### `[新增]` BR-POS02010-05（高額扣款限額主管覆核控管）
- 當請求之 `ddaLimitAmount >= 100000` 時：
  1. 後端強制將 `authStatus` 設定為 `PENDING_REVIEW`（寫入 `DTPAY003.auth_sts_cd = 'P'`）。
  2. 回傳之 `BillingAuthRespDto.requiresManagerApproval` 設為 `true`。
  3. 前端 `POS02010View.vue` 顯示 `data-testid="pos02010-manager-approval-alert"` 覆核提醒訊息。

---

## Gate 1 人工確認紀錄
- [x] 影響範圍清單已鎖定 4 個檔案，無波及無關模組
- [x] 確認沿用 `DTPAY003.auth_sts_cd = 'P'` 即可滿足需求，無須修改資料表結構
- **確認人員 / 日期**：SA（2026-11-10）
