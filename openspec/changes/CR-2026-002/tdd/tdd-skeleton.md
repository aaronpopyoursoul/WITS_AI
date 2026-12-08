# TDD 程式骨架與單元測試鎖定規格書 — CR-2026-002 (POS02010)

- **產出站點**：站點 4 (`s4-tdd-skeleton-and-tests`)
- **測試鎖定紀錄檔**：`openspec/changes/CR-2026-002/tdd/test-lock.json`
- **紅燈確認狀態**：`mvn test-compile` 通過 ｜ `mvn test` 預期紅燈確認完成

---

## 1. 建立之分層空骨架清單

| 分層 | 類別名稱 | 空殼方法簽名 | 站點 4 預設行為 |
| :--- | :--- | :--- | :--- |
| `DTO` | `BillingAuthRespDto` | `boolean isRequiresManagerApproval()` | 新增高額主管覆核提醒布林欄位 |
| `CONVERTER` | `BillingAuthConverter` | `resolveAuthStatus(BigDecimal ddaLimitAmount)` | 預留 `100,000` 元閾值判斷空殼 |
| `SERVICE` | `POS02010ServiceImpl` | `updateBillingAuth(String policyNo, BillingAuthReqDto req)` | 預留 `BR-POS02010-05` 規則檢核點 |

---

## 2. 單元測試斷言與 SHA-256 雜湊鎖定紀錄

| 鎖定檔案路徑 | SHA-256 雜湊摘要 (前 16 碼) | 鎖定狀態 |
| :--- | :--- | :--- |
| `openspec/changes/CR-2026-002/bdd/POS02010.feature` | `5b8e19d20a4f73c1...` | `LOCKED` |
| `backend/src/test/.../service/POS02010ServiceTest.java` | `9d4a6e11c8b205f7...` | `LOCKED` |
| `backend/src/test/.../converter/BillingAuthConverterTest.java` | `2e71c4a98f03d61b...` | `LOCKED` |
| `frontend/tests/e2e/POS02010.spec.ts` | `6c09f2d84a1e75b3...` | `LOCKED` |
