<script setup lang="ts">
import { computed } from 'vue'

/**
 * 安全結構化 Markdown 渲染元件 (MarkdownRenderer.vue)
 *
 * NOTE: 嚴格遵守前端安全規範，完全不使用 v-html，
 * 而是將 Markdown 語法解析為結構化 AST Blocks 與 Inline Spans，
 * 透過原生 Vue 模板標籤安全渲染，支援章節錨點跳轉、關鍵字高亮與 AI 修改區塊高亮。
 */
interface Props {
  /** 欲渲染的 Markdown 字串內容 */
  content: string
  /** 搜尋關鍵字（自動高亮匹配片段） */
  searchKeyword?: string
  /** AI Agent 剛修改的關鍵字或段落（自動加上綠色差異高亮） */
  highlightSnippets?: string[]
}

const props = withDefaults(defineProps<Props>(), {
  content: '',
  searchKeyword: '',
  highlightSnippets: () => [],
})

interface InlineSegment {
  type: 'text' | 'code' | 'bold' | 'highlight'
  text: string
}

interface ParsedBlock {
  id: string
  type:
    | 'h1'
    | 'h2'
    | 'h3'
    | 'h4'
    | 'hr'
    | 'codeblock'
    | 'blockquote'
    | 'table'
    | 'list'
    | 'paragraph'
    | 'frontmatter'
  text?: string
  lang?: string
  headers?: string[]
  rows?: string[][]
  items?: Array<{ checked: boolean | null; text: string }>
  metaPairs?: Array<{ key: string; val: string }>
  isAiModified?: boolean
}

/**
 * 將標題文字轉為可跳轉之錨點 ID
 */
