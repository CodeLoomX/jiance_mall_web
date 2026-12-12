<template>
  <div class="app-container content-page">
    <!-- 顶部 3 张 KPI 概览卡（对齐设计稿 第 8 页） -->
    <el-row :gutter="16" class="kpi-row">
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">首页滚动栏总数</div>
          <div class="kpi-value">{{ stats.totalCount }}</div>
          <div class="kpi-sub">支持自定义排序与实时同步</div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">当前启用展示</div>
          <div class="kpi-value kpi-value--primary">{{ stats.enabledCount }}</div>
          <div class="kpi-sub">小程序首页 4.8 秒自动轮播</div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">当前首屏顺序</div>
          <div class="kpi-value kpi-value--order">{{ stats.firstScreenOrder }}</div>
          <div class="kpi-sub">支持序号调整实时生效</div>
        </div>
      </el-col>
    </el-row>

    <!-- 主列表卡片 -->
    <div class="panel-card">
      <div class="panel-header">
        <span class="panel-title">首页滚动栏列表</span>
        <div class="panel-header-right">
          <el-input
            v-model="queryParams.title"
            placeholder="搜索轮播标题..."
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
          <el-select
            v-model="queryParams.status"
            placeholder="全部状态"
            clearable
            size="small"
            class="inline-select"
            @change="handleQuery"
          >
            <el-option label="启用" value="1" />
            <el-option label="停用" value="0" />
          </el-select>
          <el-button
            type="primary"
            icon="Plus"
            class="brand-primary-btn"
            @click="handleAdd"
            v-hasPermi="['business:content:banner:add']"
          >新增轮播图</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="bannerList" class="modern-table">
        <el-table-column label="排序" prop="sortOrder" width="72" align="center">
          <template #default="{ row }">
            <span class="sort-badge">{{ row.sortOrder }}</span>
          </template>
        </el-table-column>

        <el-table-column label="轮播标题与副标题" min-width="250">
          <template #default="{ row }">
            <div class="title-cell">
              <div class="title-main">{{ row.title }}</div>
              <div v-if="row.subtitle" class="title-sub">{{ row.subtitle }}</div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="角标文案" min-width="215">
          <template #default="{ row }">
            <span v-if="row.badgeText" :class="['badge-text', badgeColorClass(row)]">
              {{ row.badgeText }}
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>

        <el-table-column label="点击跳转目标" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="jump-target-text">{{ formatJumpTarget(row) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="更新时间" width="150">
          <template #default="{ row }">
            <span class="time-text">{{ formatShortTime(row.updateTime || row.createTime) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <span :class="['status-dot', row.status === '1' ? 'is-active' : 'is-disabled']">
              <i class="dot" />
              {{ row.status === '1' ? '启用' : '停用' }}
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
                v-hasPermi="['business:content:banner:edit']"
              >编辑</button>
              <button
                type="button"
                :class="['op-link', row.status === '1' ? 'op-warning' : 'op-success']"
                @click="handleToggleStatus(row)"
                v-hasPermi="['business:content:banner:edit']"
              >{{ row.status === '1' ? '停用' : '启用' }}</button>
              <button
                type="button"
                class="op-link op-danger"
                @click="handleDelete(row)"
                v-hasPermi="['business:content:banner:remove']"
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

    <!-- 新增 / 编辑轮播图弹窗 -->
    <el-dialog :title="dialogTitle" v-model="open" width="620px" append-to-body>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="轮播主标题" prop="title">
          <el-input v-model="form.title" placeholder="例如：建策科技 · 企业简介" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="副标题文案" prop="subtitle">
          <el-input v-model="form.subtitle" placeholder="例如：专注 ICT 认证培训与企业云产品服务" maxlength="200" show-word-limit />
        </el-form-item>
        <el-form-item label="角标文案" prop="badgeText">
          <el-input v-model="form.badgeText" placeholder="例如：新三板挂牌 · 830868 / 市总工会授牌 · 省级重点扶持" maxlength="60" />
        </el-form-item>
        <el-form-item label="封面图片" prop="imageUrl">
          <div style="width: 100%">
            <image-upload v-model="form.imageUrl" :limit="1" :file-size="5" />
            <el-input v-model="form.imageUrl" placeholder="也可直接填写封面图片路径或 URL" class="mt-8" />
          </div>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="跳转目标" prop="jumpType">
              <el-select v-model="form.jumpType" placeholder="请选择点击跳转目标" style="width: 100%">
                <el-option v-for="item in JUMP_TYPE_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="卡片主题" prop="themeStyle">
              <el-select v-model="form.themeStyle" style="width: 100%">
                <el-option label="企业科技蓝 (blue)" value="blue" />
                <el-option label="工匠深靛鎏金 (red)" value="red" />
                <el-option label="认证深靛蓝 (indigo)" value="indigo" />
                <el-option label="云产品青绿 (teal)" value="teal" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item v-if="needsJumpTarget" label="目标参数" prop="jumpTarget">
          <el-input v-model="form.jumpTarget" placeholder="填写课程/商品 ID 或自定义小程序路径" maxlength="255" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="排序号" prop="sortOrder">
              <el-input-number v-model="form.sortOrder" :min="1" :max="999" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="展示状态" prop="status">
              <el-radio-group v-model="form.status">
                <el-radio value="1">启用</el-radio>
                <el-radio value="0">停用</el-radio>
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

<script setup lang="ts" name="ContentBanner">
import {
  addBanner,
  changeBannerStatus,
  delBanner,
  getBanner,
  listBanners,
  updateBanner
} from '@/api/content'
import type { BannerQueryParams, CmsBanner } from '@/types/api/content'

const JUMP_TYPE_OPTIONS = [
  { value: 'company_intro', label: '企业简介详情页', shortLabel: '企业简介' },
  { value: 'craftsman_intro', label: '工匠学院静态介绍页', shortLabel: '学院介绍' },
  { value: 'course_tab', label: '认证课程频道', shortLabel: '认证课程' },
  { value: 'product_tab', label: '产品商城频道', shortLabel: '产品商城' },
  { value: 'course_detail', label: '指定课程详情', shortLabel: '课程详情' },
  { value: 'product_detail', label: '指定商品详情', shortLabel: '商品详情' },
  { value: 'custom', label: '自定义小程序路径', shortLabel: '自定义页' }
]

const { proxy } = getCurrentInstance() as any

const loading = ref(false)
const submitting = ref(false)
const open = ref(false)
const dialogTitle = ref('')
const total = ref(0)
const bannerList = ref<CmsBanner[]>([])
const allBanners = ref<CmsBanner[]>([])
const formRef = ref()

const queryParams = reactive<BannerQueryParams>({
  pageNum: 1,
  pageSize: 20,
  title: undefined,
  jumpType: undefined,
  status: undefined
})

const createDefaultForm = (): CmsBanner => ({
  id: undefined,
  title: '',
  subtitle: '',
  badgeText: '',
  imageUrl: '/profile/banner/company.jpg',
  themeStyle: 'blue',
  jumpType: 'company_intro',
  jumpTarget: '',
  sortOrder: (allBanners.value.length || 0) + 1,
  status: '1'
})

const form = ref<CmsBanner>(createDefaultForm())

const needsJumpTarget = computed(() =>
  ['course_detail', 'product_detail', 'custom'].includes(form.value.jumpType)
)

const stats = computed(() => {
  const source = allBanners.value.length ? allBanners.value : bannerList.value
  const enabled = source
    .filter((item) => item.status === '1')
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999))
  const topTwo = enabled
    .slice(0, 2)
    .map((item) => {
      const matched = JUMP_TYPE_OPTIONS.find((opt) => opt.value === item.jumpType)
      return matched?.shortLabel || item.title
    })
  return {
    totalCount: source.length,
    enabledCount: enabled.length,
    firstScreenOrder: topTwo.length ? topTwo.join(' → ') : '暂无启用轮播'
  }
})

const rules = {
  title: [{ required: true, message: '轮播主标题不能为空', trigger: 'blur' }],
  imageUrl: [{ required: true, message: '请上传或填写封面图片地址', trigger: 'blur' }],
  jumpType: [{ required: true, message: '请选择点击跳转目标', trigger: 'change' }],
  jumpTarget: [
    {
      validator: (_rule: any, value: string, callback: (err?: Error) => void) => {
        if (needsJumpTarget.value && (!value || !value.trim())) {
          callback(new Error('当前跳转类型必须填写目标参数'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ]
}

function formatJumpTarget(row: CmsBanner) {
  const label = JUMP_TYPE_OPTIONS.find((i) => i.value === row.jumpType)?.label || row.jumpType || '-'
  return row.jumpTarget ? `${label} (${row.jumpTarget})` : label
}

function badgeColorClass(row: CmsBanner) {
  if (row.themeStyle === 'red' || row.jumpType === 'craftsman_intro') return 'badge-amber'
  if (row.themeStyle === 'indigo' || row.jumpType === 'course_tab') return 'badge-indigo'
  if (row.themeStyle === 'teal' || row.jumpType === 'product_tab') return 'badge-teal'
  return 'badge-blue'
}

function formatShortTime(val?: string) {
  if (!val) return '-'
  const formatted = proxy.parseTime(val, '{y}-{m}-{d} {h}:{i}')
  return formatted || val
}

async function loadStatsSummary() {
  try {
    const res = await listBanners({ pageNum: 1, pageSize: 100 })
    allBanners.value = res.rows || []
  } catch {
    // 忽略统计刷新失败
  }
}

async function getList() {
  loading.value = true
  try {
    const res = await listBanners(queryParams)
    bannerList.value = res.rows || []
    total.value = res.total || 0
    if (!queryParams.title && !queryParams.status && !queryParams.jumpType && queryParams.pageNum === 1) {
      allBanners.value = res.rows || []
    }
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
  dialogTitle.value = '新增轮播图'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function handleUpdate(row: CmsBanner) {
  if (!row.id) return
  const res = await getBanner(row.id)
  form.value = { ...createDefaultForm(), ...(res.data || {}) }
  dialogTitle.value = '编辑轮播图'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function submitForm() {
  await formRef.value?.validate()
  submitting.value = true
  try {
    if (form.value.id) {
      await updateBanner(form.value)
      proxy.$modal.msgSuccess('轮播图已更新')
    } else {
      await addBanner(form.value)
      proxy.$modal.msgSuccess('轮播图已新增')
    }
    open.value = false
    await Promise.all([getList(), loadStatsSummary()])
  } finally {
    submitting.value = false
  }
}

async function handleToggleStatus(row: CmsBanner) {
  const nextStatus = row.status === '1' ? '0' : '1'
  const text = nextStatus === '1' ? '启用' : '停用'
  await proxy.$modal.confirm(`确认要「${text}」轮播图“${row.title}”吗？`)
  await changeBannerStatus(row.id!, nextStatus)
  proxy.$modal.msgSuccess(`已${text}`)
  await Promise.all([getList(), loadStatsSummary()])
}

async function handleDelete(row: CmsBanner) {
  if (!row.id) return
  await proxy.$modal.confirm(`确认删除轮播图“${row.title}”吗？删除后小程序首页将立即同步移除。`)
  await delBanner([row.id])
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

  &--primary {
    color: #1677ff;
  }

  &--order {
    font-size: 17px;
    padding: 5px 0;
    color: #1e3a8a;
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

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: #1d2129;
}

.panel-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.inline-search {
  width: 190px;
}

.inline-select {
  width: 108px;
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

.title-cell {
  line-height: 1.45;
}

.title-main {
  font-size: 13.5px;
  font-weight: 600;
  color: #1d2129;
}

.title-sub {
  margin-top: 2px;
  font-size: 12px;
  color: #86909c;
}

.badge-text {
  font-size: 12.5px;
  font-weight: 500;
}

.badge-blue {
  color: #1677ff;
}

.badge-amber {
  color: #d97706;
}

.badge-indigo {
  color: #4f46e5;
}

.badge-teal {
  color: #0d9488;
}

.jump-target-text {
  font-size: 13px;
  color: #4e5969;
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

.text-muted {
  color: #a9b2be;
}

.mt-8 {
  margin-top: 8px;
}
</style>
