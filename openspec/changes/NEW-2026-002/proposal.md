# 需求整理與範圍確認書 — NEW-2026-002 舊系統轉入：跨行數位帳戶續期保費自動扣款授權檢核作業

- **需求單號**：`NEW-2026-002`
- **功能代號**：`POS02010`
- **關聯資料表**：`DTPOL001`、`DTPAY003`、`DTAUD009`
- **資料字典標準欄位**：`policyNo`（保單號碼）、`maskedHolderId`（要保人身分證字號）、`maskedAccountNo`、`ddaLimitAmount`
- **單據類型**：`NEW_FEATURE`
- **優先級**：`P1_HIGH`
- **產出站點**：站點 1 (`s1-requirement-proposal`)

---

## 1. 需求背景與目的
- 由 AS/400 舊系統轉入跨行數位帳戶 DDA 自動扣款授權檢核邏輯，支援 3 碼銀行代碼與 10~14 碼數位帳號格式驗證與單筆限額控管。

## 2. 作業範圍界定
### 2.1 本次處理範圍 (In Scope)
- [x] 對齊 `openspec/specs/data-dictionary.md` 標準欄位（`policyNo`、`maskedHolderId`）
- [x] 維持既有資料表 `DTPOL001`、`DTPAY003`、`DTAUD009` 結構穩定不變（免 DDL 異動）

### 2.2 不在本次處理範圍 (Out of Scope)
- 非屬 `POS02010` 模組之批次報表與核心核保系統變更
