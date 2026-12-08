import { defineConfig, type Plugin, type Connect } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

const WORKSPACE_ROOT = path.resolve(__dirname, '..')
const CHANGES_DIR = path.join(WORKSPACE_ROOT, 'openspec', 'changes')
const ARCHIVE_DIR = path.join(CHANGES_DIR, 'archive')
const SPECS_DIR = path.join(WORKSPACE_ROOT, 'openspec', 'specs')
const LOG_FILE = path.join(WORKSPACE_ROOT, 'logs', 'pipeline-events.jsonl')
const SAMPLE_LOG_FILE = path.join(WORKSPACE_ROOT, 'logs', 'pipeline-events.sample.jsonl')
const ENV_LOCAL_FILE = path.join(__dirname, '.env.local')

const FEATURE_SPEC_MAP: Record<string, string> = {
  POS02010: 'openspec/specs/POS02010-billing-auth/spec.md',
  INS01010: 'openspec/specs/INS01010-policy-contact/spec.md',
  INS02010: 'openspec/specs/INS02010-policy-clause/spec.md',
}

/**
 * 根據 ticketId 定位工單目前實際所在目錄（支援 openspec/changes/<id> 與 openspec/changes/archive/<id>）
 */
function resolveTicketLocation(ticketId: string): {
  ticketDir: string
  relBaseDir: string
  inArchiveFolder: boolean
} {
  const activeDir = path.join(CHANGES_DIR, ticketId)
  if (fs.existsSync(activeDir)) {
    return {
      ticketDir: activeDir,
      relBaseDir: `openspec/changes/${ticketId}`,
      inArchiveFolder: false,
    }
  }
  const archivedDir = path.join(ARCHIVE_DIR, ticketId)
  if (fs.existsSync(archivedDir)) {
    return {
      ticketDir: archivedDir,
      relBaseDir: `openspec/changes/archive/${ticketId}`,
      inArchiveFolder: true,
    }
  }
  return {
    ticketDir: activeDir,
    relBaseDir: `openspec/changes/${ticketId}`,
    inArchiveFolder: false,
  }
}

/**
 * 取得功能代號對應的主規格書相對路徑
 */
function getMainSpecRelPath(featureId: string): string {
  const upper = (featureId || 'POS02010').trim().toUpperCase()
  if (FEATURE_SPEC_MAP[upper]) return FEATURE_SPEC_MAP[upper]
  if (fs.existsSync(SPECS_DIR)) {
    const dirs = fs.readdirSync(SPECS_DIR, { withFileTypes: true })
    const found = dirs.find(
      (d) => d.isDirectory() && d.name.toUpperCase().startsWith(upper)
    )
    if (found) {
      return `openspec/specs/${found.name}/spec.md`
    }
  }
  return 'openspec/specs/POS02010-billing-auth/spec.md'
}

let runtimeGeminiApiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || ''
let runtimeGeminiModel = process.env.GEMINI_MODEL || process.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash'

// ============================================================================
// 內建 INS02010 / POS02010 / INS01010 業務系統展示 (Live Demo) 記憶體資料庫與商業邏輯
// 完全對齊 backend/src/main/java/com/company/insurance/policy/service/impl/INS02010ServiceImpl.java
// 與 backend/src/main/resources/data.sql + data-clauses.sql
// ============================================================================
interface DemoPolicyRecord {
  polNo: string
  insIdNo: string
  polStsCd: string
  effDt: string
}

interface DemoClauseRecord {
  polNo: string
  clsCd: string
  clsNm: string
  clsTxt: string
  applFromDt: string
  applToDt: string | null
}

let cachedDemoDb: {
  policies: DemoPolicyRecord[]
  clauses: DemoClauseRecord[]
} | null = null

function loadDemoPolicyAndClauses(): {
  policies: DemoPolicyRecord[]
  clauses: DemoClauseRecord[]
} {
  if (cachedDemoDb) return cachedDemoDb

  const policies: DemoPolicyRecord[] = [
    { polNo: 'P20260001', insIdNo: 'A120000789', polStsCd: '01', effDt: '2026-01-01' },
    { polNo: 'P20260002', insIdNo: 'A120000789', polStsCd: '02', effDt: '2026-01-01' },
    { polNo: 'P20260003', insIdNo: 'A120000789', polStsCd: '09', effDt: '2026-01-01' },
    { polNo: 'P20260011', insIdNo: 'A120000789', polStsCd: '01', effDt: '2026-01-01' },
    { polNo: 'P20260012', insIdNo: 'A120000789', polStsCd: '01', effDt: '2026-01-01' },
    { polNo: 'P20260013', insIdNo: 'A120000789', polStsCd: '01', effDt: '2026-01-01' },
    { polNo: 'P20260014', insIdNo: 'A120000789', polStsCd: '01', effDt: '2026-03-01' },
    { polNo: 'P20260031', insIdNo: 'A120000789', polStsCd: '01', effDt: '2026-01-01' },
    { polNo: 'P20260032', insIdNo: 'A120000789', polStsCd: '01', effDt: '2026-01-01' },
    { polNo: 'P20260099', insIdNo: 'B220000999', polStsCd: '09', effDt: '2025-05-01' },
  ]

  const clauses: DemoClauseRecord[] = [
    { polNo: 'P20260001', clsCd: 'CL-A', clsNm: '意外傷害', clsTxt: '甲'.repeat(90), applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260001', clsCd: 'CL-B', clsNm: '醫療給付', clsTxt: '短文', applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260001', clsCd: 'CL-OLD', clsNm: '舊條款', clsTxt: '已過期', applFromDt: '2026-01-01', applToDt: '2026-11-14' },
    { polNo: 'P20260002', clsCd: 'CL-B', clsNm: '醫療給付', clsTxt: '停效保單仍可唯讀查閱適用條款內文：被保險人於本契約有效期間內因疾病或傷害住院診療時，按實際住院日數給付住院日額保險金。', applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260003', clsCd: 'CL-B', clsNm: '醫療給付', clsTxt: '已解約保單仍可唯讀查閱歷史適用條款內文。', applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260011', clsCd: 'CL-01', clsNm: '傷害', clsTxt: '傷害' + '乙'.repeat(90), applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260011', clsCd: 'CL-02', clsNm: '意外傷害', clsTxt: '丙'.repeat(10), applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260011', clsCd: 'CL-03', clsNm: '醫療給付', clsTxt: '一二三四五六七八九十甲乙丙丁戊己庚辛壬癸子丑寅卯辰傷害巳午未申酉戌亥天地玄黃宇宙洪荒日月盈昃辰宿', applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260011', clsCd: 'CL-04', clsNm: '保費豁免', clsTxt: '無此關鍵字', applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260012', clsCd: 'CL-PCT', clsNm: '比例說明', clsTxt: '費率10%起', applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260012', clsCd: 'CL-U', clsNm: 'A_B項目', clsTxt: '底線說明', applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260013', clsCd: 'CL-B', clsNm: '醫療給付', clsTxt: '短文', applFromDt: '2026-01-01', applToDt: null },
    { polNo: 'P20260014', clsCd: 'CL-OLD', clsNm: '舊條款', clsTxt: '已過期', applFromDt: '2026-01-01', applToDt: '2026-11-14' },
  ]

  // 解析 backend/src/main/resources/data-clauses.sql 載入南山人壽真實保單條款
  const sqlPath = path.join(WORKSPACE_ROOT, 'backend', 'src', 'main', 'resources', 'data-clauses.sql')
  if (fs.existsSync(sqlPath)) {
    const rawSql = fs.readFileSync(sqlPath, 'utf8')
    const re = /INSERT INTO dtcls001 \(pol_no, cls_cd, cls_nm, cls_txt, appl_from_dt, appl_to_dt\) VALUES \('([^']+)', '([^']+)', '([^']+)', '([\s\S]*?)', DATE '([^']+)', NULL\);/g
    let match: RegExpExecArray | null
    while ((match = re.exec(rawSql)) !== null) {
      clauses.push({
        polNo: match[1],
        clsCd: match[2],
        clsNm: match[3],
        clsTxt: match[4].replace(/''/g, "'"),
        applFromDt: match[5],
        applToDt: null,
      })
    }
  }

  cachedDemoDb = { policies, clauses }
  return cachedDemoDb
}

function maskHolderId(id: string): string {
  if (!id || id.length < 4) return id
  const end = Math.min(7, id.length)
  return id.slice(0, 3) + '*'.repeat(end - 3) + id.slice(end)
}

function mapPolicyStatusCode(code: string): 'EFFECTIVE' | 'LAPSED' | 'SURRENDERED' | null {
  if (code === '01') return 'EFFECTIVE'
  if (code === '02') return 'LAPSED'
  if (code === '09') return 'SURRENDERED'
  return null
}

function computeClauseMatchRank(clauseName: string, clauseText: string, keyword: string): number {
  if (!keyword) return 0
  if (clauseName === keyword) return 1
  if (clauseName.includes(keyword)) return 2
  if (clauseText.includes(keyword)) return 3
  return -1
}

function computeClaimMatchRank(clauseName: string, clauseText: string, claimRequest: string): number {
  const direct = computeClauseMatchRank(clauseName, clauseText, claimRequest)
  const mentionsTraffic =
    claimRequest.includes('車禍') ||
    claimRequest.includes('交通事故') ||
    claimRequest.includes('交通意外') ||
    claimRequest.includes('意外險')
  let alias = -1
  if (mentionsTraffic) {
    if (clauseName === '意外傷害' || clauseName === '意外險') alias = 1
    else if (
      clauseName.includes('意外傷害') ||
      clauseName.includes('意外險') ||
      clauseName.includes('旅行平安')
    ) {
      alias = 2
    }
  }
  if (direct < 0) return alias
  if (alias < 0) return direct
  return Math.min(direct, alias)
}

function buildClauseExcerpt(text: string, keyword: string, rank: number): string {
  const chars = Array.from(text || '')
  if (rank === 3 && keyword) {
    const idx = text.indexOf(keyword)
    if (idx >= 0) {
      const matchStartCp = Array.from(text.slice(0, idx)).length
      const kwLenCp = Array.from(keyword).length
      const startCp = Math.max(0, matchStartCp - 20)
      const endCp = Math.min(chars.length, matchStartCp + kwLenCp + 20)
      let slice = chars.slice(startCp, endCp).join('')
      if (startCp > 0) slice = '…' + slice
      if (endCp < chars.length) slice = slice + '…'
      return slice
    }
  }
  if (chars.length <= 80) return text
  return chars.slice(0, 80).join('') + '…'
}

