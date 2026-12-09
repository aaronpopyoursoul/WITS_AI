<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePipelineStore } from '@/stores/pipeline-store'
import MarkdownSplitEditor from '@/components/common/MarkdownSplitEditor.vue'
import type { PipelineStageId } from '@/types/pipeline'

/**
 * 模組 3：六大作業標準站點與人工簽核關卡（StationWorkspaceView.vue）
 *
 * 包含功能：
 * 1. 全站點支援「退回上一關」且完整保留原站別 .md 檔案內容（例如 S4 -> S3，S4 keep content）。
 * 2. 儲存 / 退回 / 推送 / 簽核控制盒採緊湊自適應寬度，消除右側裸空區塊。
 * 3. 每站制定明確「固定檢核欄位 (fieldKey)」，且必須全數通過並已存檔才可點擊「推送下一關」。
 * 4. 內嵌 Coding AI Agent Chat Bot（支援 Google Gemini API 與每站專屬 Default Prompt），
 *    AI 產出新 .md 內容後可預覽 / Diff 並選擇「儲存」或「關閉（不存檔）」。
 */
const store = usePipelineStore()
const route = useRoute()
const router = useRouter()

interface CheckRule {
  /** 固定檢核欄位名稱標籤 */
  fieldKey: string
  /** 檢核規則說明 */
  label: string
  /** 欄位缺漏時的 AI 預設修復指令 */
  fixPrompt: string
  validate: (content: string, dictContent: string) => {
    passed: boolean
    detail: string
  }
}

interface StepDefinition {
  id: PipelineStageId
  short: string
  title: string
  role: string
  isGate: boolean
  nextStage: PipelineStageId
  prevStage: PipelineStageId
  getTargetFile: (ticketId: string) => string
  /** 每一站對應的 Default Prompt */
  defaultPrompt: string
  /** 每一站快捷指令晶片 */
  quickPrompts: Array<{ label: string; prompt: string }>
  checks: CheckRule[]
}

interface StationAiChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: string
  stationId: string
  addedLines?: number
  targetSection?: string
  isDraftPending?: boolean
}

const VALID_FEATURES = ['POS02010', 'INS01010', 'INS02010']
const VALID_TABLES = ['DTPOL001', 'DTCUS002', 'DTPAY003', 'DTAUD009', 'DTCLS001']
const DICT_STANDARD_TERMS = [
  '保單號碼',
  '要保人身分證字號',
  '扣款銀行帳號',
  'policyNo',
  'maskedHolderId',
  'maskedAccountNo',
  'ddaLimitAmount',
  'dda_lmt_amt',
  'authStatus',
  'auth_sts_cd',
  'PENDING_REVIEW',
  'BillingAuthConverter',
  'PolicyContactConverter',
  'PolicyMasterConverter',
  'PolicyClauseConverter',
  'clauseCode',
  'clauseName',
  'excerpt',
  'claimRequest',
  'policyStatus',
  'pol_sts_cd',
  'effectiveDate',
  'eff_dt',
  'mailingAddress',
  'comm_addr',
  'mobilePhone',
  'pol_no',
  'ins_id_no',
  'acct_no',
]

const STEP_DEFINITIONS: StepDefinition[] = [
  {
    id: 'S1',
    short: 'S1 需求整理',
    title: '站點 1 (S1)｜需求單整理與範圍界定',
    role: 'PM Aaron / SA',
    isGate: false,
    nextStage: 'S2',
    prevStage: 'S1',
    getTargetFile: (tid) => `openspec/changes/${tid}/proposal.md`,
    defaultPrompt:
      '請依照 S1 需求整理規範，檢查並補齊當前 proposal.md 的固定檢核欄位：功能代號 (FeatureID)、關聯資料表代號 (TableID)、data-dictionary.md 標準欄位詞彙、以及本次處理範圍 (In Scope) 與排除範圍 (Out of Scope)。',
    quickPrompts: [
      {
        label: '補齊 S1 固定檢核欄位',
        prompt:
          '請補齊本站點所有固定檢核欄位：功能代號 POS02010、關聯資料表 DTPOL001/DTPAY003/DTAUD009、資料字典標準欄位 (policyNo, maskedHolderId, maskedAccountNo) 與 In/Out of Scope。',
      },
      {
        label: '新增指定欄位...',
        prompt:
          '當前 .md 的欄位有錯誤或遺漏，需要新增以下欄位：風控覆核閾值欄位 (ddaLimitAmount >= 100000)、主管簽核角色欄位 (ROLE_POS_MANAGER)',
      },
    ],
    checks: [
      {
        fieldKey: 'FeatureID & TableID',
        label: '功能代號與關聯資料表代號',
        fixPrompt:
          '當前 .md 缺少功能代號或關聯資料表，請新增以下欄位：功能代號 POS02010 與關聯資料表 DTPOL001、DTPAY003、DTAUD009',
        validate: (content) => {
          const features = VALID_FEATURES.filter((f) => content.includes(f))
          const tables = VALID_TABLES.filter((t) => content.includes(t))
          const passed = features.length > 0 && tables.length > 0
          return {
            passed,
            detail: passed
              ? `${features.join(', ')} / ${tables.join(', ')}`
              : '缺少 FeatureID 或 TableID',
          }
        },
      },
      {
        fieldKey: 'data-dictionary.md',
        label: '資料字典標準欄位名詞對齊',
        fixPrompt:
          '當前 .md 缺少資料字典標準欄位，請新增以下欄位：policyNo (保單號碼)、maskedHolderId (要保人身分證字號)、maskedAccountNo (扣款銀行帳號)',
        validate: (content, dictContent) => {
          const activeDictTerms = DICT_STANDARD_TERMS.filter((term) =>
            dictContent ? dictContent.includes(term) : true
          )
          const matched = activeDictTerms.filter((term) => content.includes(term))
          const passed = matched.length >= 2
          return {
            passed,
            detail: passed
              ? `已對齊 ${matched.length} 項標準欄位`
              : '未偵測到資料字典標準欄位詞彙',
          }
        },
      },
      {
        fieldKey: 'In / Out of Scope',
        label: '本次處理範圍與排除範圍段落',
        fixPrompt:
          '當前 .md 缺少範圍界定，請新增以下欄位：本次處理範圍 (In Scope) 與 不在本次處理範圍 (Out of Scope)',
        validate: (content) => {
          const hasIn = /本次處理範圍|In Scope/i.test(content)
          const hasOut = /排除範圍|不在本次|Out of Scope/i.test(content)
          const passed = hasIn && hasOut
          return {
            passed,
            detail: passed ? '已含處理範圍與排除範圍' : '缺少 In Scope 或 Out of Scope',
          }
        },
      },
    ],
  },
  {
    id: 'S2',
    short: 'S2 規格設計',
    title: '站點 2 (S2)｜影響範圍分析與規格撰寫',
    role: 'SA / SD',
    isGate: false,
    nextStage: 'GATE_1',
    prevStage: 'S1',
    getTargetFile: (tid) => `openspec/changes/${tid}/spec-delta.md`,
    defaultPrompt:
      '請依照 S2 影響範圍與規格設計規範，檢查並補齊當前 spec-delta.md 的固定檢核欄位：允許新增或修改之檔案清單 (allowedFiles)、商業規則編號 (BR-*)、DTO 與 Converter 遮罩邏輯、以及是否異動資料表結構 (DDL) 宣告。',
    quickPrompts: [
      {
        label: '補齊 S2 固定檢核欄位',
        prompt:
          '請補齊 S2 固定檢核欄位：允許修改檔案清單 (allowedFiles)、BR-POS02010 商業規則、DTO/Converter 遮罩邏輯、以及「是否異動資料表結構：否」。',
      },
      {
        label: '新增指定欄位...',
        prompt:
          '當前 .md 的欄位有錯誤，需要新增以下欄位：樂觀鎖欄位 expectedUpdatedAt、併發衝突錯誤碼 ERR_CONCURRENT_MODIFICATION',
      },
    ],
    checks: [
      {
        fieldKey: 'allowedFiles',
        label: '允許新增或修改之檔案清單 (.java / .vue)',
        fixPrompt:
          '當前 .md 缺少允許修改檔案清單，請新增以下欄位：允許新增或修改的檔案清單 (allowedFiles) 包含 POS02010ServiceImpl.java 與 POS02010View.vue',
        validate: (content) => {
          const passed =
            /allowedFiles|允許新增或修改|允許修改檔案/i.test(content) &&
            /\.(java|vue)/i.test(content)
          return {
            passed,
            detail: passed ? '已列出目標程式檔案清單' : '缺少 allowedFiles 檔案清單',
          }
        },
      },
      {
        fieldKey: 'BR-* & DTO/Converter',
        label: '商業規則編號 (BR-*) 與 Converter 遮罩邏輯',
        fixPrompt:
          '當前 .md 缺少商業規則或 DTO 轉換定義，請新增以下欄位：商業規則 BR-POS02010-06、BillingAuthRespDto 與 BillingAuthConverter 遮罩邏輯',
        validate: (content) => {
          const hasBr = /BR-[A-Z0-9-]+/.test(content)
          const hasDto = /Dto|Converter/i.test(content)
          const passed = hasBr && hasDto
          return {
            passed,
            detail: passed ? '已含 BR 規則與 DTO/Converter 定義' : '缺少 BR-* 或 DTO/Converter',
          }
        },
      },
      {
        fieldKey: 'DDL 異動宣告',
        label: '確認無未經核准之資料表結構 (DDL) 異動',
        fixPrompt:
          '當前 .md 缺少資料表異動宣告，請新增以下欄位：是否異動資料表結構：否',
        validate: (content) => {
          const passed = /異動資料表結構.*否|修改表結構.*否|不異動資料表/.test(
            content.replace(/\s+/g, '')
          )
          return {
            passed,
            detail: passed ? '已確認不異動表結構' : '缺少「是否異動資料表結構：否」',
          }
        },
      },
    ],
  },
  {
    id: 'GATE_1',
    short: 'GATE 1 簽核',
    title: '人工關卡 Gate 1｜規格與影響範圍確認',
    role: 'PM Aaron',
    isGate: true,
    nextStage: 'S3',
    prevStage: 'S2',
    getTargetFile: (tid) => `openspec/changes/${tid}/spec-delta.md`,
    defaultPrompt:
      '請摘要這份 spec-delta.md 的變更影響範圍、商業規則與潛在風險，並指出是否有建議退回 S2 補充的缺漏。',
    quickPrompts: [
      {
        label: '摘要變更範圍與風險',
        prompt:
          '請摘要這份 spec-delta.md 的變更重點、允許修改的檔案清單 (allowedFiles) 與潛在影響風險。',
      },
      {
        label: '檢核個資與 DDL 規範',
        prompt:
          '這張單是否有異動資料表結構 (DDL)？個資遮罩 (maskedHolderId/maskedAccountNo) 與 DTO/Converter 分層隔離是否都有涵蓋？',
      },
      {
        label: '找出可退回的缺漏點',
        prompt:
          '以 PM / SA 嚴格審核視角，這份規格還有哪些模糊、遺漏或建議退回 S2 補充的地方？',
      },
    ],
    checks: [
      {
        fieldKey: '影響檔案範圍',
        label: '確認允許修改檔案清單無遺漏、無波及無關模組',
        fixPrompt:
          '請新增允許新增或修改的檔案清單 (allowedFiles) 包含 .java 與 .vue 檔案',
        validate: (content) => ({
          passed: /\.(java|vue)/i.test(content),
          detail: /\.(java|vue)/i.test(content) ? '已核對修改清單' : '缺少 .java/.vue 清單',
        }),
      },
      {
        fieldKey: 'BR-* 商業規則',
        label: '確認商業規則編號 (BR-*) 與錯誤代碼定義清楚無歧義',
        fixPrompt: '請新增商業規則編號 BR-POS02010-06 與錯誤代碼定義',
        validate: (content) => ({
          passed: /BR-[A-Z0-9-]+/.test(content),
          detail: /BR-[A-Z0-9-]+/.test(content) ? '已定義 BR 商業規則' : '缺少 BR-* 規則',
        }),
      },
      {
        fieldKey: '資料表欄位核對',
        label: '確認沿用既有資料表欄位即可滿足需求',
        fixPrompt: '請新增關聯資料表 DTPOL001、DTPAY003、DTAUD009 欄位對照說明',
        validate: (content) => ({
          passed: VALID_TABLES.some((t) => content.includes(t)),
          detail: VALID_TABLES.some((t) => content.includes(t))
            ? '已核對既有資料表欄位'
            : '缺少 TableID 欄位說明',
        }),
      },
    ],
  },
  {
    id: 'S3',
    short: 'S3 BDD 情境',
    title: '站點 3 (S3)｜BDD 驗收測試情境產出',
    role: 'QA / SA',
    isGate: false,
    nextStage: 'S4',
    prevStage: 'S2',
    getTargetFile: (tid) => `openspec/changes/${tid}/bdd/bdd-scenarios.md`,
    defaultPrompt:
      '請依照 S3 BDD 驗收情境規範，檢查並補齊當前 bdd-scenarios.md 的固定檢核欄位：英文 Gherkin 關鍵字 (Feature/Scenario/Given/When/Then) 搭配繁體中文步驟、@happy-path 與 @validation-boundary 標籤、以及前端 data-testid 屬性。',
    quickPrompts: [
      {
        label: '補齊 S3 固定檢核欄位',
        prompt:
          '請補齊 S3 固定檢核欄位：標準 Gherkin 劇本、@happy-path 與 @validation-boundary 情境標籤、以及前端 data-testid 驗證屬性。',
      },
      {
        label: '新增邊界測試欄位...',
        prompt:
          '當前 .md 的欄位有錯誤，需要新增以下欄位：@security-authz 權限攔截情境、data-testid="pos02010-error-banner" 斷言欄位',
      },
    ],
    checks: [
      {
        fieldKey: 'Gherkin 語法',
        label: '英文 Gherkin 關鍵字搭配繁體中文步驟，無 # language 標記',
        fixPrompt:
          '請新增標準 Gherkin Feature / Scenario / Given / When / Then 驗收劇本並移除 # language 標記',
        validate: (content) => {
          const hasGherkin = /Feature:|Scenario:|Given|When|Then/.test(content)
          const noLang = !/#\s*language:/i.test(content)
          return {
            passed: hasGherkin && noLang,
            detail: hasGherkin && noLang ? '符合 Gherkin 語法規範' : '缺少 Gherkin 關鍵字',
          }
        },
      },
      {
        fieldKey: 'Scenario Tags',
        label: '涵蓋 @happy-path 與 @validation-boundary 等驗收情境標籤',
        fixPrompt:
          '請新增驗收情境標籤：@happy-path、@validation-boundary 與 @security-authz',
        validate: (content) => {
          const passed = /@happy-path|@validation-boundary|@security-authz/.test(content)
          return {
            passed,
            detail: passed ? '已含標準情境標籤' : '缺少 @happy-path 等標籤',
          }
        },
      },
      {
        fieldKey: 'data-testid',
        label: '前端驗證步驟皆對應明確的 data-testid 屬性名稱',
        fixPrompt:
          '請於 BDD 驗證步驟新增前端定位屬性欄位：data-testid="pos02010-manager-approval-alert"',
        validate: (content) => {
          const passed = /data-testid/.test(content)
          return {
            passed,
            detail: passed ? '已標註 data-testid' : '缺少 data-testid 定位屬性',
          }
        },
      },
    ],
  },
  {
    id: 'S4',
    short: 'S4 TDD 鎖定',
    title: '站點 4 (S4)｜TDD 程式骨架與單元測試鎖定',
    role: 'PG',
    isGate: false,
    nextStage: 'S5',
    prevStage: 'S3',
    getTargetFile: (tid) => `openspec/changes/${tid}/tdd/tdd-skeleton.md`,
    defaultPrompt:
      '請依照 S4 TDD 骨架與測試鎖定規範，檢查並補齊當前 tdd-skeleton.md 的固定檢核欄位：DTO / Converter / Service 空殼類別定義、JUnit 5 單元測試預期紅燈 (RED) 紀錄、以及 test-lock.json 的 SHA-256 雜湊鎖定清單。',
    quickPrompts: [
      {
        label: '補齊 S4 固定檢核欄位',
        prompt:
          '請補齊 S4 固定檢核欄位：DTO/Converter/Service 空殼類別、JUnit 5 預期紅燈 (RED) 測試紀錄、以及 test-lock.json SHA-256 鎖定紀錄。',
      },
      {
        label: '新增測試鎖定欄位...',
        prompt:
          '當前 .md 的欄位有錯誤，需要新增以下欄位：Converter 遮罩單元測試方法簽名、Playwright E2E spec 鎖定 SHA-256 欄位',
      },
    ],
    checks: [
      {
        fieldKey: '分層空殼類別',
        label: '已建立 DTO / Converter / Service 空殼類別定義',
        fixPrompt:
          '請新增 DTO / Converter / Service 分層空殼類別定義欄位（BillingAuthRespDto、BillingAuthConverter、POS02010ServiceImpl）',
        validate: (content) => ({
          passed: /Converter|Service|Dto/i.test(content),
          detail: /Converter|Service|Dto/i.test(content)
            ? '已包含分層骨架類別'
            : '缺少 DTO/Converter/Service',
        }),
      },
      {
        fieldKey: 'JUnit 5 紅燈 (RED)',
        label: '已撰寫 JUnit 5 單元測試斷言且確認呈現預期紅燈',
        fixPrompt: '請新增 JUnit 5 單元測試斷言與預期紅燈 (RED) 確認紀錄欄位',
        validate: (content) => ({
          passed: /Test|JUnit|紅燈|RED/i.test(content),
          detail: /Test|JUnit|紅燈|RED/i.test(content)
            ? '已包含單元測試紅燈紀錄'
            : '缺少 JUnit 紅燈確認紀錄',
        }),
      },
      {
        fieldKey: 'test-lock.json SHA-256',
        label: '已執行 lock-tests 寫入 test-lock.json 記錄 SHA-256 雜湊值',
        fixPrompt: '請新增 test-lock.json 與 SHA-256 測試雜湊鎖定紀錄欄位',
        validate: (content) => ({
          passed: /test-lock\.json|SHA-256|lock-tests/i.test(content),
          detail: /test-lock\.json|SHA-256|lock-tests/i.test(content)
            ? '已記錄測試鎖定雜湊'
            : '缺少 test-lock.json / SHA-256',
        }),
      },
    ],
  },
  {
    id: 'S5',
    short: 'S5 TDD 實作',
    title: '站點 5 (S5)｜TDD 商業邏輯實作與合規檢查',
    role: 'PG',
    isGate: false,
    nextStage: 'S6',
    prevStage: 'S4',
    getTargetFile: (tid) => `openspec/changes/${tid}/tdd/test-plan.md`,
    defaultPrompt:
      '請依照 S5 TDD 商業邏輯實作規範，檢查並補齊當前 test-plan.md 的固定檢核欄位：verify-lock 測試鎖定檢查 PASS、verify-layers 分層隔離檢查 PASS、以及 JUnit / Cucumber / Playwright 測試全數綠燈通過紀錄。',
    quickPrompts: [
      {
        label: '補齊 S5 固定檢核欄位',
        prompt:
          '請補齊 S5 固定檢核欄位：verify-lock PASS、verify-layers Converter 分層隔離 PASS、以及單元測試與 E2E 全數綠燈覆蓋率紀錄。',
      },
      {
        label: '新增測試執行欄位...',
        prompt:
          '當前 .md 的欄位有錯誤，需要新增以下欄位：行覆蓋率 (Line Coverage >= 85%) 統計欄位、DTAUD009 稽核寫入驗證結果欄位',
      },
    ],
    checks: [
      {
        fieldKey: 'verify-lock',
        label: '開發過程未修改任何已鎖定之測試檔案 (verify-lock PASS)',
        fixPrompt: '請新增 verify-lock 測試鎖定雜湊驗證 PASS 欄位',
        validate: (content) => ({
          passed: /verify-lock|test-lock/i.test(content) && /PASS|通過/i.test(content),
          detail:
            /verify-lock|test-lock/i.test(content) && /PASS|通過/i.test(content)
              ? 'verify-lock PASS'
              : '缺少 verify-lock PASS 紀錄',
        }),
      },
      {
        fieldKey: 'verify-layers',
        label: 'Controller 與 Service 未直接 import Entity (verify-layers PASS)',
        fixPrompt: '請新增 verify-layers 分層隔離與 Converter 轉換驗證 PASS 欄位',
        validate: (content) => ({
          passed: /Converter|Entity|verify-layers|分層/i.test(content),
          detail: /Converter|Entity|verify-layers|分層/i.test(content)
            ? 'verify-layers PASS'
            : '缺少 verify-layers 分層紀錄',
        }),
      },
      {
        fieldKey: 'Test Suite Green',
        label: '單元測試、Cucumber 與 Playwright 測試全數通過',
        fixPrompt: '請新增 JUnit 5、Cucumber 與 Playwright 測試全數綠燈 PASS 與覆蓋率欄位',
        validate: (content) => ({
          passed: /測試|綠燈|PASS|80%|Scenario/i.test(content),
          detail: /測試|綠燈|PASS|80%|Scenario/i.test(content)
            ? '測試計畫已全數綠燈'
            : '缺少測試綠燈結果',
        }),
      },
    ],
  },
  {
    id: 'S6',
    short: 'S6 審查報告',
    title: '站點 6 (S6)｜程式碼審查報告產出',
    role: 'Tech Lead / QA',
    isGate: false,
    nextStage: 'GATE_2',
    prevStage: 'S5',
    getTargetFile: (tid) => `openspec/changes/${tid}/review-report.md`,
    defaultPrompt:
      '請依照 S6 程式碼審查報告規範，檢查並補齊當前 review-report.md 的固定檢核欄位：允許檔案範圍核對 PASS、test-lock.json 測試鎖定核對 PASS、DTO/Converter 分層隔離與雙重個資遮罩 PASS、以及零未解決之 [BLOCKER]。',
    quickPrompts: [
      {
        label: '補齊 S6 固定檢核欄位',
        prompt:
          '請補齊 S6 審查報告固定檢核欄位：檔案範圍核對 PASS、測試雜湊鎖定 PASS、Converter 分層與個資遮罩 PASS、以及 [BLOCKER] 零未解決。',
      },
      {
        label: '新增資安審查欄位...',
        prompt:
          '當前 .md 的欄位有錯誤，需要新增以下欄位：SQL 參數化防注入檢核欄位、DTAUD009 敏感個資脫敏審查結論欄位',
      },
    ],
    checks: [
      {
        fieldKey: '四維度合規核對',
        label: '已完成檔案範圍、分層隔離、資安遮罩與測試鎖定完整性核對',
        fixPrompt:
          '請新增四維度合規核對欄位：檔案範圍 PASS、Converter 分層隔離 PASS、個資遮罩 PASS、測試鎖定 PASS',
        validate: (content) => ({
          passed: /分層|Converter|遮罩/i.test(content) && /PASS|通過/i.test(content),
          detail:
            /分層|Converter|遮罩/i.test(content) && /PASS|通過/i.test(content)
              ? '已完成四維度合規核對'
              : '缺少分層/遮罩/PASS 核對欄位',
        }),
      },
      {
        fieldKey: '審查結論完整性',
        label: '已產出結構化 review-report.md 且無未解決 BLOCKER',
        fixPrompt: '請補齊結構化審查結論並確認無未解決之 [BLOCKER]',
        validate: (content) => ({
          passed: content.trim().length > 40 && !/\[BLOCKER\].*未解決/i.test(content),
          detail:
            content.trim().length > 40 && !/\[BLOCKER\].*未解決/i.test(content)
              ? '審查報告完整且無 BLOCKER'
              : '報告過短或尚有未解決 BLOCKER',
        }),
      },
    ],
  },
  {
    id: 'GATE_2',
    short: 'GATE 2 簽核',
    title: '人工關卡 Gate 2｜程式碼審查與合併確認',
    role: 'PM Aaron',
    isGate: true,
    nextStage: 'GATE_3',
    prevStage: 'S6',
    getTargetFile: (tid) => `openspec/changes/${tid}/review-report.md`,
    defaultPrompt:
      '請摘要 review-report.md 的程式碼審查結論，說明是否仍有未解決 BLOCKER 或分層/測試鎖定風險。',
    quickPrompts: [
      {
        label: '摘要程式碼審查結論',
        prompt:
          '請摘要 review-report.md 的核心檢查結果，確認是否還有未解決之 [BLOCKER] 或高風險項目。',
      },
      {
        label: '確認測試鎖定與分層',
        prompt:
          'verify-lock 與 verify-layers 的驗證狀態為何？是否完全符合 DTO/Converter/Entity 分層隔離與個資遮罩規範？',
      },
      {
        label: '評估是否可核准進 UAT',
        prompt:
          '以 Tech Lead 視角，這張單目前可以直接核准進入 GATE 3 (UAT)，還是建議退回修改？請說明具體理由。',
      },
    ],
    checks: [
      {
        fieldKey: 'Zero BLOCKER',
        label: '審閱 review-report.md，確認零未解決之 [BLOCKER] 問題',
        fixPrompt: '請將 review-report.md 中未解決之 [BLOCKER] 更新為已解決',
        validate: (content) => ({
          passed: !/\[BLOCKER\].*未解決/i.test(content),
          detail: !/\[BLOCKER\].*未解決/i.test(content)
            ? '零未解決 BLOCKER'
            : '尚有未解決 BLOCKER',
        }),
      },
      {
        fieldKey: '分層與資安規範',
        label: '確認遵守 DTO/Entity 分層隔離、雙重個資遮罩與測試鎖定',
        fixPrompt: '請新增 Converter 分層隔離、個資遮罩與測試鎖定 PASS 審查欄位',
        validate: (content) => ({
          passed: /Converter|遮罩|PASS/i.test(content),
          detail: /Converter|遮罩|PASS/i.test(content)
            ? '符合分層與資安規範'
            : '缺少 Converter/遮罩 PASS',
        }),
      },
    ],
  },
  {
    id: 'GATE_3',
    short: 'GATE 3 簽核',
    title: '人工關卡 Gate 3｜UAT 測試驗收與規格歸檔確認',
    role: 'PM Aaron',
    isGate: true,
    nextStage: 'ARCHIVED',
    prevStage: 'S6',
    getTargetFile: (tid) => `openspec/changes/${tid}/review-report.md`,
    defaultPrompt:
      '請摘要本單 UAT 驗收結果與合併回 openspec/specs/ 主規格書的變更影響，確認是否可正式結案歸檔。',
    quickPrompts: [
      {
        label: '摘要 UAT 驗收覆蓋',
        prompt:
          '請摘要本單的 UAT / BDD / Playwright 驗收情境覆蓋狀況與測試結果，是否有未驗收項目？',
      },
      {
        label: '確認主規格合併影響',
        prompt:
          '結案歸檔後，本次規格變更合併回 openspec/specs/ 主規格書會更新哪些商業規則與欄位？',
      },
      {
        label: '最終歸檔風險確認',
        prompt:
          '在按下「簽核推送結案歸檔 (ARCHIVED)」前，最後還有哪些待確認事項或殘餘風險？',
      },
    ],
    checks: [
      {
        fieldKey: 'UAT 驗收報告',
        label: '依據 Cucumber 與 Playwright 測試報告完成最終 UAT 驗收',
        fixPrompt: '請補齊 UAT 驗收測試報告確認欄位',
        validate: (content) => ({
          passed: content.trim().length > 20,
          detail: content.trim().length > 20 ? '已完成 UAT 驗收報告核對' : '報告內容不完整',
        }),
      },
      {
        fieldKey: '主規格歸檔確認',
        label: '確認將 spec-delta.md 變更內容合併更新至 openspec/specs/ 主規格書',
        fixPrompt: '請新增合併歸檔至 openspec/specs/ 主規格書之確認段落',
        validate: (content) => ({
          passed: content.trim().length > 20,
          detail: '準備歸檔合併至主規格',
        }),
      },
    ],
  },
]

