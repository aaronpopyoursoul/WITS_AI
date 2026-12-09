import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { runStationChat, runSpecReview } from './ai-engine.mjs'

let runtimeGeminiKey = ''
let runtimeGeminiModel = ''

function findWorkspaceRoot() {
  let curr = process.cwd()
  for (let i = 0; i < 4; i++) {
    if (fs.existsSync(path.join(curr, 'openspec', 'specs'))) {
      return curr
    }
    const parent = path.dirname(curr)
    if (parent === curr) break
    curr = parent
  }
  return process.cwd()
}

const WORKSPACE_ROOT = findWorkspaceRoot()
const CHANGES_DIR = path.join(WORKSPACE_ROOT, 'openspec', 'changes')
const ARCHIVE_DIR = path.join(CHANGES_DIR, 'archive')
const SPECS_DIR = path.join(WORKSPACE_ROOT, 'openspec', 'specs')
const LOG_FILE = path.join(WORKSPACE_ROOT, 'logs', 'pipeline-events.jsonl')
const SAMPLE_LOG_FILE = path.join(WORKSPACE_ROOT, 'logs', 'pipeline-events.sample.jsonl')

const FEATURE_SPEC_MAP = {
  POS02010: 'openspec/specs/POS02010-billing-auth/spec.md',
  INS01010: 'openspec/specs/INS01010-policy-contact/spec.md',
  INS02010: 'openspec/specs/INS02010-policy-clause/spec.md',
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
]

