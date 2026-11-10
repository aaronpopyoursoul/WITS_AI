<script setup lang="ts">
import { ref } from 'vue'
import { usePOS02010 } from '@/composables/usePOS02010'

interface Props {
  initialPolicyNo?: string
  isReadonly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  initialPolicyNo: '',
  isReadonly: false,
})

const policyNoInput = ref(props.initialPolicyNo)
const bankCodeInput = ref('')
const accountNoInput = ref('')
const ddaLimitInput = ref(50000)

const {
  billingAuth,
  isLoading,
  errorMessage,
  showManagerApprovalAlert,
  showReinstatementAlert,
  fetchBillingAuth,
  submitBillingAuth,
} = usePOS02010()

async function handleSearch() {
  if (!policyNoInput.value) return
  await fetchBillingAuth(policyNoInput.value)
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
  <section class="pos02010-container">
    <h2>POS02010 — 續期保費自動扣款帳號授權作業</h2>

    <div class="search-bar">
      <input
        v-model="policyNoInput"
        data-testid="pos02010-policy-no-input"
        placeholder="請輸入保單號碼 (如 P20260001)"
      />
      <button
        type="button"
        data-testid="pos02010-search-btn"
        :disabled="isLoading"
        @click="handleSearch"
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

    <form v-if="billingAuth" @submit.prevent="handleSubmit">
      <p data-testid="pos02010-masked-holder-id">
        要保人身分證號：{{ billingAuth.maskedHolderId }}
      </p>
      <p data-testid="pos02010-masked-account-no">
        目前授權帳號：{{ billingAuth.maskedAccountNo }}（狀態：{{ billingAuth.authStatus }}）
      </p>

      <input
        v-model="bankCodeInput"
        data-testid="pos02010-bank-code-input"
        :disabled="props.isReadonly"
        placeholder="銀行代碼 3 碼"
      />
      <input
        v-model="accountNoInput"
        data-testid="pos02010-account-no-input"
        :disabled="props.isReadonly"
        placeholder="銀行帳號 10~14 碼"
      />
      <input
        v-model.number="ddaLimitInput"
        type="number"
        data-testid="pos02010-limit-amount-input"
        :disabled="props.isReadonly"
      />
      <button
        type="submit"
        data-testid="pos02010-submit-btn"
        :disabled="props.isReadonly || isLoading"
      >
        儲存授權設定
      </button>
    </form>
  </section>
</template>
