# 資料字典 (Data Dictionary) - 家電銷售平台

> 本文件依 `table-schema.md` 與 `ubiquitous-language.md` 撰寫，為每一張核心資料表提供欄位級別的 DTO 命名、業務規則與枚舉建議，供 Converter 與 API 設計一致使用。

---

## DTSALE001 - 商品主檔

- **對應通用語言概念:** `Product` (商品)
- **強制類命名:** `DTSALE001Entity`, `DTSALE001Mapper`
- **關聯功能 ID:** `SAL01010` (後台商品管理), `SAL0A001` (查詢商品庫存 API)

| 欄位名稱 | 建議 DTO 命名 (camelCase) | 資料型別 | 描述 | 業務規則與枚舉值 |
|:---|:---|:---|:---|:---|
| product_id | productCode | varchar(20) | 商品編號 | **格式驗證:** 建議符合業務編碼規則（如 `^P\d{5}$`）。業務主鍵，對外勿暴露原始欄位名。 |
| product_name | productName | varchar(100) | 商品名稱 | 商品中文名稱，高頻查詢與列表顯示；建議建立索引。 |
| description | description | text | 商品描述 | 富文本或長文，列表查詢勿 SELECT *，僅明細/編輯時載入。 |
| category_id | categoryId | int4 | 分類ID | 外鍵關聯至 `DTSALE002(category_id)`。DTO 可另帶 `categoryName` 由 JOIN 或組裝取得。 |
| price | price | numeric(10,2) | 售價 | 商品售價，精度 2 位小數。訂單成立時快照至 DTSALE005，禁止以訂單明細回寫。 |
| status | productStatus | varchar(10) | 商品狀態 | **枚舉:** `ProductStatusEnum`（`ON_SALE`: 上架, `OFF_SALE`: 下架, `OUT_OF_STOCK`: 缺貨）。須以 Enum + 轉換器與 DB 字串互轉。 |
| created_by | createdBy | varchar(20) | 建立者 | 稽核用，由防腐層寫入時填入；API 可選填。 |
| created_at | createdAt | timestamp | 建立時間 | 稽核用。 |
| updated_by | updatedBy | varchar(20) | 最後修改者 | 稽核用。 |
| updated_at | updatedAt | timestamp | 最後修改時間 | 稽核用；可作為樂觀鎖依據。 |

---

## DTSALE002 - 商品分類檔

- **對應通用語言概念:** `Category` (商品分類)
- **強制類命名:** `DTSALE002Entity`, `DTSALE002Mapper`
- **關聯功能 ID:** `SAL01010` (後台商品管理)

| 欄位名稱 | 建議 DTO 命名 (camelCase) | 資料型別 | 描述 | 業務規則與枚舉值 |
|:---|:---|:---|:---|:---|
| category_id | categoryId | serial | 分類ID | 主鍵，關聯 DTSALE001.category_id。 |
| category_name | categoryName | varchar(50) | 分類名稱 | 唯讀參考，列表與下拉選單用；可快取。 |

---

## DTSALE003 - 會員主檔

- **對應通用語言概念:** `Member` (會員)
- **強制類命名:** `DTSALE003Entity`, `DTSALE003Mapper`
- **關聯功能 ID:** `SAL02020` (後台訂單管理，以會員查詢訂單)

| 欄位名稱 | 建議 DTO 命名 (camelCase) | 資料型別 | 描述 | 業務規則與枚舉值 |
|:---|:---|:---|:---|:---|
| member_id | memberId | serial | 會員ID | 主鍵，DTSALE004 透過 member_id 關聯。 |
| email | email | varchar(100) | 電子郵件 | 登入帳號與訂單查詢條件；建議 UNIQUE 索引。 |
| password_hash | (勿暴露至 DTO) | varchar(255) | 密碼雜湊 | **敏感資訊:** 嚴禁出現在 DTO、API 回應或 log；僅認證層使用。 |
| full_name | fullName | varchar(50) | 姓名 | 可選，用於收件人預設。 |
| shipping_address | defaultShippingAddress | varchar(255) | 預設運送地址 | 訂單可帶入預設，但每筆訂單以 DTSALE004 儲存當下快照。 |
| phone_number | phoneNumber | varchar(20) | 聯絡電話 | 聯絡與收件用。 |
| registered_at | registeredAt | timestamp | 註冊時間 | 稽核或行銷分析用。 |

---

## DTSALE004 - 訂單主檔

- **對應通用語言概念:** `Order` (訂單)
- **強制類命名:** `DTSALE004Entity`, `DTSALE004Mapper`
- **關聯功能 ID:** `SAL02020` (後台訂單管理), `SAL0B001` (每日銷售報表批次)

