# 單元測試計畫與執行紀錄 — NEW-2026-001 (POS02010)

- **產出站點**：站點 4（建立測試並鎖定）→ 站點 5（實作商業邏輯並通過測試）
- **測試鎖定紀錄檔**：`tdd/test-lock.json`

---

## 1. JUnit 5 單元測試案例清單

| 測試編號 | 對應情境或商業規則 | 測試類別與方法名稱 | 站點 4 初始結果 | 站點 5 完成結果 |
| :--- | :--- | :--- | :--- | :--- |
| `UT-01` | `@happy-path` (一般額度生效) | `POS02010ServiceTest.shouldUpdateBillingAuthToActiveWhenUnderThreshold` | 未通過（預期紅燈） | 通過 (`PASS`) |
| `UT-02` | `@validation-boundary` (解約拒絕) | `POS02010ServiceTest.shouldRejectUpdateWhenPolicyIsSurrendered` | 未通過（預期紅燈） | 通過 (`PASS`) |
| `UT-03` | 雙重個資遮罩與狀態轉換 | `BillingAuthConverterTest.shouldMaskHolderIdAndBankAccountCorrectly` | 未通過（預期紅燈） | 通過 (`PASS`) |

## 2. 完成檢查清單
- [x] 站點 4：建立空殼與測試檔後執行 `lock-tests` 產生 `test-lock.json`
- [x] 站點 5：實作完成且未更動任何已鎖定之測試檔案（`verify-lock` 通過）
- [x] 站點 5：`Controller` 與 `Service` 完全未直接 import `Entity`（`verify-layers` 通過）
