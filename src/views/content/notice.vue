<template>
  <div class="app-container content-page">
    <!-- 顶部 3 张 KPI 概览卡（对齐设计稿 第 9 页） -->
    <el-row :gutter="16" class="kpi-row">
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">公告总数</div>
          <div class="kpi-value">{{ stats.totalCount }}</div>
          <div class="kpi-sub">覆盖开班通知与学院动态</div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">已发布公告</div>
          <div class="kpi-value kpi-value--success">{{ stats.publishedCount }}</div>
          <div class="kpi-sub">实时同步小程序端展示</div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">置顶公告</div>
          <div class="kpi-value kpi-value--warning">{{ stats.topCount }}</div>
          <div class="kpi-sub">优先展示于首页通知区</div>
        </div>
      </el-col>
    </el-row>

    <!-- 主列表卡片 -->
    <div class="panel-card">
      <div class="panel-header">
        <div class="pill-tabs">
          <button
            type="button"
            :class="['pill-tab', { 'is-active': !queryParams.category }]"
            @click="selectCategory(undefined)"
          >全部</button>
          <button
            v-for="item in CATEGORY_OPTIONS"
            :key="item.value"
            type="button"
            :class="['pill-tab', { 'is-active': queryParams.category === item.value }]"
            @click="selectCategory(item.value)"
          >{{ item.label }}</button>
        </div>

        <div class="panel-header-right">
          <el-input
            v-model="queryParams.title"
            placeholder="搜索公告标题..."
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
            v-hasPermi="['business:content:notice:add']"
          >发布公告</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="noticeList" class="modern-table">
        <el-table-column label="公告标题与内容摘要" min-width="330">
          <template #default="{ row }">
            <div class="notice-title-cell">
              <div class="notice-title-line">
                <span v-if="row.isTop === 1" class="top-badge">置顶</span>
                <span class="notice-title-text">{{ row.title }}</span>
              </div>
              <div v-if="row.summary" class="notice-summary-text">{{ row.summary }}</div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="分类" width="112">
          <template #default="{ row }">
            <span class="category-pill">
              {{ categoryLabel(row.category) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="发布时间" width="150">
          <template #default="{ row }">
            <span class="time-text">{{ row.publishTime ? formatShortTime(row.publishTime) : '-' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="有效期至" width="122">
          <template #default="{ row }">
            <span class="time-text">{{ row.expireTime ? formatDateOnly(row.expireTime) : '长期有效' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="102">
          <template #default="{ row }">
            <span :class="['status-dot', row.status === '1' ? 'is-active' : 'is-disabled']">
              <i class="dot" />
              {{ row.status === '1' ? '已发布' : '草稿/撤回' }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="156" fixed="right">
          <template #default="{ row }">
            <div class="action-links">
              <button
                type="button"
                class="op-link op-primary"
                @click="handleUpdate(row)"
                v-hasPermi="['business:content:notice:edit']"
              >编辑</button>
              <button
                type="button"
                :class="['op-link', row.status === '1' ? 'op-warning' : 'op-success']"
                @click="handleTogglePublish(row)"
                v-hasPermi="['business:content:notice:edit']"
              >{{ row.status === '1' ? '撤回' : '发布' }}</button>
              <button
                type="button"
                class="op-link op-danger"
                @click="handleDelete(row)"
                v-hasPermi="['business:content:notice:remove']"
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

    <!-- 新增 / 编辑公告弹窗 -->
    <el-dialog :title="dialogTitle" v-model="open" width="660px" append-to-body>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="公告标题" prop="title">
          <el-input v-model="form.title" placeholder="请输入公告标题" maxlength="150" show-word-limit />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="公告分类" prop="category">
              <el-select v-model="form.category" style="width: 100%">
                <el-option v-for="item in CATEGORY_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="是否置顶" prop="isTop">
              <el-switch v-model="form.isTop" :active-value="1" :inactive-value="0" active-text="置顶展示" inactive-text="普通" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="发布状态" prop="status">
              <el-radio-group v-model="form.status">
                <el-radio value="1">立即发布</el-radio>
                <el-radio value="0">存为草稿</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="有效期至" prop="expireTime">
              <el-date-picker
                v-model="form.expireTime"
                type="datetime"
                value-format="YYYY-MM-DD HH:mm:ss"
                placeholder="留空表示长期有效"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="列表摘要" prop="summary">
          <el-input
            v-model="form.summary"
            type="textarea"
            :rows="2"
            maxlength="300"
            show-word-limit
            placeholder="用于后台列表与小程序首页通知摘要展示"
          />
        </el-form-item>
        <el-form-item label="公告正文" prop="content">
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="6"
            placeholder="请输入公告完整正文内容"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="open = false">取 消</el-button>
        <el-button type="primary" class="brand-primary-btn" :loading="submitting" @click="submitForm">保 存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts" name="ContentNotice">
import {
  addNotice,
  changeNoticeStatus,
  delNotice,
  getNotice,
  listNotices,
  updateNotice
} from '@/api/content'
import type { CmsNotice, NoticeQueryParams } from '@/types/api/content'

const CATEGORY_OPTIONS = [
  { value: 'class_open', label: '开班通知' },
  { value: 'academy_news', label: '学院动态' },
  { value: 'platform', label: '平台公告' }
]

const { proxy } = getCurrentInstance() as any

const loading = ref(false)
const submitting = ref(false)
const open = ref(false)
const dialogTitle = ref('')
const total = ref(0)
const noticeList = ref<CmsNotice[]>([])
const allNotices = ref<CmsNotice[]>([])
const formRef = ref()

const queryParams = reactive<NoticeQueryParams>({
  pageNum: 1,
  pageSize: 20,
  title: undefined,
  category: undefined,
  status: undefined
})

const createDefaultForm = (): CmsNotice => ({
  id: undefined,
  title: '',
  category: 'class_open',
  summary: '',
  content: '',
  isTop: 0,
  publishTime: undefined,
  expireTime: undefined,
  status: '1'
})

const form = ref<CmsNotice>(createDefaultForm())

const stats = computed(() => {
  const source = allNotices.value.length ? allNotices.value : noticeList.value
  return {
    totalCount: source.length,
    publishedCount: source.filter((item) => item.status === '1').length,
    topCount: source.filter((item) => item.isTop === 1).length
  }
})

const rules = {
  title: [{ required: true, message: '公告标题不能为空', trigger: 'blur' }],
  category: [{ required: true, message: '请选择公告分类', trigger: 'change' }],
  content: [{ required: true, message: '公告正文不能为空', trigger: 'blur' }]
}

function categoryLabel(category?: string) {
  return CATEGORY_OPTIONS.find((i) => i.value === category)?.label || category || '-'
}

function formatShortTime(val?: string) {
  if (!val) return '-'
  return proxy.parseTime(val, '{y}-{m}-{d} {h}:{i}') || val
}

function formatDateOnly(val?: string) {
  if (!val) return '长期有效'
  return proxy.parseTime(val, '{y}-{m}-{d}') || val
}

async function loadStatsSummary() {
  try {
    const res = await listNotices({ pageNum: 1, pageSize: 100 })
    allNotices.value = res.rows || []
  } catch {
    // 忽略统计刷新失败
  }
}

async function getList() {
  loading.value = true
  try {
    const res = await listNotices(queryParams)
    noticeList.value = res.rows || []
    total.value = res.total || 0
    if (!queryParams.category && !queryParams.title && !queryParams.status && queryParams.pageNum === 1) {
      allNotices.value = res.rows || []
    }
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
  dialogTitle.value = '发布公告'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function handleUpdate(row: CmsNotice) {
  if (!row.id) return
  const res = await getNotice(row.id)
  form.value = { ...createDefaultForm(), ...(res.data || {}) }
  dialogTitle.value = '编辑公告'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function submitForm() {
  await formRef.value?.validate()
  submitting.value = true
  try {
    if (form.value.id) {
      await updateNotice(form.value)
      proxy.$modal.msgSuccess('公告已更新')
    } else {
      await addNotice(form.value)
      proxy.$modal.msgSuccess('公告已保存')
    }
    open.value = false
    await Promise.all([getList(), loadStatsSummary()])
  } finally {
    submitting.value = false
  }
}

async function handleTogglePublish(row: CmsNotice) {
  const targetStatus = row.status === '1' ? '0' : '1'
  const action = targetStatus === '1' ? '发布' : '撤回'
  await proxy.$modal.confirm(`确认要「${action}」公告“${row.title}”吗？`)
  await changeNoticeStatus(row.id!, targetStatus)
  proxy.$modal.msgSuccess(`已${action}`)
  await Promise.all([getList(), loadStatsSummary()])
}

async function handleDelete(row: CmsNotice) {
  if (!row.id) return
  await proxy.$modal.confirm(`确认删除公告“${row.title}”吗？`)
  await delNotice([row.id])
  proxy.$modal.msgSuccess('删除成功')
  await Promise.all([getList(), loadStatsSummary()])
}

onMounted(() => {
  getList()
})
</script>

<style scoped lang="scss">
.content-page {
  background: #f5f7fa;
  min-height: calc(100vh - 84px);
  padding: 18px 20px;
}

.kpi-row {
  margin-bottom: 14px;
}

.kpi-card {
  background: #ffffff;
  border: 1px solid #eaedf2;
  border-radius: 10px;
  padding: 16px 20px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.02);
}

.kpi-label {
  font-size: 12px;
  color: #86909c;
  margin-bottom: 8px;
}

.kpi-value {
  font-size: 26px;
  font-weight: 700;
  color: #1d2129;
  line-height: 1.25;
  margin-bottom: 4px;

  &--success {
    color: #10b981;
  }

  &--warning {
    color: #f59e0b;
  }
}

.kpi-sub {
  font-size: 12px;
  color: #a9b2be;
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

.panel-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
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
    background: #e6f4ff;
  }

  &.is-active {
    background: #1677ff;
    color: #ffffff;
    font-weight: 500;
  }
}

.inline-search {
  width: 190px;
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

.notice-title-cell {
  line-height: 1.5;
}

.notice-title-line {
  display: flex;
  align-items: center;
  gap: 6px;
}

.top-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 4px;
  background: #fff2e8;
  color: #d4380d;
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
}

.notice-title-text {
  font-size: 13.5px;
  font-weight: 600;
  color: #1d2129;
}

.notice-summary-text {
  margin-top: 2px;
  font-size: 12px;
  color: #86909c;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.category-pill {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 500;
  background: #eff6ff;
  color: #2563eb;
}

.time-text {
  font-size: 12.5px;
  color: #86909c;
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
