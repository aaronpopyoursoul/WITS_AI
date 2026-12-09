<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePipelineStore } from '@/stores/pipeline-store'
import MarkdownSplitEditor from '@/components/common/MarkdownSplitEditor.vue'
import type { PipelineTicket } from '@/types/pipeline'

/**
 * 模組 1：變更工單看板（PipelineBoardView.vue）
 *
 * 1. 支援「全部工單 / 進行中工單 / 歷史結案工單」分類篩選與關鍵字即時搜尋。
 * 2. 清單鎖定「固定 5 筆可視高度＋內部捲動」，單筆列極致緊湊（移除前往/查看SPEC/刪除三顆按鈕）。
 * 3. 單擊工單列於下方圖三預覽履歷與產出；點擊右側 S1~DONE 關卡節點、雙擊工單列或點擊單號旁跳轉標記直接進入「站點作業與簽核」。
 * 4. 下方圖三檢視區自動獲得更大垂直空間。
 */
const store = usePipelineStore()
const route = useRoute()
const router = useRouter()

const STAGE_TRACK = [
  { id: 'S1', short: 'S1', label: '需求整理', isGate: false },
  { id: 'S2', short: 'S2', label: '規格設計', isGate: false },
  { id: 'GATE_1', short: 'GATE 1', label: '規格簽核', isGate: true },
  { id: 'S3', short: 'S3', label: 'BDD 情境', isGate: false },
  { id: 'S4', short: 'S4', label: 'TDD 鎖定', isGate: false },
  { id: 'S5', short: 'S5', label: 'TDD 實作', isGate: false },
  { id: 'S6', short: 'S6', label: '審查報告', isGate: false },
  { id: 'GATE_2', short: 'GATE 2', label: 'CR 簽核', isGate: true },
  { id: 'GATE_3', short: 'GATE 3', label: 'UAT 簽核', isGate: true },
  { id: 'ARCHIVED', short: 'DONE', label: '結案歸檔', isGate: false },
]

const boardFilterTab = ref<'ALL' | 'ACTIVE' | 'ARCHIVED'>('ALL')
const boardSearchQuery = ref('')
const showCreateModal = ref(false)

const newTicketForm = ref({
  ticketId: 'NEW-2026-004',
  featureId: 'INS02010',
  ticketType: 'NEW_FEATURE' as 'NEW_FEATURE' | 'CHANGE_REQUEST',
  title: '新增保單條款關鍵字查詢與事故情境可理賠保單清單作業',
  priority: 'P1_HIGH',
  requesterRole: '保單行政客服人員',
  businessBackground:
    '客服人員受理保戶詢問與理賠諮詢時，需依保單號碼與關鍵字查找該保單適用中的南山人壽保單條款摘錄，並依事故情境（如車禍、住院、手術）自動篩選出狀態為有效 (EFFECTIVE) 之可理賠保單清單。',
})

const selectedDocTab = ref<
  'RECORD' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'MAIN_SPEC'
>('RECORD')
const recordMdContent = ref('')
const recordSavedContent = ref('')
const recordSha256 = ref('')
const recordUpdatedAt = ref('')

const activeTicketsCount = computed(
  () => store.tickets.filter((t) => t.currentStage !== 'ARCHIVED').length
)
const archivedTicketsCount = computed(
  () => store.tickets.filter((t) => t.currentStage === 'ARCHIVED').length
)

function getTicketCreatedMillis(ticket: PipelineTicket): number {
  const createdEntry =
    ticket.auditHistory?.find((e) => e.action === 'CREATED') ||
    ticket.auditHistory?.[0]
  const raw = ticket.createdAt || createdEntry?.timestamp || ticket.updatedAt || ''
  const ms = Date.parse(raw)
  return Number.isNaN(ms) ? 0 : ms
}

const filteredTickets = computed(() => {
  let list = [...store.tickets]
  if (boardFilterTab.value === 'ACTIVE') {
    list = list.filter((t) => t.currentStage !== 'ARCHIVED')
  } else if (boardFilterTab.value === 'ARCHIVED') {
    list = list.filter((t) => t.currentStage === 'ARCHIVED')
  }

  const kw = boardSearchQuery.value.trim().toLowerCase()
  if (kw) {
    list = list.filter(
      (t) =>
        t.ticketId.toLowerCase().includes(kw) ||
        t.featureId.toLowerCase().includes(kw) ||
        t.title.toLowerCase().includes(kw) ||
        t.currentStage.toLowerCase().includes(kw) ||
        (t.requesterRole && t.requesterRole.toLowerCase().includes(kw))
    )
  }

  // 固定依建立時間最新排序 (createdAt DESC)
  return list.sort((a, b) => {
    const diff = getTicketCreatedMillis(b) - getTicketCreatedMillis(a)
    if (diff !== 0) return diff
    return b.ticketId.localeCompare(a.ticketId)
  })
})

