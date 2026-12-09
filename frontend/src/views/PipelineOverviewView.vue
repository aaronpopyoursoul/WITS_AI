<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { usePipelineStore } from '@/stores/pipeline-store'
import MarkdownRenderer from '@/components/common/MarkdownRenderer.vue'
import type { FlowDiagramNode } from '@/types/pipeline'

/**
 * 模組 1：系統流程圖總覽（首頁 PipelineOverviewView.vue）
 *
 * Phase 2 ~ Phase 4 精簡與 RWD 修正：
 * 1. 移除頂部 INTERACTIVE DRAW.IO CANVAS 等英文徽章與重複作業順序說明。
 * 2. 所有節點開啟提示統一改為「Open」。
 * 3. 第二層（輸入來源 A/B ＋ 六大標準作業站點 S1~S6）重構為響應式網格（輸入雙欄 ＋ 站點 3×2 網格），徹底解決 1440px 與行動裝置跑版。
 * 4. 精簡卡片內文與跨層虛線雜訊，提升 Demo 展示與日常閱讀清晰度。
 */
const store = usePipelineStore()
const router = useRouter()

const activeDiagramTab = ref<'PIPELINE_3_LAYER' | 'SDD_BDD_TDD_ARCH'>('PIPELINE_3_LAYER')
const selectedNode = ref<FlowDiagramNode | null>(null)
const isDrawerOpen = ref(false)
const activeDrawerMdPath = ref('')
const drawerMdContent = ref('')
const drawerSavedContent = ref('')
const drawerSha256 = ref('')
const isDrawerEditMode = ref(false)
const isLoadingMd = ref(false)

const currentTicketId = computed(() => store.selectedTicketId || 'CR-2026-002')

/** 第一層：專案開發規範與系統現況規格目錄節點 */
const layer1Nodes = computed<FlowDiagramNode[]>(() => [
  {
    id: 'base_rules',
    layer: 'LAYER_1_BASE',
    badge: '開發與測試規範',
    title: '編號對應與分層測試規範',
    subtitle: 'docs/開發與測試.md',
    role: '全體開發 / PM Aaron',
    bullets: [
      '需求單號 ↔ 功能代號 ↔ 資料表代號雙向追蹤',
      'Controller / Service 統一使用 DTO，由 Converter 轉換 Entity',
    ],
    outputs: ['開發與測試.md'],
    targetMdPath: 'docs/開發與測試.md',
    relatedMdPaths: [
      { label: '開發與測試總規範', path: 'docs/開發與測試.md' },
      { label: '00 編號與範圍規範', path: 'docs/rules/00-project-conventions.md' },
      { label: '01 後端 Java 分層規範', path: 'docs/rules/01-backend-java.md' },
      { label: '02 前端 Vue 3 規範', path: 'docs/rules/02-frontend-vue3.md' },
      { label: '03 測試作業規範', path: 'docs/rules/03-testing-workflow.md' },
    ],
    accentColor: 'sky',
  },
  {
    id: 'base_specs',
    layer: 'LAYER_1_BASE',
    badge: '系統現況規格書',
    title: '線上功能規格書 & 資料字典',
    subtitle: 'openspec/specs/',
    role: 'SA / SD / PM Aaron',
    bullets: [
      '存放線上功能規格 (spec.md) 與欄位對照表 (data-dictionary.md)',
      'S2 讀取現況分析差異；Gate 3 驗收後將變更合併回主規格',
    ],
    outputs: ['spec.md / data-dictionary.md'],
    targetMdPath: 'openspec/specs/INS02010-policy-clause/spec.md',
    relatedMdPaths: [
      { label: 'INS02010 保單條款與可理賠清單規格', path: 'openspec/specs/INS02010-policy-clause/spec.md' },
      { label: 'POS02010 續期扣款規格', path: 'openspec/specs/POS02010-billing-auth/spec.md' },
      { label: 'INS01010 保單聯絡規格', path: 'openspec/specs/INS01010-policy-contact/spec.md' },
      { label: '資料字典 (data-dictionary.md)', path: 'openspec/specs/data-dictionary.md' },
    ],
    accentColor: 'teal',
  },
  {
    id: 'base_logs',
    layer: 'LAYER_1_BASE',
    badge: '執行紀錄與統計',
    title: '站點耗時紀錄 & I/O 規格',
    subtitle: 'logs/pipeline-events.jsonl',
    role: 'PM Aaron / QA',
    bullets: [
      '記錄各站點與 Gate 簽核時間、退件次數與合規檢查結果',
      '定義 S1~S6 標準輸入輸出與防篡改攔截規則',
    ],
    outputs: ['SKILL-IO-SPEC.md'],
    targetMdPath: 'docs/SKILL-IO-SPEC.md',
    relatedMdPaths: [
      { label: '各站點 I/O 規格書', path: 'docs/SKILL-IO-SPEC.md' },
      { label: '流水線操作說明書', path: 'docs/USER-GUIDE.md' },
    ],
    accentColor: 'indigo',
  },
])

