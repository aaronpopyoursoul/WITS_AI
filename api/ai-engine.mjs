/**
 * WITS AI 交付流水線 — 共用 AI 核心引擎 (api/ai-engine.mjs)
 *
 * NOTE: 統一提供本地 Vite Dev Server 與 Vercel Serverless (api/index.mjs) 共用，
 * 確保本地開發與線上正式環境之 Prompt 邊界、Gemini API 呼叫與 Fallback 行為完全一致。
 *
 * 支援三大能力：
 * 1. REVIEW_QA（Gate 1/2/3 唯讀審核問答）：嚴禁改寫文件，僅依專案規格與前站脈絡回答審核提問
 * 2. EDIT（S1~S6 規格協作編修）：支援多輪對話歷史，產出結構化 .md 修改草稿與差異摘要
 * 3. SPEC_REVIEW（S1~S6 真實 AI 規格邊界審查）：對照 SKILL.md、資料字典與專案規範回傳 PASS/WARN/FAIL 與具體建議
 */

const STATION_SKILL_MAP = {
  S1: 'skills/s1-requirement-proposal/SKILL.md',
  S2: 'skills/s2-sdd-impact-and-spec/SKILL.md',
  GATE_1: 'skills/s2-sdd-impact-and-spec/SKILL.md',
  S3: 'skills/s3-bdd-acceptance-scenarios/SKILL.md',
  S4: 'skills/s4-tdd-skeleton-and-tests/SKILL.md',
  S5: 'skills/s5-tdd-implementation/SKILL.md',
  S6: 'skills/s6-code-review-and-release/SKILL.md',
  GATE_2: 'skills/s6-code-review-and-release/SKILL.md',
  GATE_3: 'skills/s6-code-review-and-release/SKILL.md',
}

const PREV_STATION_FILE_MAP = {
  S2: (base) => `${base}/proposal.md`,
  GATE_1: (base) => `${base}/proposal.md`,
  S3: (base) => `${base}/spec-delta.md`,
  S4: (base) => `${base}/bdd/bdd-scenarios.md`,
  S5: (base) => `${base}/tdd/tdd-skeleton.md`,
  S6: (base) => `${base}/tdd/test-plan.md`,
  GATE_2: (base) => `${base}/spec-delta.md`,
  GATE_3: (base) => `${base}/spec-delta.md`,
}

const FEATURE_SPEC_MAP = {
  INS01010: 'openspec/specs/INS01010-policy-contact/spec.md',
  INS02010: 'openspec/specs/INS02010-policy-clause/spec.md',
  POS02010: 'openspec/specs/POS02010-billing-auth/spec.md',
}

const PROJECT_HARD_RULES = `【專案全域工程與資安邊界規範（docs/rules/00~03）】
1. 編號對齊：需求單號 (NEW-*/CR-*) ↔ 功能代號 FeatureID (如 INS01010/INS02010/POS02010) ↔ 資料表代號 TableID (如 DTPOL001/DTCUS002/DTPAY003/DTCLS001/DTAUD009)。
2. 嚴格分層隔離：Controller 與 Service 統一使用 DTO，禁止直接引用 Entity 或 Mapper；Entity 與 DTO 之轉換及個資遮罩必須集中於 Converter。
3. 資料表結構穩定原則：預設不可隨意異動既有資料表 DDL；若確有必要改表，必須明確宣告「是否異動資料表結構：是」並另提 table-change-request.md。
4. 個資遮罩與稽核：嚴禁出現真實客戶個資；身分證 (maskedHolderId) 與銀行帳號 (maskedAccountNo) 須於 Converter 層遮罩，且寫入 DTAUD009 之稽核快照不得含明文。
5. BDD 規範：Gherkin 關鍵字統一使用英文 (Feature/Scenario/Given/When/Then)，禁止加上 # language: zh-TW；步驟描述使用繁體中文，需涵蓋 @happy-path、@validation-boundary、@security-authz 與前端 data-testid。
6. TDD 鎖定規範：S4 建立空殼與紅燈測試後須執行 lock-tests 寫入 test-lock.json (SHA-256)，S5 實作階段嚴禁修改已鎖定測試檔，須通過 verify-lock 與 verify-layers。`

