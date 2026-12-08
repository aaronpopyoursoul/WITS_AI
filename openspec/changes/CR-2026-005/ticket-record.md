---
ticketId: CR-2026-005
featureId: INS01010
ticketType: CHANGE_REQUEST
title: 保單電子單據 Email 變更增列格式校驗與雙重遮罩規則
priority: P2_MEDIUM
requesterRole: 保全科經辦人員
currentStage: S2
owner: PM Aaron
reworkCount: 1
updatedAt: 2026-11-19T16:40:00+08:00
---

# 工單流水線履歷主檔 — CR-2026-005

- **需求單號**：`CR-2026-005`
- **目標功能代號**：`INS01010`
- **單據類型**：`CHANGE_REQUEST`
- **目前所在關卡**：`S2`
- **主規格書路徑**：`openspec/specs/INS01010-policy-contact/spec.md`
- **負責 PM**：**PM Aaron**
- **累計退回修改次數**：`1`

---

## 1. 業務背景與變更目標
因應電子保單普及，保戶於 INS01010 變更聯絡資料時需同步檢核電子郵件格式並於回傳 DTO 進行遮罩保護。

---

## 2. 六大作業標準站點產出摘要

| 站點代號 | 站點名稱 | 產出 `.md` 檔案路徑 | 狀態 | 產出重點摘要 |
| :--- | :--- | :--- | :--- | :--- |
| **S1** | `s1-requirement-proposal` (SDD 需求整理) | `openspec/changes/CR-2026-005/proposal.md` | `COMPLETED` | 對齊資料字典統一業務名詞，界定 In/Out Scope |
| **S2** | `s2-sdd-impact-and-spec` (SDD 規格設計) | `openspec/changes/CR-2026-005/spec-delta.md` | `IN_PROGRESS` | 盤點允許修改檔案清單與撰寫規格變更說明 |
| **S3** | `s3-bdd-acceptance-scenarios` (BDD 驗收情境) | `openspec/changes/CR-2026-005/bdd/bdd-scenarios.md` | `PENDING` | 產出 Gherkin 繁體中文驗收測試劇本與測試骨架 |
| **S4** | `s4-tdd-skeleton-and-tests` (TDD 建立測試) | `openspec/changes/CR-2026-005/tdd/tdd-skeleton.md` | `PENDING` | 建立分層空殼與 JUnit 5 紅燈單元測試並鎖定 SHA-256 |
| **S5** | `s5-tdd-implementation` (TDD 程式實作) | `openspec/changes/CR-2026-005/tdd/test-plan.md` | `PENDING` | 完成商業邏輯實作並通過 verify-lock 與 verify-layers |
| **S6** | `s6-code-review-and-release` (審查與歸檔) | `openspec/changes/CR-2026-005/review-report.md` | `PENDING` | 產出程式碼審查報告並送交 Gate 2 / Gate 3 簽核歸檔 |

---

## 3. 過往審核與推進歷程 (Audit History)

| 時間戳記 | 站點 / 關卡 | 動作結果 | 操作 / 簽核人 | 審核與修改意見 |
| :--- | :--- | :--- | :--- | :--- |
| `2026-11-19T11:00:00+08:00` | `S1` | `ADVANCE` | PM Aaron | 確認 INS01010 聯絡資料變更範圍與 DTCUS002 欄位對應，推進至 S2。 |
| `2026-11-19T16:40:00+08:00` | `GATE_1` | `REJECTED` | PM Aaron | [Gate 1 退回 S2] 請於 spec-delta.md 補充 PolicyContactConverter 針對異常 Email 格式的 HTTP 422 錯誤碼定義。 |
