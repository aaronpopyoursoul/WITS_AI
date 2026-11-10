# 需求整理與範圍確認書 — CR-2026-003 客戶需求文件轉入：停效保單變更扣款帳號同步回傳復效提醒與架構防呆驗證

- **需求單號**：`CR-2026-003`
- **功能代號**：`POS02010`
- **單據類型**：`CHANGE_REQUEST`（輸入來源 A：客戶需求文件 `DOC-A-20261110-003` 轉入）
- **產出站點**：站點 1 (`s1-requirement-proposal`)

---

## 1. 需求背景與目的
- **業務需求**：停效（`LAPSED`）保單辦理續期扣款帳號變更後，畫面應主動提醒經辦引導保戶辦理復效，確保扣款帳號更新後保單能順利恢復效力。
- **範圍收斂與風險排除**：原始需求文件曾要求於 `DTPAY003` 新增備註欄位，經對照 `data-dictionary.md` 後確認不需異動資料表結構，將其列為 Out of Scope。

## 2. 作業範圍界定
### 2.1 本次處理範圍 (In Scope)
- [x] `BillingAuthConverter` 依據 `DTPOL001.pol_sts_cd = '02'` (`LAPSED`) 設定 `remindReinstatement = true`。
- [x] 前端 `POS02010View.vue` 顯示 `data-testid="pos02010-reinstatement-alert"`。

### 2.2 不在本次處理範圍 (Out of Scope)
- **駁回資料表結構異動**：不新增 `DTPAY003.vip_memo` 欄位（維持既有 Schema 穩定）。