/**
 * 產生台灣時區 (+08:00) ISO 時間戳記
 */
export function getTaiwanTimestamp() {
  const now = new Date()
  const tzOffsetMs = 8 * 60 * 60 * 1000
  return new Date(now.getTime() + tzOffsetMs).toISOString().replace(/\.\d{3}Z$/, '+08:00')
}

/**
 * 安全截斷過長文件，避免超出 Prompt 上下文預算
 */
function truncateText(text, maxChars) {
  if (!text) return ''
  const trimmed = String(text).trim()
  if (trimmed.length <= maxChars) return trimmed
  return `${trimmed.slice(0, maxChars)}\n...（以下略去 ${trimmed.length - maxChars} 字元）`
}

/**
 * 從工單與專案目錄組裝該站點專屬之「有邊界上下文」
 * @param {object} params
 * @param {string} params.stationId
 * @param {string} params.ticketId
 * @param {string} [params.featureId]
 * @param {string} [params.filePath]
 * @param {(relPath: string) => string | null} params.readTextFile
 */
export function buildBoundaryContext({
  stationId,
  ticketId,
  featureId,
  filePath,
  readTextFile,
}) {
  const safeRead = (relPath, maxChars) => {
    if (!relPath || typeof readTextFile !== 'function') return ''
    try {
      const content = readTextFile(relPath)
      return content ? truncateText(content, maxChars) : ''
    } catch {
      return ''
    }
  }

  // 從 filePath 反推工單根目錄（支援一般 changes 與 archive/）
  let relBaseDir = `openspec/changes/${ticketId}`
  if (filePath && filePath.includes('openspec/changes/archive/')) {
    relBaseDir = `openspec/changes/archive/${ticketId}`
  }

  const ticketYaml = safeRead(`${relBaseDir}/ticket.yaml`, 1200)

  // 若呼叫端沒傳 featureId，從 ticket.yaml 擷取
  let resolvedFeatureId = (featureId || '').trim().toUpperCase()
  if (!resolvedFeatureId && ticketYaml) {
    const m = ticketYaml.match(/targetFeatureId:\s*([A-Z0-9]+)/i)
    if (m) resolvedFeatureId = m[1].toUpperCase()
  }

  const skillPath = STATION_SKILL_MAP[stationId] || STATION_SKILL_MAP.S1
  const skillDoc = safeRead(skillPath, 2400)
  const dataDict = safeRead('openspec/specs/data-dictionary.md', 2600)
  const mainSpecPath = FEATURE_SPEC_MAP[resolvedFeatureId] || ''
  const mainSpec = mainSpecPath ? safeRead(mainSpecPath, 2200) : ''

  const proposalDoc =
    stationId !== 'S1' ? safeRead(`${relBaseDir}/proposal.md`, 1800) : ''

  const prevPathBuilder = PREV_STATION_FILE_MAP[stationId]
  const prevPath = prevPathBuilder ? prevPathBuilder(relBaseDir) : ''
  const prevDoc =
    prevPath && prevPath !== `${relBaseDir}/proposal.md`
      ? safeRead(prevPath, 1800)
      : ''

  return {
    resolvedFeatureId: resolvedFeatureId || 'POS02010',
    skillPath,
    skillDoc,
    dataDict,
    mainSpecPath,
    mainSpec,
    ticketYaml,
    proposalDoc,
    prevPath,
    prevDoc,
  }
}

/**
 * 呼叫 Google Gemini REST API 並強制解析純 JSON 回應
 */
