# # **0. AI 增強開發標準作業程序 (SOP) v5.8.0**

> **文件狀態:** **`生效中 (ACTIVE)`**
> **版本:** **`v5.8.0 - ID-Centric & Immutable Schema`**
> **版本更新日誌:**
> -   **重大變更 `架構原則`:** 全面引入**ID 中心命名**與**綱要不可變**兩大核心原則。
> -   **重寫 `命名規則`:**
>     -   後端 `Controller/Service` 及前端 `View` **必須**以**功能 ID** 命名。
>     -   後端 `Entity/Mapper` **必須**以**資料表 ID** 命名。
> -   **重寫 `架構模式`:** 強制實施**防腐層 (ACL)**，通過 `DTO` 和 `Converter` 隔離技術命名與業務語義。
> -   **強化 `Sprint 0`:** 明確其為**唯一的**資料庫綱要建立階段。
> -   **新增 `附錄`:** 正式加入「綱要變更例外管理流程」。
> -   **全面更新 `AI 指令`:** 使其能應對新的、高度規範化的命名與架構要求。
>
> **目標讀者:** 全體開發團隊成員（從初級到資深）、SA、PM、DevOps、管理層。
> **核心理念:**
> 1.  **追溯性高於一切 (Traceability over Convention):** 程式碼的命名服務於從需求到實現的清晰追溯鏈。
> 2.  **防腐層是生命線 (ACL as a Lifeline):** 通過嚴格的 DTO/Converter 層，保護業務邏輯不被技術命名所污染。
> 3.  **穩定性是基石 (Stability as the Cornerstone):** 資料庫綱要的不可變性，是保障系統長期可靠運行的核心策略。
> 4.  **AI 即規則執行者 (AI as a Rule Enforcer):** AI 是我們用來加速和強制執行這些複雜規則的智慧夥伴。

---

## **SOP 核心階段總覽圖**

*本圖展示了我們從策略到交付的三個核心階段及其相互關係，構成了整個專案的生命週期。*

```mermaid
graph TD
    subgraph " "
        A["<b>Phase 1: 藍圖與共識</b><br/><i>(Blueprint & Alignment)</i><br/>定義 'What', 'Why' & 'How'"]
        B["<b>Phase 2: 敏捷開發迴圈</b><br/><i>(Agile Development Loop)</i><br/>構建與實現"]
        C["<b>Phase 3: 交付與回顧</b><br/><i>(Delivery & Retrospective)</i><br/>交付價值 & 持續改進"]
    end

    A -->|"產出「專案藍圖」<br/>(需求/架構/計畫/命名規則)"| B;
    B -->|"產出「可交付功能」<br/>(Shippable Feature)"| C;
    C -->|"產出「流程改進項」或<br/><b>[極罕見]</b> 「綱要變更請求」"| A;
    B -- "迭代開發 (Iteration)" --> B;

    style A fill:#cde4ff,stroke:#333,color:#000,stroke-width:2px
    style B fill:#d5e8d4,stroke:#333,color:#000,stroke-width:2px
    style C fill:#ffe6cc,stroke:#333,color:#000,stroke-width:2px
```

---

## **詳細步驟流程總覽 (v5.8.0)**

*本圖描繪了適應遺留系統和 ID 中心命名的完整生命週期中的詳細步驟。*

```mermaid
graph TD
    subgraph phase1_group ["Phase 1: 藍圖與共識"]
        A["1.1 鑄造憲法<br/>(含 ID 命名 & 綱要不可變原則)"] --> B["1.2 需求結構化 (含功能 ID)"];
        B --> C["1.3 分析既有資料庫結構 (含資料表 ID)"];
        C --> D["1.4 生成領域模型與資料字典<br/>(<b>核心:</b> 將領域概念與 ID 映射)"];
        D --> E["1.5 架構設計 & ADR<br/>(<b>核心:</b> 強制防腐層模式)"];
        E --> F["1.6 生成專案計畫"];
    end

    subgraph phase2_group [Phase 2: 敏捷開發迴圈]
        G["<b>2.0 Sprint 0: 最終資料庫基準建立</b>"] --> H["2.1 Sprint 規劃與任務拆解"];
        H --> I["2.2 功能規格書 (Spec)"];
        I --> J["2.3 生成開發套件 (ACL 核心)"];
        J --> K["2.4 結對程式設計"];
        K --> L["2.5 程式碼審查"];
    end

    subgraph phase3_group [Phase 3: 交付與回顧]
        M["3.1 生成部署腳本"] --> N["3.2 自動化部署"];
        N --> O["3.3 衝刺回顧"];
    end

    F --> G;
    L -- "迭代" --> H;
    L -- "交付" --> M;
    O -- "改進" --> A;

    classDef phase1 fill:#cde4ff,stroke:#666,stroke-width:1px,color:#000
    classDef phase2 fill:#d5e8d4,stroke:#666,stroke-width:1px,color:#000
    classDef phase3 fill:#ffe6cc,stroke:#666,stroke-width:1px,color:#000
    
    class phase1_group,A,B,C,D,E,F phase1;
    class phase2_group,G,H,I,J,K,L phase2;
    class phase3_group,M,N,O phase3;
```