| 欄位名稱 | 建議 DTO 命名 (camelCase) | 資料型別 | 描述 | 業務規則與枚舉值 |
|:---|:---|:---|:---|:---|
| order_id | orderId | serial | 訂單ID | 主鍵，DTSALE005 透過 order_id 關聯。 |
| order_no | orderNo | varchar(20) | 訂單編號 | 業務編號，對外展示與查詢；建議 UNIQUE 索引，Repository 提供 `findByOrderNo(String)`。 |
| member_id | memberId | int4 | 會員ID | 外鍵關聯至 `DTSALE003(member_id)`。列表 DTO 可帶 memberEmail 由 JOIN 或組裝取得。 |
| order_date | orderDate | timestamp | 訂單時間 | 下單時間；報表與查詢常依此篩選，建議索引。 |
| total_amount | totalAmount | numeric(10,2) | 訂單總金額 | 訂單成立時計算寫入，勿由明細動態回寫（可作一致性檢查）。 |
| status | orderStatus | varchar(20) | 訂單狀態 | **枚舉:** `OrderStatusEnum`（`PENDING_PAYMENT`: 待付款, `PROCESSING`: 處理中, `SHIPPED`: 已出貨, `COMPLETED`: 已完成, `CANCELLED`: 已取消）。須以 Enum + 轉換器與 DB 字串對應。 |
| shipping_address | shippingAddress | varchar(255) | 運送地址 | 下單時快照，不與會員主檔同步。 |
| recipient_name | recipientName | varchar(50) | 收件人姓名 | 下單時快照。 |
| recipient_phone | recipientPhone | varchar(20) | 收件人電話 | 下單時快照。 |
| updated_at | updatedAt | timestamp | 狀態更新時間 | 出貨、取消等狀態變更時更新。 |

**備註:** 業務需求中之「物流單號」、「內部備註」若未於本表實作，可能為延伸欄位或獨立表，需與表結構對齊後再補入資料字典。

---

## DTSALE005 - 訂單明細檔

- **對應通用語言概念:** `OrderItem` (訂單明細)
- **強制類命名:** `DTSALE005Entity`, `DTSALE005Mapper`
- **關聯功能 ID:** `SAL02020` (後台訂單管理), `SAL0B001` (每日銷售報表批次)

| 欄位名稱 | 建議 DTO 命名 (camelCase) | 資料型別 | 描述 | 業務規則與枚舉值 |
|:---|:---|:---|:---|:---|
| order_item_id | orderItemId | serial | 明細ID | 主鍵。 |
| order_id | orderId | int4 | 訂單ID | 外鍵關聯至 `DTSALE004(order_id)`。 |
| product_id | productCode | varchar(20) | 商品ID | 外鍵關聯至 `DTSALE001(product_id)`。DTO 可帶 productName 由 JOIN 或組裝取得。 |
| quantity | quantity | int4 | 數量 | 訂單成立時寫入，出貨後勿改。 |
| price_per_unit | pricePerUnit | numeric(10,2) | 購買時單價 | **冗餘快照:** 下單時價格快照，禁止因 DTSALE001 價格變更而回寫或同步。 |

---

## DTSALE006 - 庫存檔

- **對應通用語言概念:** `Inventory` (庫存)
- **強制類命名:** `DTSALE006Entity`, `DTSALE006Mapper`
- **關聯功能 ID:** `SAL01010` (後台商品管理), `SAL0A001` (查詢商品庫存 API)

| 欄位名稱 | 建議 DTO 命名 (camelCase) | 資料型別 | 描述 | 業務規則與枚舉值 |
|:---|:---|:---|:---|:---|
| product_id | productCode | varchar(20) | 商品ID | 主鍵，與 DTSALE001 一對一；更新庫存須透過 Repository，考慮樂觀鎖或 SELECT FOR UPDATE 避免超賣。 |
| quantity_on_hand | quantityOnHand | int4 | 現有庫存 | 即時庫存數量，高頻讀寫；API 回應欄位名可為 `quantity` 以符合對外契約。 |
| last_updated_at | lastUpdatedAt | timestamp | 最後庫存異動時間 | 每次異動更新，便於稽核與對帳。 |

---

## DTSALE008 - 每日銷售統計檔

- **對應通用語言概念:** `DailySalesReport` (每日銷售統計)
- **強制類命名:** `DTSALE008Entity`, `DTSALE008Mapper`
- **關聯功能 ID:** `SAL0B001` (每日銷售報表生成批次)

| 欄位名稱 | 建議 DTO 命名 (camelCase) | 資料型別 | 描述 | 業務規則與枚舉值 |
|:---|:---|:---|:---|:---|
| report_date | reportDate | date | 報表日期 | 主鍵，每日一筆；統計日為「前一日」。 |
| total_orders | totalOrders | int4 | 總訂單數 | 前一日已付款（狀態非待付款、已取消）之訂單筆數。 |
| total_revenue | totalRevenue | numeric(12,2) | 總銷售額 | 前一日已付款訂單之金額總和。 |
| top_selling_products | topSellingProducts | jsonb | 熱銷商品JSON | **結構建議:** DTO 以 `List<TopSellingItem>` 等明確結構解析，避免魔法結構。內容為前一日銷量 Top 5 商品 ID 或陣列。僅由批次寫入，唯讀。 |
| created_at | createdAt | timestamp | 生成時間 | 批次執行完成時間。 |

---

**文件狀態:** 設計規格 · **版本:** 1.0 · **最後更新:** 2025-02-27