/** 第二層上方：輸入來源節點 (A / B) */
const intakeNodes = computed<FlowDiagramNode[]>(() => [
  {
    id: 'in_new',
    layer: 'LAYER_2_STATIONS',
    badge: '輸入來源 A｜NEW_FEATURE',
    title: '新增功能單 / 舊系統轉入',
    subtitle: 'NEW-2026-xxx',
    role: 'PM Aaron / 業務單位',
    bullets: [
      '舊系統綠幕或客戶訪談原話轉入，自動對齊資料字典建立工單',
    ],
    outputs: ['proposal.md / spec-delta.md'],
    targetMdPath: 'openspec/changes/archive/NEW-2026-003/proposal.md',
    relatedMdPaths: [
      { label: 'NEW-2026-003 (INS02010) 需求書', path: 'openspec/changes/archive/NEW-2026-003/proposal.md' },
      { label: 'NEW-2026-003 (INS02010) 工單履歷', path: 'openspec/changes/archive/NEW-2026-003/ticket-record.md' },
      { label: 'NEW-2026-001 原始輸入', path: 'openspec/changes/archive/NEW-2026-001/source-a-raw-input.md' },
    ],
    accentColor: 'emerald',
  },
  {
    id: 'in_cr',
    layer: 'LAYER_2_STATIONS',
    badge: '輸入來源 B｜CHANGE_REQUEST',
    title: '既有功能需求變更單',
    subtitle: 'CR-2026-xxx',
    role: 'PM Aaron / 保全科',
    bullets: [
      '既有功能規則或欄位調整，嚴格控管修改範圍與資料表結構穩定',
    ],
    outputs: ['ticket-record.md'],
    targetMdPath: `openspec/changes/${currentTicketId.value}/ticket-record.md`,
    relatedMdPaths: [
      { label: `${currentTicketId.value} 工單履歷`, path: `openspec/changes/${currentTicketId.value}/ticket-record.md` },
      { label: 'CR-2026-002 原始輸入', path: 'openspec/changes/CR-2026-002/source-a-raw-input.md' },
    ],
    accentColor: 'amber',
  },
])

/** 第二層主體：六大標準作業站點節點 (S1 ~ S6) */
const stationNodes = computed<FlowDiagramNode[]>(() => {
  const tid = currentTicketId.value
  const baseDir = store.activeTicket?.baseDir || `openspec/changes/${tid}`
  return [
    {
      id: 's1',
      stageId: 'S1',
      layer: 'LAYER_2_STATIONS',
      badge: '站點 1 (S1)',
      title: 'SDD 需求整理與範圍確認',
      subtitle: 'proposal.md',
      role: 'PM Aaron / SA',
      bullets: [
        '對照資料字典統一業務名詞',
        '界定本次處理範圍 (In Scope) 與排除範圍',
      ],
      outputs: ['proposal.md'],
      targetMdPath: `${baseDir}/proposal.md`,
      relatedMdPaths: [
        { label: `${tid} 站點 1 產出 (proposal.md)`, path: `${baseDir}/proposal.md` },
        { label: '站點 1 規範 (SKILL.md)', path: 'skills/s1-requirement-proposal/SKILL.md' },
      ],
      accentColor: 'sky',
    },
    {
      id: 's2',
      stageId: 'S2',
      layer: 'LAYER_2_STATIONS',
      badge: '站點 2 (S2)',
      title: 'SDD 影響分析與規格設計',
      subtitle: 'spec-delta.md',
      role: 'SA / SD',
      bullets: [
        '盤點允許修改檔案清單 (allowedFiles)',
        '定義 DTO 欄位、商業規則 (BR-*) 與遮罩邏輯',
      ],
      outputs: ['spec-delta.md'],
      targetMdPath: `${baseDir}/spec-delta.md`,
      relatedMdPaths: [
        { label: `${tid} 站點 2 產出 (spec-delta.md)`, path: `${baseDir}/spec-delta.md` },
        { label: '站點 2 規範 (SKILL.md)', path: 'skills/s2-sdd-impact-and-spec/SKILL.md' },
      ],
      accentColor: 'sky',
    },
    {
      id: 's3',
      stageId: 'S3',
      layer: 'LAYER_2_STATIONS',
      badge: '站點 3 (S3)',
      title: 'BDD 驗收測試情境產出',
      subtitle: 'bdd-scenarios.md',
      role: 'QA / SA',
      bullets: [
        '將簽核規格轉為 Gherkin 繁體中文測試情境',
        '涵蓋正常、邊界、權限與 data-testid 定位',
      ],
      outputs: ['bdd-scenarios.md'],
      targetMdPath: `${baseDir}/bdd/bdd-scenarios.md`,
      relatedMdPaths: [
        { label: `${tid} 站點 3 產出 (bdd-scenarios.md)`, path: `${baseDir}/bdd/bdd-scenarios.md` },
        { label: '站點 3 規範 (SKILL.md)', path: 'skills/s3-bdd-acceptance-scenarios/SKILL.md' },
      ],
      accentColor: 'violet',
    },
    {
      id: 's4',
      stageId: 'S4',
      layer: 'LAYER_2_STATIONS',
      badge: '站點 4 (S4)',
      title: 'TDD 程式骨架與測試鎖定',
      subtitle: 'tdd-skeleton.md',
      role: 'PG',
      bullets: [
        '建立分層空殼與 JUnit 5 紅燈單元測試',
        '執行 lock-tests 鎖定 SHA-256 防止篡改',
      ],
      outputs: ['tdd-skeleton.md'],
      targetMdPath: `${baseDir}/tdd/tdd-skeleton.md`,
      relatedMdPaths: [
        { label: `${tid} 站點 4 產出 (tdd-skeleton.md)`, path: `${baseDir}/tdd/tdd-skeleton.md` },
        { label: '站點 4 規範 (SKILL.md)', path: 'skills/s4-tdd-skeleton-and-tests/SKILL.md' },
      ],
      accentColor: 'rose',
    },
    {
      id: 's5',
      stageId: 'S5',
      layer: 'LAYER_2_STATIONS',
      badge: '站點 5 (S5)',
      title: 'TDD 商業邏輯實作與綠燈',
      subtitle: 'test-plan.md',
      role: 'PG',
      bullets: [
        '保持測試檔不變，完成 Converter 與 Service 實作',
        '通過 verify-lock 與 verify-layers 合規檢查',
      ],
      outputs: ['test-plan.md'],
      targetMdPath: `${baseDir}/tdd/test-plan.md`,
      relatedMdPaths: [
        { label: `${tid} 站點 5 產出 (test-plan.md)`, path: `${baseDir}/tdd/test-plan.md` },
        { label: '站點 5 規範 (SKILL.md)', path: 'skills/s5-tdd-implementation/SKILL.md' },
      ],
      accentColor: 'emerald',
    },
    {
      id: 's6',
      stageId: 'S6',
      layer: 'LAYER_2_STATIONS',
      badge: '站點 6 (S6)',
      title: '程式碼審查與驗收歸檔',
      subtitle: 'review-report.md',
      role: 'Tech Lead / QA',
      bullets: [
        '核對規格、測試情境與程式碼差異產出審查報告',
        'UAT 驗收通過後合併更新主規格書',
      ],
      outputs: ['review-report.md'],
      targetMdPath: `${baseDir}/review-report.md`,
      relatedMdPaths: [
        { label: `${tid} 站點 6 產出 (review-report.md)`, path: `${baseDir}/review-report.md` },
        { label: '站點 6 規範 (SKILL.md)', path: 'skills/s6-code-review-and-release/SKILL.md' },
      ],
      accentColor: 'teal',
    },
  ]
})