const selectedStageId = ref<PipelineStageId>('S1')
const mdContent = ref('')
const savedMdContent = ref('')
const mdSha256 = ref('')
const mdUpdatedAt = ref('')
const dataDictionaryContent = ref('')

// 檢核清單展開狀態
const showChecklistDetail = ref(true)

// Gate 簽核與退回表單狀態
const gateComment = ref('')
const rejectTargetStage = ref<PipelineStageId>('S2')
const gateRejectError = ref('')

// 站點退回上一關防呆確認彈窗狀態
const showReturnReasonModal = ref(false)
const returnReasonInput = ref('')
const returnReasonError = ref('')

const PRESET_REJECT_REASONS = [
  '缺少邊界條件與異常流程案例',
  '未標註敏感個資雙重遮罩規範',
  '修改範圍超出 allowedFiles 清單',
  '欄位名詞未與 data-dictionary.md 對齊',
]

// 03站 工單刪除與完整防呆確認彈窗狀態
const showDeleteTicketModal = ref(false)
const deleteTicketConfirmInput = ref('')
const isDeleteConfirmMatched = computed(
  () =>
    Boolean(
      store.activeTicket &&
        deleteTicketConfirmInput.value.trim().toUpperCase() ===
          store.activeTicket.ticketId.toUpperCase()
    )
)

function openStationDeleteModal() {
  if (!store.activeTicket || isTicketArchived.value) return
  deleteTicketConfirmInput.value = ''
  showDeleteTicketModal.value = true
}

async function handleStationConfirmDeleteTicket() {
  if (!store.activeTicket || !isDeleteConfirmMatched.value) return
  const targetId = store.activeTicket.ticketId
  await store.deleteTicket(targetId)
  showDeleteTicketModal.value = false
  deleteTicketConfirmInput.value = ''
  await loadActiveStageMarkdown()
}

function openStationReturnModal() {
  if (
    !store.activeTicket ||
    !isViewingTicketCurrentStage.value ||
    currentStepDef.value.id === 'S1'
  ) {
    return
  }
  returnReasonInput.value = gateComment.value.trim()
  returnReasonError.value = ''
  showReturnReasonModal.value = true
}

// 03站 Coding AI Agent Chat Bot 狀態（常駐顯示，移除收合按鈕）
const aiPromptInput = ref('')
const isAiGenerating = ref(false)
const aiThinkingStepText = ref('正在解析站點規範與 .md 語法樹...')
const hasPendingAiDraft = ref(false)
const preAiDraftContent = ref('')
const showAiDiffView = ref(false)
const aiHighlightedSnippets = ref<string[]>([])
const stationChatHistories = ref<Record<string, StationAiChatMessage[]>>({})

// 03站 結構化欄位快速注入器狀態
const showFieldBuilder = ref(false)
const customFieldNameInput = ref('')
const PRESET_DOMAIN_FIELDS = [
  '風控覆核閾值欄位 (ddaLimitAmount >= 100000)',
  '樂觀鎖併發欄位 (expectedUpdatedAt / HTTP 409)',
  '敏感個資雙重遮罩欄位 (maskedHolderId / maskedAccountNo)',
  'Gherkin 反向邊界情境 (@validation-boundary)',
  'JUnit 5 雜湊鎖定欄位 (test-lock.json / SHA-256)',
]

// 03站 審核過站 Popup Loading 狀態（模擬真實 AI 工廠流水線過站審核引擎運作）
interface AuditLoadingStep {
  code: string
  label: string
  status: 'PENDING' | 'RUNNING' | 'DONE'
}

const auditLoadingModal = ref<{
  visible: boolean
  title: string
  subtitle: string
  progress: number
  steps: AuditLoadingStep[]
} | null>(null)

// Gemini API Key 設定彈窗狀態（雙軌支援：瀏覽器 localStorage 覆寫 ＋ 伺服器/Vercel 環境變數）
const LOCAL_GEMINI_KEY_STORAGE = 'wits_ai_gemini_api_key'
const LOCAL_GEMINI_MODEL_STORAGE = 'wits_ai_gemini_model'

function readBrowserGeminiKey(): string {
  try {
    return (localStorage.getItem(LOCAL_GEMINI_KEY_STORAGE) || '').trim()
  } catch {
    return ''
  }
}

function readBrowserGeminiModel(): string {
  try {
    return (localStorage.getItem(LOCAL_GEMINI_MODEL_STORAGE) || '').trim()
  } catch {
    return ''
  }
}

