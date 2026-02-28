# 數據庫設計規格書 - v1.0 (遺留系統防禦性指南)

## 前言與核心防禦策略

本文件描述家電銷售平台所依賴之現有資料庫表結構。這些表格命名與設計可能帶有遺留系統的歷史包袱，短期內無法重構。開發團隊**必須 (MUST)** 採用以下策略，在應用程式與遺留數據庫之間建立清晰邊界，隔離複雜性並降低長期維護風險：

- **防腐層 (Anti-Corruption Layer):** 在我們的程式碼與遺留數據庫之間建立翻譯層。所有與資料庫的對話（讀寫、型別轉換、狀態碼對應）都應集中在此層，避免業務邏輯直接依賴資料庫欄位名稱或魔法值。
- **倉儲模式 (Repository Pattern):** 所有數據訪問必須通過 Repository 進行，**禁止**在業務邏輯或 API 層出現裸露的 SQL 或數據庫客戶端調用。Repository 負責封裝查詢、聚合與持久化細節。
- **數據傳輸對象 (DTO):** **嚴禁**將底層的數據庫實體 (Entity) 直接暴露給上層業務或 API。所有對外數據交換必須通過語義清晰、命名一致的 DTO；Entity 僅在持久化層內部使用，並在邊界處轉換為 DTO。

---

## 第一部分：外部輸入數據源 (唯讀參考)

目前專案未定義由外部系統同步之唯讀數據源。此章節預留，供未來整合使用（例如：從 ERP 同步商品主檔、從會員中心同步會員資料時，可將對應表列於此並標註唯讀與同步策略）。

---

## 第二部分：本系統核心數據表 (讀寫操作)

### DTSALE001 - 商品主檔

記錄平台上所有販售家電之基本資料，供前台展示與後台商品管理使用。