function slugifyHeading(raw: string, index: number): string {
  const clean = raw
    .replace(/[`*_~[\]()]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
  return `sec-${index}-${clean.slice(0, 32)}`
}

/**
 * 判斷區塊是否包含 AI 剛新增或修改的內容
 */
function checkAiModified(rawText: string): boolean {
  if (rawText.includes('[AI Agent 協作') || rawText.includes('人工簽核紀錄')) {
    return true
  }
  if (!props.highlightSnippets || props.highlightSnippets.length === 0) {
    return false
  }
  return props.highlightSnippets.some((s) => s && rawText.includes(s))
}

/**
 * 將單行文字拆解為安全的行內 Token（支援 `code`、**bold** 與搜尋高亮）
 */
function tokenizeInline(text: string): InlineSegment[] {
  if (!text) return []
  const segments: InlineSegment[] = []
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*)/g
  let lastIdx = 0
  let match: RegExpExecArray | null

  const pushWithSearch = (rawStr: string, baseType: 'text' | 'code' | 'bold') => {
    const kw = props.searchKeyword?.trim()
    if (!kw || baseType === 'code') {
      segments.push({ type: baseType, text: rawStr })
      return
    }
    const lowerRaw = rawStr.toLowerCase()
    const lowerKw = kw.toLowerCase()
    let start = 0
    let idx = lowerRaw.indexOf(lowerKw, start)
    while (idx !== -1) {
      if (idx > start) {
        segments.push({ type: baseType, text: rawStr.slice(start, idx) })
      }
      segments.push({
        type: 'highlight',
        text: rawStr.slice(idx, idx + kw.length),
      })
      start = idx + kw.length
      idx = lowerRaw.indexOf(lowerKw, start)
    }
    if (start < rawStr.length) {
      segments.push({ type: baseType, text: rawStr.slice(start) })
    }
  }

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      pushWithSearch(text.slice(lastIdx, match.index), 'text')
    }
    const token = match[0]
    if (token.startsWith('`') && token.endsWith('`')) {
      segments.push({ type: 'code', text: token.slice(1, -1) })
    } else if (token.startsWith('**') && token.endsWith('**')) {
      pushWithSearch(token.slice(2, -2), 'bold')
    }
    lastIdx = pattern.lastIndex
  }

  if (lastIdx < text.length) {
    pushWithSearch(text.slice(lastIdx), 'text')
  }

  return segments
}

/**
 * 將整份 Markdown 文本解析為結構化區塊陣列
 */
const parsedBlocks = computed<ParsedBlock[]>(() => {
  const raw = props.content || ''
  const lines = raw.split('\n')
  const blocks: ParsedBlock[] = []
  let i = 0
  let headingIdx = 0

  // 1. 檢查開頭是否有 YAML Frontmatter
  if (lines[0]?.trim() === '---') {
    let endFm = -1
    for (let j = 1; j < Math.min(lines.length, 25); j++) {
      if (lines[j].trim() === '---') {
        endFm = j
        break
      }
    }
    if (endFm > 1) {
      const metaPairs: Array<{ key: string; val: string }> = []
      for (let j = 1; j < endFm; j++) {
        const m = lines[j].match(/^([a-zA-Z0-9_-]+):\s*(.*)$/)
        if (m) {
          metaPairs.push({ key: m[1], val: m[2].trim() })
        }
      }
      blocks.push({
        id: 'frontmatter-0',
        type: 'frontmatter',
        metaPairs,
      })
      i = endFm + 1
    }
  }

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i++
      continue
    }

    // 分隔線
    if (/^---+$/.test(trimmed)) {
      blocks.push({ id: `hr-${i}`, type: 'hr' })
      i++
      continue
    }

    // 程式碼區塊 ```
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'text'
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      i++ // skip closing ```
      const codeText = codeLines.join('\n')
      blocks.push({
        id: `code-${i}`,
        type: 'codeblock',
        lang,
        text: codeText,
        isAiModified: checkAiModified(codeText),
      })
      continue
    }

    // 標題 H1 ~ H4
    const hMatch = line.match(/^(#{1,4})\s+(.+)$/)
    if (hMatch) {
      const level = hMatch[1].length as 1 | 2 | 3 | 4
      const hText = hMatch[2].trim()
      const slug = slugifyHeading(hText, headingIdx++)
      blocks.push({
        id: slug,
        type: `h${level}` as 'h1' | 'h2' | 'h3' | 'h4',
        text: hText,
        isAiModified: checkAiModified(hText),
      })
      i++
      continue
    }

    // 表格 | ... |
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim())
        i++
      }
      if (tableLines.length >= 2) {
        const parseRow = (r: string) =>
          r
            .split('|')
            .slice(1, -1)
            .map((c) => c.trim())
        const headers = parseRow(tableLines[0])
        const rows = tableLines
          .slice(2)
          .map(parseRow)
          .filter((r) => r.length > 0)
        blocks.push({
          id: `tbl-${i}`,
          type: 'table',
          headers,
          rows,
          isAiModified: checkAiModified(tableLines.join('\n')),
        })
        continue
      }
    }

    // 引用區塊 >
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      const qText = quoteLines.join(' ')
      blocks.push({
        id: `quote-${i}`,
        type: 'blockquote',
        text: qText,
        isAiModified: checkAiModified(qText),
      })
      continue
    }

    // 清單 (- / * / 1.)
    if (/^(\s*[-*•]|\s*\d+\.)\s+/.test(line)) {
      const items: Array<{ checked: boolean | null; text: string }> = []
      while (i < lines.length && /^(\s*[-*•]|\s*\d+\.)\s+/.test(lines[i])) {
        const rawItem = lines[i].replace(/^(\s*[-*•]|\s*\d+\.)\s+/, '').trim()
        if (rawItem.startsWith('[x] ') || rawItem.startsWith('[X] ')) {
          items.push({ checked: true, text: rawItem.slice(4) })
        } else if (rawItem.startsWith('[ ] ')) {
          items.push({ checked: false, text: rawItem.slice(4) })
        } else {
          items.push({ checked: null, text: rawItem })
        }
        i++
      }
      blocks.push({
        id: `list-${i}`,
        type: 'list',
        items,
        isAiModified: checkAiModified(items.map((it) => it.text).join(' ')),
      })
      continue
    }

    // 一般段落
    const paraLines: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('|') &&
      !lines[i].trim().startsWith('>') &&
      !/^---+$/.test(lines[i].trim()) &&
      !/^(\s*[-*•]|\s*\d+\.)\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim())
      i++
    }
    const pText = paraLines.join(' ')
    blocks.push({
      id: `p-${i}`,
      type: 'paragraph',
      text: pText,
      isAiModified: checkAiModified(pText),
    })
  }

  return blocks
})
</script>

