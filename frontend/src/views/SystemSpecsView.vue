<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePipelineStore } from '@/stores/pipeline-store'
import MarkdownSplitEditor from '@/components/common/MarkdownSplitEditor.vue'

/**
 * 模組 5：系統現況規格書 Review（SystemSpecsView.vue）
 *
 * 1. 將頂部三張巨型卡片改為緊湊型規格書切換列＋搜尋框。
 * 2. 支援依據 URL query (`?spec=POS02010` 或 `?ticket=CR-2026-003`) 自動載入對應主規格書與高亮歸檔工單段落。
 * 3. 提供「已結案歸檔工單（OpenSpec Merged History）」關聯清單，方便從 SPEC 直接查看歷次結案工單與其 spec-delta。
 */
const store = usePipelineStore()
const route = useRoute()
const router = useRouter()

const SPEC_FILES = [
  {
    id: 'INS02010',
    path: 'openspec/specs/INS02010-policy-clause/spec.md',
    title: 'INS02010 保單條款查詢與可理賠清單',
    tables: ['DTPOL001', 'DTCLS001'],
  },
  {
    id: 'POS02010',
    path: 'openspec/specs/POS02010-billing-auth/spec.md',
    title: 'POS02010 續期扣款授權作業',
    tables: ['DTPOL001', 'DTPAY003', 'DTAUD009'],
  },
  {
    id: 'INS01010',
    path: 'openspec/specs/INS01010-policy-contact/spec.md',
    title: 'INS01010 保單聯絡變更作業',
    tables: ['DTPOL001', 'DTCUS002', 'DTAUD009'],
  },
  {
    id: 'DATA_DICT',
    path: 'openspec/specs/data-dictionary.md',
    title: '資料字典 (Data Dictionary)',
    tables: ['DTPOL001', 'DTCUS002', 'DTPAY003', 'DTAUD009', 'DTCLS001'],
  },
]

const selectedSpecPath = ref(SPEC_FILES[0].path)
const specContent = ref('')
const savedSpecContent = ref('')
const specSha256 = ref('')
const specUpdatedAt = ref('')
const searchQuery = ref('')

const activeSpecMeta = computed(
  () => SPEC_FILES.find((s) => s.path === selectedSpecPath.value) || SPEC_FILES[0]
)