async function callGeminiJson({
  apiKey,
  model,
  systemPrompt,
  contents,
  temperature = 0.2,
}) {
  const activeModel = (model || 'gemini-2.5-flash').trim()
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent?key=${encodeURIComponent(apiKey)}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 45000)

  try {
    const resp = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents,
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
        },
      }),
    })

    if (!resp.ok) {
      const errText = await resp.text()
      throw new Error(`Gemini API HTTP ${resp.status}: ${errText.slice(0, 240)}`)
    }

    const data = await resp.json()
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
    if (!rawText) {
      throw new Error('Gemini API 回傳空白內容')
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim()

    return JSON.parse(cleaned)
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 將前端對話歷史轉成 Gemini contents 陣列，確保交替與合法角色
 */
function buildConversationContents(conversationHistory, currentUserPrompt) {
  const contents = []
  if (Array.isArray(conversationHistory)) {
    const recent = conversationHistory.slice(-8)
    for (const msg of recent) {
      if (!msg || !msg.content) continue
      if (msg.role !== 'user' && msg.role !== 'assistant') continue
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: truncateText(msg.content, 1200) }],
      })
    }
  }
  contents.push({
    role: 'user',
    parts: [{ text: currentUserPrompt }],
  })
  return contents
}

/**
 * Gate 唯讀問答本地 Fallback（未設 API Key 時仍能依文件內容提供具體資訊）
 */
function runLocalReviewQaFallback({ stationId, filePath, currentContent, instruction, ctx }) {
  const content = currentContent || ''
  const tables = ['DTPOL001', 'DTCUS002', 'DTPAY003', 'DTCLS001', 'DTAUD009'].filter((t) =>
    content.includes(t)
  )
  const brMatches = content.match(/BR-[A-Z0-9-]+/g) || []
  const uniqueBrs = [...new Set(brMatches)]
  const codeFiles = content.match(/[A-Za-z0-9_]+\.(java|vue|xml|feature|spec\.ts)/g) || []
  const uniqueFiles = [...new Set(codeFiles)]
  const ddlNo = /是否異動資料表結構[^。\n]*否|requiresTableChange\s*=\s*false|免\s*DDL/i.test(content)
  const ddlYes = /是否異動資料表結構[^。\n]*是|requiresTableChange\s*=\s*true|CREATE TABLE|ALTER TABLE/i.test(content)
  const hasMask = /maskedHolderId|maskedAccountNo|遮罩|Converter/i.test(content)
  const hasBlocker = /\[BLOCKER\].*未解決|FAIL/i.test(content)

  const lines = [
    `**[${stationId} 唯讀審核摘要（本地分析引擎）]**`,
    `針對您的提問：「${instruction}」，檢視 \`${filePath}\`（功能代號 \`${ctx.resolvedFeatureId}\`）結果如下：`,
    `- **關聯資料表**：${tables.length ? tables.map((t) => `\`${t}\``).join('、') : '文件中尚未明確列出 TableID'}`,
    `- **資料表結構 (DDL) 影響**：${ddlYes ? '⚠️ 涉及資料表結構異動，請確認是否已附 `table-change-request.md`' : ddlNo ? '無異動既有資料表結構（免 DDL）' : '未明確宣告是否異動 DDL，建議審核時確認'}`,
    `- **提及之程式碼檔案**：${uniqueFiles.length ? uniqueFiles.slice(0, 8).map((f) => `\`${f}\``).join('、') : '未列出具體程式碼檔名'}`,
    `- **商業規則編號**：${uniqueBrs.length ? uniqueBrs.join('、') : '未偵測到 `BR-*` 規則編號'}`,
    `- **個資遮罩與分層隔離**：${hasMask ? '有提及 `Converter` 或遮罩欄位（如 `maskedHolderId`）' : '⚠️ 未偵測到明確的個資遮罩或 `Converter` 說明'}`,
    `- **阻斷風險偵測**：${hasBlocker ? '⚠️ 偵測到未解決之 `[BLOCKER]` 或 `FAIL` 標記，建議退回修改' : '未發現明顯 `[BLOCKER]` 未解決字樣'}`,
    `\n> 註：目前未偵測到 Gemini API Key，以上為本地規則摘要。點擊右上角「模型設定」填入 Key（或設定 Vercel \`GEMINI_API_KEY\`）即可啟用深度語意審核問答。`,
  ]

  return {
    mode: 'REVIEW_QA',
    assistantReply: lines.join('\n'),
    providerMode: 'LOCAL_FALLBACK',
    model: 'local-rule-reviewer',
  }
}