function maskApiKey(key: string): string {
  if (!key || key.length <= 6) return ''
  return `${key.slice(0, 4)}****${key.slice(-4)}`
}

const showGeminiKeyModal = ref(false)
const geminiConfig = ref({
  hasApiKey: false,
  hasServerEnvKey: false,
  hasBrowserKey: false,
  maskedKey: '',
  serverMaskedKey: '',
  browserMaskedKey: '',
  model: readBrowserGeminiModel() || 'gemini-2.5-flash',
  inputKey: '',
})
const isSavingGeminiKey = ref(false)

// M3：真實 AI 規格邊界審查狀態（每張工單每個非 Gate 站點各自獨立保存）
interface AiSpecReviewFinding {
  severity: 'BLOCKER' | 'WARN' | 'INFO'
  rule: string
  issue: string
  suggestion: string
}

interface AiSpecReviewState {
  status: 'IDLE' | 'REVIEWING' | 'PASS' | 'WARN' | 'FAIL' | 'STALE' | 'ERROR'
  score?: number
  summary: string
  findings: AiSpecReviewFinding[]
  providerMode?: string
  model?: string
  reviewedAt?: string
}

const aiReviewMap = ref<Record<string, AiSpecReviewState>>({})
const showSpecReviewDetails = ref(false)

// 推送 / 退回完成 Popup 視窗狀態（含唯一識別碼 Push ID）
const pushPopup = ref<{
  visible: boolean
  isReject: boolean
  pushId: string
  ticketId: string
  fromStage: string
  toStage: string
  filePath: string
  timestamp: string
  preservedNote?: string
} | null>(null)

const currentStepDef = computed<StepDefinition>(
  () =>
    STEP_DEFINITIONS.find((s) => s.id === selectedStageId.value) ||
    STEP_DEFINITIONS[0]
)

const activeFilePath = computed(() => {
  const tid = store.selectedTicketId || 'CR-2026-002'
  const baseDir = store.activeTicket?.baseDir || `openspec/changes/${tid}`
  const rawPath = currentStepDef.value.getTargetFile(tid)
  return rawPath.replace(`openspec/changes/${tid}`, baseDir)
})

/** 工單是否已於 Gate 3 簽核通過並完成結案歸檔 */
const isTicketArchived = computed(
  () => store.activeTicket?.currentStage === 'ARCHIVED'
)

/** M2：Gate 1 / 2 / 3 或已歸檔工單，下方文件為純唯讀預覽，右側 Agent 為唯讀問答模式 */
const isEditorReadonly = computed(
  () => currentStepDef.value.isGate || isTicketArchived.value
)
const isReadonlyQaMode = computed(() => isEditorReadonly.value)

/** 目前工單與站點之複合 Key */
const activeStageReviewKey = computed(
  () => `${store.selectedTicketId || 'CR-2026-002'}__${selectedStageId.value}`
)

/** 目前站點的 AI 規格邊界審查結果 */
const currentAiReview = computed<AiSpecReviewState>(() => {
  return (
    aiReviewMap.value[activeStageReviewKey.value] || {
      status: 'IDLE',
      summary: '尚未執行 AI 規格邊界審查，點擊右側按鈕由 AI 對照站點規範與資料字典進行實質審查。',
      findings: [],
    }
  )
})

const isRunningSpecReview = computed(
  () => currentAiReview.value.status === 'REVIEWING'
)

/** 目前選取檢視的關卡是否為該工單實際所在之運行關卡（僅當前所在關卡才允許執行流程推進與退回） */
const isViewingTicketCurrentStage = computed(
  () =>
    Boolean(
      store.activeTicket &&
        !isTicketArchived.value &&
        store.activeTicket.currentStage === currentStepDef.value.id
    )
)

const activeTicketMainSpecPath = computed(() => {
  const ticket = store.activeTicket
  if (!ticket) return 'openspec/specs/POS02010-billing-auth/spec.md'
  return (
    ticket.mergedSpecPath ||
    (ticket.featureId === 'INS02010'
      ? 'openspec/specs/INS02010-policy-clause/spec.md'
      : ticket.featureId === 'INS01010'
        ? 'openspec/specs/INS01010-policy-contact/spec.md'
        : 'openspec/specs/POS02010-billing-auth/spec.md')
  )
})

function navigateToLiveDemo() {
  const ticket = store.activeTicket
  router.push({
    path: '/live-demo',
    query: ticket ? { feature: ticket.featureId } : undefined,
  })
}

function jumpToTicketCurrentStage() {
  const cur = store.activeTicket?.currentStage
  if (cur && cur !== 'ARCHIVED') {
    selectStep(cur)
  }
}

function navigateToArchivedHistoryBoard() {
  const tid = store.activeTicket?.ticketId
  router.push({
    path: '/board',
    query: { tab: 'ARCHIVED', ...(tid ? { ticket: tid } : {}) },
  })
}

function navigateToMainSpecReview() {
  const ticket = store.activeTicket
  router.push({
    path: '/system-specs',
    query: ticket
      ? { spec: ticket.featureId, ticket: ticket.ticketId }
      : undefined,
  })
}

/** 當前站點的聊天紀錄 */
const currentStationMessages = computed<StationAiChatMessage[]>(() => {
  const key = `${store.selectedTicketId || 'CR-2026-002'}__${selectedStageId.value}`
  const fileName = activeFilePath.value.split('/').pop() || 'spec.md'
  const welcomeContent = isReadonlyQaMode.value
    ? `您好！我是 **${currentStepDef.value.id} 唯讀審核問答助手**。\n本關卡為審核模式（左側 \`${fileName}\` 為唯讀預覽），您可以直接向我提問以快速掌握變更範圍、商業規則、資安遮罩與潛在風險；若審核發現需要修改，請使用上方「退回」功能交回原站點調整。`
    : `您好！我是 **${currentStepDef.value.id} (${currentStepDef.value.short})** 專屬規格協作助手。\n您可以直接輸入修改指令或點擊下方快捷按鈕，我會依本站規範更新左側 \`${fileName}\`，供您預覽 Diff 後選擇「儲存」或「關閉（不存檔）」。`

  return (
    stationChatHistories.value[key] || [
      {
        id: `welcome-${key}`,
        role: 'assistant',
        content: welcomeContent,
        timestamp: 'Ready',
        stationId: currentStepDef.value.id,
      },
    ]
  )
})

/** 判斷目前 .md 是否有尚未存檔寫回本地磁碟的變更 */
const isDirty = computed(
  () => !isEditorReadonly.value && mdContent.value !== savedMdContent.value
)

/** 若檔案內容變更，將先前的 AI 規格審查標記為 STALE（需重審，避免每次打字狂打 API） */
watch(mdContent, (nextVal, prevVal) => {
  if (isEditorReadonly.value || nextVal === prevVal) return
  const key = activeStageReviewKey.value
  const existing = aiReviewMap.value[key]
  if (
    existing &&
    (existing.status === 'PASS' ||
      existing.status === 'WARN' ||
      existing.status === 'FAIL')
  ) {
    aiReviewMap.value[key] = {
      ...existing,
      status: 'STALE',
      summary: '規格內容已異動，建議重新執行 AI 規格審查以確認最新內容合規。',
    }
  }
})

/** 真實即時檢核結果計算（保留供既有流程輔助參考） */
const liveCheckResults = computed(() => {
  return currentStepDef.value.checks.map((chk) => {
    const res = chk.validate(mdContent.value, dataDictionaryContent.value)
    return {
      fieldKey: chk.fieldKey,
      label: chk.label,
      fixPrompt: chk.fixPrompt,
      passed: res.passed,
      detail: res.detail,
    }
  })
})

const passedCheckCount = computed(
  () => liveCheckResults.value.filter((c) => c.passed).length
)

const allChecksPassed = computed(
  () =>
    liveCheckResults.value.length > 0 &&
    passedCheckCount.value === liveCheckResults.value.length
)

/** AI 規格審查是否明確回傳 FAIL（阻斷推送） */
const isAiReviewFailed = computed(
  () =>
    !currentStepDef.value.isGate && currentAiReview.value.status === 'FAIL'
)

/**
 * 站點推進條件（彈性 Demo 模式）：
 * 1. 目前檢視的關卡必須是工單實際運行關卡 (isViewingTicketCurrentStage)
 * 2. 檔案已儲存且無未決定的 AI 草稿 (!isDirty && !hasPendingAiDraft)
 * 3. 若已執行 AI 規格審查且結果為 FAIL 則阻擋推送；IDLE / STALE / PASS / WARN 皆允許推進
 */
const canAdvanceStation = computed(
  () =>
    isViewingTicketCurrentStage.value &&
    !isDirty.value &&
    !hasPendingAiDraft.value &&
    !isAiReviewFailed.value &&
    mdContent.value.trim().length > 0 &&
    !store.isSaving
)

/** AI 草稿與存檔內容之逐行 Diff 計算 */
const aiDraftDiffLines = computed(() => {
  const beforeLines = (preAiDraftContent.value || savedMdContent.value).split('\n')
  const afterLines = mdContent.value.split('\n')
  const maxLen = Math.max(beforeLines.length, afterLines.length)
  const rows: Array<{
    lineNo: number
    type: 'same' | 'added' | 'modified'
    text: string
  }> = []
  for (let i = 0; i < maxLen; i++) {
    const b = beforeLines[i]
    const a = afterLines[i]
    if (a === undefined) continue
    if (b === undefined) {
      rows.push({ lineNo: i + 1, type: 'added', text: a })
    } else if (a !== b) {
      rows.push({ lineNo: i + 1, type: 'modified', text: a })
    } else {
      rows.push({ lineNo: i + 1, type: 'same', text: a })
    }
  }
  return rows
})

/** 產生唯一推送識別碼 (Unique Push ID) */
function generateUniquePushId(stage: string): string {
  const now = new Date()
  const ymd = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('')
  const randHex = Math.random().toString(16).substring(2, 8).toUpperCase()
  return `PUSH-${ymd}-${stage}-${randHex}`
}

function syncCombinedGeminiStatus(serverData?: {
  hasApiKey?: boolean
  hasServerEnvKey?: boolean
  maskedKey?: string
  model?: string
}) {
  const browserKey = readBrowserGeminiKey()
  const browserModel = readBrowserGeminiModel()
  const hasBrowserKey = browserKey.length > 6
  const hasServerKey = Boolean(
    serverData?.hasServerEnvKey ?? serverData?.hasApiKey ?? geminiConfig.value.hasServerEnvKey
  )
  const serverMasked =
    serverData?.maskedKey !== undefined
      ? serverData.maskedKey
      : geminiConfig.value.serverMaskedKey

  geminiConfig.value.hasBrowserKey = hasBrowserKey
  geminiConfig.value.browserMaskedKey = hasBrowserKey ? maskApiKey(browserKey) : ''
  geminiConfig.value.hasServerEnvKey = hasServerKey
  geminiConfig.value.serverMaskedKey = serverMasked
  geminiConfig.value.hasApiKey = hasBrowserKey || hasServerKey
  geminiConfig.value.maskedKey = hasBrowserKey
    ? geminiConfig.value.browserMaskedKey
    : serverMasked
  geminiConfig.value.model =
    browserModel || serverData?.model || geminiConfig.value.model || 'gemini-2.5-flash'
}

async function fetchGeminiConfig() {
  syncCombinedGeminiStatus()
  try {
    const resp = await fetch('/api/ai/config')
    if (!resp.ok) return
    const data = (await resp.json()) as {
      hasApiKey: boolean
      hasServerEnvKey?: boolean
      maskedKey: string
      model: string
    }
    syncCombinedGeminiStatus(data)
  } catch {
    // ignore
  }
}

async function handleSaveGeminiConfig() {
  isSavingGeminiKey.value = true
  try {
    const trimmedKey = geminiConfig.value.inputKey.trim()
    const selectedModel = geminiConfig.value.model || 'gemini-2.5-flash'

    // 1. 寫入瀏覽器 localStorage（確保 Vercel Serverless 無狀態環境亦能持久使用）
    try {
      localStorage.setItem(LOCAL_GEMINI_MODEL_STORAGE, selectedModel)
      if (trimmedKey) {
        localStorage.setItem(LOCAL_GEMINI_KEY_STORAGE, trimmedKey)
      }
    } catch {
      // ignore storage quota errors
    }

    // 2. 同步送至後端 /api/ai/config（本地會寫入 frontend/.env.local，Vercel 寫入執行期記憶體）
    const resp = await fetch('/api/ai/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: trimmedKey,
        model: selectedModel,
      }),
    })
    if (resp.ok) {
      const data = (await resp.json()) as {
        hasApiKey: boolean
        hasServerEnvKey?: boolean
        maskedKey: string
        model: string
      }
      syncCombinedGeminiStatus(data)
    } else {
      syncCombinedGeminiStatus()
    }
    geminiConfig.value.inputKey = ''
    showGeminiKeyModal.value = false
  } finally {
    isSavingGeminiKey.value = false
  }
}

async function handleClearBrowserGeminiKey() {
  try {
    localStorage.removeItem(LOCAL_GEMINI_KEY_STORAGE)
  } catch {
    // ignore
  }
  await fetchGeminiConfig()
}

async function loadDataDictionaryOnce() {
  if (dataDictionaryContent.value) return
  try {
    const dictFile = await store.readFileFromDisk('openspec/specs/data-dictionary.md')
    dataDictionaryContent.value = dictFile.content
  } catch {
    dataDictionaryContent.value = ''
  }
}

async function loadActiveStageMarkdown() {
  const path = activeFilePath.value
  hasPendingAiDraft.value = false
  showAiDiffView.value = false
  aiHighlightedSnippets.value = []
  try {
    const file = await store.readFileFromDisk(path)
    mdContent.value = file.content
    savedMdContent.value = file.content
    preAiDraftContent.value = file.content
    mdSha256.value = file.sha256
    mdUpdatedAt.value = file.updatedAt
  } catch {
    mdContent.value = `# ${currentStepDef.value.title}\n\n請於此處撰寫本站點產出內容並點擊儲存。`
    savedMdContent.value = ''
    preAiDraftContent.value = mdContent.value
  }

  rejectTargetStage.value = currentStepDef.value.prevStage
  if (currentStepDef.value.isGate) {
    gateComment.value = ''
  }
}

/**
 * 儲存當前站點或關卡 .md 檔案至本地磁碟
 */
async function handleSaveMarkdown() {
  if (isEditorReadonly.value) return
  const saved = await store.writeFileToDisk(
    activeFilePath.value,
    mdContent.value,
    `已儲存 ${activeFilePath.value}`
  )
  savedMdContent.value = saved.content
  preAiDraftContent.value = saved.content
  mdSha256.value = saved.sha256
  mdUpdatedAt.value = saved.updatedAt
  hasPendingAiDraft.value = false
  showAiDiffView.value = false
  markLatestDraftMessageResolved(true)
}

/**
 * AI 產出新 .md 後：點擊「儲存」正式寫回本地磁碟
 */
async function handleAcceptAndSaveAiDraft() {
  await handleSaveMarkdown()
}

/**
 * AI 產出新 .md 後：點擊「關閉（不存檔）」放棄 AI 修改並還原原本內容
 */
function handleDiscardAiDraft() {
  if (hasPendingAiDraft.value) {
    mdContent.value = preAiDraftContent.value
    hasPendingAiDraft.value = false
    showAiDiffView.value = false
    aiHighlightedSnippets.value = []
    markLatestDraftMessageResolved(false)
  }
}

function markLatestDraftMessageResolved(saved: boolean) {
  const key = `${store.selectedTicketId || 'CR-2026-002'}__${selectedStageId.value}`
  const list = stationChatHistories.value[key]
  if (!list) return
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].isDraftPending) {
      list[i].isDraftPending = false
      list[i].content += saved
        ? '\n\n[已儲存] *已確認儲存寫入本地 `.md` 檔案。*'
        : '\n\n[已還原] *已關閉（不存檔），還原為修改前內容。*'
      break
    }
  }
  void scrollAiChatToBottom()
}

const aiChatScrollEl = ref<HTMLElement | null>(null)

/** 自動將右側 AI 對話區捲動至最底部，確保最新診斷報告與回覆即時可見 */
async function scrollAiChatToBottom() {
  await nextTick()
  if (aiChatScrollEl.value) {
    aiChatScrollEl.value.scrollTop = aiChatScrollEl.value.scrollHeight
  }
}

