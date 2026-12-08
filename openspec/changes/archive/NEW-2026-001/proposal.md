# 需求整理與範圍確認書 — NEW-2026-001 舊系統規格轉入：新建續期保費自動扣款帳號授權作業

- **需求單號**：`NEW-2026-001`
- **功能代號**：`POS02010`
- **單據類型**：`NEW_FEATURE`（輸入來源 A：舊核心 `SCR-POS201` 規格轉入）
- **產出站點**：站點 1 (`s1-requirement-proposal`)

---

## 1. 需求背景與目的
- **目前問題**：舊系統 `SCR-POS201` 於終端機畫面明文顯示保戶完整銀行帳號，違反個資保護規定，且多人同時修改時無樂觀鎖防覆寫機制。
- **轉入目的**：依循 OpenSpec 標準分層建立 `POS02010` 前後端功能，將舊系統欄位（`BNK-CD`、`ACCT-NO`、`DDA-LMT`）統一對齊至資料字典 `DTPAY003`，並於 `BillingAuthConverter` 實作雙重個資遮罩。

## 2. 作業範圍界定
### 2.1 本次處理範圍 (In Scope)
- [x] 新建後端 `POS02010Controller`、`POS02010Service`、`POS02010ServiceImpl`、`BillingAuthConverter` 及 `BillingAuthReqDto` / `BillingAuthRespDto`。
- [x] 實作 `BR-POS02010-01`～`04`：保單狀態檢核、銀行帳號格式檢核、身分證與銀行帳號雙重遮罩、樂觀鎖與 `DTAUD009` 稽核紀錄。
- [x] 新建前端 `POS02010View.vue` 與 `usePOS02010.ts`，具備標準 `data-testid` 測試定位屬性。

### 2.2 不在本次處理範圍 (Out of Scope)
- 實際發送財金公司 (FISC) 跨行批次核印電文（屬排程批次 `INSB0010` 範圍）。
- 資料表結構異動：直接沿用既有 `DTPOL001`、`DTPAY003`、`DTAUD009` 欄位，不修改任何 DDL。

## 3. 關聯功能與資料表初判
- **對應功能代號**：`POS02010`
- **使用資料表**：`DTPOL001`（唯讀）、`DTPAY003`（讀寫）、`DTAUD009`（新增稽核紀錄）
- **是否需要異動資料表結構**：否
