<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePipelineStore } from '@/stores/pipeline-store'
import INS02010View from '@/views/INS02010View.vue'
import POS02010View from '@/views/POS02010View.vue'
import INS01010View from '@/views/INS01010View.vue'

/**
 * 模組 8：業務系統展示與前後端實作檢視中心（FeatureDemoView.vue）
 *
 * 1. 讓使用者在管理平台內直接執行、操作已完成的業務功能（INS02010 保單條款智慧查詢與可理賠保單清單、POS02010 續期扣款授權、INS01010 保單聯絡變更）。
 * 2. 提供「互動畫面預覽 (Live UI)」、「前後端對照模式 (Split View)」、「前後端原始碼與測試檢視 (Code Inspector)」三種檢視模式。
 * 3. 可一鍵跳轉回該功能對應之 OpenSpec 主規格書或歷史歸檔工單（如 NEW-2026-003）。
 */
const store = usePipelineStore()
const route = useRoute()
const router = useRouter()

type FeatureId = 'INS02010' | 'POS02010' | 'INS01010'
type ViewMode = 'SPLIT' | 'LIVE_UI' | 'SOURCE_CODE'

interface SourceFileOption {
  label: string
  layer: string
  path: string
}

interface FeatureDemoConfig {
  id: FeatureId
  title: string
  ticketId: string
  domain: string
  tables: string[]
  summary: string
  endpoints: string[]
  files: SourceFileOption[]
}