/** 第三層：關鍵人工確認與簽核關卡 (Gate 1 ~ Gate 3) */
const gateNodes = computed<FlowDiagramNode[]>(() => {
  const tid = currentTicketId.value
  const baseDir = store.activeTicket?.baseDir || `openspec/changes/${tid}`
  return [
    {
      id: 'g1',
      stageId: 'GATE_1',
      layer: 'LAYER_3_GATES',
      badge: 'GATE 1｜規格簽核',
      title: '規格與影響範圍確認',
      subtitle: 'S2 → S3 關卡',
      role: 'PM Aaron',
      bullets: [
        '確認允許修改檔案清單與商業規則清楚無誤',
        '簽核通過推進 S3；退回則返回 S2 重新調整',
      ],
      outputs: ['spec-delta.md'],
      targetMdPath: `${baseDir}/spec-delta.md`,
      relatedMdPaths: [
        { label: `${tid} Gate 1 審閱標的 (spec-delta.md)`, path: `${baseDir}/spec-delta.md` },
        { label: `${tid} 簽核履歷 (ticket-record.md)`, path: `${baseDir}/ticket-record.md` },
      ],
      accentColor: 'amber',
    },
    {
      id: 'g2',
      stageId: 'GATE_2',
      layer: 'LAYER_3_GATES',
      badge: 'GATE 2｜審查簽核',
      title: '程式碼審查與合併確認',
      subtitle: 'S6 → UAT 關卡',
      role: 'PM Aaron',
      bullets: [
        '審閱 review-report.md 確認零 [BLOCKER] 問題',
        '確認遵守 DTO/Entity 分層隔離、個資遮罩與測試鎖定',
      ],
      outputs: ['review-report.md'],
      targetMdPath: `${baseDir}/review-report.md`,
      relatedMdPaths: [
        { label: `${tid} Gate 2 審閱標的 (review-report.md)`, path: `${baseDir}/review-report.md` },
        { label: `${tid} 簽核履歷 (ticket-record.md)`, path: `${baseDir}/ticket-record.md` },
      ],
      accentColor: 'amber',
    },
    {
      id: 'g3',
      stageId: 'GATE_3',
      layer: 'LAYER_3_GATES',
      badge: 'GATE 3｜UAT 簽核',
      title: 'UAT 驗收與規格歸檔確認',
      subtitle: 'Gate 2 → 結案歸檔',
      role: 'PM Aaron',
      bullets: [
        '依據測試報告完成最終驗收，將變更合併更新回主規格書',
      ],
      outputs: ['ticket-record.md'],
      targetMdPath: `${baseDir}/ticket-record.md`,
      relatedMdPaths: [
        { label: `${tid} 簽核履歷 (ticket-record.md)`, path: `${baseDir}/ticket-record.md` },
        { label: 'INS02010 主規格書', path: 'openspec/specs/INS02010-policy-clause/spec.md' },
        { label: 'POS02010 主規格書', path: 'openspec/specs/POS02010-billing-auth/spec.md' },
      ],
      accentColor: 'emerald',
    },
  ]
})

