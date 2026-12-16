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
      @click="router.push({ path: '/trade/order', query: { type, itemId: row.id } })"
      >订单</el-button
    >
    <el-button
      v-if="can(prefix + 'remove')"
      link
      type="danger"
      :disabled="type === 'product' && row.status === '1'"
      :title="type === 'product' && row.status === '1' ? '请先下架商品' : undefined"
      @click="emit('remove')"
      >删除</el-button
    >
    <el-dropdown
      v-if="
        can('business:scope:' + type, 'business:order:manual') && (row.status === '1' || can('business:order:history'))
      "
      trigger="click"
    >
      <el-button link aria-label="更多操作" icon="MoreFilled" />
      <template #dropdown
        ><el-dropdown-menu>
          <el-dropdown-item @click="emit('manual', { type, itemId: row.id, historical: row.status === '0' })"
            >补录</el-dropdown-item
          >
        </el-dropdown-menu></template
      >
    </el-dropdown>
  </div>
</template>
<script setup lang="ts">
import { useRouter } from 'vue-router'
import { can } from './workspace'
const props = defineProps<{ type: 'course' | 'product'; row: { id?: number; status?: string } }>()
const prefix = 'business:' + props.type + ':'
const router = useRouter()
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
