<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { usePipelineStore } from '@/stores/pipeline-store'
import MarkdownRenderer from '@/components/common/MarkdownRenderer.vue'
import {
  invokeAiAgentMarkdownEdit,
  type AiChatMessage,
} from '@/services/ai-agent-service'

/**
 * 模組 7：AI Agent 協作修改工作區（AiAgentWorkspaceView.vue）
 *
 * Phase 3 & Phase 4 精簡：
 * 1. 移除左側與右側多餘英文膠囊、PATH/SHA256 副欄。
 * 2. 儲存按鈕統一為「儲存」，檢視頁籤改為「預覽 / 編輯 / 差異 Diff」。
 * 3. 右側快捷指令濃縮為單行膠囊按鈕，放大對話紀錄與左側預覽空間。
 */
const store = usePipelineStore()

const selectedFilePath = ref('openspec/changes/CR-2026-002/spec-delta.md')
const leftTabMode = ref<'PREVIEW' | 'EDIT' | 'DIFF'>('PREVIEW')
const currentContent = ref('')
const previousContentBeforeAi = ref('')
const savedContent = ref('')
const fileSha256 = ref('')
const aiHighlightedSnippets = ref<string[]>([])

const userPrompt = ref('')
const isAiThinking = ref(false)

const chatMessages = ref<AiChatMessage[]>([
  {
    id: 'msg-welcome',
    role: 'assistant',
    content:
      'PM Aaron 您好！左側已載入本地 `.md` 檔案，請輸入修改指令或點擊下方快捷指令，我將自動改寫規格並即時儲存。',
    timestamp: '12:00:00',
    attachedFilePath: 'openspec/changes/CR-2026-002/spec-delta.md',
  },
])

const QUICK_PROMPTS = [
  {
    short: '補齊樂觀鎖規則',
    full: '請為此規格補齊「樂觀鎖 expectedUpdatedAt 與 HTTP 409 Conflict 併發衝突攔截規則」',
  },
  {
    short: '增補個資遮罩',
    full: '請增補「敏感個資雙重遮罩 (maskedHolderId / maskedAccountNo) 與 DTAUD009 稽核快照規範」',
  },
  {
    short: '新增 BDD 邊界案例',
    full: '請依此規格新增一段「Gherkin @validation-boundary 邊界條件驗收測試案例與 data-testid 斷言」',
  },
]

const markdownFileOptions = computed(() => {
  const mdFiles = store.workspaceFiles.filter((f) => f.path.endsWith('.md'))
  if (mdFiles.length > 0) return mdFiles
  return [
    { path: 'openspec/changes/CR-2026-002/spec-delta.md', name: 'spec-delta.md', category: 'changes', size: 0, updatedAt: '' },
    { path: 'openspec/changes/CR-2026-001/proposal.md', name: 'proposal.md', category: 'changes', size: 0, updatedAt: '' },
    { path: 'docs/開發與測試.md', name: '開發與測試.md', category: 'docs', size: 0, updatedAt: '' },
    { path: 'openspec/specs/POS02010-billing-auth/spec.md', name: 'spec.md', category: 'specs', size: 0, updatedAt: '' },
  ]
})

const diffLines = computed(() => {
  const beforeLines = (previousContentBeforeAi.value || savedContent.value).split('\n')
  const afterLines = currentContent.value.split('\n')
  const maxLen = Math.max(beforeLines.length, afterLines.length)
  const result: Array<{ lineNo: number; type: 'same' | 'added' | 'modified'; text: string }> = []

  for (let i = 0; i < maxLen; i++) {
    const b = beforeLines[i]
    const a = afterLines[i]
    if (a === undefined) continue
    if (b === undefined) {
      result.push({ lineNo: i + 1, type: 'added', text: a })
    } else if (a !== b) {
      result.push({ lineNo: i + 1, type: 'modified', text: a })
    } else {
      result.push({ lineNo: i + 1, type: 'same', text: a })
    }
  }
  return result
})

async function loadSelectedMarkdownFile(path: string) {
  selectedFilePath.value = path
  const file = await store.readFileFromDisk(path)
  currentContent.value = file.content
  savedContent.value = file.content
  previousContentBeforeAi.value = file.content
  fileSha256.value = file.sha256
  aiHighlightedSnippets.value = []
}

