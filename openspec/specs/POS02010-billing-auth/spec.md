# POS02010 — 續期保費自動扣款帳號授權作業（系統現況規格書）

- **功能代號**：`POS02010`
- **所屬子系統**：`POS_CHANGE`（保全契約變更模組）
- **使用資料表**：`DTPOL001`（唯讀查詢）、`DTPAY003`（查詢與更新）、`DTAUD009`（新增稽核紀錄）
- **最後歸檔單號**：`NEW-2026-001`、`CR-2026-002`

---

## 1. 功能說明與使用權限

提供保全櫃檯經辦人員（`ROLE_POS_OFFICER`）依保單號碼查詢保戶目前的續期保費自動扣款銀行帳號與單筆限額，並辦理扣款帳號授權設定與變更。客服查詢人員（`ROLE_CS_VIEWER`）僅可查詢遮罩後之授權狀態，無修改權限。

---

## 2. 現況商業規則

- **BR-POS02010-01（保單狀態檢查）**：開放保單狀態為 `EFFECTIVE`（有效，`pol_sts_cd = '01'`）與 `LAPSED`（停效，`pol_sts_cd = '02'`）的保單辦理續期扣款帳號授權；若為 `SURRENDERED`（已解約，`pol_sts_cd = '09'`）一律拒絕修改並回傳 HTTP `422`（`ERR_POLICY_SURRENDERED`）。
- **BR-POS02010-02（銀行代碼與帳號格式檢查）**：`bankCode` 須符合台灣金融機構 3 碼數字格式 `^[0-9]{3}$`；`accountNo` 須為 10～14 碼純數字 `^[0-9]{10,14}$`。
- **BR-POS02010-03（雙重敏感個資遮罩）**：回傳前端的要保人身分證字號 `maskedHolderId` 須遮罩第 4～7 碼（如 `A12****789`）；扣款銀行帳號 `maskedAccountNo` 僅保留前 4 碼與後 4 碼，中間遮罩為 `****`（如 `1234****9012`）。
- **BR-POS02010-04（樂觀鎖與稽核紀錄）**：更新扣款授權時須比對 `expectedUpdatedAt` 與 `DTPAY003.upd_ts`（不一致回傳 HTTP `409`），並在同一個資料庫交易內寫入遮罩後之修改前後快照至 `DTAUD009`。
- **BR-POS02010-05（高額扣款限額主管覆核控管 — `CR-2026-002` 新增）**：當單筆扣款授權上限 `ddaLimitAmount >= 100000`（新臺幣拾萬元整）時，系統自動將授權狀態 `authStatus` 設為 `PENDING_REVIEW`（資料庫 `auth_sts_cd = 'P'`），並回傳 `requiresManagerApproval = true`；前端畫面須顯示 `data-testid="pos02010-manager-approval-alert"` 提醒經辦送交主管覆核。

---

## 3. API 規格

### 3.1 查詢續期扣款授權資料
- **路徑**：`GET /api/v1/policies/{policyNo}/billing-auth`
- **允許角色**：`ROLE_POS_OFFICER`、`ROLE_CS_VIEWER`
- **回傳物件 (`BillingAuthRespDto`)**：
  - `policyNo` (`String`)：保單號碼
  - `maskedHolderId` (`String`)：遮罩後要保人身分證號
  - `policyStatus` (`String`)：保單狀態（`EFFECTIVE` / `LAPSED` / `SURRENDERED`）
  - `bankCode` (`String`)：扣款銀行 3 碼代號
  - `maskedAccountNo` (`String`)：遮罩後銀行帳號
  - `authStatus` (`String`)：授權狀態（`ACTIVE` / `PENDING_REVIEW` / `REJECTED`）
  - `ddaLimitAmount` (`BigDecimal`)：單筆扣款授權限額
  - `requiresManagerApproval` (`boolean`)：是否需主管覆核
  - `remindReinstatement` (`boolean`)：是否需提醒辦理復效
  - `updatedAt` (`LocalDateTime`)：最後修改時間

### 3.2 更新續期扣款授權資料
- **路徑**：`PUT /api/v1/policies/{policyNo}/billing-auth`
- **允許角色**：`ROLE_POS_OFFICER`
- **輸入物件 (`BillingAuthReqDto`)**：
  - `bankCode` (`String`, 必填)
  - `accountNo` (`String`, 必填)
  - `ddaLimitAmount` (`BigDecimal`, 必填)
  - `expectedUpdatedAt` (`LocalDateTime`, 必填)
