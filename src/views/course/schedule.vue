<template>
  <div class="ops-page class-page">
    <Workspace
      title="班级管理"
      :columns="['班级名称', '对应课程', '开班时间', '上课地点', '已占 / 名额', '模拟人数', '排班状态']"
      :widths="['', '14%', '14%', '16%', '8%', '7%', '9%']"
      action-width="164px"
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
      <template v-if="calendar" #calendar>
        <AgendaCalendar ref="agenda" :can-edit="editable" @edit="edit({id:$event})" :day="String(route.query.day || '')" @day="setCalendar(true, $event)" />
      </template>
      <template #actions>
        <el-radio-group :model-value="calendar" @change="setCalendar(Boolean($event))">
          <el-radio-button :value="false">列表</el-radio-button>
          <el-radio-button :value="true">日历</el-radio-button>
        </el-radio-group>
        <el-button v-if="can('business:order:list', 'business:scope:course')"
          @click="router.push('/teach/pending')">学员排班</el-button>
        <el-button v-if="mayArchive && can(permission + 'add')" @click="edit(undefined, false, true)"
          >补建历史班期</el-button
        >
        <el-button v-if="can(permission + 'add')" type="primary" icon="Plus" @click="edit()">{{ calendar && route.query.day && String(route.query.day) >= nowBJ().slice(0,10) ? '按所选日建班' : '新建班级' }}</el-button>
      </template>
      <template #filters>
        <el-input
          v-model.trim="query.scheduleName"
          clearable
          class="schedule-search"
          placeholder="搜索班级或课程名称"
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
        <td class="plan-cell" :title="row.scheduleName"><strong>{{ row.scheduleName }}</strong></td>
        <td class="plan-cell" data-label="对应课程" :title="row.courseName">{{ row.courseName || '跨课合班' }}</td>
        <td class="plan-cell" data-label="开班时间">{{ row.startDate }} {{ row.startTime?.slice(0, 5) }}</td>
        <td class="plan-cell" data-label="上课地点" :title="row.location">{{ row.location }}</td>
        <td data-label="已占 / 名额">
          {{ row.enrolledCount || 0 }} / {{ row.capacity }}
          <el-progress
            class="ops-meter"
            :percentage="Math.min(100, (100 * (row.enrolledCount || 0)) / row.capacity)"
            :show-text="false"
            :stroke-width="4"
            color="#809eca"
          />
        </td>
        <td data-label="模拟人数">{{ row.mockCount || 0 }}</td>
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
            <el-button v-if="editable && (!isArchived(row) || mayArchive) && (!mayAssign || row.unavailableReason)" link type="primary" @click="edit(row)">{{
              incomplete(row) ? '补全时间' : row.unavailableReason === '课表待补全' ? '补课表' : '编辑'
            }}</el-button>
            <el-dropdown v-if="(editable && mayAssign && !row.unavailableReason) || can('business:order:list', 'business:scope:course') || (can(permission + 'remove') && (!isArchived(row) || mayArchive)) ||
              canRegister(row) || can(permission + 'add', permission + 'query')" trigger="click">
              <el-button link aria-label="更多操作" icon="MoreFilled" />
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-if="editable && mayAssign && !row.unavailableReason && (!isArchived(row) || mayArchive)"
                    @click="edit(row)">编辑班级</el-dropdown-item>
                  <el-dropdown-item v-if="can('business:order:list', 'business:scope:course')"
                    @click="router.push({ path: '/business/order', query: { scheduleId: row.id } })">关联订单</el-dropdown-item>
                  <el-dropdown-item v-if="can(permission + 'remove') && (!isArchived(row) || mayArchive)"
                    @click="drop(row)">删除班级</el-dropdown-item>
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
      size="min(100vw,1390px)"
      destroy-on-close
    >
      <div class="ops-between roster-head">
        <div>
          已登记 {{ registered }} 人
          <span v-if="unmatched > 0" class="ops-warn"> · 还有 {{ unmatched }} 人待补录</span>
          <span v-if="students.length > registered"> · 模拟 {{ students.length - registered }} 人</span>
        </div>
        <div class="ops-actions">
          <el-select v-model="rosterReply" style="width:164px" placeholder="全部学员反馈" aria-label="按学员反馈筛选">
            <el-option value="" :label="'全部反馈（'+students.length+'）'" />
            <el-option v-for="(name,key) in responses" :key="key" :value="key"
              :label="name+'（'+responseCount(key)+'）'" />
          </el-select>
          <el-button
            v-if="unmatched && rosterPlan && canRegister(rosterPlan)"
            type="primary"
            @click="register(rosterPlan, true)"
            >补全名单</el-button
          >
          <el-button
            v-if="can(permission + 'export')"
            :disabled="!visibleStudents.length"
            icon="Download"
            @click="exportRoster"
            >导出名单</el-button
          >
        </div>
      </div>
      <table v-if="visibleStudents.length" class="roster" aria-label="学员名单">
        <thead>
          <tr>
            <th>学员姓名</th>
            <th>联系电话</th>
            <th>报名课程</th>
            <th>客户编号</th>
            <th>订单编号</th>
            <th>支付渠道</th>
            <th>收款时间</th>
            <th>排班状态</th><th>学员反馈</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in visibleStudents" :key="row.orderId">
            <td data-label="学员姓名" :title="row.studentName">{{ row.studentName }}</td>
            <td data-label="联系电话">{{ row.studentPhone }}</td>
            <td data-label="报名课程" :title="row.itemName">{{ row.itemName }}</td>
            <td data-label="客户编号">{{ row.memberId ? '#' + row.memberId : '访客' }}</td>
            <td data-label="订单编号" class="receipt" :title="row.orderNo">
              <button v-if="mayOpenOrder" type="button" class="order-link" @click="openOrder(row)">{{ displayOrder(row.orderNo) }}</button>
              <span v-else>{{ displayOrder(row.orderNo) }}</span>
            </td>
            <td data-label="支付渠道">{{ methods[row.payMethod] }}</td>
            <td data-label="收款时间">{{ row.payStatus === 'unrecorded' ? methods.unrecorded : row.payTime?.slice(0, 16) || '—' }}</td>
            <td data-label="排班状态">{{ labels[row.orderStatus] }}</td>
            <td data-label="学员反馈" :class="{ 'ops-warn': row.reply==='change' }">{{ responses[row.reply || 'none'] }}</td>
          </tr>
        </tbody>
      </table>
      <div v-else class="ops-empty">{{ rosterReply ? '没有符合筛选条件的学员' : '暂未分配学员' }}</div>
    </el-drawer>
    <EditorPanel
      v-model="open"
      :value="form"
      :width="form.historical ? 610 : 1060"
      :save-label="form.historical ? '保存' : '保存班级'"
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
      <div :class="{ 'plan-layout': !form.historical }">
        <section class="class-fields">
          <h2 v-if="!form.historical">班级信息</h2>
          <el-form-item v-if="!form.historical && !form.id" label="班级类型">
            <el-radio-group v-model="form.mixed" @change="form.courseId = undefined">
              <el-radio :value="false">单课班级</el-radio>
              <el-radio :value="true">跨课合班</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item v-if="!form.mixed" :label="form.historical ? '原课程' : '对应课程'" required>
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
          <div v-if="form.historical" class="ops-grid">
            <el-form-item required label="开班日期">
              <el-date-picker
                v-model="form.startDate"
                :editable="false"
                :disabled-date="futureDay"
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
          <div>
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
            <div v-if="!form.historical" class="ops-between enrollment">
              <label for="open-class">允许分配学员</label>
              <el-switch id="open-class" v-model="form.enrollmentOpen" />
            </div>
            <p v-if="!form.historical && !form.enrollmentOpen" class="plan-tip">暂停分配新学员，已分配的名单保留。</p>
            <p v-if="!form.historical && form.unavailableReason?.includes('待补全')" class="plan-tip">已按原开班信息预排，请核对上课日期和时段后保存。</p>
            <p v-if="!form.historical && form.enrolledCount" class="plan-tip">已有 {{ form.enrolledCount }} 人占位，保存时间或地点变更后，已报名学员需重新确认。</p>
          </div>
        </section>
        <LessonEditor v-if="!form.historical" v-model="form.lessons" :date="form.startDate"
          :existing="!!form.id" :template="copyLessons" :min-days="minDays" />
      </div>
      <template v-if="!form.historical && form.lessons.length" #footer>
        <span class="save-count">{{ dates(form.lessons).length }} 天 · {{ form.lessons.length }} 个时段</span>
      </template>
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
  roomConflicts,
  delSchedule
} from '@/api/course'
import type { Lesson, BizCourse, BizCourseSchedule, ScheduleQueryParams, ScheduleStudentVO } from '@/types/api/course'
import { dates, ordered, suggested, validate } from './planner'
import LessonEditor from './LessonEditor.vue'
import AgendaCalendar from '@/components/Operations/AgendaCalendar.vue'
import AssignStudents from '../order/AssignStudents.vue'
import ManualOrder from '../order/ManualOrder.vue'
import Workspace from '@/components/Operations/Workspace.vue'
import EditorPanel from '@/components/Operations/EditorPanel.vue'

