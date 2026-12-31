<template>
  <el-dialog class="ops assign-dialog" v-model="open" append-to-body destroy-on-close :width="plan ? 'min(1080px, 96vw)' : 'min(930px, 96vw)'"
    :title="plan ? '分配学员' : order?.scheduleId ? '调整班级' : '分配班级'" :close-on-click-modal="false" @closed="reset">
    <dl class="summary" :class="{ individual: order && batch.length < 2 && (order.preference || order.journey?.preference) }">
      <template v-if="plan">
        <div><dt>班级名称</dt><dd>{{ plan.scheduleName }}</dd></div>
        <div><dt>开班时间</dt><dd>{{ time(plan) }}</dd></div>
        <div><dt>上课地点</dt><dd>{{ plan.location }}</dd></div>
      </template>
      <template v-else-if="order">
        <div><dt>报名课程</dt><dd>{{ order.itemName }}</dd></div>
        <div v-if="batch.length > 1"><dt>已选人数</dt><dd>{{ batch.length }} 人</dd></div>
        <div v-else><dt>学员姓名</dt><dd>{{ order.name }}</dd></div>
        <div v-if="batch.length > 1" class="names"><dt>学员名单</dt><dd>{{ batchNames }}</dd></div>
        <div v-else><dt>联系电话</dt><dd>{{ order.phone }}</dd></div>
        <div v-if="batch.length < 2 && (order.preference || order.journey?.preference)"><dt>报名时段偏好</dt><dd>{{ order.preference || order.journey?.preference }}</dd></div>
        <div v-if="order.scheduleId"><dt>原班级</dt><dd>{{ order.current?.scheduleName || order.scheduleName }}</dd></div>
        <div v-if="batch.length < 2 && order.buyerRemark" class="remark"><dt>报名备注</dt><dd>{{ order.buyerRemark }}</dd></div>
        <div v-if="order.journey?.reason" class="change-reason"><dt>本次调整原因</dt><dd>{{ order.journey.reason }}</dd></div>
      </template>
    </dl>
    <el-input v-model.trim="keyword" clearable :placeholder="plan ? '搜索课程、姓名、电话或订单号' : '搜索班级名称'"
      @keyup.enter="search" @clear="search">
      <template #append><el-button icon="Search" @click="search">查询</el-button></template>
    </el-input>
    <el-table v-if="plan" v-loading="loading" :data="orders" row-key="id" max-height="45vh"
      empty-text="暂无符合条件的待排班学员" @selection-change="select">
      <el-table-column type="selection" reserve-selection width="45" />
      <el-table-column label="学员姓名" prop="name" min-width="112" show-overflow-tooltip />
      <el-table-column label="联系电话" prop="phone" width="134" />
      <el-table-column label="报名课程" prop="itemName" min-width="184" show-overflow-tooltip />
      <el-table-column label="时间偏好" width="96"><template #default="{ row }">{{ row.preference || '—' }}</template></el-table-column>
      <el-table-column label="报名备注" min-width="130" show-overflow-tooltip>
        <template #default="{ row }">{{ row.buyerRemark || '—' }}</template>
      </el-table-column>
      <el-table-column label="支付渠道" width="104">
        <template #default="{ row }"><span :class="{ simulation: row.payMethod === 'mock' }">{{ states[row.payMethod] }}</span></template>
      </el-table-column>
      <el-table-column label="收款时间" width="166">
        <template #default="{ row }">{{ (row.payTime || row.createTime)?.slice(0, 16) }}</template>
      </el-table-column>
    </el-table>
    <el-table v-else v-loading="loading" :data="plans" row-key="id" max-height="45vh"
      empty-text="没有可分配的班级，请先在班级管理中创建班级或调整名额" @row-click="choose">
      <el-table-column label="班级" min-width="220" show-overflow-tooltip>
        <template #default="{ row }">
          <el-radio :model-value="choice?.id" :value="row.id" @change="choose(row)">{{ row.scheduleName }}</el-radio>
        </template>
      </el-table-column>
      <el-table-column label="开班时间" width="168"><template #default="{ row }">{{ time(row) }}</template></el-table-column>
      <el-table-column label="上课地点" prop="location" min-width="170" show-overflow-tooltip />
      <el-table-column label="剩余名额" width="94"><template #default="{ row }">{{ remaining(row) }}</template></el-table-column>
    </el-table>
    <el-pagination v-if="total > size" layout="total, prev, pager, next" :page-size="size" :total="total"
      v-model:current-page="page" @current-change="load" />
    <template #footer>
      <div class="assignment-actions">
        <div v-if="plan || mockSeats" class="seat-count">
          <span v-if="plan">剩余 {{ remaining(plan) }} 个名额，已选 {{ selected.length }} 人</span>
          <span v-if="mockSeats" class="simulation">含 {{ mockSeats }} 名模拟学员，占用 {{ mockSeats }} 个名额</span>
        </div>
        <el-button :disabled="saving" @click="open = false">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="loading || (plan ? !selected.length : !choice)" @click="save">
          {{ order?.scheduleId ? '确认调班' : '确认分配' }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import { list, send, states, type RecordRow } from '@/api/business'
import { listSchedules } from '@/api/course'
import type { BizCourseSchedule } from '@/types/api/course'
import { invalid } from '@/components/Operations/workspace'

const emit = defineEmits<{ saved: [] }>()
const open = ref(false), loading = ref(false), saving = ref(false)
const batch = ref<RecordRow[]>([])
const batchNames = computed(() => batch.value.map(row => row.name).join('、'))
const order = ref<RecordRow>(), plan = ref<BizCourseSchedule>()
const orders = ref<RecordRow[]>([]), plans = ref<BizCourseSchedule[]>([])
const selected = ref<RecordRow[]>([]), choice = ref<BizCourseSchedule>()
const mockSeats = computed(() => {
  const rows = plan.value ? selected.value : batch.value.length ? batch.value : order.value ? [order.value] : []
  return rows.filter(row => row.payMethod === 'mock').length
})
const keyword = ref(''), page = ref(1), total = ref(0)
const size = 10
let sequence = 0
const time = (p: BizCourseSchedule) => p.startDate + ' ' + p.startTime?.slice(0, 5)
const remaining = (p: BizCourseSchedule) => p.capacity - (p.enrolledCount || 0)
function select(rows: RecordRow[]) { selected.value = rows }
function choose(row: BizCourseSchedule) { choice.value = row }
function reset() {
  sequence++
  keyword.value = ''
  total.value = 0
  orders.value = []
  plans.value = []
  selected.value = []
  choice.value = undefined
}
function start(target: { plan: BizCourseSchedule } | { order: RecordRow } | { batch: RecordRow[] }) {
  reset()
  plan.value = 'plan' in target ? target.plan : undefined
  batch.value = 'batch' in target ? target.batch : []
  order.value = 'order' in target ? target.order : batch.value[0]
  open.value = true
  search()
}
function search() {
  page.value = 1
  load()
}
async function load() {
  const current = ++sequence
  const paging = { pageNum: page.value, pageSize: size }
  loading.value = true
  choice.value = undefined
  try {
    if (plan.value) {
      const result = await list<RecordRow>('order', {
        ...paging, type: 'course', unassigned: '1', keyword: keyword.value,
        itemId: plan.value.courseId ? String(plan.value.courseId) : undefined
      })
      if (current !== sequence) return
      orders.value = result.rows
      total.value = result.total
    } else {
      const result = await listSchedules({
        ...paging, enrollStatus: 'assignable', scheduleName: keyword.value, courseId: order.value?.courseId
      })
      if (current !== sequence) return
      plans.value = result.rows.filter(p => p.id !== order.value?.scheduleId)
      total.value = result.total
    }
  } finally {
    if (current === sequence) loading.value = false
  }
}
async function save() {
  const target = plan.value || choice.value
  const orderIds = batch.value.length ? batch.value.map(r => r.id) : order.value ? [order.value.id] : selected.value.map((r) => r.id)
  if (saving.value || !target || !orderIds.length) return
  if (orderIds.length > remaining(target)) return invalid('已选人数超过剩余名额，请减少人数')
  if (orderIds.length > 100) return invalid('每次最多分配 100 人')
  saving.value = true
  try {
    if (order.value?.scheduleId) {
      await send('order/transfer', { fromId: order.value.scheduleId, fromVersion: order.value.current?.version,
        scheduleId: target.id, version: target.version, orderId: order.value.id })
    } else await send('order/assign', { scheduleId: target.id, version: target.version, orderIds })
    ElMessage.success(order.value?.scheduleId ? '已调至' + target.scheduleName : '已分配 ' + orderIds.length + ' 人至' + target.scheduleName)
    open.value = false
    emit('saved')
  } finally {
    saving.value = false
  }
}
defineExpose({ start })
</script>

<style scoped>
:global(.assign-dialog.el-dialog) { padding: 20px 24px; border-radius: 10px; }
:global(.assign-dialog .el-dialog__title) { font-size: 18px; font-weight: 600; color: var(--ink); }
:global(.assign-dialog .el-dialog__headerbtn) { top: 8px; right: 8px; }
.summary {
  display: grid;
  grid-template-columns: 1.1fr 1fr 1.2fr;
  gap: 12px 20px;
  margin: 0 0 16px;
  padding: 14px 16px;
  background: var(--el-fill-color-light);
  border-radius: 8px;
  line-height: 22px;
  overflow-wrap: anywhere;
}
@media (min-width: 761px) {
  .summary.individual { grid-template-columns: 1.6fr 1fr 1.1fr 1fr; }
}
.summary .remark { grid-column: span 2; }
.summary dt { color: var(--muted); font-size: var(--ops-caption); }
.summary dd { margin: 4px 0 0; color: var(--ink); font-size: var(--ops-body); max-height: 90px; overflow: auto; }
.summary .change-reason { grid-column: 1/-1; padding: 10px 14px; border-radius: 6px; background: var(--el-color-warning-light-9); }
.summary .change-reason dt { color: #a2590a; }
.assignment-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.seat-count { display: flex; flex-wrap: wrap; gap: 0 12px; margin-right: auto; font-size: var(--ops-body); color: var(--muted); }
.simulation { color: #985309; font-weight: 500; }
@media (max-width: 760px) {
  .seat-count { width: 100%; line-height: 22px; }
}
.el-table :deep(.el-radio) { max-width: 100%; }
.el-table :deep(.el-radio__label) { overflow: hidden; text-overflow: ellipsis; }
@media (max-width: 640px) {
  .summary { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .summary div:first-child, .summary .names { grid-column: 1/-1; }
  .seat-count { text-align: left; }
}
.el-table { margin-top: 12px; }
.el-pagination { justify-content: flex-end; margin-top: 12px; }
</style>
