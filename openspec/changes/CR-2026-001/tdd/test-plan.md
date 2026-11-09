# 單元測試計畫與執行紀錄 — CR-2026-001 (INS01010)

- **產出站點**：站點 4（建立測試並鎖定）→ 站點 5（實作商業邏輯並通過測試）
- **測試鎖定紀錄檔**：`tdd/test-lock.json`

---

## 1. JUnit 5 單元測試案例清單

| 測試編號 | 對應情境或商業規則 | 測試類別與方法名稱 | 站點 4 初始結果 | 站點 5 完成結果 |
| :--- | :--- | :--- | :--- | :--- |
| `UT-01` | `@happy-path` (有效保單) | `INS01010ServiceTest.shouldUpdateContactWhenPolicyEffective` | 未通過（預期內） | 通過 (`PASS`) |
| `UT-02` | `@cr-delta` (停效保單提醒) | `INS01010ServiceTest.shouldUpdateAndSetRemindFlagWhenPolicyLapsed` | 未通過（預期內） | 通過 (`PASS`) |
| `UT-03` | `@validation-boundary` (解約拒絕) | `INS01010ServiceTest.shouldThrowWhenPolicySurrendered` | 未通過（預期內） | 通過 (`PASS`) |
| `UT-04` | 代碼轉換與身分證遮罩 | `PolicyContactConverterTest.shouldMapStatusAndMaskHolderId` | 未通過（預期內） | 通過 (`PASS`) |

## 2. 完成檢查清單
- [x] 站點 4：`mvn test-compile` 編譯成功，且 `mvn test` 因尚未實作商業邏輯而未通過
- [x] 站點 4：已執行 `lock-tests` 產生 `test-lock.json`
- [x] 站點 5：後端單元測試、Cucumber 測試與前端 Playwright 測試全數通過（覆蓋率 88.4%）
- [x] 站點 5：執行 `verify-lock` 與 `verify-layers` 檢查皆為 `PASS`