/**
 * S1~S6 規格編修本地 Fallback（未設 API Key 時維持基礎可用性）
 */
function runLocalStationEditFallback({ stationId, filePath, currentContent, instruction, ctx }) {
  const ts = getTaiwanTimestamp()
  const original = (currentContent || '').trimEnd()
  const updatedContent = `${original}\n\n---\n\n### [AI 協作增補段落] (${ts.slice(0, 16)})\n- **站點與功能**：\`${stationId}\` / \`${ctx.resolvedFeatureId}\`\n- **修訂指令**：${instruction}\n- **合規備註**：請確認本次調整符合 \`openspec/specs/data-dictionary.md\` 標準名詞、\`Converter\` 分層隔離與既有資料表結構穩定原則。\n`
  return {
    mode: 'EDIT',
    updatedContent,
    assistantReply: `已使用本地備援引擎為 \`${filePath}\` 增補修訂段落（尚未連線 Gemini API Key，如需完整語意改寫請點右上「模型設定」設定 Key）。請檢視左側預覽後點「儲存」或「關閉（不存檔）」。`,
    diffStats: {
      addedLines: 6,
      removedLines: 0,
      highlightedSnippets: [instruction.slice(0, 28)],
      targetSection: `${stationId} 規格增補`,
    },
    providerMode: 'LOCAL_FALLBACK',
    model: 'local-fallback-agent',
  }
}

/**
 * 執行站點 AI 對話（支援 EDIT 編修模式 與 REVIEW_QA 唯讀審核問答模式）
 */
