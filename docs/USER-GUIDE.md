# 軟體開發與變更交付流水線 — 操作說明書 (User Guide)

本說明書介紹如何依照 **OpenSpec 規格管理** 與 **SSD → BDD → TDD** 作業順序，處理日常的新增功能單與需求變更單。

---

## 一、作業流程總覽

![軟體開發與需求變更交付流水線作業總覽](./diagrams/software-delivery-pipeline.png)

![SSD → BDD → TDD 作業推進順序與系統分層結構說明圖](./diagrams/ssd-bdd-tdd-workflow.png)

整套流程分為 6 個標準作業站點與 3 個人工確認關卡：

1. **站點 1 (`s1-requirement-proposal`)**：讀取 `ticket.yaml` 需求單，對照資料字典統一業務名詞，區分處理範圍並產出 `proposal.md`。
2. **站點 2 (`s2-ssd-impact-and-spec`)**：盤點受影響的程式碼與共用資料表功能，列出允許修改檔案清單（`impact-report.json`），撰寫規格變更說明書（`spec-delta.md`）。
   - **人工關卡 Gate 1（SA / SD）**：確認影響範圍無遺漏、規格正確後簽核放行。若需調整資料表欄位，須一併完成「資料表結構異動申請」審核。
3. **站點 3 (`s3-bdd-acceptance-scenarios`)**：將簽核後的規格轉寫為 Gherkin `.feature` 驗收測試情境，並產生後端 Cucumber 與前端 Playwright 測試步驟骨架。
4. **站點 4 (`s4-tdd-skeleton-and-tests`)**：建立後端 `DTO / Converter / Service / Controller` 空殼與完整的 JUnit 5 單元測試，確認專案可編譯且測試因尚未實作而呈現未通過（紅燈），接著執行 `lock-tests` 記錄測試檔雜湊值。
5. **站點 5 (`s5-tdd-implementation`)**：在保持測試檔案不變的前提下，完成 `Converter`、`Service`、`Controller` 與前端 Vue 3 頁面實作，使所有測試通過，並執行 `verify-lock` 與 `verify-layers` 檢查。
6. **站點 6 (`s6-code-review-and-release`)**：核對規格書、驗收情境、程式差異與測試覆蓋率報告，產出 `review-report.md`。
   - **人工關卡 Gate 2（Tech Lead）**：審查通過後合併程式並由 CI/CD 部署至 SIT / UAT 測試環境。
   - **人工關卡 Gate 3（QA / PM）**：完成 UAT 驗收簽核後，將 `spec-delta.md` 變更內容合併更新至 `openspec/specs/` 系統現況規格書，並將需求單目錄移入 `archive/` 歸檔。

---

## 二、逐步操作教學（以需求變更單為例）

### 步驟 1：建立需求單工作目錄
收到新的需求或變更單時，執行以下指令建立工作資料夾：

```bash
python3 scripts/pipeline_tool.py init-ticket \
  --ticket CR-2026-002 \
  --feature INS01010 \
  --type CHANGE_REQUEST \
  --title "新增保單電子郵件聯絡欄位驗證規則"
```

執行後會自動建立 `openspec/changes/CR-2026-002/` 資料夾與各階段空白範本。請先開啟該目錄下的 `ticket.yaml`，依 `schemas/ticket-intake.schema.json` 欄位說明填入需求內容（實際填寫方式可參考範例目錄 `openspec/changes/CR-2026-001/`）。

---

### 步驟 2：執行站點 1 與站點 2（SSD 需求整理與規格撰寫）
1. 參照 `skills/s1-requirement-proposal/SKILL.md` 完成 `proposal.md`。
2. 參照 `skills/s2-ssd-impact-and-spec/SKILL.md` 完成 `impact-report.json` 與 `spec-delta.md`。
3. 請 SA 或 SD 檢查確認無誤後，記錄 Gate 1 簽核通過：

```bash
python3 scripts/pipeline_tool.py approve-gate \
  --ticket CR-2026-002 \
  --feature INS01010 \
  --gate GATE_1 \
  --reviewer "SA"
```

---

### 步驟 3：執行站點 3 與站點 4（建立 BDD 情境與 TDD 單元測試並鎖定）
1. 參照 `skills/s3-bdd-acceptance-scenarios/SKILL.md` 產出 `bdd/INS01010.feature` 與測試步驟骨架。
2. 參照 `skills/s4-tdd-skeleton-and-tests/SKILL.md` 建立 Java 分層空殼與 `*Test.java` 單元測試。
3. 確認 `mvn test-compile` 編譯成功、且 `mvn test` 執行結果為未通過（紅燈）後，鎖定測試檔案：

```bash
python3 scripts/pipeline_tool.py lock-tests \
  --ticket CR-2026-002 \
  --test-dir backend/src/test
```

---

### 步驟 4：執行站點 5（實作商業邏輯並檢查合規）
1. 參照 `skills/s5-tdd-implementation/SKILL.md` 完成 `Converter`、`ServiceImpl`、`Controller`、MyBatis XML 與前端 `Vue 3` 頁面開發（過程中請勿修改已鎖定的測試檔）。
2. 執行後端 `mvn verify` 與前端 `npx playwright test` 確認所有測試全數通過。
3. 執行測試鎖與分層隔離檢查：

```bash
# 確認測試檔雜湊值與站點 4 鎖定時一致
python3 scripts/pipeline_tool.py verify-lock --ticket CR-2026-002

# 確認 Controller 與 Service 未違規直接引用 Entity
python3 scripts/pipeline_tool.py verify-layers --target backend/src/main/java
```

---

### 步驟 5：執行站點 6（程式碼審查、UAT 驗收與規格歸檔）
1. 參照 `skills/s6-code-review-and-release/SKILL.md` 產出 `review-report.md`。
2. Tech Lead 審查通過後記錄 Gate 2 簽核，並部署至測試環境：
   ```bash
   python3 scripts/pipeline_tool.py approve-gate \
     --ticket CR-2026-002 --feature INS01010 --gate GATE_2 --reviewer "TechLead"
   ```
3. QA 與業務單位完成 UAT 驗收後記錄 Gate 3 簽核：
   ```bash
   python3 scripts/pipeline_tool.py approve-gate \
     --ticket CR-2026-002 --feature INS01010 --gate GATE_3 --reviewer "QA"
   ```
4. 將 `spec-delta.md` 的新增或修改規則合併回 `openspec/specs/INS01010-policy-contact/spec.md`，並將 `openspec/changes/CR-2026-002/` 移入 `openspec/changes/archive/` 保存。

---

## 三、查看執行時程統計報表

可隨時執行以下指令，檢視各張需求單的處理時間、退件修改次數與一次通過比例：

```bash
python3 scripts/pipeline_tool.py summary-report --file logs/pipeline-events.sample.jsonl
```
