<template>
  <div class="app-container content-page">
    <!-- 顶部 3 张 KPI 概览卡 -->
    <el-row :gutter="16" class="kpi-row">
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">公告总数</div>
          <div class="kpi-value">{{ stats.total ?? 0 }}</div>
          <div class="kpi-sub">覆盖开班通知与学院动态</div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">展示中公告</div>
          <div class="kpi-value kpi-value--success">{{ stats.active ?? 0 }}</div>
          <div class="kpi-sub">实时同步小程序端展示</div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">展示中置顶公告</div>
          <div class="kpi-value kpi-value--warning">{{ stats.pinned ?? 0 }}</div>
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
          >
            全部
          </button>
          <button
            v-for="item in categories"
            :key="item.code"
            type="button"
            :class="['pill-tab', { 'is-active': queryParams.category === item.code }]"
            @click="selectCategory(item.code)"
          >
            {{ item.name }}
          </button>
        </div>

        <div class="panel-header-right">
          <el-select
            v-model="queryParams.phase"
            clearable
            placeholder="全部状态"
            style="width: 125px"
            @change="handleQuery"
          >
            <el-option v-for="(label, key) in phases" :key="key" :label="label" :value="key" />
          </el-select>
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
            plain
            icon="Setting"
            @click="openCategoryManager"
            v-hasPermi="['business:content:notice:edit']"
          >
            分类管理
          </el-button>
          <el-button
            type="primary"
            icon="Plus"
            class="brand-primary-btn"
            @click="handleAdd"
            v-hasPermi="['business:content:notice:add']"
          >
            发布公告
          </el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="noticeList" class="modern-table">
        <el-table-column label="公告标题与内容摘要" min-width="310">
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

        <el-table-column label="分类" width="120">
          <template #default="{ row }">
            <span class="category-pill">{{ row.categoryName || categoryLabel(row.category) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="发布时间" width="150">
          <template #default="{ row }">
            <span class="time-text">{{ row.publishTime ? formatShortTime(row.publishTime) : '-' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="有效期至" width="156">
          <template #default="{ row }">
            <span class="time-text">{{ row.expireTime ? formatShortTime(row.expireTime) : '长期有效' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <span :class="['status-dot', row.phase === 'active' ? 'is-active' : 'is-disabled']">
              <i class="dot" />
              {{ phases[row.phase || 'draft'] }}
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
                v-hasPermi="['business:content:notice:edit']"
              >
                编辑
              </button>
              <button
                type="button"
                :class="['op-link', row.status === '1' ? 'op-warning' : 'op-success']"
                @click="handleTogglePublish(row)"
                v-hasPermi="['business:content:notice:edit']"
              >
                {{ row.status === '1' ? '撤回' : '发布' }}
              </button>
              <button
                type="button"
                class="op-link op-danger"
                @click="handleDelete(row)"
                v-hasPermi="['business:content:notice:remove']"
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

    <!-- 新增 / 编辑公告弹窗 -->
    <el-dialog :title="dialogTitle" v-model="open" width="660px" append-to-body>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-form-item label="公告标题" prop="title">
          <el-input v-model="form.title" placeholder="请输入公告标题" maxlength="150" show-word-limit />
        </el-form-item>

        <el-row :gutter="14">
          <el-col :span="12">
            <el-form-item label="公告分类" prop="category">
              <el-select v-model="form.category" placeholder="请选择公告分类" style="width: 100%">
                <el-option
                  v-for="item in selectableCategories"
                  :key="item.code"
                  :label="item.status === '0' ? `${item.name}（已停用）` : item.name"
                  :value="item.code!"
                  :disabled="item.status === '0' && item.code !== form.category"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="首页置顶展示" prop="isTop">
              <el-switch
                v-model="form.isTop"
                :active-value="1"
                :inactive-value="0"
                active-text="置顶优先轮播"
                inactive-text="普通"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="发布方式">
          <el-radio-group v-model="form.publishMode">
            <el-radio value="draft">存为草稿</el-radio>
            <el-radio value="now">立即发布</el-radio>
            <el-radio value="scheduled">定时发布</el-radio>
            <el-radio v-if="form.phase === 'active'" value="keep">保留原发布时间</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-row :gutter="14">
          <el-col v-if="form.publishMode === 'scheduled'" :span="12">
            <el-form-item label="定时生效时间（北京时间）">
              <el-date-picker
                type="datetime"
                v-model="form.publishTime"
                value-format="YYYY-MM-DD HH:mm:ss"
                placeholder="请选择生效时间"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="form.publishMode === 'scheduled' ? 12 : 24">
            <el-form-item label="有效期截止时间（留空表示长期有效）" prop="expireTime">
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

        <el-form-item label="摘要导语（选填，展示在正文上方高亮提示框）" prop="summary">
          <el-input
            v-model="form.summary"
            type="textarea"
            :rows="2"
            maxlength="300"
            show-word-limit
            placeholder="用一两句话概括公告要点"
          />
        </el-form-item>

        <el-form-item label="公告完整正文" prop="content">
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="6"
            placeholder="请输入公告完整正文内容（支持换行分段）"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="open = false">取 消</el-button>
        <el-button type="primary" class="brand-primary-btn" :loading="submitting" @click="submitForm">保 存</el-button>
      </template>
    </el-dialog>

    <!-- 公告分类管理弹窗 -->
    <el-dialog title="公告分类管理" v-model="catDialogOpen" width="760px" append-to-body>
      <div class="cat-add-bar">
        <el-input
          v-model="newCatForm.name"
          placeholder="输入新分类名称（如：活动通知、放假安排）"
          maxlength="40"
          clearable
          style="flex: 1"
          @keyup.enter="handleCreateCategory"
        />
        <el-input
          v-model="newCatForm.code"
          placeholder="编码（选填，留空自动生成）"
          maxlength="30"
          clearable
          style="width: 210px"
          @keyup.enter="handleCreateCategory"
        />
        <el-button type="primary" class="brand-primary-btn" :loading="catSubmitting" @click="handleCreateCategory">
          新增分类
        </el-button>
      </div>

      <el-table v-loading="catLoading" :data="categories" class="modern-table" size="small">
        <el-table-column label="顺序" width="146">
          <template #default="{ row, $index }">
            <div class="order-cell">
              <span class="sort-badge">{{ row.sortOrder }}</span>
              <div class="order-btns">
                <el-button
                  link
                  type="primary"
                  icon="Top"
                  :disabled="catMoving || $index === 0"
                  @click="handleMoveCategory(row, 'up')"
                />
                <el-button
                  link
                  type="primary"
                  icon="Bottom"
                  :disabled="catMoving || $index === categories.length - 1"
                  @click="handleMoveCategory(row, 'down')"
                />
                <el-button
                  v-if="$index > 0"
                  link
                  type="primary"
                  size="small"
                  :disabled="catMoving"
                  @click="handleMoveCategory(row, 'top')"
                >
                  置顶
                </el-button>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="分类名称" min-width="180">
          <template #default="{ row }">
            <el-input
              v-if="editingCatCode === row.code"
              v-model="editingCatName"
              size="small"
              maxlength="40"
              @keyup.enter="handleSaveCategoryEdit(row)"
            />
            <span v-else class="cat-name-text">{{ row.name }}</span>
          </template>
        </el-table-column>

        <el-table-column label="编码" prop="code" width="130" />

        <el-table-column label="公告数量" width="110" align="center">
          <template #default="{ row }">
            <button
              v-if="(row.noticeCount ?? 0) > 0"
              type="button"
              class="op-link op-primary"
              title="点击查看该分类下的公告"
              @click="viewCategoryNotices(row)"
            >
              {{ row.noticeCount }} 条
            </button>
            <span v-else class="text-muted">0 条</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.status === '1'"
              size="small"
              @change="(val) => handleToggleCategoryStatus(row, !!val)"
            />
          </template>
        </el-table-column>

        <el-table-column label="操作" width="128" fixed="right">
          <template #default="{ row }">
            <div class="action-links">
              <template v-if="editingCatCode === row.code">
                <button type="button" class="op-link op-primary" @click="handleSaveCategoryEdit(row)">保存</button>
                <button type="button" class="op-link" @click="editingCatCode = ''">取消</button>
              </template>
              <template v-else>
                <button type="button" class="op-link op-primary" @click="startEditCategory(row)">改名</button>
                <el-tooltip
                  v-if="(row.noticeCount ?? 0) > 0"
                  :content="`该分类下还有 ${row.noticeCount} 条公告，需先修改或删除对应公告后再删除`"
                  placement="top"
                >
                  <button type="button" class="op-link op-disabled" disabled>删除</button>
                </el-tooltip>
                <button v-else type="button" class="op-link op-danger" @click="handleDeleteCategory(row)">删除</button>
              </template>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts" name="ContentNotice">
import {
  addNotice,
  addNoticeCategory,
  changeNoticeStatus,
  contentStats,
  delNotice,
  delNoticeCategory,
  getNotice,
  listNoticeCategories,
  listNotices,
  moveNoticeCategory,
  updateNotice,
  updateNoticeCategory
} from '@/api/content'
import type { CmsNotice, CmsNoticeCategory, NoticeQueryParams } from '@/types/api/content'

const phases: Record<string, string> = { draft: '未发布', pending: '待生效', active: '展示中', expired: '已过期' }
const categories = ref<CmsNoticeCategory[]>([])
const catDialogOpen = ref(false)
const catLoading = ref(false)
const catSubmitting = ref(false)
const catMoving = ref(false)
const newCatForm = reactive({ name: '', code: '' })
const editingCatCode = ref('')
const editingCatName = ref('')

const selectableCategories = computed(() =>
  categories.value.filter((c) => c.status === '1' || c.code === form.value.category)
)

const { proxy } = getCurrentInstance() as any

const loading = ref(false)
const submitting = ref(false)
const open = ref(false)
const dialogTitle = ref('')
const total = ref(0)
const noticeList = ref<CmsNotice[]>([])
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
  category: categories.value.find((c) => c.status === '1')?.code || 'class_open',
  summary: '',
  content: '',
  isTop: 0,
  publishTime: undefined,
  expireTime: undefined,
  publishMode: 'draft',
  status: '0'
})

const form = ref<CmsNotice>(createDefaultForm())
const stats = ref<Record<string, any>>({})

const rules = {
  title: [{ required: true, message: '公告标题不能为空', trigger: 'blur' }],
  category: [{ required: true, message: '请选择公告分类', trigger: 'change' }],
  content: [{ required: true, message: '公告正文不能为空', trigger: 'blur' }]
}

function categoryLabel(category?: string) {
  return categories.value.find((i) => i.code === category)?.name || category || '-'
}

function formatShortTime(val?: string) {
  if (!val) return '-'
  return proxy.parseTime(val, '{y}-{m}-{d} {h}:{i}') || val
}

async function loadCategories() {
  catLoading.value = true
  try {
    const res = await listNoticeCategories()
    categories.value = res.data || []
  } finally {
    catLoading.value = false
  }
}

function openCategoryManager() {
  editingCatCode.value = ''
  newCatForm.name = ''
  newCatForm.code = ''
  catDialogOpen.value = true
  loadCategories()
}

function viewCategoryNotices(row: CmsNoticeCategory) {
  catDialogOpen.value = false
  selectCategory(row.code)
}

async function handleCreateCategory() {
  const name = newCatForm.name.trim()
  if (!name) {
    proxy.$modal.msgWarning('请输入分类名称')
    return
  }
  catSubmitting.value = true
  try {
    await addNoticeCategory({
      name,
      code: newCatForm.code.trim() || undefined,
      status: '1'
    })
    proxy.$modal.msgSuccess('公告分类已新增')
    newCatForm.name = ''
    newCatForm.code = ''
    await loadCategories()
  } finally {
    catSubmitting.value = false
  }
}

function startEditCategory(row: CmsNoticeCategory) {
  editingCatCode.value = row.code || ''
  editingCatName.value = row.name || ''
}

async function handleSaveCategoryEdit(row: CmsNoticeCategory) {
  if (!row.code) return
  const name = editingCatName.value.trim()
  if (!name) {
    proxy.$modal.msgWarning('分类名称不能为空')
    return
  }
  await updateNoticeCategory(row.code, { name, status: row.status })
  proxy.$modal.msgSuccess('分类名称已更新')
  editingCatCode.value = ''
  await Promise.all([loadCategories(), getList()])
}

async function handleToggleCategoryStatus(row: CmsNoticeCategory, enabled: boolean) {
  if (!row.code) return
  await updateNoticeCategory(row.code, { name: row.name, status: enabled ? '1' : '0' })
  proxy.$modal.msgSuccess(enabled ? '已启用' : '已停用')
  await loadCategories()
}

async function handleMoveCategory(row: CmsNoticeCategory, direction: 'top' | 'up' | 'down') {
  if (!row.code || catMoving.value) return
  catMoving.value = true
  try {
    await moveNoticeCategory(row.code, direction)
    await loadCategories()
  } finally {
    catMoving.value = false
  }
}

async function handleDeleteCategory(row: CmsNoticeCategory) {
  if (!row.code) return
  await proxy.$modal.confirm(`确认删除公告分类“${row.name}”吗？`)
  await delNoticeCategory(row.code)
  proxy.$modal.msgSuccess('删除成功')
  if (queryParams.category === row.code) {
    queryParams.category = undefined
  }
  await Promise.all([loadCategories(), getList()])
}

async function getList() {
  loading.value = true
  try {
    const [res, summary, catRes] = await Promise.all([
      listNotices(queryParams),
      contentStats('notice'),
      listNoticeCategories()
    ])
    categories.value = catRes.data || []
    stats.value = summary.data || {}
    noticeList.value = res.rows || []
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
  dialogTitle.value = '发布公告'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function handleUpdate(row: CmsNotice) {
  if (!row.id) return
  const res = await getNotice(row.id)
  form.value = { ...createDefaultForm(), ...(res.data || {}) }
  form.value.publishMode =
    row.phase === 'active'
      ? 'keep'
      : row.phase === 'pending'
        ? 'scheduled'
        : row.phase === 'expired'
          ? 'now'
          : 'draft'
  dialogTitle.value = '编辑公告'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function submitForm() {
  await formRef.value?.validate()
  if (form.value.publishMode === 'scheduled' && !form.value.publishTime) return proxy.$modal.msgError('请选择生效时间')
  form.value.status = form.value.publishMode === 'draft' ? '0' : '1'
  if (form.value.publishMode === 'now' || form.value.publishMode === 'draft') form.value.publishTime = undefined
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
    await getList()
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
  await getList()
}

async function handleDelete(row: CmsNotice) {
  if (!row.id) return
  await proxy.$modal.confirm(`确认删除公告“${row.title}”吗？`)
  await delNotice([row.id])
  proxy.$modal.msgSuccess('删除成功')
  await getList()
}

onMounted(getList)
</script>

<style scoped lang="scss">
.content-page {
  background: #f5f7fa;
  min-height: calc(100vh - 84px);
  padding: 18px 20px;
}

.mt-10 {
  margin-top: 10px;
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

  &.op-disabled {
    color: #c0c4cc;
    cursor: not-allowed;

    &:hover {
      opacity: 1;
    }
  }
}

.text-muted {
  color: #94a3b8;
  font-size: 12.5px;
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

.cat-add-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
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
  min-width: 24px;
  height: 24px;
  border-radius: 6px;
  background: #edf4ff;
  color: #1677ff;
  font-size: 12px;
  font-weight: 700;
}

.order-btns {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.cat-name-text {
  font-weight: 500;
  color: #1d2129;
}

/* ==================== 右侧实时手机预览 ==================== */
.live-preview-pane {
  background: #f8fafc;
  border: 1px solid #ebeef5;
  border-radius: 12px;
  padding: 14px 10px;

  &__label {
    text-align: center;
    font-size: 12.5px;
    font-weight: 600;
    color: #475569;
    margin-bottom: 10px;
  }
}

.sim-scene-tag {
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 6px;
}

.sim-notice-strip {
  background: #ffffff;
  border: 1px solid #edf0f5;
  border-radius: 8px;
  padding: 7px 10px;
  display: flex;
  align-items: center;
  gap: 6px;

  .strip-tag {
    flex-shrink: 0;
    padding: 1px 6px;
    border-radius: 4px;
    background: #e6f4ff;
    color: #1677ff;
    font-size: 10px;
    font-weight: 600;

    &.is-top {
      background: #fff2e8;
      color: #d4380d;
    }
  }

  .strip-title {
    flex: 1;
    font-size: 11.5px;
    color: #1d2129;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .strip-more {
    flex-shrink: 0;
    font-size: 10.5px;
    color: #86909c;
  }
}

.sim-notice-article {
  background: #ffffff;
  border: 1px solid #eaedf2;
  border-radius: 12px;
  padding: 14px;

  &__badges {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;

    .top-tag {
      padding: 1px 6px;
      border-radius: 4px;
      background: #fff2e8;
      color: #d4380d;
      font-size: 10px;
      font-weight: 600;
    }

    .cat-tag {
      padding: 1px 6px;
      border-radius: 4px;
      background: #e6f4ff;
      color: #1677ff;
      font-size: 10px;
    }
  }

  &__title {
    font-size: 15px;
    font-weight: 700;
    color: #1d2129;
    line-height: 1.45;
  }

  &__meta {
    margin-top: 8px;
    padding-bottom: 10px;
    border-bottom: 1px solid #f2f3f5;
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 11px;
    color: #86909c;
  }

  &__summary {
    margin-top: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    background: #f7f8fa;
    border-left: 3px solid #1677ff;
    font-size: 11.5px;
    line-height: 1.6;
    color: #4e5969;

    .sum-label {
      font-size: 10.5px;
      font-weight: 700;
      color: #1677ff;
      margin-bottom: 2px;
    }
  }

  &__body {
    margin-top: 12px;
    font-size: 12.5px;
    line-height: 1.8;
    color: #1d2129;
    white-space: pre-wrap;
  }
}
</style>
