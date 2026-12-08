<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { usePipelineStore } from '@/stores/pipeline-store'
import MarkdownSplitEditor from '@/components/common/MarkdownSplitEditor.vue'

/**
 * 模組 4：`開發與測試.md` 瀏覽與修改（DevTestRulesView.vue）
 *
 * Phase 3 & Phase 4 精簡：
 * 1. 移除頂部高佔比橫幅，合併「規範頁籤切換」與「關鍵字搜尋」為單一緊湊列。
 * 2. 預設以清晰預覽模式 (PREVIEW) 搭配左側章節導覽，避免三欄擠壓造成文字折行跑版。
 */
const store = usePipelineStore()

const RULE_DOC_TABS = [
  {
    path: 'docs/開發與測試.md',
    badge: 'MASTER',
    title: '開發與測試.md（總規範）',
  },
  {
    path: 'docs/rules/00-project-conventions.md',
    badge: '00',
    title: '編號與範圍規範',
  },
  {
    path: 'docs/rules/01-backend-java.md',
    badge: '01',
    title: '後端 Java 分層規範',
  },
  {
    path: 'docs/rules/02-frontend-vue3.md',
    badge: '02',
    title: '前端 Vue 3 規範',
  },
  {
    path: 'docs/rules/03-testing-workflow.md',
    badge: '03',
    title: 'SDD→BDD→TDD 測試規範',
  },
]

const currentDocPath = ref('docs/開發與測試.md')
const docContent = ref('')
const savedContent = ref('')
const docSha256 = ref('')
const docUpdatedAt = ref('')
const searchKeyword = ref('')
const saveBanner = ref('')

/** 自動擷取 Markdown 內 H1 / H2 / H3 章節目錄 */
const tocHeadings = computed(() => {
  const lines = docContent.value.split('\n')
  const items: Array<{ level: number; text: string }> = []
  for (const line of lines) {
    const m = line.match(/^(#{1,3})\s+(.+)$/)
    if (m) {
      items.push({
        level: m[1].length,
        text: m[2].replace(/`/g, '').trim(),
      })
    }
  }
  return items
})

/** 計算關鍵字命中次數 */
const matchCount = computed(() => {
  const kw = searchKeyword.value.trim()
  if (!kw) return 0
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const matches = docContent.value.match(new RegExp(escaped, 'gi'))
  return matches ? matches.length : 0
})

async function loadRuleDocument(path: string) {
  currentDocPath.value = path
  saveBanner.value = ''
  const file = await store.readFileFromDisk(path)
  docContent.value = file.content
  savedContent.value = file.content
  docSha256.value = file.sha256
  docUpdatedAt.value = file.updatedAt
}

async function saveRuleDocument() {
  const saved = await store.writeFileToDisk(
    currentDocPath.value,
    docContent.value,
    `已儲存 ${currentDocPath.value}`
  )
  savedContent.value = saved.content
  docSha256.value = saved.sha256
  docUpdatedAt.value = saved.updatedAt
  saveBanner.value = `已儲存：${currentDocPath.value}`
}

onMounted(() => {
  loadRuleDocument('docs/開發與測試.md')
})
</script>

<template>
  <div class="rules-page">
    <!-- 頂部單列：規範檔案頁籤 ＋ 搜尋框 -->
    <section class="rules-top-bar cr-panel">
      <div class="rule-tabs-bar">
        <button
          v-for="tab in RULE_DOC_TABS"
          :key="tab.path"
          type="button"
          class="rule-tab-btn"
          :class="{ active: currentDocPath === tab.path }"
          :data-testid="`rule-tab-${tab.badge.replace(/\s+/g, '-')}`"
          @click="loadRuleDocument(tab.path)"
        >
          <span class="cr-badge cr-badge-sky mono-num">{{ tab.badge }}</span>
          <span>{{ tab.title }}</span>
        </button>
      </div>

      <div class="search-box">
        <input
          v-model="searchKeyword"
          type="search"
          class="cr-input"
          data-testid="rules-search-input"
          placeholder="搜尋關鍵字 (如 Converter, data-testid)..."
        />
        <span v-if="searchKeyword" class="cr-badge cr-badge-amber mono-num">
          {{ matchCount }} 處
        </span>
      </div>
    </section>

    <div v-if="saveBanner" class="save-success-banner" data-testid="rules-save-banner">
      <span>{{ saveBanner }}</span>
      <button type="button" class="cr-btn" @click="saveBanner = ''">關閉</button>
    </div>

    <!-- 主內容區：左側章節導覽 ＋ 右側規格預覽/編輯器 -->
    <div class="rules-workspace-grid">
      <aside class="toc-sidebar cr-panel">
        <div class="toc-header">章節導覽</div>
        <ul class="toc-list">
          <li
            v-for="(h, idx) in tocHeadings"
            :key="idx"
            class="toc-item"
            :class="`lvl-${h.level}`"
            @click="searchKeyword = h.text.slice(0, 12)"
          >
            {{ h.text }}
          </li>
        </ul>
      </aside>

      <div class="editor-main">
        <MarkdownSplitEditor
          v-model="docContent"
          :file-path="currentDocPath"
          :saved-content="savedContent"
          :sha256="docSha256"
          :updated-at="docUpdatedAt"
          :search-keyword="searchKeyword"
          :is-saving="store.isSaving"
          initial-mode="PREVIEW"
          @save="saveRuleDocument"
          @reload="loadRuleDocument(currentDocPath)"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.rules-page {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  overflow: hidden;
}

.rules-top-bar {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  flex-wrap: wrap;
}

.rule-tabs-bar {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  flex-wrap: wrap;
}

.rule-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  background: #141418;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.14s ease;
}

.rule-tab-btn:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.rule-tab-btn.active {
  background: #23232b;
  border-color: #71717a;
  color: var(--text-primary);
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 240px;
}

.save-success-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 14px;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(52, 211, 153, 0.3);
  border-radius: 7px;
  color: #6ee7b7;
  font-weight: 600;
}

.rules-workspace-grid {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr);
  gap: 12px;
  align-items: stretch;
  overflow: hidden;
}

.editor-main {
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.toc-sidebar {
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 10px 12px;
  overflow: hidden;
}

.toc-header {
  flex-shrink: 0;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--text-secondary);
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--border-subtle);
}

.toc-list {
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

.toc-item {
  font-size: 12px;
  color: var(--text-secondary);
  padding: 5px 8px;
  border-radius: 5px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.toc-item:hover {
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-primary);
}

.toc-item.lvl-1 {
  font-weight: 700;
  color: var(--text-primary);
}

.toc-item.lvl-2 {
  padding-left: 12px;
}

.toc-item.lvl-3 {
  padding-left: 20px;
  font-size: 11.5px;
  color: var(--text-muted);
}

@media (max-width: 1024px) {
  .rules-workspace-grid {
    grid-template-columns: 1fr;
  }
  .toc-sidebar {
    position: static;
  }
  .search-box {
    width: 100%;
  }
}
</style>