async function openNodeDrawer(node: FlowDiagramNode) {
  // 工單尚未推進到達之站點/關卡，禁止點選提前預覽其產出內容
  if (node.stageId && getOverviewStageStatus(node.stageId) === 'WAITING') {
    return
  }
  selectedNode.value = node
  isDrawerOpen.value = true
  isDrawerEditMode.value = false
  await loadDrawerMarkdown(node.targetMdPath)
}

async function loadDrawerMarkdown(relPath: string) {
  activeDrawerMdPath.value = relPath
  isLoadingMd.value = true
  try {
    const file = await store.readFileFromDisk(relPath)
    drawerMdContent.value = file.content
    drawerSavedContent.value = file.content
    drawerSha256.value = file.sha256
  } catch (err) {
    drawerMdContent.value = `# 無法讀取檔案\n\n路徑：\`${relPath}\`\n原因：${err instanceof Error ? err.message : String(err)}`
    drawerSavedContent.value = drawerMdContent.value
  } finally {
    isLoadingMd.value = false
  }
}

/** 已結案歸檔檔案受稽核保護，抽屜僅供唯讀預覽 */
const isDrawerReadonly = computed(
  () =>
    activeDrawerMdPath.value.startsWith('openspec/changes/archive/') ||
    store.activeTicket?.currentStage === 'ARCHIVED'
)

async function saveDrawerMarkdown() {
  if (!activeDrawerMdPath.value || isDrawerReadonly.value) return
  const saved = await store.writeFileToDisk(
    activeDrawerMdPath.value,
    drawerMdContent.value,
    `已更新 ${activeDrawerMdPath.value}`
  )
  drawerSavedContent.value = saved.content
  drawerSha256.value = saved.sha256
  isDrawerEditMode.value = false
}

const STAGE_SEQUENCE = [
  'S1',
  'S2',
  'GATE_1',
  'S3',
  'S4',
  'S5',
  'S6',
  'GATE_2',
  'GATE_3',
  'ARCHIVED',
]

function getOverviewStageStatus(stageId?: string): 'DONE' | 'ACTIVE' | 'WAITING' {
  if (!stageId || !store.activeTicket) return 'WAITING'
  const cur = store.activeTicket.currentStage
  if (cur === 'ARCHIVED') return 'DONE'
  const curIdx = STAGE_SEQUENCE.indexOf(cur)
  const targetIdx = STAGE_SEQUENCE.indexOf(stageId)
  if (targetIdx < curIdx) return 'DONE'
  if (targetIdx === curIdx) return 'ACTIVE'
  return 'WAITING'
}

function goToStationOrGate(node: FlowDiagramNode) {
  isDrawerOpen.value = false
  if (node.stageId) {
    router.push({ path: '/stations', query: { stage: node.stageId } })
  } else if (node.id === 'base_rules') {
    router.push('/dev-test-rules')
  } else if (node.id === 'base_specs') {
    router.push('/system-specs')
  } else {
    router.push('/analytics')
  }
}

watch(currentTicketId, () => {
  if (isDrawerOpen.value && selectedNode.value) {
    const allNodes = [
      ...layer1Nodes.value,
      ...intakeNodes.value,
      ...stationNodes.value,
      ...gateNodes.value,
    ]
    const updated = allNodes.find((n) => n.id === selectedNode.value?.id)
    if (updated) {
      if (updated.stageId && getOverviewStageStatus(updated.stageId) === 'WAITING') {
        isDrawerOpen.value = false
        selectedNode.value = null
        return
      }
      selectedNode.value = updated
      loadDrawerMarkdown(updated.targetMdPath)
    }
  }
})
</script>

