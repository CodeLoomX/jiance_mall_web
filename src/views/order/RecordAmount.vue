<template>
  <el-button type="primary" link :disabled="disabled" @click="start">补录金额</el-button>
  <EditorPanel
    v-model="open"
    title="补录实收金额"
    :value="form"
    :busy="saving"
    save-label="确认补录"
    @save="save"
  >
    <div class="ops-box">
      <h3>{{ row.itemName }}</h3>
      {{ row.name }} · {{ row.orderNo }}
    </div>
    <ReceiptFields
      v-model:amount="form.amount"
      v-model:received-at="form.receivedAt"
      :historical="!!row.historical"
      required
    />
  </EditorPanel>
</template>
<script setup lang="ts">
import { ref } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import { send, type RecordRow } from '@/api/business'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import { invalid, nowBJ } from '@/components/Operations/workspace'
import { parseReceipt } from '@/utils/receipt'
import ReceiptFields from './ReceiptFields.vue'

const props = defineProps<{ row: RecordRow; disabled: boolean }>()
const emit = defineEmits<{ saved: [] }>()
const open = ref(false)
const saving = ref(false)
const form = ref({ amount: '', receivedAt: '' })
function start() {
  form.value = { amount: '', receivedAt: '' }
  open.value = true
}
async function save() {
  if (saving.value) return
  const receipt = parseReceipt(form.value, !!props.row.historical, nowBJ(), true)
  if ('error' in receipt) return invalid(receipt.error)
  saving.value = true
  try {
    await send('order/manual/' + props.row.id + '/amount', receipt)
    open.value = false
    ElMessage.success('已补录实收金额')
    emit('saved')
  } finally {
    saving.value = false
  }
}
</script>
