<template>
  <div class="ops-actions sale-actions">
    <el-button v-if="can(prefix + 'edit', prefix + 'query')" link type="primary" @click="emit('edit')">编辑</el-button>
    <el-button
      v-if="can(prefix + (type === 'course' ? 'edit' : 'publish'))"
      link
      type="primary"
      @click="emit('toggle')"
    >
      {{ row.status === '1' ? '下架' : '上架' }}
    </el-button>
    <el-button
      v-if="can('business:scope:' + type, 'business:order:list')"
      link
      type="primary"
      @click="router.push({ path: '/business/order', query: { type, itemId: row.id } })"
      >订单</el-button
    >
    <el-dropdown v-if="mayRegister || can(prefix + 'remove')" trigger="click">
      <el-button link aria-label="更多操作" icon="MoreFilled" />
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item v-if="mayRegister" @click="emit('manual', { type, itemId: row.id, historical: row.status === '0' })">
            线下登记
          </el-dropdown-item>
          <el-dropdown-item v-if="can(prefix + 'remove')" :disabled="type === 'product' && row.status === '1'" @click="emit('remove')">
            删除
          </el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
  </div>
</template>
<script setup lang="ts">
import { computed } from '@vue/runtime-core'
import { useRouter } from 'vue-router'
import { can } from './workspace'
const props = defineProps<{ type: 'course' | 'product'; row: { id?: number; status?: string } }>()
const prefix = 'business:' + props.type + ':'
const router = useRouter()
const mayRegister = computed(() => can('business:scope:' + props.type, 'business:order:manual')
  && (props.row.status === '1' || can('business:order:history')))
const emit = defineEmits<{
  edit: []
  toggle: []
  remove: []
  manual: [value: { type: 'course' | 'product'; itemId?: number; historical: boolean }]
}>()
</script>
<style scoped>
.ops-table td:last-child .sale-actions {
  gap: 10px;
}
</style>