<template>
  <div class="overview-page">
    <!-- 頂部控制橫幅（Phase 2：移除 INTERACTIVE DRAW.IO CANVAS 徽章與作業順序長文） -->
    <section class="diagram-hero cr-panel">
      <h2 class="hero-title">
        軟體開發與需求變更交付流水線作業總覽（OpenSpec × SDD → BDD → TDD）
      </h2>

      <div class="diagram-switcher">
        <button
          type="button"
          class="cr-btn"
          :class="{ 'cr-btn-primary': activeDiagramTab === 'PIPELINE_3_LAYER' }"
          data-testid="tab-diagram-pipeline"
          @click="activeDiagramTab = 'PIPELINE_3_LAYER'"
        >
          三層交付流水線總覽圖
        </button>
        <button
          type="button"
          class="cr-btn"
          :class="{ 'cr-btn-primary': activeDiagramTab === 'SDD_BDD_TDD_ARCH' }"
          data-testid="tab-diagram-architecture"
          @click="activeDiagramTab = 'SDD_BDD_TDD_ARCH'"
        >
          SDD → BDD → TDD 分層結構圖
        </button>
      </div>
    </section>

    <!-- 圖表 A：三層交付流水線總覽圖 -->
    <div v-if="activeDiagramTab === 'PIPELINE_3_LAYER'" class="layers-stack">
      <!-- 第一層：專案開發規範與系統現況規格目錄 -->
      <section class="swimlane lane-base">
        <div class="swimlane-header">
          <h3>第一層：專案開發規範與系統現況規格目錄</h3>
        </div>

        <div class="layer1-grid">
          <article
            v-for="node in layer1Nodes"
            :key="node.id"
            class="diagram-node"
            :class="[`accent-${node.accentColor}`, { selected: selectedNode?.id === node.id }]"
            :data-testid="`flow-node-${node.id}`"
            @click="openNodeDrawer(node)"
          >
            <div class="node-top">
              <span class="cr-badge" :class="`cr-badge-${node.accentColor}`">
                {{ node.badge }}
              </span>
              <span class="node-click-hint mono-num">Open</span>
            </div>
            <h4 class="node-title">{{ node.title }}</h4>
            <ul class="node-bullets">
              <li v-for="(b, idx) in node.bullets" :key="idx">{{ b }}</li>
            </ul>
            <div class="node-footer">
              <span class="node-role">{{ node.role }}</span>
              <code class="node-file mono-num">{{ node.outputs[0] }}</code>
            </div>
          </article>
        </div>
      </section>

      <!-- 第二層：六大標準作業站點（修正跑版：上方雙欄輸入來源 ＋ 下方 3×2 站點網格） -->
      <section class="swimlane lane-stations">
        <div class="swimlane-header">
          <h3>
            第二層：六大標準作業站點（<code class="mono-num">openspec/changes/{{ currentTicketId }}/</code>）
          </h3>
          <span class="cr-badge cr-badge-sky mono-num">
            目前關卡：{{ store.activeTicket?.currentStage }}
          </span>
        </div>

        <!-- 輸入來源 A / B 雙欄列 -->
        <div class="intake-grid">
          <article
            v-for="inNode in intakeNodes"
            :key="inNode.id"
            class="diagram-node intake-card"
            :class="[`accent-${inNode.accentColor}`, { selected: selectedNode?.id === inNode.id }]"
            :data-testid="`flow-node-${inNode.id}`"
            @click="openNodeDrawer(inNode)"
          >
            <div class="node-top">
              <span class="cr-badge" :class="`cr-badge-${inNode.accentColor}`">
                {{ inNode.badge }}
              </span>
              <span class="node-click-hint mono-num">Open</span>
            </div>
            <div class="intake-body">
              <h4 class="node-title">{{ inNode.title }}</h4>
              <p class="intake-desc">{{ inNode.bullets[0] }}</p>
            </div>
          </article>
        </div>

        <!-- S1 ~ S6 六大站點 3×2 響應式網格 -->
        <div class="stations-grid">
          <article
            v-for="(stNode, idx) in stationNodes"
            :key="stNode.id"
            class="diagram-node station-card"
            :class="[
              `accent-${stNode.accentColor}`,
              {
                selected: selectedNode?.id === stNode.id,
                'pulse-active': store.activeTicket?.currentStage === stNode.stageId,
                'node-locked': getOverviewStageStatus(stNode.stageId) === 'WAITING',
              },
            ]"
            :title="
              getOverviewStageStatus(stNode.stageId) === 'WAITING'
                ? '工單尚未推進至此站點，無法提前預覽內容'
                : undefined
            "
            :data-testid="`flow-node-${stNode.id}`"
            @click="openNodeDrawer(stNode)"
          >
            <div class="node-top">
              <div class="station-badge-group">
                <span class="station-index mono-num">0{{ idx + 1 }}</span>
                <span class="cr-badge" :class="`cr-badge-${stNode.accentColor}`">
                  {{ stNode.badge }}
                </span>
                <span
                  v-if="getOverviewStageStatus(stNode.stageId) === 'ACTIVE'"
                  class="cr-badge cr-badge-amber"
                >
                  作業中
                </span>
                <span
                  v-else-if="getOverviewStageStatus(stNode.stageId) === 'DONE'"
                  class="cr-badge cr-badge-emerald"
                >
                  已過站
                </span>
              </div>
              <span class="node-click-hint mono-num">
                {{ getOverviewStageStatus(stNode.stageId) === 'WAITING' ? '未到達' : 'Open' }}
              </span>
            </div>

            <h4 class="node-title">{{ stNode.title }}</h4>

            <ul class="node-bullets">
              <li v-for="(b, bIdx) in stNode.bullets" :key="bIdx">{{ b }}</li>
            </ul>

            <div class="node-footer">
              <span class="node-role">{{ stNode.role }}</span>
              <code class="node-file mono-num">{{ stNode.outputs[0] }}</code>
            </div>
          </article>
        </div>
      </section>

      <!-- 第三層：關鍵人工確認與簽核關卡 (Gate 1 ~ Gate 3) -->
      <section class="swimlane lane-gates">
        <div class="swimlane-header">
          <h3>第三層：關鍵人工確認與簽核關卡（Gate 1 ～ Gate 3）</h3>
        </div>

        <div class="gates-grid">
          <article
            v-for="gNode in gateNodes"
            :key="gNode.id"
            class="diagram-node gate-card"
            :class="[
              `accent-${gNode.accentColor}`,
              {
                selected: selectedNode?.id === gNode.id,
                'pulse-gate': store.activeTicket?.currentStage === gNode.stageId,
                'node-locked': getOverviewStageStatus(gNode.stageId) === 'WAITING',
              },
            ]"
            :title="
              getOverviewStageStatus(gNode.stageId) === 'WAITING'
                ? '工單尚未推進至此簽核關卡，無法提前預覽內容'
                : undefined
            "
            :data-testid="`flow-node-${gNode.id}`"
            @click="openNodeDrawer(gNode)"
          >
            <div class="node-top">
              <span class="cr-badge" :class="`cr-badge-${gNode.accentColor}`">
                {{ gNode.badge }}
              </span>
              <span
                v-if="store.activeTicket?.currentStage === gNode.stageId"
                class="cr-badge cr-badge-rose"
              >
                待簽核
              </span>
              <span v-else class="node-click-hint mono-num">
                {{ getOverviewStageStatus(gNode.stageId) === 'WAITING' ? '未到達' : 'Open' }}
              </span>
            </div>
            <h4 class="node-title">{{ gNode.title }}</h4>
            <ul class="node-bullets">
              <li v-for="(b, idx) in gNode.bullets" :key="idx">{{ b }}</li>
            </ul>
            <div class="node-footer">
              <span class="node-role">簽核：{{ gNode.role }}</span>
              <button
                type="button"
                class="cr-btn cr-btn-amber"
                style="padding: 4px 10px; font-size: 11.5px"
                @click.stop="goToStationOrGate(gNode)"
              >
                前往簽核
              </button>
            </div>
          </article>
        </div>
      </section>
    </div>

    <!-- 圖表 B：SDD → BDD → TDD 作業推進順序與系統分層結構說明圖 -->
    <div v-else class="arch-diagram-grid">
      <section class="swimlane">
        <div class="swimlane-header">
          <h3>SDD → BDD → TDD 三階段作業推進順序</h3>
        </div>

        <div class="arch-stages-stack">
          <div
            class="diagram-node accent-sky"
            @click="openNodeDrawer(stationNodes[1])"
          >
            <div class="node-top">
              <span class="cr-badge cr-badge-sky">第 1 階段｜SDD 規格驅動開發</span>
              <span class="node-click-hint mono-num">Open</span>
            </div>
            <h4 class="node-title">確認修改範圍、API 欄位與商業規則 (S1 → S2 → Gate 1)</h4>
            <p class="node-sub">
              動手寫程式前，先盤點 <code>allowedFiles</code> 並經 PM Aaron 於 Gate 1 簽核定案。
            </p>
          </div>

          <div
            class="diagram-node accent-violet"
            @click="openNodeDrawer(stationNodes[2])"
          >
            <div class="node-top">
              <span class="cr-badge cr-badge-violet">第 2 階段｜BDD 行為驅動開發</span>
              <span class="node-click-hint mono-num">Open</span>
            </div>
            <h4 class="node-title">將規格驗收條件轉為可執行的 Gherkin 測試情境 (S3)</h4>
            <p class="node-sub">
              英文 Gherkin 關鍵字 + 繁體中文步驟，一併納入 <code>test-lock.json</code> 鎖定。
            </p>
          </div>

          <div
            class="diagram-node accent-rose"
            @click="openNodeDrawer(stationNodes[3])"
          >
            <div class="node-top">
              <span class="cr-badge cr-badge-rose">第 3 階段｜TDD 測試驅動開發 (S4 → S5)</span>
              <span class="node-click-hint mono-num">Open</span>
            </div>
            <div class="tdd-three-steps">
              <div class="tdd-step-box">
                <strong class="text-rose">1. 建立紅燈測試</strong>
                <p>建立空殼與單元測試，執行 <code>lock-tests</code> 鎖定。</p>
              </div>
              <div class="tdd-step-box">
                <strong class="text-emerald">2. 實作商業邏輯</strong>
                <p>不改測試檔，實作 Converter 遮罩與 Service 規則至綠燈。</p>
              </div>
              <div class="tdd-step-box">
                <strong class="text-sky">3. 合規檢查</strong>
                <p>通過 <code>verify-lock</code> 與 <code>verify-layers</code> 後送審。</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="swimlane">
        <div class="swimlane-header">
          <h3>後端與前端程式分層及編號對應結構</h3>
        </div>

        <div class="arch-stages-stack">
          <div
            class="diagram-node accent-sky"
            @click="openNodeDrawer(layer1Nodes[0])"
          >
            <div class="node-top">
              <span class="cr-badge cr-badge-sky">功能代號命名層 (FeatureID)</span>
              <span class="node-click-hint mono-num">Open</span>
            </div>
            <h4 class="node-title mono-num">
              POS02010View.vue ↔ POS02010Controller ↔ POS02010Service
            </h4>
            <p class="node-sub">
              參數與回傳值統一使用業務 DTO，嚴禁直接傳遞或 import Entity。
            </p>
          </div>

          <div
            class="diagram-node accent-amber"
            @click="openNodeDrawer(layer1Nodes[1])"
          >
            <div class="node-top">
              <span class="cr-badge cr-badge-amber">資料轉換層 (Converter & DTO)</span>
              <span class="node-click-hint mono-num">Open</span>
            </div>
            <h4 class="node-title mono-num">
              BillingAuthConverter + BillingAuthReqDto / RespDto
            </h4>
            <p class="node-sub">
              集中處理欄位轉換、狀態碼對應與身分證/銀行帳號雙重個資遮罩。
            </p>
          </div>

          <div
            class="diagram-node accent-teal"
            @click="openNodeDrawer(layer1Nodes[1])"
          >
            <div class="node-top">
              <span class="cr-badge cr-badge-teal">資料表代號命名層 (TableID)</span>
              <span class="node-click-hint mono-num">Open</span>
            </div>
            <h4 class="node-title mono-num">
              DTPOL001Mapper / DTPAY003Entity / DTAUD009Entity
            </h4>
            <p class="node-sub">
              MyBatis SQL 強制使用預編譯參數，既有資料表結構穩定不隨意異動。
            </p>
          </div>
        </div>
      </section>
    </div>

    <!-- 點擊流程圖節點展開之右側 .md 規格抽屜 (Drawer) -->
    <transition name="drawer-fade">
      <div
        v-if="isDrawerOpen"
        class="drawer-backdrop"
        @click="isDrawerOpen = false"
      />
    </transition>

    <transition name="drawer-slide">
      <aside
        v-if="isDrawerOpen && selectedNode"
        class="spec-drawer"
        data-testid="flow-node-drawer"
      >
        <div class="drawer-header">
          <div class="drawer-title-wrap">
            <span class="cr-badge" :class="`cr-badge-${selectedNode.accentColor}`">
              {{ selectedNode.badge }}
            </span>
            <h3 class="drawer-title">{{ selectedNode.title }}</h3>
            <p class="drawer-subtitle mono-num">{{ activeDrawerMdPath }}</p>
          </div>
          <button
            type="button"
            class="cr-btn"
            data-testid="close-drawer-btn"
            @click="isDrawerOpen = false"
          >
            關閉
          </button>
        </div>

        <!-- 關聯 .md 檔案快速切換頁籤 -->
        <div class="drawer-file-tabs">
          <button
            v-for="rel in selectedNode.relatedMdPaths"
            :key="rel.path"
            type="button"
            class="file-tab-btn"
            :class="{ active: activeDrawerMdPath === rel.path }"
            @click="loadDrawerMarkdown(rel.path)"
          >
            {{ rel.label }}
          </button>
        </div>

        <!-- 抽屜操作工具列 -->
        <div class="drawer-toolbar">
          <div class="drawer-meta mono-num">
            <span
              v-if="drawerMdContent !== drawerSavedContent"
              class="cr-badge cr-badge-amber"
            >
              未儲存修改
            </span>
          </div>
          <div class="drawer-btn-group">
            <span
              v-if="isDrawerReadonly"
              class="cr-badge cr-badge-amber"
              data-testid="drawer-readonly-badge"
            >
              已結案歸檔・唯讀保護
            </span>
            <button
              v-if="!isDrawerReadonly"
              type="button"
              class="cr-btn"
              data-testid="drawer-toggle-edit-btn"
              @click="isDrawerEditMode = !isDrawerEditMode"
            >
              {{ isDrawerEditMode ? '預覽' : '編輯' }}
            </button>
            <button
              v-if="!isDrawerReadonly && isDrawerEditMode"
              type="button"
              class="cr-btn cr-btn-primary"
              data-testid="drawer-save-md-btn"
              :disabled="store.isSaving"
              @click="saveDrawerMarkdown"
            >
              儲存
            </button>
            <button
              type="button"
              class="cr-btn cr-btn-approve"
              data-testid="drawer-jump-module-btn"
              @click="goToStationOrGate(selectedNode)"
            >
              前往工作台
            </button>
          </div>
        </div>

        <!-- 抽屜內容區 -->
        <div class="drawer-body">
          <div v-if="isLoadingMd" class="loading-box mono-num">
            讀取中 {{ activeDrawerMdPath }} ...
          </div>
          <textarea
            v-else-if="isDrawerEditMode"
            v-model="drawerMdContent"
            class="drawer-textarea mono-num"
            data-testid="drawer-md-textarea"
            spellcheck="false"
          />
          <div v-else class="drawer-preview-content" data-testid="drawer-md-preview">
            <MarkdownRenderer :content="drawerMdContent" />
          </div>
        </div>
      </aside>
    </transition>
  </div>
