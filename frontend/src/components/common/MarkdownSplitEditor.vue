<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import MarkdownRenderer from './MarkdownRenderer.vue'

/**
 * 雙欄即時 Markdown 編輯器與預覽元件 (MarkdownSplitEditor.vue)
 *
 * 支援「雙欄 (SPLIT)」、「編輯 (EDIT)」、「預覽 (PREVIEW)」三種模式，
 * 具備未存檔變更偵測 (Dirty State) 與一鍵儲存寫回本地磁碟功能。
 */
interface Props {
  /** 目前載入之本地檔案相對路徑 */
  filePath: string
  /** 檔案內容字串 */
  modelValue: string
  /** 最後儲存於磁碟的原始內容（用於比對是否有未存檔修改） */
  savedContent: string
  /** 檔案 SHA-256 雜湊前碼 */
  sha256?: string
  /** 最後修改時間 */
  updatedAt?: string
  /** 搜尋高亮關鍵字 */
  searchKeyword?: string
  /** AI 修改高亮片段 */
  highlightSnippets?: string[]
  /** 是否正在執行磁碟寫入 */
  isSaving?: boolean
  /** 預設檢視模式 */
  initialMode?: 'SPLIT' | 'PREVIEW' | 'EDIT'
  /** 是否隱藏工具列上的儲存按鈕（避免與上層面板重複） */
  hideSaveButton?: boolean
  /** 是否為唯讀審核預覽模式（Gate 1/2/3 與已歸檔工單：僅供預覽，禁止編輯與存檔） */
  readonly?: boolean
  /** 唯讀模式徽章文字 */
  readonlyLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  sha256: '',
  updatedAt: '',
  searchKeyword: '',
  highlightSnippets: () => [],
  isSaving: false,
  initialMode: 'SPLIT',
  hideSaveButton: false,
  readonly: false,
  readonlyLabel: '唯讀審核預覽',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'save'): void
  (e: 'reload'): void
}>()

const viewMode = ref<'SPLIT' | 'PREVIEW' | 'EDIT'>(
  props.readonly ? 'PREVIEW' : props.initialMode
)
const localText = ref(props.modelValue)

watch(
  () => props.readonly,
  (isReadonly) => {
    viewMode.value = isReadonly ? 'PREVIEW' : props.initialMode
  },
  { immediate: true }
)

watch(
  () => props.modelValue,
  (val) => {
    if (val !== localText.value) {
      localText.value = val
    }
  }
)

function onInput(event: Event) {
  if (props.readonly) return
  const target = event.target as HTMLTextAreaElement
  localText.value = target.value
  emit('update:modelValue', target.value)
}

/** 是否有尚未存檔寫回本地磁碟的修改 */
const isDirty = computed(() => !props.readonly && localText.value !== props.savedContent)
</script>

<template>
  <div class="split-editor-container cr-panel">
    <!-- 頂部精簡工具列 -->
    <div class="editor-toolbar">
      <div class="editor-file-meta">
        <code class="file-path-pill mono-num" data-testid="active-md-file-path">
          {{ props.filePath }}
        </code>
        <span
          v-if="props.readonly"
          class="cr-badge cr-badge-amber"
          data-testid="md-readonly-badge"
        >
          {{ props.readonlyLabel }}
        </span>
        <span
          v-else-if="isDirty"
          class="cr-badge cr-badge-amber"
          data-testid="md-dirty-indicator"
        >
          未儲存
        </span>
      </div>

      <div v-if="!props.readonly" class="editor-actions">
        <div class="mode-switch">
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'SPLIT' }"
            @click="viewMode = 'SPLIT'"
          >
            雙欄
          </button>
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'EDIT' }"
            @click="viewMode = 'EDIT'"
          >
            編輯
          </button>
          <button
            type="button"
            class="mode-btn"
            :class="{ active: viewMode === 'PREVIEW' }"
            @click="viewMode = 'PREVIEW'"
          >
            預覽
          </button>
        </div>

        <button
          v-if="!props.hideSaveButton"
          type="button"
          class="cr-btn cr-btn-primary"
          data-testid="save-md-to-disk-btn"
          :disabled="props.isSaving"
          @click="emit('save')"
        >
          {{ props.isSaving ? '儲存中...' : '儲存' }}
        </button>
      </div>
    </div>

    <!-- 主編輯與預覽工作區（已移除多餘英文 subbar，釋放垂直高度） -->
    <div
      class="editor-body"
      :class="`mode-${(props.readonly ? 'PREVIEW' : viewMode).toLowerCase()}`"
    >
      <!-- 左欄：Markdown 原始碼編輯器（唯讀模式下完全不渲染） -->
      <div v-if="!props.readonly && viewMode !== 'PREVIEW'" class="pane-editor">
        <textarea
          :value="localText"
          data-testid="md-source-textarea"
          class="md-textarea mono-num"
          spellcheck="false"
          placeholder="請輸入 Markdown 規格內容..."
          @input="onInput"
        />
      </div>

      <!-- 右欄：即時結構化預覽 -->
      <div v-if="props.readonly || viewMode !== 'EDIT'" class="pane-preview">
        <div class="preview-scroll" data-testid="md-live-preview">
          <MarkdownRenderer
            :content="localText"
            :search-keyword="props.searchKeyword"
            :highlight-snippets="props.highlightSnippets"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.split-editor-container {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg-panel);
  min-width: 0;
}

.editor-toolbar {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 6px 12px;
  background: #141418;
  border-bottom: 1px solid var(--border-subtle);
}

.editor-file-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}

.file-path-pill {
  background: #1c1c22;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11.5px;
  word-break: break-all;
}

.editor-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.mode-switch {
  display: inline-flex;
  background: #0c0c0f;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 2px;
}

.mode-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.mode-btn.active {
  background: #22222a;
  color: var(--text-primary);
}

.editor-body {
  flex: 1;
  min-height: 0;
  display: grid;
  min-width: 0;
  overflow: hidden;
}

.editor-body.mode-split {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}

.editor-body.mode-edit,
.editor-body.mode-preview {
  grid-template-columns: minmax(0, 1fr);
}

.pane-editor {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--border-subtle);
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.pane-preview {
  display: flex;
  flex-direction: column;
  background: var(--bg-panel);
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.md-textarea {
  flex: 1;
  width: 100%;
  min-height: 0;
  height: 100%;
  resize: none;
  border: none;
  outline: none;
  background: #0c0c0f;
  color: var(--text-primary);
  padding: 12px 14px;
  font-size: 12.5px;
  line-height: 1.6;
  overflow-y: auto;
}

.preview-scroll {
  flex: 1;
  min-height: 0;
  height: 100%;
  padding: 12px 16px;
  overflow-y: auto;
  overflow-x: auto;
}

@media (max-width: 1024px) {
  .editor-body.mode-split {
    grid-template-columns: minmax(0, 1fr);
  }
  .pane-editor {
    border-right: none;
    border-bottom: 1px solid var(--border-subtle);
  }
}
</style>