const focusedTicket = computed<PipelineTicket | undefined>(() => store.activeTicket)

const autoMappedTables = computed(() =>
  newTicketForm.value.featureId === 'INS02010'
    ? ['DTPOL001 (保單主檔)', 'DTCLS001 (保單條款適用檔)']
    : newTicketForm.value.featureId === 'INS01010'
      ? ['DTPOL001 (保單主檔)', 'DTCUS002 (客戶聯絡檔)', 'DTAUD009 (稽核紀錄檔)']
      : ['DTPOL001 (保單主檔)', 'DTPAY003 (續期扣款授權檔)', 'DTAUD009 (稽核紀錄檔)']
)

const focusedDocTabs = computed(() => {
  const ticket = focusedTicket.value
  if (!ticket) return []
  const baseDir = ticket.baseDir || `openspec/changes/${ticket.ticketId}`
  const mainSpecPath =
    ticket.mergedSpecPath ||
    (ticket.featureId === 'INS02010'
      ? 'openspec/specs/INS02010-policy-clause/spec.md'
      : ticket.featureId === 'INS01010'
        ? 'openspec/specs/INS01010-policy-contact/spec.md'
        : 'openspec/specs/POS02010-billing-auth/spec.md')

  return [
    { key: 'RECORD' as const, label: '工單履歷', path: ticket.recordPath },
    { key: 'S1' as const, label: 'S1 需求 (proposal)', path: `${baseDir}/proposal.md` },
    { key: 'S2' as const, label: 'S2 規格 (spec-delta)', path: `${baseDir}/spec-delta.md` },
    { key: 'S3' as const, label: 'S3 BDD 劇本', path: `${baseDir}/bdd/bdd-scenarios.md` },
    { key: 'S4' as const, label: 'S4 TDD 骨架', path: `${baseDir}/tdd/tdd-skeleton.md` },
    { key: 'S5' as const, label: 'S5 測試計畫', path: `${baseDir}/tdd/test-plan.md` },
    { key: 'S6' as const, label: 'S6 審查報告', path: `${baseDir}/review-report.md` },
    { key: 'MAIN_SPEC' as const, label: `主規格書 SPEC (${ticket.featureId})`, path: mainSpecPath },
  ]
})

const currentInspectFilePath = computed(() => {
  const tabs = focusedDocTabs.value
  const found = tabs.find((t) => t.key === selectedDocTab.value) || tabs[0]
  return found ? found.path : focusedTicket.value?.recordPath || ''
})

/** 歷史結案工單（ARCHIVED / archive/）受稽核保護，禁止異動與儲存 */
const isFocusedDocReadonly = computed(() => {
  const ticket = focusedTicket.value
  if (!ticket) return false
  return (
    ticket.currentStage === 'ARCHIVED' ||
    ticket.isArchived ||
    currentInspectFilePath.value.startsWith('openspec/changes/archive/')
  )
})

function getStageIndex(stageId: string): number {
  return STAGE_TRACK.findIndex((s) => s.id === stageId)
}

function getStepState(
  ticket: PipelineTicket,
  stepId: string
): 'DONE' | 'CURRENT' | 'UPCOMING' {
  if (ticket.currentStage === 'ARCHIVED') return 'DONE'
  const currentIdx = getStageIndex(ticket.currentStage)
  const stepIdx = getStageIndex(stepId)
  if (stepIdx < currentIdx) return 'DONE'
  if (stepIdx === currentIdx) return 'CURRENT'
  return 'UPCOMING'
}

/** 判斷看板下方預覽分頁是否為工單尚未走到之站點（不可提前點選預覽） */
function isDocTabLocked(
  tabKey: 'RECORD' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'MAIN_SPEC'
): boolean {
  if (tabKey === 'RECORD' || tabKey === 'MAIN_SPEC') return false
  const ticket = focusedTicket.value
  if (!ticket) return true
  return getStepState(ticket, tabKey) === 'UPCOMING'
}

