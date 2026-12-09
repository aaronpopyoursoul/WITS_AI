/**
 * 流水線階段與人工簽核關卡代號型別
 */
export type PipelineStageId =
  | 'S1'
  | 'S2'
  | 'GATE_1'
  | 'S3'
  | 'S4'
  | 'S5'
  | 'S6'
  | 'GATE_2'
  | 'GATE_3'
  | 'ARCHIVED'

/**
 * 單一作業站點產出檔案狀態介面
 */
export interface StationFileStatus {
  /** 站點代號 (S1 ~ S6) */
  stationId: string
  /** 站點完整名稱 */
  name: string
  /** 相對於專案根目錄之檔案路徑 */
  filePath: string
  /** 本地檔案是否已存在 */
  exists: boolean
  /** 最後修改時間 (ISO-8601) */
  updatedAt: string
  /** 檔案內容 SHA-256 前 12 碼摘要 */
  sha256: string
  /** 檔案位元組大小 */
  size: number
  /** 站點完成狀態 */
  status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING'
}

/**
 * 工單審核與推進歷程單筆紀錄介面
 */
export interface AuditEntry {
  /** 時間戳記 (ISO-8601 +08:00) */
  timestamp: string
  /** 站點或關卡代號 (如 S1, GATE_1, GATE_2) */
  stage: string
  /** 執行動作 (ADVANCE / APPROVED / REJECTED / CREATED) */
  action: string
  /** 操作與簽核人員 (固定為 PM Aaron) */
  operator: string
  /** 簽核備註或退回修改意見 */
  comment: string
}

/**
 * 需求單 / 變更工單完整狀態介面
 */
export interface PipelineTicket {
  /** 工單單號 (如 CR-2026-001, NEW-2026-001) */
  ticketId: string
  /** 目標業務功能代號 (如 INS01010, POS02010) */
  featureId: string
  /** 單據類型 */
  ticketType: 'NEW_FEATURE' | 'CHANGE_REQUEST' | string
  /** 工單標題 */
  title: string
  /** 優先級別 */
  priority: string
  /** 提出單位角色 */
  requesterRole: string
  /** 目前所在站點或簽核關卡 */
  currentStage: PipelineStageId
  /** 目前所在關卡中文名稱 */
  currentStageLabel: string
  /** 是否已完成結案歸檔 */
  isArchived?: boolean
  /** 歸檔時間戳記 */
  archivedAt?: string
  /** 合併更新之主規格書路徑 */
  mergedSpecPath?: string
  /** 工單根目錄相對路徑 (例如 openspec/changes/CR-2026-001 或 openspec/changes/archive/NEW-2026-001) */
  baseDir?: string
  /** 負責 PM (固定為 PM Aaron) */
  owner: string
  /** 累計退回重工次數 */
  reworkCount: number
  /** 工單建立時間戳記 (ISO-8601 +08:00) */
  createdAt?: string
  /** 最後更新時間 */
  updatedAt: string
  /** 工單履歷主檔 .md 路徑 */
  recordPath: string
  /** 原始需求單 yaml 路徑 */
  ticketYamlPath: string
  /** 六大作業標準站點產出狀態清單 */
  stations: StationFileStatus[]
  /** 過往簽核與退回審核歷程 */
  auditHistory: AuditEntry[]
}

/**
 * 流水線事件紀錄 (對應 logs/pipeline-events.jsonl)
 */
export interface PipelineEventRecord {
  eventId: string
  ticketId: string
  featureId: string
  stationId: string
  status: string
  approvalGate: string
  reviewer?: string
  startedAt: string
  completedAt: string
  durationSeconds: number
  reworkCount: number
  requiresTableChange: boolean
  outputs: string[]
  checkResults: {
    namingCheck: string
    layerIsolationCheck: string
    tableStructureCheck: string
    testLockCheck: string
  }
  note: string
}

/**
 * 本地檔案樹節點資訊介面
 */
export interface WorkspaceFileItem {
  /** 相對於專案根目錄之路徑 */
  path: string
  /** 檔案名稱 */
  name: string
  /** 分類目錄 (docs / specs / changes / skills / logs) */
  category: string
  /** 檔案大小 (bytes) */
  size: number
  /** 最後修改時間 */
  updatedAt: string
}

/**
 * 讀取本地單一檔案之回應結構
 */
export interface LocalFilePayload {
  path: string
  content: string
  sha256: string
  updatedAt: string
  size: number
}

/**
 * Draw.io 流程圖轉化之互動節點介面
 */
export interface FlowDiagramNode {
  /** 節點唯一識別碼 */
  id: string
  /** 所屬層級 (LAYER_1_BASE / LAYER_2_STATIONS / LAYER_3_GATES) */
  layer: 'LAYER_1_BASE' | 'LAYER_2_STATIONS' | 'LAYER_3_GATES'
  /** 節點類型標籤 */
  badge: string
  /** 節點主標題 */
  title: string
  /** 節點副標題或英文代碼 */
  subtitle: string
  /** 負責角色 */
  role: string
  /** 重點工作項目 */
  bullets: string[]
  /** 產出檔案清單 */
  outputs: string[]
  /** 點擊時預設載入於側邊抽屜的本地 .md 檔案路徑 */
  targetMdPath: string
  /** 關聯之其他可切換 .md 檔案清單 */
  relatedMdPaths: Array<{ label: string; path: string }>
  /** 工程信號色彩主題 */
  accentColor: 'sky' | 'emerald' | 'amber' | 'violet' | 'rose' | 'teal' | 'indigo'
  /** 若對應流水線站點或關卡則標註代號 */
  stageId?: PipelineStageId
}