import { can, confirmAction, invalid, useWorkspace, nowBJ } from '@/components/Operations/workspace'
const students = ref<ScheduleStudentVO[]>([])
const displayOrder=(value: string)=>value.length>20 ? value.slice(0,6)+'…'+value.slice(-9) : value
const rosterOpen = ref(false)
const rosterTitle = ref('')
type PlanRef = Pick<BizCourseSchedule, 'id' | 'courseId' | 'enrollStatus' | 'unavailableReason'>
const rosterPlan = ref<PlanRef>()
const rosterId = ref(0),
  registered = ref(0),
  unmatched = ref(0)
const rosterReply=ref('')
const responses: Record<string,string>={waiting:'待确认',accepted:'已确认',change:'申请调班',none:'无需确认'}
const responseCount=(key: string | number)=>students.value.filter(s=>(s.reply || 'none')===key).length
const visibleStudents=computed(()=>students.value.filter(s=>!rosterReply.value || (s.reply || 'none')===rosterReply.value))
const exportRoster = () =>
  download('/admin/course/schedule/' + rosterId.value + '/students/export', {reply:rosterReply.value}, '学员名单.xlsx', { timeout: 120000 })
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
  rosterReply.value=''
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
  agenda.value?.load()
  if (rosterOpen.value) await roster(rosterId.value)
}
const router = useRouter()
function openOrder(row: ScheduleStudentVO) {
  router.push({ path: '/business/order', query: { id: row.orderId, scheduleId: rosterId.value } })
}
const states: Record<string, string> = {
  open: '可分配',
  nearly_full: '即将满班',
  full: '已满班',
  unconfirmed: '时间或课表待补全',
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
const agenda = ref<InstanceType<typeof AgendaCalendar>>()
const calendar = computed(() => route.query.calendar === '1')
function setCalendar(show: boolean, day?: string) {
  router.replace({ path: '/teach/schedule', query: show ? { calendar: '1', day } : {} })
}
watch(rosterOpen, value => {
  if (!value && route.path === '/teach/schedule' && route.query.rosterId) {
    const { rosterId, ...query } = route.query
    router.replace({ query })
  }
})
function openRosterLink() {
  const id = Number(route.query.rosterId)
  if (mayRoster && Number.isSafeInteger(id) && id > 0) roster(id)
}
openRosterLink()
watch(
  () => route.fullPath,
  () => {
    if (route.path === '/teach/schedule') {
      beginEdit()
      if (!route.query.rosterId) rosterOpen.value = false
      if (!calendar.value) load()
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
const blank = (): BizCourseSchedule & { lessons: Lesson[] } => ({
  mixed: false,
  lessons: [],
  scheduleName: '',
  startDate: '',
  location: '',
  capacity: 20,
  enrollmentOpen: true
})
type PlanForm = Omit<BizCourseSchedule, 'capacity'> & { capacity?: number; lessons: Lesson[] }
const form = ref<PlanForm>(blank())
const copyLessons = ref<Lesson[]>([])
const minDays = computed(()=>courses.value.find(x=>x.id===form.value.courseId)?.trainingDays || 1)
async function edit(row?: Pick<BizCourseSchedule, 'id'>, copy = false, historical = false) {
  const current = beginEdit()
  const f = row ? (await getSchedule(row.id!)).data : undefined
  courses.value = (await listCourseOptions()).data || []
  if (!current() || (row && !f)) return
  copying.value = copy
  copyLessons.value = copy ? f?.lessons || [] : []
  if (f) {
    form.value = copy
      ? { ...blank(), courseId: f.courseId, mixed: !f.courseId, location: f.location, capacity: f.capacity, startTime: f.startTime }
      : { ...f, lessons:f.lessons || [], mixed: !f.courseId, historical: isArchived(f) }
  } else {
    const picked = String(route.query.day || '')
    const startDate = !historical && calendar.value && /^\d{4}-\d{2}-\d{2}$/.test(picked) && picked>=nowBJ().slice(0,10) ? picked : ''
    form.value = { ...blank(), startDate, historical, enrollmentOpen: !historical }
  }
  if (historical) form.value.capacity = undefined
  if (!form.value.historical && form.value.startDate && !form.value.lessons.length) {
    form.value.lessons = suggested(form.value.startDate, form.value.startTime, minDays.value)
  }
  open.value = true
}
async function submit() {
  const f = { ...form.value, location: form.value.location.trim() }
  if (!f.mixed && !f.courseId) return invalid('请选择课程')
  if (!f.scheduleName.trim()) return invalid('请填写班级名称')
  if (!f.historical) {
    if (!f.lessons.length) return invalid('请在上课计划中选择日期并核对时段')
    f.lessons=ordered(f.lessons).map(l=>({...l}))
    const error=validate(f.lessons,minDays.value)
    if (error) return invalid(error)
    f.startDate=f.lessons[0].date
    f.startTime=f.lessons[0].start+':00'
  }
  if (!f.startDate) return invalid('请选择开班日期')
  const start = f.startDate + ' ' + (f.startTime || '23:59:59')
  if (f.historical) {
    if (start > nowBJ() || (!f.startTime && f.startDate === nowBJ().slice(0, 10)))
      return invalid('请选择已经开班的日期，今天开班需填写实际时刻')
  } else {
    if (!f.id && start <= nowBJ()) return invalid('请选择未来的开班时间')
  }
  if (!f.location) return invalid('请填写上课地点')
  if (!f.capacity) return invalid('请填写班期名额')
  if (f.capacity < (f.enrolledCount || 0)) return invalid('名额不能低于已占人数')
  return run(async () => {
    const others = (await (f.historical
      ? scheduleConflicts({ id: f.id, date: f.startDate, location: f.location })
      : roomConflicts({ id: f.id, location:f.location, lessons:f.lessons }))).data || []
    if (
      others.length &&
      !(await confirmAction('同地点已有安排，请核对教室和时间。' + others.slice(0,4).join('、') + (others.length>4 ? '等 '+others.length+' 项' : ''), '继续保存'))
    )
      return false
    const { id, version, courseId, scheduleName, startDate, startTime, enrollmentOpen, location } = f
    await (id ? updateSchedule : addSchedule)({
      id,
      version,
      courseId,
      scheduleName,
      historical: !!f.historical,
      mixed: !!f.mixed,
      startDate,
      startTime,
      enrollmentOpen,
      location,
      lessons: f.historical ? undefined : f.lessons,
      capacity: f.capacity!
    })
    agenda.value?.load()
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
.plan-layout {display:grid;grid-template-columns:minmax(270px, .61fr) minmax(0,1fr);gap:24px}
.class-fields {min-width:0}
.plan-layout .class-fields {padding-right:24px;border-right:1px solid var(--rule)}
.class-fields h2 {min-height:36px;display:flex;align-items:center;margin:0 0 16px}
.class-fields :deep(.el-input-number) {width:100%}
.enrollment {font-size:14px;padding-top:10px;border-top:1px solid var(--rule)}
.class-fields .plan-tip {font-size:13px;color:var(--muted);line-height:1.7;margin-top:10px}
.save-count {order:-1;margin-right:auto;font-size:13px;color:var(--muted)}
@media(max-width:860px){
  .plan-layout {grid-template-columns:minmax(0,1fr);gap:18px}
  .plan-layout .class-fields {border:0;border-bottom:1px solid var(--rule);padding:0 0 14px}
}
@media(max-width:400px){.save-count{display:none}}

@container (min-width: 981px) {
  .plan-cell { text-wrap: balance; }
  .class-page :deep(.ops-table th:not(:first-child)),
  .class-page :deep(.ops-table td:not(:first-child)) { padding-left: 6px; }
  .plan-cell[data-label="开班时间"] { font-variant-numeric: tabular-nums; }
  .class-page :deep(.ops-table td:last-child .ops-actions) { flex-wrap: nowrap; gap: 10px; }
  .class-page :deep(.ops-table td:last-child) { padding-right: 16px; }
}
@container (min-width: 981px) and (max-width: 1120px) {
  .class-page :deep(.ops-table th), .class-page :deep(.ops-table td) { font-size: 13px; padding-inline: 6px; }
  .class-page :deep(.ops-table th:nth-child(6)) { width: 78px !important; }
  .class-page :deep(.ops-table th:nth-child(7)) { width: 100px !important; }
  .class-page :deep(.ops-table th:first-child), .class-page :deep(.ops-table td:first-child) { padding-left: 13px; }
}
@media (max-width: 600px) {
  .class-page :deep(.ops-header .ops-actions) {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .class-page :deep(.ops-header .el-radio-group) { flex-wrap: nowrap; }
  .class-page :deep(.ops-header .el-radio-button) { flex: 1; }
  .class-page :deep(.ops-header .el-radio-button__inner) { width: 100%; justify-content: center; }
}
.roster {
  width: 100%;
  table-layout: fixed;
  text-align: left;
  border-collapse: collapse;
  font-size: 14px;
}
.roster th {
  background: var(--el-fill-color-light);
  font-weight: 500;
  color: var(--muted);
}
.roster th,
.roster td {
  padding: 14px 12px;
  border-bottom: 1px solid var(--rule);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.roster th:nth-child(1) { width: 9%; }
@media (min-width:1091px) and (max-width:1280px) {
  .roster td,.roster th {padding:13px 8px}
}
.roster th:nth-child(2) { width: 11%; }
.roster th:nth-child(4) { width: 9%; }
.roster th:nth-child(5) { width: 16%; }
.roster th:nth-child(9) { width: 9%; }
.roster th:nth-child(6), .roster th:nth-child(8) { width: 9%; }
.roster th:nth-child(7) { width: 156px; }
.roster .receipt, .roster .order-link {
  font: 13px/1.55 ui-monospace, Consolas, monospace;
}
.roster .order-link {
  display: block;
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--el-color-primary);
  text-align: left;
  cursor: pointer;
}
.roster .order-link:hover { text-decoration: underline; }
@media (max-width: 1090px) {
  .roster, .roster tbody { display: block; }
  .roster thead { display: none; }
  .roster tr {
    display: grid;
    grid-template-columns: repeat(3, minmax(0,1fr));
    gap: 16px 22px;
    border-top: 1px solid var(--rule);
    padding: 18px 0;
  }
  .roster td, .roster .order-link {
    padding: 0;
    border: none;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .roster td::before {
    display: block;
    content: attr(data-label);
    font: 13px/1.5 var(--el-font-family);
    color: var(--muted);
    margin-bottom: 4px;
  }
  .roster .receipt { grid-column: span 2; }
}
@media (max-width: 700px) {
  .roster tr { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 14px; }
  .roster td:nth-child(3), .roster .receipt { grid-column: 1/-1; }
  .roster .receipt { order: 1; }
}
.roster-head {
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}
</style>