export async function runStationChat({
  ticketId,
  featureId,
  stationId,
  stationTitle,
  filePath,
  currentContent,
  instruction,
  mode = 'EDIT',
  conversationHistory = [],
  apiKey = '',
  model = 'gemini-2.5-flash',
  readTextFile,
}) {
  const cleanInstruction = String(instruction || '').trim()
  const original = String(currentContent || '').trimEnd()
  const effectiveMode =
    mode === 'REVIEW_QA' || String(stationId).startsWith('GATE_')
      ? 'REVIEW_QA'
      : 'EDIT'

  const ctx = buildBoundaryContext({
    stationId,
    ticketId,
    featureId,
    filePath,
    readTextFile,
  })

  const activeKey = String(apiKey || '').trim()
  const activeModel = String(model || 'gemini-2.5-flash').trim()

  // ---- 模式 A：Gate 唯讀審核問答 (REVIEW_QA) ----
  if (effectiveMode === 'REVIEW_QA') {
    if (!activeKey) {
      return runLocalReviewQaFallback({
        stationId,
        filePath,
        currentContent: original,
        instruction: cleanInstruction,
        ctx,
      })
    }

    const systemPrompt = `你是 WITS AI 軟體交付工廠的「${stationId} 唯讀審核問答助手」。
你的職責是協助審核者（PM / SA / Tech Lead / QA）快速理解工單「${ticketId}」（功能代號：${ctx.resolvedFeatureId}）在 ${stationId}（${stationTitle}）的審核文件內容與潛在風險。

【嚴格角色邊界】
1. 本關卡為「唯讀審核模式」：你只能回答提問、摘要重點、指出風險、比對規範差異與提供是否建議「核准」或「退回哪一站」的判斷依據，**絕對不可要求或嘗試修改文件內容**。
2. 所有回答必須以繁體中文撰寫，精簡、結構化（條列重點），並明確引用文件中的實際欄位、規則編號、檔案名或資料表代號，不得憑空捏造未出現在文件裡的內容。
3. 若文件中確實缺少某項必要資訊，請直接指出「文件中未載明 XXX，建議退回上一站補充」。

${PROJECT_HARD_RULES}

【本站規範 (${ctx.skillPath})】
${ctx.skillDoc || '（無）'}

【資料字典摘要 (openspec/specs/data-dictionary.md)】
${ctx.dataDict || '（無）'}

${ctx.mainSpec ? `【系統現況主規格 (${ctx.mainSpecPath})】\n${ctx.mainSpec}` : ''}

${ctx.ticketYaml ? `【原始工單 (ticket.yaml)】\n${ctx.ticketYaml}` : ''}

${ctx.proposalDoc ? `【S1 需求提案 (proposal.md)】\n${ctx.proposalDoc}` : ''}

請回傳純 JSON（不要包裹 markdown code fence）：
{
  "assistantReply": "針對審核者提問的繁體中文結構化回覆（可使用 Markdown 條列與粗體）"
}`

    const userPrompt = `【目前審核標的檔案：${filePath}】
\`\`\`markdown
${original}
\`\`\`

【審核者提問】：
${cleanInstruction}`

    const parsed = await callGeminiJson({
      apiKey: activeKey,
      model: activeModel,
      systemPrompt,
      contents: buildConversationContents(conversationHistory, userPrompt),
      temperature: 0.15,
    })

    return {
      mode: 'REVIEW_QA',
      assistantReply:
        parsed.assistantReply || '已完成文件檢視，請提供更具體的審核問題。',
      providerMode: 'GEMINI_API',
      model: activeModel,
    }
  }

  // ---- 模式 B：非 Gate 站點規格協作編修 (EDIT) ----
  if (!activeKey) {
    return runLocalStationEditFallback({
      stationId,
      filePath,
      currentContent: original,
      instruction: cleanInstruction,
      ctx,
    })
  }

  const systemPrompt = `你是 WITS AI 軟體交付工廠的「${stationId} 規格協作助手」。
目前正在協助團隊編輯工單「${ticketId}」（功能代號：${ctx.resolvedFeatureId}）於站點「${stationId}（${stationTitle}）」的規格文件（路徑：${filePath}）。

【嚴格作業邊界】
1. 必須以繁體中文撰寫內容（程式碼識別符、API 路徑、Gherkin 關鍵字維持英文）。
2. 嚴格遵守本站 SKILL.md 規範與專案全域工程/資安規則，業務名詞必須對齊 data-dictionary.md。
3. 保留原有文件有價值的結構與段落，針對使用者指令精準修改或補充，並回傳修改後的「完整 Markdown 內容 (updatedContent)」。
4. 嚴禁擅自擴大修改範圍（不可超出本單需求與功能代號），嚴禁出現真實客戶個資。

${PROJECT_HARD_RULES}

【本站作業規範 (${ctx.skillPath})】
${ctx.skillDoc || '（無）'}

【資料字典摘要 (openspec/specs/data-dictionary.md)】
${ctx.dataDict || '（無）'}

${ctx.mainSpec ? `【系統現況主規格 (${ctx.mainSpecPath})】\n${ctx.mainSpec}` : ''}

${ctx.ticketYaml ? `【原始工單 (ticket.yaml)】\n${ctx.ticketYaml}` : ''}

${ctx.proposalDoc ? `【S1 需求提案 (proposal.md)】\n${ctx.proposalDoc}` : ''}

${ctx.prevDoc ? `【上一站定案文件 (${ctx.prevPath})】\n${ctx.prevDoc}` : ''}

請回傳純 JSON（不要包裹 markdown code fence）：
{
  "updatedContent": "修改後的完整 Markdown 檔案內容",
  "assistantReply": "簡潔說明本次修改或補充了哪些段落與欄位（繁體中文）",
  "targetSection": "修改的目標段落名稱",
  "highlightedSnippets": ["新增或修改的關鍵字1", "關鍵字2"]
}`

  const userPrompt = `【目前 ${filePath} 檔案完整內容】：
\`\`\`markdown
${original}
\`\`\`

【使用者協作修改指令】：
${cleanInstruction}`

  const parsed = await callGeminiJson({
    apiKey: activeKey,
    model: activeModel,
    systemPrompt,
    contents: buildConversationContents(conversationHistory, userPrompt),
    temperature: 0.2,
  })

  if (!parsed.updatedContent) {
    throw new Error('AI 未回傳有效的 updatedContent')
  }

  const oldLines = original.split('\n').length
  const newLines = parsed.updatedContent.split('\n').length

  return {
    mode: 'EDIT',
    updatedContent: parsed.updatedContent,
    assistantReply:
      parsed.assistantReply ||
      `已透過 Gemini (${activeModel}) 更新 \`${filePath}\`，請檢視左側預覽與 Diff 並選擇「儲存」或「關閉（不存檔）」。`,
    diffStats: {
      addedLines: Math.max(1, Math.abs(newLines - oldLines) + 1),
      removedLines: 0,
      highlightedSnippets: Array.isArray(parsed.highlightedSnippets)
        ? parsed.highlightedSnippets
        : [],
      targetSection: parsed.targetSection || `${stationId} 規格更新`,
    },
    providerMode: 'GEMINI_API',
    model: activeModel,
  }
}

