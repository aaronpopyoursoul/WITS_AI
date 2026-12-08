---
ticketId: CR-2026-003
featureId: POS02010
ticketType: CHANGE_REQUEST
title: 客戶需求文件轉入：停效保單變更扣款帳號同步回傳復效提醒與架構防呆驗證
priority: P1_HIGH
requesterRole: 業務通路部與保全科經辦
currentStage: GATE_3
owner: PM Aaron
reworkCount: 1
updatedAt: 2026-11-14T11:30:00+08:00
---

# 工單流水線履歷主檔 — CR-2026-003

- **需求單號**：`CR-2026-003`
- **目標功能代號**：`POS02010`（續期保費自動扣款帳號授權作業）
- **單據類型**：`CHANGE_REQUEST`（需求變更單）
- **目前所在關卡**：`GATE_3`（人工關卡 Gate 3｜UAT 測試驗收與規格歸檔確認）
- **負責 PM**：**PM Aaron**
- **關聯資料表**：`DTPOL001`、`DTPAY003`、`DTAUD009`

---

## 1. 業務背景與變更目標
由輸入來源 A（客戶需求文件 `DOC-A-20261110-003`）轉入。當停效 (`LAPSED`) 保單更新續期扣款授權帳號時，需同步回傳 `remindReinstatement=true` 提醒經辦引導保戶辦理復效。同時於站點 2 駁回非必要之 `DTPAY003` 加欄位要求，並驗證站點 4 測試鎖定與站點 5 分層隔離防呆機制。

---

## 2. 六大作業標準站點產出摘要

| 站點代號 | 站點名稱 | 產出 `.md` 檔案路徑 | 狀態 | 產出重點摘要 |
| :--- | :--- | :--- | :--- | :--- |
| **S1** | `s1-requirement-proposal` (SDD 需求整理) | `openspec/changes/CR-2026-003/proposal.md` | `COMPLETED` | 駁回原始文件夾帶之非必要 DDL 加欄位要求，界定復效提醒範圍 |
| **S2** | `s2-sdd-impact-and-spec` (SDD 規格設計) | `openspec/changes/CR-2026-003/spec-delta.md` | `COMPLETED` | 鎖定 3 個允許修改檔案，維持 `requiresTableChange=false` |
| **S3** | `s3-bdd-acceptance-scenarios` (BDD 驗收情境) | `openspec/changes/CR-2026-003/bdd/bdd-scenarios.md` | `COMPLETED` | 完成停效保單變更扣款帳號回傳復效提醒之 Gherkin 驗收劇本 |
| **S4** | `s4-tdd-skeleton-and-tests` (TDD 建立測試) | `openspec/changes/CR-2026-003/tdd/tdd-skeleton.md` | `COMPLETED` | 建立測試骨架並完成 5 個測試檔案之 SHA-256 雜湊鎖定 |
| **S5** | `s5-tdd-implementation` (TDD 程式實作) | `openspec/changes/CR-2026-003/tdd/test-plan.md` | `COMPLETED` | 實測觸發 `verify-lock` 與 `verify-layers` 攔截後完成修正，全數 `PASS` |
| **S6** | `s6-code-review-and-release` (審查與歸檔) | `openspec/changes/CR-2026-003/review-report.md` | `COMPLETED` | 通過 `GATE_2` 程式碼審查，現正於 `GATE_3` 待 PM Aaron 完成 UAT 驗收簽核 |

---

## 3. 過往審核與推進歷程 (Audit History)

| 時間戳記 | 站點 / 關卡 | 動作結果 | 操作 / 簽核人 | 審核與修改意見 |
| :--- | :--- | :--- | :--- | :--- |
| `2026-11-14T09:10:00+08:00` | `S1` | `ADVANCE` | PM Aaron | 排除不合理之 `DTPAY003` 新增欄位要求，完成 `proposal.md` 推進至 S2。 |
| `2026-11-14T09:20:00+08:00` | `S2` | `ADVANCE` | PM Aaron | 完成 `spec-delta.md`，送交 `GATE_1` 簽核。 |
| `2026-11-14T09:28:00+08:00` | `GATE_1` | `APPROVED` | PM Aaron | 確認沿用 `DTPOL001.pol_sts_cd` 即可判斷停效狀態，免改 DB Schema，准予進入 S3。 |
| `2026-11-14T09:50:00+08:00` | `S3` | `ADVANCE` | PM Aaron | 完成 `POS02010.feature` 停效復效提醒情境，推進至 S4。 |
| `2026-11-14T10:15:00+08:00` | `S4` | `ADVANCE` | PM Aaron | 完成 JUnit 5 單元測試紅燈驗證與 `test-lock.json` 鎖定，推進至 S5。 |
| `2026-11-14T10:50:00+08:00` | `GATE_2` | `REJECTED` | PM Aaron | 退回修改：S5 偵測到 `ERR_ENTITY_EXPOSED_IN_SERVICE` 違規直接引用 Entity，請退回重構至 Converter。 |
| `2026-11-14T11:15:00+08:00` | `S5` | `ADVANCE` | PM Aaron | 已移除違規 Entity 引用並還原測試鎖定，`verify-lock` 與 `verify-layers` 皆通過。 |
| `2026-11-14T11:25:00+08:00` | `S6` | `ADVANCE` | PM Aaron | 更新 `review-report.md` 審查報告並重新提交 `GATE_2`。 |
| `2026-11-14T11:30:00+08:00` | `GATE_2` | `APPROVED` | PM Aaron | 程式碼審查複驗通過，無 `[BLOCKER]`，推進至 `GATE_3` UAT 最終驗收。 |
