<template>
  <span class="access-ip">
    <span>{{ active?.ip || masked || '—' }}</span>
    <el-button
      v-if="allowed && recordId && masked"
      type="primary"
      link
      :loading="active && !active.ip"
      :aria-label="active?.ip ? '隐藏完整 IP' : '查看完整 IP'"
      @click="emit('toggle', recordId)"
    >{{ active?.ip ? '隐藏' : '查看' }}</el-button>
  </span>
</template>
<script setup lang="ts">
import { computed } from '@vue/runtime-core'
import { can } from '@/components/Operations/workspace'
const props = defineProps<{
  masked?: string
  recordId?: number | null
  disclosure?: { id: number; ip?: string }
}>()
const emit = defineEmits<{ toggle: [id: number] }>()
const allowed = computed(() => can('business:customer:list', 'business:customer:log', 'business:customer:ip'))
const active = computed(() => allowed.value && props.disclosure?.id === props.recordId ? props.disclosure : undefined)
</script>
<style scoped>
.access-ip {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  max-width: 100%;
}
.access-ip > span {
  overflow-wrap: anywhere;
}
.access-ip .el-button {
  flex: none;
}
</style>
