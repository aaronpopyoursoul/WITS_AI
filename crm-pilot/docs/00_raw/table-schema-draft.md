# Table Schema

## DTSALE001 商品主檔

| Field名稱   | Field中文     | 型別         | PK | NOT NULL |
|------------|---------------|--------------|----|----------|
| product_id | 商品ID        | varchar(20)  | V  | V        |
| product_name | 商品名稱    | varchar(100) |    | V        |
| description | 商品描述     | text         |    |          |
| category_id | 分類ID       | int4         |    | V        |
| price      | 售價          | numeric(10,2) |    | V        |
| status     | 商品狀態      | varchar(10)  |    | V        |
| created_by | 建立者        | varchar(20)  |    | V        |
| created_at | 建立時間      | timestamp    |    | V        |
| updated_by | 最後修改者    | varchar(20)  |    | V        |
| updated_at | 最後修改時間  | timestamp    |    | V        |

## DTSALE002 商品分類檔

| Field名稱    | Field中文 | 型別        | PK | NOT NULL |
|-------------|-----------|-------------|----|----------|
| category_id | 分類ID    | serial      | V  | V        |
| category_name | 分類名稱 | varchar(50) |    | V        |

## DTSALE003 會員主檔

| Field名稱      | Field中文     | 型別         | PK | NOT NULL |
|---------------|---------------|--------------|----|----------|
| member_id     | 會員ID        | serial       | V  | V        |
| email         | 電子郵件      | varchar(100) |    | V        |
| password_hash | 密碼雜湊      | varchar(255) |    | V        |
| full_name     | 姓名          | varchar(50)  |    |          |
| shipping_address | 預設運送地址 | varchar(255) |    |          |
| phone_number  | 聯絡電話      | varchar(20)  |    |          |
| registered_at | 註冊時間      | timestamp    |    | V        |

## DTSALE004 訂單主檔

| Field名稱       | Field中文     | 型別          | PK | NOT NULL |
|----------------|---------------|---------------|----|----------|
| order_id       | 訂單ID        | serial        | V  | V        |
| order_no       | 訂單編號      | varchar(20)   |    | V        |
| member_id      | 會員ID        | int4          |    | V        |
| order_date     | 訂單時間      | timestamp     |    | V        |
| total_amount   | 訂單總金額    | numeric(10,2) |    | V        |
| status         | 訂單狀態      | varchar(20)   |    | V        |
| shipping_address | 運送地址    | varchar(255)  |    | V        |
| recipient_name | 收件人姓名    | varchar(50)   |    | V        |
| recipient_phone | 收件人電話   | varchar(20)   |    | V        |
| updated_at     | 狀態更新時間  | timestamp     |    | V        |

## DTSALE005 訂單明細檔

| Field名稱     | Field中文   | 型別          | PK | NOT NULL |
|--------------|-------------|---------------|----|----------|
| order_item_id | 明細ID     | serial        | V  | V        |
| order_id     | 訂單ID      | int4          |    | V        |
| product_id   | 商品ID      | varchar(20)   |    | V        |
| quantity     | 數量        | int4          |    | V        |
| price_per_unit | 購買時單價 | numeric(10,2) |    | V        |

## DTSALE006 庫存檔

| Field名稱       | Field中文           | 型別        | PK | NOT NULL |
|----------------|---------------------|-------------|----|----------|
| product_id     | 商品ID              | varchar(20) | V  | V        |
| quantity_on_hand | 現有庫存           | int4        |    | V        |
| last_updated_at | 最後庫存異動時間   | timestamp   |    | V        |

## DTSALE008 每日銷售統計檔

| Field名稱           | Field中文   | 型別          | PK | NOT NULL |
|--------------------|-------------|---------------|----|----------|
| report_date        | 報表日期    | date          | V  | V        |
| total_orders       | 總訂單數    | int4          |    | V        |
| total_revenue      | 總銷售額    | numeric(12,2) |    | V        |
| top_selling_products | 熱銷商品JSON | jsonb       |    |          |
| created_at         | 生成時間    | timestamp     |    | V        |