/**
 * 本地規則備援審查（未設 API Key 時仍提供合理的結構化檢核）
 */
function runLocalSpecReviewFallback({ stationId, currentContent, ctx }) {
  const content = String(currentContent || '').trim()
  const findings = []

  if (content.length < 40) {
    findings.push({
      severity: 'BLOCKER',
      rule: `${stationId} 基本完整性`,
      issue: '規格文件內容過短或尚未填寫實質內容。',
      suggestion: '請補齊本站點必備章節與具體需求／技術規格。',
    })
  }

  if (stationId === 'S1') {
    if (!/INS\d{5}|POS\d{5}/.test(content)) {
      findings.push({
        severity: 'BLOCKER',
        rule: '00-project-conventions / S1 SKILL',
        issue: '未明確載明功能代號 (FeatureID)。',
        suggestion: `請於文件標頭補上功能代號（例如 \`${ctx.resolvedFeatureId}\`）。`,
      })
    }
    if (!/In Scope|本次處理範圍/i.test(content) || !/Out of Scope|不在本次|排除範圍/i.test(content)) {
      findings.push({
        severity: 'WARN',
        rule: 'S1 SKILL 範圍界定',
        issue: '缺少明確的「本次處理範圍 (In Scope)」或「排除範圍 (Out of Scope)」。',
        suggestion: '明確區分 In Scope 與 Out of Scope，避免後續開發超範圍改動。',
      })
    }
  } else if (stationId === 'S2') {
    if (!/allowedFiles|允許新增或修改|允許修改檔案/i.test(content)) {
      findings.push({
        severity: 'BLOCKER',
        rule: 'S2 SKILL 影響範圍白名單',
        issue: '未定義允許新增或修改之檔案清單 (`allowedFiles`)。',
        suggestion: '請明確列出本次允許異動的 `.java` / `.vue` 檔案白名單。',
      })
    }
    if (!/BR-[A-Z0-9-]+/.test(content)) {
      findings.push({
        severity: 'WARN',
        rule: 'S2 SKILL 商業規則編號',
        issue: '未偵測到標準商業規則編號 (`BR-*`)。',
        suggestion: `請為每條核心業務規則加上編號（如 \`BR-${ctx.resolvedFeatureId}-01\`）。`,
      })
    }
    if (!/資料表結構|DDL|requiresTableChange/i.test(content)) {
      findings.push({
        severity: 'WARN',
        rule: '01-backend-java DDL 穩定規範',
        issue: '未宣告是否需要異動資料表結構 (DDL)。',
        suggestion: '請明列「是否異動資料表結構：否」（若為是則需附異動申請單）。',
      })
    }
  } else if (stationId === 'S3') {
    if (!/(Feature:|Scenario:|Given|When|Then)/.test(content)) {
      findings.push({
        severity: 'BLOCKER',
        rule: '03-testing-workflow BDD 語法',
        issue: '缺少標準英文 Gherkin 驗收劇本語法 (`Feature/Scenario/Given/When/Then`)。',
        suggestion: '請依規範撰寫英文 Gherkin 關鍵字搭配繁體中文步驟。',
      })
    }
    if (/#\s*language:\s*zh/i.test(content)) {
      findings.push({
        severity: 'BLOCKER',
        rule: '03-testing-workflow BDD 語法',
        issue: '偵測到禁止使用的 `# language: zh-TW` 標頭。',
        suggestion: '請移除 `# language: zh-TW`，維持標準英文關鍵字。',
      })
    }
  } else if (stationId === 'S4') {
    if (!/test-lock\.json|SHA-256|lock-tests/i.test(content)) {
      findings.push({
        severity: 'WARN',
        rule: 'S4 SKILL 測試鎖定',
        issue: '未記載 `test-lock.json` 雜湊鎖定資訊。',
        suggestion: '請補充 `lock-tests` 執行結果與 SHA-256 雜湊鎖定清單。',
      })
    }
  } else if (stationId === 'S5') {
    if (!/verify-lock/i.test(content) || !/verify-layers/i.test(content)) {
      findings.push({
        severity: 'WARN',
        rule: 'S5 SKILL 合規驗證',
        issue: '未同時記載 `verify-lock` 與 `verify-layers` 檢核結果。',
        suggestion: '請補充測試鎖定與分層隔離驗證結果。',
      })
    }
  } else if (stationId === 'S6') {
    if (/\[BLOCKER\].*未解決/i.test(content)) {
      findings.push({
        severity: 'BLOCKER',
        rule: 'S6 SKILL 零阻斷原則',
        issue: '審查報告中仍存在未解決之 `[BLOCKER]` 問題。',
        suggestion: '請修正所有 `[BLOCKER]` 後再送交 Gate 2 簽核。',
      })
    }
  }

  findings.push({
    severity: 'INFO',
    rule: 'AI 模型狀態提示',
    issue: '目前尚未設定 Gemini API Key，本次為本地基礎規則審查（未執行深度語意比對）。',
    suggestion: '點擊右側「模型設定」輸入 Gemini API Key（或設定 Vercel 環境變數）即可啟用真實 AI 規格邊界審查。',
  })

  const hasBlocker = findings.some((f) => f.severity === 'BLOCKER')
  const hasWarn = findings.some((f) => f.severity === 'WARN')
  const status = hasBlocker ? 'FAIL' : hasWarn ? 'WARN' : 'PASS'
  const score = hasBlocker ? 45 : hasWarn ? 78 : 90
  const summary = hasBlocker
    ? `發現 ${findings.filter((f) => f.severity === 'BLOCKER').length} 項阻斷缺漏，須修正後再推進（本地規則檢核）。`
    : hasWarn
      ? `核心結構完整，另有 ${findings.filter((f) => f.severity === 'WARN').length} 項建議強化項目（本地規則檢核）。`
      : `符合 ${stationId} 基本規格邊界要求，可推進至下一關（本地規則檢核）。`

  return {
    status,
    score,
    summary,
    findings,
    providerMode: 'LOCAL_FALLBACK',
    model: 'local-rule-reviewer',
    reviewedAt: getTaiwanTimestamp(),
  }
}

