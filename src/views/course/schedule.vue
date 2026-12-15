<template>
  <div class="ops-page">
    <Workspace
      title="开班计划"
      :columns="['班期 / 课程', '开班时间', '上课地点', '已占 / 名额', '报名状态']"
      :widths="['', '17%', '17%', '13%', '15%']"
      action-width="239px"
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
        <el-button v-if="can(permission + 'add')" type="primary" icon="Plus" @click="edit()">新增班期</el-button>
      </template>
      <template #filters>
        <el-input
          v-model.trim="query.scheduleName"
          clearable
          class="schedule-search"
          placeholder="搜索班期或课程"
          @clear="search"
        />
        <el-select
          class="ops-wide"
          v-model="query.courseId"
          clearable
          filterable
          placeholder="全部课程"
          @change="search"
        >
          <el-option v-for="r in courses" :key="r.id" :label="r.name" :value="r.id!" />
        </el-select>
        <el-date-picker
          type="month"
          placeholder="开班月份"
          v-model="query.month"
          value-format="YYYY-MM"
          :editable="false"
          @change="search"
        />
        <el-select v-model="query.enrollStatus" clearable placeholder="全部报名状态" @change="search">
          <el-option v-for="(v, k) in states" :key="k" :label="v" :value="k" />
        </el-select>
        <el-input
          style="max-width: 156px"
          v-model.trim="query.location"
          clearable
          placeholder="上课地点"
          @clear="search"
        />
      </template>
      <tr v-for="row in rows" :key="row.id">
        <td>
          <div class="ops-name">{{ row.scheduleName }}</div>
          <small>{{ row.courseName }}</small>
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
        <td data-label="报名状态">
          <span
            class="ops-status"
            :class="{
              live: row.enrollStatus === 'open',
              wait: incomplete(row) || row.enrollStatus === 'nearly_full'
            }"
            >{{ state(row) }}</span
          >
          <small v-if="row.deadline && row.enrollmentOpen && !row.unavailableReason"
            >{{ row.deadline.slice(5, 16) }} 截止</small
          >
        </td>
        <td>
          <div class="ops-actions">
            <el-button v-if="can(permission + 'students')" link type="primary" @click="roster(row)">名单</el-button>
            <el-button v-if="editable" link type="primary" @click="edit(row)">{{
              incomplete(row) ? '补全时间' : '编辑'
            }}</el-button>
            <el-button v-if="can(permission + 'add', permission + 'query')" link @click="edit(row, true)"
              >复制</el-button
            >
            <el-dropdown v-if="can(permission + 'remove')" trigger="click">
              <el-button link aria-label="更多操作" icon="MoreFilled" />
              <template #dropdown
                ><el-dropdown-menu>
                  <el-dropdown-item v-if="can(permission + 'remove')" @click="drop(row)">删除</el-dropdown-item>
                </el-dropdown-menu></template
              >
            </el-dropdown>
          </div>
        </td>
      </tr>
    </Workspace>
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
          已登记 {{ students.length }} 人<span v-if="unmatched > 0" class="ops-warn">
            · 还有 {{ unmatched }} 人待补录</span
          >
        </div>
        <el-button v-if="can(permission + 'export')" :disabled="!students.length" icon="Download" @click="exportRoster"
          >导出名单</el-button
        >
      </div>
      <el-table :data="students" empty-text="暂无报名记录">
        <el-table-column prop="studentName" label="学员" width="106" />
        <el-table-column label="联系电话" prop="studentPhone" width="132" />
        <el-table-column label="订单号" prop="orderNo" min-width="220" />
        <el-table-column label="渠道" width="100"
          ><template #default="{ row }">{{ methods[row.payMethod] }}</template></el-table-column
        >
        <el-table-column label="状态" width="98"
          ><template #default="{ row }">{{ labels[row.orderStatus] }}</template></el-table-column
        >
      </el-table>
    </el-drawer>
    <EditorPanel
      v-model="open"
      :value="form"
      :busy="busy"
      :title="form.id ? '编辑班期' : copying ? '复制班期' : '新增班期'"
      @save="submit"
    >
      <el-form-item label="认证课程" required>
        <el-select v-model="form.courseId" placeholder="请选择课程" filterable :disabled="!!form.enrolledCount">
          <el-option
            v-for="c in courses"
            :key="c.id"
            :label="c.name + (c.status === '0' ? '（已下架）' : '')"
            :value="c.id!"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="班期名称" required
        ><el-input v-model="form.scheduleName" clearable maxlength="100"
      /></el-form-item>
      <div class="ops-grid">
        <el-form-item required label="开班日期">
          <el-date-picker
            v-model="form.startDate"
            :editable="false"
            :disabled-date="pastDay"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="选择日期"
          />
        </el-form-item>
        <el-form-item required label="开班时刻">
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
      <el-form-item label="报名截止时间" required>
        <div class="deadline">
          <el-date-picker
            v-model="form.deadline"
            type="datetime"
            :default-time="new Date(2000, 0, 1, 18)"
            :editable="false"
            value-format="YYYY-MM-DD HH:mm:ss"
            format="YYYY-MM-DD HH:mm"
            placeholder="选择截止日期和时间"
          />
          <el-button :disabled="!form.startDate" @click="previousDay">前一天 18:00</el-button>
        </div>
      </el-form-item>
      <el-form-item label="上课地点" required
        ><el-input v-model="form.location" maxlength="150" clearable
      /></el-form-item>
      <div class="ops-grid">
        <el-form-item
          :label="'计划名额' + (form.enrolledCount ? '（已占 ' + form.enrolledCount + ' 人）' : '')"
          required
        >
          <el-input-number
            v-model="form.capacity"
            :min="Math.max(1, form.enrolledCount || 0)"
            :precision="0"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item label="接受报名">
          <el-radio-group v-model="form.enrollmentOpen">
            <el-radio :value="false">关闭</el-radio>
            <el-radio :value="true" :disabled="!available">开放</el-radio>
          </el-radio-group>
        </el-form-item>
      </div>
      <p class="ops-warn" v-if="form.courseId && !available">课程已下架，上架后可开放报名。</p>
    </EditorPanel>
  </div>
