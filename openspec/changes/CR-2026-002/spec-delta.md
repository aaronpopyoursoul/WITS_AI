# 影響範圍分析與規格變更說明書 — CR-2026-002 (POS02010)

- **產出站點**：站點 2 (`s2-sdd-impact-and-spec`)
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

---
### [GATE_1 人工簽核紀錄] [REJECTED] 退回上一關修改
- **簽核人員**：PM Aaron
- **簽核時間**：`2026-11-14T13:50:13+08:00`
- **審核意見**：PM Aaron 實測 Gate 1 退回：請於站點 2 補充單筆扣款 100,000 元整之邊界驗收說明。


- **PM Aaron 邊界補充確認**：單筆限額恰為 100,000 元時亦強制轉為 PENDING_REVIEW。

---
### [GATE_1 人工簽核紀錄] [APPROVED] 簽核通過
- **簽核人員**：PM Aaron
- **簽核時間**：`2026-11-14T13:50:16+08:00`
- **審核意見**：PM Aaron 實測 Gate 1 簽核送出：已確認 100,000 元邊界規則補齊，核准進入 S3 BDD 階段！

---

## [AI Agent 協作增補] 樂觀鎖併發控制規則 (2026-11-14T13:50)

- **規則編號**：`BR-CONCURRENCY-409`（由 **PM Aaron** 指示 AI Agent 增補）
- **檢核機制**：更新資料表（`DTCUS002` 或 `DTPAY003`）時，必須於 SQL `WHERE` 條件比對前端傳入之 `expectedUpdatedAt` 與資料庫 `upd_ts` 欄位。
- **異常回應**：若更新筆數為 `0`，代表資料已被其他櫃檯經辦異動，`ServiceImpl` 須立即拋出 `OptimisticLockConflictException` 並回傳 HTTP `409 Conflict`（錯誤碼 `ERR_CONCURRENT_MODIFICATION`）。

---
### [GATE_1 人工簽核紀錄] [REJECTED] 退回上一關修改
- **簽核人員**：PM Aaron
- **簽核時間**：`2026-11-19T17:06:50+08:00`
- **審核意見**：[PUSH-20261119-S2-D1BD96] [GATE_1 退回修改] PM Aaron 要求補充規格細節，退回 S2 重新調整。

