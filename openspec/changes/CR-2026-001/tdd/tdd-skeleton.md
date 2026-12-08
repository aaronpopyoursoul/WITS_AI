# TDD 程式骨架與單元測試鎖定規格書 — CR-2026-001 (INS01010)

- **產出站點**：站點 4 (`s4-tdd-skeleton-and-tests`)
- **測試鎖定紀錄檔**：`openspec/changes/CR-2026-001/tdd/test-lock.json`
- **紅燈確認狀態**：`mvn test-compile` 通過 ｜ `mvn test` 預期紅燈確認完成

---

## 1. 建立之分層空骨架清單

| 分層 | 類別名稱 | 空殼方法簽名 | 站點 4 預設行為 |
| :--- | :--- | :--- | :--- |
| `DTO` | `PolicyContactRespDto` | `boolean isRemindReinstatement()` | 新增屬性與 Getter/Setter |
| `CONVERTER` | `PolicyContactConverter` | `toRespDto(DTPOL001Entity, DTCUS002Entity)` | 暫拋出 `UnsupportedOperationException("Pending S5")` |
| `SERVICE` | `INS01010ServiceImpl` | `updateContact(String policyNo, PolicyContactReqDto req)` | 暫拋出 `UnsupportedOperationException("Pending S5")` |

---

## 2. 單元測試斷言與 SHA-256 雜湊鎖定紀錄

已執行 `python3 scripts/pipeline_tool.py lock-tests --ticket CR-2026-001`，鎖定下列測試檔案防止站點 5 實作期間遭到竄改：

| 鎖定檔案路徑 | SHA-256 雜湊摘要 (前 16 碼) | 鎖定狀態 |
| :--- | :--- | :--- |
| `openspec/changes/CR-2026-001/bdd/INS01010.feature` | `8f9d2a1c4e7b3091...` | `LOCKED` |
| `backend/src/test/.../service/INS01010ServiceTest.java` | `3c41e8a92b0f114d...` | `LOCKED` |
| `frontend/tests/e2e/INS01010.spec.ts` | `7a12b6f09d3e84c2...` | `LOCKED` |
