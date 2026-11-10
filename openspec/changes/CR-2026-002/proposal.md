# 需求整理與範圍確認書 — CR-2026-002 客戶訪談轉入：單筆扣款限額達拾萬元以上自動轉待主管覆核

- **需求單號**：`CR-2026-002`
- **功能代號**：`POS02010`
- **單據類型**：`CHANGE_REQUEST`（輸入來源 A：客戶業務訪談紀錄轉入）
- **產出站點**：站點 1 (`s1-requirement-proposal`)

---

## 1. 需求背景與目的
- **目前問題**：現行 `POS02010` 不分扣款限額高低，經辦存檔後一律直接生效（`ACTIVE`），不符合內控稽核對高額扣款（單筆達 10 萬元以上）須經主管覆核之風控要求。
- **調整目的**：將訪談紀錄中的口語規則轉為明確系統規格，於單筆限額 `ddaLimitAmount >= 100000` 時自動設為 `PENDING_REVIEW`（`auth_sts_cd = 'P'`），並於畫面提示經辦送交主管覆核。

## 2. 作業範圍界定
### 2.1 本次處理範圍 (In Scope)
- [x] 新增 `BR-POS02010-05`：單筆扣款限額 `>= 100000` 時，自動將 `authStatus` 轉為 `PENDING_REVIEW` 並回傳 `requiresManagerApproval = true`。
- [x] 後端調整 `BillingAuthRespDto`、`BillingAuthConverter` 與 `POS02010ServiceImpl`。
- [x] 前端調整 `POS02010View.vue` 與 `usePOS02010.ts`，顯示 `data-testid="pos02010-manager-approval-alert"`。

### 2.2 不在本次處理範圍 (Out of Scope)
- 二線主管覆核簽核放行作業畫面（屬另一功能代號 `POS02020`）。
- 資料表結構異動：沿用既有 `DTPAY003.dda_lmt_amt` 與 `auth_sts_cd = 'P'`，不需修改 DDL。

## 3. 關聯功能與資料表初判
- **對應功能代號**：`POS02010`
- **使用資料表**：`DTPOL001`（唯讀）、`DTPAY003`（讀寫）、`DTAUD009`（新增稽核紀錄）
- **是否需要異動資料表結構**：否