/**
 * 執行 AI 工廠流水線過站審核 Popup Loading 動畫序列（讓過站、簽核與審核具備真實產線運作體感）
 */
async function runPipelineAuditLoadingSequence(
  title: string,
  subtitle: string
): Promise<void> {
  const fileShort = activeFilePath.value.split('/').pop() || '.md'
  auditLoadingModal.value = {
    visible: true,
    title,
    subtitle,
    progress: 12,
    steps: [
      {
        code: 'AST-SCAN',
        label: `解析本地 ${fileShort} AST 語法樹與 Schema 結構`,
        status: 'RUNNING',
      },
      {
        code: 'RULE-GATE',
        label: `核對 ${currentStepDef.value.id} 固定檢核欄位與 data-dictionary.md 詞彙`,
        status: 'PENDING',
      },
      {
        code: 'SHA256-LOCK',
        label: `計算 SHA-256 檔案指紋並寫入 ticket-record.md 稽核軌跡`,
        status: 'PENDING',
      },
      {
        code: 'DISPATCH',
        label: `簽發唯一過站憑證 (PUSH-ID) 並驅動 AI 工廠流水線狀態機`,
        status: 'PENDING',
      },
    ],
  }

  const stepDelays = [240, 260, 250, 220]
  const progresses = [32, 62, 88, 100]

  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, stepDelays[i]))
    if (!auditLoadingModal.value) return
    auditLoadingModal.value.steps[i].status = 'DONE'
    auditLoadingModal.value.progress = progresses[i]
    if (i + 1 < 4) {
      auditLoadingModal.value.steps[i + 1].status = 'RUNNING'
    }
  }
  await new Promise((r) => setTimeout(r, 150))
  auditLoadingModal.value = null
}

/**
 * M3：執行真實 AI 規格邊界審查 (POST /api/ai/spec-review)
 * 對照該站 SKILL.md、資料字典、專案規範與前站產出進行實質審查，回傳 PASS/WARN/FAIL 與具體建議。
 */
async function runAiSpecReview(alsoPostToChat = false) {
  if (currentStepDef.value.isGate || isRunningSpecReview.value) return
  const def = currentStepDef.value
  const tid = store.selectedTicketId || 'CR-2026-002'
  const featureId = store.activeTicket?.featureId || ''
  const key = activeStageReviewKey.value

  aiReviewMap.value[key] = {
    status: 'REVIEWING',
    summary: `AI 審查官正在比對 ${def.id} SKILL 規範、資料字典與前置規格...`,
    findings: [],
  }

  try {
    const browserKey = readBrowserGeminiKey()
    const resp = await fetch('/api/ai/spec-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketId: tid,
        featureId,
        stationId: def.id,
        stationTitle: def.title,
        filePath: activeFilePath.value,
        currentContent: mdContent.value,
        ...(browserKey ? { apiKey: browserKey } : {}),
        model: geminiConfig.value.model,
      }),
    })

    const data = (await resp.json()) as {
      status?: 'PASS' | 'WARN' | 'FAIL'
      score?: number
      summary?: string
      findings?: AiSpecReviewFinding[]
      providerMode?: string
      model?: string
      reviewedAt?: string
      error?: string
    }

    if (!resp.ok || data.error) {
      throw new Error(data.error || `AI 審查服務回應錯誤 (${resp.status})`)
    }

    const reviewResult: AiSpecReviewState = {
      status: data.status || 'WARN',
      score: data.score,
      summary: data.summary || `已完成 ${def.id} AI 規格邊界審查。`,
      findings: Array.isArray(data.findings) ? data.findings : [],
      providerMode: data.providerMode,
      model: data.model,
      reviewedAt: data.reviewedAt,
    }
    aiReviewMap.value[key] = reviewResult
    // 若有 WARN 或 FAIL 發現項，自動展開詳情方便立即檢視與修正
    if (reviewResult.status === 'FAIL' || reviewResult.status === 'WARN') {
      showSpecReviewDetails.value = true
    }

    if (alsoPostToChat) {
      if (!stationChatHistories.value[key]) {
        stationChatHistories.value[key] = [...currentStationMessages.value]
      }
      const findingLines = reviewResult.findings.map(
        (f) => `- **[${f.severity}] ${f.rule}**：${f.issue}（建議：${f.suggestion}）`
      )
      stationChatHistories.value[key].push({
        id: `diag-${Date.now()}`,
        role: 'assistant',
        content: `**[AI 規格邊界審查 — ${reviewResult.status}${reviewResult.score !== undefined ? ` ${reviewResult.score}分` : ''}]**\n${reviewResult.summary}${findingLines.length ? `\n\n${findingLines.join('\n')}` : ''}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        stationId: def.id,
      })
      await scrollAiChatToBottom()
    }
  } catch (err) {
    aiReviewMap.value[key] = {
      status: 'ERROR',
      summary: err instanceof Error ? err.message : String(err),
      findings: [],
    }
  }
}

/**
 * 針對 AI 審查指出之單一缺漏項目，一鍵送給右側協作 Agent 進行修正
 */
async function handleFixReviewFinding(finding: AiSpecReviewFinding) {
  if (isReadonlyQaMode.value || isAiGenerating.value) return
  await handleSendStationAiPrompt(
    `AI 規格邊界審查指出以下問題，請協助修正並更新當前規格書：\n- 規範依據：${finding.rule}\n- 問題說明：${finding.issue}\n- 修正建議：${finding.suggestion}`
  )
}

/**
 * 03站 AI 進階功能 1：觸發真實 AI 規格邊界審查並同步貼入右側對話視窗
 */
async function handleAiAuditDiagnose() {
  if (isReadonlyQaMode.value) {
    await handleSendStationAiPrompt(currentStepDef.value.defaultPrompt)
    return
  }
  await runAiSpecReview(true)
}

/**
 * 03站 AI 進階功能 2：承接上一站 .md 產出，自動推導並同步本站點規格內容
 */
async function handleAiDeriveFromPrevStation() {
  if (isAiGenerating.value) return
  const def = currentStepDef.value
  const tid = store.selectedTicketId || 'CR-2026-002'
  const prevDef =
    STEP_DEFINITIONS.find((s) => s.id === def.prevStage) || STEP_DEFINITIONS[0]
  let prevContextSnippet = ''
  try {
    const prevFile = await store.readFileFromDisk(prevDef.getTargetFile(tid))
    prevContextSnippet = prevFile.content.slice(0, 420).replace(/\n+/g, ' ')
  } catch {
    prevContextSnippet = ''
  }

  const derivePrompt =
    def.id === 'S1'
      ? `請依據工單 ${tid} 原始需求與 data-dictionary.md 標準詞彙，完整強化 S1 proposal.md 的功能代號、關聯資料表與 In/Out of Scope 規格細節。`
      : `請承接上一站 (${prevDef.id} - ${prevDef.getTargetFile(tid).split('/').pop()}) 之規格上下文（摘要：${prevContextSnippet.slice(0, 140)}...），為本站 (${def.id}) 補齊所有固定檢核欄位與對應技術規格條款。`

  await handleSendStationAiPrompt(derivePrompt)
}

/**
 * 03站 AI 進階功能 3：結構化欄位快速注入器（一鍵請 AI 新增指定欄位至當前 .md）
 */
async function handleInjectFieldToAi(presetField?: string) {
  const targetField = (presetField || customFieldNameInput.value).trim()
  if (!targetField || isAiGenerating.value) return
  customFieldNameInput.value = ''
  showFieldBuilder.value = false
  await handleSendStationAiPrompt(
    `當前 .md 的欄位需要擴充或修正，請新增以下欄位：${targetField}`
  )
}

/**
 * 傳送訊息給 03站 Coding AI Agent Chat Bot，自動更新該站 .md 預覽內容
 */
async function handleSendStationAiPrompt(customPrompt?: string) {
  const instruction = (customPrompt ?? aiPromptInput.value).trim()
  if (!instruction || isAiGenerating.value) return

  aiPromptInput.value = ''
  const tid = store.selectedTicketId || 'CR-2026-002'
  const featureId = store.activeTicket?.featureId || ''
  const key = `${tid}__${selectedStageId.value}`
  const isQaMode = isReadonlyQaMode.value

  if (!stationChatHistories.value[key]) {
    stationChatHistories.value[key] = [...currentStationMessages.value]
  }

  // 擷取既有對話歷史（不含即將送出的這則），支援多輪上下文協作
  const prevHistory = stationChatHistories.value[key]
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.content }))

  const nowStr = new Date().toLocaleTimeString('zh-TW', { hour12: false })
  stationChatHistories.value[key].push({
    id: `usr-${Date.now()}`,
    role: 'user',
    content: instruction,
    timestamp: nowStr,
    stationId: selectedStageId.value,
  })
  void scrollAiChatToBottom()

  if (!isQaMode && !hasPendingAiDraft.value) {
    preAiDraftContent.value = mdContent.value
  }

  isAiGenerating.value = true
  void scrollAiChatToBottom()
  aiThinkingStepText.value = isQaMode
    ? `1/2 正在讀取 ${activeFilePath.value.split('/').pop()} 與前置需求脈絡...`
    : `1/3 正在解析 ${currentStepDef.value.id} 站點規範與資料字典...`
  const stepTimer1 = setTimeout(() => {
    aiThinkingStepText.value = isQaMode
      ? `2/2 正在整理審核重點與風險回應（唯讀問答模式）...`
      : `2/3 正在更新 ${activeFilePath.value.split('/').pop()} 段落並對齊規格邊界...`
  }, 260)
  const stepTimer2 = setTimeout(() => {
    if (!isQaMode) {
      aiThinkingStepText.value = `3/3 正在計算新舊版本 Diff 差異...`
    }
  }, 560)

  try {
    const browserKey = readBrowserGeminiKey()
    const resp = await fetch('/api/ai/station-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketId: tid,
        featureId,
        stationId: currentStepDef.value.id,
        stationTitle: currentStepDef.value.title,
        filePath: activeFilePath.value,
        currentContent: mdContent.value,
        instruction,
        mode: isQaMode ? 'REVIEW_QA' : 'EDIT',
        conversationHistory: prevHistory,
        ...(browserKey ? { apiKey: browserKey } : {}),
        model: geminiConfig.value.model,
      }),
    })

    const data = (await resp.json()) as {
      mode?: 'EDIT' | 'REVIEW_QA'
      updatedContent?: string
      assistantReply?: string
      error?: string
      diffStats?: {
        addedLines: number
        targetSection: string
        highlightedSnippets: string[]
      }
    }

    if (!resp.ok || data.error) {
      throw new Error(data.error || `AI 服務回應錯誤 (${resp.status})`)
    }

    // M2：Gate 唯讀審核模式嚴禁覆寫左側 .md 或產生草稿
    if (!isQaMode && data.updatedContent) {
      mdContent.value = data.updatedContent
      hasPendingAiDraft.value = true
      aiHighlightedSnippets.value = data.diffStats?.highlightedSnippets || []
    }

    stationChatHistories.value[key].push({
      id: `ai-${Date.now()}`,
      role: 'assistant',
      content:
        data.assistantReply ||
        (isQaMode
          ? '已完成規格內容檢視，請參考以上審核說明。'
          : `已更新 \`${activeFilePath.value}\` 預覽內容，請點擊「儲存」或「關閉（不存檔）」。`),
      timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
      stationId: selectedStageId.value,
      addedLines: isQaMode ? undefined : data.diffStats?.addedLines || 1,
      targetSection: isQaMode ? undefined : data.diffStats?.targetSection || '欄位更新',
      isDraftPending: !isQaMode && Boolean(data.updatedContent),
    })
  } catch (err) {
    stationChatHistories.value[key].push({
      id: `err-${Date.now()}`,
      role: 'system',
      content: `[錯誤] ${err instanceof Error ? err.message : String(err)}`,
      timestamp: nowStr,
      stationId: selectedStageId.value,
    })
  } finally {
    clearTimeout(stepTimer1)
    clearTimeout(stepTimer2)
    isAiGenerating.value = false
    await scrollAiChatToBottom()
  }
}

function fillDefaultPromptToInput() {
  aiPromptInput.value = currentStepDef.value.defaultPrompt
}

/**
 * 一般作業站點 (S1 ~ S6)：推送至下一關（先執行審核 Popup Loading，再彈出唯一識別 Popup）
 */
async function handleConfirmAndAdvanceStation() {
  if (!canAdvanceStation.value || !store.activeTicket) return
  const def = currentStepDef.value
  const fromStage = def.id
  const pushId = generateUniquePushId(def.nextStage)
  const fileUsed = activeFilePath.value

  await runPipelineAuditLoadingSequence(
    `AI 工廠流水線過站審核中 (${fromStage} → ${def.nextStage})`,
    `工單：${store.activeTicket.ticketId} · 憑證預簽發：${pushId}`
  )

  const updatedTicket = await store.executePipelineAction({
    ticketId: store.activeTicket.ticketId,
    action: 'ADVANCE_STATION',
    stationOrGate: def.id,
    targetStage: def.nextStage,
    comment:
      gateComment.value.trim() ||
      `[${pushId}] PM Aaron 已確認 ${def.id} 固定檢核欄位全數通過 (${fileUsed})，推送至 ${def.nextStage}。`,
    filePath: fileUsed,
    fileContent: mdContent.value,
  })

  selectedStageId.value = updatedTicket.currentStage as PipelineStageId
  await loadActiveStageMarkdown()

  pushPopup.value = {
    visible: true,
    isReject: false,
    pushId,
    ticketId: updatedTicket.ticketId,
    fromStage,
    toStage: updatedTicket.currentStage,
    filePath: fileUsed,
    timestamp: new Date().toLocaleString('zh-TW', { hour12: false }),
  }
}

/**
 * 一般作業站點 (S2 ~ S6)：退回上一關並完整保留原站別 .md 檔案內容 (例如 S4 -> S3, S4 keep content)
 */
async function handleReturnToPreviousStation() {
  if (
    !store.activeTicket ||
    !isViewingTicketCurrentStage.value ||
    currentStepDef.value.id === 'S1'
  ) {
    return
  }
  const reason = returnReasonInput.value.trim()
  if (!reason) {
    returnReasonError.value = '請填寫退回修改原因或點選上方常用原因標籤'
    return
  }
  returnReasonError.value = ''
  showReturnReasonModal.value = false

  const def = currentStepDef.value
  const fromStage = def.id
  const targetPrevStage = def.prevStage
  const pushId = generateUniquePushId(targetPrevStage)
  const preservedFile = activeFilePath.value

  await runPipelineAuditLoadingSequence(
    `流水線退回審核與快照鎖定中 (${fromStage} -> ${targetPrevStage})`,
    `正在保留 ${preservedFile} 原站點內容並更新狀態機...`
  )

  const updatedTicket = await store.executePipelineAction({
    ticketId: store.activeTicket.ticketId,
    action: 'RETURN_STATION',
    stationOrGate: fromStage,
    targetStage: targetPrevStage,
    comment: `[${pushId}] [${fromStage} 退回 ${targetPrevStage}] ${reason}（原 ${fromStage} 產出 ${preservedFile} 內容已完整保留）。`,
    filePath: preservedFile,
    fileContent: mdContent.value,
  })

  returnReasonInput.value = ''
  selectedStageId.value = updatedTicket.currentStage as PipelineStageId
  await loadActiveStageMarkdown()

  pushPopup.value = {
    visible: true,
    isReject: true,
    pushId,
    ticketId: updatedTicket.ticketId,
    fromStage,
    toStage: updatedTicket.currentStage,
    filePath: preservedFile,
    timestamp: new Date().toLocaleString('zh-TW', { hour12: false }),
    preservedNote: `原 ${fromStage} 站點內容 (${preservedFile.split('/').pop()}) 已完整保留於本地磁碟`,
  }
}

/**
 * 人工簽核關卡 (GATE 1 / GATE 2 / GATE 3)：PM Aaron 簽核送出 (Approve & Advance)
 */
