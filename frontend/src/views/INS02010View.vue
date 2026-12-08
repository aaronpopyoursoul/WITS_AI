<script setup lang="ts">
import { computed } from 'vue'
import { useINS02010 } from '@/composables/useINS02010'

const {
  policyNo,
  keyword,
  result,
  errorMessage,
  search,
  claimRequest,
  claimable,
  claimableError,
  searchClaimable,
} = useINS02010()

function fillPolicyDemo(pNo: string, kw = '') {
  policyNo.value = pNo
  keyword.value = kw
  void search()
}

function fillClaimDemo(reqText: string) {
  claimRequest.value = reqText
  void searchClaimable()
}

const statusLabel = computed(() => {
  const status = result.value?.policyStatus
  if (status === 'EFFECTIVE') return '有效'
  if (status === 'LAPSED') return '停效'
  if (status === 'SURRENDERED') return '已解約'
  return ''
})

const showSummary = computed(() => result.value !== null && errorMessage.value === '')
const clauses = computed(() => result.value?.clauses ?? [])
const showEmpty = computed(() => showSummary.value && clauses.value.length === 0)
const claimablePolicies = computed(() => claimable.value?.policies ?? [])
const showClaimableEmpty = computed(
  () => claimable.value !== null && claimableError.value === '' && claimablePolicies.value.length === 0,
)
</script>

<template>
  <div class="page">
    <header class="page-header">
      <p class="eyebrow">保單行政作業 · INS02010</p>
      <h1>保單條款查詢</h1>
      <p class="lead">查閱保單適用條款，或以理賠情境找出可理賠的有效保單。</p>
    </header>

    <div class="workspace">
      <section>
        <h2>依保單號碼查詢</h2>
        <p class="hint">輸入保單號碼與選填關鍵字，列出目前適用中的條款與摘錄。</p>
        <div class="demo-chips">
          <span class="chip-label">快速範例：</span>
          <button type="button" class="chip-btn" @click="fillPolicyDemo('P20260031')">P20260031 (南山醫療險 3 條款)</button>
          <button type="button" class="chip-btn" @click="fillPolicyDemo('P20260031', '住院')">P20260031 +「住院」</button>
          <button type="button" class="chip-btn" @click="fillPolicyDemo('P20260032')">P20260032 (南山旅平險)</button>
          <button type="button" class="chip-btn" @click="fillPolicyDemo('P20260011', '傷害')">P20260011 +「傷害」排序</button>
          <button type="button" class="chip-btn" @click="fillPolicyDemo('P20260002')">P20260002 (停效)</button>
        </div>
        <div class="query-bar">
          <label class="field">
            <span>保單號碼</span>
            <input v-model="policyNo" placeholder="例如 P20260031" data-testid="ins02010-policy-no-input" @keyup.enter="search" />
          </label>
          <label class="field">
            <span>條款關鍵字（選填）</span>
            <input v-model="keyword" placeholder="例如：住院、手術、傷害" data-testid="ins02010-keyword-input" @keyup.enter="search" />
          </label>
          <button type="button" data-testid="ins02010-search-btn" @click="search">查詢</button>
        </div>

        <p v-if="errorMessage" class="message error" data-testid="ins02010-error-message">{{ errorMessage }}</p>

        <div v-if="showSummary" class="result">
          <dl class="summary">
            <div>
              <dt>保單狀態</dt>
              <dd data-testid="ins02010-policy-status">{{ statusLabel }}</dd>
            </div>
            <div>
              <dt>生效日期</dt>
              <dd data-testid="ins02010-effective-date">{{ result?.effectiveDate }}</dd>
            </div>
            <div>
              <dt>要保人身分證字號</dt>
              <dd data-testid="ins02010-masked-holder-id">{{ result?.maskedHolderId }}</dd>
            </div>
          </dl>
          <p v-if="showEmpty" class="message empty" data-testid="ins02010-empty-result">查無符合的保單條款</p>
          <article v-for="item in clauses" :key="item.clauseCode" data-testid="ins02010-clause-row">
            <div class="clause-head">
              <span class="code">{{ item.clauseCode }}</span>
              <span class="name">{{ item.clauseName }}</span>
            </div>
            <p class="excerpt" data-testid="ins02010-clause-excerpt">{{ item.excerpt }}</p>
          </article>
        </div>
      </section>

      <section class="claimable">
        <h2>可理賠保單</h2>
        <p class="hint">輸入這次的理賠情境。例如輸入「車禍」，會列出有意外險的有效保單。</p>
        <div class="demo-chips">
          <span class="chip-label">快速情境：</span>
          <button type="button" class="chip-btn" @click="fillClaimDemo('車禍')">車禍 (對應意外險/旅平險)</button>
          <button type="button" class="chip-btn" @click="fillClaimDemo('住院')">住院 (醫療日額)</button>
          <button type="button" class="chip-btn" @click="fillClaimDemo('手術')">手術 (手術醫療)</button>
          <button type="button" class="chip-btn" @click="fillClaimDemo('骨折')">骨折 (意外傷害)</button>
          <button type="button" class="chip-btn" @click="fillClaimDemo('癌症')">癌症 (重大疾病)</button>
        </div>
        <div class="query-bar">
          <label class="field">
            <span>理賠情境</span>
            <input
              v-model="claimRequest"
              placeholder="例如：車禍"
              data-testid="ins02010-claim-request-input"
              @keyup.enter="searchClaimable"
            />
          </label>
          <button type="button" data-testid="ins02010-claimable-search-btn" @click="searchClaimable">
            列出保單
          </button>
        </div>

        <p v-if="claimableError" class="message error" data-testid="ins02010-claimable-error">{{ claimableError }}</p>
        <p v-if="showClaimableEmpty" class="message empty" data-testid="ins02010-claimable-empty">沒有可理賠的保單</p>
        <article
          v-for="item in claimablePolicies"
          :key="item.policyNo"
          data-testid="ins02010-claimable-row"
        >
          <div class="clause-head">
            <span class="code" data-testid="ins02010-claimable-policy-no">{{ item.policyNo }}</span>
            <span class="name" data-testid="ins02010-claimable-clause-code">{{ item.matchedClauseCode }} {{ item.matchedClauseName }}</span>
          </div>
          <dl class="summary compact">
            <div>
              <dt>保單狀態</dt>
              <dd data-testid="ins02010-claimable-policy-status">有效</dd>
            </div>
            <div>
              <dt>生效日期</dt>
              <dd data-testid="ins02010-claimable-effective-date">{{ item.effectiveDate }}</dd>
            </div>
            <div>
              <dt>要保人身分證字號</dt>
              <dd data-testid="ins02010-claimable-masked-holder-id">{{ item.maskedHolderId }}</dd>
            </div>
          </dl>
        </article>
      </section>
    </div>
  </div>