---

## **Phase 1: 藍圖與共識 (Blueprint & Alignment)**

**🎯 目標：** 深入理解業務需求與技術限制，建立團隊對目標、邊界、架構和計畫的清晰共識，並將 **ID 中心命名體系**和**防腐層架構模式**確立為專案的基礎。

### **1.1 鑄造專案「憲法」(`rules/`)**
-   **主導角色：** 架構師 / 技術負責人 (Tech Lead)
-   **核心產出 (`docs/01_inception/rules/`):**
    -   `00_root.md`: **必須**包含「程式碼追溯性命名原則」和「綱要不可變原則」。
    -   `01_backend.md`: **必須**包含「ID 中心命名與強制防腐層」的詳細程式碼範例。
    -   `02_frontend.md`: **必須**包含 `views` 和 `components` 的命名區分及路由配置範例。

### **1.2 需求捕獲與結構化**
-   **主導角色：** 系統分析師 (SA)
-   **核心產出:** `docs/01_inception/business-requirements.md`，其中每個功能需求**必須**有一個唯一的**功能 ID** (e.g., `SAL01010`)。

### **1.3 分析既有資料庫結構**
-   **主導角色：** SA / Tech Lead
-   **核心產出:** `docs/02_design/table-schema.md`，其中每個資料表**必須**標明其**資料表 ID** (e.g., `DTSALE001`)。

### **1.4 生成領域模型與資料字典**
-   **主導角色：** SA, Tech Lead | **輔助工具：** AI
-   **詳細說明：** 這是彌合「業務語言」與「技術命名」之間鴻溝的關鍵。**此步驟的核心是建立映射關係。**
-   **核心產出:**
    -   `docs/01_inception/ubiquitous-language.md`: 將業務術語映射到 `DTO/VO` 命名和對應的 `Entity` ID 命名。
    -   `docs/02_design/data-dictionary.md`: 為每個資料表 ID，提供其對應的 `Entity/Mapper` 強制命名，並將每個欄位映射到語義化的 `DTO` 屬性名。

### **1.5 架構設計與決策記錄 (ADR)**
-   **主導角色：** 架構師
-   **核心產出:** `docs/02_design/architecture.md`，**必須**明確定義「強制防腐層 (ACL)」為本專案的核心架構模式。

### **1.6 AI 生成專案計畫與產品待辦清單**
-   **主導角色：** PM / SA
-   **核心產出:** `docs/02_design/project-plan.md`, `docs/02_design/product-backlog.md`。

---

## **Phase 2: AI 增強的敏捷開發迴圈 (AI-Augmented Agile Loop)**

**🎯 目標：** 在嚴格的命名和架構約束下，通過「精準設計 -> 智慧生成 -> 快速實現」的短循環，實現高品質的快速交付。

### **⭐ [重大變更] 2.0 Sprint 0: 最終資料庫基準建立 (Final Database Baseline)**
-   **主導角色：** 架構師 / Tech Lead | **輔助工具：** Flyway
-   **詳細說明:**
    -   此步驟是專案生命週期中，**唯一允許**大規模生成和確立資料庫綱要 (DDL) 的階段。
    -   Tech Lead 基於 `Phase 1` 的所有產出，創建初始的 Flyway 遷移腳本。
-   **核心產出:**
    -   一個完整的、可運行的前後端專案骨架。
    -   **最終基準版**的 Flyway 資料庫遷移腳本。
-   **驗收標準:**
    -   [ ] **團隊所有成員已確認並理解，此 Flyway 腳本集代表了專案的資料庫綱要基線，後續不可隨意變更。**

### **2.1 Sprint 規劃與任務拆解**
-   **主導角色：** PM + 開發團隊
-   **核心產出:**
    -   `docs/03_sprints/sprint-xx/sprint-plan.md`
    -   `docs/03_sprints/sprint-xx/user-stories.md`
    -   `docs/03_sprints/sprint-xx/todolist.md`

