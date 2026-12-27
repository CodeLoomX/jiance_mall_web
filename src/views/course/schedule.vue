<template>
  <div class="ops-page">
    <Workspace
      title="开班计划"
      :columns="['班级名称', '开班时间', '上课地点', '已占 / 名额', '排班状态']"
      :widths="['', '13%', '15%', '11%', '11%']"
      action-width="323px"
      v-model:page="page"
      v-model:size="size"
      :total="total"
      :loading="loading"
      :busy="busy"
      :failed="failed"
      @load="load"
      @search="search"
      @reset="clearFilters"
    >
      <template #actions>
        <el-button v-if="can('business:order:list', 'business:scope:course')"
          @click="router.push({ path: '/trade/order', query: { type: 'course', status: 'pending_schedule' } })">待排班学员</el-button>
        <el-button v-if="mayArchive && can(permission + 'add')" @click="edit(undefined, false, true)"
          >补建历史班期</el-button
        >
        <el-button v-if="can(permission + 'add')" type="primary" icon="Plus" @click="edit()">新建班级</el-button>
      </template>
      <template #filters>
        <el-input
          v-model.trim="query.scheduleName"
          clearable
          class="schedule-search"
          placeholder="搜索班级名称"
          @clear="search"
        />
        <el-date-picker
          type="month"
          placeholder="开班月份"
          v-model="query.month"
          value-format="YYYY-MM"
          :editable="false"
          @change="search"
        />
        <el-select v-model="query.enrollStatus" clearable placeholder="全部排班状态" @change="search">
          <el-option v-for="(v, k) in states" :key="k" :label="v" :value="k" />
        </el-select>
        <el-input
          style="max-width: 156px"
          v-model.trim="query.location"
          clearable
          placeholder="上课地点"
          @clear="search"
        />
        <el-checkbox v-if="mayRoster" v-model="query.unmatchedOnly" @change="search">只看待补名单</el-checkbox>
      </template>
      <tr v-for="row in rows" :key="row.id">
        <td>
          <div class="ops-name">{{ row.scheduleName }}</div>
          <small v-if="row.courseName">原课程 · {{ row.courseName }}</small>
        </td>
        <td data-label="开班时间">
          {{ row.startDate }}<small>{{ row.startTime?.slice(0, 5) || '—' }}</small>
        </td>
        <td data-label="上课地点">{{ row.location }}</td>
        <td data-label="已占 / 名额">
          {{ row.enrolledCount || 0 }} / {{ row.capacity }}<small v-if="row.mockCount">模拟 {{ row.mockCount }}</small>
          <el-progress
            class="ops-meter"
            :percentage="Math.min(100, (100 * (row.enrolledCount || 0)) / row.capacity)"
            :show-text="false"
            :stroke-width="4"
            color="#809eca"
          />
        </td>
        <td data-label="排班状态">
          <span
            class="ops-status"
            :class="{
              live: row.enrollStatus === 'open',
              wait: incomplete(row) || row.enrollStatus === 'nearly_full'
            }"
            >{{ state(row) }}</span
          >
        </td>
        <td>
          <div class="ops-actions">
            <el-button v-if="mayAssign && !row.unavailableReason" link type="primary"
              @click="assignment?.start({ plan: row })">分配学员</el-button>
            <el-button v-if="mayRoster" link type="primary" @click="roster(row.id!)">名单</el-button>
            <el-button v-if="editable && (!isArchived(row) || mayArchive)" link type="primary" @click="edit(row)">{{
              incomplete(row) ? '补全时间' : '编辑'
            }}</el-button>
            <el-button
              v-if="can('business:order:list', 'business:scope:course')"
              link
              type="primary"
              @click="router.push({ path: '/trade/order', query: { scheduleId: row.id } })"
              >订单</el-button
            >
            <el-button
              v-if="can(permission + 'remove') && (!isArchived(row) || mayArchive)"
              link
              type="danger"
              @click="drop(row)"
              >删除</el-button
            >
            <el-dropdown v-if="canRegister(row) || can(permission + 'add', permission + 'query')" trigger="click">
              <el-button link aria-label="更多操作" icon="MoreFilled" />
              <template #dropdown
                ><el-dropdown-menu>
                  <el-dropdown-item v-if="can(permission + 'add', permission + 'query')" @click="edit(row, true)"
                    >复制班级</el-dropdown-item
                  >
                  <el-dropdown-item v-if="canRegister(row)" @click="register(row)">补录原名单</el-dropdown-item>
                </el-dropdown-menu></template
              >
            </el-dropdown>
          </div>
        </td>
      </tr>
    </Workspace>
    <AssignStudents ref="assignment" @saved="refreshOrders" />
    <ManualOrder ref="manual" @saved="refreshOrders" />
    <el-drawer
      v-model="rosterOpen"
      :title="rosterTitle"
      class="ops ops-panel"
      append-to-body
      size="min(100vw,820px)"
      destroy-on-close
    >
      <div class="ops-between roster-head">
        <div>
          已登记 {{ registered }} 人
          <span v-if="unmatched > 0" class="ops-warn"> · 还有 {{ unmatched }} 人待补录</span>
          <span v-if="students.length > registered"> · 模拟 {{ students.length - registered }} 人</span>
        </div>
        <div class="ops-actions">
          <el-button
            v-if="unmatched && rosterPlan && canRegister(rosterPlan)"
            type="primary"
            @click="register(rosterPlan, true)"
            >补全名单</el-button
          >
          <el-button
            v-if="can(permission + 'export')"
            :disabled="!students.length"
            icon="Download"
            @click="exportRoster"
            >导出名单</el-button
          >
        </div>
      </div>
      <table v-if="students.length" class="roster">
        <thead>
          <tr>
            <th>学员 / 课程</th>
            <th>联系电话</th>
            <th>订单号 / 收款信息</th>
            <th>渠道</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in students" :key="row.orderId">
            <td class="student">
              {{ row.studentName }}
              <small>{{ row.itemName }}</small>
              <small>{{ row.memberId ? '客户 #' + row.memberId : '访客' }}</small>
            </td>
            <td class="student-phone">{{ row.studentPhone }}</td>
            <td class="receipt">
              <el-button v-if="mayOpenOrder" link type="primary" class="order-link" @click="openOrder(row)">{{
                row.orderNo
              }}</el-button>
              <span v-else>{{ row.orderNo }}</span>
              <small v-if="row.payStatus === 'unrecorded'">{{ methods.unrecorded }}</small>
              <small v-else-if="row.payTime">{{ row.payTime.slice(0, 16) }}</small>
            </td>
            <td>{{ methods[row.payMethod] }}</td>
            <td>{{ labels[row.orderStatus] }}</td>
          </tr>
        </tbody>
      </table>
      <div v-else class="ops-empty">暂未分配学员</div>
    </el-drawer>
    <EditorPanel
      v-model="open"
      :value="form"
      :busy="busy"
      :title="
        form.historical
          ? form.id
            ? '编辑历史班期'
            : '补建历史班期'
          : form.id
            ? '编辑班级'
            : copying
              ? '复制班级'
              : '新建班级'
      "
      @save="submit"
    >
      <el-form-item v-if="form.historical" label="原课程" required>
        <el-select v-model="form.courseId" placeholder="请选择课程" filterable :disabled="!!form.id">
          <el-option
            v-for="c in courses"
            :key="c.id"
            :label="c.name + (c.status === '0' ? '（已下架）' : '')"
            :value="c.id!"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="班级名称" required
        ><el-input v-model="form.scheduleName" clearable maxlength="100"
      /></el-form-item>
      <div class="ops-grid">
        <el-form-item required label="开班日期">
          <el-date-picker
            v-model="form.startDate"
            :editable="false"
            :disabled-date="form.historical ? futureDay : pastDay"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="选择日期"
          />
        </el-form-item>
        <el-form-item :required="!form.historical || form.startDate === nowBJ().slice(0, 10)" label="开班时刻">
          <el-time-picker
            v-model="form.startTime"
            :default-value="new Date(2000, 0, 1, 9)"
            :editable="false"
            format="HH:mm"
            value-format="HH:mm:ss"
            placeholder="选择时间"
          />
        </el-form-item>
      </div>
      <el-form-item label="上课地点" required
        ><el-input v-model="form.location" maxlength="150" clearable
      /></el-form-item>
      <div class="ops-grid">
        <el-form-item
          :label="
            (form.historical ? '原班期名额' : '计划名额') +
            (form.enrolledCount ? '（已占 ' + form.enrolledCount + ' 人）' : '')
          "
          required
        >
          <el-input-number
            v-model="form.capacity"
            :min="Math.max(1, form.enrolledCount || 0)"
            :precision="0"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item v-if="!form.historical" label="允许分配学员">
          <el-radio-group v-model="form.enrollmentOpen">
            <el-radio :value="false">关闭</el-radio>
            <el-radio :value="true">允许</el-radio>
          </el-radio-group>
        </el-form-item>
      </div>
    </EditorPanel>
  </div>
