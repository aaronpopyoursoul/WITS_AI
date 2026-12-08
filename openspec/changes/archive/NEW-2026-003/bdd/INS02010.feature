@INS02010 @NEW-2026-003
Feature: INS02010 保單條款智慧查詢
  為了讓保單行政客服人員依保單號碼找出該保單適用的保單條款
  作為一名保單行政人員 (ROLE_POLICY_OFFICER)
  我希望能用關鍵字依相符程度查到條款摘錄，且不改寫保單主檔與保戶聯絡資料

  Background:
    Given 查詢日固定為 "2026-11-15"，時區為 "Asia/Taipei"
    And 操作人員已登入且具備 "ROLE_POLICY_OFFICER" 權限

  @happy-path
  Scenario: 有效保單查詢適用條款、遮罩要保人身分證字號，且不改寫既有資料
    Given 系統存在保單 "P20260001"，保單狀態代碼為 "01"，保單狀態為 "EFFECTIVE"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    And 保單 "P20260001" 的聯絡手機為 "0912000000"，通訊地址為 "測試市測試路1號"
    And 保單 "P20260001" 有適用條款，條款代號 "CL-A"，條款名稱 "意外傷害"，條款內文為 90 個 "甲"，適用起日 "2026-11-15"，適用迄日 "2026-11-15"
    And 保單 "P20260001" 有適用條款，條款代號 "CL-B"，條款名稱 "醫療給付"，條款內文 "短文"，適用起日 "2026-01-01"，適用迄日為空
    And 保單 "P20260001" 有適用條款，條款代號 "CL-OLD"，條款名稱 "舊條款"，條款內文 "已過期"，適用起日 "2026-01-01"，適用迄日 "2026-11-14"
    And 保單 "P20260001" 有適用條款，條款代號 "CL-NEW"，條款名稱 "未生效條款"，條款內文 "尚未生效"，適用起日 "2026-11-16"，適用迄日為空
    When 操作人員查詢保單 "P20260001" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 200
    And 回應的 policyNo 應為 "P20260001"
    And 回應的 maskedHolderId 應為 "A12****789"
    And 回應內容不包含 "A120000789"
    And 系統日誌不包含 "A120000789"
    And 回應的 policyStatus 應為 "EFFECTIVE"
    And 回應的 effectiveDate 應為 "2026-01-01"
    And 回應的 clauses 依序為 "CL-A、CL-B"
    And 條款 "CL-A" 的 matchRank 應為 0
    And 條款 "CL-A" 的 excerpt 應為前 80 個 "甲" 並以 "…" 結尾
    And 條款 "CL-B" 的 matchRank 應為 0
    And 條款 "CL-B" 的 excerpt 應為 "短文"
    And 回應不包含條款代號 "CL-OLD"
    And 回應不包含條款代號 "CL-NEW"
    And 畫面保單狀態應顯示 "有效"
    And 畫面應顯示 data-testid 為 "ins02010-effective-date" 且內容為 "2026-01-01"
    And 畫面應顯示 data-testid 為 "ins02010-masked-holder-id" 且內容為 "A12****789"
    And 畫面應顯示 data-testid 為 "ins02010-clause-row" 共 2 列
    And 畫面應顯示 data-testid 為 "ins02010-clause-excerpt"
    And 畫面應顯示 data-testid 為 "ins02010-search-btn"
    And 畫面不存在 data-testid 為 "ins02010-submit-btn"
    And 保單 "P20260001" 的保單狀態代碼仍為 "01"，保單生效日期仍為 "2026-01-01"
    And 保單 "P20260001" 的聯絡手機仍為 "0912000000"，通訊地址仍為 "測試市測試路1號"
    And 資料表 "DTAUD009" 沒有新增紀錄
    And 資料表 "DTCLS001" 的資料列維持查詢前內容

  @happy-path
  Scenario Outline: 停效與已解約保單都可以查詢保單條款
    Given 系統存在保單 "<policyNo>"，保單狀態代碼為 "<statusCode>"，保單狀態為 "<policyStatus>"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    And 保單 "<policyNo>" 有適用條款，條款代號 "CL-B"，條款名稱 "醫療給付"，條款內文 "短文"，適用起日 "2026-01-01"，適用迄日為空
    When 操作人員查詢保單 "<policyNo>" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 200
    And 回應的 policyStatus 應為 "<policyStatus>"
    And 畫面保單狀態應顯示 "<statusLabel>"

    Examples:
      | policyNo  | statusCode | policyStatus | statusLabel |
      | P20260002 | 02         | LAPSED       | 停效        |
      | P20260003 | 09         | SURRENDERED  | 已解約      |

  @happy-path
  Scenario: 關鍵字依相符程度排序，條款名稱命中優先於條款內文
    Given 系統存在保單 "P20260011"，保單狀態代碼為 "01"，保單狀態為 "EFFECTIVE"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    And 保單 "P20260011" 有適用條款，條款代號 "CL-01"，條款名稱 "傷害"，條款內文為 "傷害" 後接 90 個 "乙"，適用起日 "2026-01-01"，適用迄日為空
    And 保單 "P20260011" 有適用條款，條款代號 "CL-02"，條款名稱 "意外傷害"，條款內文為 10 個 "丙"，適用起日 "2026-01-01"，適用迄日為空
    And 保單 "P20260011" 有適用條款，條款代號 "CL-03"，條款名稱 "醫療給付"，條款內文 "一二三四五六七八九十甲乙丙丁戊己庚辛壬癸子丑寅卯辰傷害巳午未申酉戌亥天地玄黃宇宙洪荒日月盈昃辰宿"，適用起日 "2026-01-01"，適用迄日為空
    And 保單 "P20260011" 有適用條款，條款代號 "CL-04"，條款名稱 "保費豁免"，條款內文 "無此關鍵字"，適用起日 "2026-01-01"，適用迄日為空
    When 操作人員查詢保單 "P20260011" 的保單條款，關鍵字為 "  傷害  "
    Then 系統應回傳狀態碼 200
    And 回應的 clauses 依序為 "CL-01、CL-02、CL-03"
    And 條款 "CL-01" 的 matchRank 應為 1
    And 條款 "CL-01" 的 excerpt 應為 "傷害" 後接 78 個 "乙" 並以 "…" 結尾
    And 條款 "CL-02" 的 matchRank 應為 2
    And 條款 "CL-02" 的 excerpt 應為 10 個 "丙"
    And 條款 "CL-03" 的 matchRank 應為 3
    And 條款 "CL-03" 的 excerpt 應為 "…六七八九十甲乙丙丁戊己庚辛壬癸子丑寅卯辰傷害巳午未申酉戌亥天地玄黃宇宙洪荒日月盈昃辰…"
    And 回應不包含條款代號 "CL-04"
    And 回應內容不包含連續 90 個 "乙"
    And 回應內容不包含 "一二三四五六七八九十甲乙丙丁戊己庚辛壬癸子丑寅卯辰"

  @happy-path
  Scenario: 保單存在但沒有適用中的條款時回傳空清單與保單摘要
    Given 系統存在保單 "P20260014"，保單狀態代碼為 "01"，保單狀態為 "EFFECTIVE"，保單生效日期為 "2026-03-01"，要保人身分證字號為 "A120000789"
    And 保單 "P20260014" 有適用條款，條款代號 "CL-OLD"，條款名稱 "舊條款"，條款內文 "已過期"，適用起日 "2026-01-01"，適用迄日 "2026-11-14"
    When 操作人員查詢保單 "P20260014" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 200
    And 回應的 clauses 依序為 ""
    And 回應的 policyStatus 應為 "EFFECTIVE"
    And 回應的 effectiveDate 應為 "2026-03-01"
    And 回應的 maskedHolderId 應為 "A12****789"
    And 畫面保單狀態應顯示 "有效"
    And 畫面應顯示 data-testid 為 "ins02010-empty-result"
    And 畫面應顯示 data-testid 為 "ins02010-clause-row" 共 0 列

  @happy-path
  Scenario: 關鍵字沒有命中時回傳空清單與保單摘要
    Given 系統存在保單 "P20260013"，保單狀態代碼為 "01"，保單狀態為 "EFFECTIVE"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    And 保單 "P20260013" 有適用條款，條款代號 "CL-B"，條款名稱 "醫療給付"，條款內文 "短文"，適用起日 "2026-01-01"，適用迄日為空
    When 操作人員查詢保單 "P20260013" 的保單條款，關鍵字為 "不存在的詞"
    Then 系統應回傳狀態碼 200
    And 回應的 clauses 依序為 ""
    And 回應的 policyNo 應為 "P20260013"
    And 畫面應顯示 data-testid 為 "ins02010-empty-result"
    And 畫面保單狀態應顯示 "有效"

  @validation-boundary
  Scenario: 關鍵字只有空白時視為未輸入關鍵字
    Given 系統存在保單 "P20260001"，保單狀態代碼為 "01"，保單狀態為 "EFFECTIVE"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    And 保單 "P20260001" 有適用條款，條款代號 "CL-A"，條款名稱 "意外傷害"，條款內文為 90 個 "甲"，適用起日 "2026-11-15"，適用迄日 "2026-11-15"
    And 保單 "P20260001" 有適用條款，條款代號 "CL-B"，條款名稱 "醫療給付"，條款內文 "短文"，適用起日 "2026-01-01"，適用迄日為空
    When 操作人員查詢保單 "P20260001" 的保單條款，關鍵字為 "   "
    Then 系統應回傳狀態碼 200
    And 回應的 clauses 依序為 "CL-A、CL-B"
    And 條款 "CL-A" 的 matchRank 應為 0
    And 條款 "CL-B" 的 matchRank 應為 0

  @validation-boundary
  Scenario: 百分號與底線視為一般文字，不得當成萬用字元
    Given 系統存在保單 "P20260012"，保單狀態代碼為 "01"，保單狀態為 "EFFECTIVE"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    And 保單 "P20260012" 有適用條款，條款代號 "CL-PCT"，條款名稱 "比例說明"，條款內文 "費率10%起"，適用起日 "2026-01-01"，適用迄日為空
    And 保單 "P20260012" 有適用條款，條款代號 "CL-U"，條款名稱 "A_B項目"，條款內文 "底線說明"，適用起日 "2026-01-01"，適用迄日為空
    And 保單 "P20260012" 有適用條款，條款代號 "CL-TXT"，條款名稱 "其他說明"，條款內文 "一般文字"，適用起日 "2026-01-01"，適用迄日為空
    When 操作人員查詢保單 "P20260012" 的保單條款，關鍵字為 "%"
    Then 系統應回傳狀態碼 200
    And 回應的 clauses 依序為 "CL-PCT"
    And 條款 "CL-PCT" 的 matchRank 應為 3
    And 條款 "CL-PCT" 的 excerpt 應為 "費率10%起"
    When 操作人員查詢保單 "P20260012" 的保單條款，關鍵字為 "_"
    Then 系統應回傳狀態碼 200
    And 回應的 clauses 依序為 "CL-U"
    And 條款 "CL-U" 的 matchRank 應為 2
    And 條款 "CL-U" 的 excerpt 應為 "底線說明"

  @validation-boundary
  Scenario Outline: 保單號碼格式不符時拒絕查詢
    When 操作人員查詢保單 "<policyNo>" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 400 且錯誤代碼為 "ERR_INVALID_POLICY_NO"

    Examples:
      | policyNo   |
      | 20260001   |
      | P2026000   |
      | P202600011 |
      | p20260001  |

  @validation-boundary
  Scenario: 關鍵字長度 50 可以查詢，長度 51 拒絕
    Given 系統存在保單 "P20260021"，保單狀態代碼為 "01"，保單狀態為 "EFFECTIVE"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    And 保單 "P20260021" 有適用條款，條款代號 "CL-LEN"，條款名稱為 50 個 "查"，條款內文 "邊界"，適用起日 "2026-01-01"，適用迄日為空
    When 操作人員查詢保單 "P20260021" 的保單條款，關鍵字為 50 個 "查"
    Then 系統應回傳狀態碼 200
    And 回應的 clauses 依序為 "CL-LEN"
    And 條款 "CL-LEN" 的 matchRank 應為 1
    And 條款 "CL-LEN" 的 excerpt 應為 "邊界"
    When 操作人員查詢保單 "P20260021" 的保單條款，關鍵字為 51 個 "查"
    Then 系統應回傳狀態碼 400 且錯誤代碼為 "ERR_KEYWORD_TOO_LONG"

  @validation-boundary
  Scenario: 保單狀態代碼無法辨識時拒絕查詢
    Given 系統存在保單 "P20260077"，保單狀態代碼為 "99"，保單狀態為 "UNKNOWN"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    When 操作人員查詢保單 "P20260077" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 422 且錯誤代碼為 "ERR_POLICY_STATUS_UNKNOWN"

  @security-authz
  Scenario: 客服查詢角色可以查詢保單條款
    Given 操作人員改以角色 "ROLE_CS_VIEWER" 登入系統
    And 系統存在保單 "P20260001"，保單狀態代碼為 "01"，保單狀態為 "EFFECTIVE"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    And 保單 "P20260001" 有適用條款，條款代號 "CL-B"，條款名稱 "醫療給付"，條款內文 "短文"，適用起日 "2026-01-01"，適用迄日為空
    When 操作人員查詢保單 "P20260001" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 200
    And 回應的 policyStatus 應為 "EFFECTIVE"

  @security-authz
  Scenario: 無權限角色查詢保單條款時拒絕存取
    Given 操作人員改以角色 "ROLE_POS_OFFICER" 登入系統
    And 系統存在保單 "P20260001"，保單狀態代碼為 "01"，保單狀態為 "EFFECTIVE"，保單生效日期為 "2026-01-01"，要保人身分證字號為 "A120000789"
    When 操作人員查詢保單 "P20260001" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 403

  @not-found-or-conflict
  Scenario: 查無保單號碼時拒絕並不寫入資料
    Given 系統不存在保單 "P20260000"
    When 操作人員查詢保單 "P20260000" 的保單條款，不輸入關鍵字
    Then 系統應回傳狀態碼 404 且錯誤代碼為 "ERR_POLICY_NOT_FOUND"
    And 畫面應顯示 data-testid 為 "ins02010-error-message"
    And 畫面不應顯示 data-testid 為 "ins02010-policy-status"
    And 畫面不應顯示 data-testid 為 "ins02010-empty-result"
    And 資料表 "DTAUD009" 沒有新增紀錄
    And 資料表 "DTCLS001" 的資料列維持查詢前內容