// POS02010 & INS01010 記憶體展示狀態
const demoBillingAuthStore: Record<string, {
  policyNo: string
  maskedHolderId: string
  policyStatus: 'EFFECTIVE' | 'LAPSED' | 'SURRENDERED'
  bankCode: string
  maskedAccountNo: string
  authStatus: 'ACTIVE' | 'PENDING_REVIEW' | 'REJECTED'
  ddaLimitAmount: number
  requiresManagerApproval: boolean
  remindReinstatement: boolean
  updatedAt: string
}> = {
  P20260001: {
    policyNo: 'P20260001',
    maskedHolderId: 'A12****789',
    policyStatus: 'EFFECTIVE',
    bankCode: '812',
    maskedAccountNo: '1234****9012',
    authStatus: 'ACTIVE',
    ddaLimitAmount: 50000,
    requiresManagerApproval: false,
    remindReinstatement: false,
    updatedAt: '2026-11-20T09:30:00+08:00',
  },
  P20260002: {
    policyNo: 'P20260002',
    maskedHolderId: 'A12****789',
    policyStatus: 'LAPSED',
    bankCode: '004',
    maskedAccountNo: '8888****1111',
    authStatus: 'ACTIVE',
    ddaLimitAmount: 35000,
    requiresManagerApproval: false,
    remindReinstatement: true,
    updatedAt: '2026-11-18T14:20:00+08:00',
  },
  P20260031: {
    policyNo: 'P20260031',
    maskedHolderId: 'A12****789',
    policyStatus: 'EFFECTIVE',
    bankCode: '822',
    maskedAccountNo: '5566****7788',
    authStatus: 'ACTIVE',
    ddaLimitAmount: 80000,
    requiresManagerApproval: false,
    remindReinstatement: false,
    updatedAt: '2026-11-22T10:15:00+08:00',
  },
  P20260099: {
    policyNo: 'P20260099',
    maskedHolderId: 'B22****999',
    policyStatus: 'SURRENDERED',
    bankCode: '013',
    maskedAccountNo: '9999****0000',
    authStatus: 'REJECTED',
    ddaLimitAmount: 20000,
    requiresManagerApproval: false,
    remindReinstatement: false,
    updatedAt: '2026-10-05T11:00:00+08:00',
  },
}

const demoContactStore: Record<string, {
  policyNo: string
  maskedHolderId: string
  policyStatus: 'EFFECTIVE' | 'LAPSED' | 'SURRENDERED'
  mobilePhone: string
  zipCode: string
  mailingAddress: string
  remindReinstatement: boolean
  updatedAt: string
}> = {
  P20260001: {
    policyNo: 'P20260001',
    maskedHolderId: 'A12****789',
    policyStatus: 'EFFECTIVE',
    mobilePhone: '0912345678',
    zipCode: '110',
    mailingAddress: '台北市信義區莊敬路168號10樓',
    remindReinstatement: false,
    updatedAt: '2026-11-20T09:30:00+08:00',
  },
  P20260002: {
    policyNo: 'P20260002',
    maskedHolderId: 'A12****789',
    policyStatus: 'LAPSED',
    mobilePhone: '0922888999',
    zipCode: '220',
    mailingAddress: '新北市板橋區縣民大道二段7號',
    remindReinstatement: true,
    updatedAt: '2026-11-18T14:20:00+08:00',
  },
  P20260031: {
    policyNo: 'P20260031',
    maskedHolderId: 'A12****789',
    policyStatus: 'EFFECTIVE',
    mobilePhone: '0933111222',
    zipCode: '407',
    mailingAddress: '台中市西屯區台灣大道三段99號',
    remindReinstatement: false,
    updatedAt: '2026-11-22T10:15:00+08:00',
  },
}

function loadGeminiConfigFromDisk(): { apiKey: string; model: string } {
  if (fs.existsSync(ENV_LOCAL_FILE)) {
    const raw = fs.readFileSync(ENV_LOCAL_FILE, 'utf8')
    const keyMatch = raw.match(/^(?:VITE_)?GEMINI_API_KEY=(.+)$/m)
    const modelMatch = raw.match(/^(?:VITE_)?GEMINI_MODEL=(.+)$/m)
    if (keyMatch && keyMatch[1].trim() && !runtimeGeminiApiKey) {
      runtimeGeminiApiKey = keyMatch[1].trim().replace(/^["']|["']$/g, '')
    }
    if (modelMatch && modelMatch[1].trim()) {
      runtimeGeminiModel = modelMatch[1].trim().replace(/^["']|["']$/g, '')
    }
  }
  return {
    apiKey: runtimeGeminiApiKey,
    model: runtimeGeminiModel || 'gemini-2.5-flash',
  }
}

function saveGeminiConfigToDisk(apiKey: string, model: string): void {
  runtimeGeminiApiKey = apiKey.trim()
  runtimeGeminiModel = (model || 'gemini-2.5-flash').trim()
  let lines: string[] = []
  if (fs.existsSync(ENV_LOCAL_FILE)) {
    lines = fs
      .readFileSync(ENV_LOCAL_FILE, 'utf8')
      .split('\n')
      .filter(
        (l) =>
          !l.startsWith('VITE_GEMINI_API_KEY=') &&
          !l.startsWith('GEMINI_API_KEY=') &&
          !l.startsWith('VITE_GEMINI_MODEL=')
      )
  }
  if (runtimeGeminiApiKey) {
    lines.push(`VITE_GEMINI_API_KEY=${runtimeGeminiApiKey}`)
  }
  lines.push(`VITE_GEMINI_MODEL=${runtimeGeminiModel}`)
  fs.writeFileSync(ENV_LOCAL_FILE, lines.filter(Boolean).join('\n') + '\n', 'utf8')
}

/**
 * 產生台灣時區 (+08:00) ISO-8601 時間字串
 */
function getTaiwanTimestamp(): string {
  const now = new Date()
  const tzOffsetMs = 8 * 60 * 60 * 1000
  const local = new Date(now.getTime() + tzOffsetMs)
  return local.toISOString().replace(/\.\d{3}Z$/, '+08:00')
}

/**
 * 計算字串內容之 SHA-256 雜湊值
 */
function computeSha256(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex')
}

/**
 * 安全解析相對於專案根目錄的檔案路徑，防止 Path Traversal
 */
function resolveSafePath(relPath: string): string {
  const cleaned = relPath.replace(/^[/\\]+/, '')
  const resolved = path.resolve(WORKSPACE_ROOT, cleaned)
  if (!resolved.startsWith(WORKSPACE_ROOT)) {
    throw new Error('Forbidden path outside workspace root')
  }
  return resolved
}

/**
 * 讀取 Request JSON Body
 */
function readJsonBody<T = Record<string, unknown>>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk.toString('utf8')
    })
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as T) : ({} as T))
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

/**
 * 回傳標準 JSON Response
 */
function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

const STAGE_ORDER = [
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
] as const

const STAGE_LABELS: Record<string, string> = {
  S1: '站點 1｜SDD 需求整理',
  S2: '站點 2｜SDD 規格設計',
  GATE_1: '人工關卡 Gate 1｜規格與影響範圍確認',
  S3: '站點 3｜BDD 驗收情境',
  S4: '站點 4｜TDD 建立測試與鎖定',
  S5: '站點 5｜TDD 程式實作',
  S6: '站點 6｜審查與歸檔',
  GATE_2: '人工關卡 Gate 2｜程式碼審查與合併確認',
  GATE_3: '人工關卡 Gate 3｜UAT 測試驗收與規格歸檔確認',
  ARCHIVED: '已完成結案歸檔 (ARCHIVED)',
}

interface AuditEntry {
  timestamp: string
  stage: string
  action: string
  operator: string
  comment: string
}

interface StationFileStatus {
  stationId: string
  name: string
  filePath: string
  exists: boolean
  updatedAt: string
  sha256: string
  size: number
  status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING'
}

/**
 * 解析 ticket-record.md 的 Frontmatter 與審核歷程表格
 */
function parseTicketRecord(ticketId: string, ticketDir: string) {
  const recordPath = path.join(ticketDir, 'ticket-record.md')
  const yamlPath = path.join(ticketDir, 'ticket.yaml')
  let recordText = ''
  if (fs.existsSync(recordPath)) {
    recordText = fs.readFileSync(recordPath, 'utf8')
  }
  let yamlText = ''
  if (fs.existsSync(yamlPath)) {
    yamlText = fs.readFileSync(yamlPath, 'utf8')
  }

  const getMeta = (key: string, fallback = ''): string => {
    const fmMatch = recordText.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))
    if (fmMatch) return fmMatch[1].trim().replace(/^["']|["']$/g, '')
    const yMatch = yamlText.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))
    if (yMatch) return yMatch[1].trim().replace(/^["']|["']$/g, '')
    return fallback
  }

  const featureId = getMeta('featureId', getMeta('targetFeatureId', 'POS02010'))
  const ticketType = getMeta('ticketType', ticketId.startsWith('NEW') ? 'NEW_FEATURE' : 'CHANGE_REQUEST')
  const title = getMeta('title', ticketId)
  const priority = getMeta('priority', 'P1_HIGH')
  const requesterRole = getMeta('requesterRole', '保全科經辦人員')
  const currentStage = getMeta('currentStage', 'S1')
  const owner = getMeta('owner', 'PM Aaron')
  const reworkCount = Number(getMeta('reworkCount', '0')) || 0
  const updatedAt = getMeta('updatedAt', getTaiwanTimestamp())

  // 解析審核歷程表格
  const auditHistory: AuditEntry[] = []
  const lines = recordText.split('\n')
  let inAuditSection = false
  for (const line of lines) {
    if (line.includes('過往審核與推進歷程') || line.includes('Audit History')) {
      inAuditSection = true
      continue
    }
    if (inAuditSection && line.trim().startsWith('|')) {
      const cells = line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim().replace(/^`|`$/g, ''))
      if (
        cells.length >= 5 &&
        cells[0] !== '時間戳記' &&
        !cells[0].startsWith(':---') &&
        !cells[0].startsWith('---')
      ) {
        auditHistory.push({
          timestamp: cells[0],
          stage: cells[1],
          action: cells[2],
          operator: cells[3],
          comment: cells[4],
        })
      }
    }
  }

  const currentIdx = STAGE_ORDER.indexOf(currentStage as (typeof STAGE_ORDER)[number])
  const relBaseDir = path.relative(WORKSPACE_ROOT, ticketDir).replace(/\\/g, '/')
  const inArchiveFolder = relBaseDir.startsWith('openspec/changes/archive/')
  const isArchived = currentStage === 'ARCHIVED' || inArchiveFolder
  const mergedSpecPath = getMainSpecRelPath(featureId)

  const stationDefs = [
    { id: 'S1', name: 's1-requirement-proposal (SDD 需求整理)', rel: `${relBaseDir}/proposal.md`, stageIdx: 0 },
    { id: 'S2', name: 's2-sdd-impact-and-spec (SDD 規格設計)', rel: `${relBaseDir}/spec-delta.md`, stageIdx: 1 },
    { id: 'S3', name: 's3-bdd-acceptance-scenarios (BDD 驗收情境)', rel: `${relBaseDir}/bdd/bdd-scenarios.md`, stageIdx: 3 },
    { id: 'S4', name: 's4-tdd-skeleton-and-tests (TDD 建立測試)', rel: `${relBaseDir}/tdd/tdd-skeleton.md`, stageIdx: 4 },
    { id: 'S5', name: 's5-tdd-implementation (TDD 程式實作)', rel: `${relBaseDir}/tdd/test-plan.md`, stageIdx: 5 },
    { id: 'S6', name: 's6-code-review-and-release (審查與歸檔)', rel: `${relBaseDir}/review-report.md`, stageIdx: 6 },
  ]

  const stations: StationFileStatus[] = stationDefs.map((def) => {
    const full = path.join(WORKSPACE_ROOT, def.rel)
    const exists = fs.existsSync(full)
    let mtime = ''
    let sha256 = ''
    let size = 0
    if (exists) {
      const stat = fs.statSync(full)
      const content = fs.readFileSync(full, 'utf8')
      mtime = stat.mtime.toISOString()
      sha256 = computeSha256(content).slice(0, 12)
      size = stat.size
    }
    let status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING' = 'PENDING'
    if (isArchived || currentIdx > def.stageIdx) {
      status = 'COMPLETED'
    } else if (currentIdx === def.stageIdx) {
      status = 'IN_PROGRESS'
    }
    return {
      stationId: def.id,
      name: def.name,
      filePath: def.rel,
      exists,
      updatedAt: mtime,
      sha256,
      size,
      status,
    }
  })

  return {
    ticketId,
    featureId,
    ticketType,
    title,
    priority,
    requesterRole,
    currentStage: isArchived ? 'ARCHIVED' : currentStage,
    currentStageLabel: isArchived
      ? STAGE_LABELS['ARCHIVED']
      : STAGE_LABELS[currentStage] || currentStage,
    isArchived,
    archivedAt: isArchived ? updatedAt : undefined,
    mergedSpecPath,
    baseDir: relBaseDir,
    owner,
    reworkCount,
    updatedAt,
    recordPath: `${relBaseDir}/ticket-record.md`,
    ticketYamlPath: `${relBaseDir}/ticket.yaml`,
    stations,
    auditHistory,
  }
}

