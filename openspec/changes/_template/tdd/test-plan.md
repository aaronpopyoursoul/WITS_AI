# 單元測試計畫與執行紀錄 — {{TICKET_ID}} ({{FEATURE_ID}})

- **產出站點**：站點 4（建立測試並鎖定）→ 站點 5（實作商業邏輯並通過測試）
- **測試鎖定紀錄檔**：`tdd/test-lock.json`

---

## 1. JUnit 單元測試案例清單

| 測試編號 | 對應情境或商業規則 | 測試類別與方法名稱 | 站點 4 初始結果 | 站點 5 完成結果 |
| :--- | :--- | :--- | :--- | :--- |
| `UT-01` | `@happy-path` | `INS01010ServiceTest.shouldUpdateContactWhenPolicyEffective` | 未通過（預期內） | 待執行 |
| `UT-02` | `@validation-boundary` | `INS01010ServiceTest.shouldRejectWhenPolicySurrendered` | 未通過（預期內） | 待執行 |
| `UT-03` | 欄位與代碼轉換 | `PolicyContactConverterTest.shouldMapStatusAndMaskId` | 未通過（預期內） | 待執行 |

## 2. 完成檢查清單
- [ ] 站點 4：`mvn test-compile` 編譯成功，且 `mvn test` 因尚未實作商業邏輯而未通過
- [ ] 站點 4：已執行 `lock-tests` 產生 `test-lock.json`
- [ ] 站點 5：後端單元測試、Cucumber 測試與前端 Playwright 測試全數通過（覆蓋率 ≥ 80%）
- [ ] 站點 5：執行 `verify-lock` 與 `verify-layers` 檢查皆為 `PASS`