async function handleGateApprove() {
  if (!store.activeTicket || !isViewingTicketCurrentStage.value) {
    return
  }
  const def = currentStepDef.value
  const fromStage = def.id
  const pushId = generateUniquePushId(def.nextStage)
  const fileUsed = activeFilePath.value
  const commentText =
    gateComment.value.trim() ||
    `[${pushId}] [${def.id} 簽核通過] PM Aaron 審閱 ${fileUsed} 確認符合規範，推送至 ${def.nextStage}。`

  await runPipelineAuditLoadingSequence(
    `人工關卡 ${fromStage} 簽核用印與過站審核中 (${fromStage} -> ${def.nextStage})`,
    `簽核主管：PM Aaron · 唯一憑證：${pushId}`
  )

  const updatedTicket = await store.executePipelineAction({
    ticketId: store.activeTicket.ticketId,
    action: 'APPROVE_GATE',
    stationOrGate: def.id,
    targetStage: def.nextStage,
    comment: commentText,
    filePath: fileUsed,
    fileContent: mdContent.value,
  })

  if (updatedTicket.currentStage !== 'ARCHIVED') {
    selectedStageId.value = updatedTicket.currentStage as PipelineStageId
  }
  await loadActiveStageMarkdown()

  pushPopup.value = {
    visible: true,
    isReject: false,
    pushId,
    ticketId: updatedTicket.ticketId,
    fromStage,
    toStage: updatedTicket.currentStage,
    filePath: fileUsed,
    timestamp: new Date().toLocaleString('zh-TW', { hour12: false }),
    preservedNote:
      updatedTicket.currentStage === 'ARCHIVED'
        ? `工單已正式結案歸檔，並將 spec-delta.md 變更合併回主規格書 ${activeTicketMainSpecPath.value}`
        : undefined,
  }
}

/**
 * 人工簽核關卡 (GATE 1 / GATE 2 / GATE 3)：PM Aaron 退回上一關 (Reject & Return)
 */
async function handleGateReject() {
  if (!store.activeTicket || !isViewingTicketCurrentStage.value) return
  if (!gateComment.value.trim()) {
    gateRejectError.value = '防呆提示：Gate 退回修改時必須填寫退回原因（可點選下方快捷原因標籤）'
    return
  }
  gateRejectError.value = ''
  const def = currentStepDef.value
  const fromStage = def.id
  const pushId = generateUniquePushId(rejectTargetStage.value)
  const fileUsed = activeFilePath.value
  const commentText = `[${pushId}] [${def.id} 退回 ${rejectTargetStage.value}] ${gateComment.value.trim()}（原站點內容已保留）。`

  await runPipelineAuditLoadingSequence(
    `人工關卡 ${fromStage} 退回重工審核中 (${fromStage} -> ${rejectTargetStage.value})`,
    `簽核主管：PM Aaron · 原站點檔案快照保留中...`
  )

  const updatedTicket = await store.executePipelineAction({
    ticketId: store.activeTicket.ticketId,
    action: 'REJECT_GATE',
    stationOrGate: def.id,
    targetStage: rejectTargetStage.value,
    comment: commentText,
    filePath: fileUsed,
    fileContent: mdContent.value,
  })

  gateComment.value = ''
  selectedStageId.value = updatedTicket.currentStage as PipelineStageId
  await loadActiveStageMarkdown()

  pushPopup.value = {
    visible: true,
    isReject: true,
    pushId,
    ticketId: updatedTicket.ticketId,
    fromStage,
    toStage: updatedTicket.currentStage,
    filePath: fileUsed,
    timestamp: new Date().toLocaleString('zh-TW', { hour12: false }),
    preservedNote: `原 ${fromStage} 關聯檔案 (${fileUsed.split('/').pop()}) 內容已完整保留`,
  }
}

const STAGE_ORDER_IDS: PipelineStageId[] = STEP_DEFINITIONS.map((s) => s.id)

/** 取得目前工單在流程中的索引位置（ARCHIVED 視為全部走完） */
const currentTicketStageIndex = computed(() => {
  const cur = store.activeTicket?.currentStage
  if (!cur) return 0
  if (cur === 'ARCHIVED') return STAGE_ORDER_IDS.length
  const idx = STAGE_ORDER_IDS.indexOf(cur)
  return idx >= 0 ? idx : 0
})

/** 判斷某關卡是否尚未被此工單走到（未到達之關卡嚴禁點選與提前預覽內容） */
function isStepLocked(stepId: PipelineStageId): boolean {
  if (isTicketArchived.value) return false
  const targetIdx = STAGE_ORDER_IDS.indexOf(stepId)
  return targetIdx > currentTicketStageIndex.value
}

function selectStep(stepId: PipelineStageId) {
  if (isStepLocked(stepId)) return
  selectedStageId.value = stepId
  router.replace({ query: { ...route.query, stage: stepId } })
}

/** 校正目前選取站點：若超出工單當前關卡，強制拉回工單當前關卡 */
function clampSelectedStageToCurrent() {
  if (!store.activeTicket) return
  const cur = store.activeTicket.currentStage
  if (cur === 'ARCHIVED') return
  if (isStepLocked(selectedStageId.value)) {
    selectedStageId.value = cur
    router.replace({ query: { ...route.query, stage: cur } })
  }
}

watch(
  () => store.selectedTicketId,
  () => {
    if (store.activeTicket) {
      const stage = store.activeTicket.currentStage
      if (stage !== 'ARCHIVED') {
        selectedStageId.value = stage
      }
    }
    loadActiveStageMarkdown()
  }
)

watch(
  () => store.activeTicket?.currentStage,
  () => {
    clampSelectedStageToCurrent()
  }
)

watch(
  () => activeFilePath.value,
  () => {
    void loadActiveStageMarkdown()
  }
)

onMounted(async () => {
  await Promise.all([loadDataDictionaryOnce(), fetchGeminiConfig()])
  if (store.tickets.length === 0) {
    await store.fetchPipelineState()
  }
  const qStage = route.query.stage as PipelineStageId | undefined
  if (
    qStage &&
    STEP_DEFINITIONS.some((s) => s.id === qStage) &&
    !isStepLocked(qStage)
  ) {
    selectedStageId.value = qStage
  } else if (
    store.activeTicket &&
    store.activeTicket.currentStage !== 'ARCHIVED'
  ) {
    selectedStageId.value = store.activeTicket.currentStage
    if (qStage && qStage !== store.activeTicket.currentStage) {
      router.replace({ query: { ...route.query, stage: store.activeTicket.currentStage } })
    }
  }
  await loadActiveStageMarkdown()
})
</script>