/**
 * 執行真實 AI 規格邊界審查 (POST /api/ai/spec-review)
 */
export async function runSpecReview({
  ticketId,
  featureId,
  stationId,
  stationTitle,
  filePath,
  currentContent,
  apiKey = '',
  model = 'gemini-2.5-flash',
  readTextFile,
}) {
  const original = String(currentContent || '').trim()
  const ctx = buildBoundaryContext({
    stationId,
    ticketId,
    featureId,
    filePath,
    readTextFile,
  })

  const activeKey = String(apiKey || '').trim()
  const activeModel = String(model || 'gemini-2.5-flash').trim()

  if (!activeKey) {
    return runLocalSpecReviewFallback({
      stationId,
      currentContent: original,
      ctx,
    })
  }

  const systemPrompt = `你是 WITS AI 軟體交付工廠的「嚴格規格邊界審查官 (AI Spec Boundary Reviewer)」。
你負責對工單「${ticketId}」（功能代號：${ctx.resolvedFeatureId}）在站點「${stationId}（${stationTitle}）」產出的規格文件進行有邊界、可追溯的實質內容審查。

【審查四大維度（必須逐一對照以下專案邊界文件）】
1. **站點職責合規**：是否完成本站 SKILL.md 規定的必要輸出要素，且沒有越界寫不屬於本站的內容。
2. **需求與前站一致性**：是否與 ticket.yaml、proposal.md、上一站定案文件及現況主規格一致，無遺漏關鍵需求或自相矛盾。
3. **詞彙、分層與資安邊界**：欄位命名是否對齊 data-dictionary.md；有無違反 DTO/Converter/Entity 分層隔離、個資遮罩或未經核准改動 DDL 之風險。
4. **具體可驗收性**：內容是否具體明確，無含糊佔位詞（如「待補」「TBD」「略」）。

【判定標準】
- "PASS"（85~100分）：無任何 BLOCKER，內容具體完整且符合本站規範與邊界，可直接推進下一關。
- "WARN"（65~84分）：無 BLOCKER，核心需求已齊備可推進，但有 1~3 項可再補充或強化之處。
- "FAIL"（0~64分）：存在至少 1 項 BLOCKER（如內容空白/敷衍、缺少關鍵必備要素、違反資安/DDL/分層規範、或與需求嚴重矛盾），必須修正後才能推進。

${PROJECT_HARD_RULES}

【本站規範 (${ctx.skillPath})】
${ctx.skillDoc || '（無）'}

【資料字典摘要 (openspec/specs/data-dictionary.md)】
${ctx.dataDict || '（無）'}

${ctx.mainSpec ? `【系統現況主規格 (${ctx.mainSpecPath})】\n${ctx.mainSpec}` : ''}

${ctx.ticketYaml ? `【原始工單 (ticket.yaml)】\n${ctx.ticketYaml}` : ''}

${ctx.proposalDoc ? `【S1 需求提案 (proposal.md)】\n${ctx.proposalDoc}` : ''}

${ctx.prevDoc ? `【上一站定案文件 (${ctx.prevPath})】\n${ctx.prevDoc}` : ''}

請以繁體中文回傳純 JSON（不要包裹 markdown code fence），最多列 5 條最具價值的 findings：
{
  "status": "PASS" | "WARN" | "FAIL",
  "score": 88,
  "summary": "一句話總評結論（45字以內，直指重點）",
  "findings": [
    {
      "severity": "BLOCKER" | "WARN" | "INFO",
      "rule": "對應規範或站點依據（例如：S2 SKILL / 資料字典 / 資安遮罩規範）",
      "issue": "具體指出的問題或亮點說明",
      "suggestion": "具體可執行的修正或優化建議"
    }
  ]
}`

  const userPrompt = `請審查以下 ${stationId} 規格文件（檔案路徑：${filePath}）：
\`\`\`markdown
${original || '（目前檔案為空）'}
\`\`\``

  const parsed = await callGeminiJson({
    apiKey: activeKey,
    model: activeModel,
    systemPrompt,
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    temperature: 0.15,
  })

  const rawStatus = String(parsed.status || 'WARN').toUpperCase()
  const status = ['PASS', 'WARN', 'FAIL'].includes(rawStatus) ? rawStatus : 'WARN'
  const score =
    typeof parsed.score === 'number' && !Number.isNaN(parsed.score)
      ? Math.max(0, Math.min(100, Math.round(parsed.score)))
      : status === 'PASS'
        ? 90
        : status === 'WARN'
          ? 75
          : 45

  const findings = Array.isArray(parsed.findings)
    ? parsed.findings.slice(0, 6).map((f) => ({
        severity: ['BLOCKER', 'WARN', 'INFO'].includes(String(f?.severity).toUpperCase())
          ? String(f.severity).toUpperCase()
          : 'INFO',
        rule: String(f?.rule || `${stationId} 規格規範`),
        issue: String(f?.issue || ''),
        suggestion: String(f?.suggestion || ''),
      }))
    : []

  return {
    status,
    score,
    summary: String(parsed.summary || `已完成 ${stationId} 規格邊界審查（${status}）。`),
    findings,
    providerMode: 'GEMINI_API',
    model: activeModel,
    reviewedAt: getTaiwanTimestamp(),
  }
}
