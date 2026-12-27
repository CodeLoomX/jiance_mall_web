<template>
  <div v-loading="loading" class="history">
    <div v-if="error" class="ops-empty">加载失败 <el-button @click="load">重试</el-button></div>
    <template v-else>
      <template v-if="kind === 'events'">
        <div v-for="row in events" :key="row.id" class="line">
          <div>
            {{ row.action }} · {{ row.actor }}<small v-if="row.detail">{{ row.detail }}</small>
          </div>
          <small>{{ row.createTime }}</small>
        </div>
      </template>
      <template v-else>
        <div v-for="row in records" :key="row.id" class="line">
          <div>
            <el-button v-if="mayOpen" link type="primary" @click="visit(row)">{{ row.itemName }}</el-button>
            <span v-else>{{ row.itemName }}</span>
            <small v-if="row.orderNo">{{ row.scheduleName }} {{ row.orderNo }}</small>
            <small v-else-if="row.visitDate">预约 {{ row.receptionTime || row.visitDate }}</small>
            <small>{{ row.orderNo && !row.payTime ? '登记于 ' : '' }}{{ row.payTime || row.createTime }}</small>
          </div>
          <div class="right">
            <template v-if="row.orderNo">
              {{ orderAmount(row) }}
              <small
                >{{ states[row.payMethod] }} ·
                {{ states[canFulfill(row) ? row.orderStatus : row.payStatus] }}</small
              >
            </template>
            <template v-else>{{ recordStatus(row) }}</template>
          </div>
        </div>
      </template>
      <el-empty v-if="!total && !loading" :image-size="50" description="暂无记录" />
      <div v-if="total" class="ops-pages">
        <span>共 {{ total }} 条</span>
        <el-pagination
          v-if="total > size"
          v-model:current-page="page"
          :page-size="size"
          :total="total"
          layout="prev,pager,next"
          :pager-count="5"
          small
          @current-change="load"
        />
      </div>
    </template>
  </div>
</template>
<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from '@vue/runtime-core'
import { useRouter } from 'vue-router'
import request from '@/utils/request'
import { can } from '@/components/Operations/workspace'
import { recordStatus, states, orderAmount, type EventRow, type RecordRow } from '@/api/business'
import { canFulfill } from '@/utils/receipt'
import type { TableDataInfo } from '@/types/api/common'
const props = defineProps<{ memberId: number; kind: string; revision: number }>()
const router = useRouter()
const mayOpen = can('business:order:list', 'business:order:query')
const page = ref(1),
  total = ref(0),
  size = 10
const records = ref<RecordRow[]>([]),
  events = ref<EventRow[]>([])
const loading = ref(false),
  error = ref(false)
let seq = 0
async function load() {
  const n = ++seq
  loading.value = true
  error.value = false
  try {
    const result: TableDataInfo<RecordRow | EventRow> = await request({
      url: '/admin/customer/' + props.memberId + '/' + props.kind,
      params: { pageNum: page.value, pageSize: size }
    })
    if (seq !== n) return
    if (props.kind === 'events') events.value = result.rows as EventRow[]
    else records.value = result.rows as RecordRow[]
    total.value = Number(result.total)
  } catch {
    if (seq === n) error.value = true
  } finally {
    if (seq === n) loading.value = false
  }
}
function visit(row: RecordRow) {
  router.push({
    path: '/trade/order',
    query: { section: row.orderNo ? 'order' : 'inquiry', id: String(row.id), memberId: String(props.memberId) }
  })
}
watch(
  () => [props.memberId, props.kind, props.revision],
  () => {
    page.value = 1
    records.value = []
    events.value = []
    total.value = 0
    load()
  },
  { immediate: true }
)
onBeforeUnmount(() => {
  seq++
})
</script>
<style scoped>
.history {
  min-height: 120px;
}
.line {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--rule);
  overflow-wrap: anywhere;
}
.line > div {
  min-width: 0;
}
.line .el-button {
  white-space: normal;
  height: auto;
  text-align: left;
}
.line small {
  color: var(--muted);
  display: block;
  font-size: 13px;
  margin-top: 3px;
}
.right {
  text-align: right;
  flex-shrink: 0;
  max-width: 42%;
}
.ops-pages {
  padding-inline: 0;
}
</style>