async function handleManualSave() {
  if (selectedFilePath.value.startsWith('openspec/changes/archive/')) return
  const saved = await store.writeFileToDisk(
    selectedFilePath.value,
    currentContent.value,
    `已儲存 ${selectedFilePath.value}`
  )
  savedContent.value = saved.content
  fileSha256.value = saved.sha256
}

async function handleSendPrompt(presetText?: string) {
  const instruction = (presetText ?? userPrompt.value).trim()
  if (!instruction || isAiThinking.value) return
  if (selectedFilePath.value.startsWith('openspec/changes/archive/')) {
    chatMessages.value.push({
      id: `sys-${Date.now()}`,
      role: 'system',
      content: `「${selectedFilePath.value}」為歷史結案歸檔工單，受稽核保護禁止異動與儲存。`,
      timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
      attachedFilePath: selectedFilePath.value,
    })
    return
  }

  userPrompt.value = ''
  const nowStr = new Date().toLocaleTimeString('zh-TW', { hour12: false })

  chatMessages.value.push({
    id: `usr-${Date.now()}`,
    role: 'user',
    content: instruction,
    timestamp: nowStr,
    attachedFilePath: selectedFilePath.value,
  })

  isAiThinking.value = true
  try {
    previousContentBeforeAi.value = currentContent.value

    const aiResp = await invokeAiAgentMarkdownEdit({
      filePath: selectedFilePath.value,
      currentContent: currentContent.value,
      instruction,
      operator: 'PM Aaron',
    })

    currentContent.value = aiResp.updatedContent
    aiHighlightedSnippets.value = aiResp.diffStats.highlightedSnippets
    leftTabMode.value = 'PREVIEW'

    const saved = await store.writeFileToDisk(
      selectedFilePath.value,
      aiResp.updatedContent,
      `AI 已更新並儲存 ${selectedFilePath.value}`
    )
    savedContent.value = saved.content
    fileSha256.value = saved.sha256

    chatMessages.value.push({
      id: `ai-${Date.now()}`,
      role: 'assistant',
      content: aiResp.assistantReply,
      timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
      attachedFilePath: selectedFilePath.value,
      appliedDiffSummary: {
        addedLines: aiResp.diffStats.addedLines,
        ModifiedSection: aiResp.diffStats.targetSection,
        sha256After: saved.sha256.slice(0, 8),
      },
    })
  } catch (err) {
    chatMessages.value.push({
      id: `err-${Date.now()}`,
      role: 'system',
      content: `呼叫 AI Agent 服務失敗：${err instanceof Error ? err.message : String(err)}`,
      timestamp: nowStr,
    })
  } finally {
    isAiThinking.value = false
  }
}

onMounted(async () => {
  if (store.workspaceFiles.length === 0) {
    await store.fetchWorkspaceTree()
  }
  await loadSelectedMarkdownFile(selectedFilePath.value)
})
</script>