function handleSelectDocTab(
  tabKey: 'RECORD' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'MAIN_SPEC'
) {
  if (isDocTabLocked(tabKey)) return
  selectedDocTab.value = tabKey
}

watch(
  () => [focusedTicket.value?.ticketId, focusedTicket.value?.currentStage],
  () => {
    if (isDocTabLocked(selectedDocTab.value)) {
      selectedDocTab.value = 'RECORD'
    }
  }
)

async function loadTicketRecordMd() {
  const targetPath = currentInspectFilePath.value
  if (!targetPath) {
    recordMdContent.value = ''
    return
  }
  try {
    const file = await store.readFileFromDisk(targetPath)
    recordMdContent.value = file.content
    recordSavedContent.value = file.content
    recordSha256.value = file.sha256
    recordUpdatedAt.value = file.updatedAt
  } catch {
    recordMdContent.value = ''
  }
}

async function saveTicketRecordMd() {
  const targetPath = currentInspectFilePath.value
  if (!targetPath || isFocusedDocReadonly.value) return
  const saved = await store.writeFileToDisk(
    targetPath,
    recordMdContent.value,
    `已儲存 ${targetPath}`
  )
  recordSavedContent.value = saved.content
  recordSha256.value = saved.sha256
  recordUpdatedAt.value = saved.updatedAt
}

function selectAndInspectTicket(
  ticketId: string,
  docTab?: 'RECORD' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'MAIN_SPEC'
) {
  store.selectedTicketId = ticketId
  if (docTab) {
    selectedDocTab.value = docTab
  }
}

function handleBoardTrackClick(ticket: PipelineTicket, stepId: string) {
  // 未推進到達之關卡禁止點選跳轉與提前預覽
  if (getStepState(ticket, stepId) === 'UPCOMING') return
  jumpToStationWorkspace(
    ticket.ticketId,
    stepId === 'ARCHIVED' ? 'GATE_3' : stepId
  )
}

function jumpToStationWorkspace(ticketId: string, stageId?: string) {
  store.selectedTicketId = ticketId
  const targetStage =
    stageId && stageId !== 'ARCHIVED' ? stageId : 'S6'
  router.push({
    path: '/stations',
    query: targetStage ? { stage: targetStage } : undefined,
  })
}

function jumpToLiveDemo(featureId: string) {
  router.push({
    path: '/live-demo',
    query: { feature: featureId },
  })
}

function generateNextTicketId(type: 'NEW_FEATURE' | 'CHANGE_REQUEST'): string {
  const prefix = type === 'NEW_FEATURE' ? 'NEW-2026-' : 'CR-2026-'
  let num = 1
  while (
    store.tickets.some(
      (t) => t.ticketId === `${prefix}${String(num).padStart(3, '0')}`
    )
  ) {
    num++
  }
  return `${prefix}${String(num).padStart(3, '0')}`
}

function handleTicketTypeChange(type: 'NEW_FEATURE' | 'CHANGE_REQUEST') {
  newTicketForm.value.ticketType = type
  newTicketForm.value.ticketId = generateNextTicketId(type)
}

function openCreateTicketModal() {
  newTicketForm.value.ticketType = 'NEW_FEATURE'
  newTicketForm.value.featureId = 'INS02010'
  newTicketForm.value.ticketId = generateNextTicketId('NEW_FEATURE')
  newTicketForm.value.title = '新增保單條款關鍵字查詢與事故情境可理賠保單清單作業'
  newTicketForm.value.requesterRole = '保單行政客服人員'
  newTicketForm.value.businessBackground =
    '客服人員受理保戶詢問與理賠諮詢時，需依保單號碼與關鍵字查找該保單適用中的南山人壽保單條款摘錄，並依事故情境（如車禍、住院、手術）自動篩選出狀態為有效 (EFFECTIVE) 之可理賠保單清單。'
  showCreateModal.value = true
}

async function handleCreateTicket(jumpToS1 = false) {
  try {
    const created = await store.createNewTicket(newTicketForm.value)
    showCreateModal.value = false
    selectedDocTab.value = 'RECORD'
    await loadTicketRecordMd()
    if (jumpToS1) {
      jumpToStationWorkspace(created.ticketId, 'S1')
    }
  } catch {
    // error is already displayed in store.errorBanner
  }
}

