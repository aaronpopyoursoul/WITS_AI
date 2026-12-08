<script setup lang="ts">
import { ref } from 'vue'
import { usePOS02010 } from '@/composables/usePOS02010'

interface Props {
  initialPolicyNo?: string
  isReadonly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  initialPolicyNo: 'P20260001',
  isReadonly: false,
})

const policyNoInput = ref(props.initialPolicyNo || 'P20260001')
const bankCodeInput = ref('812')
const accountNoInput = ref('123456789012')
const ddaLimitInput = ref(120000)

const {
  billingAuth,
  isLoading,
  errorMessage,
  showManagerApprovalAlert,
  showReinstatementAlert,
  fetchBillingAuth,
  submitBillingAuth,
} = usePOS02010()

async function handleSearch(pol?: string) {
  if (pol) policyNoInput.value = pol
  if (!policyNoInput.value) return
  await fetchBillingAuth(policyNoInput.value)
  if (billingAuth.value) {
    bankCodeInput.value = billingAuth.value.bankCode
    ddaLimitInput.value = billingAuth.value.ddaLimitAmount
  }
}

async function handleSubmit() {
  if (!billingAuth.value) return
  await submitBillingAuth(billingAuth.value.policyNo, {
    bankCode: bankCodeInput.value,
    accountNo: accountNoInput.value,
    ddaLimitAmount: ddaLimitInput.value,
    expectedUpdatedAt: billingAuth.value.updatedAt,
  })
}
</script>

<template>
  <div class="pos02010-page">
    <header class="module-header">
      <p class="eyebrow">保全契約變更作業 · POS02010</p>
      <h1>續期保費自動扣款帳號授權作業</h1>
      <p class="lead">線上查詢與變更保戶續期保費自動扣款銀行帳號與單筆限額，內建雙重個資遮罩與 ≥10 萬主管覆核控管。</p>
    </header>

    <section class="pos02010-card">
      <div class="quick-chips">
        <span>快速測試保單：</span>
        <button type="button" class="chip" @click="handleSearch('P20260001')">P20260001 (有效)</button>
        <button type="button" class="chip" @click="handleSearch('P20260002')">P20260002 (停效 · 復效提醒)</button>
        <button type="button" class="chip" @click="handleSearch('P20260099')">P20260099 (已解約 · 拒絕變更)</button>
      </div>

      <div class="search-bar">
        <input
          v-model="policyNoInput"
          class="input-box"
          data-testid="pos02010-policy-no-input"
          placeholder="請輸入保單號碼 (如 P20260001)"
          @keyup.enter="handleSearch()"
        />
        <button
          type="button"
          class="primary-btn"
          data-testid="pos02010-search-btn"
          :disabled="isLoading"
          @click="handleSearch()"
        >
          查詢保單
        </button>
      </div>

      <div
        v-if="showManagerApprovalAlert"
        data-testid="pos02010-manager-approval-alert"
        class="alert-warning"
      >
        單筆扣款限額達新臺幣 100,000 元（含）以上，本筆變更已轉為「待主管覆核 (PENDING_REVIEW)」。
      </div>

      <div
        v-if="showReinstatementAlert"
        data-testid="pos02010-reinstatement-alert"
        class="alert-info"
      >
        此保單目前為停效狀態，請提醒保戶同步辦理復效作業。
      </div>

      <div
        v-if="errorMessage"
        data-testid="pos02010-error-message"
        class="alert-error"
      >
        {{ errorMessage }}
      </div>

      <form v-if="billingAuth" class="auth-form" @submit.prevent="handleSubmit">
        <div class="summary-grid">
          <div>
            <span class="lbl">要保人身分證號</span>
            <strong data-testid="pos02010-masked-holder-id">{{ billingAuth.maskedHolderId }}</strong>
          </div>
          <div>
            <span class="lbl">目前授權帳號</span>
            <strong data-testid="pos02010-masked-account-no">{{ billingAuth.maskedAccountNo }}</strong>
          </div>
          <div>
            <span class="lbl">授權狀態</span>
            <strong>{{ billingAuth.authStatus }}</strong>
          </div>
        </div>

        <div class="field-grid">
          <label>
            <span>扣款銀行代碼 (3 碼)</span>
            <input
              v-model="bankCodeInput"
              class="input-box"
              data-testid="pos02010-bank-code-input"
              :disabled="props.isReadonly"
              placeholder="銀行代碼 3 碼 (如 812)"
            />
          </label>
          <label>
            <span>扣款銀行帳號 (10~14 碼)</span>
            <input
              v-model="accountNoInput"
              class="input-box"
              data-testid="pos02010-account-no-input"
              :disabled="props.isReadonly"
              placeholder="銀行帳號 10~14 碼"
            />
          </label>
          <label>
            <span>單筆扣款授權限額 (新臺幣元，≥100,000 觸發主管覆核)</span>
            <input
              v-model.number="ddaLimitInput"
              type="number"
              class="input-box"
              data-testid="pos02010-limit-amount-input"
              :disabled="props.isReadonly"
            />
          </label>
        </div>

        <div class="form-actions">
          <button
            type="submit"
            class="primary-btn"
            data-testid="pos02010-submit-btn"
            :disabled="props.isReadonly || isLoading"
          >
            儲存授權設定
          </button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped>
