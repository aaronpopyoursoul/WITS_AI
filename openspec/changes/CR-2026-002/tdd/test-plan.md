# 單元測試計畫與執行紀錄 — CR-2026-002 (POS02010)

- **產出站點**：站點 4（建立測試並鎖定）→ 站點 5（實作商業邏輯並通過測試）
- **測試鎖定紀錄檔**：`tdd/test-lock.json`

---

## 1. JUnit 5 單元測試案例清單

| 測試編號 | 對應情境或商業規則 | 測試類別與方法名稱 | 站點 4 初始結果 | 站點 5 完成結果 |
| :--- | :--- | :--- | :--- | :--- |
| `UT-01` | `@happy-path` (一般額度直接生效) | `POS02010ServiceTest.shouldUpdateBillingAuthToActiveWhenUnderThreshold` | 未通過（預期紅燈） | 通過 (`PASS`) |
| `UT-02` | `@cr-delta` (滿 10 萬轉待主管覆核) | `POS02010ServiceTest.shouldSetPendingReviewWhenDdaLimitAtOrAboveThreshold` | 未通過（預期紅燈） | 通過 (`PASS`) |
| `UT-03` | `@validation-boundary` (解約拒絕) | `POS02010ServiceTest.shouldRejectUpdateWhenPolicyIsSurrendered` | 未通過（預期紅燈） | 通過 (`PASS`) |
| `UT-04` | 高額限額轉換與遮罩檢查 | `BillingAuthConverterTest.shouldFlagManagerApprovalWhenLimitExceedsThreshold` | 未通過（預期紅燈） | 通過 (`PASS`) |

## 2. 完成檢查清單
- [x] 站點 4：已執行 `lock-tests` 鎖定 `.feature`、JUnit 測試與 Playwright E2E 測試雜湊值
- [x] 站點 5：執行 `verify-lock --ticket CR-2026-002` 通過 (`PASS`)
- [x] 站點 5：執行 `verify-layers --target backend/src/main/java` 通過 (`PASS`)
