# 需求整理與範圍確認書 — CR-2026-008 新增續期扣款失敗簡訊通知開關與頻率控管

- **需求單號**：`CR-2026-008`
- **功能代號**：`POS02010`
- **關聯資料表**：`DTPOL001`、`DTPAY003`、`DTAUD009`
- **資料字典標準欄位**：`policyNo`（保單號碼）、`maskedHolderId`（要保人身分證字號）、`maskedAccountNo`（扣款銀行帳號）、`ddaLimitAmount`（單筆扣款限額）
- **單據類型**：`CHANGE_REQUEST`
- **優先級**：`P1_HIGH`
- **提案單位**：保全科經辦人員
- **產出站點**：站點 1 (`s1-requirement-proposal`)

---

## 1. 需求背景與目的
- 保戶反映續期保費自動扣款失敗時未能即時收到通知，期望於 POS02010 新增扣款失敗通知提醒規則。

## 2. 作業範圍界定
### 2.1 本次處理範圍 (In Scope)
- [x] 對齊 `openspec/specs/data-dictionary.md` 標準欄位（`policyNo`（保單號碼）、`maskedHolderId`（要保人身分證字號）、`maskedAccountNo`（扣款銀行帳號）、`ddaLimitAmount`（單筆扣款限額））
- [x] 維持既有資料表結構不變（免 DDL 異動）

### 2.2 不在本次處理範圍 (Out of Scope)
- 無關聯模組之非必要變更