.pos02010-page {
  padding: 20px 24px 36px;
  background: #f8fafc;
  color: #1b2838;
  border-radius: 8px;
  font-family: "Segoe UI", "Microsoft JhengHei", sans-serif;
}
.module-header {
  max-width: 920px;
  margin: 0 auto 18px;
  padding-bottom: 14px;
  border-bottom: 3px solid #0f3d5e;
}
.eyebrow {
  margin: 0 0 4px;
  color: #0f3d5e;
  font-size: 13px;
  font-weight: 700;
}
h1 {
  margin: 0;
  font-size: 24px;
}
.lead {
  margin: 6px 0 0;
  color: #52606d;
  font-size: 14px;
}
.pos02010-card {
  max-width: 920px;
  margin: 0 auto;
  background: #ffffff;
  border: 1px solid #d9e2ec;
  border-radius: 8px;
  padding: 20px;
}
.quick-chips {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
  font-size: 12px;
  font-weight: 700;
  color: #52606d;
}
.chip {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid #bcccdc;
  background: #f0f4f8;
  color: #0f3d5e;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.search-bar {
  display: flex;
  gap: 10px;
}
.input-box {
  flex: 1;
  height: 38px;
  padding: 0 12px;
  border: 1px solid #9fb3c8;
  border-radius: 6px;
  color: #1b2838;
  background: #fff;
  font-size: 14px;
}
.primary-btn {
  height: 38px;
  padding: 0 18px;
  border: 0;
  border-radius: 6px;
  background: #0f3d5e;
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}
.alert-warning {
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: 6px;
  background: #fffbeb;
  border: 1px solid #f59e0b;
  color: #92400e;
  font-size: 14px;
  font-weight: 600;
}
.alert-info {
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: 6px;
  background: #eff6ff;
  border: 1px solid #60a5fa;
  color: #1e40af;
  font-size: 14px;
  font-weight: 600;
}
.alert-error {
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: 6px;
  background: #fff4f4;
  border: 1px solid #f87171;
  color: #9b1c1c;
  font-size: 14px;
  font-weight: 600;
}
.auth-form {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  background: #f5f7fa;
  padding: 12px;
  border-radius: 6px;
}
.lbl {
  display: block;
  font-size: 12px;
  color: #7b8794;
  margin-bottom: 3px;
}
.field-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.field-grid label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 13px;
  font-weight: 700;
}
.form-actions {
  display: flex;
  justify-content: flex-end;
}
@media (max-width: 768px) {
  .summary-grid,
  .field-grid {
    grid-template-columns: 1fr;
  }
}
</style>