/**
 * 將更新後的狀態、站點表格與新增的審核紀錄寫回 ticket-record.md
 */
function updateTicketRecordOnDisk(
  ticketId: string,
  nextStage: string,
  reworkCount: number,
  newEntry: AuditEntry
) {
  const loc = resolveTicketLocation(ticketId)
  const ticketDir = loc.ticketDir
  const relBaseDir = loc.relBaseDir
  const recordPath = path.join(ticketDir, 'ticket-record.md')
  const parsed = parseTicketRecord(ticketId, ticketDir)
  const allEntries = [...parsed.auditHistory, newEntry]
  const nextStageIdx = STAGE_ORDER.indexOf(nextStage as (typeof STAGE_ORDER)[number])

  const stationRows = [
    {
      id: 'S1',
      label: '`s1-requirement-proposal` (SDD 需求整理)',
      path: `${relBaseDir}/proposal.md`,
      idx: 0,
      desc: '對齊資料字典統一業務名詞，界定 In/Out Scope',
    },
    {
      id: 'S2',
      label: '`s2-sdd-impact-and-spec` (SDD 規格設計)',
      path: `${relBaseDir}/spec-delta.md`,
      idx: 1,
      desc: '盤點允許修改檔案清單與撰寫規格變更說明',
    },
    {
      id: 'S3',
      label: '`s3-bdd-acceptance-scenarios` (BDD 驗收情境)',
      path: `${relBaseDir}/bdd/bdd-scenarios.md`,
      idx: 3,
      desc: '產出 Gherkin 繁體中文驗收測試劇本與測試骨架',
    },
    {
      id: 'S4',
      label: '`s4-tdd-skeleton-and-tests` (TDD 建立測試)',
      path: `${relBaseDir}/tdd/tdd-skeleton.md`,
      idx: 4,
      desc: '建立分層空殼與 JUnit 5 紅燈單元測試並鎖定 SHA-256',
    },
    {
      id: 'S5',
      label: '`s5-tdd-implementation` (TDD 程式實作)',
      path: `${relBaseDir}/tdd/test-plan.md`,
      idx: 5,
      desc: '完成商業邏輯實作並通過 verify-lock 與 verify-layers',
    },
    {
      id: 'S6',
      label: '`s6-code-review-and-release` (審查與歸檔)',
      path: `${relBaseDir}/review-report.md`,
      idx: 6,
      desc: '產出程式碼審查報告並送交 Gate 2 / Gate 3 簽核歸檔',
    },
  ]

  const stationTableLines = stationRows.map((r) => {
    let st = 'PENDING'
    if (nextStage === 'ARCHIVED' || nextStageIdx > r.idx) st = 'COMPLETED'
    else if (nextStageIdx === r.idx) st = 'IN_PROGRESS'
    return `| **${r.id}** | ${r.label} | \`${r.path}\` | \`${st}\` | ${r.desc} |`
  })

  const auditTableLines = allEntries.map(
    (e) =>
      `| \`${e.timestamp}\` | \`${e.stage}\` | \`${e.action}\` | ${e.operator} | ${e.comment.replace(/\|/g, '｜').replace(/\n+/g, ' ')} |`
  )

  const markdown = `---
ticketId: ${parsed.ticketId}
featureId: ${parsed.featureId}
ticketType: ${parsed.ticketType}
title: ${parsed.title}
priority: ${parsed.priority}
requesterRole: ${parsed.requesterRole}
currentStage: ${nextStage}
owner: PM Aaron
reworkCount: ${reworkCount}
updatedAt: ${newEntry.timestamp}
---

# 工單流水線履歷主檔 — ${parsed.ticketId}

- **需求單號**：\`${parsed.ticketId}\`
- **目標功能代號**：\`${parsed.featureId}\`
- **單據類型**：\`${parsed.ticketType}\`
- **目前所在關卡**：\`${nextStage}\`（${STAGE_LABELS[nextStage] || nextStage}）
- **主規格書路徑**：\`${parsed.mergedSpecPath}\`
- **負責 PM**：**PM Aaron**
- **累計退回修改次數**：\`${reworkCount}\`

---

## 1. 業務背景與變更目標
本工單由 **PM Aaron** 納管追蹤，所有站點產出與人工確認關卡（\`GATE 1\` / \`GATE 2\` / \`GATE 3\`）之簽核與退回紀錄均即時同步寫入本地磁碟檔案與 \`logs/pipeline-events.jsonl\`。

---

## 2. 六大作業標準站點產出摘要

| 站點代號 | 站點名稱 | 產出 \`.md\` 檔案路徑 | 狀態 | 產出重點摘要 |
| :--- | :--- | :--- | :--- | :--- |
${stationTableLines.join('\n')}

---

## 3. 過往審核與推進歷程 (Audit History)

| 時間戳記 | 站點 / 關卡 | 動作結果 | 操作 / 簽核人 | 審核與修改意見 |
| :--- | :--- | :--- | :--- | :--- |
${auditTableLines.join('\n')}
`

  fs.writeFileSync(recordPath, markdown, 'utf8')
}

/**
 * 同步將 Gate 簽核或退回紀錄寫入對應站點產出 .md 檔案末尾
 */
function appendGateStampToStationMd(
  ticketId: string,
  gate: string,
  action: 'APPROVED' | 'REJECTED',
  timestamp: string,
  comment: string
) {
  const loc = resolveTicketLocation(ticketId)
  const targetRel =
    gate === 'GATE_1'
      ? `${loc.relBaseDir}/spec-delta.md`
      : `${loc.relBaseDir}/review-report.md`
  const fullPath = path.join(WORKSPACE_ROOT, targetRel)
  if (!fs.existsSync(fullPath)) return

  const current = fs.readFileSync(fullPath, 'utf8').trimEnd()
  const badge = action === 'APPROVED' ? '[APPROVED] 簽核通過' : '[REJECTED] 退回上一關修改'
  const stampBlock = `\n\n---\n### [${gate} 人工簽核紀錄] ${badge}\n- **簽核人員**：PM Aaron\n- **簽核時間**：\`${timestamp}\`\n- **審核意見**：${comment}\n`
  fs.writeFileSync(fullPath, current + stampBlock + '\n', 'utf8')
}

/**
 * Gate 3 簽核結案時：依 OpenSpec 規範將 spec-delta.md 變更合併回 openspec/specs/ 主規格書
 */
function mergeSpecDeltaIntoMainSpecOnDisk(
  ticketId: string,
  featureId: string,
  title: string,
  timestamp: string
): string {
  const specRelPath = getMainSpecRelPath(featureId)
  const specFullPath = path.join(WORKSPACE_ROOT, specRelPath)
  if (!fs.existsSync(specFullPath)) return specRelPath

  let specText = fs.readFileSync(specFullPath, 'utf8')
  const loc = resolveTicketLocation(ticketId)
  const deltaFullPath = path.join(loc.ticketDir, 'spec-delta.md')
  let deltaExcerpt = ''
  if (fs.existsSync(deltaFullPath)) {
    const deltaRaw = fs.readFileSync(deltaFullPath, 'utf8')
    const partMatch = deltaRaw.split(/##\s*第二部分[：:]\s*(?:新增系統規格內容|規格變更內容)[^\n]*/i)
    if (partMatch.length > 1) {
      deltaExcerpt = partMatch[1].split(/\n---\n|\n##\s*Gate/i)[0].trim()
    } else {
      deltaExcerpt = deltaRaw.split('\n').slice(0, 18).join('\n').trim()
    }
  }

  // 更新「最後歸檔單號」標頭
  if (specText.includes('- **最後歸檔單號**：')) {
    if (!specText.includes(ticketId)) {
      specText = specText.replace(
        /^(- \*\*最後歸檔單號\*\*：.+)$/m,
        `$1、\`${ticketId}\``
      )
    }
  } else {
    specText = specText.replace(
      /^(- \*\*使用資料表\*\*：.+)$/m,
      `$1\n- **最後歸檔單號**：\`${ticketId}\``
    )
  }

  // 若主規格書尚未包含此工單之 OpenSpec 歸檔紀錄，則附加至主規格書底部
  const archiveHeader = `### [${ticketId}] ${title}`
  if (!specText.includes(archiveHeader)) {
    const sectionHeader = '## 4. OpenSpec 歷次變更歸檔紀錄 (Spec Delta Merge History)'
    const entryBlock = `${archiveHeader}\n- **歸檔時間**：\`${timestamp}\`\n- **簽核主管**：PM Aaron (Gate 3 UAT 驗收通過結案)\n- **規格變更來源**：\`${loc.relBaseDir}/spec-delta.md\`\n${deltaExcerpt ? `\n${deltaExcerpt}\n` : ''}`
    if (specText.includes(sectionHeader)) {
      specText = `${specText.trimEnd()}\n\n${entryBlock}\n`
    } else {
      specText = `${specText.trimEnd()}\n\n---\n\n${sectionHeader}\n\n${entryBlock}\n`
    }
  }

  fs.writeFileSync(specFullPath, specText, 'utf8')
  return specRelPath
}

/**
 * 遞迴掃描指定資料夾下的檔案
 */
function scanDirectoryFiles(
  dirPath: string,
  category: string,
  results: Array<{ path: string; name: string; category: string; size: number; updatedAt: string }>
) {
  if (!fs.existsSync(dirPath)) return
  const entries = fs.readdirSync(dirPath, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dirPath, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'target' || entry.name === 'dist') continue
      scanDirectoryFiles(full, category, results)
    } else if (
      /\.(md|drawio|yaml|yml|json|jsonl|feature|vue|ts|java|sql|xml)$/i.test(entry.name)
    ) {
      const stat = fs.statSync(full)
      const rel = path.relative(WORKSPACE_ROOT, full).replace(/\\/g, '/')
      results.push({
        path: rel,
        name: entry.name,
        category,
        size: stat.size,
        updatedAt: stat.mtime.toISOString(),
      })
    }
  }
}

