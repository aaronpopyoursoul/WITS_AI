---
ticketId: NEW-2026-002
featureId: POS02010
ticketType: NEW_FEATURE
title: 舊系統轉入：跨行數位帳戶續期保費自動扣款授權檢核作業
priority: P1_HIGH
requesterRole: 數位金融部與保費科
currentStage: GATE_2
owner: PM Aaron
reworkCount: 0
updatedAt: 2026-11-19T18:10:00+08:00
---

# 工單流水線履歷主檔 — NEW-2026-002

- **需求單號**：`NEW-2026-002`
- **目標功能代號**：`POS02010`
- **單據類型**：`NEW_FEATURE`
- **目前所在關卡**：`GATE_2`
- **主規格書路徑**：`openspec/specs/POS02010-billing-auth/spec.md`
- **負責 PM**：**PM Aaron**
- **累計退回修改次數**：`0`

---

## 1. 業務背景與變更目標
由 AS/400 舊系統轉入跨行數位帳戶 DDA 自動扣款授權檢核邏輯，支援 3 碼銀行代碼與 10~14 碼數位帳號格式驗證與單筆限額控管。

---

## 2. 六大作業標準站點產出摘要

| 站點代號 | 站點名稱 | 產出 `.md` 檔案路徑 | 狀態 | 產出重點摘要 |
| :--- | :--- | :--- | :--- | :--- |
| **S1** | `s1-requirement-proposal` (SDD 需求整理) | `openspec/changes/NEW-2026-002/proposal.md` | `COMPLETED` | 對齊資料字典統一業務名詞，界定 In/Out Scope |
| **S2** | `s2-sdd-impact-and-spec` (SDD 規格設計) | `openspec/changes/NEW-2026-002/spec-delta.md` | `IN_PROGRESS` | 盤點允許修改檔案清單與撰寫規格變更說明 |
| **S3** | `s3-bdd-acceptance-scenarios` (BDD 驗收情境) | `openspec/changes/NEW-2026-002/bdd/bdd-scenarios.md` | `PENDING` | 產出 Gherkin 繁體中文驗收測試劇本與測試骨架 |
| **S4** | `s4-tdd-skeleton-and-tests` (TDD 建立測試) | `openspec/changes/NEW-2026-002/tdd/tdd-skeleton.md` | `PENDING` | 建立分層空殼與 JUnit 5 紅燈單元測試並鎖定 SHA-256 |
| **S5** | `s5-tdd-implementation` (TDD 程式實作) | `openspec/changes/NEW-2026-002/tdd/test-plan.md` | `PENDING` | 完成商業邏輯實作並通過 verify-lock 與 verify-layers |
| **S6** | `s6-code-review-and-release` (審查與歸檔) | `openspec/changes/NEW-2026-002/review-report.md` | `PENDING` | 產出程式碼審查報告並送交 Gate 2 / Gate 3 簽核歸檔 |

---

## 3. 過往審核與推進歷程 (Audit History)

| 時間戳記 | 站點 / 關卡 | 動作結果 | 操作 / 簽核人 | 審核與修改意見 |
| :--- | :--- | :--- | :--- | :--- |
| `2026-11-18T10:00:00+08:00` | `S1` | `ADVANCE` | PM Aaron | 完成舊系統綠幕欄位與 data-dictionary.md 標準詞彙對齊，推進至 S2。 |
| `2026-11-18T15:30:00+08:00` | `GATE_1` | `APPROVED` | PM Aaron | Gate 1 規格與影響範圍簽核通過，推進至 S3 BDD 驗收情境設計。 |
| `2026-11-19T11:20:00+08:00` | `S4` | `ADVANCE` | PM Aaron | 完成 JUnit 5 紅燈單元測試與 test-lock.json SHA-256 雜湊鎖定，推進至 S5。 |
| `2026-11-19T18:10:00+08:00` | `S6` | `ADVANCE` | PM Aaron | 完成 S6 程式碼審查報告，零 BLOCKER 問題，送交 Gate 2 審查簽核。 |