<template>
  <div class="ai-workspace-page">
    <div class="split-workspace-grid">
      <!-- 左側面板：即時顯示與編輯當前選取的 .md 檔案內容 -->
      <section class="left-md-panel cr-panel" data-testid="ai-left-md-panel">
        <div class="left-toolbar">
          <div class="file-picker-row">
            <select
              v-model="selectedFilePath"
              class="cr-select mono-num"
              data-testid="ai-file-selector"
              @change="loadSelectedMarkdownFile(selectedFilePath)"
            >
              <option
                v-for="item in markdownFileOptions"
                :key="item.path"
                :value="item.path"
              >
                {{ item.path }}
              </option>
            </select>
          </div>

          <div class="left-actions-row">
            <div class="view-mode-pills">
              <button
                type="button"
                class="pill-btn"
                :class="{ active: leftTabMode === 'PREVIEW' }"
                data-testid="ai-left-preview-tab"
                @click="leftTabMode = 'PREVIEW'"
              >
                預覽
              </button>
              <button
                type="button"
                class="pill-btn"
                :class="{ active: leftTabMode === 'EDIT' }"
                data-testid="ai-left-edit-tab"
                @click="leftTabMode = 'EDIT'"
              >
                編輯
              </button>
              <button
                type="button"
                class="pill-btn"
                :class="{ active: leftTabMode === 'DIFF' }"
                data-testid="ai-left-diff-tab"
                @click="leftTabMode = 'DIFF'"
              >
                差異 Diff
              </button>
            </div>

            <button
              type="button"
              class="cr-btn cr-btn-primary"
              data-testid="ai-manual-save-btn"
              :disabled="store.isSaving"
              @click="handleManualSave"
            >
              儲存
            </button>
          </div>
        </div>

        <!-- 僅在 AI 更新時顯示精簡提示列 -->
        <div v-if="aiHighlightedSnippets.length > 0" class="left-status-subbar">
          <span class="text-emerald">AI 已更新此文件並自動儲存</span>
        </div>

        <!-- 左側主內容區 -->
        <div class="left-content-scroll">
          <div
            v-if="leftTabMode === 'PREVIEW'"
            class="md-preview-box"
            data-testid="ai-md-rendered-view"
          >
            <MarkdownRenderer
              :content="currentContent"
              :highlight-snippets="aiHighlightedSnippets"
            />
          </div>

          <textarea
            v-else-if="leftTabMode === 'EDIT'"
            v-model="currentContent"
            class="ai-raw-textarea mono-num"
            data-testid="ai-md-raw-textarea"
            spellcheck="false"
          />

          <div v-else class="diff-viewer mono-num" data-testid="ai-md-diff-view">
            <div
              v-for="line in diffLines"
              :key="line.lineNo"
              class="diff-line"
              :class="`diff-${line.type}`"
            >
              <span class="diff-lineno">{{ line.lineNo }}</span>
              <span class="diff-prefix">
                {{ line.type === 'added' ? '+' : line.type === 'modified' ? '~' : ' ' }}
              </span>
              <span class="diff-text">{{ line.text }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 右側面板：AI Chat 對話視窗介面 -->
      <section class="right-chat-panel cr-panel" data-testid="ai-right-chat-panel">
        <div class="chat-header">
          <h3>AI 規格協作助手</h3>
          <span class="attached-file-pill mono-num" data-testid="ai-attached-file-pill">
            {{ selectedFilePath.split('/').pop() }}
          </span>
        </div>

        <!-- 對話紀錄串流區 -->
        <div class="chat-messages-scroll" data-testid="ai-chat-history">
          <div
            v-for="msg in chatMessages"
            :key="msg.id"
            class="chat-bubble-row"
            :class="`role-${msg.role}`"
          >
            <div class="bubble-meta mono-num">
              <strong>
                {{
                  msg.role === 'user'
                    ? 'PM Aaron'
                    : msg.role === 'assistant'
                      ? 'WITS AI'
                      : 'SYSTEM'
                }}
              </strong>
              <span>{{ msg.timestamp }}</span>
            </div>

            <div class="bubble-body">
              {{ msg.content }}
            </div>

            <div
              v-if="msg.appliedDiffSummary"
              class="applied-summary-pill mono-num"
              data-testid="ai-applied-diff-badge"
            >
              <span>已套用並儲存</span>
              <span>＋{{ msg.appliedDiffSummary.addedLines }} 行</span>
            </div>
          </div>

          <div v-if="isAiThinking" class="chat-bubble-row role-assistant">
            <div class="bubble-body mono-num">
              AI 正在改寫並儲存 `{{ selectedFilePath }}`...
            </div>
          </div>
        </div>

        <!-- 快捷修改指令膠囊列 -->
        <div class="quick-prompts-bar">
          <button
            v-for="(qp, idx) in QUICK_PROMPTS"
            :key="idx"
            type="button"
            class="qp-btn"
            :data-testid="`ai-quick-prompt-${idx}`"
            :disabled="isAiThinking"
            @click="handleSendPrompt(qp.full)"
          >
            {{ qp.short }}
          </button>
        </div>

        <!-- 底部訊息輸入框 -->
        <form class="chat-input-area" @submit.prevent="handleSendPrompt()">
          <textarea
            v-model="userPrompt"
            class="cr-textarea"
            rows="2"
            data-testid="ai-chat-input"
            placeholder="輸入針對左側 .md 的修改指令..."
            @keydown.meta.enter.prevent="handleSendPrompt()"
            @keydown.ctrl.enter.prevent="handleSendPrompt()"
          />
          <div class="chat-submit-row">
            <button
              type="submit"
              class="cr-btn cr-btn-primary"
              data-testid="ai-chat-send-btn"
              :disabled="isAiThinking || !userPrompt.trim()"
            >
              {{ isAiThinking ? '改寫中...' : '送出' }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </div>
</template>

<style scoped>
.ai-workspace-page {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.split-workspace-grid {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(320px, 0.8fr);
  gap: 12px;
  overflow: hidden;
}

.left-md-panel,
.right-chat-panel {
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-width: 0;
}

.left-toolbar {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 7px 12px;
  background: #141418;
  border-bottom: 1px solid var(--border-subtle);
  flex-wrap: wrap;
}

.file-picker-row {
  flex: 1;
  min-width: 220px;
}

.left-actions-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.view-mode-pills {
  display: inline-flex;
  background: #0c0c0f;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 2px;
}

.pill-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 4px;
  cursor: pointer;
}

.pill-btn.active {
  background: #22222a;
  color: var(--text-primary);
}

.left-status-subbar {
  padding: 6px 14px;
  background: rgba(16, 185, 129, 0.1);
  border-bottom: 1px solid rgba(52, 211, 153, 0.3);
  font-size: 12px;
  font-weight: 600;
}

.left-content-scroll {
  flex: 1;
  min-height: 0;
  height: 100%;
  overflow-y: auto;
}

.md-preview-box {
  padding: 14px 18px;
}

.ai-raw-textarea {
  width: 100%;
  height: 100%;
  min-height: 0;
  background: #0c0c0f;
  color: var(--text-primary);
  border: none;
  padding: 14px;
  font-size: 12.5px;
  line-height: 1.65;
  outline: none;
  resize: none;
}

.diff-viewer {
  padding: 12px 0;
  background: #0c0c0f;
  font-size: 12px;
}

.diff-line {
  display: flex;
  padding: 2px 14px;
}

.diff-line.diff-added {
  background: rgba(16, 185, 129, 0.14);
  color: #6ee7b7;
}

.diff-line.diff-modified {
  background: rgba(245, 158, 11, 0.12);
  color: #fde047;
}

.diff-lineno {
  width: 38px;
  color: var(--text-muted);
  user-select: none;
}

.diff-prefix {
  width: 18px;
  font-weight: 700;
}

.diff-text {
  white-space: pre-wrap;
  word-break: break-all;
}

/* 右側聊天區 */
.chat-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  background: #141418;
  border-bottom: 1px solid var(--border-subtle);
}

.chat-header h3 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 700;
}

