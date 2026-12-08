# 壽險業務名詞與資料表欄位對照表 (Data Dictionary)

本文件整理系統常用的業務名詞、Java `DTO` 屬性名稱，以及既有資料庫 `Entity` / `Mapper` 的對應關係，供撰寫規格書、轉換器（`Converter`）與 API 時統一參照。

---

## 1. 資料表與 Java 類別對應總表

| 資料表代號 | 資料表中文名稱 | Entity 與 Mapper 命名 | 業務 DTO 命名範例 | 轉換器 (Converter) 命名 |
| :--- | :--- | :--- | :--- | :--- |
| **`DTPOL001`** | 保單主檔 | `DTPOL001Entity`、`DTPOL001Mapper` | `PolicySummaryDto` | `PolicyMasterConverter` |
| **`DTCUS002`** | 保戶聯絡資料檔 | `DTCUS002Entity`、`DTCUS002Mapper` | `PolicyContactReqDto`、`PolicyContactRespDto` | `PolicyContactConverter` |
| **`DTPAY003`** | 續期扣款授權檔 | `DTPAY003Entity`、`DTPAY003Mapper` | `BillingAuthDto` | `BillingAuthConverter` |
| **`DTAUD009`** | 保全變更稽核紀錄檔 | `DTAUD009Entity`、`DTAUD009Mapper` | `PosAuditLogDto` | `PosAuditConverter` |
| **`DTCLS001`** | 保單條款適用檔 | `DTCLS001Entity`、`DTCLS001Mapper` | `PolicyClauseRecordDto`、`PolicyClauseQueryRespDto` | `PolicyClauseConverter` |

---

## 2. 資料表欄位明細與轉換規則

### 2.1 `DTPOL001` — 保單主檔

| 資料庫欄位名 | 資料型別 | DTO 屬性名 (camelCase) | 欄位說明與轉換規則 |
| :--- | :--- | :--- | :--- |
| `pol_no` | `VARCHAR(16)` | `policyNo` | 保單號碼（主鍵），格式為 `P` 開頭加 8 碼數字（如 `P20260001`）。 |
| `ins_id_no` | `VARCHAR(12)` | `maskedHolderId` | 要保人身分證字號。回傳前端時須於 `Converter` 將第 4～7 碼遮罩為 `*`（如 `A12****789`），且不得明文寫入系統日誌。 |
| `pol_sts_cd` | `CHAR(2)` | `policyStatus` | 保單狀態代碼。於 `Converter` 轉換為 `PolicyStatusEnum`：<br>• `"01"` → `EFFECTIVE`（有效）<br>• `"02"` → `LAPSED`（停效）<br>• `"09"` → `SURRENDERED`（已解約） |
| `eff_dt` | `DATE` | `effectiveDate` | 保單生效日期。 |

### 2.2 `DTCUS002` — 保戶聯絡資料檔

| 資料庫欄位名 | 資料型別 | DTO 屬性名 (camelCase) | 欄位說明與轉換規則 |
| :--- | :--- | :--- | :--- |
| `pol_no` | `VARCHAR(16)` | `policyNo` | 保單號碼（對應 `DTPOL001.pol_no`）。 |
| `mbl_tel` | `VARCHAR(15)` | `mobilePhone` | 聯絡手機號碼，驗證格式為 `^09[0-9]{8}$`。 |
| `comm_zip` | `VARCHAR(6)` | `zipCode` | 郵遞區號（支援 3 碼、5 碼或 6 碼數字）。 |
| `comm_addr` | `VARCHAR(200)` | `mailingAddress` | 通訊地址，必填，長度須介於 6 ～ 200 字元之間。 |
| `upd_usr_id` | `VARCHAR(20)` | `updatedBy` | 最後修改人員員工編號，由後端登入狀態取得，不接受前端傳入。 |
| `upd_ts` | `TIMESTAMP` | `updatedAt` | 最後修改時間（同時用於修改時的樂觀鎖比對，避免多人同時覆寫）。 |

### 2.3 `DTPAY003` — 續期扣款授權檔

