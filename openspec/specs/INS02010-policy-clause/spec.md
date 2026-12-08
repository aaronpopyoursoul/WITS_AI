# INS02010 — 保單條款智慧查詢與可理賠保單清單（系統現況規格書）

- **功能代號**：`INS02010`
- **所屬子系統**：`POLICY_ADMIN`（保單行政客服模組）
- **使用資料表**：`DTPOL001`（保單主檔，唯讀查詢）、`DTCLS001`（保單條款適用檔，唯讀查詢）
- **最後歸檔單號**：`NEW-2026-003`

---

## 1. 功能說明與使用權限

提供保單行政人員（`ROLE_POLICY_OFFICER`）與客服查詢人員（`ROLE_CS_VIEWER`）線上查閱保單適用條款與篩選可理賠保單：
1. **保單條款智慧查詢**：依保單號碼（`policyNo`）查詢該保單目前適用中的保單條款清單，支援以關鍵字（`keyword`）比對條款名稱與條款內文，依相符程度（`matchRank`）排序並擷取前後視窗摘錄（`excerpt`）。
2. **可理賠保單清單查詢**：輸入本次理賠情境（`claimRequest`，例如「車禍」、「住院」、「手術」、「骨折」），系統自既有保單中自動篩選出狀態為有效（`EFFECTIVE`）且適用中條款名稱或內文相符（含車禍/交通事故對應意外險語意）的可理賠保單清單。
3. **唯讀與個資安全保證**：本功能全數為唯讀查詢（`@Transactional(readOnly = true)`），不改寫 `DTPOL001`、`DTCLS001`，不寫入 `DTAUD009`，不建立理賠案件、不計算給付金額；所有回傳之要保人身分證字號均經 `PolicyMasterConverter` 遮罩第 4～7 碼（`maskedHolderId`）。

---

## 2. 現況商業規則

- **BR-INS02010-01（保單號碼驗證與狀態支援）**：`policyNo` 須符合 `^P[0-9]{8}$`（不符回傳 HTTP `400` `ERR_INVALID_POLICY_NO`）；查無保單回傳 HTTP `404` `ERR_POLICY_NOT_FOUND` 且不查詢條款表。單筆保單條款查詢開放 `EFFECTIVE`（`01` 有效）、`LAPSED`（`02` 停效）、`SURRENDERED`（`09` 已解約）三種狀態皆可查閱；若狀態代碼無法辨識則回傳 HTTP `422` `ERR_POLICY_STATUS_UNKNOWN`。
- **BR-INS02010-02（條款適用期間判斷）**：以 `Asia/Taipei` 查詢當日判斷，僅列出滿足 `applicableFrom <= 查詢日` 且（`applicableTo IS NULL` 或 `applicableTo >= 查詢日`）之適用中條款。已過期或尚未生效之條款不列入。
- **BR-INS02010-03（關鍵字相符等級與排序）**：`keyword` 前後空白自動去除（trim），長度上限 50 字（超過回傳 HTTP `400` `ERR_KEYWORD_TOO_LONG`）。未輸入或全空白時 `matchRank = 0`；有輸入關鍵字時於記憶體內以一般字元比對（`%`、`_` 皆視為一般文字，不拼入 SQL）：
  - `matchRank = 1`：`clauseName` 與關鍵字完全相同
  - `matchRank = 2`：`clauseName` 包含關鍵字
  - `matchRank = 3`：`clauseText` 包含關鍵字
  - 排序規則：先依 `matchRank` 升冪，同級再依 `clauseCode` 升冪。
- **BR-INS02010-04（條款內文摘錄視窗截斷）**：API 不回傳完整 `clauseText`，僅回傳 `excerpt`：
  - 當 `matchRank` 為 `0`、`1`、`2` 時：取條款內文前 80 個字元，超過則以 `…` 結尾。
  - 當 `matchRank` 為 `3`（內文命中）時：以關鍵字首次出現位置為中心，前後各取 20 個字元組出摘錄視窗，前後若有截斷則加上 `…`。
