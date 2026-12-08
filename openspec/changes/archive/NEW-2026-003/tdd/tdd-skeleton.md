# TDD 程式骨架與單元測試鎖定規格書 — NEW-2026-003 (INS02010)

- **產出站點**：站點 4 (`s4-tdd-skeleton-and-tests`)
- **測試鎖定紀錄檔**：`openspec/changes/archive/NEW-2026-003/tdd/test-lock.json`
- **紅燈確認狀態**：`mvn test-compile` 通過 ｜ `mvn test` 20 項 JUnit 5 單元測試預期紅燈 (RED) 確認完成

---

## 1. 建立之分層空骨架清單

| 分層 | 類別名稱 | 方法簽名 | 站點 4 預設行為 |
| :--- | :--- | :--- | :--- |
| `CONTROLLER` | `INS02010Controller` | `query` / `listClaimable` | 設定 `@PreAuthorize("hasAnyRole('POLICY_OFFICER', 'CS_VIEWER')")` 與 `@Valid` 檢核 |
| `SERVICE` | `INS02010ServiceImpl` | `query` / `listClaimable` | 暫拋出 `UnsupportedOperationException("Pending implementation")` |
| `CONVERTER` | `PolicyMasterConverter` | `toPolicyStatus` / `toKnownPolicyStatus` / `maskHolderId` / `effectiveDate` | 隔離 `DTPOL001Entity` 並執行身分證第 4～7 碼遮罩 |
| `CONVERTER` | `PolicyClauseConverter` | `toRecord` | 隔離 `DTCLS001Entity` 轉換為 `PolicyClauseRecordDto` |
| `MAPPER` | `DTPOL001Mapper` / `DTCLS001Mapper` | `selectByPolicyNo` / `selectAll` | MyBatis XML 明確列舉欄位並使用 `#{}` 參數化查詢 |
| `FRONTEND_VIEW` | `INS02010View.vue` / `useINS02010.ts` | `search` / `searchClaimable` | 綁定 `data-testid="ins02010-*"` 屬性與型別 `policy-clause.ts` |

---

## 2. 單元測試斷言與 SHA-256 雜湊鎖定紀錄 (`test-lock.json`)

| 鎖定檔案路徑 | SHA-256 雜湊摘要 | 鎖定狀態 |
| :--- | :--- | :--- |
| `openspec/changes/archive/NEW-2026-003/bdd/INS02010.feature` | `d3a69dee706de87fd970f27cb063944000d775d1e778ac2da8e6a1d13df5ec6c` | `LOCKED` |
| `backend/src/test/java/com/company/insurance/policy/converter/PolicyClauseConverterTest.java` | `261e710a68b64cb1f74b6ad6d59c71824a9e934ab331a77fa8d72d89feddf648` | `LOCKED` |
| `backend/src/test/java/com/company/insurance/policy/converter/PolicyMasterConverterTest.java` | `4a2f946aa227d59769d329c2379eae4a2a1fb4e97ae61ad475b5ac14677bbc50` | `LOCKED` |
| `backend/src/test/java/com/company/insurance/policy/service/INS02010ServiceTest.java` | `9948e528e03afee30f0c3fd59826e10c3d1148d5d25a38f0015baaec595fa22b` | `LOCKED` |
| `backend/src/test/java/com/company/insurance/policy/bdd/INS02010StepDefs.java` | `6f0da6ff8d9109b343a970e84e5e721be4883501a94219b387d60788b371f17f` | `LOCKED` |