</template>
<script setup lang="ts" name="Schedule">
import { ref, computed, watch, onDeactivated } from '@vue/runtime-core'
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
import Workspace from '@/components/Operations/Workspace.vue'
import EditorPanel from '@/components/Operations/EditorPanel.vue'

import { can, confirmAction, invalid, useWorkspace, nowBJ, pastDay } from '@/components/Operations/workspace'
const students = ref<ScheduleStudentVO[]>([])
const rosterOpen = ref(false)
const rosterTitle = ref('')
const rosterId = ref(0),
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
async function roster(row: BizCourseSchedule) {
  const current = beginEdit()
  const list = await listScheduleStudents(row.id!)
  if (!current()) return
  students.value = list.data || []
  rosterId.value = row.id!
  unmatched.value = Math.max(0, (row.enrolledCount || 0) - students.value.length)
  rosterTitle.value = row.scheduleName + ' · 学员名单'
  rosterOpen.value = true
}
const permission = 'business:course:schedule:'
const editable = can(permission + 'edit', permission + 'query')
const states: Record<string, string> = {
  open: '报名中',
  nearly_full: '即将满班',
  full: '已满班',
  unconfirmed: '时间待补全',
  closed: '已截止',
  paused: '已关闭',
  started: '已开班',
  offline: '课程已下架'
}
const courses = ref<BizCourse[]>([])
async function options() {
  courses.value = (await listCourseOptions()).data || []
}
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
} = useWorkspace(listSchedules, (): ScheduleQueryParams => ({}), options)
const route = useRoute()
const routeCourse = () => Number(route.query.courseId) || undefined
query.value.courseId = routeCourse()
watch(
  () => route.fullPath,
  () => {
    if (route.path === '/business/schedule') {
      query.value = { courseId: routeCourse() }
      search()
    }
  }
)
const incomplete = (row: BizCourseSchedule) => !row.startTime || !row.deadline
function state(row: BizCourseSchedule) {
  if (!row.enrollmentOpen && row.unavailableReason === '已截止') return '已关闭'
  return row.unavailableReason || states[row.enrollStatus || ''] || '待确认'
}
const copying = ref(false)
const blank = (): BizCourseSchedule => ({
  courseId: query.value.courseId,
  scheduleName: '',
  startDate: '',
  location: '',
  capacity: 20,
  enrollmentOpen: false
})
const form = ref(blank())
const available = computed(() => courses.value.some((c) => c.id === form.value.courseId && c.status === '1'))
watch(
  () => form.value.courseId,
  () => {
    if (!available.value) form.value.enrollmentOpen = false
  }
)
async function edit(row?: BizCourseSchedule, copy = false) {
  const current = beginEdit()
  const f = row ? (await getSchedule(row.id!)).data : undefined
  if (!current() || (row && !f)) return
  copying.value = copy
  if (f) {
    form.value = copy ? { ...blank(), courseId: f.courseId, location: f.location, capacity: f.capacity } : f
    if (!available.value || incomplete(f) || (f.deadline && f.deadline <= nowBJ())) form.value.enrollmentOpen = false
  } else form.value = blank()
  open.value = true
}
function previousDay() {
  const date = new Date(form.value.startDate + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() - 1)
  form.value.deadline = date.toISOString().slice(0, 10) + ' 18:00:00'
}
async function submit() {
  const f = { ...form.value, location: form.value.location.trim() }
  if (!f.courseId) return invalid('请选择课程')
  if (!f.scheduleName.trim()) return invalid('请填写班期名称')
  if (!f.startDate || !f.startTime) return invalid('请选择开班日期和时刻')
  const start = f.startDate + ' ' + f.startTime
  if (!f.id && start <= nowBJ()) return invalid('请选择未来的开班时间')
  if (!f.deadline || f.deadline >= start) return invalid('请选择早于开班时间的报名截止时间')
  if (f.enrollmentOpen && f.deadline <= nowBJ()) return invalid('截止时间已过，请调整时间或关闭报名')
  if (!f.location) return invalid('请填写上课地点')
  if (!f.capacity || f.capacity < (f.enrolledCount || 0)) return invalid('名额不能低于已占人数')
  return run(async () => {
    const others = (await scheduleConflicts({ id: f.id, date: f.startDate, location: f.location })).data || []
    if (
      others.length &&
      !(await confirmAction('当天该地点已有班期“' + others.join('、') + '”，确认时间不冲突吗？', '继续保存'))
    )
      return false
    const { id, version, courseId, scheduleName, startDate, startTime, deadline, enrollmentOpen, location, capacity } =
      f
    await (id ? updateSchedule : addSchedule)({
      id,
      version,
      courseId,
      scheduleName,
      startDate,
      startTime,
      deadline,
      enrollmentOpen,
      location,
      capacity
    })
    open.value = false
  })
}
function drop(row: BizCourseSchedule) {
  if (row.enrolledCount) return invalid('班期已有占位，请改用关闭报名')
  return remove(row.scheduleName, () => delSchedule(row.id!))
}
</script>
<style scoped>
.roster-head {
  margin-bottom: 16px;
}
.deadline {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  flex-wrap: wrap;
}
.deadline :deep(.el-date-editor) {
  flex: 1 1 210px;
}
</style>
