<template>
  <div v-loading="loading" class="history">
    <div v-if="error" class="ops-empty">加载失败 <el-button @click="load">重试</el-button></div>
    <template v-else>
      <el-table v-if="kind === 'events' && events.length" :data="events" row-key="id">
        <el-table-column label="操作" prop="action" min-width="120" show-overflow-tooltip />
        <el-table-column label="经办人" prop="actor" width="120" show-overflow-tooltip />
        <el-table-column label="处理内容" prop="detail" min-width="250" />
        <el-table-column label="处理时间" prop="createTime" width="184" />
      </el-table>
      <el-table v-else-if="records.length" :key="kind" :data="records" row-key="id">
        <el-table-column label="项目名称" min-width="155" show-overflow-tooltip>
          <template #default="{ row }">
            <button v-if="mayOpen" class="item-link" @click="visit(row)">{{ row.itemName }}</button>
            <span v-else>{{ row.itemName }}</span>
          </template>
        </el-table-column>
        <template v-if="kind === 'orders'">
          <el-table-column label="班级名称" min-width="138" show-overflow-tooltip>
            <template #default="{ row }">{{ row.scheduleName || '—' }}</template>
          </el-table-column>
          <el-table-column label="金额" width="100" show-overflow-tooltip>
            <template #default="{ row }">{{ orderAmount(row) }}</template>
          </el-table-column>
          <el-table-column label="支付渠道" width="94">
            <template #default="{ row }">{{ states[row.payMethod] }}</template>
          </el-table-column>
          <el-table-column label="订单状态" width="104">
            <template #default="{ row }">{{ states[canFulfill(row) ? row.orderStatus : row.payStatus] }}</template>
          </el-table-column>
          <el-table-column label="订单编号" prop="orderNo" min-width="142" show-overflow-tooltip />
        </template>
        <template v-else>
          <el-table-column label="接待时间" width="184">
            <template #default="{ row }">{{ row.receptionTime || row.visitDate || '—' }}</template>
          </el-table-column>
          <el-table-column label="状态" width="105">
            <template #default="{ row }">{{ recordStatus(row) }}</template>
          </el-table-column>
        </template>
        <el-table-column :label="kind === 'orders' ? '订单时间' : '申请时间'" width="168">
          <template #default="{ row }">{{ (row.payTime || row.createTime)?.slice(0, 16) }}</template>
        </el-table-column>
      </el-table>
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
    path: row.orderNo ? '/business/order' : row.kind === 'visit' ? '/trade/visit' : '/trade/inquiry',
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
.item-link {
  background: none;
  padding: 0;
  border: 0;
  color: var(--el-color-primary);
  cursor: pointer;
  font: inherit;
  text-align: left;
  white-space: nowrap;
}
.item-link:hover { text-decoration: underline; }
.ops-pages {
  padding-inline: 0;
}
</style>
