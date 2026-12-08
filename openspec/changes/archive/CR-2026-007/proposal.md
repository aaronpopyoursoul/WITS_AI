# 需求整理與範圍確認書 — CR-2026-007 緊急聯絡人行動電話國碼格式擴充與 DTAUD009 異動快照歸檔

- **需求單號**：`CR-2026-007`
- **功能代號**：`INS01010`
- **關聯資料表**：`DTPOL001`、`DTCUS002`、`DTAUD009`
- **資料字典標準欄位**：`policyNo`（保單號碼）、`maskedHolderId`（要保人身分證字號）、`mailingAddress`、`mobilePhone`
- **單據類型**：`CHANGE_REQUEST`
- **優先級**：`P2_MEDIUM`
- **產出站點**：站點 1 (`s1-requirement-proposal`)

---

## 1. 需求背景與目的
- 支援海外保戶留存含國碼之行動電話格式，並於更新 DTCUS002 時同步寫入遮罩後之 DTAUD009 稽核快照。

## 2. 作業範圍界定
### 2.1 本次處理範圍 (In Scope)
- [x] 對齊 `openspec/specs/data-dictionary.md` 標準欄位（`policyNo`、`maskedHolderId`）
- [x] 維持既有資料表 `DTPOL001`、`DTCUS002`、`DTAUD009` 結構穩定不變（免 DDL 異動）

### 2.2 不在本次處理範圍 (Out of Scope)
- 非屬 `INS01010` 模組之批次報表與核心核保系統變更
