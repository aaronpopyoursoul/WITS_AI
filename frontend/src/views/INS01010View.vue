<script setup lang="ts">
import { ref } from 'vue'

interface Props {
  initialPolicyNo?: string
}

const props = withDefaults(defineProps<Props>(), {
  initialPolicyNo: 'P20260001',
})

interface ContactResp {
  policyNo: string
  maskedHolderId: string
  policyStatus: 'EFFECTIVE' | 'LAPSED' | 'SURRENDERED'
  mobilePhone: string
  zipCode: string
  mailingAddress: string
  remindReinstatement: boolean
  updatedAt: string
}

const policyNo = ref(props.initialPolicyNo || 'P20260001')
const contact = ref<ContactResp | null>(null)
const mobilePhoneInput = ref('')
const zipCodeInput = ref('')
const mailingAddressInput = ref('')
const remindReinstatement = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

async function handleSearch(targetPol?: string) {
  if (targetPol) policyNo.value = targetPol
  errorMessage.value = ''
  successMessage.value = ''
  remindReinstatement.value = false
  contact.value = null
  const trimmed = policyNo.value.trim()
  if (!trimmed) {
    errorMessage.value = '請輸入保單號碼'
    return
  }
  const resp = await fetch(`/api/v1/policies/${encodeURIComponent(trimmed)}/contact`)
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ message: '查無此保單號碼' }))
    errorMessage.value = err.message || err.code || '查詢失敗'
    return
  }
  const data = (await resp.json()) as ContactResp
  contact.value = data
  mobilePhoneInput.value = data.mobilePhone
  zipCodeInput.value = data.zipCode
  mailingAddressInput.value = data.mailingAddress
  remindReinstatement.value = data.remindReinstatement || data.policyStatus === 'LAPSED'
}

async function handleSave() {
  if (!contact.value) return
  errorMessage.value = ''
  successMessage.value = ''
  const resp = await fetch(`/api/v1/policies/${encodeURIComponent(contact.value.policyNo)}/contact`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mobilePhone: mobilePhoneInput.value,
      zipCode: zipCodeInput.value,
      mailingAddress: mailingAddressInput.value,
      expectedUpdatedAt: contact.value.updatedAt,
    }),
  })
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ message: '更新失敗' }))
    errorMessage.value = err.message || err.code || '更新失敗'
    return
  }
  const updated = (await resp.json()) as ContactResp
  contact.value = updated
  successMessage.value = `已成功更新保單 ${updated.policyNo} 聯絡資料並寫入 DTAUD009 稽核紀錄`
}
</script>

<template>
  <div class="demo-module-page">
    <header class="module-header">
      <p class="eyebrow">保全契約變更作業 · INS01010</p>
      <h1>保單聯絡資料查詢與變更作業</h1>
      <p class="lead">依保單號碼查詢保戶聯絡手機與通訊地址，支援停效保單自動提醒辦理復效（CR-2026-001）。</p>
    </header>

    <section class="card-box">
      <div class="quick-chips">
        <span>快速測試保單：</span>
        <button type="button" class="chip" @click="handleSearch('P20260001')">P20260001 (有效)</button>
        <button type="button" class="chip" @click="handleSearch('P20260002')">P20260002 (停效 · 復效提醒)</button>
        <button type="button" class="chip" @click="handleSearch('P20260031')">P20260031 (有效)</button>
      </div>

      <div class="search-row">
        <input
          v-model="policyNo"
          class="input-box"
          placeholder="請輸入保單號碼 (如 P20260001)"
          data-testid="ins01010-policy-no-input"
          @keyup.enter="handleSearch()"
        />
        <button
          type="button"
          class="primary-btn"
          data-testid="ins01010-search-btn"
          @click="handleSearch()"
        >
          查詢
        </button>
      </div>

      <div
        v-if="remindReinstatement"
        class="alert-box warn"
        data-testid="ins01010-reinstatement-alert"
      >
        此保單目前為停效狀態，請提醒保戶辦理復效
      </div>

      <div v-if="errorMessage" class="alert-box err" data-testid="ins01010-error-message">
        {{ errorMessage }}
      </div>

      <div v-if="successMessage" class="alert-box ok">
        {{ successMessage }}
      </div>

      <form v-if="contact" class="edit-form" @submit.prevent="handleSave">
        <div class="summary-grid">
          <div>
            <span class="lbl">保單號碼</span>
            <strong>{{ contact.policyNo }}</strong>
          </div>
          <div>
            <span class="lbl">要保人身分證號 (遮罩)</span>
            <strong>{{ contact.maskedHolderId }}</strong>
          </div>
          <div>
            <span class="lbl">保單狀態</span>
            <strong>{{ contact.policyStatus === 'EFFECTIVE' ? '有效 (EFFECTIVE)' : '停效 (LAPSED)' }}</strong>
          </div>
        </div>

        <div class="field-grid">
          <label>
            <span>聯絡手機號碼 (mobilePhone)</span>
            <input v-model="mobilePhoneInput" class="input-box" placeholder="09xxxxxxxx" />
          </label>
          <label>
            <span>郵遞區號 (zipCode)</span>
            <input v-model="zipCodeInput" class="input-box" placeholder="3~6 碼" />
          </label>
        </div>

        <label class="full-label">
          <span>通訊地址 (mailingAddress)</span>
          <input v-model="mailingAddressInput" class="input-box" placeholder="通訊地址" />
        </label>

        <div class="form-actions">
          <button type="submit" class="primary-btn">儲存聯絡資料變更</button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped>
.demo-module-page {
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
.card-box {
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
.search-row {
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
.alert-box {
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
}
.alert-box.warn {
  background: #fffbeb;
  border: 1px solid #f59e0b;
  color: #92400e;
}
.alert-box.err {
  background: #fff4f4;
  border: 1px solid #f87171;
  color: #9b1c1c;
}
.alert-box.ok {
  background: #ecfdf5;
  border: 1px solid #34d399;
  color: #065f46;
}
.edit-form {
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
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.field-grid label,
.full-label {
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
</style>
