# 影響範圍分析與規格變更說明書 — NEW-2026-003 (INS02010)

- **產出站點**：站點 2 (`s2-sdd-impact-and-spec`)
- **確認關卡**：Gate 1 — 2026-11-15 已涵蓋條款查詢。2026-11-19 追加「可理賠保單清單」後，本版規格待 SA / SD 重新簽核。未簽核前不進入站點 3。
- **是否異動資料表結構**：本次追加否。`DTCLS001` 沿用 2026-11-15 已簽核的結構，不新增欄位、不改 `DTPOL001`。

---

## 第一部分：影響範圍分析

### 1. 程式與資料表盤點
- 已有 `INS02010Controller`、`INS02010Service`、`INS02010ServiceImpl`、`INS02010View.vue`、`useINS02010.ts`。既有 API 是 `GET /api/v1/policies/{policyNo}/clauses`。
- 已有 `DTPOL001Entity`、`DTPOL001Mapper.selectByPolicyNo`、`DTCLS001Entity`、`DTCLS001Mapper.selectByPolicyNo`、`PolicyMasterConverter`、`PolicyClauseConverter`。
- `DTPOL001Mapper` 目前只能依單張保單號碼讀取，沒有列出全部保單的方法。可理賠清單要掃描既有保單，因此允許在同一支 Mapper 新增 `selectAll`，不改 `selectByPolicyNo` 的 SQL。
- 系統現況規格 `openspec/specs/INS01010-policy-contact/spec.md` 讀取 `DTPOL001`。`CR-2026-001` 的影響清單另將 `INSA0010` 列為共用此表與 `PolicyStatusEnum` 的功能。這兩支列入迴歸清單。本倉庫沒有這兩支功能的程式碼。
- `DTPOL001` 的 `pol_no`、`ins_id_no`、`pol_sts_cd`、`eff_dt` 足以判斷保單是否有效並組清單摘要。`DTCLS001` 的條款名稱、條款內文與適用期間足以做文字相符。本次理賠需求不寫入資料庫。`requiresTableChange = false`，不另寫資料表結構異動申請。

### 2. 使用資料表清單
| 資料表代號 | 讀寫方式 | 使用欄位 | 是否需修改表結構 |
| :--- | :--- | :--- | :--- |
| `DTPOL001` | 唯讀 | `pol_no`, `ins_id_no`, `pol_sts_cd`, `eff_dt` | 否 |
| `DTCLS001` | 唯讀 | `cls_id`, `pol_no`, `cls_cd`, `cls_nm`, `cls_txt`, `appl_from_dt`, `appl_to_dt` | 否（沿用已簽核新表，不改欄位） |

`DTCUS002`、`DTPAY003`、`DTAUD009` 不在本單讀寫範圍。

### 3. 允許新增或修改的檔案清單
完整路徑、分層與原因以 `impact-report.json` 的 `allowedFiles` 為準。本版只列出可理賠清單要動到的檔案。條款查詢已存在、且本次不改行為的 DTO、`PolicyClauseConverter`、Entity 與 Flyway 腳本不在本版允許清單，後續站點不得順手修改。

| 分層 | 檔案路徑 | 動作 | 修改說明 |
| :--- | :--- | :--- | :--- |
| `DTO` | `ClaimablePolicyQueryReqDto.java`、`ClaimablePolicyQueryRespDto.java` | `CREATE` | 理賠需求輸入與可理賠保單清單 |
| `CONVERTER` | `PolicyMasterConverter.java` | `MODIFY` | 清單用的已知狀態轉換；單筆條款查詢的未知狀態仍拋錯 |
| `SERVICE` | `INS02010Service.java`、`INS02010ServiceImpl.java` | `MODIFY` | 挑出可理賠保單 |
| `CONTROLLER` | `INS02010Controller.java` | `MODIFY` | 新增查詢路由 |
| `SERVICE` | `ErrorCode.java`、`GlobalExceptionHandler.java` | `MODIFY` | 理賠需求空白與過長回 HTTP 400 |
| `MAPPER` | `DTPOL001` 與 `DTCLS001` 的 Mapper 介面和 XML | `MODIFY` | 各新增一支 `selectAll` |
| `FRONTEND_VIEW` | `INS02010View.vue`、`useINS02010.ts`、`policy-clause.ts` | `MODIFY` | 同一頁的理賠需求輸入與清單 |
| `TEST` | `INS02010ServiceTest`、`PolicyMasterConverterTest`、`INS02010StepDefs`、`INS02010.spec.ts`、`bdd/INS02010.feature` | `MODIFY` | 站點 3、站點 4 補案例。本站不改測試內容 |