const DEMO_FEATURES: FeatureDemoConfig[] = [
  {
    id: 'INS02010',
    title: 'INS02010 保單條款智慧查詢與可理賠保單清單',
    ticketId: 'NEW-2026-003',
    domain: 'POLICY_ADMIN (保單行政客服)',
    tables: ['DTPOL001', 'DTCLS001'],
    summary:
      'Tony 分支交付成果：支援依保單號碼與關鍵字查詢南山人壽真實保單條款摘錄，並依本次理賠情境（如「車禍」、「住院」、「手術」）自動篩選有效可理賠保單，落實要保人身分證遮罩與唯讀隔離。',
    endpoints: [
      'GET /api/v1/policies/{policyNo}/clauses?keyword={keyword}',
      'GET /api/v1/policies/claimable?claimRequest={claimRequest}',
    ],
    files: [
      {
        label: 'INS02010View.vue (前端畫面)',
        layer: 'FRONTEND_VIEW',
        path: 'frontend/src/views/INS02010View.vue',
      },
      {
        label: 'useINS02010.ts (前端 Composable)',
        layer: 'FRONTEND_COMPOSABLE',
        path: 'frontend/src/composables/useINS02010.ts',
      },
      {
        label: 'policy-clause.ts (TS 型別定義)',
        layer: 'FRONTEND_TYPES',
        path: 'frontend/src/types/policy-clause.ts',
      },
      {
        label: 'INS02010Controller.java (後端 API)',
        layer: 'CONTROLLER',
        path: 'backend/src/main/java/com/company/insurance/policy/controller/INS02010Controller.java',
      },
      {
        label: 'INS02010ServiceImpl.java (商業邏輯)',
        layer: 'SERVICE',
        path: 'backend/src/main/java/com/company/insurance/policy/service/impl/INS02010ServiceImpl.java',
      },
      {
        label: 'PolicyMasterConverter.java (個資遮罩與狀態轉換)',
        layer: 'CONVERTER',
        path: 'backend/src/main/java/com/company/insurance/policy/converter/PolicyMasterConverter.java',
      },
      {
        label: 'PolicyClauseConverter.java (條款 Entity 隔離轉換)',
        layer: 'CONVERTER',
        path: 'backend/src/main/java/com/company/insurance/policy/converter/PolicyClauseConverter.java',
      },
      {
        label: 'DTCLS001Mapper.xml (MyBatis 參數化 SQL)',
        layer: 'MAPPER',
        path: 'backend/src/main/resources/mapper/DTCLS001Mapper.xml',
      },
      {
        label: 'V20261115_01__create_dtcls001.sql (Flyway DDL)',
        layer: 'DDL_MIGRATION',
        path: 'backend/src/main/resources/db/migration/V20261115_01__create_dtcls001.sql',
      },
      {
        label: 'INS02010ServiceTest.java (20 項 JUnit 5 單元測試)',
        layer: 'UNIT_TEST',
        path: 'backend/src/test/java/com/company/insurance/policy/service/INS02010ServiceTest.java',
      },
      {
        label: 'INS02010.spec.ts (Playwright E2E 測試)',
        layer: 'E2E_TEST',
        path: 'frontend/tests/e2e/INS02010.spec.ts',
      },
    ],
  },
  {
    id: 'POS02010',
    title: 'POS02010 續期保費自動扣款帳號授權作業',
    ticketId: 'NEW-2026-001 / CR-2026-002',
    domain: 'POS_CHANGE (保全契約變更)',
    tables: ['DTPOL001', 'DTPAY003', 'DTAUD009'],
    summary:
      '支援線上查詢與變更保戶續期保費自動扣款銀行帳號與單筆限額，內建身分證與銀行帳號雙重遮罩、已解約保單攔截，以及單筆扣款限額 ≥ 10 萬元自動轉待主管覆核 (PENDING_REVIEW)。',
    endpoints: [
      'GET /api/v1/policies/{policyNo}/billing-auth',
      'PUT /api/v1/policies/{policyNo}/billing-auth',
    ],
    files: [
      {
        label: 'POS02010View.vue (前端畫面)',
        layer: 'FRONTEND_VIEW',
        path: 'frontend/src/views/POS02010View.vue',
      },
      {
        label: 'usePOS02010.ts (前端 Composable)',
        layer: 'FRONTEND_COMPOSABLE',
        path: 'frontend/src/composables/usePOS02010.ts',
      },
      {
        label: 'POS02010Controller.java (後端 API)',
        layer: 'CONTROLLER',
        path: 'backend/src/main/java/com/company/insurance/pos/controller/POS02010Controller.java',
      },
      {
        label: 'POS02010ServiceImpl.java (商業邏輯)',
        layer: 'SERVICE',
        path: 'backend/src/main/java/com/company/insurance/pos/service/impl/POS02010ServiceImpl.java',
      },
      {
        label: 'BillingAuthConverter.java (雙重個資遮罩)',
        layer: 'CONVERTER',
        path: 'backend/src/main/java/com/company/insurance/pos/converter/BillingAuthConverter.java',
      },
      {
        label: 'POS02010ServiceTest.java (JUnit 5 單元測試)',
        layer: 'UNIT_TEST',
        path: 'backend/src/test/java/com/company/insurance/pos/service/POS02010ServiceTest.java',
      },
    ],
  },
  {
    id: 'INS01010',
    title: 'INS01010 保單聯絡資料查詢與變更作業',
    ticketId: 'CR-2026-001',
    domain: 'POS_CHANGE (保全契約變更)',
    tables: ['DTPOL001', 'DTCUS002', 'DTAUD009'],
    summary:
      '提供經辦人員查詢與更新保戶聯絡手機與通訊地址，並在查詢停效 (LAPSED) 保單時自動顯示復效提醒橫幅，更新時同步寫入 DTAUD009 稽核紀錄。',
    endpoints: [
      'GET /api/v1/policies/{policyNo}/contact',
      'PUT /api/v1/policies/{policyNo}/contact',
    ],
    files: [
      {
        label: 'INS01010View.vue (前端畫面)',
        layer: 'FRONTEND_VIEW',
        path: 'frontend/src/views/INS01010View.vue',
      },
      {
        label: 'INS01010Controller.java (後端 API)',
        layer: 'CONTROLLER',
        path: 'backend/src/main/java/com/company/insurance/pos/controller/INS01010Controller.java',
      },
      {
        label: 'INS01010ServiceImpl.java (商業邏輯)',
        layer: 'SERVICE',
        path: 'backend/src/main/java/com/company/insurance/pos/service/impl/INS01010ServiceImpl.java',
      },
      {
        label: 'PolicyContactConverter.java (個資遮罩轉換)',
        layer: 'CONVERTER',
        path: 'backend/src/main/java/com/company/insurance/pos/converter/PolicyContactConverter.java',
      },
    ],
  },
]

const selectedFeatureId = ref<FeatureId>('INS02010')
const viewMode = ref<ViewMode>('SPLIT')
const selectedFilePath = ref(DEMO_FEATURES[0].files[0].path)
const sourceCodeContent = ref('')
const sourceSha256 = ref('')
const isLoadingSource = ref(false)

const activeFeature = computed(
  () => DEMO_FEATURES.find((f) => f.id === selectedFeatureId.value) || DEMO_FEATURES[0]
)

const activeFileMeta = computed(
  () =>
    activeFeature.value.files.find((f) => f.path === selectedFilePath.value) ||
    activeFeature.value.files[0]
)

