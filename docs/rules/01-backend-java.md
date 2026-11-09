# 01 — 後端開發規範（Java Spring Boot + MyBatis）

本文件說明後端專案的分層職責、DTO 與 Entity 轉換隔離做法、錯誤處理及安全檢查事項。

---

## 1. 系統環境與技術版本

- **Java 版本**：JDK 17 以上
- **核心框架**：Spring Boot 3.x + Spring Security
- **資料庫存取**：MyBatis + Flyway（資料庫版本管理）
- **物件轉換**：MapStruct 或專用 Converter 類別
- **參數驗證**：Jakarta Validation (`@Valid`, `@NotBlank`, `@Pattern` 等)

---

## 2. 分層職責與呼叫順序

後端程式碼採標準分層架構，呼叫方向統一為：
`Controller` → `Service` → `Converter` → `Mapper` → `Entity (Database)`

```text
[資料庫資料表：DTPOL001 / DTCUS002]
        ↕ MyBatis SQL 映射
[DTPOL001Entity / DTPOL001Mapper]      <-- 資料表存取層（以資料表代號命名）
        ↕ PolicyContactConverter       <-- 資料轉換層（負責欄位名稱與狀態代碼轉換）
[PolicyContactReqDto / RespDto]        <-- 業務資料傳輸物件（使用清楚的英文業務語義）
        ↕
[INS01010Service / INS01010Controller] <-- 業務邏輯與 API 層（以功能代號命名）
```

### 各層撰寫規定

1. **Controller 層 (`controller/<FeatureID>Controller.java`)**
   - 負責設定路由路徑、接收 HTTP 請求參數、加上 `@Valid` 驗證輸入格式、標註 `@PreAuthorize` 檢查操作角色權限，並呼叫對應的 `Service`。
   - 請勿在 Controller 內撰寫商業邏輯判斷或直接呼叫 `Mapper`。

2. **Service 層 (`service/<FeatureID>Service.java` & `ServiceImpl.java`)**
   - 負責所有商業規則檢查、狀態判斷、交易控制（`@Transactional(rollbackFor = Exception.class)`）及稽核紀錄寫入。
   - **重要規定**：Service 公開方法的輸入參數與回傳型別一律使用 `DTO`；在 `ServiceImpl` 內部不得直接將 `Entity` 回傳給上層，亦應透過 `Converter` 完成 `Entity` 與 `DTO` 的雙向轉換。

3. **Converter 資料轉換層 (`converter/<業務名稱>Converter.java`)**
   - 既有資料表常有歷史欄位縮寫（如 `pol_sts_cd`、`mbl_tel`）或狀態代碼（如 `"01"` 代表有效、`"02"` 代表停效、`"09"` 代表解約）。
   - 所有「資料庫欄位名稱 ↔ 業務英文名稱」、「資料庫代碼 ↔ Java Enum（如 `PolicyStatusEnum`）」以及「個資遮罩邏輯」，統一集中於 `Converter` 處理，避免在 `Service` 商業邏輯中直接比對 `"01"`、`"02"` 等常數字串。

4. **Mapper 與 Entity 層 (`mapper/<TableID>Mapper.java`、`entity/<TableID>Entity.java`)**
   - 僅對應單一或關聯資料表的讀寫操作。
   - MyBatis XML 撰寫 SQL 時，外部傳入參數**必須一律使用 `#{}` 預編譯參數**，禁止使用 `${}` 字串拼接，以防止 SQL Injection。
   - 列表查詢請明確列出所需欄位，避免對包含長文字欄位的資料表使用 `SELECT *`。

---

## 3. 註解、例外處理與日誌規定

1. **程式碼註解**：
   - 使用繁體中文撰寫註解，重點說明「**為什麼有這條商業規則或邊界條件**」，並標註關聯的需求單號或規則編號（例如：`// 依據 BR-INS01010-01：停效保單允許更新地址，但須回傳復效提醒旗標`）。
2. **例外處理**：
   - 商業規則檢查未通過時，拋出明確的業務例外（如 `BusinessRuleException(ErrorCode.POLICY_SURRENDERED)`），交由 `GlobalExceptionHandler` 統一轉為標準錯誤回應格式，禁止吞掉 Exception 或僅印出 `printStackTrace()`。
3. **日誌紀錄 (Log)**：
   - 使用 SLF4J 結構化記錄關鍵寫入操作（包含 `requestId`、操作人員帳號、保單號碼與執行結果），但禁止將保戶身分證號、完整地址或密碼明文寫入 Log。
