---
ticketId: CR-2026-006
featureId: INS01010
ticketType: CHANGE_REQUEST
title: 受益人聯絡電話與通訊地址批次同步檢核規則調整
priority: P2_MEDIUM
requesterRole: 客服中心與保全科
currentStage: S1
owner: PM Aaron
reworkCount: 0
updatedAt: 2026-11-20T09:30:00+08:00
---

# 工單流水線履歷主檔 — CR-2026-006

- **需求單號**：`CR-2026-006`
- **目標功能代號**：`INS01010`
- **單據類型**：`CHANGE_REQUEST`
- **目前所在關卡**：`S1`
- **主規格書路徑**：`openspec/specs/INS01010-policy-contact/spec.md`
- **負責 PM**：**PM Aaron**
- **累計退回修改次數**：`0`

---

## 1. 業務背景與變更目標
客戶進線客服中心申請多張保單通訊地址與行動電話同步變更時，需檢核要保人身分證字號一致性並記錄 DTAUD009 稽核軌跡。

---

## 2. 六大作業標準站點產出摘要

| 站點代號 | 站點名稱 | 產出 `.md` 檔案路徑 | 狀態 | 產出重點摘要 |
| :--- | :--- | :--- | :--- | :--- |
| **S1** | `s1-requirement-proposal` (SDD 需求整理) | `openspec/changes/CR-2026-006/proposal.md` | `COMPLETED` | 對齊資料字典統一業務名詞，界定 In/Out Scope |
| **S2** | `s2-sdd-impact-and-spec` (SDD 規格設計) | `openspec/changes/CR-2026-006/spec-delta.md` | `IN_PROGRESS` | 盤點允許修改檔案清單與撰寫規格變更說明 |
| **S3** | `s3-bdd-acceptance-scenarios` (BDD 驗收情境) | `openspec/changes/CR-2026-006/bdd/bdd-scenarios.md` | `PENDING` | 產出 Gherkin 繁體中文驗收測試劇本與測試骨架 |
| **S4** | `s4-tdd-skeleton-and-tests` (TDD 建立測試) | `openspec/changes/CR-2026-006/tdd/tdd-skeleton.md` | `PENDING` | 建立分層空殼與 JUnit 5 紅燈單元測試並鎖定 SHA-256 |
| **S5** | `s5-tdd-implementation` (TDD 程式實作) | `openspec/changes/CR-2026-006/tdd/test-plan.md` | `PENDING` | 完成商業邏輯實作並通過 verify-lock 與 verify-layers |
| **S6** | `s6-code-review-and-release` (審查與歸檔) | `openspec/changes/CR-2026-006/review-report.md` | `PENDING` | 產出程式碼審查報告並送交 Gate 2 / Gate 3 簽核歸檔 |

---

## 3. 過往審核與推進歷程 (Audit History)

| 時間戳記 | 站點 / 關卡 | 動作結果 | 操作 / 簽核人 | 審核與修改意見 |
| :--- | :--- | :--- | :--- | :--- |
| `2026-11-20T09:30:00+08:00` | `S1` | `CREATED` | PM Aaron | 由 PM Aaron 建立新需求變更單 CR-2026-006，進行 S1 需求整理。 |
