<template>
  <el-button @click="edit">报名说明</el-button>
  <el-dialog v-model="open" title="报名与排班说明" width="min(480px, 94vw)" append-to-body>
    <el-form label-position="top" @submit.prevent>
      <el-form-item label="预计首次联系时间">
        <div class="limit">付款后 <el-input-number v-model="form.contactHours" :min="1" :max="720" :precision="0" /> 小时内</div>
      </el-form-item>
      <el-form-item label="开班说明">
        <el-input v-model.trim="form.instructions" type="textarea" :rows="4" maxlength="180" show-word-limit />
      </el-form-item>
      <div class="tip">适用于所有新报名的课程，已付款的学员仍看到下单时的说明。</div>
    </el-form>
    <template #footer>
      <el-button @click="open = false">取消</el-button>
      <el-button type="primary" :loading="busy" :disabled="!form.instructions || !form.contactHours" @click="save">保存说明</el-button>
    </template>
  </el-dialog>
</template>
<script setup lang="ts">
import { ref } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import { detail, send } from '@/api/business'
const path = 'course/enrollment-policy'
const form = ref({ contactHours: 24, instructions: '', version: 0 })
const open = ref(false), busy = ref(false)
async function edit() {
  form.value = await detail<typeof form.value>(path)
  open.value = true
}
async function save() {
  if (busy.value) return
  busy.value = true
  try {
    await send(path, form.value)
    open.value = false
    ElMessage.success('报名说明已更新')
  } finally { busy.value = false }
}
</script>
<style scoped>
.limit { display: flex; align-items: center; gap: 10px }
.tip { color: var(--el-text-color-secondary); font-size: 13px; line-height: 1.7 }
</style>
