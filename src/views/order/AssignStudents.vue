<template>
  <el-dialog v-model="open" append-to-body destroy-on-close width="min(900px, 94vw)"
    :title="plan ? '分配学员' : '分配班级'" :close-on-click-modal="false" @closed="reset">
    <div class="summary">
      <template v-if="plan">
        <strong>{{ plan.scheduleName }}</strong> · {{ time(plan) }} · {{ plan.location }}
        <div>剩余 {{ remaining(plan) }} 个名额 · 已选 {{ selected.length }} 人</div>
      </template>
      <template v-else-if="order">
        <strong>{{ order.name }} · {{ order.itemName }}</strong> · {{ order.phone }}
        <div v-if="order.buyerRemark">备注　{{ order.buyerRemark }}</div>
      </template>
    </div>
    <el-input v-model.trim="keyword" clearable :placeholder="plan ? '搜索课程、姓名、电话或订单号' : '搜索班级名称'"
      @keyup.enter="search" @clear="search">
      <template #append><el-button icon="Search" @click="search">查询</el-button></template>
    </el-input>
    <el-table v-if="plan" v-loading="loading" :data="orders" row-key="id" max-height="45vh"
      empty-text="暂无符合条件的待排班学员" @selection-change="select">
      <el-table-column type="selection" reserve-selection width="45" />
      <el-table-column label="学员" min-width="133">
        <template #default="{ row }">{{ row.name }}<small>{{ row.phone }}</small></template>
      </el-table-column>
      <el-table-column label="已购课程" prop="itemName" min-width="170" />
      <el-table-column label="时间偏好 / 备注" prop="buyerRemark" min-width="175" />
      <el-table-column label="收款 / 登记时间" width="166">
        <template #default="{ row }">
          {{ (row.payTime || row.createTime)?.slice(0, 16) }}
          <small>{{ row.payStatus === 'unrecorded' ? '登记 · ' + states.unrecorded : states[row.payMethod] }}</small>
        </template>
      </el-table-column>
    </el-table>
    <el-table v-else v-loading="loading" :data="plans" row-key="id" max-height="45vh"
      empty-text="没有可分配的班级，请先在开班计划中创建班级或调整名额" @row-click="choose">
      <el-table-column label="班级" min-width="190">
        <template #default="{ row }">
          <el-radio :model-value="choice?.id" :value="row.id" @change="choose(row)">{{ row.scheduleName }}</el-radio>
        </template>
      </el-table-column>
      <el-table-column label="开班时间" width="168"><template #default="{ row }">{{ time(row) }}</template></el-table-column>
      <el-table-column label="上课地点" prop="location" min-width="158" />
      <el-table-column label="剩余名额" width="94"><template #default="{ row }">{{ remaining(row) }}</template></el-table-column>
    </el-table>
    <el-pagination v-if="total > size" layout="total, prev, pager, next" :page-size="size" :total="total"
      v-model:current-page="page" @current-change="load" />
    <template #footer>
      <el-button :disabled="saving" @click="open = false">取消</el-button>
      <el-button type="primary" :loading="saving" :disabled="loading || (plan ? !selected.length : !choice)" @click="save">
        确认分配
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import { list, send, states, type RecordRow } from '@/api/business'
import { listSchedules } from '@/api/course'
import type { BizCourseSchedule } from '@/types/api/course'
import { invalid } from '@/components/Operations/workspace'

const emit = defineEmits<{ saved: [] }>()
const open = ref(false), loading = ref(false), saving = ref(false)
const order = ref<RecordRow>(), plan = ref<BizCourseSchedule>()
const orders = ref<RecordRow[]>([]), plans = ref<BizCourseSchedule[]>([])
const selected = ref<RecordRow[]>([]), choice = ref<BizCourseSchedule>()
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
function start(target: { plan: BizCourseSchedule } | { order: RecordRow }) {
  reset()
  plan.value = 'plan' in target ? target.plan : undefined
  order.value = 'order' in target ? target.order : undefined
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
      plans.value = result.rows
      total.value = result.total
    }
  } finally {
    if (current === sequence) loading.value = false
  }
}
async function save() {
  const target = plan.value || choice.value
  const orderIds = order.value ? [order.value.id] : selected.value.map((r) => r.id)
  if (saving.value || !target || !orderIds.length) return
  if (orderIds.length > remaining(target)) return invalid('已选人数超过剩余名额，请减少人数')
  if (orderIds.length > 100) return invalid('每次最多分配 100 人')
  saving.value = true
  try {
    await send('order/assign', { scheduleId: target.id, version: target.version, orderIds })
    ElMessage.success('已分配 ' + orderIds.length + ' 人至' + target.scheduleName)
    open.value = false
    emit('saved')
  } finally {
    saving.value = false
  }
}
defineExpose({ start })
</script>

<style scoped>
.summary {
  margin-bottom: 16px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
small { display: block; color: var(--el-text-color-secondary); }
.el-table { margin-top: 12px; }
.el-pagination { justify-content: flex-end; margin-top: 12px; }
</style>
