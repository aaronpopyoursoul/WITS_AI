---
ticketId: NEW-2026-003
featureId: INS02010
ticketType: NEW_FEATURE
title: 新增保單條款智慧查詢與可理賠保單清單
priority: P2_NORMAL
requesterRole: 保單行政客服人員
currentStage: ARCHIVED
owner: PM Aaron
reworkCount: 0
updatedAt: 2026-11-23T14:20:00+08:00
---

# 工單流水線履歷主檔 — NEW-2026-003

- **需求單號**：`NEW-2026-003`
- **目標功能代號**：`INS02010`
- **單據類型**：`NEW_FEATURE`
- **目前所在關卡**：`ARCHIVED`（已完成結案歸檔 (ARCHIVED)）
- **主規格書路徑**：`openspec/specs/INS02010-policy-clause/spec.md`
- **負責 PM**：**PM Aaron**
- **累計退回修改次數**：`0`

---

## 1. 業務背景與變更目標
客服與保單行政人員受理保戶詢問時，需依保單號碼找出該保單適用的保單條款，並以關鍵字在條款名稱或條款內文中查找相關段落；另外還要受理本次理賠需求（例如「車禍」、「住院」、「手術」），並從既有保單中自動挑出可以理賠的有效保單。本工單完成 `INS02010` 前後端實作、新建 `DTCLS001` 保單條款適用檔並載入南山人壽真實保單條款樣本（`P20260031`、`P20260032`）。

---

## 2. 六大作業標準站點產出摘要

| 站點代號 | 站點名稱 | 產出 `.md` 檔案路徑 | 狀態 | 產出重點摘要 |
| :--- | :--- | :--- | :--- | :--- |
| **S1** | `s1-requirement-proposal` (SDD 需求整理) | `openspec/changes/archive/NEW-2026-003/proposal.md` | `COMPLETED` | 對齊資料字典統一業務名詞，界定條款智慧查詢與可理賠保單清單 In/Out Scope |
| **S2** | `s2-sdd-impact-and-spec` (SDD 規格設計) | `openspec/changes/archive/NEW-2026-003/spec-delta.md` | `COMPLETED` | 盤點允許修改檔案清單、提出 `DTCLS001` 資料表結構異動申請與 BR-INS02010-01~08 |
| **S3** | `s3-bdd-acceptance-scenarios` (BDD 驗收情境) | `openspec/changes/archive/NEW-2026-003/bdd/bdd-scenarios.md` | `COMPLETED` | 產出 Gherkin 繁體中文驗收測試劇本 (`INS02010.feature`) 與 Playwright 測試骨架 |
| **S4** | `s4-tdd-skeleton-and-tests` (TDD 建立測試) | `openspec/changes/archive/NEW-2026-003/tdd/tdd-skeleton.md` | `COMPLETED` | 建立分層空殼與 20 項 JUnit 5 紅燈單元測試並鎖定 `test-lock.json` SHA-256 |
| **S5** | `s5-tdd-implementation` (TDD 程式實作) | `openspec/changes/archive/NEW-2026-003/tdd/test-plan.md` | `COMPLETED` | 完成 `INS02010ServiceImpl`、`INS02010View.vue` 等前後端實作，20 項單元測試與 4 項 Playwright 全綠燈 |
| **S6** | `s6-code-review-and-release` (審查與歸檔) | `openspec/changes/archive/NEW-2026-003/review-report.md` | `COMPLETED` | 產出程式碼審查報告並通過 Gate 2 / Gate 3 簽核歸檔至 `INS02010-policy-clause/spec.md` |

---

## 3. 過往審核與推進歷程 (Audit History)

| 時間戳記 | 站點 / 關卡 | 動作結果 | 操作 / 簽核人 | 審核與修改意見 |
| :--- | :--- | :--- | :--- | :--- |
| `2026-11-15T09:10:00+08:00` | `S1` | `ADVANCE` | Tony / PM Aaron | 完成 `proposal.md` 保單條款智慧查詢與可理賠保單清單需求範圍界定。 |
| `2026-11-15T09:16:17+08:00` | `S2` | `ADVANCE` | Tony / PM Aaron | 完成影響檔案盤點、`spec-delta.md` 與 `DTCLS001` 資料表結構異動申請 (`table-change-request.md`)，送交 Gate 1。 |
| `2026-11-15T09:20:45+08:00` | `GATE_1` | `APPROVED` | SA / PM Aaron | 核准 `DTCLS001` 新增資料表 DDL 與 `INS02010` 規格，簽核通過進入 S3。 |
| `2026-11-15T09:25:09+08:00` | `S3` | `ADVANCE` | Tony / QA | 站點 3 完成 `INS02010.feature`、StepDefs 與 Playwright E2E 骨架。 |
| `2026-11-15T09:35:57+08:00` | `S4` | `ADVANCE` | Tony / PG | 站點 4 空殼與 20 件單元測試已建立，`mvn test` 預期紅燈 20 件，已鎖定 `test-lock.json`。 |
| `2026-11-15T10:09:27+08:00` | `S5` | `ADVANCE` | Tony / PG | 單元測試 20 件通過，JaCoCo 行覆蓋率 82.78% 達標，Playwright E2E 4 件通過。 |
| `2026-11-19T21:03:04+08:00` | `S5` | `ADVANCE` | Tony / PG | 完成可理賠保單清單 (`GET /api/v1/policies/claimable`) 與南山人壽真實保單條款樣本 (`P20260031`, `P20260032`) 整合。 |
| `2026-11-23T14:00:00+08:00` | `S6` | `ADVANCE` | Tony / Tech Lead | 產出 `review-report.md`，確認 `verify-lock` 與 `verify-layers` 全數通過。 |
| `2026-11-23T14:10:00+08:00` | `GATE_2` | `APPROVED` | PM Aaron | 程式碼審查通過，確認分層隔離與身分證字號遮罩 (`A12****789`) 合規。 |
| `2026-11-23T14:20:00+08:00` | `GATE_3` | `APPROVED` | PM Aaron | [PUSH-20261123-ARCHIVED-INS02010] UAT 驗收通過，已將規格合併回 `openspec/specs/INS02010-policy-clause/spec.md` 與 `data-dictionary.md` 並完成結案歸檔。 |
