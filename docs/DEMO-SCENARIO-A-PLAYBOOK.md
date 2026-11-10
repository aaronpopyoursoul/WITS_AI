# 輸入來源 A（舊系統規格轉入 / 客戶訪談 / 客戶需求文件）Demo 實戰劇本

本文件提供在 `feat/scenario-source-aaron-demoA` 分支上，向客戶（PM、SA、QA、Tech Lead、業務主管）現場展示 **OpenSpec + SSD → BDD → TDD 六大站點流水線** 的完整講稿與指令。

---

## 一、Demo 核心故事線：為什麼拆成這 3 個情境？

客戶最常問：「**我們的輸入來源很亂（有舊系統綠幕文件、有會議訪談紀錄、還有夾帶不合理改表要求的業務需求單），這套 AI 開發流水線真的能接得住嗎？**」

我們以「**`POS02010` 續期保費自動扣款帳號授權作業**」為主軸，將「輸入來源 A」拆解為 3 個真實演進情境：

| 情境代號 | 單號與類型 | 輸入來源 A 原始文件 (`source-a-raw-input.md`) | 對準客戶角色痛點 | 流水線展示亮點 |
| :--- | :--- | :--- | :--- | :--- |
| **情境 A-1**<br>舊系統規格轉入 | [`NEW-2026-001`](../openspec/changes/NEW-2026-001/)<br>(`NEW_FEATURE`) | [`source-a-raw-input.md`](../openspec/changes/NEW-2026-001/source-a-raw-input.md)<br>AS/400 綠幕 `SCR-POS201` 規格書轉入 | **SA / 資安稽核**：舊系統欄位縮寫亂、銀行帳號明文無遮罩 | • **S1/S2**：對齊資料字典 `DTPAY003`，強制於 `BillingAuthConverter` 實作身分證與銀行帳號雙重遮罩<br>• **S3～S6**：從 0 到 1 產出後端與 Vue 3 頁面 |
| **情境 A-2**<br>客戶訪談紀錄轉入 | [`CR-2026-002`](../openspec/changes/CR-2026-002/)<br>(`CHANGE_REQUEST`) | [`source-a-raw-input.md`](../openspec/changes/CR-2026-002/source-a-raw-input.md)<br>保費帳務科與內控風控訪談紀錄 | **PM / 業務經辦 / QA**：口語訪談說「滿 10 萬要主管覆核」，怕做漏或改壞扣款批次 | • **S1**：將口語「10 萬待覆核」收斂為 `ddaLimitAmount >= 100000` 與 `PENDING_REVIEW`<br>• **S2**：精準盤點 4 個允許修改檔案與 `INSB0010` 迴歸範圍<br>• **S3**：轉為業務看得懂的中文 Gherkin `.feature` |
| **情境 A-3**<br>異常需求與防呆攔截 | [`CR-2026-003`](../openspec/changes/CR-2026-003/)<br>(`CHANGE_REQUEST`) | [`source-a-raw-input.md`](../openspec/changes/CR-2026-003/source-a-raw-input.md)<br>夾帶亂加 DB 欄位要求的外部需求單 | **Tech Lead / 架構師**：怕業務隨便要求改 DB 表結構、怕工程師/AI 偷改測試或破壞分層 | • **S2 (Gate 1)**：駁回非必要的 `DTPAY003` 加欄位要求<br>• **S5 (`verify-lock`)**：秒抓偷改測試檔 (`ERR_TEST_FILE_MODIFIED`)<br>• **S5 (`verify-layers`)**：秒抓 Service 直接 import Entity (`ERR_ENTITY_EXPOSED_IN_SERVICE`) |

---

## 二、現場 5 分鐘 Live Demo 指令步驟

### Step 1：展示「輸入來源 A」如何經過 S1 → S3 變成標準規格與 BDD 測試
在 IDE 並排開啟以下檔案給客戶看「轉譯前後對比」：
1. **原始訪談紀錄**：[`openspec/changes/CR-2026-002/source-a-raw-input.md`](../openspec/changes/CR-2026-002/source-a-raw-input.md)
2. **站點 1 範圍界定**：[`openspec/changes/CR-2026-002/proposal.md`](../openspec/changes/CR-2026-002/proposal.md)
3. **站點 2 影響範圍與規格**：[`openspec/changes/CR-2026-002/impact-report.json`](../openspec/changes/CR-2026-002/impact-report.json) 與 [`spec-delta.md`](../openspec/changes/CR-2026-002/spec-delta.md)
4. **站點 3 驗收情境**：[`openspec/changes/CR-2026-002/bdd/POS02010.feature`](../openspec/changes/CR-2026-002/bdd/POS02010.feature)

---

### Step 2：執行一鍵正向驗收（展示 S1 ～ S6 合規通過與時程統計表）
在終端機執行：

```bash
python3 scripts/demo_source_a_scenarios.py --mode happy-path
```

客戶會看到：
- `NEW-2026-001`、`CR-2026-002`、`CR-2026-003` 的 5 個測試檔案雜湊鎖定全部 `[通過]`
- `backend/src/main/java` 分層隔離檢查 `[通過]`
- 自動印出 **需求單開發流水線執行時程統計表**（包含各單總工時、退件次數與 UAT 一次通過率）

---

### Step 3：高潮展示 — 現場模擬「工程師/AI 違規」被流水線秒擋

1. **模擬工程師在 Service 直接 import Entity（破壞分層）**：
   ```bash
   python3 scripts/demo_source_a_scenarios.py --mode trap-entity
   ```
   > 畫面立即爆出：`[未通過] ERR_ENTITY_EXPOSED_IN_SERVICE：發現 1 處直接引用 Entity`（展示完會自動還原乾淨狀態）。

2. **模擬工程師在 S5 偷改 S4 已鎖定的單元測試檔（竄改測試）**：
   ```bash
   python3 scripts/demo_source_a_scenarios.py --mode trap-test-lock
   ```
   > 畫面立即爆出：`[未通過] ERR_TEST_FILE_MODIFIED：偵測到已鎖定的測試檔案遭到修改`（展示完會自動還原乾淨狀態）。