- **BR-INS02010-05（要保人身分證字號遮罩與日誌脫敏）**：透過 `PolicyMasterConverter.maskHolderId` 將 `DTPOL001.ins_id_no` 第 4～7 碼遮罩為 `*`（如 `A12****789`），系統日誌僅記錄保單號碼與命中筆數，嚴禁記錄身分證字號明文。
- **BR-INS02010-06（本次理賠需求必填檢核）**：可理賠保單查詢之 `claimRequest` 經 trim 後若為空白，回傳 HTTP `400` `ERR_CLAIM_REQUEST_REQUIRED`；超過 50 字回傳 HTTP `400` `ERR_CLAIM_REQUEST_TOO_LONG`。
- **BR-INS02010-07（可理賠保單篩選與事故語意對應）**：掃描既有保單與適用中條款，僅納入狀態為 `EFFECTIVE`（`pol_sts_cd = '01'`）且至少有一筆適用中條款相符之保單（停效 `02`、已解約 `09` 及未知狀態均略過不列入）。除條款名稱與內文直接關鍵字比對外，當 `claimRequest` 包含「車禍」、「交通事故」、「交通意外」或「意外險」時，自動對應條款名稱含「意外傷害」、「意外險」或「旅行平安」之商品。同一保單僅列出一筆最佳相符條款（`matchRank` 最小者，同級取 `clauseCode` 升冪第一筆）。
- **BR-INS02010-08（前端顯示與 XSS 防護）**：前端 `INS02010View.vue` 以純文字插值渲染摘錄與清單，嚴禁使用 `v-html`，亦不提供任何建立理賠案件或修改保單之按鈕。

---

## 3. API 規格

### 3.1 依保單號碼查詢適用保單條款
- **路徑**：`GET /api/v1/policies/{policyNo}/clauses?keyword={keyword}`
- **允許角色**：`ROLE_POLICY_OFFICER`、`ROLE_CS_VIEWER`
- **回傳物件 (`PolicyClauseQueryRespDto`)**：
  - `policyNo` (`String`)：保單號碼
  - `maskedHolderId` (`String`)：遮罩後要保人身分證字號（如 `A12****789`）
  - `policyStatus` (`String`)：保單狀態（`EFFECTIVE` / `LAPSED` / `SURRENDERED`）
  - `effectiveDate` (`LocalDate`)：保單生效日期
  - `clauses` (`List<PolicyClauseItemDto>`)：適用條款清單（含 `clauseCode`、`clauseName`、`excerpt`、`matchRank`、`applicableFrom`、`applicableTo`）

### 3.2 依理賠情境查詢可理賠保單清單
- **路徑**：`GET /api/v1/policies/claimable?claimRequest={claimRequest}`
- **允許角色**：`ROLE_POLICY_OFFICER`、`ROLE_CS_VIEWER`
- **回傳物件 (`ClaimablePolicyQueryRespDto`)**：
  - `claimRequest` (`String`)：trim 後之本次理賠需求情境
  - `policies` (`List<ClaimablePolicyItemDto>`)：可理賠有效保單清單（含 `policyNo`、`maskedHolderId`、`policyStatus`、`effectiveDate`、`matchRank`、`matchedClauseCode`、`matchedClauseName`）

---

## 4. OpenSpec 歷次變更歸檔紀錄 (Spec Delta Merge History)

### [NEW-2026-003] 新增保單條款智慧查詢與可理賠保單清單
- **歸檔時間**：`2026-11-23T14:20:00+08:00`
- **簽核主管**：PM Aaron (Gate 3 UAT 驗收通過結案)
- **規格變更來源**：`openspec/changes/archive/NEW-2026-003/spec-delta.md`
- **變更摘要**：
  1. 新建 `DTCLS001`（保單條款適用檔）Flyway 遷移腳本 `V20261115_01__create_dtcls001.sql`，並載入南山人壽真實保單條款樣本（`P20260031` 含 `HPCHI2` 全心溢靠2醫療保險、`HYPHI` 保滿溢醫療終身保險、`SHI` 長青安溢醫療定期健康保險；`P20260032` 含 `PA117` 安心旅行平安保險）。
  2. 完成後端 `INS02010Controller`、`INS02010ServiceImpl`、`PolicyMasterConverter`、`PolicyClauseConverter`、`DTPOL001Mapper`、`DTCLS001Mapper` 與 20 項 JUnit 5 單元測試。
  3. 完成前端 `INS02010View.vue`、`useINS02010.ts`、`policy-clause.ts` 與 Playwright E2E 自動化測試。