async function loadSourceFile(path: string) {
  selectedFilePath.value = path
  isLoadingSource.value = true
  try {
    const file = await store.readFileFromDisk(path)
    sourceCodeContent.value = file.content
    sourceSha256.value = file.sha256.slice(0, 12)
  } catch (err) {
    sourceCodeContent.value = `// 無法載入檔案 ${path}: ${err instanceof Error ? err.message : String(err)}`
  } finally {
    isLoadingSource.value = false
  }
}

function selectFeature(id: FeatureId) {
  selectedFeatureId.value = id
  const cfg = DEMO_FEATURES.find((f) => f.id === id) || DEMO_FEATURES[0]
  void loadSourceFile(cfg.files[0].path)
}

function goToSpec() {
  router.push({
    path: '/system-specs',
    query: { spec: activeFeature.value.id },
  })
}

function goToTicketBoard() {
  const primaryTicket = activeFeature.value.ticketId.split('/')[0].trim()
  store.selectedTicketId = primaryTicket
  router.push({
    path: '/board',
    query: { ticket: primaryTicket },
  })
}

watch(
  () => route.query.feature,
  (qFeature) => {
    const upper = (qFeature as string | undefined)?.trim().toUpperCase() as FeatureId | undefined
    if (upper && DEMO_FEATURES.some((f) => f.id === upper)) {
      selectFeature(upper)
    }
  }
)

onMounted(() => {
  const qFeature = (route.query.feature as string | undefined)?.trim().toUpperCase() as
    | FeatureId
    | undefined
  if (qFeature && DEMO_FEATURES.some((f) => f.id === qFeature)) {
    selectFeature(qFeature)
  } else {
    void loadSourceFile(activeFeature.value.files[0].path)
  }
})
</script>

<template>
  <div class="demo-hub-page">
    <!-- 頂部功能切換與檢視模式控制列 -->
    <section class="demo-top-bar cr-panel">
      <div class="feature-tabs">
        <button
          v-for="feat in DEMO_FEATURES"
          :key="feat.id"
          type="button"
          class="feat-tab-btn"
          :class="{ active: selectedFeatureId === feat.id }"
          :data-testid="`demo-tab-${feat.id}`"
          @click="selectFeature(feat.id)"
        >
          <span class="cr-badge cr-badge-teal mono-num">{{ feat.id }}</span>
          <span>{{ feat.title.replace(`${feat.id} `, '') }}</span>
          <span
            v-if="feat.id === 'INS02010'"
            class="cr-badge cr-badge-emerald mono-num"
          >
            NEW-2026-003 完成項目
          </span>
        </button>
      </div>

      <div class="top-right-controls">
        <div class="mode-switch-group">
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'SPLIT' }"
            @click="viewMode = 'SPLIT'"
          >
            前後端雙欄對照
          </button>
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'LIVE_UI' }"
            @click="viewMode = 'LIVE_UI'"
          >
            全寬互動畫面 (Live UI)
          </button>
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'SOURCE_CODE' }"
            @click="viewMode = 'SOURCE_CODE'"
          >
            前後端原始碼與測試
          </button>
        </div>

        <button type="button" class="cr-btn" @click="goToSpec">
          查看主規格書 SPEC ↗
        </button>
        <button type="button" class="cr-btn" @click="goToTicketBoard">
          查看工單履歷 ({{ activeFeature.ticketId.split('/')[0].trim() }}) ↗
        </button>
      </div>
    </section>

    <!-- 功能架構與 API 摘要橫幅 -->
    <section class="feature-summary-bar cr-panel">
      <div class="summary-left">
        <div class="meta-line">
          <span class="cr-badge cr-badge-sky mono-num">{{ activeFeature.domain }}</span>
          <span
            v-for="tb in activeFeature.tables"
            :key="tb"
            class="cr-badge cr-badge-amber mono-num"
          >
            資料表 {{ tb }}
          </span>
          <span
            v-for="ep in activeFeature.endpoints"
            :key="ep"
            class="ep-pill mono-num"
          >
            {{ ep }}
          </span>
        </div>
        <p class="summary-desc">{{ activeFeature.summary }}</p>
      </div>
    </section>

    <!-- 主工作區：左側前端可執行畫面 ＋ 右側前後端程式碼檢視器 -->
    <div class="demo-workspace" :class="`mode-${viewMode.toLowerCase()}`">
      <!-- 左側：真實可執行前端業務畫面 -->
      <div
        v-if="viewMode === 'SPLIT' || viewMode === 'LIVE_UI'"
        class="live-ui-pane cr-panel"
        data-testid="demo-live-ui-pane"
      >
        <div class="pane-header">
          <div class="pane-title">
            <span class="live-dot" />
            <strong>前端互動執行環境 (Live Demo Runtime)</strong>
            <span class="mono-num pane-sub">
              元件：frontend/src/views/{{ activeFeature.id }}View.vue
            </span>
          </div>
          <span class="cr-badge cr-badge-emerald mono-num">API 已連線就緒</span>
        </div>

        <div class="live-component-viewport">
          <INS02010View v-if="selectedFeatureId === 'INS02010'" />
          <POS02010View v-else-if="selectedFeatureId === 'POS02010'" />
          <INS01010View v-else />
        </div>
      </div>

      <!-- 右側：前後端實作原始碼、MyBatis SQL、Flyway DDL 與單元測試檢視器 -->
      <div
        v-if="viewMode === 'SPLIT' || viewMode === 'SOURCE_CODE'"
        class="source-code-pane cr-panel"
        data-testid="demo-source-code-pane"
      >
        <div class="pane-header">
          <div class="pane-title">
            <strong>前後端實作與測試原始碼檢視 (Full-Stack Code Inspector)</strong>
          </div>
          <span v-if="sourceSha256" class="mono-num sha-tag">
            SHA-256: {{ sourceSha256 }}
          </span>
        </div>

        <!-- 檔案切換清單 -->
        <div class="file-selector-bar">
          <button
            v-for="file in activeFeature.files"
            :key="file.path"
            type="button"
            class="file-chip"
            :class="{ active: selectedFilePath === file.path }"
            @click="loadSourceFile(file.path)"
          >
            <span class="layer-tag mono-num">{{ file.layer }}</span>
            <span>{{ file.label }}</span>
          </button>
        </div>

        <div class="file-path-bar mono-num">
          <span>檔案路徑：{{ activeFileMeta.path }}</span>
          <span>分層：{{ activeFileMeta.layer }}</span>
        </div>

        <pre class="code-viewer mono-num"><code>{{ isLoadingSource ? '載入原始碼中...' : sourceCodeContent }}</code></pre>
      </div>
    </div>
  </div>