| 欄位名 | 型別 | 約束 | 描述 | 架構師註解 (Architect's Notes) |
|--------|------|------|------|--------------------------------|
| product_id | varchar(20) | PK, NOT NULL | 商品ID | 業務主鍵，用於訂單明細與庫存關聯。**建議:** Repository 提供 `findById(String productId)`，對外一律使用 DTO，勿暴露欄位命名。 |
| product_name | varchar(100) | NOT NULL | 商品名稱 | 高頻查詢與列表顯示。**[性能瓶頸]** 商品列表常依名稱搜尋，**建議:** 在 `V2__add_indexes.sql` 中為 `product_name` 建立索引（如 GIN 全文或 B-tree）。 |
| description | text | — | 商品描述 | 富文本或長文，查詢列表勿 SELECT *，僅在明細/編輯時載入。 |
| category_id | int4 | NOT NULL | 分類ID | **[隱含關聯]** 關聯至 `DTSALE002(category_id)`。**建議:** Entity 使用 `@ManyToOne` 關聯 Category，`FetchType.LAZY`；DTO 僅暴露 `categoryId` 與可選 `categoryName`。 |
| price | numeric(10,2) | NOT NULL | 售價 | 訂單成立時應將當下價格快照至 DTSALE005，勿在訂單明細中回寫此欄位。 |
| status | varchar(10) | NOT NULL | 商品狀態 | **[魔法數字]** 實際語義為「上架／下架／缺貨」。**動作:** 在程式碼中定義 Enum（如 `ProductStatus { ON_SALE, OFF_SALE, OUT_OF_STOCK }`），並透過轉換器與 DB 字串互轉，禁止在業務邏輯中寫死字串。 |
| created_by | varchar(20) | NOT NULL | 建立者 | 稽核用，由防腐層在寫入時填入。 |
| created_at | timestamp | NOT NULL | 建立時間 | 稽核用。 |
| updated_by | varchar(20) | NOT NULL | 最後修改者 | 稽核用。 |
| updated_at | timestamp | NOT NULL | 最後修改時間 | 樂觀鎖或衝突偵測可選用。 |

---

### DTSALE002 - 商品分類檔

記錄商品分類主資料（如「冰箱」、「洗衣機」、「電視」），供商品主檔關聯與下拉選單使用。

| 欄位名 | 型別 | 約束 | 描述 | 架構師註解 (Architect's Notes) |
|--------|------|------|------|--------------------------------|
| category_id | serial | PK, NOT NULL | 分類ID | 主鍵由序列產生，關聯 DTSALE001.category_id。 |
| category_name | varchar(50) | NOT NULL | 分類名稱 | 唯讀參考用，列表與篩選高頻使用。**建議:** Repository 提供 `findAllCategories()` 並可快取，避免重複查詢。 |

---

### DTSALE003 - 會員主檔

記錄註冊會員之基本資料與聯絡方式，供訂單關聯與收件人預設使用。

| 欄位名 | 型別 | 約束 | 描述 | 架構師註解 (Architect's Notes) |
|--------|------|------|------|--------------------------------|
| member_id | serial | PK, NOT NULL | 會員ID | 主鍵，DTSALE004 訂單主檔透過 member_id 關聯。 |
| email | varchar(100) | NOT NULL | 電子郵件 | 登入帳號與訂單查詢條件。**[性能瓶頸]** 若訂單查詢常以「會員Email」篩選，需透過 JOIN 或預先反查 member_id；**建議:** 在 `email` 上建立 UNIQUE 索引並用於查詢。 |
| password_hash | varchar(255) | NOT NULL | 密碼雜湊 | 嚴禁出現在任何 DTO 或 log 中；僅在認證層使用。 |
| full_name | varchar(50) | — | 姓名 | 可選用於收件人預設。 |
| shipping_address | varchar(255) | — | 預設運送地址 | 訂單可帶入預設，但每筆訂單應以 DTSALE004 儲存當下快照。 |
| phone_number | varchar(20) | — | 聯絡電話 | 聯絡與收件用。 |
| registered_at | timestamp | NOT NULL | 註冊時間 | 稽核或行銷分析用。 |

---

### DTSALE004 - 訂單主檔

記錄每筆訂單之摘要：訂購人、總金額、狀態、收件資訊與狀態更新時間。

| 欄位名 | 型別 | 約束 | 描述 | 架構師註解 (Architect's Notes) |
|--------|------|------|------|--------------------------------|
| order_id | serial | PK, NOT NULL | 訂單ID | 主鍵，DTSALE005 透過 order_id 關聯。 |
| order_no | varchar(20) | NOT NULL | 訂單編號 | 業務編號，對外展示與查詢用。**建議:** 唯一索引，Repository 提供 `findByOrderNo(String)`。 |
| member_id | int4 | NOT NULL | 會員ID | **[隱含關聯]** 關聯至 `DTSALE003(member_id)`。**建議:** Entity 使用 `@ManyToOne`，`FetchType.LAZY`；列表 DTO 僅需 member_id 或 email，避免 N+1。 |
| order_date | timestamp | NOT NULL | 訂單時間 | **[性能瓶頸]** 報表與查詢常依日期區間篩選。**動作:** 在 `V2__add_indexes.sql` 中為 `order_date` 建立索引；若以「日期+狀態」查詢，可考慮複合索引 (order_date, status)。 |
| total_amount | numeric(10,2) | NOT NULL | 訂單總金額 | 訂單成立時計算並寫入，勿由明細動態加總後回寫（可作為一致性檢查）。 |
| status | varchar(20) | NOT NULL | 訂單狀態 | **[魔法數字]** 語義為「待付款／處理中／已出貨／已完成／已取消」。**動作:** 定義 `OrderStatus` Enum，並透過轉換器與 DB 字串對應。 |
| shipping_address | varchar(255) | NOT NULL | 運送地址 | 下單時快照，不與會員主檔同步。 |
| recipient_name | varchar(50) | NOT NULL | 收件人姓名 | 下單時快照。 |
| recipient_phone | varchar(20) | NOT NULL | 收件人電話 | 下單時快照。 |
| updated_at | timestamp | NOT NULL | 狀態更新時間 | 出貨、取消等狀態變更時更新。 |

---

### DTSALE005 - 訂單明細檔

記錄每筆訂單內之商品項目、數量與**購買當下單價**，為訂單成立時之快照。

| 欄位名 | 型別 | 約束 | 描述 | 架構師註解 (Architect's Notes) |
|--------|------|------|------|--------------------------------|
| order_item_id | serial | PK, NOT NULL | 明細ID | 主鍵。 |
| order_id | int4 | NOT NULL | 訂單ID | **[隱含關聯]** 關聯至 `DTSALE004(order_id)`。**建議:** Entity 使用 `@ManyToOne` Order，`FetchType.LAZY`；查詢訂單明細時以 order_id 批次載入，避免 N+1。 |
| product_id | varchar(20) | NOT NULL | 商品ID | **[隱含關聯]** 關聯至 `DTSALE001(product_id)`。明細僅存 ID，商品名稱等以 JOIN 或 DTO 組裝取得。 |
| quantity | int4 | NOT NULL | 數量 | 訂單成立時寫入，出貨後勿改。 |
| price_per_unit | numeric(10,2) | NOT NULL | 購買時單價 | **[冗餘數據]** 此為下單時之價格快照。**策略:** 視為唯讀事件數據，**禁止**因 DTSALE001 價格變更而回寫或同步此欄位。 |

---

### DTSALE006 - 庫存檔

記錄每個商品之即時庫存數量，供前台可售性、訂單圈存/扣減與庫存 API 使用。

| 欄位名 | 型別 | 約束 | 描述 | 架構師註解 (Architect's Notes) |
|--------|------|------|------|--------------------------------|
| product_id | varchar(20) | PK, NOT NULL | 商品ID | 與 DTSALE001 一對一對應。**建議:** 更新庫存時務必透過 Repository 封裝，並考慮樂觀鎖或 SELECT FOR UPDATE 避免超賣。 |
| quantity_on_hand | int4 | NOT NULL | 現有庫存 | 高頻讀寫。**[性能瓶頸]** 庫存 API 與下單流程常依 product_id 查詢。**動作:** product_id 為主鍵已具索引；若存在依「庫存數範圍」查詢需求，再評估額外索引。 |
| last_updated_at | timestamp | NOT NULL | 最後庫存異動時間 | 每次庫存異動時更新，便於稽核與對帳。 |

---

### DTSALE008 - 每日銷售統計檔

由批次作業產出之每日銷售摘要，供管理層報表查閱；寫入後不應被業務邏輯更新。

| 欄位名 | 型別 | 約束 | 描述 | 架構師註解 (Architect's Notes) |
|--------|------|------|------|--------------------------------|
| report_date | date | PK, NOT NULL | 報表日期 | 主鍵，每日一筆。 |
| total_orders | int4 | NOT NULL | 總訂單數 | 前一日已付款訂單筆數。 |
| total_revenue | numeric(12,2) | NOT NULL | 總銷售額 | 前一日已付款訂單金額總和。 |
| top_selling_products | jsonb | — | 熱銷商品JSON | **[冗餘數據]** 儲存 Top 5 商品 ID 或結構化陣列。**策略:** 僅由批次寫入，視為唯讀；查詢時用應用層解析 JSON，勿在 DB 內更新。**建議:** 在 DTO 中定義明確結構（如 `List<TopSellingItem>`）避免魔法結構。 |
| created_at | timestamp | NOT NULL | 生成時間 | 批次執行完成時間。 |

---

## 附錄：推斷的實體關係圖 (Inferred ERD)

以下 Mermaid ERD 根據上述**隱含關聯**繪製，供開發者理解表與表之間的關係。實際實作時請透過 Repository 與 DTO 隔離，勿直接暴露外鍵結構。

> **若預覽只顯示程式碼：** 在 Cursor / VS Code 安裝擴充 **「Markdown Preview Mermaid Support」** 後重新開啟預覽即可渲染圖表；或將下方程式碼複製至 [Mermaid Live Editor](https://mermaid.live) 檢視。

```mermaid
erDiagram
    DTSALE002 ||--o{ DTSALE001 : "category_id"
    DTSALE003 ||--o{ DTSALE004 : "member_id"
    DTSALE004 ||--o{ DTSALE005 : "order_id"
    DTSALE001 ||--o{ DTSALE005 : "product_id"
    DTSALE001 ||--|| DTSALE006 : "product_id"

    DTSALE002 {
        serial category_id PK
        varchar category_name
    }

    DTSALE001 {
        varchar product_id PK
        varchar product_name
        text description
        int category_id FK
        numeric price
        varchar status
    }

    DTSALE003 {
        serial member_id PK
        varchar email
        varchar password_hash
        varchar full_name
        varchar shipping_address
        varchar phone_number
        timestamp registered_at
    }

    DTSALE004 {
        serial order_id PK
        varchar order_no
        int member_id FK
        timestamp order_date
        numeric total_amount
        varchar status
        varchar shipping_address
        varchar recipient_name
        varchar recipient_phone
        timestamp updated_at
    }

    DTSALE005 {
        serial order_item_id PK
        int order_id FK
        varchar product_id FK
        int quantity
        numeric price_per_unit
    }

    DTSALE006 {
        varchar product_id PK
        int quantity_on_hand
        timestamp last_updated_at
    }

    DTSALE008 {
        date report_date PK
        int total_orders
        numeric total_revenue
        jsonb top_selling_products
        timestamp created_at
    }
```

---

**文件狀態:** 設計規格 · **版本:** 1.0 · **最後更新:** 2025-02-27