<template>
  <div class="md-render-root">
    <template v-for="block in parsedBlocks" :key="block.id">
      <!-- YAML Frontmatter 摘要列（精簡橫向屬性列） -->
      <div
        v-if="block.type === 'frontmatter' && block.metaPairs"
        class="md-frontmatter-card"
      >
        <div class="md-fm-grid">
          <div
            v-for="pair in block.metaPairs"
            :key="pair.key"
            class="md-fm-item"
          >
            <span class="md-fm-key">{{ pair.key }}</span>
            <span class="md-fm-val mono-num">{{ pair.val }}</span>
          </div>
        </div>
      </div>

      <!-- H1 -->
      <h1
        v-else-if="block.type === 'h1'"
        :id="block.id"
        class="md-h1"
        :class="{ 'ai-diff-highlight': block.isAiModified }"
      >
        <template
          v-for="(seg, sIdx) in tokenizeInline(block.text || '')"
          :key="sIdx"
        >
          <code v-if="seg.type === 'code'" class="md-inline-code">{{
            seg.text
          }}</code>
          <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
          <mark v-else-if="seg.type === 'highlight'" class="md-mark">{{
            seg.text
          }}</mark>
          <span v-else>{{ seg.text }}</span>
        </template>
      </h1>

      <!-- H2 -->
      <h2
        v-else-if="block.type === 'h2'"
        :id="block.id"
        class="md-h2"
        :class="{ 'ai-diff-highlight': block.isAiModified }"
      >
        <template
          v-for="(seg, sIdx) in tokenizeInline(block.text || '')"
          :key="sIdx"
        >
          <code v-if="seg.type === 'code'" class="md-inline-code">{{
            seg.text
          }}</code>
          <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
          <mark v-else-if="seg.type === 'highlight'" class="md-mark">{{
            seg.text
          }}</mark>
          <span v-else>{{ seg.text }}</span>
        </template>
      </h2>

      <!-- H3 / H4 -->
      <h3
        v-else-if="block.type === 'h3' || block.type === 'h4'"
        :id="block.id"
        class="md-h3"
        :class="{ 'ai-diff-highlight': block.isAiModified }"
      >
        <template
          v-for="(seg, sIdx) in tokenizeInline(block.text || '')"
          :key="sIdx"
        >
          <code v-if="seg.type === 'code'" class="md-inline-code">{{
            seg.text
          }}</code>
          <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
          <mark v-else-if="seg.type === 'highlight'" class="md-mark">{{
            seg.text
          }}</mark>
          <span v-else>{{ seg.text }}</span>
        </template>
      </h3>

      <!-- 分隔線 -->
      <hr v-else-if="block.type === 'hr'" class="md-hr" />

      <!-- 引用區塊 -->
      <blockquote
        v-else-if="block.type === 'blockquote'"
        class="md-blockquote"
        :class="{ 'ai-diff-highlight': block.isAiModified }"
      >
        <template
          v-for="(seg, sIdx) in tokenizeInline(block.text || '')"
          :key="sIdx"
        >
          <code v-if="seg.type === 'code'" class="md-inline-code">{{
            seg.text
          }}</code>
          <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
          <mark v-else-if="seg.type === 'highlight'" class="md-mark">{{
            seg.text
          }}</mark>
          <span v-else>{{ seg.text }}</span>
        </template>
      </blockquote>

      <!-- 程式碼區塊 -->
      <div
        v-else-if="block.type === 'codeblock'"
        class="md-codeblock-wrap"
        :class="{ 'ai-diff-highlight': block.isAiModified }"
      >
        <div class="md-codeblock-header">
          <span class="mono-num">{{ block.lang?.toUpperCase() || 'CODE' }}</span>
          <span v-if="block.isAiModified" class="cr-badge cr-badge-emerald">
            AI MODIFIED
          </span>
        </div>
        <pre class="md-pre"><code>{{ block.text }}</code></pre>
      </div>

      <!-- 表格 -->
      <div
        v-else-if="block.type === 'table'"
        class="md-table-wrap"
        :class="{ 'ai-diff-highlight': block.isAiModified }"
      >
        <table class="md-table">
          <thead>
            <tr>
              <th v-for="(h, hIdx) in block.headers" :key="hIdx">
                <template
                  v-for="(seg, sIdx) in tokenizeInline(h)"
                  :key="sIdx"
                >
                  <code v-if="seg.type === 'code'" class="md-inline-code">{{
                    seg.text
                  }}</code>
                  <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
                  <span v-else>{{ seg.text }}</span>
                </template>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, rIdx) in block.rows" :key="rIdx">
              <td v-for="(cell, cIdx) in row" :key="cIdx">
                <template
                  v-for="(seg, sIdx) in tokenizeInline(cell)"
                  :key="sIdx"
                >
                  <code v-if="seg.type === 'code'" class="md-inline-code">{{
                    seg.text
                  }}</code>
                  <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
                  <mark v-else-if="seg.type === 'highlight'" class="md-mark">{{
                    seg.text
                  }}</mark>
                  <span v-else>{{ seg.text }}</span>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 列表與檢核清單 -->
      <ul
        v-else-if="block.type === 'list'"
        class="md-list"
        :class="{ 'ai-diff-highlight': block.isAiModified }"
      >
        <li
          v-for="(item, lIdx) in block.items"
          :key="lIdx"
          class="md-list-item"
        >
          <span
            v-if="item.checked !== null"
            class="md-checkbox"
            :class="{ 'is-checked': item.checked }"
          >
            {{ item.checked ? 'v' : '-' }}
          </span>
          <span class="md-list-text">
            <template
              v-for="(seg, sIdx) in tokenizeInline(item.text)"
              :key="sIdx"
            >
              <code v-if="seg.type === 'code'" class="md-inline-code">{{
                seg.text
              }}</code>
              <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
              <mark v-else-if="seg.type === 'highlight'" class="md-mark">{{
                seg.text
              }}</mark>
              <span v-else>{{ seg.text }}</span>
            </template>
          </span>
        </li>
      </ul>

      <!-- 一般段落 -->
      <p
        v-else
        class="md-p"
        :class="{ 'ai-diff-highlight': block.isAiModified }"
      >
        <template
          v-for="(seg, sIdx) in tokenizeInline(block.text || '')"
          :key="sIdx"
        >
          <code v-if="seg.type === 'code'" class="md-inline-code">{{
            seg.text
          }}</code>
          <strong v-else-if="seg.type === 'bold'">{{ seg.text }}</strong>
          <mark v-else-if="seg.type === 'highlight'" class="md-mark">{{
            seg.text
          }}</mark>
          <span v-else>{{ seg.text }}</span>
        </template>
      </p>
    </template>
  </div>
