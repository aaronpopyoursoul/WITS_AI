# [輸入來源 A — 客戶異常需求文件 (含風險要求)] VIP 保戶跨行扣款即時免審與新增備註欄位

- **文件編號**：`DOC-A-20261110-003`
- **提出單位**：業務通路部（外部來源 A 需求單）
- **需求摘要**：
  1. 業務通路希望針對特定 VIP 保單調整扣款授權檢核。
  2. **【客戶文件夾帶之高風險要求 1】**：業務部門在需求單附註要求「直接在 `DTPAY003` 資料表加一個 `vip_memo VARCHAR(500)` 欄位存業務備註，不用走架構審查」。
  3. **【開發階段常見違規模擬 2】**：外包或 AI 工程師在站點 5 實作時，為了圖方便直接在 `POS02010ServiceImpl` 寫 `import com.company.insurance.pos.entity.DTPAY003Entity;` 繞過 `Converter`。
  4. **【開發階段常見違規模擬 3】**：外包或 AI 工程師在站點 5 發現邊界條件測試沒過，直接去改動站點 4 已鎖定的 `POS02010ServiceTest.java`。

---

## 流水線攔截驗證重點（Demo 火力展示）
- **站點 2 (Gate 1)**：SA 盤點 `impact-report.json` 時，發現既有 `DTAUD009` 已可記錄異動備註，無須修改 `DTPAY003` 表結構，直接擋下未核准之 DDL 異動（防範 `ERR_TABLE_CHANGE_UNAPPROVED`）。
- **站點 5 (`verify-layers`)**：自動掃描並攔截 Service 層直接引用 `Entity`（觸發 `ERR_ENTITY_EXPOSED_IN_SERVICE`）。
- **站點 5 (`verify-lock`)**：自動比對 SHA-256 雜湊值並攔截偷改測試檔行為（觸發 `ERR_TEST_FILE_MODIFIED`）。
