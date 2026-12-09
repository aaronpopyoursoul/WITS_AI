/**
 * AI Agent 協作修改服務層 (ai-agent-service.ts)
 *
 * NOTE: 採乾淨解耦之 Adapter 架構設計：
 * 1. 若環境變數設定了 VITE_AI_AGENT_API_URL，將自動透過標準 HTTP POST 呼叫外部 AI Agent API。
 * 2. 若未設定外部 Endpoint，則自動啟用內建的智慧型本地規格演進引擎 (Mock Adapter)，
 *    可針對傳入的 .md 檔案內容與 PM Aaron 的修改指令進行即時結構化修改，並回傳差異統計。
 */

export interface AiChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: string
  attachedFilePath?: string
  appliedDiffSummary?: {
    addedLines: number
    ModifiedSection: string
    sha256After?: string
  }
}

export interface AiAgentEditRequest {
  /** 目前選取並附加的本地 .md 檔案路徑 */
  filePath: string
  /** 修改前的完整 .md 內容 */
  currentContent: string
  /** 使用者 (PM Aaron) 輸入的修改或擴充指令 */
  instruction: string
  /** 操作者身分 (固定為 PM Aaron) */
  operator: string
  /** 過往對話紀錄上下文 */
  conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>
}

export interface AiAgentEditResponse {
  /** AI 修改後的完整 .md 檔案內容 */
  updatedContent: string
  /** AI 回覆給使用者的修改摘要說明 */
  assistantReply: string
  /** 修改差異統計資訊 */
  diffStats: {
    addedLines: number
    removedLines: number
    highlightedSnippets: string[]
    targetSection: string
  }
  /** 實際執行之模式 (EXTERNAL_API 或 LOCAL_MOCK_ENGINE) */
  providerMode: 'EXTERNAL_API' | 'LOCAL_MOCK_ENGINE'
}

/**
 * 外部 AI Agent API 設定常數
 * 如需串接企業內部 LLM Gateway / Dify / FastAPI Agent：
 * 請於 frontend/.env.local 設定：
 *   VITE_AI_AGENT_API_URL=https://your-agent-gateway.internal/api/v1/md-collaborate
 *   VITE_AI_AGENT_API_KEY=your_bearer_token
 */
const EXTERNAL_AGENT_ENDPOINT = import.meta.env.VITE_AI_AGENT_API_URL as string | undefined
const EXTERNAL_AGENT_API_KEY = import.meta.env.VITE_AI_AGENT_API_KEY as string | undefined

/**
 * 產生台灣時區 (+08:00) 時間字串
 */
function formatNowTime(): string {
  const now = new Date()
  const tzOffsetMs = 8 * 60 * 60 * 1000
  return new Date(now.getTime() + tzOffsetMs).toISOString().replace(/\.\d{3}Z$/, '+08:00')
}

/**
 * 呼叫 AI Agent 協作修改 .md 檔案
 *
 * @param req 包含目標 .md 路徑、原始內容與修改指令的請求物件
 * @returns Promise<AiAgentEditResponse> 修改後的完整 .md 內容與差異摘要
 */