</template>
<script setup lang="ts" name="Schedule">
import { ref, watch, onDeactivated } from '@vue/runtime-core'
import { download } from '@/utils/request'
import { states as methods } from '@/api/business'
import {
  listSchedules,
  listScheduleStudents,
  listCourseOptions,
  getSchedule,
  addSchedule,
  updateSchedule,
  scheduleConflicts,
  delSchedule
} from '@/api/course'
import type { BizCourse, BizCourseSchedule, ScheduleQueryParams, ScheduleStudentVO } from '@/types/api/course'
import AssignStudents from '../order/AssignStudents.vue'
import ManualOrder from '../order/ManualOrder.vue'
import Workspace from '@/components/Operations/Workspace.vue'
import EditorPanel from '@/components/Operations/EditorPanel.vue'

import { can, confirmAction, invalid, useWorkspace, nowBJ, pastDay } from '@/components/Operations/workspace'
const students = ref<ScheduleStudentVO[]>([])
const rosterOpen = ref(false)
const rosterTitle = ref('')
type PlanRef = Pick<BizCourseSchedule, 'id' | 'courseId' | 'enrollStatus' | 'unavailableReason'>
const rosterPlan = ref<PlanRef>()
const rosterId = ref(0),
  registered = ref(0),
  unmatched = ref(0)
