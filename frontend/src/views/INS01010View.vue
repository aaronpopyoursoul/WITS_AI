<script setup lang="ts">
import { ref } from 'vue'

interface Props {
  initialPolicyNo?: string
}

const props = withDefaults(defineProps<Props>(), {
  initialPolicyNo: '',
})

const policyNo = ref(props.initialPolicyNo)
const remindReinstatement = ref(false)
const errorMessage = ref('')
</script>

<template>
  <section class="ins01010-container">
    <h2>INS01010 — 保單聯絡資料查詢與變更作業</h2>
    <input v-model="policyNo" data-testid="ins01010-policy-no-input" />
    <button type="button" data-testid="ins01010-search-btn">查詢</button>
    <div v-if="remindReinstatement" data-testid="ins01010-reinstatement-alert">
      此保單目前為停效狀態，請提醒保戶辦理復效
    </div>
    <div v-if="errorMessage" data-testid="ins01010-error-message">
      {{ errorMessage }}
    </div>
  </section>
</template>