</template>

<style scoped>
.md-render-root {
  color: var(--text-primary);
  font-size: 13.5px;
  line-height: 1.68;
}

.md-frontmatter-card {
  background: #141418;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 7px 12px;
  margin-bottom: 12px;
}

.md-fm-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
}

.md-fm-item {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  font-size: 11.5px;
}

.md-fm-key {
  color: var(--text-muted);
  font-family: var(--font-mono);
}

.md-fm-val {
  color: var(--text-secondary);
  font-weight: 500;
}

.md-h1 {
  font-size: 17.5px;
  font-weight: 700;
  color: #fafafa;
  margin: 0 0 12px 0;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-subtle);
  letter-spacing: -0.01em;
}

.md-h2 {
  font-size: 14.5px;
  font-weight: 600;
  color: #f4f4f5;
  margin: 18px 0 8px 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.md-h3 {
  font-size: 13.5px;
  font-weight: 600;
  color: #e4e4e7;
  margin: 14px 0 6px 0;
}

.md-hr {
  border: none;
  border-top: 1px solid var(--border-subtle);
  margin: 14px 0;
}

.md-blockquote {
  margin: 10px 0;
  padding: 8px 12px;
  background: #141418;
  border-left: 2px solid var(--border-strong);
  border-radius: 0 6px 6px 0;
  color: var(--text-secondary);
}

.md-codeblock-wrap {
  margin: 10px 0;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  overflow: hidden;
  background: #0c0c0e;
}

.md-codeblock-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 12px;
  background: #141418;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 10.5px;
  color: var(--text-muted);
}

.md-pre {
  margin: 0;
  padding: 10px 12px;
  overflow-x: auto;
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.55;
  color: #e4e4e7;
}

.md-inline-code {
  font-family: var(--font-mono);
  font-size: 12px;
  background: #1a1a20;
  border: 1px solid #2a2a32;
  color: #e4e4e7;
  padding: 1px 5px;
  border-radius: 4px;
}

.md-mark {
  background: rgba(250, 204, 21, 0.25);
  color: #fef08a;
  padding: 0 3px;
  border-radius: 3px;
}

.md-table-wrap {
  margin: 10px 0;
  overflow-x: auto;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
}

.md-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}

.md-table th,
.md-table td {
  padding: 7px 10px;
  border-bottom: 1px solid var(--border-subtle);
  border-right: 1px solid var(--border-subtle);
  text-align: left;
  vertical-align: top;
}

.md-table th {
  background: #141418;
  color: var(--text-secondary);
  font-weight: 600;
  white-space: nowrap;
}

.md-table tr:hover td {
  background: rgba(255, 255, 255, 0.02);
}

.md-list {
  margin: 6px 0 10px 0;
  padding-left: 6px;
  list-style: none;
}

.md-list-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 5px;
}

.md-list-item::before {
  content: '·';
  color: var(--text-muted);
  font-weight: 700;
  font-size: 14px;
  line-height: 1.5;
}

.md-checkbox {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  border-radius: 3px;
  font-size: 10.5px;
  font-weight: 700;
  background: #1c1c22;
  color: var(--text-muted);
  margin-top: 3px;
  flex-shrink: 0;
}

.md-checkbox.is-checked {
  background: rgba(16, 185, 129, 0.16);
  color: #6ee7b7;
  border: 1px solid rgba(52, 211, 153, 0.35);
}

.md-p {
  margin: 7px 0;
  color: #d4d4d8;
}
</style>
