<template>
  <div class="app-container business-page">
    <!-- 主列表卡片（对齐方案 PDF 第 10 页 · 06 认证课程管理） -->
    <div class="panel-card">
      <div class="panel-header">
        <div class="panel-header-left">
          <div class="pill-tabs">
            <button
              type="button"
              :class="['pill-tab', { 'is-active': !queryParams.category }]"
              @click="selectCategory(undefined)"
            >全部</button>
            <button
              type="button"
              :class="['pill-tab', { 'is-active': queryParams.category === 'H3C' }]"
              @click="selectCategory('H3C')"
            >H3C</button>
            <button
              type="button"
              :class="['pill-tab', { 'is-active': queryParams.category === 'RedHat' }]"
              @click="selectCategory('RedHat')"
            >红帽</button>
          </div>
          <el-input
            v-model="queryParams.name"
            placeholder="搜索课程名称"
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
        </div>

        <div class="panel-header-right">
          <el-button
            type="primary"
            icon="Plus"
            class="brand-primary-btn"
            @click="handleAdd"
            v-hasPermi="['business:course:add']"
          >新增课程</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="courseList" class="modern-table">
        <el-table-column label="课程名称" min-width="230">
          <template #default="{ row }">
            <div class="course-name-line">
              <span class="course-name">{{ row.name }}</span>
              <span v-if="row.isHomeRecommend === 1" class="home-rec-tag">首页推荐</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="分类" width="92">
          <template #default="{ row }">
            <span :class="['category-pill', row.category === 'RedHat' ? 'cat-redhat' : 'cat-h3c']">
              {{ row.category }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="课时" prop="hoursDesc" width="128">
          <template #default="{ row }">
            <span class="cell-text">{{ row.hoursDesc }}</span>
          </template>
        </el-table-column>

        <el-table-column label="适合人群" prop="audience" min-width="200">
          <template #default="{ row }">
            <span class="audience-text">{{ row.audience || '-' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="费用" width="100">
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

        <el-table-column label="操作" width="148">
          <template #default="{ row }">
            <div class="action-links">
              <button
                type="button"
                class="op-link op-primary"
                @click="handleUpdate(row)"
                v-hasPermi="['business:course:edit']"
              >编辑</button>
              <button
                type="button"
                :class="['op-link', row.status === '1' ? 'op-warning' : 'op-success']"
                @click="handleToggleStatus(row)"
                v-hasPermi="['business:course:edit']"
              >{{ row.status === '1' ? '下架' : '上架' }}</button>
              <button
                type="button"
                class="op-link op-danger"
                @click="handleDelete(row)"
                v-hasPermi="['business:course:remove']"
              >删除</button>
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

    <!-- 新增 / 编辑认证课程弹窗 -->
    <el-dialog :title="dialogTitle" v-model="open" width="680px" append-to-body>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="112px">
        <el-row :gutter="16">
          <el-col :span="14">
            <el-form-item label="课程名称" prop="name">
              <el-input v-model="form.name" placeholder="例如：H3CNE 认证培训" maxlength="120" />
            </el-form-item>
          </el-col>
          <el-col :span="10">
            <el-form-item label="品牌体系" prop="category">
              <el-select v-model="form.category" style="width: 100%">
                <el-option label="H3C 认证" value="H3C" />
                <el-option label="红帽认证 (RedHat)" value="RedHat" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="培训学费(元)" prop="priceYuan">
              <el-input-number
                v-model="form.priceYuan"
                :min="0"
                :max="999999"
                :precision="2"
                :step="100"
                controls-position="right"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="课时安排" prop="hoursDesc">
              <el-input v-model="form.hoursDesc" placeholder="例如：40课时（5天）" maxlength="60" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="首页短标题" prop="shortTitle">
              <el-input v-model="form.shortTitle" placeholder="留空默认同课程名称" maxlength="120" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="授课方式" prop="deliveryDesc">
              <el-input v-model="form.deliveryDesc" placeholder="例如：线下实训 · 近期开班" maxlength="100" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="适合人群" prop="audience">
          <el-input v-model="form.audience" placeholder="例如：网络运维与 IT 从业人员" maxlength="200" />
        </el-form-item>

        <el-form-item label="课程简介" prop="intro">
          <el-input
            v-model="form.intro"
            type="textarea"
            :rows="4"
            placeholder="请输入课程核心内容、实验环境与认证收获"
          />
        </el-form-item>

        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="排序号" prop="sortOrder">
              <el-input-number v-model="form.sortOrder" :min="1" :max="999" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="首页推荐" prop="isHomeRecommend">
              <el-switch v-model="form.isHomeRecommend" :active-value="1" :inactive-value="0" active-text="推荐" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="上架状态" prop="status">
              <el-radio-group v-model="form.status">
                <el-radio value="1">上架</el-radio>
                <el-radio value="0">下架</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>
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
  changeCourseStatus,
  delCourse,
  getCourse,
  listCourses,
  updateCourse
} from '@/api/course'
import type { BizCourse, CourseQueryParams } from '@/types/api/course'

interface CourseFormState extends Omit<BizCourse, 'priceFen'> {
  priceYuan: number
}

const { proxy } = getCurrentInstance() as any

const loading = ref(false)
const submitting = ref(false)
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

const createDefaultForm = (): CourseFormState => ({
  id: undefined,
  name: '',
  shortTitle: '',
  category: 'H3C',
  priceYuan: 2500,
  hoursDesc: '40课时（5天）',
  audience: '',
  deliveryDesc: '线下实训 · 近期开班',
  coverUrl: '',
  intro: '',
  isHomeRecommend: 0,
  sortOrder: (total.value || 0) + 1,
  status: '1'
})

const form = ref<CourseFormState>(createDefaultForm())

const rules = {
  name: [{ required: true, message: '课程名称不能为空', trigger: 'blur' }],
  category: [{ required: true, message: '请选择品牌体系', trigger: 'change' }],
  priceYuan: [{ required: true, message: '培训学费不能为空', trigger: 'blur' }],
  hoursDesc: [{ required: true, message: '课时安排不能为空', trigger: 'blur' }]
}

function formatPriceYuan(priceFen?: number) {
  const fen = Number(priceFen || 0)
  const yuan = fen / 100
  return '¥' + (fen % 100 === 0 ? yuan.toLocaleString('zh-CN') : yuan.toLocaleString('zh-CN', { minimumFractionDigits: 2 }))
}

async function getList() {
  loading.value = true
  try {
    const res = await listCourses(queryParams)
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
    priceYuan: Number(((data.priceFen || 0) / 100).toFixed(2))
  }
  dialogTitle.value = '编辑认证课程'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function submitForm() {
  await formRef.value?.validate()
  submitting.value = true
  try {
    const payload: BizCourse = {
      id: form.value.id,
      name: form.value.name,
      shortTitle: form.value.shortTitle,
      category: form.value.category,
      priceFen: Math.round((form.value.priceYuan || 0) * 100),
      hoursDesc: form.value.hoursDesc,
      audience: form.value.audience,
      deliveryDesc: form.value.deliveryDesc,
      coverUrl: form.value.coverUrl,
      intro: form.value.intro,
      isHomeRecommend: form.value.isHomeRecommend,
      sortOrder: form.value.sortOrder,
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

.pill-tabs {
  display: inline-flex;
  align-items: center;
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

.course-name-line {
  display: flex;
  align-items: center;
  gap: 8px;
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

.cell-text {
  font-size: 13px;
  color: #4e5969;
}

.audience-text {
  font-size: 13px;
  color: #4e5969;
  line-height: 1.5;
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
  white-space: nowrap;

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
  gap: 12px;
}

.op-link {
  border: none;
  background: transparent;
  padding: 0;
  font-size: 13px;
  cursor: pointer;
  transition: opacity 0.15s;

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
</style>
