<template>
  <div class="app-container business-page">
    <div class="panel-card">
      <div class="panel-header">
        <span class="panel-title">开班计划</span>

        <div class="panel-header-right">
          <el-date-picker
            v-model="queryParams.month"
            type="month"
            value-format="YYYY-MM"
            size="small"
            placeholder="开班月份"
            @change="handleQuery"
          />
          <el-select
            v-model="queryParams.courseId"
            placeholder="全部课程"
            clearable
            size="small"
            class="inline-course-select"
            @change="handleQuery"
          >
            <el-option v-for="c in courseOptions" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
          <el-select
            v-model="queryParams.enrollStatus"
            placeholder="全部状态"
            clearable
            size="small"
            class="inline-status-select"
            @change="handleQuery"
          >
            <el-option label="招生中" value="open" />
            <el-option label="即将满班" value="nearly_full" />
            <el-option label="已满班" value="full" />
            <el-option label="已截止" value="closed" />
          </el-select>
          <el-input
            v-model="queryParams.scheduleName"
            placeholder="搜索班期或课程..."
            clearable
            size="small"
            class="inline-search"
            @keyup.enter="handleQuery"
            @clear="handleQuery"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
          <el-button
            type="primary"
            icon="Plus"
            class="brand-primary-btn"
            @click="handleAdd"
            v-hasPermi="['business:course:schedule:add']"
          >
            新增班期
          </el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="scheduleList" class="modern-table">
        <el-table-column label="班期" prop="scheduleName" min-width="150">
          <template #default="{ row }">
            <span class="schedule-name">{{ row.scheduleName }}</span>
          </template>
        </el-table-column>

        <el-table-column label="所属课程" prop="courseName" min-width="150">
          <template #default="{ row }">
            <span class="cell-text">{{ row.courseName || '-' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="开班时间" prop="startDate" width="154">
          <template #default="{ row }">
            <span class="date-text">{{ row.startDate }} {{ row.startTime?.slice(0, 5) || '时刻待定' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="报名截止" prop="deadline" width="154">
          <template #default="{ row }">
            <span class="date-text">{{ row.deadline ? row.deadline.slice(0, 16) : '待补充' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="地点" prop="location" min-width="170" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="cell-text">{{ row.location }}</span>
          </template>
        </el-table-column>

        <el-table-column label="占位 / 容量" width="104">
          <template #default="{ row }">
            <span class="quota-text">{{ row.enrolledCount ?? 0 }} / {{ row.capacity }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="136">
          <template #default="{ row }">
            <span :class="['status-dot', enrollStatusClass(row.enrollStatus)]">
              <i class="dot" />
              {{ row.unavailableReason || enrollStatusLabel(row.enrollStatus) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="202" fixed="right">
          <template #default="{ row }">
            <div class="action-links">
              <button
                type="button"
                class="op-link op-primary"
                @click="handleViewStudents(row)"
                v-hasPermi="['business:course:schedule:students']"
              >
                学员
              </button>
              <button
                type="button"
                class="op-link op-primary"
                @click="copySchedule(row)"
                v-hasPermi="['business:course:schedule:add']"
              >
                复制
              </button>
              <button
                type="button"
                class="op-link op-primary"
                @click="handleUpdate(row)"
                v-hasPermi="['business:course:schedule:edit']"
              >
                编辑
              </button>
              <button
                type="button"
                class="op-link op-danger"
                @click="handleDelete(row)"
                v-hasPermi="['business:course:schedule:remove']"
              >
                删除
              </button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="panel-footer">
        <span class="record-count">共 {{ total }} 条记录</span>
        <pagination
          v-show="total > queryParams.pageSize"
          :total="total"
          v-model:page="queryParams.pageNum"
          v-model:limit="queryParams.pageSize"
          @pagination="getList"
        />
      </div>
    </div>

    <!-- 新增 / 编辑班期弹窗（全项必填 + 报名截止早于开班时间实时校验 + 新建隐藏已占名额） -->
    <el-dialog :title="dialogTitle" v-model="open" width="600px" append-to-body>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-form-item label="所属课程" prop="courseId">
          <el-select
            v-model="form.courseId"
            :disabled="!!form.enrolledCount"
            placeholder="请选择关联认证课程"
            filterable
            style="width: 100%"
          >
            <el-option
              v-for="c in courseOptions"
              :key="c.id"
              :label="`${c.name}（${c.categoryName || c.category}）`"
              :value="c.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="班期名称" prop="scheduleName">
          <el-input v-model="form.scheduleName" placeholder="例如：近期线下班 / 12月周末精讲班" maxlength="100" />
        </el-form-item>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="开班日期" prop="startDate">
              <el-date-picker
                v-model="form.startDate"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="请选择开班日期"
                style="width: 100%"
                @change="revalidateDeadline"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="开班时刻" prop="startTime">
              <el-time-picker
                v-model="form.startTime"
                format="HH:mm"
                value-format="HH:mm:ss"
                placeholder="北京时间"
                style="width: 100%"
                @change="revalidateDeadline"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="报名截止" prop="deadline">
          <el-date-picker
            v-model="form.deadline"
            type="datetime"
            format="YYYY-MM-DD HH:mm"
            value-format="YYYY-MM-DD HH:mm:ss"
            :disabled-date="disableAfterStartDate"
            placeholder="请选择报名截止时间（须早于开班时间）"
            style="width: 100%"
          />
          <div class="field-tip">报名截止时间必须早于上方「开班日期 + 开班时刻」</div>
        </el-form-item>

        <el-form-item label="实训室地点" prop="location">
          <el-input v-model="form.location" placeholder="例如：南京软件大道实训室 A" maxlength="150" />
        </el-form-item>

        <el-row :gutter="16">
          <el-col :span="form.id ? 12 : 24">
            <el-form-item label="计划名额" prop="capacity">
              <el-input-number
                v-model="form.capacity"
                :precision="0"
                :min="Math.max(1, form.enrolledCount || 0)"
                :max="500"
                controls-position="right"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col v-if="form.id" :span="12">
            <el-form-item label="已占名额">
              <span class="occupied-badge">{{ form.enrolledCount ?? 0 }} 人</span>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="开放报名" prop="enrollmentOpen">
          <el-switch
            v-model="form.enrollmentOpen"
            active-text="开放招生"
            inactive-text="暂关闭报名"
          />
        </el-form-item>

        <div class="status-hint">
          余量为 1 至 3 人时小程序自动显示「即将满班」；编辑已有班期时，计划名额不可低于当前已占名额。
        </div>
      </el-form>
      <template #footer>
        <el-button @click="open = false">取 消</el-button>
        <el-button type="primary" class="brand-primary-btn" :loading="submitting" @click="submitForm">保 存</el-button>
      </template>
    </el-dialog>

    <!-- 班期学员名单弹窗 -->
    <el-dialog :title="studentDialogTitle" v-model="studentDialogOpen" width="660px" append-to-body>
      <el-table v-loading="studentLoading" :data="studentList" class="modern-table" empty-text="暂无已付款学员">
        <el-table-column label="订单号" prop="orderNo" width="170" />
        <el-table-column label="学员姓名" prop="studentName" width="110" />
        <el-table-column label="联系电话" prop="studentPhone" width="130" />
        <el-table-column label="状态" prop="orderStatus" width="100" />
        <el-table-column label="备注" prop="buyerRemark" show-overflow-tooltip />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts" name="CourseSchedule">
import {
  addSchedule,
  delSchedule,
  getSchedule,
  listCourseOptions,
  listSchedules,
  listScheduleStudents,
  scheduleConflicts,
  updateSchedule
} from '@/api/course'
import type { BizCourse, BizCourseSchedule, ScheduleQueryParams, ScheduleStudentVO } from '@/types/api/course'

const { proxy } = getCurrentInstance() as any

const loading = ref(false)
const submitting = ref(false)
const open = ref(false)
const dialogTitle = ref('')
const total = ref(0)
const scheduleList = ref<BizCourseSchedule[]>([])
const courseOptions = ref<BizCourse[]>([])
const formRef = ref()

const studentDialogOpen = ref(false)
const studentDialogTitle = ref('')
const studentLoading = ref(false)
const studentList = ref<ScheduleStudentVO[]>([])

const queryParams = reactive<ScheduleQueryParams>({
  pageNum: 1,
  pageSize: 20,
  courseId: undefined,
  scheduleName: undefined,
  enrollStatus: undefined
})

const createDefaultForm = (): BizCourseSchedule => ({
  id: undefined,
  courseId: undefined,
  scheduleName: '',
  startDate: '',
  startTime: '',
  deadline: '',
  location: '',
  capacity: 20,
  enrolledCount: 0,
  enrollmentOpen: false
})

const form = ref<BizCourseSchedule>(createDefaultForm())

function disableAfterStartDate(date: Date) {
  if (!form.value.startDate) return false
  const [y, m, d] = form.value.startDate.split('-').map(Number)
  const startEndOfDay = new Date(y, m - 1, d, 23, 59, 59, 999)
  return date.getTime() > startEndOfDay.getTime()
}

function validateDeadline(_rule: any, value: string, callback: (err?: Error) => void) {
  if (!value) {
    return callback(new Error('请选择报名截止时间'))
  }
  if (form.value.startDate && form.value.startTime) {
    const openAt = `${form.value.startDate} ${form.value.startTime}`
    if (value >= openAt) {
      return callback(new Error('报名截止时间必须早于开班时间（开班日期 + 开班时刻）'))
    }
  } else if (form.value.startDate) {
    const deadlineDate = value.slice(0, 10)
    if (deadlineDate > form.value.startDate) {
      return callback(new Error('报名截止日期不得晚于开班日期'))
    }
  }
  callback()
}

function revalidateDeadline() {
  if (form.value.deadline) {
    formRef.value?.validateField('deadline').catch(() => {})
  }
}

const rules = {
  courseId: [{ required: true, message: '请选择所属认证课程', trigger: 'change' }],
  scheduleName: [{ required: true, message: '班期名称不能为空', trigger: 'blur' }],
  startDate: [{ required: true, message: '请选择开班日期', trigger: 'change' }],
  startTime: [{ required: true, message: '请选择开班时刻', trigger: 'change' }],
  deadline: [{ required: true, validator: validateDeadline, trigger: 'change' }],
  location: [{ required: true, message: '实训室地点不能为空', trigger: 'blur' }],
  capacity: [{ required: true, message: '计划名额不能为空', trigger: 'blur' }],
  enrollmentOpen: [{ required: true, message: '请设置是否开放报名', trigger: 'change' }]
}

function enrollStatusLabel(status?: string) {
  const map: Record<string, string> = {
    open: '招生中',
    nearly_full: '即将满班',
    full: '已满班',
    closed: '已截止'
  }
  return (status && map[status]) || status || '-'
}

function enrollStatusClass(status?: string) {
  if (status === 'open') return 'is-open'
  if (status === 'nearly_full') return 'is-nearly'
  if (status === 'full') return 'is-full'
  return 'is-closed'
}

async function loadCourseOptions() {
  try {
    const res = await listCourseOptions()
    courseOptions.value = res.data || []
  } catch {
    courseOptions.value = []
  }
}

async function getList() {
  loading.value = true
  try {
    const res = await listSchedules(queryParams)
    scheduleList.value = res.rows || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

function handleQuery() {
  queryParams.pageNum = 1
  getList()
}

function handleAdd() {
  form.value = createDefaultForm()
  dialogTitle.value = '新增班期'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function handleUpdate(row: BizCourseSchedule) {
  if (!row.id) return
  const res = await getSchedule(row.id)
  const data = res.data || row
  form.value = {
    ...createDefaultForm(),
    ...data,
    enrollmentOpen: !!data.enrollmentOpen
  }
  dialogTitle.value = '编辑班期'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function copySchedule(row: BizCourseSchedule) {
  handleAdd()
  form.value = {
    ...createDefaultForm(),
    courseId: row.courseId,
    scheduleName: row.scheduleName,
    location: row.location,
    capacity: row.capacity,
    startTime: row.startTime || ''
  }
  dialogTitle.value = '复制班期'
}

async function submitForm() {
  await formRef.value?.validate()
  const { id, courseId, version, scheduleName, startDate, startTime, deadline, location, capacity, enrollmentOpen } =
    form.value
  if (!startTime) return proxy.$modal.msgError('请选择开班时刻')
  if (!deadline) return proxy.$modal.msgError('请选择报名截止时间')
  if (deadline >= `${startDate} ${startTime}`) {
    return proxy.$modal.msgError('报名截止时间必须早于开班时间')
  }
  submitting.value = true
  try {
    const { data } = await scheduleConflicts({ id, date: startDate, location })
    if (data?.length) await proxy.$modal.confirm('同日同场地已有 ' + data.join('、') + '，请核对时间。仍要保存吗？')
    const payload = {
      id,
      courseId,
      version,
      scheduleName,
      startDate,
      startTime,
      deadline,
      location,
      capacity,
      enrollmentOpen
    }
    if (payload.id) {
      await updateSchedule(payload)
      proxy.$modal.msgSuccess('开班计划已更新')
    } else {
      await addSchedule(payload)
      proxy.$modal.msgSuccess('开班计划已新增')
    }
    open.value = false
    await getList()
  } finally {
    submitting.value = false
  }
}

async function handleViewStudents(row: BizCourseSchedule) {
  if (!row.id) return
  studentDialogTitle.value = `${row.courseName || ''} · ${row.scheduleName} 学员名单`
  studentList.value = []
  studentLoading.value = true
  try {
    const res = await listScheduleStudents(row.id)
    studentList.value = res.data || []
    studentDialogOpen.value = true
  } catch {
    // 全局拦截器已提示具体原因（如“报名名单待接入”）
  } finally {
    studentLoading.value = false
  }
}

async function handleDelete(row: BizCourseSchedule) {
  if (!row.id) return
  await proxy.$modal.confirm(`确认删除班期“${row.scheduleName}”吗？`)
  await delSchedule([row.id])
  proxy.$modal.msgSuccess('删除成功')
  await getList()
}

onMounted(() => {
  loadCourseOptions()
  getList()
})
</script>

<style scoped lang="scss">
.business-page {
  background: #f5f7fa;
  min-height: calc(100vh - 84px);
  padding: 18px 20px;
}

.panel-card {
  background: #ffffff;
  border: 1px solid #eaedf2;
  border-radius: 10px;
  padding: 18px 20px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.02);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;
}

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: #1d2129;
}

.panel-header-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.inline-course-select {
  width: 170px;
}

.inline-status-select {
  width: 112px;
}

.inline-search {
  width: 180px;
}

.brand-primary-btn {
  --el-button-bg-color: #1677ff;
  --el-button-border-color: #1677ff;
  --el-button-hover-bg-color: #4096ff;
  --el-button-hover-border-color: #4096ff;
  --el-button-active-bg-color: #0958d9;
  border-radius: 6px;
  font-weight: 500;
}

.modern-table {
  :deep(.el-table__header-wrapper th) {
    background: #fafbfc;
    color: #86909c;
    font-weight: 500;
    font-size: 12px;
    padding: 10px 0;
    border-bottom: 1px solid #eef0f4;
  }

  :deep(.el-table__row td) {
    padding: 13px 0;
    border-bottom: 1px solid #f2f3f5;
  }
}

.schedule-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #1d2129;
}

.cell-text {
  font-size: 13px;
  color: #4e5969;
}

.date-text {
  font-size: 13px;
  color: #4e5969;
  font-variant-numeric: tabular-nums;
}

.quota-text {
  font-size: 13px;
  font-weight: 600;
  color: #1d2129;
  font-variant-numeric: tabular-nums;
}

.occupied-badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 6px;
  background: #f1f5f9;
  color: #334155;
  font-size: 13px;
  font-weight: 600;
}

.field-tip {
  margin-top: 4px;
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.4;
}

.status-dot {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    display: inline-block;
  }

  &.is-open {
    color: #10b981;

    .dot {
      background: #10b981;
    }
  }

  &.is-nearly {
    color: #f59e0b;

    .dot {
      background: #f59e0b;
    }
  }

  &.is-full {
    color: #f43f5e;

    .dot {
      background: #f43f5e;
    }
  }

  &.is-closed {
    color: #86909c;

    .dot {
      background: #c9cdd4;
    }
  }
}

.action-links {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.op-link {
  border: none;
  background: transparent;
  padding: 0;
  font-size: 13px;
  cursor: pointer;

  &:hover {
    opacity: 0.78;
  }

  &.op-primary {
    color: #1677ff;
  }

  &.op-danger {
    color: #f43f5e;
  }
}

.status-hint {
  margin-left: 104px;
  font-size: 12px;
  color: #86909c;
  line-height: 1.5;
}

.panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
}

.record-count {
  font-size: 12px;
  color: #86909c;
}
</style>