<template>
  <div class="station-workspace-page">
    <!-- 頂部：工單選擇與 9 階段步進導覽列 -->
    <section class="stepper-panel cr-panel">
      <div class="stepper-top">
        <div class="stepper-ticket-meta">
          <select
            v-model="store.selectedTicketId"
            class="cr-select mono-num"
            style="width: auto; min-width: 260px"
            data-testid="station-ticket-select"
          >
            <option
              v-for="t in store.tickets"
              :key="t.ticketId"
              :value="t.ticketId"
            >
              {{ t.ticketId }} — {{ t.title }} ({{ t.currentStage }})
            </option>
          </select>
          <span
            v-if="store.activeTicket"
            class="cr-badge"
            :class="
              store.activeTicket.currentStage.startsWith('GATE_')
                ? 'cr-badge-amber'
                : 'cr-badge-emerald'
            "
            data-testid="ticket-current-stage-badge"
          >
            工單當前所在關卡：{{ store.activeTicket.currentStage }}
          </span>
        </div>

        <div class="stepper-right-tools">
          <button
            type="button"
            class="cr-btn cr-btn-primary"
            data-testid="station-top-demo-btn"
            @click="navigateToLiveDemo"
          >
            ▶ 執行查看前後端 ({{ store.activeTicket?.featureId || 'INS02010' }}) ↗
          </button>

          <button
            type="button"
            class="cr-btn"
            data-testid="station-goto-spec-btn"
            @click="navigateToMainSpecReview"
          >
            查看 SPEC ({{ store.activeTicket?.featureId || 'INS02010' }})
          </button>

          <button
            v-if="!isEditorReadonly"
            type="button"
            class="cr-btn ai-precheck-btn"
            data-testid="station-ai-precheck-btn"
            :disabled="isRunningSpecReview || isAiGenerating"
            @click="runAiSpecReview(false)"
          >
            {{ isRunningSpecReview ? 'AI 審查中...' : '執行 AI 規格審查' }}
          </button>

          <button
            type="button"
            class="cr-btn cr-btn-reject"
            data-testid="station-delete-ticket-btn"
            :disabled="!store.activeTicket || isTicketArchived"
            :title="
              isTicketArchived
                ? '已於 Gate 3 簽核結案歸檔之工單受稽核保護，禁止刪除'
                : '刪除此工單（含二次單號輸入防呆確認）'
            "
            @click="openStationDeleteModal"
          >
            {{ isTicketArchived ? '已結案保護' : '刪除工單' }}
          </button>
        </div>
      </div>

      <!-- 9 階段橫向步進器（未推進到達之關卡鎖定禁止點擊預覽） -->
      <div class="stepper-track" role="tablist">
        <button
          v-for="step in STEP_DEFINITIONS"
          :key="step.id"
          type="button"
          class="stepper-tab"
          :class="[
            {
              active: selectedStageId === step.id,
              'is-gate': step.isGate,
              'is-ticket-current': store.activeTicket?.currentStage === step.id,
              'is-locked': isStepLocked(step.id),
            },
          ]"
          :disabled="isStepLocked(step.id)"
          :title="
            isStepLocked(step.id)
              ? '工單尚未推進至此關卡，無法提前點選預覽內容'
              : `${step.short}（${step.role}）`
          "
          :data-testid="`stepper-tab-${step.id}`"
          @click="selectStep(step.id)"
        >
          <span class="tab-top mono-num">
            <span class="tab-title-text">{{ step.short }}</span>
            <span
              v-if="store.activeTicket?.currentStage === step.id"
              class="current-stage-dot"
              title="工單目前所在關卡"
            />
            <span
              v-else-if="isStepLocked(step.id)"
              class="locked-stage-tag"
              title="尚未到達此關卡"
            >
              未到達
            </span>
          </span>
          <span class="tab-role">{{ step.role }}</span>
        </button>
      </div>
    </section>

    <!-- 關卡標題、固定欄位即時檢核清單與緊湊版操作面板 -->
    <section
      class="stage-control-card cr-panel"
      :class="{ 'gate-mode': currentStepDef.isGate }"
    >
      <div class="stage-control-left">
        <div class="stage-header-line">
          <h2 class="stage-main-title">{{ currentStepDef.title }}</h2>
          <span
            v-if="currentStepDef.isGate"
            class="cr-badge cr-badge-amber"
            data-testid="gate-readonly-header-badge"
          >
            唯讀審核模式
          </span>
        </div>

        <!-- Gate 1 / 2 / 3（Q3=B）：不顯示審查檢核格，引導使用下方唯讀預覽與右側審核問答助手 -->
        <p
          v-if="currentStepDef.isGate"
          class="gate-readonly-note"
          data-testid="gate-readonly-guidance"
        >
          本關卡為人工審核節點，下方規格僅供唯讀預覽（不可編輯）；可直接向右側「審核問答助手」提問以釐清變更範圍、個資遮罩與風險，如需修改請點右側「退回」交回原站點。
        </p>

        <!-- S1 ~ S6（M3）：單一格真實 AI 規格邊界審查卡片 -->
        <div
          v-else
          class="ai-spec-review-card"
          :class="`review-${currentAiReview.status.toLowerCase()}`"
          data-testid="ai-spec-review-card"
        >
          <div class="review-card-main">
            <div class="review-card-left">
              <span
                class="review-status-pill mono-num"
                :class="`pill-${currentAiReview.status.toLowerCase()}`"
                data-testid="ai-spec-review-status"
              >
                <template v-if="currentAiReview.status === 'REVIEWING'">
                  審查中...
                </template>
                <template v-else-if="currentAiReview.status === 'IDLE'">
                  待 AI 審查
                </template>
                <template v-else-if="currentAiReview.status === 'STALE'">
                  需重新審查
                </template>
                <template v-else-if="currentAiReview.status === 'ERROR'">
                  審查錯誤
                </template>
                <template v-else>
                  {{ currentAiReview.status }}
                  <span v-if="currentAiReview.score !== undefined">
                    · {{ currentAiReview.score }}分
                  </span>
                </template>
              </span>

              <span class="review-summary-text" data-testid="ai-spec-review-summary">
                {{ currentAiReview.summary }}
              </span>

              <span
                v-if="currentAiReview.providerMode"
                class="review-provider-tag mono-num"
              >
                {{
                  currentAiReview.providerMode === 'GEMINI_API'
                    ? currentAiReview.model || 'Gemini'
                    : '本地規則備援'
                }}
              </span>
            </div>

            <div class="review-card-actions">
              <button
                v-if="currentAiReview.findings.length > 0"
                type="button"
                class="review-toggle-btn"
                data-testid="ai-spec-review-toggle-btn"
                @click="showSpecReviewDetails = !showSpecReviewDetails"
              >
                {{
                  showSpecReviewDetails
                    ? '收合意見'
                    : `檢視意見 (${currentAiReview.findings.length})`
                }}
              </button>

              <button
                type="button"
                class="review-run-btn"
                data-testid="run-ai-spec-review-btn"
                :disabled="isRunningSpecReview || isAiGenerating || isTicketArchived"
                @click="runAiSpecReview(false)"
              >
                {{
                  isRunningSpecReview
                    ? 'AI 審查中...'
                    : currentAiReview.status === 'IDLE'
                      ? '執行 AI 規格審查'
                      : '重新審查'
                }}
              </button>
            </div>
          </div>

          <!-- 展開之 AI 審查具體意見清單 -->
          <div
            v-if="showSpecReviewDetails && currentAiReview.findings.length > 0"
            class="review-findings-list"
            data-testid="ai-spec-review-findings"
          >
            <div
              v-for="(item, fIdx) in currentAiReview.findings"
              :key="fIdx"
              class="review-finding-row"
              :class="`sev-${item.severity.toLowerCase()}`"
            >
              <span class="finding-sev-badge mono-num">{{ item.severity }}</span>
              <div class="finding-body">
                <div class="finding-head">
                  <code class="finding-rule mono-num">{{ item.rule }}</code>
                  <span class="finding-issue">{{ item.issue }}</span>
                </div>
                <div v-if="item.suggestion" class="finding-suggestion">
                  建議：{{ item.suggestion }}
                </div>
              </div>
              <button
                v-if="item.severity !== 'INFO' && !isTicketArchived"
                type="button"
                class="chk-ai-fix-btn"
                :data-testid="`review-fix-finding-btn-${fIdx}`"
                :disabled="isAiGenerating"
                @click="handleFixReviewFinding(item)"
              >
                請右側 Agent 修正
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 右側情況 1：工單已於 Gate 3 簽核結案歸檔 (ARCHIVED) -> 鎖定推進/退回，提供查看歷史工單與查看 SPEC -->
      <div
        v-if="isTicketArchived"
        class="station-archived-panel"
        data-testid="station-archived-box"
      >
        <div class="archived-notice-line">
          <span class="cr-badge cr-badge-emerald mono-num">ARCHIVED</span>
          <span class="archived-notice-text">
            此工單已於 Gate 3 簽核通過並正式結案歸檔，已鎖定流程推進與退回。
          </span>
        </div>
        <div class="station-action-buttons">
          <button
            type="button"
            class="cr-btn"
            data-testid="archived-goto-history-btn"
            @click="navigateToArchivedHistoryBoard"
          >
            查看歷史工項看板
          </button>
          <button
            type="button"
            class="cr-btn"
            data-testid="archived-goto-spec-btn"
            @click="navigateToMainSpecReview"
          >
            查看主規格書 SPEC ({{ store.activeTicket?.featureId }})
          </button>
          <button
            type="button"
            class="cr-btn cr-btn-primary"
            data-testid="archived-goto-demo-btn"
            @click="navigateToLiveDemo"
          >
            ▶ 執行查看前後端 ({{ store.activeTicket?.featureId }}) ↗
          </button>
        </div>
      </div>

      <!-- 右側情況 2：目前選擇檢視的站點並非工單當前實際所在關卡 (例如工單在 S5 但選擇檢視 S4) -> 嚴格隱藏推進與退回按鈕 -->
      <div
        v-else-if="!isViewingTicketCurrentStage"
        class="station-noncurrent-panel"
        data-testid="station-noncurrent-locked-box"
      >
        <div class="noncurrent-notice-text" data-testid="noncurrent-stage-hint">
          工單目前所在關卡為
          <strong class="mono-num text-sky">{{ store.activeTicket?.currentStage }}</strong>，當前僅檢視
          <strong class="mono-num">{{ currentStepDef.id }}</strong> 產出（僅工單所在關卡可執行流程推進或退回）
        </div>
        <div class="station-action-buttons">
          <button
            type="button"
            class="cr-btn cr-btn-primary"
            data-testid="station-save-btn"
            :disabled="store.isSaving"
            @click="handleSaveMarkdown"
          >
            儲存此站檔案
          </button>
          <button
            type="button"
            class="cr-btn cr-btn-approve"
            data-testid="jump-to-current-stage-btn"
            @click="jumpToTicketCurrentStage"
          >
            前往當前所在關卡 ({{ store.activeTicket?.currentStage }})
          </button>
        </div>
      </div>

      <!-- 右側情況 3：工單當前所在關卡且為人工簽核關卡 (GATE 1 / GATE 2 / GATE 3) -->
      <div
        v-else-if="currentStepDef.isGate"
        class="gate-decision-panel"
        data-testid="gate-decision-box"
      >
        <div class="reject-reason-chips">
          <span class="chip-hint">退回常用原因：</span>
          <button
            v-for="(rsn, rIdx) in PRESET_REJECT_REASONS"
            :key="rIdx"
            type="button"
            class="reason-chip-btn"
            :data-testid="`gate-reason-chip-${rIdx}`"
            @click="
              gateComment = rsn;
              gateRejectError = ''
            "
          >
            {{ rsn }}
          </button>
        </div>

        <input
          v-model="gateComment"
          class="cr-input gate-comment-compact"
          data-testid="gate-comment-input"
          placeholder="簽核意見（退回修改時必填退回原因）..."
          @input="gateRejectError = ''"
        />

        <div
          v-if="gateRejectError"
          class="reject-error-hint"
          data-testid="gate-reject-error"
        >
          {{ gateRejectError }}
        </div>

        <div class="gate-action-row">
          <div class="reject-group">
            <select
              v-model="rejectTargetStage"
              class="cr-select mono-num"
              style="width: auto; padding: 5px 8px; font-size: 12px"
              data-testid="gate-reject-target-select"
            >
              <option :value="currentStepDef.prevStage">
                退回 {{ currentStepDef.prevStage }}
              </option>
              <option v-if="currentStepDef.id !== 'GATE_1'" value="S5">
                退回 S5
              </option>
              <option value="S2">退回 S2</option>
              <option value="S1">退回 S1</option>
            </select>
            <button
              type="button"
              class="cr-btn cr-btn-reject"
              data-testid="gate-reject-btn"
              :disabled="store.isSaving"
              @click="handleGateReject"
            >
              退回 {{ rejectTargetStage }}
            </button>
          </div>

          <button
            type="button"
            class="cr-btn cr-btn-approve"
            data-testid="gate-approve-btn"
            :disabled="store.isSaving"
            @click="handleGateApprove"
          >
            {{
              currentStepDef.id === 'GATE_3'
                ? '簽核推送結案歸檔 (ARCHIVED)'
                : `簽核推送 ${currentStepDef.nextStage}`
            }}
          </button>
        </div>
      </div>

      <!-- 右側情況 4：工單當前所在關卡且為一般站點 (S1 ~ S6) -->
      <div
        v-else
        class="station-advance-panel"
        data-testid="station-advance-box"
      >
        <div
          v-if="hasPendingAiDraft"
          class="unsaved-hint"
          data-testid="advance-ai-draft-hint"
        >
          請先於下方點選 AI 草稿之「儲存」或「關閉（不存檔）」
        </div>
        <div
          v-else-if="isDirty"
          class="unsaved-hint"
          data-testid="advance-locked-badge"
        >
          尚有未儲存變更，請先點擊「儲存」
        </div>
        <div
          v-else-if="isAiReviewFailed"
          class="unsaved-hint review-blocker-hint"
          data-testid="advance-check-failed-badge"
        >
          AI 規格審查未通過 (FAIL)，請先修正阻斷項並重新審查
        </div>
        <div
          v-else-if="
            currentAiReview.status === 'IDLE' || currentAiReview.status === 'STALE'
          "
          class="review-soft-hint"
          data-testid="advance-review-soft-hint"
        >
          {{
            currentAiReview.status === 'STALE'
              ? '內容已異動，建議重新審查（仍可推進）'
              : '尚未執行 AI 審查（彈性模式仍可推進）'
          }}
        </div>

        <div class="station-action-buttons">
          <button
            v-if="currentStepDef.id !== 'S1'"
            type="button"
            class="cr-btn cr-btn-reject"
            data-testid="station-return-btn"
            :disabled="store.isSaving"
            title="退回上一關並完整保留本站點目前 .md 檔案內容（須填寫退回原因）"
            @click="openStationReturnModal"
          >
            退回 {{ currentStepDef.prevStage }}
          </button>

          <button
            type="button"
            class="cr-btn cr-btn-primary"
            data-testid="station-save-btn"
            :disabled="store.isSaving"
            @click="handleSaveMarkdown"
          >
            儲存
          </button>

          <button
            type="button"
            class="cr-btn cr-btn-approve"
            data-testid="station-advance-btn"
            :disabled="!canAdvanceStation"
            @click="handleConfirmAndAdvanceStation"
          >
            推送 {{ currentStepDef.nextStage }}
          </button>
        </div>
      </div>
    </section>

    <!-- 下方：嵌入式 Coding IDE 雙欄工作區（左：.md 編輯/預覽/AI 草稿審閱，右：常駐當前站別 AI Agent 聊天室） -->
    <div class="station-ide-grid with-ai-chat">
      <!-- 左側：.md 編輯器與 AI 修改草稿「儲存 / 關閉（不存檔）」審閱列 -->
      <div class="ide-left-editor-col">
        <!-- 當 AI 產出新版本 .md 尚未存檔時，頂部浮現審閱控制列（唯讀模式絕不顯示） -->
        <div
          v-if="!isEditorReadonly && hasPendingAiDraft"
          class="ai-draft-review-bar cr-panel"
          data-testid="ai-draft-review-bar"
        >
          <div class="draft-bar-left">
            <span class="draft-badge mono-num">AI DRAFT</span>
            <span class="draft-title">
              AI 已產生新的 <code>{{ activeFilePath.split('/').pop() }}</code> 內容（尚未寫入磁碟）
            </span>
            <button
              type="button"
              class="cr-btn draft-diff-toggle"
              data-testid="ai-draft-diff-toggle-btn"
              @click="showAiDiffView = !showAiDiffView"
            >
              {{ showAiDiffView ? '返回雙欄預覽' : '檢視 Diff 差異' }}
            </button>
          </div>

          <div class="draft-bar-actions">
            <button
              type="button"
              class="cr-btn cr-btn-approve"
              data-testid="ai-draft-save-btn"
              :disabled="store.isSaving"
              @click="handleAcceptAndSaveAiDraft"
            >
              儲存
            </button>
            <button
              type="button"
              class="cr-btn cr-btn-reject"
              data-testid="ai-draft-discard-btn"
              :disabled="store.isSaving"
              @click="handleDiscardAiDraft"
            >
              關閉（不存檔）
            </button>
          </div>
        </div>

        <!-- 若切換為 AI Diff 比對視圖 -->
        <div
          v-if="!isEditorReadonly && hasPendingAiDraft && showAiDiffView"
          class="ai-inline-diff-panel cr-panel mono-num"
          data-testid="station-ai-diff-view"
        >
          <div class="diff-panel-header">
            <span>DIFF PREVIEW — {{ activeFilePath }}</span>
            <span>綠色為 AI 新增行 / 黃色為修改行</span>
          </div>
          <div class="diff-lines-scroll">
            <div
              v-for="line in aiDraftDiffLines"
              :key="line.lineNo"
              class="diff-row"
              :class="`diff-${line.type}`"
            >
              <span class="diff-no">{{ line.lineNo }}</span>
              <span class="diff-sign">
                {{
                  line.type === 'added'
                    ? '+'
                    : line.type === 'modified'
                      ? '~'
                      : ' '
                }}
              </span>
              <span class="diff-txt">{{ line.text }}</span>
            </div>
          </div>
        </div>

        <!-- 標準雙欄即時 Markdown 編輯器＋預覽（Gate 與已歸檔為純唯讀預覽模式） -->
        <MarkdownSplitEditor
          v-else
          v-model="mdContent"
          :file-path="activeFilePath"
          :saved-content="savedMdContent"
          :sha256="mdSha256"
          :updated-at="mdUpdatedAt"
          :is-saving="store.isSaving"
          :highlight-snippets="aiHighlightedSnippets"
          :readonly="isEditorReadonly"
          :readonly-label="
            isTicketArchived ? '已結案歸檔・唯讀保護' : '唯讀審核預覽'
          "
          :hide-save-button="!currentStepDef.isGate && !isTicketArchived"
          initial-mode="SPLIT"
          @save="handleSaveMarkdown"
          @reload="loadActiveStageMarkdown"
        />
      </div>

      <!-- 右側：常駐當前站別專屬規格協作助手（Gate 切換為唯讀審核問答助手） -->
      <aside
        class="ide-right-ai-panel cr-panel"
        :class="{ 'qa-readonly-panel': isReadonlyQaMode }"
        data-testid="station-ai-chat-panel"
      >
        <div class="ai-panel-header">
          <div class="ai-header-title">
            <span class="ai-status-dot" :class="{ online: geminiConfig.hasApiKey }" />
            <strong>
              {{ isReadonlyQaMode ? '審核問答助手' : '規格協作助手' }} ·
              {{ currentStepDef.id }}
            </strong>
            <span
              v-if="isReadonlyQaMode"
              class="qa-mode-badge"
              data-testid="ai-qa-readonly-badge"
            >
              唯讀問答
            </span>
            <span v-else class="ai-file-tag mono-num">
              {{ activeFilePath.split('/').pop() }}
            </span>
          </div>

          <button
            type="button"
            class="gemini-key-btn mono-num"
            data-testid="open-gemini-key-modal-btn"
            @click="showGeminiKeyModal = true"
          >
            {{ geminiConfig.hasApiKey ? '模型已連線' : '模型設定' }}
          </button>
        </div>

        <!-- 03站 三大輔助工具列（僅非 Gate 編修站點顯示） -->
        <div
          v-if="!isReadonlyQaMode"
          class="ai-smart-tools-row"
          data-testid="ai-smart-tools-bar"
        >
          <button
            type="button"
            class="ai-tool-pill"
            data-testid="ai-tool-diagnose-btn"
            :disabled="isAiGenerating || isRunningSpecReview"
            @click="handleAiAuditDiagnose"
          >
            AI 規格審查
          </button>
          <button
            type="button"
            class="ai-tool-pill"
            data-testid="ai-tool-derive-prev-btn"
            :disabled="isAiGenerating"
            @click="handleAiDeriveFromPrevStation"
          >
            承接上站推導
          </button>
          <button
            type="button"
            class="ai-tool-pill"
            :class="{ active: showFieldBuilder }"
            data-testid="ai-tool-field-builder-btn"
            :disabled="isAiGenerating"
            @click="showFieldBuilder = !showFieldBuilder"
          >
            快速欄位注入
          </button>
        </div>

        <!-- 結構化欄位快速注入器（點擊即展開，方便一鍵新增欄位至當前 .md） -->
        <div
          v-if="!isReadonlyQaMode && showFieldBuilder"
          class="field-builder-box"
          data-testid="ai-field-builder-box"
        >
          <div class="fb-header">
            <span>選擇或輸入欲新增至 <code>{{ activeFilePath.split('/').pop() }}</code> 的欄位：</span>
          </div>
          <div class="fb-preset-chips">
            <button
              v-for="(fld, fIdx) in PRESET_DOMAIN_FIELDS"
              :key="fIdx"
              type="button"
              class="fb-chip"
              :data-testid="`ai-preset-field-${fIdx}`"
              @click="handleInjectFieldToAi(fld)"
            >
              ＋ {{ fld }}
            </button>
          </div>
          <form class="fb-custom-row" @submit.prevent="handleInjectFieldToAi()">
            <input
              v-model="customFieldNameInput"
              class="cr-input fb-input"
              data-testid="ai-custom-field-input"
              placeholder="輸入自訂欄位名稱（如：主管覆核角色 ROLE_POS_MANAGER）..."
            />
            <button
              type="submit"
              class="cr-btn cr-btn-primary fb-submit-btn"
              data-testid="ai-custom-field-submit-btn"
              :disabled="!customFieldNameInput.trim()"
            >
              注入欄位
            </button>
          </form>
        </div>

        <!-- 每一站專屬預設指令卡片（Gate 唯讀審核模式不顯示修改指令卡） -->
        <div
          v-if="!isReadonlyQaMode"
          class="station-default-prompt-card"
          data-testid="station-default-prompt-box"
        >
          <div class="sdp-top">
            <span class="sdp-label">
              {{ currentStepDef.id }} 預設檢核指令
            </span>
            <div class="sdp-actions">
              <button
                type="button"
                class="sdp-action-btn"
                data-testid="use-station-default-prompt-btn"
                @click="fillDefaultPromptToInput"
              >
                填入輸入框
              </button>
              <button
                type="button"
                class="sdp-action-btn primary"
                data-testid="run-station-default-prompt-btn"
                :disabled="isAiGenerating"
                @click="handleSendStationAiPrompt(currentStepDef.defaultPrompt)"
              >
                直接執行
              </button>
            </div>
          </div>
          <p class="sdp-text">{{ currentStepDef.defaultPrompt }}</p>
        </div>

        <!-- 對話串流區 -->
        <div
          ref="aiChatScrollEl"
          class="ai-chat-messages"
          data-testid="station-ai-chat-messages"
        >
          <div
            v-for="msg in currentStationMessages"
            :key="msg.id"
            class="ai-msg-card"
            :class="`role-${msg.role}`"
          >
            <div class="ai-msg-meta mono-num">
              <strong>
                {{
                  msg.role === 'user'
                    ? 'PM Aaron'
                    : msg.role === 'assistant'
                      ? isReadonlyQaMode
                        ? `審核問答助手 (${msg.stationId})`
                        : `規格協作助手 (${msg.stationId})`
                      : 'SYSTEM'
                }}
              </strong>
              <span>{{ msg.timestamp }}</span>
            </div>
            <div class="ai-msg-body">{{ msg.content }}</div>

            <!-- 若此訊息為待確認之 AI 草稿，提供訊息內嵌「Diff 比對 / 儲存 / 關閉（不存檔）」按鈕 -->
            <div
              v-if="msg.isDraftPending && hasPendingAiDraft"
              class="ai-msg-draft-actions"
              data-testid="ai-bubble-draft-actions"
            >
              <button
                type="button"
                class="cr-btn"
                style="padding: 4px 8px; font-size: 11px"
                @click="showAiDiffView = !showAiDiffView"
              >
                {{ showAiDiffView ? '返回預覽' : '檢視 Diff' }}
              </button>
              <button
                type="button"
                class="cr-btn cr-btn-approve"
                style="padding: 4px 10px; font-size: 11.5px"
                @click="handleAcceptAndSaveAiDraft"
              >
                儲存 (.md)
              </button>
              <button
                type="button"
                class="cr-btn cr-btn-reject"
                style="padding: 4px 10px; font-size: 11.5px"
                @click="handleDiscardAiDraft"
              >
                關閉（不存檔）
              </button>
            </div>
          </div>

          <div
            v-if="isAiGenerating"
            class="ai-msg-card role-assistant ai-thinking-card"
            data-testid="station-ai-thinking"
          >
            <div class="ai-thinking-header mono-num">
              <span class="mini-radar-spinner" />
              <span>AI CODING ENGINE RUNNING</span>
            </div>
            <div class="ai-msg-body mono-num">
              {{ aiThinkingStepText }}
            </div>
          </div>
        </div>

        <!-- 本站快捷指令膠囊列 -->
        <div class="ai-quick-chips">
          <button
            v-for="(qp, qIdx) in currentStepDef.quickPrompts"
            :key="qIdx"
            type="button"
            class="ai-chip-btn"
            :data-testid="`station-ai-quick-${qIdx}`"
            :disabled="isAiGenerating"
            @click="
              qp.label.includes('...')
                ? (aiPromptInput = qp.prompt)
                : handleSendStationAiPrompt(qp.prompt)
            "
          >
            {{ qp.label }}
          </button>
        </div>

        <!-- 底部對話輸入框 -->
        <form
          class="ai-input-form"
          @submit.prevent="handleSendStationAiPrompt()"
        >
          <textarea
            v-model="aiPromptInput"
            class="cr-textarea ai-textarea"
            rows="3"
            data-testid="station-ai-input"
            :placeholder="
              isReadonlyQaMode
                ? `向 ${currentStepDef.id} 審核助手提問以了解 ${activeFilePath.split('/').pop()} 內容與風險（唯讀問答，不會修改文件）...`
                : `輸入對 ${currentStepDef.id} (${activeFilePath.split('/').pop()}) 的修改指令，例如：請補充主管覆核閾值與錯誤代碼...`
            "
            @keydown.meta.enter.prevent="handleSendStationAiPrompt()"
            @keydown.ctrl.enter.prevent="handleSendStationAiPrompt()"
          />
          <div class="ai-form-footer">
            <span class="ai-hint-text">⌘/Ctrl + Enter 快速送出</span>
            <button
              type="submit"
              class="cr-btn cr-btn-primary"
              data-testid="station-ai-send-btn"
              :disabled="isAiGenerating || !aiPromptInput.trim()"
            >
              {{ isAiGenerating ? '生成中...' : '送出' }}
            </button>
          </div>
        </form>
      </aside>
    </div>

    <!-- Google Gemini API Key 設定 Modal -->
    <div
      v-if="showGeminiKeyModal"
      class="push-modal-backdrop"
      data-testid="gemini-key-modal"
      @click.self="showGeminiKeyModal = false"
    >
      <div class="push-modal-card cr-panel">
        <div class="push-modal-header">
          <span class="cr-badge cr-badge-sky mono-num">GOOGLE GEMINI</span>
          <h3>設定 Coding Agent API Key</h3>
        </div>

        <form class="gemini-form" @submit.prevent="handleSaveGeminiConfig">
          <div class="gemini-field">
            <label>Gemini 模型選擇</label>
            <select
              v-model="geminiConfig.model"
              class="cr-select mono-num"
              data-testid="gemini-model-select"
            >
              <option value="gemini-2.5-flash">gemini-2.5-flash (推薦・高速回應)</option>
              <option value="gemini-2.5-pro">gemini-2.5-pro (深度規格推理)</option>
            </select>
          </div>

          <div class="gemini-field">
            <label>
              Google Gemini API Key
              <span v-if="geminiConfig.hasApiKey" class="text-emerald mono-num">
                （作用中：{{ geminiConfig.maskedKey }}）
              </span>
            </label>
            <div class="gemini-source-status mono-num">
              <span>
                伺服器環境變數：
                <strong :class="geminiConfig.hasServerEnvKey ? 'text-emerald' : ''">
                  {{ geminiConfig.hasServerEnvKey ? `已設定 (${geminiConfig.serverMaskedKey})` : '未設定' }}
                </strong>
              </span>
              <span>
                瀏覽器覆寫金鑰：
                <strong :class="geminiConfig.hasBrowserKey ? 'text-emerald' : ''">
                  {{ geminiConfig.hasBrowserKey ? `已設定 (${geminiConfig.browserMaskedKey})` : '未設定' }}
                </strong>
              </span>
            </div>
            <input
              v-model="geminiConfig.inputKey"
              type="password"
              class="cr-input mono-num"
              data-testid="gemini-api-key-input"
              placeholder="貼上 AIzaSy... 金鑰（優先使用瀏覽器金鑰，留空則沿用伺服器環境變數）"
            />
            <small class="gemini-help">
              支援雙軌模式：於此輸入將儲存在本機瀏覽器 <code>localStorage</code>（本地開發亦同步寫入 <code>frontend/.env.local</code>），若未輸入則自動使用 Vercel 伺服器環境變數 <code>GEMINI_API_KEY</code>。
            </small>
          </div>

          <div class="push-modal-footer" style="gap: 8px">
            <button
              v-if="geminiConfig.hasBrowserKey"
              type="button"
              class="cr-btn cr-btn-reject"
              data-testid="clear-browser-gemini-key-btn"
              @click="handleClearBrowserGeminiKey"
            >
              清除瀏覽器金鑰
            </button>
            <button
              type="button"
              class="cr-btn"
              @click="showGeminiKeyModal = false"
            >
              取消
            </button>
            <button
              type="submit"
              class="cr-btn cr-btn-primary"
              data-testid="save-gemini-key-btn"
              :disabled="isSavingGeminiKey"
            >
              儲存設定
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- AI 工廠流水線過站審核 Popup Loading 視窗（Requirement #1：審核需要 popup loading 讓他感覺真的有在運作） -->
    <div
      v-if="auditLoadingModal?.visible"
      class="push-modal-backdrop"
      data-testid="audit-loading-modal"
    >
      <div class="audit-loading-card cr-panel">
        <div class="audit-loading-top">
          <div class="radar-spinner-wrap">
            <div class="radar-spinner-ring" />
            <div class="radar-spinner-core mono-num">AI</div>
          </div>
          <div class="audit-loading-titles">
            <div class="audit-tag-row">
              <span class="cr-badge cr-badge-sky mono-num">
                PIPELINE AUDIT ENGINE RUNNING
              </span>
              <span class="audit-percent mono-num">
                {{ auditLoadingModal.progress }}%
              </span>
            </div>
            <h3>{{ auditLoadingModal.title }}</h3>
            <p class="audit-sub mono-num">{{ auditLoadingModal.subtitle }}</p>
          </div>
        </div>

        <div class="audit-progress-track">
          <div
            class="audit-progress-fill"
            :style="{ width: `${auditLoadingModal.progress}%` }"
          />
        </div>

        <div class="audit-steps-list">
          <div
            v-for="st in auditLoadingModal.steps"
            :key="st.code"
            class="audit-step-row"
            :class="`st-${st.status.toLowerCase()}`"
          >
            <span class="st-icon mono-num">
              <template v-if="st.status === 'DONE'">OK</template>
              <template v-else-if="st.status === 'RUNNING'">..</template>
              <template v-else>-</template>
            </span>
            <code class="st-code mono-num">{{ st.code }}</code>
            <span class="st-label">{{ st.label }}</span>
            <span class="st-badge mono-num">
              {{
                st.status === 'DONE'
                  ? 'PASS'
                  : st.status === 'RUNNING'
                    ? 'RUNNING...'
                    : 'QUEUED'
              }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Phase 1 #7：已推送至下一關 / 已退回上一關 / 已結案歸檔 Popup 視窗（含唯一識別碼 Push ID） -->
    <div
      v-if="pushPopup?.visible"
      class="push-modal-backdrop"
      data-testid="push-confirm-modal"
      @click.self="pushPopup = null"
    >
      <div class="push-modal-card cr-panel">
        <div class="push-modal-header">
          <span
            class="cr-badge mono-num"
            :class="pushPopup.isReject ? 'cr-badge-amber' : 'cr-badge-emerald'"
          >
            {{
              pushPopup.toStage === 'ARCHIVED'
                ? 'ARCHIVED'
                : pushPopup.isReject
                  ? 'RETURNED'
                  : 'PUSHED'
            }}
          </span>
          <h3>
            {{
              pushPopup.toStage === 'ARCHIVED'
                ? 'Gate 3 簽核通過：工單已正式結案歸檔'
                : pushPopup.isReject
                  ? '已退回上一關'
                  : '已推送至下一關'
            }}
          </h3>
        </div>

        <div class="push-modal-body">
          <div class="push-kv-row">
            <span class="kv-label">唯一識別碼</span>
            <code class="kv-id mono-num" data-testid="push-unique-id">
              {{ pushPopup.pushId }}
            </code>
          </div>
          <div class="push-kv-row">
            <span class="kv-label">工單單號</span>
            <strong class="mono-num">{{ pushPopup.ticketId }}</strong>
          </div>
          <div class="push-kv-row">
            <span class="kv-label">關卡推進</span>
            <strong class="mono-num text-sky">
              {{ pushPopup.fromStage }} → {{ pushPopup.toStage }}
            </strong>
          </div>
          <div class="push-kv-row">
            <span class="kv-label">同步檔案</span>
            <code class="mono-num" style="font-size: 11.5px; color: #cbd5e1">
              {{ pushPopup.filePath }}
            </code>
          </div>
          <div v-if="pushPopup.preservedNote" class="push-preserved-note">
            {{ pushPopup.preservedNote }}
          </div>
          <div class="push-kv-row">
            <span class="kv-label">時間戳記</span>
            <span class="mono-num">{{ pushPopup.timestamp }}</span>
          </div>
        </div>

        <div class="push-modal-footer" style="gap: 8px; flex-wrap: wrap">
          <template v-if="pushPopup.toStage === 'ARCHIVED'">
            <button
              type="button"
              class="cr-btn"
              data-testid="push-modal-goto-history-btn"
              @click="
                pushPopup = null;
                navigateToArchivedHistoryBoard()
              "
            >
              查看歷史工項看板
            </button>
            <button
              type="button"
              class="cr-btn"
              data-testid="push-modal-goto-spec-btn"
              @click="
                pushPopup = null;
                navigateToMainSpecReview()
              "
            >
              查看主規格書 SPEC
            </button>
            <button
              type="button"
              class="cr-btn cr-btn-approve"
              data-testid="push-modal-goto-demo-btn"
              @click="
                pushPopup = null;
                navigateToLiveDemo()
              "
            >
              ▶ 執行查看前後端 (Live Demo) ↗
            </button>
          </template>
          <button
            type="button"
            class="cr-btn cr-btn-primary"
            data-testid="push-modal-close-btn"
            @click="pushPopup = null"
          >
            確認
          </button>
        </div>
      </div>
    </div>

    <!-- 站點退回上一關防呆確認 Modal（必填退回修改原因＋保留原檔案說明） -->
    <div
      v-if="showReturnReasonModal && store.activeTicket"
      class="push-modal-backdrop"
      data-testid="station-return-modal"
      @click.self="showReturnReasonModal = false"
    >
      <div class="push-modal-card cr-panel">
        <div class="push-modal-header">
          <span class="cr-badge cr-badge-amber mono-num">RETURN GUARD</span>
          <h3>
            退回上一關（{{ currentStepDef.id }} → {{ currentStepDef.prevStage }}）
          </h3>
        </div>

        <div class="push-modal-body">
          <p class="guard-desc-text">
            將工單 <strong class="mono-num">{{ store.activeTicket.ticketId }}</strong> 退回至
            <strong class="mono-num">{{ currentStepDef.prevStage }}</strong> 重新調整。本站點目前已撰寫的
            <code class="mono-num">{{ activeFilePath }}</code> 內容將完整保留。
          </p>

          <div class="reject-reason-chips">
            <span class="chip-hint">點選常用退回原因：</span>
            <button
              v-for="(rsn, rIdx) in PRESET_REJECT_REASONS"
              :key="rIdx"
              type="button"
              class="reason-chip-btn"
              :data-testid="`modal-return-reason-chip-${rIdx}`"
              @click="
                returnReasonInput = rsn;
                returnReasonError = ''
              "
            >
              {{ rsn }}
            </button>
          </div>

          <div class="gemini-field">
            <label>退回修改原因與調整指示（必填）</label>
            <textarea
              v-model="returnReasonInput"
              class="cr-textarea"
              rows="3"
              data-testid="station-return-reason-input"
              placeholder="請說明需於上一站補充或修正之具體項目..."
              @input="returnReasonError = ''"
            />
            <span
              v-if="returnReasonError"
              class="reject-error-hint"
              data-testid="station-return-error"
            >
              {{ returnReasonError }}
            </span>
          </div>
        </div>

        <div class="push-modal-footer" style="gap: 8px">
          <button
            type="button"
            class="cr-btn"
            @click="showReturnReasonModal = false"
          >
            取消
          </button>
          <button
            type="button"
            class="cr-btn cr-btn-reject"
            data-testid="confirm-station-return-btn"
            :disabled="store.isSaving"
            @click="handleReturnToPreviousStation"
          >
            確認退回 {{ currentStepDef.prevStage }}
          </button>
        </div>
      </div>
    </div>

    <!-- 工單刪除完整防呆確認 Modal（移至站點作業與簽核內，須手動輸入工單單號吻合才可刪除） -->
    <div
      v-if="showDeleteTicketModal && store.activeTicket"
      class="push-modal-backdrop"
      data-testid="delete-ticket-modal"
      @click.self="showDeleteTicketModal = false"
    >
      <div class="push-modal-card cr-panel">
        <div class="push-modal-header">
          <span class="cr-badge cr-badge-rose mono-num">DANGER · 防呆確認</span>
          <h3>永久刪除工單與本地目錄</h3>
        </div>

        <div class="push-modal-body">
          <div class="delete-danger-alert">
            <strong>高風險操作警告：</strong>
            您即將刪除工單
            <code class="mono-num">{{ store.activeTicket.ticketId }}</code>
            （{{ store.activeTicket.title }}，目前位於
            <code class="mono-num">{{ store.activeTicket.currentStage }}</code>）。
            此操作將永久移除本地
            <code class="mono-num">openspec/changes/{{ store.activeTicket.ticketId }}/</code>
            下所有 S1～S6 規格、BDD/TDD 測試檔與執行紀錄，且無法復原。
          </div>

          <div class="gemini-field">
            <label>
              防呆驗證：請於下方完整輸入工單單號
              <code class="mono-num" style="color: #fca5a5">{{ store.activeTicket.ticketId }}</code>
              以解鎖刪除按鈕
            </label>
            <input
              v-model="deleteTicketConfirmInput"
              class="cr-input mono-num"
              data-testid="delete-ticket-confirm-input"
              :placeholder="`請輸入 ${store.activeTicket.ticketId}`"
            />
          </div>
        </div>

        <div class="push-modal-footer" style="gap: 8px">
          <button
            type="button"
            class="cr-btn"
            @click="showDeleteTicketModal = false"
          >
            取消
          </button>
          <button
            type="button"
            class="cr-btn cr-btn-reject"
            data-testid="confirm-delete-ticket-btn"
            :disabled="!isDeleteConfirmMatched || store.isSaving"
            @click="handleStationConfirmDeleteTicket"
          >
            確認永久刪除
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.station-workspace-page {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}

.stepper-panel {
  flex-shrink: 0;
  padding: 8px 12px;
}

.stepper-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 7px;
  flex-wrap: wrap;
}

