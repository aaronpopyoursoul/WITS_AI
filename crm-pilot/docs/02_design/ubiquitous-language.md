# 通用語言 (Ubiquitous Language) - 家電銷售平台

> 本文件定義核心業務概念及其在 DTO/VO 層與 Entity 層的命名對應，供開發團隊與 `data-dictionary.md` 一致使用。  
> **原則：** DTO/VO 使用語義化 PascalCase；Entity/Mapper 按資料表 ID 命名；Converter 負責兩者翻譯。

---

## 核心術語對照表

| 術語 | DTO / VO 表示 (PascalCase) | 對應 Entity 命名 | 分類 (DDD Stereotype) | 定義 |
|:---|:---|:---|:---|:---|
| 商品 | `Product` | `DTSALE001Entity` | Aggregate Root | 平台上販售的家電品項，含商品編號、名稱、分類、售價、庫存、狀態等；為商品管理與訂單明細關聯的核心對象。 |
| 商品分類 | `Category` | `DTSALE002Entity` | Entity | 商品所屬類別（如「冰箱」、「洗衣機」、「電視」），供商品主檔關聯與下拉選單使用。 |
| 會員 | `Member` | `DTSALE003Entity` | Aggregate Root | 註冊會員之基本資料與聯絡方式，供訂單關聯與收件人預設使用。 |
| 訂單 | `Order` | `DTSALE004Entity` | Aggregate Root | 顧客一次結帳所產生之交易單據，含訂單編號、會員、總金額、狀態、收件資訊與明細。 |
| 訂單明細 | `OrderItem` | `DTSALE005Entity` | Entity | 訂單內之單一商品項目，含商品、數量與下單時單價快照；從屬於 Order 聚合。 |
| 庫存 | `Inventory` | `DTSALE006Entity` | Entity | 單一商品之即時庫存數量，供可售性判斷、圈存／扣減與庫存 API 使用。 |
| 每日銷售統計 | `DailySalesReport` | `DTSALE008Entity` | Entity | 由批次產出之單日銷售摘要（總訂單數、總銷售額、熱銷 Top 5），供報表查閱；寫入後唯讀。 |
| 商品編號 | `ProductCode` | (嵌入式) | Value Object | 商品之唯一業務識別碼，格式如 `P00101`；對應 DB 欄位 `product_id`。 |
| 訂單編號 | `OrderNo` | (嵌入式) | Value Object | 訂單之業務編號，對外展示與查詢用；對應 DB 欄位 `order_no`。 |
| 商品狀態 | `ProductStatus` | (嵌入式) | Value Object / Enum | 商品之銷售狀態：上架（販售中）、下架（後台可見前台隱藏）、缺貨（暫停販售）。DTO 層建議以 `ProductStatusEnum` 表示。 |
| 訂單狀態 | `OrderStatus` | (嵌入式) | Value Object / Enum | 訂單之生命週期狀態：待付款、處理中（已付款待出貨）、已出貨、已完成（顧客已簽收）、已取消。DTO 層建議以 `OrderStatusEnum` 表示。 |
| 會員等級 | `MemberTier` | (嵌入式) | Value Object / Enum | 會員之等級：普通會員、VIP 會員（享有特定折扣）。DTO 層建議以 `MemberTierEnum` 表示（若 DTSALE003 有對應欄位）。 |
| 收件人 | `Recipient` | (嵌入式) | Value Object | 訂單之收件人姓名、電話與運送地址；下單時快照，不與會員主檔同步。 |
| 圈存 | (領域行為) | — | Domain Concept | 訂單成立（待付款）時暫時保留庫存，付款成功後正式扣減；不單獨對應一張表，由庫存與訂單流程協作。 |

---

## 命名對應原則摘要

- **Controller / Service / View：** 依功能 ID 命名（如 `SAL01010` 對應之後台商品管理相關類）。
- **Entity / Mapper：** 依資料表 ID 命名（如 `DTSALE001Entity`, `DTSALE001Mapper`）。
- **DTO / VO：** 使用上表之 PascalCase 術語（如 `Product`, `Order`, `OrderItem`）；欄位使用 camelCase（如 `productCode`, `orderStatus`）。
- **Converter：** 負責 `DTSALE00xEntity` ↔ `Product` / `Order` 等 DTO 之轉換，不暴露 Entity 至業務或 API 層。

---

**文件狀態:** 設計規格 · **版本:** 1.0 · **最後更新:** 2025-02-27
