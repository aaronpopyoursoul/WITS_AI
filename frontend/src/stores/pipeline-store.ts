import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type {
  PipelineTicket,
  PipelineEventRecord,
  WorkspaceFileItem,
  LocalFilePayload,
  PipelineStageId,
} from '@/types/pipeline'

/**
 * 交付流水線與本地檔案即時讀寫中控 Store
 *
 * 負責與 Vite Dev Server Middleware (/api/fs/* 與 /api/pipeline/*) 通訊，
 * 確保所有 .md 編輯、站點推進與 Gate 1/2/3 簽核/退回皆 100% 即時寫回本地磁碟。
 */
export const usePipelineStore = defineStore('pipeline', () => {
  const operator = ref('PM Aaron')
  const tickets = ref<PipelineTicket[]>([])
  const events = ref<PipelineEventRecord[]>([])
  const workspaceFiles = ref<WorkspaceFileItem[]>([])
  const selectedTicketId = ref<string>('CR-2026-002')
  const isLoading = ref(false)
  const isSaving = ref(false)
  const lastSyncInfo = ref<{
    path: string
    sha256: string
    timestamp: string
    actionLabel: string
  } | null>(null)
  const errorBanner = ref<string>('')

  /** 目前選取的工單物件 */
  const activeTicket = computed<PipelineTicket | undefined>(() =>
    tickets.value.find((t) => t.ticketId === selectedTicketId.value) || tickets.value[0]
  )

  /**
   * 載入全域流水線工單狀態與事件紀錄
   */
  async function fetchPipelineState(): Promise<void> {
    isLoading.value = true
    errorBanner.value = ''
    try {
      const resp = await fetch('/api/pipeline/state')
      if (!resp.ok) {
        throw new Error(`讀取流水線狀態失敗 (${resp.status})`)
      }
      const data = (await resp.json()) as {
        operator: string
        tickets: PipelineTicket[]
        events: PipelineEventRecord[]
      }
      tickets.value = data.tickets
      events.value = data.events
      if (
        data.tickets.length > 0 &&
        !data.tickets.some((t) => t.ticketId === selectedTicketId.value)
      ) {
        selectedTicketId.value = data.tickets[0].ticketId
      }
    } catch (err) {
      errorBanner.value = err instanceof Error ? err.message : String(err)
    } finally {
      isLoading.value = false
    }
  }

  /**
   * 載入工作區所有可讀寫檔案樹清單
   */
  async function fetchWorkspaceTree(): Promise<void> {
    try {
      const resp = await fetch('/api/fs/tree')
      if (!resp.ok) return
      const data = (await resp.json()) as { files: WorkspaceFileItem[] }
      workspaceFiles.value = data.files
    } catch {
      // ignore tree scan error
    }
  }

  /**
   * 即時讀取本地磁碟指定檔案內容
   *
   * @param relPath 相對於專案根目錄的檔案路徑
   */
  async function readFileFromDisk(relPath: string): Promise<LocalFilePayload> {
    const resp = await fetch(`/api/fs/file?path=${encodeURIComponent(relPath)}`)
    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({ error: 'File read error' }))
      throw new Error(errData.error || `無法讀取檔案 ${relPath}`)
    }
    return (await resp.json()) as LocalFilePayload
  }

  /**
   * 即時將內容寫回本地磁碟檔案
   *
   * @param relPath 相對於專案根目錄的檔案路徑
   * @param content 欲寫入之 UTF-8 檔案內容
   * @param actionLabel 顯示於頂部狀態列的操作說明
   */
  async function writeFileToDisk(
    relPath: string,
    content: string,
    actionLabel = '已存檔寫回本地磁碟'
  ): Promise<LocalFilePayload> {
    isSaving.value = true
    errorBanner.value = ''
    try {
      const resp = await fetch('/api/fs/file', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: relPath, content }),
      })
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({ error: 'File write error' }))
        throw new Error(errData.error || `無法寫入檔案 ${relPath}`)
      }
      const saved = (await resp.json()) as {
        ok: boolean
        path: string
        sha256: string
        updatedAt: string
        size: number
      }
      lastSyncInfo.value = {
        path: saved.path,
        sha256: saved.sha256.slice(0, 10),
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        actionLabel,
      }
      await Promise.all([fetchPipelineState(), fetchWorkspaceTree()])
      return {
        path: saved.path,
        content,
        sha256: saved.sha256,
        updatedAt: saved.updatedAt,
        size: saved.size,
      }
    } finally {
      isSaving.value = false
    }
  }

  /**
   * 執行流水線站點推進、退回上一關或人工簽核關卡 (GATE 1 / GATE 2 / GATE 3) 簽核送出 / 退回
   */
  async function executePipelineAction(payload: {
    ticketId: string
    action:
      | 'ADVANCE_STATION'
      | 'RETURN_STATION'
      | 'APPROVE_GATE'
      | 'REJECT_GATE'
      | 'SET_STAGE'
    stationOrGate: PipelineStageId | string
    targetStage?: PipelineStageId | string
    comment?: string
    filePath?: string
    fileContent?: string
  }): Promise<PipelineTicket> {
    isSaving.value = true
    errorBanner.value = ''
    try {
      const resp = await fetch('/api/pipeline/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({ error: 'Pipeline action failed' }))
        throw new Error(errData.error || '執行流水線動作失敗')
      }
      const data = (await resp.json()) as {
        ok: boolean
        ticket: PipelineTicket
      }
      const idx = tickets.value.findIndex((t) => t.ticketId === data.ticket.ticketId)
      if (idx >= 0) {
        tickets.value[idx] = data.ticket
      } else {
        tickets.value.push(data.ticket)
      }
      lastSyncInfo.value = {
        path: data.ticket.recordPath,
        sha256: payload.action,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        actionLabel:
          payload.action === 'APPROVE_GATE'
            ? `PM Aaron 已簽核通過 ${payload.stationOrGate} → 推進至 ${data.ticket.currentStage}`
            : payload.action === 'REJECT_GATE' || payload.action === 'RETURN_STATION'
              ? `PM Aaron 已將 ${payload.stationOrGate} 退回至 ${data.ticket.currentStage}（原站點內容已保留）`
              : `已推進工單 ${payload.ticketId} 至 ${data.ticket.currentStage}`,
      }
      void fetchWorkspaceTree()
      return data.ticket
    } finally {
      isSaving.value = false
    }
  }

  /**
   * 建立新需求單或變更工單並初始化本地資料夾
   */
  async function createNewTicket(payload: {
    ticketId: string
    featureId: string
    ticketType: 'NEW_FEATURE' | 'CHANGE_REQUEST'
    title: string
    priority?: string
    requesterRole?: string
    businessBackground?: string
  }): Promise<PipelineTicket> {
    isSaving.value = true
    errorBanner.value = ''
    try {
      const resp = await fetch('/api/pipeline/create-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({ error: '建立工單失敗' }))
        throw new Error(errData.error || '建立工單失敗')
      }
      const data = (await resp.json()) as { ok: boolean; ticket: PipelineTicket }
      const existingIdx = tickets.value.findIndex((t) => t.ticketId === data.ticket.ticketId)
      if (existingIdx >= 0) {
        tickets.value[existingIdx] = data.ticket
      } else {
        tickets.value.push(data.ticket)
        tickets.value.sort((a, b) => a.ticketId.localeCompare(b.ticketId))
      }
      selectedTicketId.value = data.ticket.ticketId
      lastSyncInfo.value = {
        path: data.ticket.recordPath,
        sha256: 'INIT_TICKET',
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        actionLabel: `已於本地建立工單目錄 ${data.ticket.ticketId}`,
      }
      void fetchWorkspaceTree()
      return data.ticket
    } finally {
      isSaving.value = false
    }
  }

  /**
   * 刪除指定工單目錄與測試資料（02站工單刪除功能）
   */
  async function deleteTicket(ticketId: string): Promise<void> {
    isSaving.value = true
    errorBanner.value = ''
    try {
      const resp = await fetch('/api/pipeline/delete-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId }),
      })
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({ error: '刪除工單失敗' }))
        throw new Error(errData.error || `無法刪除工單 ${ticketId}`)
      }
      lastSyncInfo.value = {
        path: `openspec/changes/${ticketId}`,
        sha256: 'DELETE_TICKET',
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        actionLabel: `已刪除工單目錄 ${ticketId}`,
      }
      await Promise.all([fetchPipelineState(), fetchWorkspaceTree()])
    } finally {
      isSaving.value = false
    }
  }

  return {
    operator,
    tickets,
    events,
    workspaceFiles,
    selectedTicketId,
    activeTicket,
    isLoading,
    isSaving,
    lastSyncInfo,
    errorBanner,
    fetchPipelineState,
    fetchWorkspaceTree,
    readFileFromDisk,
    writeFileToDisk,
    executePipelineAction,
    createNewTicket,
    deleteTicket,
  }
})