const STAGE_LABELS = {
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

// 記憶體覆寫快取（解決 Vercel Serverless 唯讀磁碟在展示時的即時編輯需求）
const inMemoryFiles = new Map()
const inMemoryNewTickets = new Map()
const deletedTicketIds = new Set()
let inMemoryEvents = null
let cachedDemoDb = null

function getTaiwanTimestamp() {
  const now = new Date()
  const tzOffsetMs = 8 * 60 * 60 * 1000
  const local = new Date(now.getTime() + tzOffsetMs)
  return local.toISOString().replace(/\.\d{3}Z$/, '+08:00')
}

function computeSha256(content) {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex')
}

function resolveSafePath(relPath) {
  const cleaned = String(relPath || '').replace(/^[/\\]+/, '')
  const resolved = path.resolve(WORKSPACE_ROOT, cleaned)
  if (!resolved.startsWith(WORKSPACE_ROOT)) {
    throw new Error('Forbidden path outside workspace root')
  }
  return resolved
}

function readRelFile(relPath) {
  const norm = relPath.replace(/^[/\\]+/, '').replace(/\\/g, '/')
  if (inMemoryFiles.has(norm)) {
    return inMemoryFiles.get(norm)
  }
  const full = resolveSafePath(norm)
  if (!fs.existsSync(full)) return null
  const content = fs.readFileSync(full, 'utf8')
  const stat = fs.statSync(full)
  return {
    content,
    updatedAt: stat.mtime.toISOString(),
  }
}

function writeRelFile(relPath, content) {
  const norm = relPath.replace(/^[/\\]+/, '').replace(/\\/g, '/')
  const updatedAt = new Date().toISOString()
  inMemoryFiles.set(norm, { content, updatedAt })
  try {
    const full = resolveSafePath(norm)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(full, content, 'utf8')
  } catch {
    // Vercel Serverless 環境為唯讀檔案系統，使用 inMemoryFiles 維持工作階段狀態
  }
  return {
    path: norm,
    content,
    sha256: computeSha256(content),
    updatedAt,
    size: Buffer.byteLength(content, 'utf8'),
  }
}

function getMainSpecRelPath(featureId) {
  const upper = String(featureId || 'POS02010').trim().toUpperCase()
  return FEATURE_SPEC_MAP[upper] || 'openspec/specs/POS02010-billing-auth/spec.md'
}

function resolveTicketLocation(ticketId) {
  const activeDir = path.join(CHANGES_DIR, ticketId)
  if (fs.existsSync(activeDir) || inMemoryFiles.has(`openspec/changes/${ticketId}/ticket-record.md`)) {
    return {
      ticketDir: activeDir,
      relBaseDir: `openspec/changes/${ticketId}`,
      inArchiveFolder: false,
    }
  }
  const archivedDir = path.join(ARCHIVE_DIR, ticketId)
  if (fs.existsSync(archivedDir) || inMemoryFiles.has(`openspec/changes/archive/${ticketId}/ticket-record.md`)) {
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

function ensureInMemoryTicketTemplate(ticketId, featureId = 'INS02010', title = '新增保單條款關鍵字查詢與事故情境可理賠保單清單作業') {
  const relBaseDir = `openspec/changes/${ticketId}`
  if (readRelFile(`${relBaseDir}/proposal.md`)) return relBaseDir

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
  const ticketType = ticketId.startsWith('NEW') ? 'NEW_FEATURE' : 'CHANGE_REQUEST'
  const requesterRole = isIns02010 ? '保單行政客服人員' : '保全科經辦人員'
  const ts = getTaiwanTimestamp()

  inMemoryNewTickets.set(ticketId, relBaseDir)

  writeRelFile(
    `${relBaseDir}/ticket.yaml`,
    `ticketId: ${ticketId}\nticketType: ${ticketType}\ntargetFeatureId: ${featureId}\nrelatedTableIds:\n${tableList.map((t) => `  - ${t}`).join('\n')}\ntitle: "${title}"\nrequesterRole: ${requesterRole}\npriority: P1_HIGH\n`
  )
  writeRelFile(
    `${relBaseDir}/proposal.md`,
    `# 需求整理與範圍確認書 — ${ticketId} ${title}\n\n- **需求單號**：\`${ticketId}\`\n- **功能代號**：\`${featureId}\`\n- **關聯資料表**：${tableMarkdown}\n- **資料字典標準欄位**：${dictTermsMarkdown}\n- **單據類型**：\`${ticketType}\`\n- **優先級**：\`P1_HIGH\`\n- **提案單位**：${requesterRole}\n- **產出站點**：站點 1 (\`s1-requirement-proposal\`)\n\n---\n\n## 1. 需求背景與目的\n- 客服人員受理保戶詢問與理賠諮詢時，需依保單號碼與關鍵字查找該保單適用中的南山人壽保單條款摘錄，並依事故情境（如車禍、住院、手術）自動篩選出狀態為有效 (EFFECTIVE) 之可理賠保單清單。\n\n## 2. 作業範圍界定\n### 2.1 本次處理範圍 (In Scope)\n- [x] 對齊 \`openspec/specs/data-dictionary.md\` 標準欄位（${dictTermsMarkdown}）\n- [x] 維持既有資料表結構不變（免 DDL 異動）\n\n### 2.2 不在本次處理範圍 (Out of Scope)\n- 無關聯模組之非必要變更\n`
  )
  writeRelFile(
    `${relBaseDir}/spec-delta.md`,
    `# 影響範圍分析與規格變更說明書 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 2 (\`s2-sdd-impact-and-spec\`)\n- **確認關卡**：Gate 1 — 待 PM Aaron 確認簽核\n- **使用資料表**：${tableMarkdown}\n- **是否異動資料表結構**：否\n\n---\n\n## 第一部分：影響範圍分析\n- 允許新增或修改的檔案清單 (\`allowedFiles\`)：\`${featureId}ServiceImpl.java\`、\`${dtoName}.java\`、\`${converterName}.java\`、\`${featureId}View.vue\`\n\n## 第二部分：規格變更內容 (Spec Delta)\n- **商業規則編號**：\`BR-${featureId}-01\`\n- **DTO 與 Converter 遮罩規範**：透過 \`${converterName}\` 進行 \`maskedHolderId\` 個資遮罩轉換。\n`
  )
  writeRelFile(
    `${relBaseDir}/bdd/bdd-scenarios.md`,
    `# BDD 驗收測試情境規格書 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 3 (\`s3-bdd-acceptance-scenarios\`)\n\n## Gherkin 驗收劇本\n\`\`\`gherkin\n@${featureId} @${ticketId} @happy-path @validation-boundary\nFeature: ${featureId} ${title}\n  Scenario: 正常執行業務作業並檢視前端驗證元件\n    Given 系統存在有效保單 "P20260031"\n    When 操作人員於畫面點擊 data-testid="${featureId.toLowerCase()}-search-btn" 送出查詢請求\n    Then 系統應回傳狀態碼 200 且畫面顯示 data-testid="${featureId.toLowerCase()}-policy-status"\n\`\`\`\n`
  )
  writeRelFile(
    `${relBaseDir}/tdd/tdd-skeleton.md`,
    `# TDD 程式骨架與單元測試鎖定規格書 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 4 (\`s4-tdd-skeleton-and-tests\`)\n- **分層空殼類別**：已建立 \`${dtoName}\`、\`${converterName}\` 與 \`${featureId}Service\` 空殼類別\n- **JUnit 5 紅燈確認**：已建立 \`@Test\` 單元測試斷言並確認呈現預期紅燈 (\`RED\`)\n- **雜湊鎖定**：已執行 \`lock-tests\` 寫入 \`test-lock.json\` 記錄 \`SHA-256\` 雜湊值\n`
  )
  writeRelFile(
    `${relBaseDir}/tdd/test-plan.md`,
    `# 單元測試計畫與執行紀錄 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 5 (\`s5-tdd-implementation\`)\n- **測試鎖定檢查**：\`verify-lock\` 驗證 \`test-lock.json\` 結果為 \`PASS\`\n- **分層隔離檢查**：\`verify-layers\` 驗證 \`Converter\` 隔離 \`Entity\` 結果為 \`PASS\`\n- **測試覆蓋率與結果**：單元測試、Cucumber Scenario 與 Playwright 測試全數綠燈 \`PASS\` (覆蓋率 > 80%)\n`
  )
  writeRelFile(
    `${relBaseDir}/review-report.md`,
    `# 程式碼審查報告 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 6 (\`s6-code-review-and-release\`)\n- **人工簽核關卡**：Gate 2 與 Gate 3 待 PM Aaron 審閱簽核\n\n## 1. 基本核對結果\n- **修改檔案是否皆在允許清單內**：PASS\n- **測試檔案雜湊鎖定是否一致**：PASS\n- **Service 是否透過 Converter 隔離 Entity 與雙重個資遮罩**：PASS\n`
  )
  if (!readRelFile(`${relBaseDir}/ticket-record.md`)) {
    writeRelFile(
      `${relBaseDir}/ticket-record.md`,
      `---\nticketId: ${ticketId}\nfeatureId: ${featureId}\nticketType: ${ticketType}\ntitle: ${title}\npriority: P1_HIGH\nrequesterRole: ${requesterRole}\ncurrentStage: S1\nowner: PM Aaron\nreworkCount: 0\nupdatedAt: ${ts}\n---\n`
    )
    updateTicketRecord(ticketId, 'S1', 0, {
      timestamp: ts,
      stage: 'S1',
      action: 'CREATED',
      operator: 'PM Aaron',
      comment: `由 PM Aaron 建立新工單 ${ticketId}（${title}），初始化六大站點標準範本。`,
    })
  }
  return relBaseDir
}

function parseTicketRecord(ticketId, relBaseDir) {
  const recordRel = `${relBaseDir}/ticket-record.md`
  const yamlRel = `${relBaseDir}/ticket.yaml`
  const recordObj = readRelFile(recordRel)
  const yamlObj = readRelFile(yamlRel)
  const recordText = recordObj ? recordObj.content : ''
  const yamlText = yamlObj ? yamlObj.content : ''

  const getMeta = (key, fallback = '') => {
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

  const auditHistory = []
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

  const currentIdx = STAGE_ORDER.indexOf(currentStage)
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

  const stations = stationDefs.map((def) => {
    const fObj = readRelFile(def.rel)
    const exists = Boolean(fObj)
    const content = fObj ? fObj.content : ''
    let status = 'PENDING'
    if (isArchived || currentIdx > def.stageIdx) status = 'COMPLETED'
    else if (currentIdx === def.stageIdx) status = 'IN_PROGRESS'
    return {
      stationId: def.id,
      name: def.name,
      filePath: def.rel,
      exists,
      updatedAt: fObj ? fObj.updatedAt : '',
      sha256: exists ? computeSha256(content).slice(0, 12) : '',
      size: exists ? Buffer.byteLength(content, 'utf8') : 0,
      status,
    }
  })

  const createdEntry =
    auditHistory.find((e) => e.action === 'CREATED') || auditHistory[0]
  const createdAt =
    getMeta('createdAt', '') || createdEntry?.timestamp || updatedAt

  return {
    ticketId,
    featureId,
    ticketType,
    title,
    priority,
    requesterRole,
    currentStage: isArchived ? 'ARCHIVED' : currentStage,
    currentStageLabel: isArchived ? STAGE_LABELS.ARCHIVED : STAGE_LABELS[currentStage] || currentStage,
    isArchived,
    archivedAt: isArchived ? updatedAt : undefined,
    mergedSpecPath,
    baseDir: relBaseDir,
    owner,
    reworkCount,
    createdAt,
    updatedAt,
    recordPath: `${relBaseDir}/ticket-record.md`,
    ticketYamlPath: `${relBaseDir}/ticket.yaml`,
    stations,
    auditHistory,
  }
}

function updateTicketRecord(ticketId, nextStage, reworkCount, newEntry) {
  const loc = resolveTicketLocation(ticketId)
  const relBaseDir = loc.relBaseDir
  const parsed = parseTicketRecord(ticketId, relBaseDir)
  const allEntries = [...parsed.auditHistory, newEntry]
  const nextStageIdx = STAGE_ORDER.indexOf(nextStage)

  const stationRows = [
    { id: 'S1', label: '`s1-requirement-proposal` (SDD 需求整理)', path: `${relBaseDir}/proposal.md`, idx: 0, desc: '對齊資料字典統一業務名詞，界定 In/Out Scope' },
    { id: 'S2', label: '`s2-sdd-impact-and-spec` (SDD 規格設計)', path: `${relBaseDir}/spec-delta.md`, idx: 1, desc: '盤點允許修改檔案清單與撰寫規格變更說明' },
    { id: 'S3', label: '`s3-bdd-acceptance-scenarios` (BDD 驗收情境)', path: `${relBaseDir}/bdd/bdd-scenarios.md`, idx: 3, desc: '產出 Gherkin 繁體中文驗收測試劇本與測試骨架' },
    { id: 'S4', label: '`s4-tdd-skeleton-and-tests` (TDD 建立測試)', path: `${relBaseDir}/tdd/tdd-skeleton.md`, idx: 4, desc: '建立分層空殼與 JUnit 5 紅燈單元測試並鎖定 SHA-256' },
    { id: 'S5', label: '`s5-tdd-implementation` (TDD 程式實作)', path: `${relBaseDir}/tdd/test-plan.md`, idx: 5, desc: '完成商業邏輯實作並通過 verify-lock 與 verify-layers' },
    { id: 'S6', label: '`s6-code-review-and-release` (審查與歸檔)', path: `${relBaseDir}/review-report.md`, idx: 6, desc: '產出程式碼審查報告並送交 Gate 2 / Gate 3 簽核歸檔' },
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
createdAt: ${parsed.createdAt || newEntry.timestamp}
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
本工單由 **PM Aaron** 納管追蹤，所有站點產出與人工確認關卡（\`GATE 1\` / \`GATE 2\` / \`GATE 3\`）之簽核與退回紀錄均即時同步寫入檔案與 \`logs/pipeline-events.jsonl\`。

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
  writeRelFile(`${relBaseDir}/ticket-record.md`, markdown)
}

function scanDirectoryFiles(dirPath, category, results) {
  if (!fs.existsSync(dirPath)) return
  const entries = fs.readdirSync(dirPath, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dirPath, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'target' || entry.name === 'dist') continue
      scanDirectoryFiles(full, category, results)
    } else if (/\.(md|drawio|yaml|yml|json|jsonl|feature|vue|ts|java|sql|xml)$/i.test(entry.name)) {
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

function loadDemoPolicyAndClauses() {
  if (cachedDemoDb) return cachedDemoDb

  const policies = [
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

  const clauses = [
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

  const sqlPath = path.join(WORKSPACE_ROOT, 'backend', 'src', 'main', 'resources', 'data-clauses.sql')
  if (fs.existsSync(sqlPath)) {
    const rawSql = fs.readFileSync(sqlPath, 'utf8')
    const re = /INSERT INTO dtcls001 \(pol_no, cls_cd, cls_nm, cls_txt, appl_from_dt, appl_to_dt\) VALUES \('([^']+)', '([^']+)', '([^']+)', '([\s\S]*?)', DATE '([^']+)', NULL\);/g
    let match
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

function maskHolderId(id) {
  if (!id || id.length < 4) return id
  const end = Math.min(7, id.length)
  return id.slice(0, 3) + '*'.repeat(end - 3) + id.slice(end)
}

function mapPolicyStatusCode(code) {
  if (code === '01') return 'EFFECTIVE'
  if (code === '02') return 'LAPSED'
  if (code === '09') return 'SURRENDERED'
  return null
}

function computeClauseMatchRank(clauseName, clauseText, keyword) {
  if (!keyword) return 0
  if (clauseName === keyword) return 1
  if (clauseName.includes(keyword)) return 2
  if (clauseText.includes(keyword)) return 3
  return -1
}

function computeClaimMatchRank(clauseName, clauseText, claimRequest) {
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

function buildClauseExcerpt(text, keyword, rank) {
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

const demoBillingAuthStore = {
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

const demoContactStore = {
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

export default async function handler(req, res) {
  const urlObj = new URL(req.url || '/', 'http://localhost')
  const pathname = urlObj.pathname

  const sendJson = (status, payload) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(payload))
  }

  try {
    const body = typeof req.body === 'object' && req.body !== null ? req.body : {}

    // 1. GET /api/fs/tree
    if (req.method === 'GET' && pathname === '/api/fs/tree') {
      const files = []
      scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'docs'), 'docs', files)
      scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'openspec', 'specs'), 'specs', files)
      scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'openspec', 'changes'), 'changes', files)
      scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'skills'), 'skills', files)
      scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'logs'), 'logs', files)
      scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'schemas'), 'schemas', files)
      scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'backend', 'src'), 'backend', files)
      scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'frontend', 'src'), 'frontend', files)
      scanDirectoryFiles(path.join(WORKSPACE_ROOT, 'frontend', 'tests'), 'frontend', files)
      return sendJson(200, { files })
    }

    // 2. GET /api/fs/file
    if (req.method === 'GET' && pathname === '/api/fs/file') {
      const relPath = urlObj.searchParams.get('path') || ''
      if (!relPath) return sendJson(400, { error: 'Missing path query parameter' })
      let fObj = readRelFile(relPath)
      if (!fObj) {
        const m = relPath.match(/^openspec\/changes\/((?:NEW|CR)-\d{4}-\d{3})\//)
        if (m) {
          ensureInMemoryTicketTemplate(m[1])
          fObj = readRelFile(relPath)
        }
      }
      if (!fObj) return sendJson(404, { error: `File not found: ${relPath}` })
      return sendJson(200, {
        path: relPath,
        content: fObj.content,
        sha256: computeSha256(fObj.content),
        updatedAt: fObj.updatedAt,
        size: Buffer.byteLength(fObj.content, 'utf8'),
      })
    }

    // 3. PUT /api/fs/file
    if (req.method === 'PUT' && pathname === '/api/fs/file') {
      if (!body.path || typeof body.content !== 'string') {
        return sendJson(400, { error: 'Missing path or content in request body' })
      }
      const normPath = String(body.path).replace(/^\/+/, '').replace(/\\/g, '/')
      if (normPath.startsWith('openspec/changes/archive/')) {
        return sendJson(403, {
          error: '歷史結案歸檔工單（archive/）受稽核保護，禁止異動與儲存',
        })
      }
      const saved = writeRelFile(body.path, body.content)
      return sendJson(200, { ok: true, ...saved })
    }

    // 4. GET /api/pipeline/state
    if (req.method === 'GET' && pathname === '/api/pipeline/state') {
      const activeDirs = fs.existsSync(CHANGES_DIR)
        ? fs
            .readdirSync(CHANGES_DIR, { withFileTypes: true })
            .filter((d) => d.isDirectory() && d.name !== '_template' && d.name !== 'archive')
            .map((d) => ({ id: d.name, relBaseDir: `openspec/changes/${d.name}` }))
        : []

      const archivedDirs = fs.existsSync(ARCHIVE_DIR)
        ? fs
            .readdirSync(ARCHIVE_DIR, { withFileTypes: true })
            .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
            .map((d) => ({ id: d.name, relBaseDir: `openspec/changes/archive/${d.name}` }))
        : []

      const combinedMap = new Map()
      for (const entry of [...activeDirs, ...archivedDirs]) {
        if (!deletedTicketIds.has(entry.id)) {
          combinedMap.set(entry.id, entry.relBaseDir)
        }
      }
      for (const [id, relBaseDir] of inMemoryNewTickets.entries()) {
        if (!deletedTicketIds.has(id)) {
          combinedMap.set(id, relBaseDir)
        }
      }

      const allEntries = Array.from(combinedMap.entries()).map(([id, relBaseDir]) => ({
        id,
        relBaseDir,
      }))
      const tickets = allEntries
        .map((entry) => parseTicketRecord(entry.id, entry.relBaseDir))
        .sort((a, b) => {
          const tb = Date.parse(b.createdAt || b.updatedAt || '') || 0
          const ta = Date.parse(a.createdAt || a.updatedAt || '') || 0
          if (tb !== ta) return tb - ta
          return b.ticketId.localeCompare(a.ticketId)
        })

      if (!inMemoryEvents) {
        inMemoryEvents = []
        const logSource = fs.existsSync(LOG_FILE) ? LOG_FILE : SAMPLE_LOG_FILE
        if (fs.existsSync(logSource)) {
          for (const line of fs.readFileSync(logSource, 'utf8').split('\n')) {
            if (!line.trim()) continue
            try {
              inMemoryEvents.push(JSON.parse(line))
            } catch {
              // ignore
            }
          }
        }
      }

      return sendJson(200, {
        operator: 'PM Aaron',
        tickets,
        events: inMemoryEvents,
      })
    }

    // 5. POST /api/pipeline/action
    if (req.method === 'POST' && pathname === '/api/pipeline/action') {
      const { ticketId, action, stationOrGate } = body
      if (!ticketId || !action || !stationOrGate) {
        return sendJson(400, { error: 'Missing required fields' })
      }
      const loc = resolveTicketLocation(ticketId)
      if (!loc.inArchiveFolder && !fs.existsSync(loc.ticketDir) && !readRelFile(`${loc.relBaseDir}/ticket-record.md`)) {
        ensureInMemoryTicketTemplate(ticketId)
      }
      const currentTicket = parseTicketRecord(ticketId, loc.relBaseDir)

      if (body.filePath && typeof body.fileContent === 'string') {
        writeRelFile(body.filePath, body.fileContent)
      }

      const ts = getTaiwanTimestamp()
      let nextStage = currentTicket.currentStage
      let reworkCount = currentTicket.reworkCount
      let actionLabel = 'ADVANCE'
      const stageIdx = STAGE_ORDER.indexOf(stationOrGate)
      const PREV_MAP = {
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
        nextStage = body.targetStage || (stageIdx >= 0 && stageIdx < STAGE_ORDER.length - 1 ? STAGE_ORDER[stageIdx + 1] : nextStage)
      } else if (action === 'RETURN_STATION' || action === 'REJECT_GATE') {
        actionLabel = 'REJECTED'
        reworkCount += 1
        nextStage = body.targetStage || PREV_MAP[stationOrGate] || 'S1'
      } else if (action === 'APPROVE_GATE') {
        actionLabel = 'APPROVED'
        if (stationOrGate === 'GATE_1') nextStage = 'S3'
        else if (stationOrGate === 'GATE_2') nextStage = 'GATE_3'
        else if (stationOrGate === 'GATE_3') nextStage = 'ARCHIVED'
      }

      const finalComment = (body.comment || `PM Aaron 執行 ${action} → ${nextStage}`).trim()
      updateTicketRecord(ticketId, nextStage, reworkCount, {
        timestamp: ts,
        stage: stationOrGate,
        action: actionLabel,
        operator: 'PM Aaron',
        comment: finalComment,
      })

      if (inMemoryEvents) {
        inMemoryEvents.push({
          eventId: `evt-${ticketId}-${stationOrGate}-${Date.now().toString().slice(-4)}`,
          ticketId,
          featureId: currentTicket.featureId,
          stationId: stationOrGate,
          status: actionLabel === 'REJECTED' ? 'REJECTED' : actionLabel === 'APPROVED' ? 'APPROVED' : 'COMPLETED',
          approvalGate: stationOrGate.startsWith('GATE_') ? stationOrGate : 'NONE',
          reviewer: 'PM Aaron',
          startedAt: ts,
          completedAt: ts,
          durationSeconds: 300,
          reworkCount: actionLabel === 'REJECTED' ? 1 : 0,
          requiresTableChange: false,
          outputs: [],
          checkResults: {
            namingCheck: 'PASS',
            layerIsolationCheck: 'PASS',
            tableStructureCheck: 'PASS',
            testLockCheck: 'PASS',
          },
          note: finalComment,
        })
      }

      const updatedTicket = parseTicketRecord(ticketId, loc.relBaseDir)
      return sendJson(200, { ok: true, ticket: updatedTicket })
    }

    // 5b. POST /api/pipeline/create-ticket
    if (req.method === 'POST' && pathname === '/api/pipeline/create-ticket') {
      const ticketId = String(body.ticketId || '').trim().toUpperCase()
      if (!ticketId || !/^(NEW|CR)-\d{4}-\d{3}$/.test(ticketId)) {
        return sendJson(400, { error: '單號格式須為 NEW-2026-xxx 或 CR-2026-xxx' })
      }
      const featureId = String(body.featureId || 'INS02010').trim().toUpperCase()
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
      const title = String(body.title || '新建需求變更作業').trim()
      const priority = body.priority || 'P1_HIGH'
      const requesterRole = body.requesterRole || '保單行政客服人員'
      const ts = getTaiwanTimestamp()
      const relBaseDir = `openspec/changes/${ticketId}`

      deletedTicketIds.delete(ticketId)
      inMemoryNewTickets.set(ticketId, relBaseDir)

      writeRelFile(
        `${relBaseDir}/ticket.yaml`,
        `ticketId: ${ticketId}\nticketType: ${ticketType}\ntargetFeatureId: ${featureId}\nrelatedTableIds:\n${tableList.map((t) => `  - ${t}`).join('\n')}\ntitle: "${title}"\nrequesterRole: ${requesterRole}\npriority: ${priority}\n`
      )
      writeRelFile(
        `${relBaseDir}/proposal.md`,
        `# 需求整理與範圍確認書 — ${ticketId} ${title}\n\n- **需求單號**：\`${ticketId}\`\n- **功能代號**：\`${featureId}\`\n- **關聯資料表**：${tableMarkdown}\n- **資料字典標準欄位**：${dictTermsMarkdown}\n- **單據類型**：\`${ticketType}\`\n- **優先級**：\`${priority}\`\n- **提案單位**：${requesterRole}\n- **產出站點**：站點 1 (\`s1-requirement-proposal\`)\n\n---\n\n## 1. 需求背景與目的\n- ${body.businessBackground || '請填寫本次需求背景與調整目的。'}\n\n## 2. 作業範圍界定\n### 2.1 本次處理範圍 (In Scope)\n- [x] 對齊 \`openspec/specs/data-dictionary.md\` 標準欄位（${dictTermsMarkdown}）\n- [x] 維持既有資料表結構不變（免 DDL 異動）\n\n### 2.2 不在本次處理範圍 (Out of Scope)\n- 無關聯模組之非必要變更\n`
      )
      writeRelFile(
        `${relBaseDir}/spec-delta.md`,
        `# 影響範圍分析與規格變更說明書 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 2 (\`s2-sdd-impact-and-spec\`)\n- **確認關卡**：Gate 1 — 待 PM Aaron 確認簽核\n- **使用資料表**：${tableMarkdown}\n- **是否異動資料表結構**：否\n\n---\n\n## 第一部分：影響範圍分析\n- 允許新增或修改的檔案清單 (\`allowedFiles\`)：\`${featureId}ServiceImpl.java\`、\`${dtoName}.java\`、\`${converterName}.java\`、\`${featureId}View.vue\`\n\n## 第二部分：規格變更內容 (Spec Delta)\n- **商業規則編號**：\`BR-${featureId}-01\`\n- **DTO 與 Converter 遮罩規範**：透過 \`${converterName}\` 進行 \`maskedHolderId\` 個資遮罩轉換。\n`
      )
      writeRelFile(
        `${relBaseDir}/bdd/bdd-scenarios.md`,
        `# BDD 驗收測試情境規格書 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 3 (\`s3-bdd-acceptance-scenarios\`)\n\n## Gherkin 驗收劇本\n\`\`\`gherkin\n@${featureId} @${ticketId} @happy-path @validation-boundary\nFeature: ${featureId} ${title}\n  Scenario: 正常執行業務作業並檢視前端驗證元件\n    Given 系統存在有效保單 "P20260031"\n    When 操作人員於畫面點擊 data-testid="${featureId.toLowerCase()}-search-btn" 送出查詢請求\n    Then 系統應回傳狀態碼 200 且畫面顯示 data-testid="${featureId.toLowerCase()}-policy-status"\n\`\`\`\n`
      )
      writeRelFile(
        `${relBaseDir}/tdd/tdd-skeleton.md`,
        `# TDD 程式骨架與單元測試鎖定規格書 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 4 (\`s4-tdd-skeleton-and-tests\`)\n- **分層空殼類別**：已建立 \`${dtoName}\`、\`${converterName}\` 與 \`${featureId}Service\` 空殼類別\n- **JUnit 5 紅燈確認**：已建立 \`@Test\` 單元測試斷言並確認呈現預期紅燈 (\`RED\`)\n- **雜湊鎖定**：已執行 \`lock-tests\` 寫入 \`test-lock.json\` 記錄 \`SHA-256\` 雜湊值\n`
      )
      writeRelFile(
        `${relBaseDir}/tdd/test-plan.md`,
        `# 單元測試計畫與執行紀錄 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 5 (\`s5-tdd-implementation\`)\n- **測試鎖定檢查**：\`verify-lock\` 驗證 \`test-lock.json\` 結果為 \`PASS\`\n- **分層隔離檢查**：\`verify-layers\` 驗證 \`Converter\` 隔離 \`Entity\` 結果為 \`PASS\`\n- **測試覆蓋率與結果**：單元測試、Cucumber Scenario 與 Playwright 測試全數綠燈 \`PASS\` (覆蓋率 > 80%)\n`
      )
      writeRelFile(
        `${relBaseDir}/review-report.md`,
        `# 程式碼審查報告 — ${ticketId} (${featureId})\n\n- **產出站點**：站點 6 (\`s6-code-review-and-release\`)\n- **人工簽核關卡**：Gate 2 與 Gate 3 待 PM Aaron 審閱簽核\n\n## 1. 基本核對結果\n- **修改檔案是否皆在允許清單內**：PASS\n- **測試檔案雜湊鎖定是否一致**：PASS\n- **Service 是否透過 Converter 隔離 Entity 與雙重個資遮罩**：PASS\n`
      )

      writeRelFile(
        `${relBaseDir}/ticket-record.md`,
        `---\nticketId: ${ticketId}\nfeatureId: ${featureId}\nticketType: ${ticketType}\ntitle: ${title}\npriority: ${priority}\nrequesterRole: ${requesterRole}\ncurrentStage: S1\nowner: PM Aaron\nreworkCount: 0\ncreatedAt: ${ts}\nupdatedAt: ${ts}\n---\n`
      )
      updateTicketRecord(ticketId, 'S1', 0, {
        timestamp: ts,
        stage: 'S1',
        action: 'CREATED',
        operator: 'PM Aaron',
        comment: `由 PM Aaron 建立新工單 ${ticketId}（${title}），初始化六大站點標準範本。`,
      })

      const newTicket = parseTicketRecord(ticketId, relBaseDir)
      return sendJson(201, { ok: true, ticket: newTicket })
    }

    // 5c. POST /api/pipeline/delete-ticket
    if (req.method === 'POST' && pathname === '/api/pipeline/delete-ticket') {
      const ticketId = String(body.ticketId || '').trim()
      if (!ticketId) return sendJson(400, { error: '無效的工單單號' })
      deletedTicketIds.add(ticketId)
      inMemoryNewTickets.delete(ticketId)
      return sendJson(200, { ok: true, deletedTicketId: ticketId })
    }

    // 6. GET & POST /api/ai/config (支援 Vercel 環境變數 + 執行期記憶體覆寫)
    if (pathname === '/api/ai/config') {
      if (req.method === 'POST') {
        if (typeof body.apiKey === 'string') {
          runtimeGeminiKey = body.apiKey.trim()
        }
        if (typeof body.model === 'string' && body.model.trim()) {
          runtimeGeminiModel = body.model.trim()
        }
      }
      const envKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim()
      const effectiveKey = runtimeGeminiKey || envKey
      const hasEnvKey = Boolean(envKey && envKey.length > 6)
      const hasKey = Boolean(effectiveKey && effectiveKey.length > 6)
      const effectiveModel =
        runtimeGeminiModel || process.env.GEMINI_MODEL || process.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash'

      return sendJson(200, {
        ok: true,
        hasApiKey: hasKey,
        hasServerEnvKey: hasEnvKey,
        maskedKey: hasKey ? `${effectiveKey.slice(0, 4)}****${effectiveKey.slice(-4)}` : '',
        model: effectiveModel,
        provider: 'GOOGLE_GEMINI',
      })
    }

    // 7. POST /api/ai/station-chat (支援 EDIT 編修與 Gate REVIEW_QA 唯讀審核問答)
    if (req.method === 'POST' && pathname === '/api/ai/station-chat') {
      const headerKey = String(req.headers['x-gemini-api-key'] || '').trim()
      const envKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim()
      const activeApiKey = String(body.apiKey || headerKey || runtimeGeminiKey || envKey).trim()
      const activeModel = String(
        body.model || runtimeGeminiModel || process.env.GEMINI_MODEL || process.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash'
      ).trim()

      try {
        const result = await runStationChat({
          ticketId: String(body.ticketId || 'CR-2026-002'),
          featureId: String(body.featureId || ''),
          stationId: String(body.stationId || 'S1'),
          stationTitle: String(body.stationTitle || ''),
          filePath: String(body.filePath || ''),
          currentContent: String(body.currentContent || ''),
          instruction: String(body.instruction || ''),
          mode: body.mode === 'REVIEW_QA' ? 'REVIEW_QA' : 'EDIT',
          conversationHistory: Array.isArray(body.conversationHistory) ? body.conversationHistory : [],
          apiKey: activeApiKey,
          model: activeModel,
          readTextFile: (relPath) => {
            const f = readRelFile(relPath)
            return f ? f.content : null
          },
        })
        return sendJson(200, result)
      } catch (aiErr) {
        const errMsg = aiErr instanceof Error ? aiErr.message : String(aiErr)
        return sendJson(502, { error: `Google Gemini API 呼叫失敗：${errMsg}` })
      }
    }

    // 7b. POST /api/ai/spec-review (真實 AI 規格邊界審查)
    if (req.method === 'POST' && pathname === '/api/ai/spec-review') {
      const headerKey = String(req.headers['x-gemini-api-key'] || '').trim()
      const envKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim()
      const activeApiKey = String(body.apiKey || headerKey || runtimeGeminiKey || envKey).trim()
      const activeModel = String(
        body.model || runtimeGeminiModel || process.env.GEMINI_MODEL || process.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash'
      ).trim()

      try {
        const result = await runSpecReview({
          ticketId: String(body.ticketId || 'CR-2026-002'),
          featureId: String(body.featureId || ''),
          stationId: String(body.stationId || 'S1'),
          stationTitle: String(body.stationTitle || ''),
          filePath: String(body.filePath || ''),
          currentContent: String(body.currentContent || ''),
          apiKey: activeApiKey,
          model: activeModel,
          readTextFile: (relPath) => {
            const f = readRelFile(relPath)
            return f ? f.content : null
          },
        })
        return sendJson(200, result)
      } catch (aiErr) {
        const errMsg = aiErr instanceof Error ? aiErr.message : String(aiErr)
        return sendJson(502, { error: `AI 規格邊界審查呼叫失敗：${errMsg}` })
      }
    }

    // 8. INS02010: GET /api/v1/policies/claimable
    if (req.method === 'GET' && pathname === '/api/v1/policies/claimable') {
      const claimRequest = String(urlObj.searchParams.get('claimRequest') || '').trim()
      if (!claimRequest) {
        return sendJson(400, { errorCode: 'ERR_CLAIM_REQUEST_REQUIRED', message: '請輸入理賠情境' })
      }
      if (Array.from(claimRequest).length > 50) {
        return sendJson(400, { errorCode: 'ERR_CLAIM_REQUEST_TOO_LONG', message: '理賠情境不得超過 50 字' })
      }

      const db = loadDemoPolicyAndClauses()
      const today = '2026-11-15'
      const policiesOut = []

      for (const pol of db.policies) {
        if (mapPolicyStatusCode(pol.polStsCd) !== 'EFFECTIVE') continue
        const polClauses = db.clauses.filter((c) => c.polNo === pol.polNo)
        let bestRank = Number.MAX_SAFE_INTEGER
        let matched = null
        for (const cls of polClauses) {
          if (cls.applFromDt > today) continue
          if (cls.applToDt && cls.applToDt < today) continue
          const rank = computeClaimMatchRank(cls.clsNm, cls.clsTxt, claimRequest)
          if (rank < 0) continue
          if (rank < bestRank || (rank === bestRank && matched && cls.clsCd.localeCompare(matched.clsCd) < 0)) {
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
        a.matchRank !== b.matchRank ? a.matchRank - b.matchRank : a.policyNo.localeCompare(b.policyNo)
      )

      return sendJson(200, {
        claimRequest,
        policies: policiesOut,
      })
    }

    // 9. INS02010: GET /api/v1/policies/:policyNo/clauses
    const clauseMatch = pathname.match(/^\/api\/v1\/policies\/([^/]+)\/clauses$/)
    if (req.method === 'GET' && clauseMatch) {
      const policyNo = decodeURIComponent(clauseMatch[1]).trim()
      if (!/^P[0-9]{8}$/.test(policyNo)) {
        return sendJson(400, { errorCode: 'ERR_INVALID_POLICY_NO', message: '保單號碼格式錯誤' })
      }
      const keyword = String(urlObj.searchParams.get('keyword') || '').trim()
      if (Array.from(keyword).length > 50) {
        return sendJson(400, { errorCode: 'ERR_KEYWORD_TOO_LONG', message: '關鍵字過長' })
      }

      const db = loadDemoPolicyAndClauses()
      const policy = db.policies.find((p) => p.polNo === policyNo)
      if (!policy) {
        return sendJson(404, { errorCode: 'ERR_POLICY_NOT_FOUND', message: '查無此保單號碼' })
      }
      const status = mapPolicyStatusCode(policy.polStsCd)
      if (!status) {
        return sendJson(422, { errorCode: 'ERR_POLICY_STATUS_UNKNOWN', message: '保單狀態未知' })
      }

      const today = '2026-11-15'
      const items = []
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
        a.matchRank !== b.matchRank ? a.matchRank - b.matchRank : a.clauseCode.localeCompare(b.clauseCode)
      )

      return sendJson(200, {
        policyNo: policy.polNo,
        maskedHolderId: maskHolderId(policy.insIdNo),
        policyStatus: status,
        effectiveDate: policy.effDt,
        clauses: items,
      })
    }

    // 10. POS02010: GET & PUT /api/v1/policies/:policyNo/billing-auth
    const billingMatch = pathname.match(/^\/api\/v1\/policies\/([^/]+)\/billing-auth$/)
    if (billingMatch) {
      const policyNo = decodeURIComponent(billingMatch[1]).trim()
      const rec = demoBillingAuthStore[policyNo]
      if (req.method === 'GET') {
        if (!rec) return sendJson(404, { code: 'ERR_POLICY_NOT_FOUND', message: '查無此保單號碼' })
        return sendJson(200, rec)
      }
      if (req.method === 'PUT') {
        if (!rec) return sendJson(404, { code: 'ERR_POLICY_NOT_FOUND', message: '查無此保單號碼' })
        if (rec.policyStatus === 'SURRENDERED') {
          return sendJson(422, { code: 'ERR_POLICY_SURRENDERED', message: '已解約保單不得辦理續期扣款授權變更' })
        }
        const bankCode = String(body.bankCode || '').trim()
        const accountNo = String(body.accountNo || '').trim()
        const limit = Number(body.ddaLimitAmount ?? rec.ddaLimitAmount)
        if (!/^[0-9]{3}$/.test(bankCode) || !/^[0-9]{10,14}$/.test(accountNo)) {
          return sendJson(400, { code: 'ERR_INVALID_BANK_ACCOUNT_FORMAT', message: '銀行代碼或帳號格式錯誤' })
        }
        const maskedAcc = `${accountNo.slice(0, 4)}****${accountNo.slice(-4)}`
        const needsApproval = limit >= 100000
        const updated = {
          ...rec,
          bankCode,
          maskedAccountNo: maskedAcc,
          ddaLimitAmount: limit,
          authStatus: needsApproval ? 'PENDING_REVIEW' : 'ACTIVE',
          requiresManagerApproval: needsApproval,
          updatedAt: getTaiwanTimestamp(),
        }
        demoBillingAuthStore[policyNo] = updated
        return sendJson(200, updated)
      }
    }

    // 11. INS01010: GET & PUT /api/v1/policies/:policyNo/contact
    const contactMatch = pathname.match(/^\/api\/v1\/policies\/([^/]+)\/contact$/)
    if (contactMatch) {
      const policyNo = decodeURIComponent(contactMatch[1]).trim()
      const rec = demoContactStore[policyNo]
      if (req.method === 'GET') {
        if (!rec) return sendJson(404, { code: 'ERR_POLICY_NOT_FOUND', message: '查無此保單號碼' })
        return sendJson(200, rec)
      }
      if (req.method === 'PUT') {
        if (!rec) return sendJson(404, { code: 'ERR_POLICY_NOT_FOUND', message: '查無此保單號碼' })
        if (rec.policyStatus !== 'EFFECTIVE') {
          return sendJson(422, { code: 'ERR_POLICY_NOT_EFFECTIVE', message: '僅有效保單可辦理聯絡資料線上變更' })
        }
        const mobilePhone = String(body.mobilePhone || '').trim()
        const zipCode = String(body.zipCode || rec.zipCode).trim()
        const mailingAddress = String(body.mailingAddress || '').trim()
        if (!/^09[0-9]{8}$/.test(mobilePhone) || mailingAddress.length < 6) {
          return sendJson(400, { code: 'ERR_INVALID_CONTACT_FORMAT', message: '手機或地址格式錯誤' })
        }
        const updated = {
          ...rec,
          mobilePhone,
          zipCode,
          mailingAddress,
          updatedAt: getTaiwanTimestamp(),
        }
        demoContactStore[policyNo] = updated
        return sendJson(200, updated)
      }
    }

    return sendJson(404, { error: `Unknown API endpoint: ${pathname}` })
  } catch (err) {
    return sendJson(500, { error: err instanceof Error ? err.message : String(err) })
  }
}