| 資料庫欄位名 | 資料型別 | DTO 屬性名 (camelCase) | 欄位說明與轉換規則 |
| :--- | :--- | :--- | :--- |
| `pol_no` | `VARCHAR(16)` | `policyNo` | 保單號碼（對應 `DTPOL001.pol_no`）。 |
| `bnk_cd` | `CHAR(3)` | `bankCode` | 扣款銀行總行代號（3 碼數字，如 `"812"`、`"004"`）。 |
| `acct_no` | `VARCHAR(16)` | `maskedAccountNo` | 扣款銀行帳號（10～14 碼數字）。回傳前端與寫入稽核紀錄時，須於 `BillingAuthConverter` 僅保留前 4 碼與後 4 碼，中間遮罩為 `****`（如 `1234****9012`）。 |
| `auth_sts_cd` | `CHAR(1)` | `authStatus` | 扣款授權狀態代碼。於 `BillingAuthConverter` 轉換：<br>• `"A"` → `ACTIVE`（已生效）<br>• `"P"` → `PENDING_REVIEW`（待主管覆核）<br>• `"R"` → `REJECTED`（核印退件） |
| `dda_lmt_amt` | `NUMERIC(12,2)` | `ddaLimitAmount` | 單筆自動扣款授權上限金額（新臺幣元）。 |
| `upd_usr_id` | `VARCHAR(20)` | `updatedBy` | 最後修改人員員工編號。 |
| `upd_ts` | `TIMESTAMP` | `updatedAt` | 最後修改時間（同時用於修改時的樂觀鎖比對）。 |

### 2.4 `DTAUD009` — 保全變更稽核紀錄檔

| 資料庫欄位名 | 資料型別 | DTO 屬性名 (camelCase) | 欄位說明與轉換規則 |
| :--- | :--- | :--- | :--- |
| `aud_id` | `BIGSERIAL` | `auditId` | 稽核流水號（主鍵）。 |
| `pol_no` | `VARCHAR(16)` | `policyNo` | 異動之保單號碼。 |
| `chg_type` | `VARCHAR(20)` | `changeType` | 異動項目代號（例如 `CONTACT_UPDATE`）。 |
| `before_json` | `TEXT` | `beforeSnapshot` | 修改前欄位內容摘要（敏感欄位須遮罩）。 |
| `after_json` | `TEXT` | `afterSnapshot` | 修改後欄位內容摘要（敏感欄位須遮罩）。 |
| `opr_usr_id` | `VARCHAR(20)` | `operatorId` | 執行變更之經辦人員員工編號。 |
| `created_at` | `TIMESTAMP` | `createdAt` | 紀錄建立時間。 |

### 2.5 `DTCLS001` — 保單條款適用檔（`NEW-2026-003` 新增）

| 資料庫欄位名 | 資料型別 | DTO 屬性名 (camelCase) | 欄位說明與轉換規則 |
| :--- | :--- | :--- | :--- |
| `cls_id` | `BIGSERIAL` | （不回傳前端） | 條款列流水號（主鍵）。 |
| `pol_no` | `VARCHAR(16)` | `policyNo` | 保單號碼（對應 `DTPOL001.pol_no`）。 |
| `cls_cd` | `VARCHAR(20)` | `clauseCode` | 條款代號（如 `HPCHI2`、`HYPHI`、`SHI`、`PA117`）。 |
| `cls_nm` | `VARCHAR(100)` | `clauseName` | 條款名稱（如 `南山人壽全心溢靠2醫療保險`、`南山人壽安心旅行平安保險`）。 |
| `cls_txt` | `TEXT` | `clauseText` / `excerpt` | 條款內文。僅於內部 `PolicyClauseRecordDto` 使用 `clauseText`，對外 API `PolicyClauseQueryRespDto` 僅回傳摘錄 `excerpt`，不回傳完整原始內文。 |
| `appl_from_dt` | `DATE` | `applicableFrom` | 適用起日（含當日）。 |
| `appl_to_dt` | `DATE` | `applicableTo` | 適用迄日（含當日）；`NULL` 表示尚未結束。 |
