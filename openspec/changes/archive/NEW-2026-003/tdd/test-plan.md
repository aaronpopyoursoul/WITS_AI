# 單元測試計畫與執行紀錄 — NEW-2026-003 (INS02010)

- **產出站點**：站點 4（建立測試並鎖定）→ 站點 5（實作商業邏輯並通過測試）
- **測試鎖定紀錄檔**：`tdd/test-lock.json`
- **站點 4 執行結果**：`mvn test-compile` 通過。`mvn test` 為紅燈，Tests run: 20，Failures: 3，Errors: 17，Skipped: 0。失敗原因是 `ServiceImpl` 與 `Converter` 仍拋出 `UnsupportedOperationException("Pending implementation")`。

---

## 1. JUnit 單元測試案例清單

| 測試編號 | 對應情境或商業規則 | 測試類別與方法名稱 | 站點 4 初始結果 | 站點 5 完成結果 |
| :--- | :--- | :--- | :--- | :--- |
| `UT-01` | `@happy-path` 適用期間、代號排序、摘錄、遮罩 | `INS02010ServiceTest.shouldListApplicableClausesByCodeWithoutKeyword` | 未通過（預期內） | 通過 |
| `UT-02` | `@happy-path` 停效保單可查 | `INS02010ServiceTest.shouldQueryLapsedPolicy` | 未通過（預期內） | 通過 |
| `UT-03` | `@happy-path` 已解約保單可查 | `INS02010ServiceTest.shouldQuerySurrenderedPolicy` | 未通過（預期內） | 通過 |
| `UT-04` | `@happy-path` 關鍵字相符程度與摘錄視窗 | `INS02010ServiceTest.shouldRankKeywordMatches` | 未通過（預期內） | 通過 |
| `UT-05` | 保單存在但無適用條款 | `INS02010ServiceTest.shouldReturnEmptyListWhenNoClauseIsApplicable` | 未通過（預期內） | 通過 |
| `UT-06` | 關鍵字無命中 | `INS02010ServiceTest.shouldReturnEmptyListWhenKeywordMisses` | 未通過（預期內） | 通過 |
| `UT-07` | 空白關鍵字視為未輸入 | `INS02010ServiceTest.shouldTreatBlankKeywordAsNoFilter` | 未通過（預期內） | 通過 |
| `UT-08` | `%` 視為一般文字，且不傳入 Mapper | `INS02010ServiceTest.shouldTreatPercentSignAsLiteral` | 未通過（預期內） | 通過 |
| `UT-09` | `_` 視為一般文字 | `INS02010ServiceTest.shouldTreatUnderscoreAsLiteral` | 未通過（預期內） | 通過 |
| `UT-10` | `@not-found-or-conflict` 查無保單 | `INS02010ServiceTest.shouldRejectMissingPolicy` | 未通過（預期內） | 通過 |
| `UT-11` | `@validation-boundary` 未知保單狀態 | `INS02010ServiceTest.shouldRejectUnknownPolicyStatus` | 未通過（預期內） | 通過 |
| `UT-12` | `pol_sts_cd` `01` → `EFFECTIVE` | `PolicyMasterConverterTest.shouldMapEffectiveCode` | 未通過（預期內） | 通過 |
| `UT-13` | `pol_sts_cd` `02` → `LAPSED` | `PolicyMasterConverterTest.shouldMapLapsedCode` | 未通過（預期內） | 通過 |
| `UT-14` | `pol_sts_cd` `09` → `SURRENDERED` | `PolicyMasterConverterTest.shouldMapSurrenderedCode` | 未通過（預期內） | 通過 |
| `UT-15` | 未知狀態代碼 | `PolicyMasterConverterTest.shouldRejectUnknownStatusCode` | 未通過（預期內） | 通過 |
| `UT-16` | 要保人身分證字號遮罩與生效日期 | `PolicyMasterConverterTest.shouldMaskMiddleDigitsOfHolderId` | 未通過（預期內） | 通過 |
| `UT-17` | 身分證字號長度不足 7 碼 | `PolicyMasterConverterTest.shouldMaskThroughEndWhenIdShorterThanSeven` | 未通過（預期內） | 通過 |
| `UT-18` | 身分證字號長度不足 4 碼 | `PolicyMasterConverterTest.shouldLeaveShortIdUnmasked` | 未通過（預期內） | 通過 |
| `UT-19` | `DTCLS001` 欄位對應 | `PolicyClauseConverterTest.shouldMapClauseColumns` | 未通過（預期內） | 通過 |
| `UT-20` | 適用迄日可空 | `PolicyClauseConverterTest.shouldKeepOpenEndedApplicableTo` | 未通過（預期內） | 通過 |

## 2. 完成檢查清單
- [x] 站點 4：`mvn test-compile` 編譯成功，且 `mvn test` 因尚未實作商業邏輯而未通過
- [x] 站點 4：已執行 `lock-tests` 產生 `test-lock.json`
- [x] 站點 5：`mvn verify` 單元測試 20 通過、JaCoCo 行覆蓋率達 80% 以上；Playwright 4 通過
- [x] 站點 5：`verify-lock` 與 `verify-layers` 皆為通過
- 站點 5 補充：Cucumber `INS02010StepDefs` 仍是站點 4 鎖定的 `PendingException` 骨架，Surefire 只執行 `*Test.java`，因此整合測試未實際跑完。要讓 Cucumber 變綠必須改已鎖定的步驟定義，本次未改。