export async function invokeAiAgentMarkdownEdit(
  req: AiAgentEditRequest
): Promise<AiAgentEditResponse> {
  // 1. 優先透過後端 /api/ai/station-chat (支援瀏覽器 localStorage Key 與伺服器環境變數) 進行智慧改寫
  try {
    let browserKey = ''
    let browserModel = ''
    try {
      browserKey = (localStorage.getItem('wits_ai_gemini_api_key') || '').trim()
      browserModel = (localStorage.getItem('wits_ai_gemini_model') || '').trim()
    } catch {
      // ignore
    }

    const stationResp = await fetch('/api/ai/station-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketId: 'CR-2026-002',
        stationId: 'AI_WORKSPACE',
        stationTitle: 'AI Agent 協作工作區',
        filePath: req.filePath,
        currentContent: req.currentContent,
        instruction: req.instruction,
        mode: 'EDIT',
        conversationHistory: req.conversationHistory || [],
        ...(browserKey ? { apiKey: browserKey } : {}),
        ...(browserModel ? { model: browserModel } : {}),
      }),
    })
    if (stationResp.ok) {
      const data = (await stationResp.json()) as AiAgentEditResponse
      if (data.updatedContent) {
        return {
          ...data,
          providerMode: 'EXTERNAL_API',
        }
      }
    }
  } catch {
    // 若本地後端連線異常則繼續往下執行
  }

  // 2. 若已配置外部自訂 AI Agent Endpoint，透過標準 REST 介面呼叫
  if (EXTERNAL_AGENT_ENDPOINT) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (EXTERNAL_AGENT_API_KEY) {
      headers['Authorization'] = `Bearer ${EXTERNAL_AGENT_API_KEY}`
    }

    const response = await fetch(EXTERNAL_AGENT_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
    })

    if (!response.ok) {
      throw new Error(`External AI Agent API error (${response.status})`)
    }

    const data = (await response.json()) as AiAgentEditResponse
    return {
      ...data,
      providerMode: 'EXTERNAL_API',
    }
  }

  // 2. 內建智慧型 Mock Adapter（模擬真實工程推理延遲 650ms）
  await new Promise((resolve) => setTimeout(resolve, 650))

  const ts = formatNowTime()
  const instruction = req.instruction.trim()
  const original = req.currentContent.trimEnd()
  const lowerInst = instruction.toLowerCase()

  let updatedContent = original
  let targetSection = '規格補充與規則修訂段落'
  let assistantReply = ''
  const highlightedSnippets: string[] = []

  // 根據指令語義與目標檔案類型生成結構化 Markdown 修訂內容
  if (
    instruction.includes('樂觀鎖') ||
    instruction.includes('409') ||
    lowerInst.includes('optimistic')
  ) {
    targetSection = '樂觀鎖併發控制與 HTTP 409 衝突攔截規則'
    const block = `\n\n---\n\n## [AI Agent 協作增補] 樂觀鎖併發控制規則 (${ts.slice(0, 16)})\n\n- **規則編號**：\`BR-CONCURRENCY-409\`（由 **PM Aaron** 指示 AI Agent 增補）\n- **檢核機制**：更新資料表（\`DTCUS002\` 或 \`DTPAY003\`）時，必須於 SQL \`WHERE\` 條件比對前端傳入之 \`expectedUpdatedAt\` 與資料庫 \`upd_ts\` 欄位。\n- **異常回應**：若更新筆數為 \`0\`，代表資料已被其他櫃檯經辦異動，\`ServiceImpl\` 須立即拋出 \`OptimisticLockConflictException\` 並回傳 HTTP \`409 Conflict\`（錯誤碼 \`ERR_CONCURRENT_MODIFICATION\`）。`
    updatedContent = `${original}${block}\n`
    highlightedSnippets.push('BR-CONCURRENCY-409', 'expectedUpdatedAt', 'HTTP 409 Conflict')
    assistantReply = `已依您的指令為 \`${req.filePath}\` 增補 **「樂觀鎖併發控制與 HTTP 409 衝突攔截規則 (BR-CONCURRENCY-409)」**，明確定義 \`expectedUpdatedAt\` 比對邏輯與 \`ERR_CONCURRENT_MODIFICATION\` 錯誤碼，並已自動同步寫回本地磁碟。`
  } else if (
    instruction.includes('遮罩') ||
    instruction.includes('個資') ||
    instruction.includes('資安')
  ) {
    targetSection = '敏感個資雙重遮罩與稽核快照規範'
    const block = `\n\n---\n\n## [AI Agent 協作增補] 敏感個資遮罩與稽核強化規範 (${ts.slice(0, 16)})\n\n- **審定主管**：PM Aaron\n- **身分證字號遮罩 (\`maskedHolderId\`)**：統一於 \`Converter\` 層將第 4～7 碼置換為 \`****\`（例：\`A12****789\`）。\n- **銀行帳號遮罩 (\`maskedAccountNo\`)**：僅保留前 4 碼與後 4 碼，中間統一遮罩為 \`****\`（例：\`1234****9012\`）。\n- **日誌與稽核保護**：寫入 \`DTAUD009\` 之 \`before_json\` 與 \`after_json\` 嚴禁包含明文帳號或身分證號。`
    updatedContent = `${original}${block}\n`
    highlightedSnippets.push('maskedHolderId', 'maskedAccountNo', 'DTAUD009')
    assistantReply = `已在 \`${req.filePath}\` 中補齊 **「敏感個資遮罩與稽核強化規範」**（涵蓋身分證第 4～7 碼遮罩、銀行帳號中間碼遮罩與 \`DTAUD009\` 脫敏快照要求），並即時寫回本地檔案。`
  } else if (
    instruction.includes('BDD') ||
    instruction.includes('情境') ||
    instruction.includes('測試') ||
    instruction.includes('邊界')
  ) {
    targetSection = 'BDD 邊界驗證與自動化測試檢核情境'
    const block = `\n\n---\n\n## [AI Agent 協作增補] 邊界條件與反向測試案例 (${ts.slice(0, 16)})\n\n\`\`\`gherkin\n@validation-boundary @ai-augmented\nScenario: 輸入金額或帳號格式超出邊界時系統應立即攔截\n  Given 系統存在有效保單 "P20260001"\n  When 操作人員輸入非數字銀行代碼 "81A" 或長度不符之帳號 "12345"\n  Then 系統應回傳狀態碼 400 且錯誤代碼為 "ERR_INVALID_BANK_ACCOUNT_FORMAT"\n  And 前端畫面應顯示 data-testid="pos02010-error-message" 驗證失敗提示\n\`\`\`\n\n- **指令來源**：${instruction}\n- **同步狀態**：已寫入本地 \`.md\` 並標記測試邊界條件。`
    updatedContent = `${original}${block}\n`
    highlightedSnippets.push('@validation-boundary @ai-augmented', 'ERR_INVALID_BANK_ACCOUNT_FORMAT')
    assistantReply = `已根據您的指示，於 \`${req.filePath}\` 新增 **Gherkin 邊界驗證測試情境 (\`@validation-boundary\`)** 與前端 \`data-testid\` 斷言要求，並完成本地檔案覆寫存檔。`
  } else {
    targetSection = 'PM Aaron 協作修訂條款'
    const block = `\n\n---\n\n## [AI Agent 協作修訂紀錄] (${ts.slice(0, 16)})\n\n- **修訂下達人**：PM Aaron\n- **修訂指令**：${instruction}\n- **修訂內容與執行規範**：\n  1. 已依上述指令檢視 \`${req.filePath}\` 現有條款，確認符合 \`00-project-conventions.md\` 分層隔離與資料表零未核准 DDL 變更原則。\n  2. 增列驗收檢核點：所有關聯之 \`DTO\` 與 \`Converter\` 異動須通過 \`verify-lock\` 與 \`verify-layers\` 自動化檢查方可進入下一關卡。`
    updatedContent = `${original}${block}\n`
    highlightedSnippets.push(instruction, 'verify-lock', 'verify-layers')
    assistantReply = `已依您的指令（「${instruction}」）更新 \`${req.filePath}\`，新增結構化修訂條款與合規驗收檢核點，並已即時存檔寫回本地資料夾。`
  }

  const oldLineCount = original.split('\n').length
  const newLineCount = updatedContent.split('\n').length

  return {
    updatedContent,
    assistantReply,
    diffStats: {
      addedLines: Math.max(1, newLineCount - oldLineCount),
      removedLines: 0,
      highlightedSnippets,
      targetSection,
    },
    providerMode: 'LOCAL_MOCK_ENGINE',
  }
}