function applyBoardRouteQuery() {
  const qTab = (route.query.tab as string | undefined)?.toUpperCase()
  if (qTab === 'ARCHIVED' || qTab === 'ACTIVE' || qTab === 'ALL') {
    boardFilterTab.value = qTab
  }
  const qTicket = (route.query.ticket as string | undefined)?.trim()
  if (qTicket && store.tickets.some((t) => t.ticketId === qTicket)) {
    store.selectedTicketId = qTicket
  }
}

watch(
  () => [store.selectedTicketId, selectedDocTab.value, currentInspectFilePath.value],
  () => {
    void loadTicketRecordMd()
  }
)

watch(
  () => [route.query.tab, route.query.ticket],
  () => {
    applyBoardRouteQuery()
  }
)

onMounted(() => {
  applyBoardRouteQuery()
  void loadTicketRecordMd()
})
</script>

<template>
  <div class="board-page">
    <!-- 圖一：工單項目清單（固定顯示 5 筆高度＋即時搜尋＋內部捲動） -->
    <section class="track-matrix cr-panel">
      <div class="matrix-title-bar">
        <div class="matrix-left-head">
          <div class="board-title-group">
            <h2 class="board-title">工單項目清單</h2>
            <span
              class="nav-badge mono-num cr-badge-sky"
              data-testid="board-ticket-count-badge"
            >
              {{ filteredTickets.length }} / {{ store.tickets.length }}
            </span>
          </div>

          <!-- 工單分類切換頁籤（全部 / 進行中 / 歷史結案工單） -->
          <div class="board-filter-tabs" data-testid="board-filter-tabs">
            <button
              type="button"
              class="filter-tab-btn"
              :class="{ active: boardFilterTab === 'ALL' }"
              data-testid="board-tab-all"
              @click="boardFilterTab = 'ALL'"
            >
              全部工單 ({{ store.tickets.length }})
            </button>
            <button
              type="button"
              class="filter-tab-btn"
              :class="{ active: boardFilterTab === 'ACTIVE' }"
              data-testid="board-tab-active"
              @click="boardFilterTab = 'ACTIVE'"
            >
              進行中工單 ({{ activeTicketsCount }})
            </button>
            <button
              type="button"
              class="filter-tab-btn"
              :class="{ active: boardFilterTab === 'ARCHIVED' }"
              data-testid="board-tab-archived"
              @click="boardFilterTab = 'ARCHIVED'"
            >
              歷史結案工單 ({{ archivedTicketsCount }})
            </button>
          </div>

          <!-- 即時搜尋框 -->
          <div class="board-search-wrap">
            <input
              v-model="boardSearchQuery"
              type="search"
              class="cr-input board-search-input"
              data-testid="board-search-input"
              placeholder="搜尋單號、功能代號、標題或關卡..."
            />
            <button
              v-if="boardSearchQuery"
              type="button"
              class="search-clear-btn"
              data-testid="board-search-clear-btn"
              @click="boardSearchQuery = ''"
            >
              ×
            </button>
          </div>
        </div>

        <div class="matrix-right-head">
          <div class="legend-group">
            <span class="legend-item"><i class="dot done" /> 已完成</span>
            <span class="legend-item"><i class="dot active" /> 進行中</span>
            <span class="legend-item"><i class="dot gate" /> 待簽核</span>
          </div>

          <button
            type="button"
            class="cr-btn cr-btn-primary"
            data-testid="open-create-ticket-btn"
            @click="openCreateTicketModal"
          >
            ＋ 新增工單
          </button>
        </div>
      </div>

      <!-- 圖二：緊湊版工單清單（固定 5 筆可視高度 255px，超過 5 筆於內部捲動） -->
      <div class="matrix-list" data-testid="board-ticket-list">
        <div v-if="filteredTickets.length === 0" class="empty-ticket-hint">
          找不到符合「{{ boardSearchQuery }}」的工單項目
        </div>

        <article
          v-for="ticket in filteredTickets"
          :key="ticket.ticketId"
          class="ticket-track-row"
          :class="{
            selected: store.selectedTicketId === ticket.ticketId,
            'is-archived-row': ticket.currentStage === 'ARCHIVED',
          }"
          :data-testid="`board-ticket-row-${ticket.ticketId}`"
          title="單擊於下方預覽履歷；雙擊或點選右側關卡節點進入「站點作業與簽核」"
          @click="selectAndInspectTicket(ticket.ticketId)"
          @dblclick="
            jumpToStationWorkspace(
              ticket.ticketId,
              ticket.currentStage === 'ARCHIVED' ? 'S6' : ticket.currentStage
            )
          "
        >
          <!-- 左側緊湊工單識別區（已移除前往/查看SPEC/刪除按鈕，大幅縮小高度） -->
          <div class="ticket-info-col">
            <div class="ticket-top-meta">
              <span
                class="ticket-id mono-num"
                :data-testid="`goto-station-link-${ticket.ticketId}`"
                title="點擊直接進入此工單站點作業與簽核"
                @click.stop="
                  jumpToStationWorkspace(
                    ticket.ticketId,
                    ticket.currentStage === 'ARCHIVED' ? 'S6' : ticket.currentStage
                  )
                "
              >
                {{ ticket.ticketId }} ↗
              </span>
              <span class="cr-badge cr-badge-sky mono-num">{{ ticket.featureId }}</span>
              <span
                v-if="ticket.currentStage === 'ARCHIVED'"
                class="cr-badge cr-badge-emerald mono-num"
                :data-testid="`archived-badge-${ticket.ticketId}`"
              >
                已結案歸檔
              </span>
              <span
                v-if="ticket.reworkCount > 0"
                class="cr-badge cr-badge-rose mono-num"
              >
                退回 {{ ticket.reworkCount }} 次
              </span>
            </div>
            <h3 class="ticket-row-title">{{ ticket.title }}</h3>
          </div>

          <!-- 右側 10 階段推進軌道（僅已通過與當前關卡可點擊跳轉，未到達關卡鎖定禁止提前檢視） -->
          <div class="ticket-steps-col">
            <div
              v-for="step in STAGE_TRACK"
              :key="step.id"
              class="track-step-node"
              :class="[
                `state-${getStepState(ticket, step.id).toLowerCase()}`,
                {
                  'is-gate': step.isGate,
                  'is-locked': getStepState(ticket, step.id) === 'UPCOMING',
                },
              ]"
              :title="
                getStepState(ticket, step.id) === 'UPCOMING'
                  ? '工單尚未推進至此關卡，無法提前檢視'
                  : `前往 ${step.short}（${step.label}）`
              "
              :data-testid="`board-step-${ticket.ticketId}-${step.id}`"
              @click.stop="handleBoardTrackClick(ticket, step.id)"
            >
              <div class="step-pill mono-num">
                <span>{{ step.short }}</span>
              </div>
              <div class="step-caption">{{ step.label }}</div>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- 圖三：選取工單之審核歷程與本地工單規格 / 主規格書 SPEC 預覽/編輯（空間放大） -->
    <section v-if="focusedTicket" class="ticket-detail-grid">
      <!-- 左側：過往簽核與退回審核歷程時間軸 -->
      <div class="cr-panel detail-box">
        <div class="box-header">
          <div class="detail-head-titles">
            <h3>{{ focusedTicket.ticketId }} 審核與推進歷程</h3>
            <span
              v-if="focusedTicket.currentStage === 'ARCHIVED'"
              class="cr-badge cr-badge-emerald mono-num"
            >
              已結案 · 已歸檔至 archive/
            </span>
          </div>
          <div class="detail-head-actions">
            <span class="mono-num" style="font-size: 11.5px; color: var(--text-muted)">
              共 {{ focusedTicket.auditHistory.length }} 筆
            </span>
            <button
              type="button"
              class="cr-btn cr-btn-primary"
              style="padding: 3px 9px; font-size: 11.5px"
              data-testid="detail-launch-demo-btn"
              @click="jumpToLiveDemo(focusedTicket.featureId)"
            >
              ▶ 執行查看前後端 ({{ focusedTicket.featureId }}) ↗
            </button>
            <button
              type="button"
              class="cr-btn"
              style="padding: 3px 9px; font-size: 11.5px"
              data-testid="detail-jump-station-btn"
              @click="
                jumpToStationWorkspace(
                  focusedTicket.ticketId,
                  focusedTicket.currentStage === 'ARCHIVED' ? 'S6' : focusedTicket.currentStage
                )
              "
            >
              進入站點作業 ↗
            </button>
          </div>
        </div>

        <div class="audit-timeline" data-testid="board-audit-timeline">
          <div
            v-for="(entry, idx) in [...focusedTicket.auditHistory].reverse()"
            :key="idx"
            class="audit-item"
            :class="`act-${entry.action.toLowerCase()}`"
          >
            <div class="audit-item-header">
              <span
                class="cr-badge"
                :class="
                  entry.action === 'APPROVED'
                    ? 'cr-badge-emerald'
                    : entry.action === 'REJECTED'
                      ? 'cr-badge-rose'
                      : 'cr-badge-sky'
                "
              >
                {{ entry.stage }} · {{ entry.action }}
              </span>
              <strong class="audit-operator">{{ entry.operator }}</strong>
              <span class="audit-time mono-num">{{ entry.timestamp.slice(0, 19).replace('T', ' ') }}</span>
            </div>
            <p class="audit-comment">{{ entry.comment }}</p>
          </div>
        </div>
      </div>

      <!-- 右側：工單對應之本地工單履歷、S1~S6 歷史產出與主規格書 SPEC 切換檢視 -->
      <div class="detail-right-editor">
        <div class="doc-switcher-bar cr-panel" data-testid="board-doc-switcher">
          <button
            v-for="tab in focusedDocTabs"
            :key="tab.key"
            type="button"
            class="doc-switch-btn"
            :class="{
              active: selectedDocTab === tab.key,
              'is-spec-tab': tab.key === 'MAIN_SPEC',
              'is-locked': isDocTabLocked(tab.key),
            }"
            :disabled="isDocTabLocked(tab.key)"
            :title="
              isDocTabLocked(tab.key)
                ? '工單尚未推進至此站點，無法提前預覽內容'
                : tab.label
            "
            :data-testid="`board-doc-tab-${tab.key}`"
            @click="handleSelectDocTab(tab.key)"
          >
            {{ tab.label }}
          </button>
        </div>

        <MarkdownSplitEditor
          v-model="recordMdContent"
          :file-path="currentInspectFilePath"
          :saved-content="recordSavedContent"
          :sha256="recordSha256"
          :updated-at="recordUpdatedAt"
          :is-saving="store.isSaving"
          :readonly="isFocusedDocReadonly"
          readonly-label="已結案歸檔・唯讀保護"
          initial-mode="PREVIEW"
          @save="saveTicketRecordMd"
          @reload="loadTicketRecordMd"
        />
      </div>
    </section>

    <!-- 進件優化：建立新工單 Modal（支援 NEW/CR 類型、優先級、自動對應資料表與一鍵前往 S1） -->
    <div v-if="showCreateModal" class="modal-backdrop" @click.self="showCreateModal = false">
      <div class="modal-card cr-panel">
        <div class="box-header">
          <h3>進件建立需求 / 變更工單</h3>
          <button type="button" class="cr-btn" @click="showCreateModal = false">關閉</button>
        </div>

        <form class="create-form" @submit.prevent="handleCreateTicket(false)">
          <div class="form-grid-2">
            <div>
              <label>單據類型 (Ticket Type)</label>
              <select
                :value="newTicketForm.ticketType"
                class="cr-select"
                data-testid="create-ticket-type-select"
                @change="
                  handleTicketTypeChange(
                    ($event.target as HTMLSelectElement).value as 'NEW_FEATURE' | 'CHANGE_REQUEST'
                  )
                "
              >
                <option value="CHANGE_REQUEST">CHANGE_REQUEST（既有功能變更 CR）</option>
                <option value="NEW_FEATURE">NEW_FEATURE（新增功能 / 舊系統轉入 NEW）</option>
              </select>
            </div>
            <div>
              <label>工單單號</label>
              <input
                v-model="newTicketForm.ticketId"
                class="cr-input mono-num"
                data-testid="create-ticket-id-input"
                required
              />
            </div>
          </div>

          <div class="form-grid-3">
            <div>
              <label>對應功能代號</label>
              <select
                v-model="newTicketForm.featureId"
                class="cr-select mono-num"
                data-testid="create-ticket-feature-select"
              >
                <option value="POS02010">POS02010 (續期扣款授權)</option>
                <option value="INS01010">INS01010 (保單聯絡變更)</option>
                <option value="INS02010">INS02010 (保單條款與可理賠清單)</option>
              </select>
            </div>
            <div>
              <label>優先級 (Priority)</label>
              <select v-model="newTicketForm.priority" class="cr-select mono-num">
                <option value="P1_HIGH">P1_HIGH (高優先)</option>
                <option value="P2_MEDIUM">P2_MEDIUM (一般標準)</option>
                <option value="P3_NORMAL">P3_NORMAL (例行優化)</option>
              </select>
            </div>
            <div>
              <label>提案單位 / 角色</label>
              <input v-model="newTicketForm.requesterRole" class="cr-input" required />
            </div>
          </div>

          <div class="auto-table-hint">
            <span class="hint-label">自動綁定關聯資料表：</span>
            <span
              v-for="tbl in autoMappedTables"
              :key="tbl"
              class="cr-badge cr-badge-sky mono-num"
            >
              {{ tbl }}
            </span>
          </div>

          <div>
            <label>工單標題</label>
            <input v-model="newTicketForm.title" class="cr-input" required />
          </div>

          <div>
            <label>業務背景與變更說明（將自動寫入 S1 proposal.md）</label>
            <textarea
              v-model="newTicketForm.businessBackground"
              class="cr-textarea"
              rows="3"
            />
          </div>

          <div class="modal-footer">
            <button type="button" class="cr-btn" @click="showCreateModal = false">
              取消
            </button>
            <button
              type="submit"
              class="cr-btn"
              data-testid="confirm-create-ticket-btn"
              :disabled="store.isSaving"
            >
              僅建立工單
            </button>
            <button
              type="button"
              class="cr-btn cr-btn-primary"
              data-testid="create-and-goto-s1-btn"
              :disabled="store.isSaving"
              @click="handleCreateTicket(true)"
            >
              建立並前往 S1 作業 ↗
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board-page {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  overflow: hidden;
}