### **2.2 功能設計規格書 (Spec) - 設計即文檔**
-   **主導角色：** SA / 資深開發者
-   **核心產出:** `docs/03_sprints/sprint-xx/specs/F-XXX_[feature_name].md`，文件名中的 `XXX` **必須**是功能 ID。

### **⭐ [重大變更] 2.3 AI 生成開發入門套件 (Developer Starter Kit)**
-   **主導角色：** AI | **審核與完善：** 開發者 (PG)
-   **詳細說明：** PG 使用**標準化的「上下文包」**作為 Prompt，指示 AI 生成遵循**ID 中心命名**和**強制防腐層**模式的完整程式碼骨架。
-   **AI 指令範例 (後端 - Prompt Example):**
    > "嚴格遵循 `@docs/01_inception/rules/01_backend.md` 中的 **ID 中心命名與強制防腐層原則**。為功能 ID `SAL01010` 生成操作資料表 `DTSALE001` 的入門套件，包含：1. `DTSALE001Entity` 2. `DTSALE001Mapper` 3. `ProductManagementDto` 4. `ProductManagementConverter` 5. `SAL01010Service` 6. `SAL01010Controller`。"
-   **核心產出:**
    -   後端: `SAL01010Controller.java`, `SAL01010Service.java`, `DTSALE001Entity.java`, `DTSALE001Mapper.java`, `ProductManagementConverter.java`, `ProductManagementDto.java`
    -   前端: `src/views/SAL01010.vue`

### **2.4 結對程式設計與實現**
-   **主導角色：** 開發者 | **副駕：** Cursor AI
-   **詳細說明:** 開發者基於 AI 生成的骨架，專注於在 `Service` 層中，使用**語義化的 DTO** 填充核心業務邏輯。

### **2.5 AI 增強的程式碼審查 (Augmented Code Review)**
-   **主導角色：** 同儕 + AI
-   **審查核心:** **是否嚴格遵循了 ID 命名和防腐層模式。**

---

## **Phase 3: 交付與回顧 (Delivery & Retrospective)**

**🎯 目標：** 確保軟體可靠交付，並從每一次的迭代中學習和改進。

### **3.1 生成與優化部署腳本**
-   **主導角色：** DevOps 工程師 + AI

### **3.2 自動化部署與驗證**
-   **主導角色：** CI/CD Pipeline

### **3.3 AI 輔助的衝刺回顧**
-   **主導角色：** PM / 架構師 + AI
-   **新增回顧項:**
    -   評估 ID 命名與防腐層模式帶來的開發效率影響。
    -   **討論是否有任何觸發「綱要變更例外管理流程」的潛在需求。**

---

## **附錄一：治理、品質與效能**
*(本節內容保持不變)*

---

## **附錄二：成功執行的文化原則**
*(本節內容保持不變，但其重要性因新規則而加倍)*

---

## **附錄三：綱要變更例外管理流程 (Schema Change Exception Process)**

### **原則：此流程為高成本、需嚴格審批的例外通道。啟動前，請先窮盡所有無需變更綱要的方案。**

#### **第一步：正式提案 (Formal Proposal)**
-   **觸發條件:** 開發團隊在實現某項核心業務需求時，經詳細分析後，確認無法在現有數據結構下完成。
-   **產出:** 提交一份**「綱要變更請求書 (Schema Change Request - SCR)」**，內容必須包含：
    1.  需求追溯
    2.  方案分析（**必須**包含被否決的非綱要變更方案）
    3.  變更詳情 (DDL)
    4.  影響評估
    5.  回滾計畫

#### **第二步：架構委員會審核 (Architectural Committee Review)**
-   **參與者:** 架構師、Tech Lead、資深開發者、PM。
-   **審核核心:** **挑戰**該請求的必要性。核心問題是：「是否真的沒有其他辦法了？」

#### **第三步：決策記錄 (ADR Documentation)**
-   **條件:** 只有在審核「批准」後才能進入此步驟。
-   **產出:** **必須 (MUST)** 創建一份新的 ADR 文件，並添加 `綱要變更` 標籤。

#### **第四步：實施與溝通 (Implementation & Communication)**
-   **實施:** 將新的 DDL 創建為一個新的 Flyway 遷移腳本。
-   **溝通:** 在團隊中正式宣布此次綱要變更、原因及生效時間。

---
> **結語：** 本 SOP v5.8.0 是一次重大的演進，它將**可追溯性**和**穩定性**提升到了專案的最高優先級。通過引入嚴格的 **ID 中心命名**、**綱要不可變**原則，並輔以**強制防腐層**作為架構核心，我們建立了一個高度規範化、可預測的開發體系。這要求團隊展現出極高的紀律性，但也將回報給我們一個長期穩健、易於審計的軟體系統。