### 4. 建議一併執行迴歸測試的關聯功能
- `INS01010`（共用 `DTPOL001`；本版不改 `selectByPolicyNo`）
- `INSA0010`（共用 `DTPOL001` 與 `PolicyStatusEnum`）
- 同一支 `INS02010` 的條款查詢：`GET /api/v1/policies/{policyNo}/clauses` 的請求、回應與 BR-INS02010-01 至 BR-INS02010-05 維持原規格

---

## 第二部分：規格變更內容 (Spec Delta)

### `[修改]` 既有商業規則
- BR-INS02010-01 至 BR-INS02010-05、`GET /api/v1/policies/{policyNo}/clauses` 與 `INS02010View.vue` 既有 `data-testid` 維持 2026-11-15 簽核內容。
- 條款查詢仍允許 `EFFECTIVE`、`LAPSED`、`SURRENDERED`。可理賠清單才限定有效保單。兩條規則分開，條款查詢不因本版改成只查有效保單。
- `INS01010` 的 `BR-INS01010-01` 至 `BR-INS01010-04` 維持 `openspec/specs/INS01010-policy-contact/spec.md`。

### `[移除]` 取消之舊有規則
- 無。

### `[新增]` BR-INS02010-06（本次理賠需求必填）
- 輸入屬性名稱為 `claimRequest`。
- Controller 先去掉前後空白，再驗證。空白或只有空白時，HTTP `400`，錯誤代碼 `ERR_CLAIM_REQUEST_REQUIRED`。此時不呼叫 Mapper。
- trim 後長度大於 50 時，HTTP `400`，錯誤代碼 `ERR_CLAIM_REQUEST_TOO_LONG`。此時不呼叫 Mapper。
- 比較時使用 trim 後的文字，區分大小寫，依 Unicode code point。`%`、`_`、`\` 都是一般文字，不得傳入 SQL。

### `[新增]` BR-INS02010-07（可理賠保單的挑選）
- 以 `DTPOL001Mapper.selectAll` 讀取全部保單，以 `DTCLS001Mapper.selectAll` 讀取全部條款。兩支 SQL 都明確列出欄位，不使用 `SELECT *`，不使用 `${}`。
- 查詢日取 `Asia/Taipei` 的當日，沿用 `INS02010Service` 可替換的 `Clock`。適用期間與 BR-INS02010-02 相同：`applicableFrom <= 查詢日`，且 `applicableTo` 為空或 `applicableTo >= 查詢日`。
- 保單要列入清單，必須同時滿足：
  1. `PolicyMasterConverter` 將 `pol_sts_cd` 轉成 `PolicyStatusEnum.EFFECTIVE`。
  2. 該保單至少有一筆適用中條款，其 `clauseName` 或 `clauseText` 與 `claimRequest` 相符。
- 相符等級沿用 BR-INS02010-03，但不使用「無關鍵字、`matchRank = 0`」：
  1. `clauseName` 與理賠需求完全相同：`matchRank = 1`
  2. `clauseName` 包含理賠需求但不是完全相同：`matchRank = 2`
  3. 條款名稱未包含理賠需求，且 `clauseText` 包含理賠需求：`matchRank = 3`
- 名稱與內文同時命中時，採較小的 `matchRank`。不在適用期間內的條款即使文字相符也不計入。
- `LAPSED`、`SURRENDERED` 不列入。狀態代碼不是 `01`、`02`、`09` 的保單略過，不讓整次查詢回 `422`。單筆條款查詢遇到未知狀態仍依 BR-INS02010-01 回 `422`。
- 同一 `policyNo` 只回傳一筆。該筆的 `matchRank` 取適用中相符條款裡最小的等級；同級時 `matchedClauseCode` 取 `clauseCode` 升冪的第一筆。
- 清單排序為 `matchRank` 升冪，再依 `policyNo` 升冪（Java `String.compareTo`）。
- 沒有任何保單符合時，HTTP `200`，`policies` 為空陣列。
- Service 與 Mapper 不提供寫入方法，不寫 `DTAUD009`，不建立理賠案件，不計算給付金額。
- 交易為 `@Transactional(readOnly = true, rollbackFor = Exception.class)`。

### `[新增]` BR-INS02010-08（清單上的個資與日誌）
- 每筆的 `maskedHolderId` 沿用 BR-INS02010-05，由 `PolicyMasterConverter.maskHolderId` 產生。
- 回應不含 `clauseText`。畫面以文字插值顯示欄位，不使用 `v-html`。
- 日誌只記命中筆數，不記 `claimRequest`，也不記未遮罩的 `ins_id_no`。

### `[新增]` API `GET /api/v1/policies/claimable`
- **允許角色**：`ROLE_POLICY_OFFICER`、`ROLE_CS_VIEWER`。其他角色 HTTP `403`。與條款查詢相同。
- **Query**：`claimRequest`（必填）。
- Controller 組出 `ClaimablePolicyQueryReqDto` 後驗證，再呼叫 `INS02010Service.listClaimable`。Controller 不寫相符判斷，也不呼叫 Mapper。
- 此路徑與 `GET /api/v1/policies/{policyNo}/clauses` 並存。`claimable` 不是保單號碼路徑參數。

`ClaimablePolicyQueryReqDto`

| 屬性 | 型別 | 驗證 | 說明 |
| :--- | :--- | :--- | :--- |
| `claimRequest` | `String` | `@NotBlank`、`@Size(max = 50)` | 本次理賠需求。空白為 `ERR_CLAIM_REQUEST_REQUIRED`；trim 後超過 50 為 `ERR_CLAIM_REQUEST_TOO_LONG` |

`ClaimablePolicyQueryRespDto`

| 屬性 | 型別 | 說明 |
| :--- | :--- | :--- |
| `claimRequest` | `String` | trim 後的本次理賠需求 |
| `policies` | `List<ClaimablePolicyItemDto>` | 無相符保單時為空陣列 |

`ClaimablePolicyItemDto`（宣告在 `ClaimablePolicyQueryRespDto.java`）

| 屬性 | 型別 | 說明 |
| :--- | :--- | :--- |
| `policyNo` | `String` | 保單號碼 |
| `maskedHolderId` | `String` | 遮罩後的要保人身分證字號 |
| `policyStatus` | `String` | 清單內只會是 `EFFECTIVE` |
| `effectiveDate` | `LocalDate` | 保單生效日期，對應 `eff_dt` |
| `matchRank` | `int` | 該保單適用中條款的最佳相符等級，值為 `1`、`2` 或 `3` |
| `matchedClauseCode` | `String` | 產生上述等級的條款代號 |

`PolicyMasterConverter` 追加 `toKnownPolicyStatus`：

- `"01"` → `EFFECTIVE`，`"02"` → `LAPSED`，`"09"` → `SURRENDERED`。
- 其他代碼回傳 null，不拋出 `ERR_POLICY_STATUS_UNKNOWN`。
- 既有 `toPolicyStatus` 仍在未知代碼時拋出該錯誤，只給單筆條款查詢使用。
- Service 不直接比較 `"01"`、`"02"`、`"09"`。

回應狀態碼

| HTTP | 錯誤代碼 | 條件 |
| :--- | :--- | :--- |
| `200` | — | 已讀取保單。`policies` 可為空 |
| `400` | `ERR_CLAIM_REQUEST_REQUIRED` | trim 後理賠需求為空 |
| `400` | `ERR_CLAIM_REQUEST_TOO_LONG` | trim 後理賠需求長度大於 50 |
| `403` | — | 角色不在允許清單 |

### `[新增]` 查詢畫面 `INS02010View.vue` 的可理賠區塊
- 仍使用路由 `/policy-clauses`，不新增路由。
- 區塊放在既有條款查詢下方。不提供立案、給付試算、新增或修改保單的按鈕。
- 保單狀態顯示為 `EFFECTIVE` → 有效。
- 理賠需求 trim 後為空時，不呼叫 API，錯誤區顯示 `ERR_CLAIM_REQUEST_REQUIRED`，清單區不出現。
- HTTP `200` 且 `policies` 為空時顯示空結果區。HTTP `400` 時顯示回應裡的 `errorCode`，不顯示清單。
- 保單列的 `:key` 使用 `policyNo`。先以 computed 取出清單再以 `v-for` 渲染，不在同一元素同時寫 `v-for` 與 `v-if`。

| 元素 | `data-testid` |
| :--- | :--- |
| 本次理賠需求輸入框 | `ins02010-claim-request-input` |
| 列出可理賠保單按鈕 | `ins02010-claimable-search-btn` |
| 可理賠保單列 | `ins02010-claimable-row` |
| 保單號碼 | `ins02010-claimable-policy-no` |
| 保單狀態 | `ins02010-claimable-policy-status` |
| 保單生效日期 | `ins02010-claimable-effective-date` |
| 遮罩後要保人身分證字號 | `ins02010-claimable-masked-holder-id` |
| 相符條款代號 | `ins02010-claimable-clause-code` |
| 空結果 | `ins02010-claimable-empty` |
| 錯誤訊息 | `ins02010-claimable-error` |

---

## Gate 1 人工確認紀錄
- [x] 2026-11-15：條款查詢的允許檔案清單與 `DTCLS001` 異動申請已由 SA 簽核
- [ ] 2026-11-19：可理賠保單清單的規則、DTO 與允許檔案清單待 SA / SD 簽核
- **確認人員 / 日期**：待簽核

未完成本次 Gate 1 前，不進入站點 3，也不修改上表以外的程式。