</template>

<style scoped>
.overview-page {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}

.diagram-hero {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 7px 14px;
  background: var(--bg-panel);
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
}

.diagram-switcher {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.layers-stack {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  overflow-y: auto;
}

.swimlane {
  background: var(--bg-panel);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 8px 12px;
  min-width: 0;
}

.swimlane-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding-bottom: 5px;
  margin-bottom: 6px;
  border-bottom: 1px solid var(--border-subtle);
  flex-wrap: wrap;
}

.swimlane-header h3 {
  margin: 0;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text-primary);
}

.layer1-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.intake-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 7px;
}

.intake-card {
  padding: 6px 10px;
}

.intake-body {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.intake-desc {
  margin: 0;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.stations-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.gates-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.diagram-node {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
  padding: 7px 10px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: border-color 0.15s ease, background-color 0.15s ease;
  position: relative;
  min-width: 0;
}

.diagram-node:hover {
  border-color: var(--border-strong);
  background: #1a1a20;
}

.diagram-node.selected {
  border-color: #71717a;
  background: #202027;
}

.node-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.station-badge-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.station-index {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--text-muted);
  background: #111114;
  padding: 1px 5px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
}

.node-click-hint {
  font-size: 10.5px;
  color: var(--text-muted);
  font-weight: 500;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.03);
  flex-shrink: 0;
}