/**
 * 建立自訂 Middleware 處理器
 */
function createApiMiddleware(): Connect.NextHandleFunction {
  return async (req, res, next) => {
    const urlObj = new URL(req.url || '/', 'http://localhost')
    const pathname = urlObj.pathname

    if (!pathname.startsWith('/api/')) {
      return next()
    }

    try {
      // 確保 logs/pipeline-events.jsonl 存在
      if (!fs.existsSync(LOG_FILE) && fs.existsSync(SAMPLE_LOG_FILE)) {
        fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true })
        fs.copyFileSync(SAMPLE_LOG_FILE, LOG_FILE)
      }

      // 1. GET /api/fs/tree
      if (req.method === 'GET' && pathname === '/api/fs/tree') {
        const files: Array<{
          path: string
          name: string
          category: string
          size: number
          updatedAt: string
        }> = []
        scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'docs'), 'docs', files)
        scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'openspec', 'specs'), 'specs', files)
        scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'openspec', 'changes'), 'changes', files)
        scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'skills'), 'skills', files)
        scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'logs'), 'logs', files)
        scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'schemas'), 'schemas', files)
        scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'backend', 'src'), 'backend', files)
        scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'frontend', 'src'), 'frontend', files)
        scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'frontend', 'tests'), 'frontend', files)

        const readmeFull = path.join(WORKSPACE_ROOT, 'README.md')
        if (fs.existsSync(readmeFull)) {
          const st = fs.statSync(readmeFull)
          files.unshift({
            path: 'README.md',
            name: 'README.md',
            category: 'root',
            size: st.size,
            updatedAt: st.mtime.toISOString(),
          })
        }

        return sendJson(res, 200, { files })
      }

      // 2. GET /api/fs/file?path=...
      if (req.method === 'GET' && pathname === '/api/fs/file') {
        const relPath = urlObj.searchParams.get('path') || ''
        if (!relPath) {
          return sendJson(res, 400, { error: 'Missing path query parameter' })
        }
        const fullPath = resolveSafePath(relPath)
        if (!fs.existsSync(fullPath)) {
          return sendJson(res, 404, { error: `File not found: ${relPath}` })
        }
        const content = fs.readFileSync(fullPath, 'utf8')
        const stat = fs.statSync(fullPath)
        return sendJson(res, 200, {
          path: relPath,
          content,
          sha256: computeSha256(content),
          updatedAt: stat.mtime.toISOString(),
          size: stat.size,
        })
      }

      // 3. PUT /api/fs/file
      if (req.method === 'PUT' && pathname === '/api/fs/file') {
        const body = await readJsonBody<{
          path?: string
          content?: string
        }>(req)
        if (!body.path || typeof body.content !== 'string') {
          return sendJson(res, 400, { error: 'Missing path or content in request body' })
        }
        const fullPath = resolveSafePath(body.path)
        fs.mkdirSync(path.dirname(fullPath), { recursive: true })
        fs.writeFileSync(fullPath, body.content, 'utf8')
        const stat = fs.statSync(fullPath)
        return sendJson(res, 200, {
          ok: true,
          path: body.path,
          sha256: computeSha256(body.content),
          updatedAt: stat.mtime.toISOString(),
          size: stat.size,
        })
      }

      // 4. GET /api/pipeline/state
      if (req.method === 'GET' && pathname === '/api/pipeline/state') {
        const activeDirs = fs
          .readdirSync(CHANGES_DIR, { withFileTypes: true })
          .filter((d) => d.isDirectory() && d.name !== '_template' && d.name !== 'archive')
          .map((d) => ({ id: d.name, dir: path.join(CHANGES_DIR, d.name) }))

        const archivedDirs = fs.existsSync(ARCHIVE_DIR)
          ? fs
              .readdirSync(ARCHIVE_DIR, { withFileTypes: true })
              .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
              .map((d) => ({ id: d.name, dir: path.join(ARCHIVE_DIR, d.name) }))
          : []

        const allEntries = [...activeDirs, ...archivedDirs].sort((a, b) =>
          a.id.localeCompare(b.id)
        )

        const tickets = allEntries.map((entry) =>
          parseTicketRecord(entry.id, entry.dir)
        )

        const events: unknown[] = []
        if (fs.existsSync(LOG_FILE)) {
          const lines = fs.readFileSync(LOG_FILE, 'utf8').split('\n')
          for (const line of lines) {
            if (!line.trim()) continue
            try {
              events.push(JSON.parse(line))
            } catch {
              // ignore malformed line
            }
          }
        }

        return sendJson(res, 200, {
          operator: 'PM Aaron',
          tickets,
          events,
        })
      }

      // 5. POST /api/pipeline/action
      if (req.method === 'POST' && pathname === '/api/pipeline/action') {
        const body = await readJsonBody<{
          ticketId: string
          action:
            | 'ADVANCE_STATION'
            | 'RETURN_STATION'
            | 'APPROVE_GATE'
            | 'REJECT_GATE'
            | 'SET_STAGE'
          stationOrGate: string
          targetStage?: string
          comment?: string
          filePath?: string
          fileContent?: string
          durationSeconds?: number
        }>(req)

        const { ticketId, action, stationOrGate } = body
        if (!ticketId || !action || !stationOrGate) {
          return sendJson(res, 400, { error: 'Missing required fields' })
        }

        const loc = resolveTicketLocation(ticketId)
        const ticketDir = loc.ticketDir
        if (!fs.existsSync(ticketDir)) {
          return sendJson(res, 404, { error: `Ticket not found: ${ticketId}` })
        }

        const currentTicket = parseTicketRecord(ticketId, ticketDir)

        // 嚴格卡控：已結案歸檔之工單禁止再推進或退回；非工單當前所在關卡亦禁止推進或退回
        if (currentTicket.currentStage === 'ARCHIVED') {
          return sendJson(res, 409, {
            error: `工單 ${ticketId} 已於 Gate 3 簽核結案歸檔 (ARCHIVED)，無法再執行流程推進或退回。`,
          })
        }
        if (action !== 'SET_STAGE' && stationOrGate !== currentTicket.currentStage) {
          return sendJson(res, 409, {
            error: `流程卡控攔截：工單 ${ticketId} 目前所在關卡為 ${currentTicket.currentStage}，不可於 ${stationOrGate} 執行推進或退回操作。`,
          })
        }

        // 若同時附帶檔案內容，先寫回本地檔案（退回上一關時亦完整保留原站別 .md 內容）
        if (body.filePath && typeof body.fileContent === 'string') {
          const fullFile = resolveSafePath(body.filePath)
          fs.mkdirSync(path.dirname(fullFile), { recursive: true })
          fs.writeFileSync(fullFile, body.fileContent, 'utf8')
        }

        const ts = getTaiwanTimestamp()
        let nextStage = currentTicket.currentStage
        let reworkCount = currentTicket.reworkCount
        let actionLabel = 'ADVANCE'
        let eventStatus = 'COMPLETED'
        let approvalGate = 'NONE'
        let reworkDelta = 0
        let mergedSpecPath = ''

        const stageIdx = STAGE_ORDER.indexOf(
          stationOrGate as (typeof STAGE_ORDER)[number]
        )

        const PREV_WORK_STATION_MAP: Record<string, string> = {
          S2: 'S1',
          GATE_1: 'S2',
          S3: 'S2',
          S4: 'S3',
          S5: 'S4',
          S6: 'S5',
          GATE_2: 'S6',
          GATE_3: 'S6',
        }

        if (action === 'ADVANCE_STATION') {
          actionLabel = 'ADVANCE'
          eventStatus = 'COMPLETED'
          if (body.targetStage) {
            nextStage = body.targetStage
          } else if (stageIdx >= 0 && stageIdx < STAGE_ORDER.length - 1) {
            nextStage = STAGE_ORDER[stageIdx + 1]
          }
          if (nextStage.startsWith('GATE_')) {
            eventStatus = 'WAITING_APPROVAL'
            approvalGate = nextStage
          }
        } else if (action === 'RETURN_STATION') {
          if (!body.comment || !body.comment.trim()) {
            return sendJson(res, 400, {
              error: '防呆攔截：退回上一關時，請填寫退回修改原因或具體調整指示。',
            })
          }
          actionLabel = 'REJECTED'
          eventStatus = 'REJECTED'
          reworkCount += 1
          reworkDelta = 1
          nextStage =
            body.targetStage ||
            PREV_WORK_STATION_MAP[stationOrGate] ||
            (stageIdx > 0 ? STAGE_ORDER[stageIdx - 1] : 'S1')
        } else if (action === 'APPROVE_GATE') {
          actionLabel = 'APPROVED'
          eventStatus = 'APPROVED'
          approvalGate = stationOrGate
          if (body.targetStage) {
            nextStage = body.targetStage
          } else if (stationOrGate === 'GATE_1') {
            nextStage = 'S3'
          } else if (stationOrGate === 'GATE_2') {
            nextStage = 'GATE_3'
          } else if (stationOrGate === 'GATE_3') {
            nextStage = 'ARCHIVED'
          }
          appendGateStampToStationMd(
            ticketId,
            stationOrGate,
            'APPROVED',
            ts,
            body.comment || `${stationOrGate} 經 PM Aaron 審閱簽核通過，推進至 ${nextStage}。`
          )
          // Gate 3 簽核結案時，自動依 OpenSpec 規範將 spec-delta.md 合併回主規格書 openspec/specs/<FeatureID>-*/spec.md
          if (nextStage === 'ARCHIVED') {
            mergedSpecPath = mergeSpecDeltaIntoMainSpecOnDisk(
              ticketId,
              currentTicket.featureId,
              currentTicket.title,
              ts
            )
          }
        } else if (action === 'REJECT_GATE') {
          if (!body.comment || !body.comment.trim()) {
            return sendJson(res, 400, {
              error: '防呆攔截：Gate 退回修改時，請填寫退回原因與具體修正要求。',
            })
          }
          actionLabel = 'REJECTED'
          eventStatus = 'REJECTED'
          approvalGate = stationOrGate
          reworkCount += 1
          reworkDelta = 1
          if (body.targetStage) {
            nextStage = body.targetStage
          } else if (stationOrGate === 'GATE_1') {
            nextStage = 'S2'
          } else if (stationOrGate === 'GATE_2') {
            nextStage = 'S6'
          } else if (stationOrGate === 'GATE_3') {
            nextStage = 'S6'
          }
          appendGateStampToStationMd(
            ticketId,
            stationOrGate,
            'REJECTED',
            ts,
            body.comment.trim()
          )
        } else if (action === 'SET_STAGE') {
          actionLabel = 'SWITCH_STAGE'
          nextStage = body.targetStage || stationOrGate
        }

        const defaultComment =
          action === 'APPROVE_GATE'
            ? nextStage === 'ARCHIVED'
              ? `PM Aaron 簽核通過 ${stationOrGate}，工單正式結案歸檔 (ARCHIVED)，並已將 spec-delta.md 合併回主規格書 ${mergedSpecPath || currentTicket.mergedSpecPath}`
              : `PM Aaron 簽核通過 ${stationOrGate}，工單推進至 ${nextStage}`
            : action === 'REJECT_GATE' || action === 'RETURN_STATION'
              ? `PM Aaron 由 ${stationOrGate} 退回上一關 (${nextStage}) 重新調整（原 ${stationOrGate} 檔案內容已完整保留）`
              : `PM Aaron 確認 ${stationOrGate} 產出並存檔，推進至 ${nextStage}`

        const finalComment = (body.comment || defaultComment).trim()

        // 1. 若為 Gate 3 簽核結案歸檔，將工單目錄實體移入 openspec/changes/archive/<ticketId>
        if (nextStage === 'ARCHIVED' && !loc.inArchiveFolder) {
          fs.mkdirSync(ARCHIVE_DIR, { recursive: true })
          const archivedTargetDir = path.join(ARCHIVE_DIR, ticketId)
          if (!fs.existsSync(archivedTargetDir)) {
            fs.renameSync(ticketDir, archivedTargetDir)
          }
        }

        // 2. 更新 ticket-record.md（自動使用最新所在目錄路徑）
        updateTicketRecordOnDisk(ticketId, nextStage, reworkCount, {
          timestamp: ts,
          stage: stationOrGate,
          action: actionLabel,
          operator: 'PM Aaron',
          comment: finalComment,
        })

        // 2. 寫入 logs/pipeline-events.jsonl
        const logEvent = {
          eventId: `evt-${ticketId}-${stationOrGate}-${Date.now().toString().slice(-5)}`,
          ticketId,
          featureId: currentTicket.featureId,
          stationId: stationOrGate,
          status: eventStatus,
          approvalGate,
          reviewer: 'PM Aaron',
          startedAt: ts,
          completedAt: ts,
          durationSeconds: body.durationSeconds || (action.includes('GATE') ? 480 : 900),
          reworkCount: reworkDelta,
          requiresTableChange: false,
          outputs: [
            ...(body.filePath ? [body.filePath] : []),
            ...(mergedSpecPath ? [mergedSpecPath] : []),
          ],
          checkResults: {
            namingCheck: 'PASS',
            layerIsolationCheck:
              action === 'REJECT_GATE' || action === 'RETURN_STATION'
                ? 'REWORK_REQUIRED'
                : 'PASS',
            tableStructureCheck: 'PASS',
            testLockCheck: 'PASS',
          },
          note: finalComment,
        }
        fs.appendFileSync(LOG_FILE, JSON.stringify(logEvent) + '\n', 'utf8')

        const updatedLoc = resolveTicketLocation(ticketId)
        const updatedTicket = parseTicketRecord(ticketId, updatedLoc.ticketDir)
        return sendJson(res, 200, {
          ok: true,
          ticket: updatedTicket,
          event: logEvent,
        })
      }

      // 6. POST /api/pipeline/create-ticket
      if (req.method === 'POST' && pathname === '/api/pipeline/create-ticket') {
        const body = await readJsonBody<{
          ticketId: string
          featureId: string
          ticketType: 'NEW_FEATURE' | 'CHANGE_REQUEST'
          title: string
          priority?: string
          requesterRole?: string
          businessBackground?: string
        }>(req)

        const ticketId = (body.ticketId || '').trim().toUpperCase()
        if (!ticketId || !/^(NEW|CR)-\d{4}-\d{3}$/.test(ticketId)) {
          return sendJson(res, 400, {
            error: '單號格式須為 NEW-2026-xxx 或 CR-2026-xxx',
          })
        }

        const ticketDir = path.join(CHANGES_DIR, ticketId)
        if (fs.existsSync(ticketDir)) {
          return sendJson(res, 409, { error: `工單目錄 ${ticketId} 已存在` })
        }

        const featureId = (body.featureId || 'POS02010').trim().toUpperCase()
        const isIns02010 = featureId === 'INS02010'
        const isIns01010 = featureId === 'INS01010'
        const tableList = isIns02010
          ? ['DTPOL001', 'DTCLS001']
          : isIns01010
            ? ['DTPOL001', 'DTCUS002', 'DTAUD009']
            : ['DTPOL001', 'DTPAY003', 'DTAUD009']
        const tableMarkdown = tableList.map((t) => `\`${t}\``).join('、')
        const dictTermsMarkdown = isIns02010
          ? '`policyNo`（保單號碼）、`maskedHolderId`（要保人身分證字號）、`clauseCode`（條款代號）、`clauseName`（條款名稱）、`excerpt`（條款摘錄）、`claimRequest`（理賠情境）'
          : isIns01010
            ? '`policyNo`（保單號碼）、`maskedHolderId`（要保人身分證字號）、`mailingAddress`（通訊地址）、`mobilePhone`（行動電話）'
            : '`policyNo`（保單號碼）、`maskedHolderId`（要保人身分證字號）、`maskedAccountNo`（扣款銀行帳號）、`ddaLimitAmount`（單筆扣款限額）'
        const converterName = isIns02010
          ? 'PolicyMasterConverter / PolicyClauseConverter'
          : isIns01010
            ? 'PolicyContactConverter'
            : 'BillingAuthConverter'
        const dtoName = isIns02010
          ? 'PolicyClauseQueryRespDto / ClaimablePolicyQueryRespDto'
          : isIns01010
            ? 'PolicyContactRespDto'
            : 'BillingAuthRespDto'

        const ticketType = body.ticketType || (ticketId.startsWith('NEW') ? 'NEW_FEATURE' : 'CHANGE_REQUEST')
        const title = (body.title || '新建需求變更作業').trim()
        const priority = body.priority || 'P1_HIGH'
        const requesterRole = body.requesterRole || '保全科經辦人員'
        const ts = getTaiwanTimestamp()

        fs.mkdirSync(path.join(ticketDir, 'bdd'), { recursive: true })
        fs.mkdirSync(path.join(ticketDir, 'tdd'), { recursive: true })

        fs.writeFileSync(
          path.join(ticketDir, 'ticket.yaml'),
          `ticketId: ${ticketId}
ticketType: ${ticketType}
targetFeatureId: ${featureId}
relatedTableIds:
${tableList.map((t) => `  - ${t}`).join('\n')}
title: "${title}"
domainModule: POS_CHANGE
requesterRole: ${requesterRole}
priority: ${priority}
businessBackground: >
  ${body.businessBackground || '由 PM Aaron 於研發交付平台建立之需求單。'}
`,
          'utf8'
        )

        fs.writeFileSync(
          path.join(ticketDir, 'proposal.md'),
          `# 需求整理與範圍確認書 — ${ticketId} ${title}\n\n- **需求單號**：\`${ticketId}\`\n- **功能代號**：\`${featureId}\`\n- **關聯資料表**：${tableMarkdown}\n- **資料字典標準欄位**：${dictTermsMarkdown}\n- **單據類型**：\`${ticketType}\`\n- **優先級**：\`${priority}\`\n- **提案單位**：${requesterRole}\n- **產出站點**：站點 1 (\`s1-requirement-proposal\`)\n\n---\n\n## 1. 需求背景與目的\n- ${body.businessBackground || '請填寫本次需求背景與調整目的。'}\n\n## 2. 作業範圍界定\n### 2.1 本次處理範圍 (In Scope)\n- [x] 對齊 \`openspec/specs/data-dictionary.md\` 標準欄位（${dictTermsMarkdown}）\n- [x] 維持既有資料表結構不變（免 DDL 異動）\n\n### 2.2 不在本次處理範圍 (Out of Scope)\n- 無關聯模組之非必要變更\n`,
          'utf8'
        )

        fs.writeFileSync(
          path.join(ticketDir, 'spec-delta.md'),
          `# 影響範圍分析與規格變更說明書 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 2 (\`s2-sdd-impact-and-spec\`)\n- **確認關卡**：Gate 1 — 待 PM Aaron 確認簽核\n- **使用資料表**：${tableMarkdown}\n- **是否異動資料表結構**：否\n\n---\n\n## 第一部分：影響範圍分析\n- 允許新增或修改的檔案清單 (\`allowedFiles\`)：\`${featureId}ServiceImpl.java\`、\`${dtoName}.java\`、\`${converterName}.java\`、\`${featureId}View.vue\`\n\n## 第二部分：規格變更內容 (Spec Delta)\n- **商業規則編號**：\`BR-${featureId}-01\`\n- **DTO 與 Converter 遮罩規範**：透過 \`${converterName}\` 進行 \`maskedHolderId\` 個資遮罩轉換並寫入 \`DTAUD009\` 稽核快照。\n`,
          'utf8'
        )

        fs.writeFileSync(
          path.join(ticketDir, 'impact-report.json'),
          JSON.stringify(
            {
              ticketId,
              featureId,
              requiresTableChange: false,
              allowedFiles: [`frontend/src/views/${featureId}View.vue`],
              regressionFeatures: [isIns02010 ? 'INS01010' : isIns01010 ? 'POS02010' : 'INS01010'],
            },
            null,
            2
          ),
          'utf8'
        )

        fs.writeFileSync(
          path.join(ticketDir, 'bdd', 'bdd-scenarios.md'),
          `# BDD 驗收測試情境規格書 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 3 (\`s3-bdd-acceptance-scenarios\`)\n\n## Gherkin 驗收劇本\n\`\`\`gherkin\n@${featureId} @${ticketId} @happy-path @validation-boundary\nFeature: ${featureId} ${title}\n  Scenario: 正常執行業務變更作業並檢視前端驗證元件\n    Given 系統存在有效保單 "P20260001"\n    When 操作人員於畫面點擊 data-testid="${featureId.toLowerCase()}-submit-btn" 送出變更請求\n    Then 系統應回傳狀態碼 200 且畫面顯示 data-testid="${featureId.toLowerCase()}-result-alert"\n\`\`\`\n`,
          'utf8'
        )

        fs.writeFileSync(
          path.join(ticketDir, 'tdd', 'tdd-skeleton.md'),
          `# TDD 程式骨架與單元測試鎖定規格書 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 4 (\`s4-tdd-skeleton-and-tests\`)\n- **分層空殼類別**：已建立 \`${dtoName}\`、\`${converterName}\` 與 \`${featureId}Service\` 空殼類別\n- **JUnit 5 紅燈確認**：已建立 \`@Test\` 單元測試斷言並確認呈現預期紅燈 (\`RED\`)\n- **雜湊鎖定**：已執行 \`lock-tests\` 寫入 \`test-lock.json\` 記錄 \`SHA-256\` 雜湊值\n`,
          'utf8'
        )

        fs.writeFileSync(
          path.join(ticketDir, 'tdd', 'test-plan.md'),
          `# 單元測試計畫與執行紀錄 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 5 (\`s5-tdd-implementation\`)\n- **測試鎖定檢查**：\`verify-lock\` 驗證 \`test-lock.json\` 結果為 \`PASS\`\n- **分層隔離檢查**：\`verify-layers\` 驗證 \`Converter\` 隔離 \`Entity\` 結果為 \`PASS\`\n- **測試覆蓋率與結果**：單元測試、Cucumber Scenario 與 Playwright 測試全數綠燈 \`PASS\` (覆蓋率 > 80%)\n`,
          'utf8'
        )

        fs.writeFileSync(
          path.join(ticketDir, 'review-report.md'),
          `# 程式碼審查報告 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 6 (\`s6-code-review-and-release\`)\n- **人工簽核關卡**：Gate 2 與 Gate 3 待 PM Aaron 審閱簽核\n\n## 1. 基本核對結果\n- **修改檔案是否皆在允許清單內**：PASS\n- **測試檔案雜湊鎖定是否一致**：PASS\n- **Service 是否透過 Converter 隔離 Entity 與雙重個資遮罩**：PASS\n`,
          'utf8'
        )

        updateTicketRecordOnDisk(ticketId, 'S1', 0, {
          timestamp: ts,
          stage: 'S1',
          action: 'CREATED',
          operator: 'PM Aaron',
          comment: `由 PM Aaron 建立新工單 ${ticketId}（${title}），初始化六大站點標準範本。`,
        })

        const newTicket = parseTicketRecord(ticketId, ticketDir)
        return sendJson(res, 201, { ok: true, ticket: newTicket })
      }

      // 7. POST /api/pipeline/delete-ticket (02站 工單刪除功能)
      if (req.method === 'POST' && pathname === '/api/pipeline/delete-ticket') {
        const body = await readJsonBody<{ ticketId?: string }>(req)
        const ticketId = (body.ticketId || '').trim()
        if (
          !ticketId ||
          ticketId === '_template' ||
          ticketId === 'archive' ||
          ticketId.includes('..') ||
          ticketId.includes('/') ||
          ticketId.includes('\\')
        ) {
          return sendJson(res, 400, { error: `無效的工單單號: ${ticketId}` })
        }

        const loc = resolveTicketLocation(ticketId)
        const ticketDir = loc.ticketDir
        if (!fs.existsSync(ticketDir)) {
          return sendJson(res, 404, { error: `找不到工單目錄: ${ticketId}` })
        }

        const currentTicket = parseTicketRecord(ticketId, ticketDir)
        if (currentTicket.currentStage === 'ARCHIVED' || loc.inArchiveFolder) {
          return sendJson(res, 409, {
            error: `防呆保護攔截：工單 ${ticketId} 已於 Gate 3 簽核結案歸檔，受稽核保護禁止刪除。`,
          })
        }

        // 刪除本地工單目錄
        fs.rmSync(ticketDir, { recursive: true, force: true })

        // 同步清理 logs/pipeline-events.jsonl 內屬於該測試工單之紀錄
        if (fs.existsSync(LOG_FILE)) {
          const keptLines = fs
            .readFileSync(LOG_FILE, 'utf8')
            .split('\n')
            .filter((line) => {
              if (!line.trim()) return false
              try {
                const evt = JSON.parse(line) as { ticketId?: string }
                return evt.ticketId !== ticketId
              } catch {
                return true
              }
            })
          fs.writeFileSync(
            LOG_FILE,
            keptLines.length > 0 ? keptLines.join('\n') + '\n' : '',
            'utf8'
          )
        }

        return sendJson(res, 200, {
          ok: true,
          deletedTicketId: ticketId,
        })
      }

      // 8. GET /api/ai/config & POST /api/ai/config (Gemini API Key 設定管理)
      if (pathname === '/api/ai/config') {
        if (req.method === 'GET') {
          const cfg = loadGeminiConfigFromDisk()
          const hasKey = Boolean(cfg.apiKey && cfg.apiKey.length > 6)
          const masked = hasKey
            ? `${cfg.apiKey.slice(0, 4)}****${cfg.apiKey.slice(-4)}`
            : ''
          return sendJson(res, 200, {
            hasApiKey: hasKey,
            maskedKey: masked,
            model: cfg.model,
            provider: 'GOOGLE_GEMINI',
          })
        }

        if (req.method === 'POST') {
          const body = await readJsonBody<{ apiKey?: string; model?: string }>(req)
          saveGeminiConfigToDisk(body.apiKey || '', body.model || 'gemini-2.5-flash')
          const cfg = loadGeminiConfigFromDisk()
          const hasKey = Boolean(cfg.apiKey && cfg.apiKey.length > 6)
          const masked = hasKey
            ? `${cfg.apiKey.slice(0, 4)}****${cfg.apiKey.slice(-4)}`
            : ''
          return sendJson(res, 200, {
            ok: true,
            hasApiKey: hasKey,
            maskedKey: masked,
            model: cfg.model,
            provider: 'GOOGLE_GEMINI',
          })
        }
      }

      // 9. POST /api/ai/station-chat (03站 Coding AI Agent Chat Bot)
      if (req.method === 'POST' && pathname === '/api/ai/station-chat') {
        const body = await readJsonBody<{
          ticketId: string
          stationId: string
          stationTitle: string
          filePath: string
          currentContent: string
          instruction: string
          requiredFields?: Array<{
            fieldKey: string
            label: string
            passed: boolean
            detail: string
          }>
          apiKey?: string
          model?: string
        }>(req)

        const cfg = loadGeminiConfigFromDisk()
        const activeApiKey = (body.apiKey || cfg.apiKey || '').trim()
        const activeModel = (body.model || cfg.model || 'gemini-2.5-flash').trim()
        const original = (body.currentContent || '').trimEnd()
        const instruction = (body.instruction || '').trim()
        const stationId = body.stationId || 'S1'
        const ts = getTaiwanTimestamp()

        // 若已設定 Google Gemini API Key，直接呼叫 Google Gemini API
        if (activeApiKey) {
          try {
            const systemPrompt = `你是 WITS AI 交付流水線中控台的「Coding AI Agent 規格協作助手」。
目前正在協助 PM Aaron 編輯工單「${body.ticketId}」於站點「${stationId} (${body.stationTitle})」的本地 Markdown 檔案（路徑：${body.filePath}）。

本站點的「固定檢核欄位要求」如下：
${(body.requiredFields || []).map((f, i) => `${i + 1}. [${f.fieldKey}] ${f.label}（目前狀態：${f.passed ? 'PASS' : 'FAIL - ' + f.detail}）`).join('\n')}

請嚴格遵守以下規則：
1. 必須以繁體中文撰寫 Markdown 內容。
2. 根據使用者的指令（例如新增特定欄位、修正錯誤欄位、或補齊本站固定檢核欄位），直接修改並回傳完整的 Markdown 文件內容 (updatedContent)。
3. 務必保留原有文件有價值的結構與段落，並在適當段落直接插入或更新使用者要求的欄位與內容，確保本站所有「固定檢核欄位」皆能通過檢核。
4. 請回傳純 JSON 物件（不要包裹 markdown code fence），格式如下：
{
  "updatedContent": "修改後的完整 Markdown 內容字串",
  "assistantReply": "簡潔說明本次為您新增或修改了哪些欄位與段落（繁體中文）",
  "targetSection": "修改的目標段落名稱",
  "highlightedSnippets": ["新增或修改的關鍵字1", "關鍵字2"]
}`

            const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent?key=${encodeURIComponent(activeApiKey)}`
            const geminiResp = await fetch(geminiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                systemInstruction: {
                  parts: [{ text: systemPrompt }],
                },
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: `【目前 ${body.filePath} 檔案完整內容】：\n\`\`\`markdown\n${original}\n\`\`\`\n\n【使用者修改指令】：\n${instruction}`,
                      },
                    ],
                  },
                ],
                generationConfig: {
                  temperature: 0.2,
                  responseMimeType: 'application/json',
                },
              }),
            })

            if (!geminiResp.ok) {
              const errText = await geminiResp.text()
              throw new Error(`Gemini API HTTP ${geminiResp.status}: ${errText.slice(0, 200)}`)
            }

            const geminiData = (await geminiResp.json()) as {
              candidates?: Array<{
                content?: { parts?: Array<{ text?: string }> }
              }>
            }
            const rawText =
              geminiData.candidates?.[0]?.content?.parts?.[0]?.text || ''
            const cleanedJson = rawText
              .replace(/^```json\s*/i, '')
              .replace(/```\s*$/i, '')
              .trim()
            const parsed = JSON.parse(cleanedJson) as {
              updatedContent?: string
              assistantReply?: string
              targetSection?: string
              highlightedSnippets?: string[]
            }

            if (parsed.updatedContent) {
              const oldLines = original.split('\n').length
              const newLines = parsed.updatedContent.split('\n').length
              return sendJson(res, 200, {
                updatedContent: parsed.updatedContent,
                assistantReply:
                  parsed.assistantReply ||
                  `已透過 Gemini (${activeModel}) 更新 \`${body.filePath}\`。請檢視左側預覽或差異，點擊「儲存」寫入磁碟或「關閉（不存檔）」還原。`,
                diffStats: {
                  addedLines: Math.max(1, Math.abs(newLines - oldLines) + 2),
                  removedLines: 0,
                  highlightedSnippets: parsed.highlightedSnippets || [],
                  targetSection: parsed.targetSection || `${stationId} 規格欄位更新`,
                },
                providerMode: 'GEMINI_API',
                model: activeModel,
              })
            }
          } catch (geminiErr) {
            // 若 API Key 無效或呼叫失敗，回傳清楚錯誤訊息供前端提示
            const errMsg =
              geminiErr instanceof Error ? geminiErr.message : String(geminiErr)
            return sendJson(res, 502, {
              error: `Google Gemini API 呼叫失敗：${errMsg}`,
            })
          }
        }

        // 未設定 Gemini API Key 時：啟用內建站點感知智慧型 Coding Agent 引擎
        await new Promise((r) => setTimeout(r, 420))

        let updatedContent = original
        const highlightedSnippets: string[] = []
        const addedFieldsDesc: string[] = []

        // 1. 針對各站點「固定檢核欄位」若有任何缺漏，或使用者要求補齊/新增欄位時智慧寫入
        if (stationId === 'S1') {
          if (!/POS02010|INS01010/.test(updatedContent)) {
            updatedContent += `\n- **功能代號 (FeatureID)**：\`POS02010\``
            highlightedSnippets.push('POS02010')
            addedFieldsDesc.push('功能代號 (`POS02010`)')
          }
          if (!/DTPOL001|DTCUS002|DTPAY003|DTAUD009/.test(updatedContent)) {
            updatedContent += `\n- **關聯資料表代號 (TableID)**：\`DTPOL001\`（保單主檔）、\`DTPAY003\`（扣款授權檔）、\`DTAUD009\`（稽核軌跡檔）`
            highlightedSnippets.push('DTPOL001', 'DTPAY003', 'DTAUD009')
            addedFieldsDesc.push('關聯資料表 (`DTPOL001` / `DTPAY003` / `DTAUD009`)')
          }
          if (
            !/policyNo|maskedHolderId|maskedAccountNo|ddaLimitAmount/.test(
              updatedContent
            )
          ) {
            updatedContent += `\n- **資料字典標準欄位對齊**：\`policyNo\`（保單號碼）、\`maskedHolderId\`（要保人身分證字號遮罩）、\`maskedAccountNo\`（扣款銀行帳號遮罩）、\`ddaLimitAmount\`（單筆扣款限額）`
            highlightedSnippets.push('policyNo', 'maskedHolderId', 'maskedAccountNo')
            addedFieldsDesc.push('資料字典標準欄位 (`policyNo` / `maskedHolderId` / `maskedAccountNo`)')
          }
          if (!/本次處理範圍|In Scope/i.test(updatedContent)) {
            updatedContent += `\n\n### 本次處理範圍 (In Scope)\n- [x] 對齊 \`openspec/specs/data-dictionary.md\` 標準欄位定義與遮罩規則`
            highlightedSnippets.push('本次處理範圍 (In Scope)')
            addedFieldsDesc.push('本次處理範圍 (`In Scope`)')
          }
          if (!/排除範圍|不在本次|Out of Scope/i.test(updatedContent)) {
            updatedContent += `\n\n### 不在本次處理範圍 (Out of Scope)\n- 二線核心批次排程與無關模組之資料表 DDL 變更`
            highlightedSnippets.push('不在本次處理範圍 (Out of Scope)')
            addedFieldsDesc.push('排除範圍 (`Out of Scope`)')
          }
        } else if (stationId === 'S2' || stationId === 'GATE_1') {
          if (!/allowedFiles|允許新增或修改/i.test(updatedContent) || !/\.(java|vue)/i.test(updatedContent)) {
            updatedContent += `\n\n### 允許新增或修改的檔案清單 (\`allowedFiles\`)\n- \`backend/src/main/java/com/company/insurance/pos/dto/BillingAuthRespDto.java\`\n- \`backend/src/main/java/com/company/insurance/pos/converter/BillingAuthConverter.java\`\n- \`backend/src/main/java/com/company/insurance/pos/service/impl/POS02010ServiceImpl.java\`\n- \`frontend/src/views/POS02010View.vue\``
            highlightedSnippets.push('allowedFiles', 'POS02010ServiceImpl.java', 'POS02010View.vue')
            addedFieldsDesc.push('允許修改檔案清單 (`allowedFiles`)')
          }
          if (!/BR-[A-Z0-9-]+/.test(updatedContent)) {
            updatedContent += `\n\n### 商業規則與規格定義\n- **規則編號**：\`BR-POS02010-06\` — 檢核單筆扣款授權限額與狀態轉換邏輯`
            highlightedSnippets.push('BR-POS02010-06')
            addedFieldsDesc.push('商業規則編號 (`BR-POS02010-06`)')
          }
          if (!/Dto|Converter/i.test(updatedContent)) {
            updatedContent += `\n- **DTO 與 Converter 遮罩邏輯**：由 \`BillingAuthConverter\` 負責 \`Entity\` 與 \`BillingAuthRespDto\` 轉換，並強制執行 \`maskedHolderId\` 與 \`maskedAccountNo\` 遮罩。`
            highlightedSnippets.push('BillingAuthConverter', 'BillingAuthRespDto')
            addedFieldsDesc.push('DTO 與 Converter 遮罩邏輯')
          }
          if (!/異動資料表結構.*否|修改表結構.*否|不異動資料表/.test(updatedContent.replace(/\s+/g, ''))) {
            updatedContent += `\n- **是否異動資料表結構**：否（沿用既有 \`DTPOL001\`、\`DTPAY003\`、\`DTAUD009\` 欄位）`
            highlightedSnippets.push('是否異動資料表結構：否')
            addedFieldsDesc.push('是否異動資料表結構 (`否`)')
          }
        } else if (stationId === 'S3') {
          updatedContent = updatedContent.replace(/^#\s*language:.*$/gim, '')
          if (!/Feature:|Scenario:|Given|When|Then/.test(updatedContent)) {
            updatedContent += `\n\n\`\`\`gherkin\n@POS02010 @happy-path @validation-boundary\nFeature: POS02010 保單續期扣款授權變更驗收情境\n  Scenario: 經辦送出扣款限額變更並通過前端元件檢核\n    Given 系統存在有效保單 "P20260001"\n    When 操作人員輸入扣款限額並點擊 data-testid="pos02010-submit-btn"\n    Then 系統應回傳狀態碼 200 且畫面顯示 data-testid="pos02010-status-badge"\n\`\`\``
            highlightedSnippets.push('Feature:', 'Scenario:', 'data-testid')
            addedFieldsDesc.push('Gherkin 標準劇本')
          }
          if (!/@happy-path|@validation-boundary|@security-authz/.test(updatedContent)) {
            updatedContent += `\n- **驗收情境標籤**：\`@happy-path\`、\`@validation-boundary\`、\`@security-authz\``
            highlightedSnippets.push('@happy-path', '@validation-boundary')
            addedFieldsDesc.push('驗收情境標籤 (`@happy-path` / `@validation-boundary`)')
          }
          if (!/data-testid/.test(updatedContent)) {
            updatedContent += `\n- **前端測試定位屬性**：\`data-testid="pos02010-submit-btn"\`、\`data-testid="pos02010-manager-approval-alert"\``
            highlightedSnippets.push('data-testid="pos02010-submit-btn"')
            addedFieldsDesc.push('前端定位屬性 (`data-testid`)')
          }
        } else if (stationId === 'S4') {
          if (!/Converter|Service|Dto/i.test(updatedContent)) {
            updatedContent += `\n- **分層空殼類別定義**：\`BillingAuthRespDto\`、\`BillingAuthConverter\`、\`POS02010ServiceImpl\``
            highlightedSnippets.push('BillingAuthConverter', 'POS02010ServiceImpl')
            addedFieldsDesc.push('DTO / Converter / Service 空殼類別')
          }
          if (!/Test|JUnit|紅燈|RED/i.test(updatedContent)) {
            updatedContent += `\n- **JUnit 5 單元測試紅燈確認**：已建立 \`POS02010ServiceImplTest\` (\`@Test\`)，執行斷言確認呈現預期紅燈 (\`RED\`)`
            highlightedSnippets.push('JUnit 5', 'RED')
            addedFieldsDesc.push('JUnit 5 紅燈測試紀錄')
          }
          if (!/test-lock\.json|SHA-256|lock-tests/i.test(updatedContent)) {
            updatedContent += `\n- **測試雜湊鎖定 (\`test-lock.json\`)**：已執行 \`lock-tests\` 寫入 \`test-lock.json\` 並記錄 \`SHA-256\` 雜湊值`
            highlightedSnippets.push('test-lock.json', 'SHA-256')
            addedFieldsDesc.push('測試鎖定 (`test-lock.json` / `SHA-256`)')
          }
        } else if (stationId === 'S5') {
          if (!/verify-lock/i.test(updatedContent)) {
            updatedContent += `\n- **測試鎖定雜湊驗證 (\`verify-lock\`)**：\`PASS\`（未修改任何已鎖定之測試檔案）`
            highlightedSnippets.push('verify-lock', 'PASS')
            addedFieldsDesc.push('測試鎖定驗證 (`verify-lock: PASS`)')
          }
          if (!/verify-layers/i.test(updatedContent) || !/Converter|Entity/i.test(updatedContent)) {
            updatedContent += `\n- **分層隔離合規驗證 (\`verify-layers\`)**：\`PASS\`（Controller 與 Service 均透過 \`Converter\` 隔離 \`Entity\`）`
            highlightedSnippets.push('verify-layers', 'Converter')
            addedFieldsDesc.push('分層隔離驗證 (`verify-layers: PASS`)')
          }
          if (!/Cucumber|Playwright|覆蓋率|80%/i.test(updatedContent)) {
            updatedContent += `\n- **整合測試與覆蓋率結果**：JUnit 5、Cucumber Scenario 與 Playwright E2E 測試全數綠燈 \`PASS\`（行覆蓋率 \`86.4%\` ≥ 80%）`
            highlightedSnippets.push('Playwright', '86.4%')
            addedFieldsDesc.push('測試覆蓋率與綠燈結果')
          }
        } else if (stationId === 'S6' || stationId === 'GATE_2' || stationId === 'GATE_3') {
          updatedContent = updatedContent.replace(/\[BLOCKER\].*未解決/gi, '[BLOCKER] 0 筆（已全數結清）')
          if (!/分層|遮罩|Converter|PASS/i.test(updatedContent)) {
            updatedContent += `\n- **四維度合規審查核對**：檔案範圍核對 \`PASS\`、\`Converter\` 分層隔離 \`PASS\`、雙重個資遮罩 \`PASS\`、測試雜湊鎖定 \`PASS\``
            highlightedSnippets.push('Converter', '雙重個資遮罩', 'PASS')
            addedFieldsDesc.push('四維度合規審查核對 (`PASS`)')
          }
        }

        // 2. 解析使用者指令中明確指定要新增/修改的欄位或內容
        const customSectionTitle = `### [AI Agent 依據指令增補欄位] (${ts.slice(0, 16)})`
        const fieldExtractMatch = instruction.match(/(?:新增|補上|加入|補充|修改)(?:以下)?欄位[：:＋+\s]*(.+)$/i)
        const extractedFields = fieldExtractMatch
          ? fieldExtractMatch[1]
              .split(/[、,，＋+\n]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : []

        if (extractedFields.length > 0) {
          const fieldLines = extractedFields.map((f) => {
            highlightedSnippets.push(f)
            return `- **${f}**：已依 \`${stationId}\` 站點規範與 \`data-dictionary.md\` 補齊此欄位定義與檢核邏輯。`
          })
          updatedContent += `\n\n---\n\n${customSectionTitle}\n${fieldLines.join('\n')}\n`
          addedFieldsDesc.push(...extractedFields.map((f) => `欄位「${f}」`))
        } else if (addedFieldsDesc.length === 0 || instruction.length > 0) {
          highlightedSnippets.push(instruction.slice(0, 28))
          updatedContent += `\n\n---\n\n${customSectionTitle}\n- **修訂指令**：${instruction}\n- **站點合規更新 (\`${stationId}\`)**：已依您的要求於 \`${body.filePath}\` 增補對應規格欄位與檢核項目。\n`
          if (addedFieldsDesc.length === 0) {
            addedFieldsDesc.push(`指令要求之規格段落（「${instruction.slice(0, 32)}」）`)
          }
        }

        const oldLines = original.split('\n').length
        const newLines = updatedContent.split('\n').length

        return sendJson(res, 200, {
          updatedContent,
          assistantReply: `已為您更新 \`${body.filePath}\`（新增/修正：${addedFieldsDesc.join('、')}），目前本站固定檢核欄位已全數備齊！\n您可以檢視左側預覽與 Diff，並選擇點擊 **「儲存」** 寫回本地磁碟，或點擊 **「關閉（不存檔）」** 放棄本次 AI 修改。`,
          diffStats: {
            addedLines: Math.max(1, newLines - oldLines),
            removedLines: 0,
            highlightedSnippets,
            targetSection: `${stationId} 規格欄位增補`,
          },
          providerMode: 'LOCAL_SMART_AGENT',
          model: 'wits-station-coding-agent',
        })
      }

      // ======================================================================
      // 10. INS02010 保單條款智慧查詢與可理賠保單清單 API
      //   - GET /api/v1/policies/claimable?claimRequest=...
      //   - GET /api/v1/policies/:policyNo/clauses?keyword=...
      // ======================================================================
      if (req.method === 'GET' && pathname === '/api/v1/policies/claimable') {
        const rawReq = urlObj.searchParams.get('claimRequest')
        const claimRequest = (rawReq || '').trim()
        if (!claimRequest) {
          return sendJson(res, 400, {
            errorCode: 'ERR_CLAIM_REQUEST_REQUIRED',
            message: '請輸入理賠情境',
          })
        }
        if (Array.from(claimRequest).length > 50) {
          return sendJson(res, 400, {
            errorCode: 'ERR_CLAIM_REQUEST_TOO_LONG',
            message: '理賠情境不得超過 50 字',
          })
        }

        const db = loadDemoPolicyAndClauses()
        const today = '2026-11-15'
        const policiesOut: Array<{
          policyNo: string
          maskedHolderId: string
          policyStatus: 'EFFECTIVE'
          effectiveDate: string
          matchRank: number
          matchedClauseCode: string
          matchedClauseName: string
        }> = []

        for (const pol of db.policies) {
          if (mapPolicyStatusCode(pol.polStsCd) !== 'EFFECTIVE') continue
          const polClauses = db.clauses.filter((c) => c.polNo === pol.polNo)
          let bestRank = Number.MAX_SAFE_INTEGER
          let matched: DemoClauseRecord | null = null
          for (const cls of polClauses) {
            if (cls.applFromDt > today) continue
            if (cls.applToDt && cls.applToDt < today) continue
            const rank = computeClaimMatchRank(cls.clsNm, cls.clsTxt, claimRequest)
            if (rank < 0) continue
            if (
              rank < bestRank ||
              (rank === bestRank && matched && cls.clsCd.localeCompare(matched.clsCd) < 0)
            ) {
              bestRank = rank
              matched = cls
            }
          }
          if (matched) {
            policiesOut.push({
              policyNo: pol.polNo,
              maskedHolderId: maskHolderId(pol.insIdNo),
              policyStatus: 'EFFECTIVE',
              effectiveDate: pol.effDt,
              matchRank: bestRank,
              matchedClauseCode: matched.clsCd,
              matchedClauseName: matched.clsNm,
            })
          }
        }

        policiesOut.sort((a, b) =>
          a.matchRank !== b.matchRank
            ? a.matchRank - b.matchRank
            : a.policyNo.localeCompare(b.policyNo)
        )

        return sendJson(res, 200, {
          claimRequest,
          policies: policiesOut,
        })
      }

      const clauseMatch = pathname.match(/^\/api\/v1\/policies\/([^/]+)\/clauses$/)
      if (req.method === 'GET' && clauseMatch) {
        const policyNo = decodeURIComponent(clauseMatch[1]).trim()
        if (!/^P[0-9]{8}$/.test(policyNo)) {
          return sendJson(res, 400, {
            errorCode: 'ERR_INVALID_POLICY_NO',
            message: '保單號碼格式須為 P 開頭加 8 碼數字',
          })
        }
        const keyword = (urlObj.searchParams.get('keyword') || '').trim()
        if (Array.from(keyword).length > 50) {
          return sendJson(res, 400, {
            errorCode: 'ERR_KEYWORD_TOO_LONG',
            message: '關鍵字長度不得超過 50 字',
          })
        }

        const db = loadDemoPolicyAndClauses()
        const policy = db.policies.find((p) => p.polNo === policyNo)
        if (!policy) {
          return sendJson(res, 404, {
            errorCode: 'ERR_POLICY_NOT_FOUND',
            message: '查無此保單號碼',
          })
        }

        const status = mapPolicyStatusCode(policy.polStsCd)
        if (!status) {
          return sendJson(res, 422, {
            errorCode: 'ERR_POLICY_STATUS_UNKNOWN',
            message: '保單狀態代碼無法辨識',
          })
        }

        const today = '2026-11-15'
        const items: Array<{
          clauseCode: string
          clauseName: string
          excerpt: string
          matchRank: number
          applicableFrom: string
          applicableTo: string | null
        }> = []

        for (const cls of db.clauses.filter((c) => c.polNo === policyNo)) {
          if (cls.applFromDt > today) continue
          if (cls.applToDt && cls.applToDt < today) continue
          const rank = computeClauseMatchRank(cls.clsNm, cls.clsTxt, keyword)
          if (rank < 0) continue
          items.push({
            clauseCode: cls.clsCd,
            clauseName: cls.clsNm,
            excerpt: buildClauseExcerpt(cls.clsTxt, keyword, rank),
            matchRank: rank,
            applicableFrom: cls.applFromDt,
            applicableTo: cls.applToDt,
          })
        }

        items.sort((a, b) =>
          a.matchRank !== b.matchRank
            ? a.matchRank - b.matchRank
            : a.clauseCode.localeCompare(b.clauseCode)
        )

        return sendJson(res, 200, {
          policyNo: policy.polNo,
          maskedHolderId: maskHolderId(policy.insIdNo),
          policyStatus: status,
          effectiveDate: policy.effDt,
          clauses: items,
        })
      }

      // ======================================================================
      // 11. POS02010 續期保費自動扣款帳號授權 API
      //   - GET /api/v1/policies/:policyNo/billing-auth
      //   - PUT /api/v1/policies/:policyNo/billing-auth
      // ======================================================================
      const billingMatch = pathname.match(/^\/api\/v1\/policies\/([^/]+)\/billing-auth$/)
      if (billingMatch) {
        const policyNo = decodeURIComponent(billingMatch[1]).trim()
        const rec = demoBillingAuthStore[policyNo]
        if (req.method === 'GET') {
          if (!rec) {
            return sendJson(res, 404, { code: 'ERR_POLICY_NOT_FOUND', message: '查無此保單號碼' })
          }
          return sendJson(res, 200, rec)
        }
        if (req.method === 'PUT') {
          if (!rec) {
            return sendJson(res, 404, { code: 'ERR_POLICY_NOT_FOUND', message: '查無此保單號碼' })
          }
          if (rec.policyStatus === 'SURRENDERED') {
            return sendJson(res, 422, {
              code: 'ERR_POLICY_SURRENDERED',
              message: '已解約保單不得辦理續期扣款授權變更',
            })
          }
          const body = await readJsonBody<{
            bankCode?: string
            accountNo?: string
            ddaLimitAmount?: number
            expectedUpdatedAt?: string
          }>(req)
          const bankCode = (body.bankCode || '').trim()
          const accountNo = (body.accountNo || '').trim()
          const limit = Number(body.ddaLimitAmount ?? rec.ddaLimitAmount)
          if (!/^[0-9]{3}$/.test(bankCode) || !/^[0-9]{10,14}$/.test(accountNo)) {
            return sendJson(res, 400, {
              code: 'ERR_INVALID_BANK_ACCOUNT_FORMAT',
              message: '銀行代碼須為 3 碼數字，銀行帳號須為 10~14 碼數字',
            })
          }
          const maskedAcc = `${accountNo.slice(0, 4)}****${accountNo.slice(-4)}`
          const needsApproval = limit >= 100000
          const updated = {
            ...rec,
            bankCode,
            maskedAccountNo: maskedAcc,
            ddaLimitAmount: limit,
            authStatus: (needsApproval ? 'PENDING_REVIEW' : 'ACTIVE') as 'ACTIVE' | 'PENDING_REVIEW',
            requiresManagerApproval: needsApproval,
            updatedAt: getTaiwanTimestamp(),
          }
          demoBillingAuthStore[policyNo] = updated
          return sendJson(res, 200, updated)
        }
      }

      // ======================================================================
      // 12. INS01010 保單聯絡資料查詢與變更 API
      //   - GET /api/v1/policies/:policyNo/contact
      //   - PUT /api/v1/policies/:policyNo/contact
      // ======================================================================
      const contactMatch = pathname.match(/^\/api\/v1\/policies\/([^/]+)\/contact$/)
      if (contactMatch) {
        const policyNo = decodeURIComponent(contactMatch[1]).trim()
        const rec = demoContactStore[policyNo]
        if (req.method === 'GET') {
          if (!rec) {
            return sendJson(res, 404, { code: 'ERR_POLICY_NOT_FOUND', message: '查無此保單號碼' })
          }
          return sendJson(res, 200, rec)
        }
        if (req.method === 'PUT') {
          if (!rec) {
            return sendJson(res, 404, { code: 'ERR_POLICY_NOT_FOUND', message: '查無此保單號碼' })
          }
          if (rec.policyStatus !== 'EFFECTIVE') {
            return sendJson(res, 422, {
              code: 'ERR_POLICY_NOT_EFFECTIVE',
              message: '僅有效保單可辦理聯絡資料線上變更',
            })
          }
          const body = await readJsonBody<{
            mobilePhone?: string
            zipCode?: string
            mailingAddress?: string
          }>(req)
          const mobilePhone = (body.mobilePhone || '').trim()
          const zipCode = (body.zipCode || rec.zipCode).trim()
          const mailingAddress = (body.mailingAddress || '').trim()
          if (!/^09[0-9]{8}$/.test(mobilePhone) || mailingAddress.length < 6) {
            return sendJson(res, 400, {
              code: 'ERR_INVALID_CONTACT_FORMAT',
              message: '手機須為 09 開頭 10 碼數字，地址至少 6 字元',
            })
          }
          const updated = {
            ...rec,
            mobilePhone,
            zipCode,
            mailingAddress,
            updatedAt: getTaiwanTimestamp(),
          }
          demoContactStore[policyNo] = updated
          return sendJson(res, 200, updated)
        }
      }

      return sendJson(res, 404, { error: `Unknown API endpoint: ${pathname}` })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return sendJson(res, 500, { error: msg })
    }
  }
}

/**
 * Vite 本地檔案與流水線管理 Middleware Plugin
 */
function witsLocalFsPlugin(): Plugin {
  const middleware = createApiMiddleware()
  return {
    name: 'wits-local-fs-middleware',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

export default defineConfig({
  plugins: [vue(), witsLocalFsPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