/* 圖一：上方工單清單採用固定緊湊高度（鎖定顯示 5 筆），把更多空間留給下方圖三 */
.track-matrix {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  padding: 8px 12px;
  overflow: hidden;
}

.matrix-title-bar {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding-bottom: 7px;
  margin-bottom: 7px;
  border-bottom: 1px solid var(--border-subtle);
  flex-wrap: wrap;
}

.matrix-left-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  flex: 1;
  min-width: 0;
}

.matrix-right-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.board-title-group {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.board-title {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
}

.nav-badge {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 4px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.board-filter-tabs {
  display: inline-flex;
  background: #0c0c0f;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 2px;
  gap: 2px;
}

.filter-tab-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 11.5px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.14s ease;
  white-space: nowrap;
}

.filter-tab-btn.active {
  background: #22222a;
  color: var(--text-primary);
}

.board-search-wrap {
  position: relative;
  width: 240px;
  max-width: 100%;
}

.board-search-input {
  padding: 4px 24px 4px 9px;
  font-size: 12px;
  height: 28px;
}

.search-clear-btn {
  position: absolute;
  right: 5px;
  top: 50%;
  transform: translateY(-50%);
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 14px;
  cursor: pointer;
  padding: 0 4px;
}

.search-clear-btn:hover {
  color: var(--text-primary);
}

.legend-group {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--text-secondary);
}

.dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.dot.done {
  background: var(--sig-emerald);
}
.dot.active {
  background: #fafafa;
}
.dot.gate {
  background: var(--sig-gate);
}

/* 鎖定剛好顯示 5 筆工單之高度 (5 * 46px + 4 * 5px = 250px)，超過 5 筆內部捲動 */
.matrix-list {
  height: 250px;
  min-height: 250px;
  max-height: 250px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-right: 4px;
}

.empty-ticket-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--text-muted);
  font-size: 12.5px;
}

/* 圖二：單筆工單列高度壓縮至 46px（移除底部三顆按鈕，單行標題省略號） */
.ticket-track-row {
  flex: 0 0 46px;
  height: 46px;
  display: grid;
  grid-template-columns: 285px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  padding: 4px 10px;
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease;
  user-select: none;
}

.ticket-track-row:hover {
  border-color: var(--border-strong);
  background: #19191f;
}

.ticket-track-row.selected {
  border-color: #52525b;
  background: #1c1c23;
  box-shadow: inset 2px 0 0 #fafafa;
}

.ticket-info-col {
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
}

.ticket-top-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ticket-id {
  font-size: 12px;
  font-weight: 700;
  color: var(--text-primary);
  cursor: pointer;
  transition: color 0.14s ease;
}