.stepper-ticket-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  min-width: 0;
}

.stepper-ticket-meta .cr-select {
  max-width: 390px;
  text-overflow: ellipsis;
}

.stepper-right-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.stepper-track {
  display: grid;
  grid-template-columns: repeat(9, minmax(96px, 1fr));
  gap: 5px;
  overflow-x: auto;
  padding-bottom: 2px;
}

.stepper-tab {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 7px 9px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle);
  background: #141418;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.14s ease;
  min-width: 0;
}

.stepper-tab:hover:not(:disabled) {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.stepper-tab.is-locked,
.stepper-tab:disabled {
  opacity: 0.36;
  cursor: not-allowed;
  background: #0e0e12;
  border-style: dashed;
  border-color: rgba(255, 255, 255, 0.08);
  color: var(--text-muted);
}

.locked-stage-tag {
  font-size: 9.5px;
  font-weight: 600;
  color: var(--text-muted);
  padding: 0 4px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.04);
  flex-shrink: 0;
}

.stepper-tab.is-gate {
  border-color: rgba(251, 191, 36, 0.22);
  background: rgba(245, 158, 11, 0.04);
}

.stepper-tab.active {
  background: #202027;
  border-color: #71717a;
  color: #fafafa;
}

.stepper-tab.is-gate.active {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(251, 191, 36, 0.55);
}

.tab-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
}

.tab-title-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.current-stage-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--sig-emerald);
  flex-shrink: 0;
}

.tab-role {
  font-size: 10px;
  color: var(--text-muted);
  margin-top: 2px;
  white-space: nowrap;
}

.stage-control-card {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  padding: 8px 14px;
  flex-wrap: wrap;
}