</template>

<style scoped>
.page {
  min-height: 100%;
  box-sizing: border-box;
  padding: 20px 24px 36px;
  color: #1b2838;
  background: #f8fafc;
  border-radius: 8px;
  font-family: "Segoe UI", "Microsoft JhengHei", sans-serif;
}

.page-header {
  max-width: 1080px;
  margin: 0 auto 20px;
  padding-bottom: 16px;
  border-bottom: 3px solid #0f3d5e;
}

.eyebrow {
  margin: 0 0 6px;
  color: #0f3d5e;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

h1 {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  line-height: 1.3;
}

.lead {
  margin: 8px 0 0;
  color: #52606d;
  font-size: 15px;
}

.workspace {
  max-width: 1080px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
  gap: 16px;
  align-items: start;
}

section {
  background: #ffffff;
  border: 1px solid #d9e2ec;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 1px 2px rgba(15, 61, 94, 0.06);
}

h2 {
  margin: 0 0 6px;
  font-size: 18px;
}

.hint {
  margin: 0 0 10px;
  color: #52606d;
  font-size: 14px;
  line-height: 1.5;
}

.demo-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 14px;
}

.chip-label {
  font-size: 12px;
  font-weight: 700;
  color: #52606d;
}

.chip-btn {
  height: auto;
  padding: 4px 10px;
  border: 1px solid #bcccdc;
  border-radius: 999px;
  background: #f0f4f8;
  color: #0f3d5e;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.chip-btn:hover {
  background: #d9e2ec;
}

.query-bar {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}

.field {
  flex: 1 1 160px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
}

input {
  width: 100%;
  box-sizing: border-box;
  height: 38px;
  padding: 0 12px;
  border: 1px solid #9fb3c8;
  border-radius: 6px;
  color: #1b2838;
  font: inherit;
  font-weight: 400;
  background: #ffffff;
}

input:focus {
  outline: 2px solid #0f3d5e;
  outline-offset: 1px;
}

button {
  height: 38px;
  padding: 0 18px;
  border: 0;
  border-radius: 6px;
  background: #0f3d5e;
  color: #ffffff;
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}

button:hover {
  background: #0b304b;
}

.message {
  margin: 16px 0 0;
  padding: 10px 12px;
  border-radius: 6px;
  font-size: 14px;
}

.error {
  background: #fff4f4;
  color: #9b1c1c;
}

.empty {
  background: #f5f7fa;
  color: #52606d;
}

.summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin: 16px 0 0;
}

.summary div {
  padding: 10px 12px;
  background: #f5f7fa;
  border-radius: 6px;
}

dt {
  color: #7b8794;
  font-size: 12px;
}

dd {
  margin: 4px 0 0;
  font-size: 15px;
  font-weight: 700;
}

article {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid #e4e7eb;
  border-radius: 6px;
}

.clause-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.code {
  flex: none;
  color: #0f3d5e;
  font-size: 13px;
  font-weight: 700;
}

.name {
  font-size: 15px;
  font-weight: 700;
}

.excerpt {
  margin: 8px 0 0;
  color: #52606d;
  font-size: 14px;
  line-height: 1.6;
}

.compact {
  margin-top: 10px;
}

@media (max-width: 860px) {
  .page {
    padding: 20px 16px 32px;
  }

  .workspace,
  .summary {
    grid-template-columns: 1fr;
  }
}
</style>