const exportRoster = () =>
  download('/admin/course/schedule/' + rosterId.value + '/students/export', {}, '学员名单.xlsx', { timeout: 120000 })
onDeactivated(() => {
  rosterOpen.value = false
})
const labels: Record<string, string> = {
  pending_confirm: '待确认',
  scheduled: '已排班',
  completed: '已完成',
  refunding: '退款审核中'
}
async function roster(id: number) {
  const current = beginEdit()
  const result = await listScheduleStudents(id)
  if (!current()) return
  students.value = result.data || []
  const { courseId, enrollStatus, unavailableReason } = result
  rosterPlan.value = { id, courseId, enrollStatus, unavailableReason }
  rosterId.value = id
  registered.value = result.registered
  unmatched.value = result.unmatched
  rosterTitle.value = result.scheduleName + ' · 学员名单'
  rosterOpen.value = true
}
const manual = ref<InstanceType<typeof ManualOrder>>()
const permission = 'business:course:schedule:'
const editable = can(permission + 'edit', permission + 'query')
const mayArchive = can('business:order:history', 'business:scope:course')
const assignment = ref<InstanceType<typeof AssignStudents>>()
const mayAssign = can('business:order:handle', 'business:order:list', 'business:scope:course')
const mayRoster = can(permission + 'students', 'business:scope:course')
const mayOpenOrder = can('business:order:list', 'business:order:query')
const isArchived = (row: PlanRef) => row.enrollStatus === 'archived'
function canRegister(row: PlanRef) {
  return !!row.courseId && can('business:scope:course', 'business:order:manual') && (!isArchived(row) || mayArchive)
}
function register(row: PlanRef, originalOnly = false) {
  const historical = mayArchive && (isArchived(row) || row.unavailableReason === '已开班')
  manual.value?.start(undefined, {
    type: 'course', itemId: row.courseId, scheduleId: row.id,
    originalOnly: originalOnly || !historical, historical
  })
}
async function refreshOrders() {
  await load()
  if (rosterOpen.value) await roster(rosterId.value)
}
const router = useRouter()
function openOrder(row: ScheduleStudentVO) {
  router.push({ path: '/trade/order', query: { id: row.orderId, scheduleId: rosterId.value } })
}
const states: Record<string, string> = {
  open: '可分配',
  nearly_full: '即将满班',
  full: '已满班',
  unconfirmed: '时间待补全',
  paused: '已关闭',
  started: '已开班',
  archived: '历史班期'
}
const courses = ref<BizCourse[]>([])
const {
  query,
  open,
  beginEdit,
  rows,
  page,
  size,
  total,
  loading,
  busy,
  failed,
  load,
  search,
  reset: clearFilters,
  run,
  remove
} = useWorkspace(listSchedules, (): ScheduleQueryParams => ({}))
const route = useRoute()
function openRosterLink() {
  const id = Number(route.query.rosterId)
  if (mayRoster && Number.isSafeInteger(id) && id > 0) roster(id)
}
openRosterLink()
watch(
  () => route.fullPath,
  () => {
    if (route.path === '/business/schedule') {
      beginEdit()
      rosterOpen.value = false
      query.value = {}
      search()
      openRosterLink()
    }
  }
)
const incomplete = (row: BizCourseSchedule) => !isArchived(row) && !row.startTime
function futureDay(day: Date) {
  const [y, m, d] = nowBJ().slice(0, 10).split('-').map(Number)
  return day > new Date(y, m - 1, d)
}
function state(row: BizCourseSchedule) {
  return row.unavailableReason || states[row.enrollStatus || ''] || '待确认'
}
const copying = ref(false)
const blank = (): BizCourseSchedule => ({
  scheduleName: '',
  startDate: '',
  location: '',
  capacity: 20,
  enrollmentOpen: true
})
type PlanForm = Omit<BizCourseSchedule, 'capacity'> & { capacity?: number }
const form = ref<PlanForm>(blank())
async function edit(row?: BizCourseSchedule, copy = false, historical = false) {
  const current = beginEdit()
  const f = row ? (await getSchedule(row.id!)).data : undefined
  if (historical || (f && !copy && isArchived(f))) courses.value = (await listCourseOptions()).data || []
  if (!current() || (row && !f)) return
  copying.value = copy
  if (f) {
    form.value = copy
      ? { ...blank(), location: f.location, capacity: f.capacity }
      : { ...f, historical: isArchived(f) }
  } else form.value = { ...blank(), historical, enrollmentOpen: !historical }
  if (historical) form.value.capacity = undefined
  open.value = true
}
async function submit() {
  const f = { ...form.value, location: form.value.location.trim() }
  if (f.historical && !f.courseId) return invalid('请选择课程')
  if (!f.scheduleName.trim()) return invalid('请填写班级名称')
  if (!f.startDate) return invalid('请选择开班日期')
  const start = f.startDate + ' ' + (f.startTime || '23:59:59')
  if (f.historical) {
    if (start > nowBJ() || (!f.startTime && f.startDate === nowBJ().slice(0, 10)))
      return invalid('请选择已经开班的日期，今天开班需填写实际时刻')
  } else {
    if (!f.startTime) return invalid('请选择开班时刻')
    if (!f.id && start <= nowBJ()) return invalid('请选择未来的开班时间')
  }
  if (!f.location) return invalid('请填写上课地点')
  if (!f.capacity) return invalid('请填写班期名额')
  if (f.capacity < (f.enrolledCount || 0)) return invalid('名额不能低于已占人数')
  return run(async () => {
    const others = (await scheduleConflicts({ id: f.id, date: f.startDate, location: f.location })).data || []
    if (
      others.length &&
      !(await confirmAction('当天该地点已有班期“' + others.join('、') + '”，确认时间不冲突吗？', '继续保存'))
    )
      return false
    const { id, version, courseId, scheduleName, startDate, startTime, enrollmentOpen, location } = f
    await (id ? updateSchedule : addSchedule)({
      id,
      version,
      courseId,
      scheduleName,
      historical: !!f.historical,
      startDate,
      startTime,
      enrollmentOpen,
      location,
      capacity: f.capacity!
    })
    if (f.historical && !id) {
      query.value = { courseId, enrollStatus: 'archived', scheduleName: scheduleName.trim() }
      page.value = 1
    }
    open.value = false
  })
}
function drop(row: BizCourseSchedule) {
  if (row.enrolledCount) return invalid('班级已有学员，可关闭分配')
  return remove(row.scheduleName, () => delSchedule(row.id!))
}
</script>
<style scoped>
.roster {
  width: 100%;
  table-layout: fixed;
  text-align: left;
  border-collapse: collapse;
  overflow-wrap: anywhere;
}
.roster th {
  background: var(--el-fill-color-light);
  font-weight: 500;
  color: var(--muted);
}
.roster th,
.roster td {
  padding: 10px;
  border-bottom: 1px solid var(--rule);
}
.roster th:first-child {
  width: 15%;
}
.roster th:nth-child(2) {
  width: 18%;
}
.roster th:nth-child(3) {
  width: 42%;
}
.roster small {
  display: block;
  font-size: 13px;
  color: var(--muted);
}
.roster .order-link {
  text-align: left;
  white-space: normal;
  word-break: break-all;
  max-width: 100%;
  line-height: 1.5;
  padding: 0;
}
@media (max-width: 740px) {
  .roster,
  .roster tbody {
    display: block;
  }
  .roster thead {
    display: none;
  }
  .roster tr {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: baseline;
    gap: 4px 12px;
    border-top: 1px solid var(--rule);
    padding: 14px 0;
  }
  .roster td {
    padding: 0;
    border: none;
  }
  .roster .student {
    font-weight: 600;
  }
  .student small {
    display: inline;
    font-weight: 400;
    margin-left: 5px;
  }
  .roster .receipt {
    grid-column: 1 / -1;
    grid-row: 3;
    min-width: 0;
    font-size: 13px;
  }
  .roster .order-link {
    font-size: 13px;
  }
  .student-phone,
  .roster td:last-child {
    text-align: right;
  }
}
.roster-head {
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}
</style>
