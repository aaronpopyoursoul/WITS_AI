# 產品待辦清單 (Product Backlog) - 家電銷售平台

> **文件狀態:** 草案，供 Sprint 規劃使用  
> **版本:** 1.0  
> **最後更新:** 2025-02-27  
> **對齊文件:** `business-requirements.md` · `ubiquitous-language.md` · `data-dictionary.md` · `project-plan.md`

---

## Epic 1: 商品管理與分類系統

### User Story: SAL01010 - 後台商品管理

- **Story:** 作為 **營運人員**，我想要 **管理平台上所有商品資料（查詢、新增、修改、匯入／匯出、下架）**，以便 **維護商品資訊並控制商品上架狀態**。
- **Acceptance Criteria:**
  - [ ] 系統提供查詢介面，可依「商品名稱」、「商品分類」、「商品狀態」篩選；結果列表顯示：商品編號、商品主圖、商品名稱、所屬分類、售價、庫存數量、商品狀態。
  - [ ] 系統提供新增／編輯表單，必填：商品名稱、商品分類、售價；可填：商品描述、規格、成本、庫存數量、商品狀態、商品圖片；所有欄位遵循 `data-dictionary.md` 對 `Product` 的定義與約束。
  - [ ] 「刪除」為軟刪除，僅將狀態改為下架，且刪除前有二次確認提示。
  - [ ] 支援「匯入商品」與「匯出列表」操作；商品分類下拉選單來源為 DTSALE002。
- **Tech Notes:**
  - **關聯數據表:** `DTSALE001` (商品主檔), `DTSALE002` (商品分類檔), `DTSALE006` (庫存檔)。
  - **架構約束:**
    - 後端依「ID 中心命名」建立 `SAL01010Controller` / `SAL01010Service`，以及 `DTSALE001Entity` / `DTSALE001Mapper`、`DTSALE002Entity` / `DTSALE002Mapper`、`DTSALE006Entity` / `DTSALE006Mapper`。
    - **必須**建立防腐層：`ProductConverter`（DTSALE001Entity ↔ Product DTO）、必要時 `CategoryConverter`（DTSALE002）、庫存寫入透過 Repository 封裝。
    - 前端建立 `views/SAL01010.vue`（或依專案慣例之對應頁面），列表與表單欄位對齊 data-dictionary。
  - `[AI 加速: 可基於上述命名規則與 data-dictionary，一鍵生成各層程式碼骨架]`

---

## Epic 2: 訂單管理與處理流程

### User Story: SAL02020 - 後台訂單管理

- **Story:** 作為 **營運及倉管人員**，我想要 **查詢訂單、檢視明細、更新訂單狀態並填寫物流單號與備註**，以便 **有效管理訂單流程並提供客戶服務**。
- **Acceptance Criteria:**
  - [ ] 可依「訂單編號」、「會員名稱／Email」、「訂單狀態」、「訂單日期區間」查詢；查詢結果清單顯示：訂單編號、訂購會員、訂單總額、訂單狀態、訂單時間。
  - [ ] 可點選「檢視明細」查看會員、收件人、地址及訂單明細（商品名稱、單價、數量、小計）；明細資料來源為 DTSALE005，並可組裝商品名稱等。
  - [ ] 可修改訂單狀態；當狀態為「已出貨」時可填寫物流單號，並可填寫內部備註（若表結構支援）。
  - [ ] 訂單狀態、枚舉值與 DTO 命名遵循 `data-dictionary.md` 之 `OrderStatusEnum` 與 Order 定義。
- **Tech Notes:**
  - **關聯數據表:** `DTSALE004` (訂單主檔), `DTSALE005` (訂單明細檔), `DTSALE003` (會員主檔)。
  - **架構約束:**
    - 後端建立 `SAL02020Controller` / `SAL02020Service`，以及 `DTSALE004Entity` / `DTSALE004Mapper`、`DTSALE005Entity` / `DTSALE005Mapper`、`DTSALE003Entity` / `DTSALE003Mapper`（查詢訂單時關聯會員）。
    - **必須**建立防腐層：`OrderConverter`（DTSALE004 ↔ Order DTO）、`OrderItemConverter`（DTSALE005 ↔ OrderItem DTO）；禁止將 Entity 暴露至 API。
    - 前端建立 `views/SAL02020.vue`，列表與明細對話框／擴展區對齊業務需求畫面簡圖。
  - `[AI 加速: 可基於上述命名規則與 data-dictionary，一鍵生成各層程式碼骨架]`

