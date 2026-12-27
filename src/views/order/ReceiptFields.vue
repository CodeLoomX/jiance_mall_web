<template>
  <div class="ops-grid">
    <el-form-item label="实收金额（元）" :required="required">
      <el-input
        v-model.trim="amount"
        inputmode="decimal"
        maxlength="11"
        :placeholder="required ? '填写实际收款金额' : '选填，可稍后补录'"
      >
        <template #prefix>¥</template>
      </el-input>
      <span v-if="price" class="ops-muted">标价 {{ price }}</span>
    </el-form-item>
    <el-form-item label="收款时间" :required="historical && (required || !!amount)">
      <el-date-picker
        v-model="receivedAt"
        type="datetime"
        :editable="false"
        value-format="YYYY-MM-DD HH:mm:ss"
        :disabled="!required && !amount"
        :placeholder="!required && !amount ? '填写金额后可选' : historical ? '选择原收款时间' : '默认当前时间'"
        :disabled-date="futureDay"
      />
    </el-form-item>
  </div>
  <p v-if="!required && !amount" class="ops-muted receipt-tip">
    金额留空时，订单标为“金额未登记”，暂不计入实收。可在订单详情补录。
  </p>
</template>
<script setup lang="ts">
import { watch } from '@vue/runtime-core'
import { nowBJ } from '@/components/Operations/workspace'

defineProps<{ historical: boolean; required?: boolean; price?: string }>()
const amount = defineModel<string>('amount', { required: true })
const receivedAt = defineModel<string>('receivedAt', { required: true })
watch(amount, (value) => {
  if (!value) receivedAt.value = ''
})
function futureDay(day: Date) {
  const [y, m, d] = nowBJ().slice(0, 10).split('-').map(Number)
  return day > new Date(y, m - 1, d)
}
</script>
<style scoped>
.receipt-tip {
  margin: -6px 0 18px;
}
</style>
