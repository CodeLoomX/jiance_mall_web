<template>
  <el-drawer
    class="ops-panel ops"
    v-model="open"
    :title="title"
    append-to-body
    destroy-on-close
    :size="'min(100vw, ' + (width || 610) + 'px)'"
    :before-close="dismiss"
    :show-close="!busy"
  >
    <el-form label-position="top" :disabled="busy" @submit.prevent><slot /></el-form>
    <template #footer>
      <div class="ops-actions">
        <el-button :disabled="busy" @click="dismiss()">取消</el-button>
        <slot name="footer" />
        <el-button type="primary" :loading="busy" @click="emit('save')">{{ saveLabel || '保存' }}</el-button>
      </div>
    </template>
  </el-drawer>
</template>
<script setup lang="ts">
import { watch } from '@vue/runtime-core'
import { protectChanges } from './workspace'
const props = defineProps<{ title: string; busy: boolean; value: unknown; width?: number; saveLabel?: string }>()
const open = defineModel<boolean>({ required: true })
const emit = defineEmits(['save'])
let original = ''
watch(open, (show) => {
  if (show) original = JSON.stringify(props.value)
})
const leave = protectChanges(() => open.value && original !== JSON.stringify(props.value))
async function dismiss(done?: () => void) {
  if (props.busy || !(await leave())) return
  if (done) done()
  else open.value = false
}
</script>