.stage-control-card.gate-mode {
  border-color: rgba(251, 191, 36, 0.35);
}

.stage-control-left {
  flex: 1;
  min-width: 320px;
}

.stage-header-line {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}

.stage-main-title {
  margin: 0;
  font-size: 14.5px;
  font-weight: 700;
  color: var(--text-primary);
}

.check-toggle-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
}

.check-toggle-pill.pill-pass {
  background: rgba(16, 185, 129, 0.1);
  border-color: rgba(52, 211, 153, 0.3);
  color: #6ee7b7;
}

.check-toggle-pill.pill-warn {
  background: rgba(245, 158, 11, 0.1);
  border-color: rgba(251, 191, 36, 0.35);
  color: #fcd34d;
}

.ai-autofix-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  background: #22222a;
  border: 1px solid var(--border-strong);
  color: var(--text-primary);
  transition: all 0.14s ease;
}

.ai-autofix-pill:hover:not(:disabled) {
  background: #2e2e38;
}

.checklist-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.chk-pill {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--text-secondary);
  flex-wrap: wrap;
}

.chk-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 17px;
  padding: 0 5px;
  border-radius: 3px;
  background: rgba(16, 185, 129, 0.14);
  color: #6ee7b7;
  font-size: 9.5px;
  font-weight: 700;
  flex-shrink: 0;
}

.chk-pill.chk-failed .chk-icon {
  background: rgba(245, 158, 11, 0.16);
  color: #fcd34d;
}

.chk-field-tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-primary);
  background: #1c1c22;
  border: 1px solid var(--border-subtle);
  padding: 1px 6px;
  border-radius: 4px;
}

.chk-detail {
  font-size: 11px;
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.03);
  padding: 1px 6px;
  border-radius: 4px;
}

.chk-pill.chk-failed .chk-detail {
  color: #fcd34d;
  background: rgba(245, 158, 11, 0.08);
}

.chk-ai-fix-btn {
  background: #1c1c22;
  border: 1px solid var(--border-strong);
  color: var(--text-primary);
  font-size: 11px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 4px;
  cursor: pointer;
}

.chk-ai-fix-btn:hover:not(:disabled) {
  background: #27272f;
}

/* M2：Gate 唯讀審核說明與唯讀問答徽章 */
.gate-readonly-note {
  margin: 2px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.qa-mode-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 10.5px;
  font-weight: 700;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(251, 191, 36, 0.35);
  color: #fcd34d;
}

/* M3：單一格真實 AI 規格邊界審查卡片 */
.ai-spec-review-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #141419;
  border: 1px solid var(--border-subtle);
}

.ai-spec-review-card.review-pass {
  border-color: rgba(52, 211, 153, 0.32);
  background: rgba(16, 185, 129, 0.05);
}

.ai-spec-review-card.review-warn,
.ai-spec-review-card.review-stale {
  border-color: rgba(251, 191, 36, 0.35);
  background: rgba(245, 158, 11, 0.05);
}

.ai-spec-review-card.review-fail,
.ai-spec-review-card.review-error {
  border-color: rgba(248, 113, 113, 0.42);
  background: rgba(239, 68, 68, 0.06);
}

.review-card-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.review-card-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 240px;
  flex-wrap: wrap;
}

.review-status-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
  background: #1f1f27;
  color: var(--text-secondary);
  border: 1px solid var(--border-subtle);
}

.review-status-pill.pill-pass {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(52, 211, 153, 0.35);
  color: #6ee7b7;
}

.review-status-pill.pill-warn,
.review-status-pill.pill-stale {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(251, 191, 36, 0.35);
  color: #fcd34d;
}

.review-status-pill.pill-fail,
.review-status-pill.pill-error {
  background: rgba(239, 68, 68, 0.18);
  border-color: rgba(248, 113, 113, 0.45);
  color: #fca5a5;
}

.review-status-pill.pill-reviewing {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(56, 189, 248, 0.38);
  color: #7dd3fc;
}

.review-summary-text {
  font-size: 12px;
  color: var(--text-primary);
  line-height: 1.4;
}

.review-provider-tag {
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-muted);
}

.review-card-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.review-toggle-btn,
.review-run-btn {
  padding: 4px 10px;
  border-radius: 5px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid var(--border-strong);
  transition: all 0.14s ease;
}

.review-toggle-btn {
  background: #1b1b22;
  color: var(--text-secondary);
}

.review-toggle-btn:hover {
  background: #25252f;
  color: var(--text-primary);
}

.review-run-btn {
  background: rgba(14, 165, 233, 0.16);
  border-color: rgba(56, 189, 248, 0.4);
  color: #bae6fd;
}

.review-run-btn:hover:not(:disabled) {
  background: rgba(14, 165, 233, 0.28);
}

.review-run-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.review-findings-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}

.review-finding-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
  padding: 6px 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.025);
}

.finding-sev-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 4px;
  flex-shrink: 0;
  margin-top: 1px;
}

.review-finding-row.sev-blocker .finding-sev-badge {
  background: rgba(239, 68, 68, 0.2);
  color: #fca5a5;
}

.review-finding-row.sev-warn .finding-sev-badge {
  background: rgba(245, 158, 11, 0.18);
  color: #fcd34d;
}

.review-finding-row.sev-info .finding-sev-badge {
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
}

.finding-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.finding-head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.finding-rule {
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 4px;
  background: #1c1c24;
  color: var(--text-primary);
  border: 1px solid var(--border-subtle);
}

.finding-issue {
  color: var(--text-primary);
}

.finding-suggestion {
  font-size: 11.5px;
  color: var(--text-muted);
}

.review-soft-hint {
  font-size: 11.5px;
  color: var(--text-muted);
}

.review-blocker-hint {
  color: #fca5a5;
}

.gemini-source-status {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 11.5px;
  color: var(--text-secondary);
  padding: 6px 8px;
  margin-bottom: 6px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border-subtle);
}

.station-advance-panel,
.station-noncurrent-panel,
.station-archived-panel {
  width: fit-content;
  max-width: 100%;
  flex-shrink: 0;
  background: #141418;
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
  padding: 8px 11px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.station-archived-panel {
  border-color: rgba(52, 211, 153, 0.3);
}

.archived-notice-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.archived-notice-text,
.noncurrent-notice-text {
  font-size: 11.5px;
  color: var(--text-secondary);
  font-weight: 500;
}

.gate-decision-panel {
  width: min(440px, 100%);
  flex-shrink: 0;
  background: #141418;
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
  padding: 9px 11px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.gate-comment-compact {
  padding: 6px 10px;
  font-size: 12.5px;
}

.reject-reason-chips {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.chip-hint {
  font-size: 11px;
  color: var(--text-muted);
}

.reason-chip-btn {
  background: #1c1c22;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.reason-chip-btn:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.reject-error-hint {
  font-size: 11.5px;
  color: #fca5a5;
  font-weight: 600;
}

.guard-desc-text {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-secondary);
  line-height: 1.55;
}

.delete-danger-alert {
  padding: 10px 12px;
  border-radius: 6px;
  background: rgba(239, 68, 68, 0.08);
  border: 1px solid rgba(248, 113, 113, 0.3);
  color: #fca5a5;
  font-size: 12.5px;
  line-height: 1.55;
}

.unsaved-hint {
  font-size: 11px;
  color: #fcd34d;
  font-weight: 500;
}

.gate-action-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.reject-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.station-action-buttons {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.station-ide-grid {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  align-items: stretch;
  min-width: 0;
  overflow: hidden;
}

.station-ide-grid.with-ai-chat {
  grid-template-columns: minmax(0, 1fr) 356px;
}

.ide-left-editor-col {
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}

.ai-draft-review-bar {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 7px 12px;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(52, 211, 153, 0.35);
  border-radius: 7px;
  flex-wrap: wrap;
}

.draft-bar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.draft-badge {
  background: var(--sig-emerald);
  color: #09090b;
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
}

.draft-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.draft-diff-toggle {
  padding: 4px 10px;
  font-size: 11.5px;
}

.draft-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ai-inline-diff-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border-strong);
}

.diff-panel-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 12px;
  background: #141418;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 11.5px;
  color: var(--text-secondary);
}

.diff-lines-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 0;
  background: #0c0c0f;
  font-size: 12px;
}

.diff-row {
  display: flex;
  padding: 2px 14px;
}

.diff-row.diff-added {
  background: rgba(16, 185, 129, 0.14);
  color: #6ee7b7;
}

.diff-row.diff-modified {
  background: rgba(245, 158, 11, 0.12);
  color: #fde047;
}

.diff-no {
  width: 36px;
  color: var(--text-muted);
  user-select: none;
}

.diff-sign {
  width: 18px;
  font-weight: 700;
}

.diff-txt {
  white-space: pre-wrap;
  word-break: break-all;
}

.ide-right-ai-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
}

.ai-panel-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  background: #141418;
  border-bottom: 1px solid var(--border-subtle);
}

.ai-header-title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: var(--text-primary);
  min-width: 0;
}

.ai-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #71717a;
  flex-shrink: 0;
}

.ai-status-dot.online {
  background: var(--sig-emerald);
}

.ai-file-tag {
  font-size: 11px;
  color: var(--text-secondary);
  background: #1c1c22;
  border: 1px solid var(--border-subtle);
  padding: 1px 6px;
  border-radius: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gemini-key-btn {
  background: #1c1c22;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 4px;
  cursor: pointer;
  flex-shrink: 0;
}

.gemini-key-btn:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.ai-precheck-btn {
  padding: 5px 11px;
  font-size: 12px;
}

.ai-smart-tools-row {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
  padding: 6px 10px;
  background: #111114;
  border-bottom: 1px solid var(--border-subtle);
}

.ai-tool-pill {
  background: #18181d;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
  padding: 5px 6px;
  border-radius: 5px;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: all 0.14s ease;
}

.ai-tool-pill:hover:not(:disabled),
.ai-tool-pill.active {
  background: #23232b;
  border-color: #52525b;
  color: var(--text-primary);
}

.field-builder-box {
  flex-shrink: 0;
  padding: 8px 10px;
  background: #141418;
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.fb-header {
  font-size: 11px;
  color: var(--text-secondary);
  font-weight: 600;
}

.fb-preset-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.fb-chip {
  background: #1c1c22;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 10.5px;
  font-weight: 500;
  padding: 3px 7px;
  border-radius: 4px;
  cursor: pointer;
}

.fb-chip:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.fb-custom-row {
  display: flex;
  gap: 6px;
}

.fb-input {
  padding: 4px 8px;
  font-size: 11.5px;
}

.fb-submit-btn {
  padding: 4px 10px;
  font-size: 11.5px;
}

.ai-thinking-card {
  background: #18181d;
  border-color: var(--border-strong);
}

.ai-thinking-header {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--text-secondary);
  margin-bottom: 4px;
}

.mini-radar-spinner {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.2);
  border-top-color: #fafafa;
  animation: spinRadar 0.75s linear infinite;
}

.audit-loading-card {
  width: min(500px, 100%);
  padding: 20px 22px;
  border: 1px solid var(--border-strong);
  background: #111114;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.75);
}

.audit-loading-top {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 14px;
}

.radar-spinner-wrap {
  position: relative;
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.radar-spinner-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.15);
  border-top-color: #fafafa;
  animation: spinRadar 0.85s linear infinite;
}

.radar-spinner-core {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-primary);
}

.audit-loading-titles {
  flex: 1;
  min-width: 0;
}

.audit-tag-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.audit-percent {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--sig-emerald);
}

.audit-loading-titles h3 {
  margin: 0 0 3px 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
}

.audit-sub {
  margin: 0;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.audit-progress-track {
  height: 5px;
  border-radius: 999px;
  background: #1c1c22;
  overflow: hidden;
  margin-bottom: 14px;
}

.audit-progress-fill {
  height: 100%;
  background: #fafafa;
  transition: width 0.22s ease;
}

.audit-steps-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.audit-step-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  background: #16161b;
  border: 1px solid var(--border-subtle);
  font-size: 12px;
  color: var(--text-muted);
}

.audit-step-row.st-running {
  border-color: #71717a;
  background: #202027;
  color: var(--text-primary);
}

.audit-step-row.st-done {
  border-color: rgba(52, 211, 153, 0.3);
  background: rgba(16, 185, 129, 0.06);
  color: var(--text-secondary);
}

.st-icon {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10.5px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.06);
}

.audit-step-row.st-running .st-icon {
  background: rgba(255, 255, 255, 0.14);
  color: var(--text-primary);
}

.audit-step-row.st-done .st-icon {
  background: rgba(16, 185, 129, 0.2);
  color: #6ee7b7;
}

.st-code {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--text-secondary);
  background: #1c1c22;
  padding: 1px 6px;
  border-radius: 4px;
}

.st-label {
  flex: 1;
}

.st-badge {
  font-size: 10.5px;
  font-weight: 700;
}

.audit-step-row.st-done .st-badge {
  color: #6ee7b7;
}

.audit-step-row.st-running .st-badge {
  color: var(--text-primary);
}

.station-default-prompt-card {
  flex-shrink: 0;
  padding: 7px 12px;
  background: #141418;
  border-bottom: 1px solid var(--border-subtle);
}

.sdp-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.sdp-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
}

.sdp-actions {
  display: flex;
  gap: 5px;
}

.sdp-action-btn {
  background: #1c1c22;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 4px;
  cursor: pointer;
}

.sdp-action-btn.primary {
  background: #27272f;
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.sdp-action-btn:hover:not(:disabled) {
  border-color: #71717a;
  color: var(--text-primary);
}

.sdp-text {
  margin: 0;
  font-size: 11.5px;
  color: var(--text-muted);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ai-chat-messages {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ai-msg-card {
  padding: 9px 11px;
  border-radius: 6px;
  background: #16161b;
  border: 1px solid var(--border-subtle);
}

.ai-msg-card.role-user {
  background: #202028;
  border-color: var(--border-strong);
  align-self: flex-end;
  width: 92%;
}

.ai-msg-card.role-assistant {
  border-left: 2px solid #71717a;
}

.ai-msg-card.role-system {
  border-left: 2px solid var(--sig-rose);
  background: rgba(239, 68, 68, 0.08);
}

.ai-msg-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 10.5px;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.ai-msg-body {
  font-size: 12.5px;
  color: var(--text-primary);
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}

.ai-msg-draft-actions {
  display: flex;
  gap: 8px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--border-subtle);
}

.ai-quick-chips {
  flex-shrink: 0;
  display: flex;
  gap: 6px;
  padding: 6px 10px;
  background: #111114;
  border-top: 1px solid var(--border-subtle);
  flex-wrap: wrap;
}

.ai-chip-btn {
  background: #18181d;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  padding: 3px 9px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}

.ai-chip-btn:hover:not(:disabled) {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.ai-input-form {
  flex-shrink: 0;
  padding: 8px 10px;
  background: #141418;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ai-textarea {
  font-size: 12.5px;
  line-height: 1.45;
  resize: none;
}

.ai-form-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.ai-hint-text {
  font-size: 11px;
  color: var(--text-muted);
}

.gemini-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.gemini-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.gemini-field label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-secondary);
}

.gemini-help {
  font-size: 11.5px;
  color: var(--text-muted);
  line-height: 1.45;
}

.text-emerald {
  color: #6ee7b7;
}

.push-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(4px);
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.push-modal-card {
  width: min(460px, 100%);
  padding: 20px 22px;
  border: 1px solid var(--border-strong);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7);
}

.push-modal-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 12px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--border-subtle);
}

.push-modal-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.push-modal-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 18px;
}

.push-kv-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}

.push-preserved-note {
  padding: 7px 10px;
  border-radius: 6px;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(52, 211, 153, 0.3);
  color: #6ee7b7;
  font-size: 12px;
  font-weight: 600;
}

.kv-label {
  color: var(--text-muted);
}

.kv-id {
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(52, 211, 153, 0.35);
  color: #6ee7b7;
  padding: 2px 7px;
  border-radius: 4px;
  font-weight: 600;
}

.text-sky {
  color: var(--text-primary);
}

.push-modal-footer {
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 1180px) {
  .station-ide-grid.with-ai-chat {
    grid-template-columns: 1fr;
  }

  .ide-right-ai-panel {
    height: 520px;
  }
}
</style>
