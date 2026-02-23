# Table Schema - 家電銷售平台 CRM 系統

## Table Schema

### DTSALE001 商品主檔
| Field名稱 | Field中文 | 型別 | PK | NOT NULL | 說明 |
| :--- | :--- | :--- | :-: | :-: | :--- |
| product_id | 商品ID | varchar(20) | V | V | 商品編號 (例如: P00101) |
| product_name | 商品名稱 | varchar(100) | | V | |
| description | 商品描述 | text | | | 富文本編輯器內容 |
| category_id | 分類ID | int4 | | V | 關聯 DTSALE002 |
| cost_price | 成本價 | numeric(10,2) | | V | 用於利潤報表計算 |
| price | 售價 | numeric(10,2) | | V | 前台顯示售價 |
| warranty_months | 保固月數 | int4 | | V | 預設家電保固期 |
| status | 商品狀態 | varchar(10) | | V | Draft, Active, Inactive, OutOfStock |
| created_by | 建立者 | varchar(20) | | V | |
| created_at | 建立時間 | timestamp | | V | |
| updated_by | 最後修改者 | varchar(20) | | V | |
| updated_at | 最後修改時間 | timestamp | | V | |

### DTSALE002 商品分類檔
| Field名稱 | Field中文 | 型別 | PK | NOT NULL | 說明 |
| :--- | :--- | :--- | :-: | :-: | :--- |
| category_id | 分類ID | serial | V | V | 自增 ID |
| category_name | 分類名稱 | varchar(50) | | V | 例如：冰箱、洗衣機 |
| parent_id | 上層分類ID | int4 | | | 用於多級分類架構 |
| sort_order | 排序序號 | int4 | | V | 前台顯示順序 |

### DTSALE003 會員主檔 (CRM 核心)
| Field名稱 | Field中文 | 型別 | PK | NOT NULL | 說明 |
| :--- | :--- | :--- | :-: | :-: | :--- |
| member_id | 會員ID | serial | V | V | |
| email | 電子郵件 | varchar(100) | | V | 兼任登入帳號 |
| password_hash | 密碼雜湊 | varchar(255) | | V | |
| full_name | 姓名 | varchar(50) | | V | |
| gender | 性別 | varchar(10) | | | CRM 畫像用 |
| birthday | 生日 | date | | | 用於發送生日禮券 |
| member_level | 會員等級 | varchar(20) | | V | General, VIP, BlackCard |
| total_spent | 累積消費總額 | numeric(12,2) | | V | 用於等級升等判斷 |
| shipping_address | 預設地址 | varchar(255) | | | |
| phone_number | 聯絡電話 | varchar(20) | | V | |
| registered_at | 註冊時間 | timestamp | | V | |
| last_login_at | 最後登入時間 | timestamp | | | 判斷會員活躍度 |

### DTSALE004 訂單主檔
| Field名稱 | Field中文 | 型別 | PK | NOT NULL | 說明 |
| :--- | :--- | :--- | :-: | :-: | :--- |
| order_id | 訂單ID | serial | V | V | |
| order_no | 訂單編號 | varchar(20) | | V | 顯示給客戶 (如 ORD-2024...) |
| member_id | 會員ID | int4 | | V | |
| order_date | 訂單時間 | timestamp | | V | |
| total_amount | 訂單總金額 | numeric(10,2) | | V | |
| payment_method | 支付方式 | varchar(20) | | V | CreditCard, ATM, LinePay |
| invoice_no | 發票號碼 | varchar(20) | | | 電子發票編號 |
| status | 訂單狀態 | varchar(20) | | V | Pending, Processing, Shipped... |
| logistics_no | 物流單號 | varchar(50) | | | 出貨後填入 |
| shipping_address | 運送地址 | varchar(255) | | V | |
| recipient_name | 收件人姓名 | varchar(50) | | V | |
| recipient_phone | 收件人電話 | varchar(20) | | V | |
| internal_memo | 內部備註 | text | | | 營運端註記用 |
| updated_at | 狀態更新時間 | timestamp | | V | |

### DTSALE005 訂單明細檔
| Field名稱 | Field中文 | 型別 | PK | NOT NULL | 說明 |
| :--- | :--- | :--- | :-: | :-: | :--- |
| order_item_id | 明細ID | serial | V | V | |
| order_id | 訂單ID | int4 | | V | |
| product_id | 商品ID | varchar(20) | | V | |
| serial_number | 商品SN序號 | varchar(50) | | | 家電維修保固追蹤關鍵 |
| quantity | 數量 | int4 | | V | |
| price_per_unit | 成交單價 | numeric(10,2) | | V | 紀錄購買時的折扣價 |

### DTSALE006 庫存檔
| Field名稱 | Field中文 | 型別 | PK | NOT NULL | 說明 |
| :--- | :--- | :--- | :-: | :-: | :--- |
| product_id | 商品ID | varchar(20) | V | V | |
| quantity_on_hand | 現有庫存 | int4 | | V | 實體倉庫總數 |
| quantity_reserved | 預扣庫存 | int4 | | V | 已下單待付款之數量 |
| last_updated_at | 最後異動時間 | timestamp | | V | |

### DTSALE008 每日銷售統計檔 (CRM BI 使用)
| Field名稱 | Field中文 | 型別 | PK | NOT NULL | 說明 |
| :--- | :--- | :--- | :-: | :-: | :--- |
| report_date | 報表日期 | date | V | V | |
| total_orders | 總訂單數 | int4 | | V | 當日成交筆數 |
| total_revenue | 總銷售額 | numeric(12,2) | | V | 當日成交金額 |
| total_cost | 總成本額 | numeric(12,2) | | V | 當日銷售商品總成本 |
| new_members | 新增會員數 | int4 | | V | 當日註冊人數 |
| top_selling_products | 熱銷商品JSON | jsonb | | | 記錄前五名商品摘要 |
| created_at | 生成時間 | timestamp | | V | |

---

### 技術設計重點備註：
1.  **DTSALE003 會員主檔**：新增了 `member_level` 與 `total_spent`，這是 CRM 自動化分級（RFM 模型）的基礎，系統可根據 `total_spent` 每晚自動計算並調整等級。
2.  **DTSALE005 訂單明細檔**：新增 `serial_number (SN)`。對於家電銷售，追蹤每一台售出機器的序號（SN）是處理後續維修與確認是否為公司正貨的關鍵。
3.  **DTSALE006 庫存檔**：引入 `quantity_reserved` (預扣庫存)。當顧客放入購物車或下單未付款時，系統應在此欄位加數，計算「可用庫存」時應為 `quantity_on_hand - quantity_reserved`，以防超賣。
4.  **DTSALE008 銷售統計**：增加 `total_cost` 欄位，這讓管理層能即時在 CRM 儀表板看到「毛利分析」而非僅有營業額。
