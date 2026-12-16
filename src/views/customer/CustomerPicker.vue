<template>
  <div class="picker">
    <el-select
      v-model="selection"
      value-key="id"
      filterable
      remote
      clearable
      :remote-method="find"
      :loading="loading"
      placeholder="搜索姓名、电话、单位或 ID"
      no-data-text="没有匹配的客户"
      @visible-change="onVisible"
    >
      <el-option v-for="u in options" :key="u.id" :value="u" :label="customerLabel(u)" />
    </el-select>
    <el-button v-if="!existingOnly && !wechat && can('business:customer:add')" @click="editor?.start()"
      >新建客户</el-button
    >
    <CustomerEditor ref="editor" @saved="created" />
  </div>
</template>
<script setup lang="ts">
import { onDeactivated, ref, computed } from '@vue/runtime-core'
import { can } from '@/components/Operations/workspace'
import { list, customerLabel, type Member } from '@/api/business'
import CustomerEditor from './CustomerEditor.vue'
const props = defineProps<{ wechat?: boolean; name?: string; existingOnly?: boolean }>()
const selection = defineModel<Member | undefined>()
const editor = ref<InstanceType<typeof CustomerEditor>>()
const loading = ref(false),
  results = ref<Member[]>([])
const options = computed(() =>
  selection.value && !results.value.some((r) => r.id === selection.value?.id)
    ? [selection.value, ...results.value]
    : results.value
)
let seq = 0
function onVisible(visible: boolean) {
  if (visible) find(props.name || '')
}
async function find(keyword: string) {
  const n = ++seq
  loading.value = true
  try {
    const res = await list<Member>('customer', {
      keyword: keyword.trim(),
      status: '1',
      source: props.wechat ? 'wechat' : undefined,
      pageNum: 1,
      pageSize: 20
    })
    if (n === seq) results.value = res.rows
  } finally {
    if (n === seq) loading.value = false
  }
}
function created(member?: Member) {
  if (member) selection.value = member
}
onDeactivated(() => {
  ++seq
  loading.value = false
  results.value = []
})
</script>
<style scoped>
.picker {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 10px;
}
.picker .el-select {
  flex: 1;
  min-width: 0;
}
</style>