.node-title {
  margin: 0 0 3px 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
}

.node-sub {
  margin: 0;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.node-bullets {
  margin: 0 0 4px 0;
  padding-left: 14px;
  font-size: 11.5px;
  color: var(--text-secondary);
  line-height: 1.38;
  flex: 1;
}

.node-bullets li {
  margin-bottom: 1px;
}

.node-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding-top: 4px;
  border-top: 1px solid var(--border-subtle);
  font-size: 11px;
  color: var(--text-muted);
  flex-wrap: wrap;
}

.node-file {
  font-size: 11px;
  color: var(--text-secondary);
}

.arch-diagram-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  gap: 14px;
}

.arch-stages-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tdd-three-steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 8px;
}

.tdd-step-box {
  background: #111114;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 10px;
  font-size: 12px;
}

.tdd-step-box p {
  margin: 5px 0 0 0;
  color: var(--text-secondary);
}

.text-rose {
  color: #fca5a5;
}
.text-emerald {
  color: #6ee7b7;
}
.text-sky {
  color: var(--text-primary);
}

.drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.72);
  backdrop-filter: blur(3px);
  z-index: 60;
}

.spec-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(740px, 94vw);
  background: #111114;
  border-left: 1px solid var(--border-strong);
  box-shadow: -16px 0 48px rgba(0, 0, 0, 0.75);
  z-index: 70;
  display: flex;
  flex-direction: column;
}

