# 需求整理與範圍確認書 — CR-2026-005 保單電子單據 Email 變更增列格式校驗與雙重遮罩規則

- **需求單號**：`CR-2026-005`
- **功能代號**：`INS01010`
- **關聯資料表**：`DTPOL001`、`DTCUS002`、`DTAUD009`
- **資料字典標準欄位**：`policyNo`（保單號碼）、`maskedHolderId`（要保人身分證字號）、`mailingAddress`、`mobilePhone`
- **單據類型**：`CHANGE_REQUEST`
- **優先級**：`P2_MEDIUM`
- **產出站點**：站點 1 (`s1-requirement-proposal`)

---

## 1. 需求背景與目的
- 因應電子保單普及，保戶於 INS01010 變更聯絡資料時需同步檢核電子郵件格式並於回傳 DTO 進行遮罩保護。

## 2. 作業範圍界定
### 2.1 本次處理範圍 (In Scope)
- [x] 對齊 `openspec/specs/data-dictionary.md` 標準欄位（`policyNo`、`maskedHolderId`）
- [x] 維持既有資料表 `DTPOL001`、`DTCUS002`、`DTAUD009` 結構穩定不變（免 DDL 異動）

### 2.2 不在本次處理範圍 (Out of Scope)
- 非屬 `INS01010` 模組之批次報表與核心核保系統變更