/** 自動提取規格書內的商業規則 (BR-*) 列表 */
const extractedRules = computed(() => {
  const rules: Array<{ code: string; desc: string }> = []
  const lines = specContent.value.split('\n')
  for (const line of lines) {
    const m = line.match(/\*\*(BR-[A-Z0-9-]+[^*]*)\*\*[:：]\s*(.+)$/)
    if (m) {
      rules.push({
        code: m[1].trim(),
        desc: m[2].replace(/`/g, '').trim(),
      })
    }
  }
  return rules
})

/** 自動提取章節目錄 */
const specToc = computed(() => {
  return specContent.value
    .split('\n')
    .filter((l) => /^#{1,3}\s+/.test(l))
    .map((l) => {
      const m = l.match(/^(#{1,3})\s+(.+)$/)
      return {
        level: m ? m[1].length : 1,
        title: m ? m[2].replace(/`/g, '').trim() : l,
      }
    })
})

/** 目前規格書關聯之已結案歸檔工單 (OpenSpec 歷次變更歸檔) */
const relatedArchivedTickets = computed(() => {
  const specId = activeSpecMeta.value.id
  return store.tickets.filter(
    (t) =>
      t.currentStage === 'ARCHIVED' &&
      (specId === 'DATA_DICT' || t.featureId === specId)
  )
})

async function selectSpec(path: string, initialKeyword = '') {
  selectedSpecPath.value = path
  searchQuery.value = initialKeyword
  const file = await store.readFileFromDisk(path)
  specContent.value = file.content
  savedSpecContent.value = file.content
  specSha256.value = file.sha256
  specUpdatedAt.value = file.updatedAt
}

async function saveSpec() {
  const saved = await store.writeFileToDisk(
    selectedSpecPath.value,
    specContent.value,
    `已儲存 ${selectedSpecPath.value}`
  )
  savedSpecContent.value = saved.content
  specSha256.value = saved.sha256
  specUpdatedAt.value = saved.updatedAt
}

function inspectArchivedTicket(ticketId: string) {
  store.selectedTicketId = ticketId
  router.push({ path: '/board', query: { tab: 'ARCHIVED', ticket: ticketId } })
}

function launchFeatureLiveDemo(specId: string) {
  const targetFeature = specId === 'DATA_DICT' ? 'INS02010' : specId
  router.push({ path: '/live-demo', query: { feature: targetFeature } })
}

async function applyRouteQuery() {
  const qSpec = (route.query.spec as string | undefined)?.trim()
  const qTicket = (route.query.ticket as string | undefined)?.trim()
  let targetPath = SPEC_FILES[0].path
  if (qSpec) {
    const matched = SPEC_FILES.find(
      (s) => s.id === qSpec.toUpperCase() || s.path === qSpec
    )
    if (matched) targetPath = matched.path
  }
  await selectSpec(targetPath, qTicket || '')
}

watch(
  () => [route.query.spec, route.query.ticket],
  () => {
    void applyRouteQuery()
  }
)

onMounted(() => {
  void applyRouteQuery()
})
</script>

<template>
  <div class="specs-page">
    <!-- 頂部緊湊切換與檢索列 -->
    <section class="specs-top-bar cr-panel">
      <div class="spec-tabs">
        <button
          v-for="spec in SPEC_FILES"
          :key="spec.path"
          type="button"
          class="spec-tab-btn"
          :class="{ active: selectedSpecPath === spec.path }"
          :data-testid="`spec-card-${spec.id}`"
          @click="selectSpec(spec.path)"
        >
          <span class="cr-badge cr-badge-teal mono-num">{{ spec.id }}</span>
          <span>{{ spec.title }}</span>
        </button>
      </div>

      <div class="spec-search-wrap" style="display: flex; gap: 8px; align-items: center">
        <button
          type="button"
          class="cr-btn cr-btn-primary"
          data-testid="spec-launch-live-demo-btn"
          @click="launchFeatureLiveDemo(activeSpecMeta.id)"
        >
          ▶ 執行查看前後端成果 ({{ activeSpecMeta.id === 'DATA_DICT' ? 'INS02010' : activeSpecMeta.id }}) ↗
        </button>
        <input
          v-model="searchQuery"
          type="search"
          class="cr-input"
          data-testid="spec-search-input"
          placeholder="檢索規格書內容或欄位..."
        />
      </div>
    </section>

    <!-- 商業規則與已結案歸檔工單快速定位列 -->
    <section
      v-if="extractedRules.length > 0 || relatedArchivedTickets.length > 0"
      class="rules-chip-bar cr-panel"
    >
      <template v-if="extractedRules.length > 0">
        <span class="chip-bar-label">商業規則定位：</span>
        <button
          v-for="rule in extractedRules"
          :key="rule.code"
          type="button"
          class="rule-chip mono-num"
          :title="rule.desc"
          @click="searchQuery = rule.code.split('（')[0]"
        >
          {{ rule.code }}
        </button>
      </template>

      <template v-if="relatedArchivedTickets.length > 0">
        <span class="chip-bar-label" style="margin-left: 8px">
          已歸檔歷史工單 (OpenSpec)：
        </span>
        <button
          v-for="arch in relatedArchivedTickets"
          :key="arch.ticketId"
          type="button"
          class="archived-ticket-chip mono-num"
          :data-testid="`spec-archived-ticket-${arch.ticketId}`"
          :title="`點擊查看已結案工單 ${arch.ticketId} (${arch.title})`"
          @click="inspectArchivedTicket(arch.ticketId)"
        >
          {{ arch.ticketId }} (歷史工單)
        </button>
      </template>
    </section>

    <!-- 下方：左側章節導覽 ＋ 右側規格書預覽與編輯 -->
    <div class="specs-main-grid">
      <aside class="spec-toc cr-panel">
        <div class="toc-title">章節導覽</div>
        <div class="spec-meta-tags">
          <span
            v-for="tb in activeSpecMeta.tables"
            :key="tb"
            class="cr-badge cr-badge-sky mono-num"
          >
            {{ tb }}
          </span>
        </div>
        <ul class="toc-items">
          <li
            v-for="(item, idx) in specToc"
            :key="idx"
            class="toc-entry"
            :class="`lvl-${item.level}`"
            @click="searchQuery = item.title.slice(0, 10)"
          >
            {{ item.title }}
          </li>
        </ul>
      </aside>

      <div class="spec-editor-area">
        <MarkdownSplitEditor
          v-model="specContent"
          :file-path="selectedSpecPath"
          :saved-content="savedSpecContent"
          :sha256="specSha256"
          :updated-at="specUpdatedAt"
          :search-keyword="searchQuery"
          :is-saving="store.isSaving"
          initial-mode="PREVIEW"
          @save="saveSpec"
          @reload="selectSpec(selectedSpecPath)"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.specs-page {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  overflow: hidden;
}

.specs-top-bar {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  flex-wrap: wrap;
}

.spec-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.spec-tab-btn {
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

.spec-tab-btn:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.spec-tab-btn.active {
  background: #23232b;
  border-color: #71717a;
  color: var(--text-primary);
}

.spec-search-wrap {
  min-width: 240px;
}

.rules-chip-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  flex-wrap: wrap;
}

.chip-bar-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-muted);
}

.rule-chip {
  background: #16161b;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  border-radius: 5px;
  padding: 3px 9px;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.14s ease;
}

.rule-chip:hover {
  background: #202027;
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.archived-ticket-chip {
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(52, 211, 153, 0.28);
  color: #6ee7b7;
  border-radius: 5px;
  padding: 3px 9px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.14s ease;
}

.archived-ticket-chip:hover {
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(52, 211, 153, 0.45);
  color: var(--text-primary);
}

.specs-main-grid {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr);
  gap: 12px;
  align-items: stretch;
  overflow: hidden;
}

.spec-editor-area {
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.spec-toc {
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 10px 12px;
  overflow: hidden;
}

.toc-title {
  flex-shrink: 0;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--text-secondary);
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--border-subtle);
}

.spec-meta-tags {
  flex-shrink: 0;
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.toc-items {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.toc-entry {
  font-size: 12px;
  color: var(--text-secondary);
  padding: 5px 8px;
  border-radius: 5px;
  cursor: pointer;
}

.toc-entry:hover {
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-primary);
}

.toc-entry.lvl-1 {
  font-weight: 700;
  color: var(--text-primary);
}
.toc-entry.lvl-2 {
  padding-left: 12px;
}
.toc-entry.lvl-3 {
  padding-left: 20px;
  font-size: 11.5px;
  color: var(--text-muted);
}

@media (max-width: 1024px) {
  .specs-main-grid {
    grid-template-columns: 1fr;
  }
  .spec-toc {
    position: static;
  }
  .spec-search-wrap {
    width: 100%;
  }
}
</style>
