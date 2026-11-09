# 02 — 前端開發規範（Vue 3 + TypeScript）

本文件說明前端頁面與元件的撰寫方式、命名規則、自動化測試屬性設定及安全注意事項。

---

## 1. 基本語法與元件結構

1. **統一使用 Composition API**：
   - 所有 `.vue` 檔案一律使用 `<script setup lang="ts">`，不混用舊版 Options API。
2. **檔案與目錄命名**：
   - **功能主頁面**：依功能代號命名，放置於 `src/views/<FeatureID>View.vue`（例如：`src/views/INS01010View.vue`）。
   - **共用或子元件**：使用兩個單詞以上的 PascalCase 命名，放置於 `src/components/`（例如：`PolicyContactForm.vue`）。
   - **組合式函式 (Composable)**：將 API 呼叫與畫面狀態管理抽離至 `src/composables/use<FeatureID>.ts`（例如：`useINS01010.ts`），讓頁面元件保持單純。
   - **型別定義與工具檔**：使用 kebab-case 命名，如 `src/types/policy-contact.ts`。
3. **Props 與 Emits 型別定義**：
   - 使用 TypeScript `interface` 明確宣告 Props 型別，並以 `withDefaults` 設定預設值。
   - 使用型別宣告定義 `defineEmits`。

```vue
<script setup lang="ts">
import type { PolicyContactUpdateReq } from '@/types/policy-contact'

interface Props {
  policyNo: string
  isReadonly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isReadonly: false,
})

const emit = defineEmits<{
  (e: 'submit', payload: PolicyContactUpdateReq): void
  (e: 'cancel'): void
}>()
</script>
```

---

## 2. 自動化測試定位屬性 (`data-testid`)

為了讓 Playwright 自動化測試穩定執行，不受樣式調整或文字微調影響，畫面上的輸入框、按鈕、提示訊息與表格列**必須加上 `data-testid` 屬性**：

- **命名格式**：`<功能代號小寫>-<欄位或區塊名稱>-<元素類型>`
- **實際範例（以 `INS01010` 為例）**：
  - 保單號碼輸入框：`data-testid="ins01010-policy-no-input"`
  - 查詢按鈕：`data-testid="ins01010-search-btn"`
  - 手機號碼輸入框：`data-testid="ins01010-mobile-input"`
  - 通訊地址輸入框：`data-testid="ins01010-address-input"`
  - 儲存變更按鈕：`data-testid="ins01010-submit-btn"`
  - 復效提醒提示框：`data-testid="ins01010-reinstatement-alert"`
  - 錯誤訊息區塊：`data-testid="ins01010-error-message"`

---

## 3. 效能與資安注意事項

1. **資安規定**：
   - 禁止使用 `v-html` 渲染未經嚴格過濾的內容，避免 XSS 風險。
   - 前端程式碼與設定檔不得存放任何後端金鑰（Secret Key）。
2. **列表與路由效能**：
   - `v-for` 列表渲染必須提供穩定的唯一鍵值（如 `:key="item.policyNo"`），避免使用陣列索引 `index`。
   - 同一標籤上請勿同時寫 `v-for` 與 `v-if`，應先透過 `computed` 篩選資料後再渲染。
   - 路由設定中的頁面元件請採用動態載入：`() => import('@/views/INS01010View.vue')`。
