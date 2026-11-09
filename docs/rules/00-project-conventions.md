# 00 — 專案基本規範：編號對應、修改範圍與資料表結構管理

本文件說明專案內所有需求單、規格文件、程式碼檔案與資料表之間的編號對應規則，以及日常開發與變更時應遵守的基本原則。

---

## 1. 編號命名規則

為了讓每一段程式碼都能清楚查到對應的業務需求與資料表，專案統一採用以下三種編號：

### 1.1 需求單號 (`TicketID`)
每一張進入開發流程的需求單，皆對應 `openspec/changes/<需求單號>/` 下的一個獨立資料夾：
- **新增功能單**：`NEW-<年份>-<3碼流水號>`（例如：`NEW-2026-001`）
- **需求變更單**：`CR-<年份>-<3碼流水號>`（例如：`CR-2026-001`）

### 1.2 功能代號 (`FeatureID`)
每個業務功能皆有唯一的 8 碼代號，格式為 `<3碼業務模組><1碼類型><4碼序號>`：
- **業務模組範例**：
  - `INS`：保單行政作業
  - `POS`：保全契約變更
  - `UND`：核保作業
  - `CLM`：理賠作業
- **功能類型碼**：
  - `0`：包含前端畫面與後端 API 的一般功能（例如：`INS01010` 保單聯絡資料維護）
  - `A`：純後端 API 服務（例如：`INSA0010` 保單狀態即時查詢 API）
  - `B`：排程與批次作業（例如：`INSB0010` 每日續期保費扣款批次）

### 1.3 資料表代號 (`TableID`)
既有資料庫中的每張資料表皆有對應代號，格式如 `DTPOL001`（保單主檔）、`DTCUS002`（保戶聯絡資料檔）、`DTAUD009`（保全變更稽核紀錄檔）。

---

## 2. 檔案命名與編號對應表

新增或修改檔案時，請依下表規則命名，確保從檔名即可辨識所屬功能或資料表：

| 分層項目 | 命名規則 | 實際範例（以 `INS01010` / `DTPOL001` 為例） |
| :--- | :--- | :--- |
| **後端 Controller** | `<FeatureID>Controller.java` | `controller/INS01010Controller.java` |
| **後端 Service 介面** | `<FeatureID>Service.java` | `service/INS01010Service.java` |
| **後端 Service 實作** | `<FeatureID>ServiceImpl.java` | `service/impl/INS01010ServiceImpl.java` |
| **業務傳輸物件 (DTO)** | `<業務語義名稱>Dto.java` | `dto/PolicyContactReqDto.java`、`dto/PolicyContactRespDto.java` |
| **資料轉換器 (Converter)** | `<業務語義名稱>Converter.java` | `converter/PolicyContactConverter.java` |
| **後端 Mapper 介面** | `<TableID>Mapper.java` | `mapper/DTPOL001Mapper.java` |
| **後端 MyBatis XML** | `<TableID>Mapper.xml` | `resources/mapper/DTPOL001Mapper.xml` |
| **資料庫實體 (Entity)** | `<TableID>Entity.java` | `entity/DTPOL001Entity.java` |
| **前端頁面元件 (View)** | `<FeatureID>View.vue` | `frontend/src/views/INS01010View.vue` |
| **前端組合式函式** | `use<FeatureID>.ts` | `frontend/src/composables/useINS01010.ts` |
| **BDD 驗收情境檔** | `<FeatureID>.feature` | `backend/src/test/resources/features/INS01010.feature` |
| **後端單元測試檔** | `<FeatureID>ServiceTest.java` | `backend/src/test/java/.../service/INS01010ServiceTest.java` |
| **前端 E2E 測試檔** | `<FeatureID>.spec.ts` | `frontend/tests/e2e/INS01010.spec.ts` |

---

## 3. 修改範圍控制與資料表結構管理

### 3.1 依影響範圍清單修改檔案
- 在站點 2（影響範圍分析與規格撰寫）完成並由 SA/SD 確認後，會產出 `impact-report.json`，列出本次允許新增或修改的檔案清單。
- 後續撰寫程式時，僅限調整清單內列出的檔案，避免順手修改其他無關程式而引發非預期的副作用。若開發途中發現確實需要調整其他檔案，請先退回站點 2 更新影響範圍並經確認後再行修改。

### 3.2 既有資料表結構管理原則
- 既有系統的資料表結構（Table Schema / DDL）原則上保持穩定，日常功能開發與需求變更不得直接新增、刪除或修改資料表欄位。
- 若因業務需求確實無法在現有欄位下完成，必須在站點 2 提出「**資料表結構異動申請**」，說明：
  1. 異動原因與無法使用現有欄位的評估說明
  2. 預計執行的 DDL 內容（Flyway 遷移檔）
  3. 受影響的其他功能清單與退版復原做法
- 資料表結構異動申請須經系統架構師與 Tech Lead 簽核同意後，方可納入開發。

### 3.3 測試資料與個資保護規範
- 開發與測試過程一律使用虛構的模擬測試資料，不得將真實保戶姓名、身分證字號、電話、地址或保單號碼寫入規格文件、測試案例或程式碼註解中。
- 系統回傳前端或寫入系統日誌（Log）時，敏感個資欄位（如身分證字號、銀行帳號）必須依規定進行遮罩處理，密碼與金鑰設定一律由環境變數讀取。