</template>

<style scoped>
.demo-hub-page {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  overflow: hidden;
}

.demo-top-bar {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  flex-wrap: wrap;
}

.feature-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.feat-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: #141418;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.14s ease;
}

.feat-tab-btn:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.feat-tab-btn.active {
  background: #23232b;
  border-color: #71717a;
  color: var(--text-primary);
}

.top-right-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.mode-switch-group {
  display: inline-flex;
  background: #0c0c0f;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 2px;
  gap: 2px;
}

.mode-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 11.5px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
}

.mode-btn.active {
  background: #22222a;
  color: var(--text-primary);
}

.feature-summary-bar {
  flex-shrink: 0;
  padding: 8px 12px;
}

.meta-line {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 5px;
}

.ep-pill {
  background: #16161d;
  border: 1px solid var(--border-subtle);
  color: #93c5fd;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
}

.summary-desc {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.45;
}

.demo-workspace {
  flex: 1;
  min-height: 0;
  display: grid;
  gap: 12px;
  overflow: hidden;
}

.demo-workspace.mode-split {
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
}

.demo-workspace.mode-live_ui,
.demo-workspace.mode-source_code {
  grid-template-columns: 1fr;
}

.live-ui-pane,
.source-code-pane {
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pane-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  border-bottom: 1px solid var(--border-subtle);
  background: #101014;
}

.pane-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--text-primary);
}

.pane-sub {
  font-size: 11px;
  color: var(--text-muted);
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.6);
}

.live-component-viewport {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
  background: #09090b;
}

.file-selector-bar {
  flex-shrink: 0;
  display: flex;
  gap: 6px;
  padding: 8px 10px;
  overflow-x: auto;
  border-bottom: 1px solid var(--border-subtle);
  background: #0d0d11;
}

.file-chip {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background: #16161d;
  color: var(--text-secondary);
  font-size: 11.5px;
  cursor: pointer;
}

.file-chip.active {
  background: #252530;
  border-color: #60a5fa;
  color: #fafafa;
}

.layer-tag {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
}

.file-path-bar {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  padding: 5px 12px;
  font-size: 11px;
  color: var(--text-muted);
  background: #121217;
  border-bottom: 1px solid var(--border-subtle);
}

.sha-tag {
  font-size: 11px;
  color: var(--text-muted);
}

.code-viewer {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 12px 14px;
  overflow: auto;
  background: #09090c;
  color: #e4e4e7;
  font-size: 12px;
  line-height: 1.55;
  tab-size: 2;
}

@media (max-width: 1100px) {
  .demo-workspace.mode-split {
    grid-template-columns: 1fr;
  }
}
</style>