.ticket-id:hover {
  color: #ffffff;
  text-decoration: underline;
}

.ticket-top-meta .cr-badge {
  padding: 0 5px;
  font-size: 10px;
  height: 16px;
}

.ticket-row-title {
  margin: 0;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.25;
}

.ticket-track-row.selected .ticket-row-title {
  color: #e4e4e7;
}

.ticket-steps-col {
  display: grid;
  grid-template-columns: repeat(10, minmax(58px, 1fr));
  gap: 4px;
  overflow-x: auto;
}

.track-step-node {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 34px;
  padding: 2px 3px;
  border-radius: 5px;
  border: 1px solid var(--border-subtle);
  background: #101014;
  transition: all 0.14s ease;
}

.track-step-node:hover:not(.is-locked) {
  border-color: #71717a;
  background: #1c1c22;
}

.track-step-node.is-locked {
  cursor: not-allowed;
  border-style: dashed;
}

.track-step-node.state-done {
  background: rgba(16, 185, 129, 0.07);
  border-color: rgba(52, 211, 153, 0.25);
  color: #6ee7b7;
}

.track-step-node.state-current {
  background: #25252e;
  border-color: #a1a1aa;
  color: #ffffff;
}

.track-step-node.state-current.is-gate {
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(251, 191, 36, 0.55);
  color: #fde68a;
}