.drawer-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 20px;
  background: #141418;
  border-bottom: 1px solid var(--border-subtle);
}

.drawer-title {
  margin: 6px 0 3px 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.drawer-subtitle {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.drawer-file-tabs {
  display: flex;
  gap: 6px;
  padding: 8px 20px;
  background: #0c0c0f;
  border-bottom: 1px solid var(--border-subtle);
  overflow-x: auto;
}

.file-tab-btn {
  background: #16161b;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  padding: 4px 10px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.file-tab-btn.active {
  background: #23232b;
  border-color: #71717a;
  color: var(--text-primary);
}

.drawer-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 8px 20px;
  background: #141418;
  border-bottom: 1px solid var(--border-subtle);
  flex-wrap: wrap;
}

.drawer-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11.5px;
}

.drawer-btn-group {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px;
}

.drawer-textarea {
  width: 100%;
  height: 100%;
  min-height: 460px;
  background: #0c0c0f;
  color: var(--text-primary);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 14px;
  font-size: 12.5px;
  line-height: 1.65;
  outline: none;
}

@media (max-width: 1120px) {
  .stations-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .arch-diagram-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .layer1-grid,
  .intake-grid,
  .stations-grid,
  .gates-grid,
  .tdd-three-steps {
    grid-template-columns: 1fr;
  }
}
.diagram-node.node-locked {
  opacity: 0.45;
  cursor: not-allowed;
  border-style: dashed;
}

.diagram-node.node-locked:hover {
  transform: none;
  border-color: var(--border-subtle);
}

</style>