.attached-file-pill {
  background: #1c1c22;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
}

.chat-messages-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chat-bubble-row {
  padding: 10px 13px;
  border-radius: 7px;
  background: #16161b;
  border: 1px solid var(--border-subtle);
}

.chat-bubble-row.role-user {
  background: #202028;
  border-color: var(--border-strong);
  align-self: flex-end;
  width: 90%;
}

.chat-bubble-row.role-assistant {
  border-left: 2px solid #71717a;
}

.bubble-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.bubble-body {
  font-size: 12.5px;
  color: var(--text-primary);
  line-height: 1.55;
}

.applied-summary-pill {
  margin-top: 8px;
  display: inline-flex;
  gap: 10px;
  padding: 3px 9px;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(52, 211, 153, 0.3);
  border-radius: 4px;
  font-size: 11px;
  color: #6ee7b7;
}

.quick-prompts-bar {
  flex-shrink: 0;
  display: flex;
  gap: 6px;
  padding: 7px 12px;
  background: #111114;
  border-top: 1px solid var(--border-subtle);
  flex-wrap: wrap;
}

.qp-btn {
  background: #18181d;
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  padding: 4px 10px;
  border-radius: 5px;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.14s ease;
}

.qp-btn:hover:not(:disabled) {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.chat-input-area {
  flex-shrink: 0;
  padding: 8px 12px;
  background: #141418;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.chat-submit-row {
  display: flex;
  justify-content: flex-end;
}

.text-emerald {
  color: #34d399;
}

@media (max-width: 1080px) {
  .split-workspace-grid {
    grid-template-columns: 1fr;
  }
}
</style>
