<template>
  <div class="app-container business-page">
    <div class="panel-card">
      <div class="panel-header">
        <div class="panel-header-left">
          <div class="pill-tabs">
            <button
              type="button"
              :class="['pill-tab', { 'is-active': !queryParams.category }]"
              @click="selectCategory(undefined)"
            >
              全部
            </button>
            <button
              v-for="cat in categories"
              :key="cat.code"
              type="button"
              :class="['pill-tab', { 'is-active': queryParams.category === cat.code }]"
              @click="selectCategory(cat.code)"
            >
              {{ cat.name }}
            </button>
          </div>
          <el-input
            v-model="queryParams.name"
            placeholder="课程、类别名称或编码"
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
          <span v-if="isFiltered" class="filter-sort-tip">（切回「全部」且无搜索词时可上下调整排序）</span>
        </div>

        <div class="panel-header-right">
          <el-button
            type="primary"
            icon="Plus"
            class="brand-primary-btn"
            @click="handleAdd"
            v-hasPermi="['business:course:add']"
          >
            新增课程
          </el-button>
        </div>
      </div>

      <div v-if="recommended.length" class="rank">
        <span class="rank-label">小程序首页热门课程（仅展示前 2 门）：</span>
        <el-tag
          v-for="(item, i) in recommended"
          :key="item.id"
          :type="Number(i) < 2 ? 'primary' : 'info'"
          size="small"
        >
          {{ Number(i) < 2 ? '首页第 ' + (Number(i) + 1) + ' 位' : '暂不展示（超出 2 门上限）' }} · {{ item.name }}
        </el-tag>
      </div>

      <el-table v-loading="loading" :data="courseList" class="modern-table">
        <el-table-column label="展示顺序" width="166">
          <template #default="{ row, $index }">
            <div class="order-cell">
              <span class="sort-badge">{{ row.sortOrder }}</span>
              <div v-if="!isFiltered" class="order-btns" v-hasPermi="['business:course:edit']">
                <el-tooltip content="上移一位" placement="top">
                  <el-button
                    link
                    type="primary"
                    icon="Top"
                    :disabled="moving || isFirst($index)"
                    @click="handleMove(row, 'up')"
                  />
                </el-tooltip>
                <el-tooltip content="下移一位" placement="top">
                  <el-button
                    link
                    type="primary"
                    icon="Bottom"
                    :disabled="moving || isLast($index)"
                    @click="handleMove(row, 'down')"
                  />
                </el-tooltip>
                <el-button
                  v-if="!isFirst($index)"
                  link
                  type="primary"
                  size="small"
                  :disabled="moving"
                  @click="handleMove(row, 'top')"
                >
                  置顶
                </el-button>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="课程名称" min-width="230">
          <template #default="{ row }">
            <div class="course-name-cell">
              <div class="course-name-line">
                <span class="course-name">{{ row.name }}</span>
                <span v-if="row.isHomeRecommend === 1" class="home-rec-tag">首页推荐</span>
              </div>
              <div v-if="row.shortTitle && row.shortTitle !== row.name" class="course-short-sub">
                首页短标题：{{ row.shortTitle }}
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="品牌体系" width="102">
          <template #default="{ row }">
            <span :class="['category-pill', row.category === 'RedHat' ? 'cat-redhat' : 'cat-h3c']">
              {{ row.categoryName || row.category }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="课时安排" prop="hoursDesc" width="132">
          <template #default="{ row }">
            <span class="cell-text">{{ row.hoursDesc }}</span>
          </template>
        </el-table-column>

        <el-table-column label="适合人群" prop="audience" min-width="190" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="audience-text">{{ row.audience || '-' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="培训学费" width="106">
          <template #default="{ row }">
            <span class="price-text">{{ formatPriceYuan(row.priceFen) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="84">
          <template #default="{ row }">
            <span :class="['status-dot', row.status === '1' ? 'is-active' : 'is-disabled']">
              <i class="dot" />
              {{ row.status === '1' ? '上架' : '下架' }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="144" fixed="right">
          <template #default="{ row }">
            <div class="action-links">
              <button
                type="button"
                class="op-link op-primary"
                @click="handleUpdate(row)"
                v-hasPermi="['business:course:edit']"
              >
                编辑
              </button>
              <button
                type="button"
                :class="['op-link', row.status === '1' ? 'op-warning' : 'op-success']"
                @click="handleToggleStatus(row)"
                v-hasPermi="['business:course:edit']"
              >
                {{ row.status === '1' ? '下架' : '上架' }}
              </button>
              <button
                type="button"
                class="op-link op-danger"
                @click="handleDelete(row)"
                v-hasPermi="['business:course:remove']"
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

    <!-- 新增 / 编辑认证课程弹窗（分块清晰布局） -->
    <el-dialog :title="dialogTitle" v-model="open" width="760px" append-to-body>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" class="course-grouped-form">
        <!-- 分区 1：课程身份与封面 -->
        <div class="form-section">
          <div class="form-section__head">
            <span class="dot" />
            <span class="title">基础信息与课程封面</span>
            <span class="desc">确定课程所属认证体系、展示名称与图标封面</span>
          </div>

          <el-row :gutter="20">
            <el-col :xs="24" :sm="16">
              <el-row :gutter="14">
                <el-col :span="15">
                  <el-form-item label="课程全称" prop="name">
                    <el-input v-model="form.name" placeholder="例如：H3CNE 认证培训" maxlength="120" />
                  </el-form-item>
                </el-col>
                <el-col :span="9">
                  <el-form-item label="认证品牌体系" prop="category">
                    <el-select v-model="form.category" placeholder="请选择体系" style="width: 100%">
                      <el-option
                        v-for="cat in categories"
                        :key="cat.code"
                        :label="cat.name"
                        :value="cat.code"
                        :disabled="cat.status !== '1'"
                      />
                    </el-select>
                  </el-form-item>
                </el-col>
              </el-row>

              <el-form-item label="首页推荐短标题（选填，留空默认使用课程全称）" prop="shortTitle" class="mb-0">
                <el-input
                  v-model="form.shortTitle"
                  placeholder="用于小程序首页热门课程卡片标题，建议简明清晰"
                  maxlength="120"
                />
              </el-form-item>
            </el-col>

            <el-col :xs="24" :sm="8">
              <div class="cover-box">
                <div class="cover-box__label">课程封面（选填）</div>
                <div class="cover-box__hint">未上传时自动使用品牌体系图标</div>
                <image-upload v-model="form.coverUrl" :limit="1" :is-show-tip="false" />
              </div>
            </el-col>
          </el-row>
        </div>

        <!-- 分区 2：学费、课时与授课安排 -->
        <div class="form-section">
          <div class="form-section__head">
            <span class="dot is-teal" />
            <span class="title">学费与课时安排</span>
            <span class="desc">
              展示文案预览：<strong>{{ generatedHoursText }}</strong>
            </span>
          </div>

          <el-row :gutter="16">
            <el-col :xs="24" :sm="8">
              <el-form-item label="培训学费（元）" prop="priceYuan">
                <el-input-number
                  v-model="form.priceYuan"
                  :min="0"
                  :max="999999"
                  :precision="2"
                  :step="100"
                  controls-position="right"
                  placeholder="请输入金额"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>

            <el-col :xs="24" :sm="8">
              <el-form-item label="总课时（正整数）" prop="totalHours">
                <el-input-number
                  v-model="form.totalHours"
                  :min="1"
                  :max="9999"
                  :precision="0"
                  controls-position="right"
                  placeholder="必填"
                  style="width: 100%"
                />
                <div class="quick-picks">
                  <span>常用：</span>
                  <button
                    v-for="n in [24, 40, 48, 64]"
                    :key="n"
                    type="button"
                    :class="['pick-chip', { 'is-on': form.totalHours === n }]"
                    @click="form.totalHours = n"
                  >
                    {{ n }}课时
                  </button>
                </div>
              </el-form-item>
            </el-col>

            <el-col :xs="24" :sm="8">
              <el-form-item label="培训天数（选填）">
                <el-input-number
                  v-model="form.trainingDays"
                  :min="1"
                  :max="365"
                  :precision="0"
                  controls-position="right"
                  placeholder="留空仅展示课时"
                  style="width: 100%"
                />
                <div class="quick-picks">
                  <span>常用：</span>
                  <button
                    v-for="n in [3, 5, 6, 8]"
                    :key="n"
                    type="button"
                    :class="['pick-chip', { 'is-on': form.trainingDays === n }]"
                    @click="form.trainingDays = n"
                  >
                    {{ n }}天
                  </button>
                  <button
                    v-if="form.trainingDays"
                    type="button"
                    class="pick-chip is-clear"
                    @click="form.trainingDays = undefined"
                  >
                    清空
                  </button>
                </div>
              </el-form-item>
            </el-col>
          </el-row>

          <el-row :gutter="16">
            <el-col :xs="24" :sm="10">
              <el-form-item label="授课方式" prop="teachingMode" class="mb-0">
                <el-radio-group v-model="form.teachingMode">
                  <el-radio-button v-for="mode in ['线下实训', '在线直播', '混合授课']" :key="mode" :value="mode">
                    {{ mode }}
                  </el-radio-button>
                </el-radio-group>
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="7">
              <el-form-item label="班型（选填）" class="mb-0">
                <el-input v-model="form.classType" maxlength="60" placeholder="例如：周末班 / 脱产班" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="7">
              <el-form-item label="交付补充说明（选填）" prop="deliveryDesc" class="mb-0">
                <el-input v-model="form.deliveryDesc" maxlength="100" placeholder="例如：真机实验环境" />
              </el-form-item>
            </el-col>
          </el-row>
        </div>

        <!-- 分区 3：目标学员与课程详情 -->
        <div class="form-section">
          <div class="form-section__head">
            <span class="dot is-indigo" />
            <span class="title">适合人群与课程简介</span>
            <span class="desc">上架课程必须填写简介与正数学费</span>
          </div>

          <el-form-item label="适合人群（选填）" prop="audience">
            <el-input v-model="form.audience" placeholder="例如：网络运维工程师、IT 从业人员及备考学员" maxlength="200" />
          </el-form-item>

          <el-form-item label="课程简介正文" prop="intro" class="mb-0">
            <el-input
              v-model="form.intro"
              type="textarea"
              :rows="3"
              placeholder="请输入课程核心模块、真机实验环境与认证培养目标"
            />
          </el-form-item>
        </div>

        <!-- 分区 4：发布与推荐（排序已改在表格行一键上下移动） -->
        <div class="form-section is-inline mb-0">
          <div class="publish-option">
            <span class="publish-option__label">小程序上架状态</span>
            <el-radio-group v-model="form.status">
              <el-radio value="1">立即上架</el-radio>
              <el-radio value="0">暂存下架</el-radio>
            </el-radio-group>
          </div>
          <div class="publish-option">
            <span class="publish-option__label">首页「热门认证课程」推荐</span>
            <el-switch
              v-model="form.isHomeRecommend"
              :active-value="1"
              :inactive-value="0"
              active-text="推荐到首页"
              inactive-text="普通"
            />
          </div>
        </div>
      </el-form>

      <template #footer>
        <el-button @click="open = false">取 消</el-button>
        <el-button type="primary" class="brand-primary-btn" :loading="submitting" @click="submitForm">保 存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts" name="CourseManage">
import {
  addCourse,
  categoryOptions,
  changeCourseStatus,
  delCourse,
  getCourse,
  listCourseOptions,
  listCourses,
  moveCourse,
  updateCourse
} from '@/api/course'
import type { BizCourse, CourseCategory, CourseQueryParams } from '@/types/api/course'

interface CourseFormState extends Omit<BizCourse, 'priceFen'> {
  priceYuan?: number
}

const { proxy } = getCurrentInstance() as any

const loading = ref(false)
const submitting = ref(false)
const moving = ref(false)
const open = ref(false)
const dialogTitle = ref('')
const total = ref(0)
const courseList = ref<BizCourse[]>([])
const formRef = ref()

const queryParams = reactive<CourseQueryParams>({
  pageNum: 1,
  pageSize: 20,
  name: undefined,
  category: undefined,
  status: undefined
})

const isFiltered = computed(() => !!(queryParams.category || queryParams.name?.trim() || queryParams.status))

function isFirst(index: number) {
  return (queryParams.pageNum || 1) === 1 && index === 0
}

function isLast(index: number) {
  return ((queryParams.pageNum || 1) - 1) * (queryParams.pageSize || 20) + index >= total.value - 1
}

const createDefaultForm = (): CourseFormState => ({
  id: undefined,
  name: '',
  shortTitle: '',
  category: '',
  priceYuan: undefined,
  totalHours: undefined,
  trainingDays: undefined,
  teachingMode: '线下实训',
  classType: '',
  hoursDesc: '',
  audience: '',
  deliveryDesc: '',
  coverUrl: '',
  intro: '',
  isHomeRecommend: 0,
  sortOrder: undefined,
  status: '0'
})

const form = ref<CourseFormState>(createDefaultForm())

const rules = {
  name: [{ required: true, message: '课程名称不能为空', trigger: 'blur' }],
  category: [{ required: true, message: '请选择认证品牌体系', trigger: 'change' }],
  priceYuan: [{ required: true, message: '请填写培训学费', trigger: 'blur' }],
  teachingMode: [{ required: true, message: '请选择授课方式', trigger: 'change' }],
  totalHours: [{ required: true, message: '请填写总课时', trigger: 'blur' }]
}

const generatedHoursText = computed(() => {
  if (!form.value.totalHours) return '填写总课时后自动生成（如 40课时（5天））'
  return `${form.value.totalHours}课时${form.value.trainingDays ? `（${form.value.trainingDays}天）` : ''}`
})

function formatPriceYuan(priceFen?: number) {
  const fen = Number(priceFen || 0)
  const yuan = fen / 100
  return (
    '¥' + (fen % 100 === 0 ? yuan.toLocaleString('zh-CN') : yuan.toLocaleString('zh-CN', { minimumFractionDigits: 2 }))
  )
}

const categories = ref<CourseCategory[]>([])
const recommended = ref<BizCourse[]>([])

async function getList() {
  loading.value = true
  try {
    const [res, cats, options] = await Promise.all([listCourses(queryParams), categoryOptions(), listCourseOptions()])
    categories.value = cats.data || []
    recommended.value = (options.data || []).filter(
      (c) =>
        c.isHomeRecommend === 1 &&
        c.status === '1' &&
        categories.value.some((k: CourseCategory) => k.code === c.category && k.status === '1')
    )
    courseList.value = res.rows || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

function selectCategory(category?: string) {
  queryParams.category = category
  handleQuery()
}

function handleQuery() {
  queryParams.pageNum = 1
  getList()
}

async function handleMove(row: BizCourse, direction: 'top' | 'up' | 'down') {
  if (!row.id || moving.value) return
  moving.value = true
  try {
    await moveCourse(row.id, direction)
    proxy.$modal.msgSuccess('课程排序已更新')
    await getList()
  } finally {
    moving.value = false
  }
}

function handleAdd() {
  form.value = createDefaultForm()
  dialogTitle.value = '新增认证课程'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function handleUpdate(row: BizCourse) {
  if (!row.id) return
  const res = await getCourse(row.id)
  const data = res.data || row
  form.value = {
    ...createDefaultForm(),
    ...data,
    sortOrder: undefined,
    deliveryDesc: (data.deliveryDesc || '').replace(/^线下实训(?: · )?/, '').replace('近期开班', ''),
    priceYuan: Number(((data.priceFen || 0) / 100).toFixed(2))
  }
  dialogTitle.value = '编辑认证课程'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function submitForm() {
  await formRef.value?.validate()
  if (form.value.status === '1' && (!form.value.intro?.trim() || !form.value.priceYuan || form.value.priceYuan <= 0)) {
    return proxy.$modal.msgError('上架课程必须填写课程简介及大于 0 的培训学费')
  }
  submitting.value = true
  try {
    const payload: BizCourse = {
      id: form.value.id,
      name: form.value.name,
      shortTitle: form.value.shortTitle,
      category: form.value.category,
      priceFen: Math.round((form.value.priceYuan || 0) * 100),
      totalHours: form.value.totalHours,
      trainingDays: form.value.trainingDays,
      teachingMode: form.value.teachingMode,
      classType: form.value.classType,
      audience: form.value.audience,
      deliveryDesc: form.value.deliveryDesc,
      coverUrl: form.value.coverUrl,
      intro: form.value.intro,
      isHomeRecommend: form.value.isHomeRecommend,
      sortOrder: undefined,
      status: form.value.status
    }
    if (payload.id) {
      await updateCourse(payload)
      proxy.$modal.msgSuccess('课程信息已更新')
    } else {
      await addCourse(payload)
      proxy.$modal.msgSuccess('课程已新增')
    }
    open.value = false
    await getList()
  } finally {
    submitting.value = false
  }
}

async function handleToggleStatus(row: BizCourse) {
  const nextStatus = row.status === '1' ? '0' : '1'
  const text = nextStatus === '1' ? '上架' : '下架'
  await proxy.$modal.confirm(`确认要「${text}」课程“${row.name}”吗？`)
  await changeCourseStatus(row.id!, nextStatus)
  proxy.$modal.msgSuccess(`已${text}`)
  await getList()
}

async function handleDelete(row: BizCourse) {
  if (!row.id) return
  await proxy.$modal.confirm(`确认删除认证课程“${row.name}”吗？若课程存在关联班期请先删除班期或改为下架。`)
  await delCourse([row.id])
  proxy.$modal.msgSuccess('删除成功')
  await getList()
}

onMounted(getList)
</script>

<style scoped lang="scss">
.business-page {
  background: #f5f7fa;
  min-height: calc(100vh - 84px);
  padding: 18px 20px;
}

.mb-0 {
  margin-bottom: 0 !important;
}

.mt-10 {
  margin-top: 10px;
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

.panel-header-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.filter-sort-tip {
  font-size: 12px;
  color: #94a3b8;
}

.pill-tabs {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.pill-tab {
  border: none;
  background: #f2f3f5;
  color: #4e5969;
  font-size: 12.5px;
  padding: 6px 14px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    color: #1677ff;
    background: #eff6ff;
  }

  &.is-active {
    background: #1677ff;
    color: #ffffff;
    font-weight: 500;
  }
}

.inline-search {
  width: 196px;
}

.rank {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12.5px;
  margin-bottom: 12px;
  padding: 8px 12px;
  background: #f8fafc;
  border: 1px solid #eef2f7;
  border-radius: 8px;
  color: #64748b;

  .rank-label {
    font-weight: 600;
    color: #475569;
  }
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

.order-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.sort-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: #f2f4f8;
  color: #4e5969;
  font-size: 12px;
  font-weight: 600;
}

.order-btns {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.course-name-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.course-name-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.course-short-sub {
  font-size: 12px;
  color: #86909c;
}

.course-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #1d2129;
}

.home-rec-tag {
  padding: 1px 6px;
  border-radius: 4px;
  background: #fff7ed;
  color: #d97706;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
}

.category-pill {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 500;
}

.cat-h3c {
  background: #eff6ff;
  color: #2563eb;
}

.cat-redhat {
  background: #fff1f0;
  color: #cf1322;
}

.cell-text,
.audience-text {
  font-size: 13px;
  color: #4e5969;
}

.price-text {
  font-size: 13.5px;
  font-weight: 700;
  color: #1d2129;
  font-variant-numeric: tabular-nums;
}

.status-dot {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 500;

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    display: inline-block;
  }

  &.is-active {
    color: #10b981;

    .dot {
      background: #10b981;
    }
  }

  &.is-disabled {
    color: #86909c;

    .dot {
      background: #c9cdd4;
    }
  }
}

.action-links {
  display: inline-flex;
  align-items: center;
  gap: 10px;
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

  &.op-warning {
    color: #f59e0b;
  }

  &.op-success {
    color: #10b981;
  }

  &.op-danger {
    color: #f43f5e;
  }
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

/* ==================== 课程表单分组样式（重构图 1 杂乱紧凑布局） ==================== */
.course-grouped-form {
  :deep(.el-form-item) {
    margin-bottom: 14px;
  }

  :deep(.el-form-item__label) {
    font-size: 12.5px;
    font-weight: 500;
    color: #475569;
    padding-bottom: 5px;
    line-height: 1.35;
  }
}

.form-section {
  background: #f8fafc;
  border: 1px solid #ebeef5;
  border-radius: 10px;
  padding: 15px 18px;
  margin-bottom: 14px;

  &__head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;

    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #1677ff;

      &.is-teal {
        background: #0d9488;
      }

      &.is-indigo {
        background: #4f46e5;
      }
    }

    .title {
      font-size: 13.5px;
      font-weight: 600;
      color: #1e293b;
    }

    .desc {
      font-size: 12px;
      color: #64748b;

      strong {
        color: #1677ff;
      }
    }
  }

  &.is-inline {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px;
    padding: 12px 18px;
  }
}

.cover-box {
  background: #ffffff;
  border: 1px dashed #dbe2ee;
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;

  &__label {
    font-size: 12.5px;
    font-weight: 600;
    color: #334155;
  }

  &__hint {
    font-size: 11px;
    color: #94a3b8;
    margin: 2px 0 8px;
  }
}

.quick-picks {
  margin-top: 6px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 11.5px;
  color: #94a3b8;
}

.pick-chip {
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 11.5px;
  padding: 1px 8px;
  border-radius: 999px;
  cursor: pointer;
  line-height: 1.5;

  &:hover {
    color: #1677ff;
    border-color: #bfdbfe;
  }

  &.is-on {
    background: #eff6ff;
    border-color: #93c5fd;
    color: #1677ff;
    font-weight: 600;
  }

  &.is-clear {
    color: #e11d48;
    border-color: #fecdd3;
  }
}

.publish-option {
  display: inline-flex;
  align-items: center;
  gap: 12px;

  &__label {
    font-size: 13px;
    font-weight: 600;
    color: #334155;
  }
}

/* ==================== 课程小程序预览样式 ==================== */
.sim-scene-tag {
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 6px;
}

.sim-course-list-card {
  background: #ffffff;
  border: 1px solid #edf0f5;
  border-radius: 12px;
  padding: 12px;

  .top {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .icon-box {
    width: 42px;
    height: 42px;
    border-radius: 10px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;

    &.is-blue {
      background: #edf4ff;
      color: #1677ff;
    }

    &.is-red {
      background: #fff1f0;
      color: #cf1322;
    }

    img {
      max-width: 78%;
      max-height: 78%;
      object-fit: contain;
    }
  }

  .name {
    font-size: 14px;
    font-weight: 700;
    color: #1d2129;
  }

  .meta {
    margin-top: 3px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 11px;

    .hours {
      color: #86909c;
    }

    .badge {
      padding: 1px 6px;
      border-radius: 4px;
      background: #eff6ff;
      color: #2563eb;
      font-size: 10px;
    }
  }

  .intro {
    margin-top: 8px;
    font-size: 11.5px;
    line-height: 1.55;
    color: #4e5969;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .aud {
    margin-top: 6px;
    font-size: 11px;
    color: #86909c;
  }

  .foot {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid #f2f3f5;
    display: flex;
    align-items: center;
    justify-content: space-between;

    .price {
      font-size: 16px;
      font-weight: 800;
      color: #e5484d;
      margin-right: 6px;
    }

    .mode {
      font-size: 10.5px;
      color: #86909c;
    }

    .cta {
      padding: 4px 12px;
      border-radius: 999px;
      background: #f96b24;
      color: #ffffff;
      font-size: 11.5px;
      font-weight: 600;
    }
  }
}

.sim-course-detail-hero {
  background: linear-gradient(145deg, #102554 0%, #173a82 100%);
  color: #ffffff;
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 10px;

  .cat-chip {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.16);
    font-size: 10.5px;
  }

  .hero-title {
    margin-top: 6px;
    font-size: 16px;
    font-weight: 700;
  }

  .hero-price {
    margin-top: 6px;
    font-size: 12px;
    color: #cbd5e1;

    strong {
      font-size: 17px;
      color: #fde047;
    }
  }

  .hero-kv {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid rgba(255, 255, 255, 0.14);
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 11.5px;

    div {
      display: flex;
      gap: 8px;
    }

    .k {
      width: 54px;
      flex-shrink: 0;
      color: #93c5fd;
    }

    .v {
      flex: 1;
      color: #f8fafc;
    }
  }
}

.sim-detail-white {
  background: #ffffff;
  border-radius: 12px;
  padding: 12px;

  .sec-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 700;
    color: #1d2129;
    margin-bottom: 6px;

    i {
      width: 3px;
      height: 12px;
      border-radius: 2px;
      background: #1677ff;
    }
  }

  .sec-body {
    font-size: 12px;
    line-height: 1.7;
    color: #4e5969;
    white-space: pre-wrap;
  }
}
</style>