.track-step-node.state-upcoming {
  opacity: 0.42;
  color: var(--text-muted);
}

.step-pill {
  font-size: 10px;
  font-weight: 700;
  line-height: 1.1;
}

.step-caption {
  font-size: 9.5px;
  margin-top: 1px;
  white-space: nowrap;
  line-height: 1.1;
}

/* 圖三：下方審核歷程與規格檢視區（獲得更大垂直高度） */
.ticket-detail-grid {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: grid;
  grid-template-columns: 380px minmax(0, 1fr);
  gap: 10px;
  align-items: stretch;
  overflow: hidden;
}

.detail-box {
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 10px 12px;
  overflow: hidden;
}

.detail-head-titles {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  width: 100%;
  flex-wrap: wrap;
}

.detail-head-titles h3 {
  white-space: nowrap;
}

.detail-head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  width: 100%;
}

.detail-right-editor {
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.doc-switcher-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 8px;
  margin-bottom: 6px;
  overflow-x: auto;
  flex-wrap: wrap;
}

.doc-switch-btn {
  background: #141418;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 11.5px;
  font-weight: 600;
  padding: 4px 9px;
  border-radius: 5px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.14s ease;
}

.doc-switch-btn:hover:not(:disabled) {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.doc-switch-btn.is-locked,
.doc-switch-btn:disabled {
  opacity: 0.36;
  cursor: not-allowed;
  border-style: dashed;
  color: var(--text-muted);
}

.doc-switch-btn.active {
  background: #23232b;
  border-color: #52525b;
  color: #fafafa;
}

.doc-switch-btn.is-spec-tab {
  border-color: rgba(255, 255, 255, 0.14);
  color: #d4d4d8;
}

.doc-switch-btn.is-spec-tab.active {
  background: #23232b;
  border-color: #71717a;
  color: #ffffff;
}

.box-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--border-subtle);
  flex-wrap: wrap;
}

.box-header h3 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 700;
}

.audit-timeline {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
  overflow-y: auto;
}

.audit-item {
  padding: 8px 10px;
  border-radius: 6px;
  background: #141418;
  border: 1px solid var(--border-subtle);
  border-left: 2px solid #71717a;
}

.audit-item.act-approved {
  border-left-color: var(--sig-emerald);
}

.audit-item.act-rejected {
  border-left-color: var(--sig-rose);
}

.audit-item-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
  flex-wrap: wrap;
}

.audit-operator {
  font-size: 11.5px;
  color: var(--text-primary);
}

.audit-time {
  margin-left: auto;
  font-size: 10.5px;
  color: var(--text-muted);
}

.audit-comment {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
  word-break: break-word;
}

/* Modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.modal-card {
  width: min(600px, 100%);
  padding: 20px;
}

.create-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.create-form label {
  display: block;
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 4px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: 1.3fr 1fr;
  gap: 12px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: 1.1fr 1fr 1fr;
  gap: 10px;
}

.auto-table-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 7px 10px;
  background: #141418;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
}

.hint-label {
  font-size: 11.5px;
  color: var(--text-muted);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 6px;
}

@media (max-width: 1180px) {
  .ticket-track-row {
    height: auto;
    flex: 0 0 auto;
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .ticket-detail-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .form-grid-2,
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
