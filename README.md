# 軟體開發與變更交付專案基底 (Project Base)

本專案提供一套結合 **OpenSpec 規格管理** 與 **SSD → BDD → TDD** 作業流程的標準目錄結構、開發規範、各站點操作說明書（Skills）與輔助檢查工具，適用於 **Java (Spring Boot + MyBatis) + Vue 3 (TypeScript)** 系統之新增功能開發與日常需求變更。

---

## 一、目錄結構說明

| 路徑 | 內容說明 |
| :--- | :--- |
| [`docs/USER-GUIDE.md`](./docs/USER-GUIDE.md) | **完整操作說明書**：從建立需求單、撰寫規格、建立測試、程式開發到驗收歸檔的逐步教學 |
| [`docs/SKILL-IO-SPEC.md`](./docs/SKILL-IO-SPEC.md) | **各站點輸入與輸出格式說明書**：定義 6 個站點的輸入檔案、產出檔案、簽核關卡與錯誤代碼 |
| [`docs/rules/`](./docs/rules/) | **專案開發與測試規範**：包含編號對應規則、Java 分層規範、Vue 3 前端規範與測試流程說明 |
| [`docs/diagrams/`](./docs/diagrams/) | **作業流程圖**：提供可編輯之 `.drawio` 原始檔、`.svg` 向量圖與 `.png` 圖片 |
| [`schemas/`](./schemas/) | **JSON 格式定義**：需求單輸入格式、影響範圍清單格式與站點執行紀錄格式 |
| [`openspec/specs/`](./openspec/specs/) | **系統現況規格書**：存放線上系統最新功能規格（如 `INS01010`）與壽險資料字典 |
| [`openspec/changes/`](./openspec/changes/) | **需求單作業目錄**：內含標準範本 `_template/` 與完整填寫範例 `CR-2026-001/` |
| [`skills/`](./skills/) | **六大作業站點說明書 (`s1` ～ `s6`)**：各站點的執行前檢查、輸入清單、作業步驟與完成檢查 |
| [`scripts/pipeline_tool.py`](./scripts/pipeline_tool.py) | **輔助指令工具**：提供建立需求單、人工簽核記錄、測試檔鎖定檢查、分層檢查與時程統計報表 |
| [`logs/`](./logs/) | **執行紀錄目錄**：存放各站點處理時間與簽核紀錄（含範例檔 `pipeline-events.sample.jsonl`） |

---

## 二、快速閱讀順序建議

1. **先看整體流程**：開啟 [`docs/USER-GUIDE.md`](./docs/USER-GUIDE.md) 了解 6 個站點與 3 個人工確認關卡的操作順序。
2. **了解命名與分層規定**：閱讀 [`docs/rules/00-project-conventions.md`](./docs/rules/00-project-conventions.md) 與 [`01-backend-java.md`](./docs/rules/01-backend-java.md)。
3. **對照實際填寫範例**：查看 [`openspec/changes/CR-2026-001/`](./openspec/changes/CR-2026-001/) 內的 `ticket.yaml`、`spec-delta.md` 與 `bdd/INS01010.feature`。
4. **查詢站點介面格式**：需要擴充或串接各站點 Skill 時，參閱 [`docs/SKILL-IO-SPEC.md`](./docs/SKILL-IO-SPEC.md)。

---

## 三、常用指令速查

環境需求：`Python 3.9+`（無須安裝額外第三方套件即可執行輔助工具）。

```bash
# 1. 建立一張新的需求變更單工作目錄
python3 scripts/pipeline_tool.py init-ticket \
  --ticket CR-2026-002 \
  --feature INS01010 \
  --type CHANGE_REQUEST \
  --title "保單聯絡資料變更規則調整"

# 2. 站點 4 建立單元測試後，鎖定 .feature 與測試檔雜湊值
python3 scripts/pipeline_tool.py lock-tests --ticket CR-2026-001

# 3. 站點 5 實作完成後，檢查測試檔是否未被更動
python3 scripts/pipeline_tool.py verify-lock --ticket CR-2026-001

# 4. 檢查 Java Controller 與 Service 是否未違規直接 import Entity
python3 scripts/pipeline_tool.py verify-layers --target backend/src/main/java

# 5. 查看需求單各站處理時間與一次通過統計表
python3 scripts/pipeline_tool.py summary-report --file logs/pipeline-events.sample.jsonl
```
