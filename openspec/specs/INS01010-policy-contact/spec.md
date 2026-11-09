# INS01010 — 保單聯絡資料查詢與變更作業（系統現況規格書）

- **功能代號**：`INS01010`
- **所屬子系統**：`POS_CHANGE`（保全契約變更模組）
- **使用資料表**：`DTPOL001`（唯讀查詢）、`DTCUS002`（查詢與更新）、`DTAUD009`（新增稽核紀錄）

---

## 1. 功能說明與使用權限

提供保全櫃檯經辦人員（`ROLE_POS_OFFICER`）依保單號碼查詢保戶目前的聯絡手機與通訊地址，並辦理聯絡資料變更。客服查詢人員（`ROLE_CS_VIEWER`）僅可查詢，無修改權限。

---

## 2. 現況商業規則

- **BR-INS01010-01（保單狀態檢查）**：僅開放保單狀態為 `EFFECTIVE`（有效，`pol_sts_cd = '01'`）的保單辦理聯絡資料線上變更；其餘狀態一律拒絕修改並回傳 HTTP `422`。
- **BR-INS01010-02（欄位格式檢查）**：`mobilePhone` 須符合台灣手機格式 `^09[0-9]{8}$`；`mailingAddress` 不得空白且長度須為 6～200 字元。
- **BR-INS01010-03（身分證號遮罩）**：回傳前端的要保人身分證字號 `maskedHolderId` 須遮罩第 4～7 碼。
- **BR-INS01010-04（稽核紀錄）**：更新聯絡資料成功時，須在同一個資料庫交易（`@Transactional`）內寫入修改前後內容至 `DTAUD009`。

---

## 3. API 規格

### 3.1 查詢保單聯絡資料
- **路徑**：`GET /api/v1/policies/{policyNo}/contact`
- **允許角色**：`ROLE_POS_OFFICER`、`ROLE_CS_VIEWER`
- **回傳物件 (`PolicyContactRespDto`)**：
  - `policyNo` (`String`)：保單號碼
  - `maskedHolderId` (`String`)：遮罩後要保人身分證號
  - `policyStatus` (`String`)：保單狀態（`EFFECTIVE` / `LAPSED` / `SURRENDERED`）
  - `mobilePhone` (`String`)：聯絡手機
  - `zipCode` (`String`)：郵遞區號
  - `mailingAddress` (`String`)：通訊地址
  - `updatedAt` (`LocalDateTime`)：最後修改時間

### 3.2 更新保單聯絡資料
- **路徑**：`PUT /api/v1/policies/{policyNo}/contact`
- **允許角色**：`ROLE_POS_OFFICER`
- **輸入物件 (`PolicyContactReqDto`)**：
  - `mobilePhone` (`String`, 必填)
  - `zipCode` (`String`, 必填)
  - `mailingAddress` (`String`, 必填)
  - `expectedUpdatedAt` (`LocalDateTime`, 必填，用於比對資料是否已被他人修改)
- **回應狀態碼**：
  - `200 OK`：更新成功，回傳最新 `PolicyContactRespDto`
  - `400 Bad Request`：輸入欄位格式錯誤
  - `403 Forbidden`：登入角色無修改權限
  - `404 Not Found`：查無該保單號碼
  - `409 Conflict`：`expectedUpdatedAt` 與目前資料庫不一致（樂觀鎖衝突）
  - `422 Unprocessable Entity`：保單狀態不符變更資格
