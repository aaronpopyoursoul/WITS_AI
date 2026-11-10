# 單元測試計畫與執行紀錄 — CR-2026-003 (POS02010)

- **產出站點**：站點 4（建立測試並鎖定）→ 站點 5（防呆攔截實測與修復通過）
- **測試鎖定紀錄檔**：`tdd/test-lock.json`

---

## 1. 護欄攔截與修復紀錄（Demo 展示紀錄）
1. **初次執行站點 5（模擬違規）**：
   - 模擬修改 `POS02010ServiceTest.java` → 執行 `verify-lock` 觸發 **`ERR_TEST_FILE_MODIFIED`** 攔截成功！
   - 模擬於 `POS02010ServiceImpl.java` 直接 `import ...entity.DTPAY003Entity;` → 執行 `verify-layers` 觸發 **`ERR_ENTITY_EXPOSED_IN_SERVICE`** 攔截成功！
2. **退回修正後重新驗證（Rework = 1）**：
   - 還原被篡改之測試檔並將轉換邏輯移回 `BillingAuthConverter` 後，`verify-lock` 與 `verify-layers` 全數 `PASS`。