---

## Epic 3: 報表與數據

### User Story: SAL0B001 - 每日銷售報表生成批次

- **Story:** 作為 **系統／管理層**，我想要 **每日自動統計前一天的銷售數據並寫入報表檔**，以便 **管理層可查閱每日訂單數、銷售額與熱銷 Top 5 進行決策**。
- **Acceptance Criteria:**
  - [ ] 批次在每日指定時間（如凌晨 3:00）自動觸發；篩選 DTSALE004 中 order_date 為前一日且狀態非「待付款」、「已取消」的訂單。
  - [ ] 計算：總訂單數、總銷售額、總銷售商品件數；並自 DTSALE005 聚合前一日銷量 Top 5 商品 ID，寫入 DTSALE008（report_date、total_orders、total_revenue、top_selling_products、created_at）。
  - [ ] 成功或失敗結果均寫入結構化日誌；執行時間須滿足 NFR（如 5 分鐘內）。
- **Tech Notes:**
  - **關聯數據表:** 讀取 `DTSALE004` (訂單主檔), `DTSALE005` (訂單明細檔)；寫入 `DTSALE008` (每日銷售統計檔)。
  - **架構約束:**
    - 使用 Spring Batch 或專案選定之批次框架；統計邏輯封裝於獨立、可單元測試的服務中。
    - 綱要不可變：所有數據轉換與聚合均在應用程式記憶體中完成，再寫入 DTSALE008；DTO 可對應 `DailySalesReport`，top_selling_products 以明確結構（如 `List<TopSellingItem>`）解析與寫入。
  - `[AI 加速: 可生成 Job/Step/Reader/Writer 結構與核心統計邏輯之測試案例模板]`

---

## Epic 4: 系統整合與 API

### User Story: SAL0A001 - 查詢商品庫存 API

- **Story:** 作為 **WMS／ERP 等外部系統**，我想要 **以商品編號查詢即時庫存**，以便 **同步庫存或進行出貨規劃**。
- **Acceptance Criteria:**
  - [ ] 提供 `GET /api/inventory`，參數 `product_ids` 為逗號分隔之商品編號（例：`P00101,P00203`）。
  - [ ] 回應 200 OK，Body 為 JSON 陣列，每筆含 `productId`、`productName`、`quantity`；資料來源為 DTSALE006 與 DTSALE001（商品名稱）。
  - [ ] 實現適當的 API 認證與授權機制（如 API Key），僅限內部或授權系統呼叫。
- **Tech Notes:**
  - **關聯數據表:** `DTSALE001` (商品主檔), `DTSALE006` (庫存檔)。
  - **架構約束:**
    - 後端建立 `SAL0A001Controller` / `SAL0A001Service`，以及 `DTSALE001Entity` / `DTSALE001Mapper`、`DTSALE006Entity` / `DTSALE006Mapper`。
    - **必須**透過防腐層組裝回應：使用 `ProductConverter` 或專用 Inventory 查詢 DTO，禁止直接暴露 Entity；回應欄位名與業務需求一致（productId, productName, quantity）。
  - `[AI 加速: 可基於 data-dictionary 與 API 契約一鍵生成 Controller、Service 與 DTO 骨架]`

---

## 待辦清單與 Sprint 對齊

| 功能 ID | Epic | 建議優先級 | 依賴 |
|---------|------|------------|------|
| SAL01010 | Epic 1 商品管理 | P1 | Sprint 0（框架、DDL） |
| SAL02020 | Epic 2 訂單管理 | P1 | Sprint 0；可與 Epic 1 並行 |
| SAL0A001 | Epic 4 庫存 API | P2 | DTSALE001／DTSALE006 就緒後可獨立開發 |
| SAL0B001 | Epic 3 報表批次 | P2 | DTSALE004／DTSALE005 有測試數據後；可依賴訂單管理完成 |

---

**文件狀態:** 草案 · **版本:** 1.0 · **最後更新:** 2025-02-27
