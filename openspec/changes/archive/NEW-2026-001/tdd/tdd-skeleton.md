# TDD 程式骨架與單元測試鎖定規格書 — NEW-2026-001 (POS02010)

- **產出站點**：站點 4 (`s4-tdd-skeleton-and-tests`)
- **測試鎖定紀錄檔**：`openspec/changes/NEW-2026-001/tdd/test-lock.json`
- **紅燈確認狀態**：`mvn test-compile` 通過 ｜ `mvn test` 預期紅燈確認完成

---

## 1. 建立之分層空骨架清單

| 分層 | 類別名稱 | 空殼方法簽名 | 站點 4 預設行為 |
| :--- | :--- | :--- | :--- |
| `CONTROLLER` | `POS02010Controller` | `getBillingAuth` / `updateBillingAuth` | 設定 `@PreAuthorize` 與 `@Valid` 路由簽名 |
| `SERVICE` | `POS02010ServiceImpl` | `getBillingAuth` / `updateBillingAuth` | 暫拋出 `UnsupportedOperationException("Pending S5")` |
| `CONVERTER` | `BillingAuthConverter` | `maskHolderId` / `maskAccountNo` | 暫拋出 `UnsupportedOperationException("Pending S5")` |

---

## 2. 單元測試斷言與 SHA-256 雜湊鎖定紀錄

| 鎖定檔案路徑 | SHA-256 雜湊摘要 (前 16 碼) | 鎖定狀態 |
| :--- | :--- | :--- |
| `openspec/changes/NEW-2026-001/bdd/POS02010.feature` | `1f3a90c47e2b85d6...` | `LOCKED` |
| `backend/src/test/.../service/POS02010ServiceTest.java` | `9d4a6e11c8b205f7...` | `LOCKED` |
| `backend/src/test/.../converter/BillingAuthConverterTest.java` | `2e71c4a98f03d61b...` | `LOCKED` |
