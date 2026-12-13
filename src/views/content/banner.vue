<template>
  <div class="app-container content-page">
    <!-- 顶部 3 张 KPI 概览卡 -->
    <el-row :gutter="16" class="kpi-row">
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">首页滚动栏总数</div>
          <div class="kpi-value">{{ stats.total ?? 0 }}</div>
          <div class="kpi-sub">列表支持一键上移 / 下移 / 置顶调序</div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">已启用轮播</div>
          <div class="kpi-value kpi-value--primary">{{ stats.enabled ?? 0 }}</div>
          <div class="kpi-sub">小程序首页 4.8 秒自动轮播</div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="kpi-card">
          <div class="kpi-label">当前首屏顺序</div>
          <div class="kpi-value kpi-value--order">{{ stats.firstScreenOrder ?? '—' }}</div>
          <div class="kpi-sub">调整顺序后实时同步小程序</div>
        </div>
      </el-col>
    </el-row>

    <!-- 主列表卡片 -->
    <div class="panel-card">
      <div class="panel-header">
        <div>
          <span class="panel-title">首页滚动栏列表</span>
          <span v-if="isFiltered" class="filter-sort-tip">（清空筛选后可上下移动调整顺序）</span>
        </div>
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
          >
            新增轮播图
          </el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="bannerList" class="modern-table">
        <el-table-column label="展示顺序" width="168">
          <template #default="{ row, $index }">
            <div class="order-cell">
              <span class="sort-badge">{{ row.sortOrder }}</span>
              <div v-if="!isFiltered" class="order-btns" v-hasPermi="['business:content:banner:edit']">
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

        <el-table-column label="轮播标题与副标题" min-width="240">
          <template #default="{ row }">
            <div class="title-cell">
              <div class="title-main">{{ row.title || '（无标题纯图轮播）' }}</div>
              <div v-if="row.subtitle" class="title-sub">{{ row.subtitle }}</div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="角标文案" min-width="180">
          <template #default="{ row }">
            <span v-if="row.badgeText" :class="['badge-text', badgeColorClass(row)]">
              {{ row.badgeText }}
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>

        <el-table-column label="点击跳转目标" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <span :class="['jump-target-text', row.invalidReason ? 'is-invalid' : '']">
              {{ formatJumpTarget(row) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="更新时间" width="146">
          <template #default="{ row }">
            <span class="time-text">{{ formatShortTime(row.updateTime || row.createTime) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="86">
          <template #default="{ row }">
            <span :class="['status-dot', row.status === '1' ? 'is-active' : 'is-disabled']">
              <i class="dot" />
              {{ row.status === '1' ? '启用' : '停用' }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <div class="action-links">
              <button
                type="button"
                class="op-link op-primary"
                @click="handleUpdate(row)"
                v-hasPermi="['business:content:banner:edit']"
              >
                {{ row.invalidReason ? '重新选择' : '编辑' }}
              </button>
              <button
                type="button"
                :class="['op-link', row.status === '1' ? 'op-warning' : 'op-success']"
                @click="handleToggleStatus(row)"
                v-hasPermi="['business:content:banner:edit']"
              >
                {{ row.status === '1' ? '停用' : '启用' }}
              </button>
              <button
                type="button"
                class="op-link op-danger"
                @click="handleDelete(row)"
                v-hasPermi="['business:content:banner:remove']"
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

    <!-- 新增 / 编辑轮播图弹窗 -->
    <el-dialog :title="dialogTitle" v-model="open" width="640px" append-to-body>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-form-item label="轮播主标题（选填，留空在小程序自动收起）" prop="title">
          <el-input v-model="form.title" placeholder="例如：建策科技 · 企业简介" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="副标题说明（选填）" prop="subtitle">
          <el-input
            v-model="form.subtitle"
            placeholder="例如：专注 ICT 认证培训与企业云产品服务"
            maxlength="200"
            show-word-limit
          />
        </el-form-item>
        <el-row :gutter="14">
          <el-col :span="13">
            <el-form-item label="顶部胶囊角标（选填）" prop="badgeText">
              <el-input v-model="form.badgeText" placeholder="例如：新三板挂牌 · 830868" maxlength="60" />
            </el-form-item>
          </el-col>
          <el-col :span="11">
            <el-form-item label="卡片配色主题" prop="themeStyle">
              <el-select v-model="form.themeStyle" style="width: 100%">
                <el-option label="企业科技蓝" value="blue" />
                <el-option label="工匠深靛鎏金" value="red" />
                <el-option label="认证深靛蓝" value="indigo" />
                <el-option label="云产品青绿" value="teal" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="背景封面图" prop="imageUrl">
          <div style="width: 100%">
            <image-upload v-model="form.imageUrl" :limit="1" :file-size="5" :is-show-tip="false" />
            <el-input
              v-model="form.imageUrl"
              placeholder="也可直接填写图片路径，如 /profile/banner/company.jpg"
              class="mt-8"
            />
          </div>
        </el-form-item>

        <el-row :gutter="14">
          <el-col :span="needsJumpTarget ? 11 : 14">
            <el-form-item label="点击跳转目标" prop="jumpType">
              <el-select
                v-model="form.jumpType"
                @change="form.jumpTarget = ''"
                placeholder="请选择点击跳转目标"
                style="width: 100%"
              >
                <el-option
                  v-for="item in JUMP_TYPE_OPTIONS"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col v-if="needsJumpTarget" :span="13">
            <el-form-item label="具体关联项（支持关键字搜索）" prop="jumpTarget">
              <el-select v-model="form.jumpTarget" filterable placeholder="搜索并选择" style="width: 100%">
                <el-option v-for="t in filteredTargets" :key="t.target" :label="t.label" :value="t.target" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col v-else :span="10">
            <el-form-item label="展示状态" prop="status">
              <el-radio-group v-model="form.status">
                <el-radio value="1">启用</el-radio>
                <el-radio value="0">停用</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item v-if="needsJumpTarget" label="展示状态" prop="status">
          <el-radio-group v-model="form.status">
            <el-radio value="1">启用（立即在小程序首页轮播）</el-radio>
            <el-radio value="0">停用</el-radio>
          </el-radio-group>
        </el-form-item>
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
  bannerTargets,
  changeBannerStatus,
  contentStats,
  delBanner,
  getBanner,
  listBanners,
  moveBanner,
  updateBanner
} from '@/api/content'
import type { BannerQueryParams, BannerTarget, CmsBanner } from '@/types/api/content'

const JUMP_TYPE_OPTIONS = [
  { value: 'company_intro', label: '企业简介详情页' },
  { value: 'craftsman_intro', label: '工匠学院介绍页' },
  { value: 'course_tab', label: '全部认证课程频道' },
  { value: 'product_tab', label: '产品商城频道' },
  { value: 'course_category', label: '指定认证类别' },
  { value: 'course_detail', label: '指定认证课程详情' },
  { value: 'notice_detail', label: '指定有效公告详情' }
]

const targets = ref<BannerTarget[]>([])
const filteredTargets = computed(() => targets.value.filter((t) => t.kind === form.value.jumpType))
async function loadTargets() {
  targets.value = (await bannerTargets()).data || []
}

const { proxy } = getCurrentInstance() as any

const loading = ref(false)
const submitting = ref(false)
const moving = ref(false)
const open = ref(false)
const dialogTitle = ref('')
const total = ref(0)
const bannerList = ref<CmsBanner[]>([])
const formRef = ref()

const queryParams = reactive<BannerQueryParams>({
  pageNum: 1,
  pageSize: 20,
  title: undefined,
  jumpType: undefined,
  status: undefined
})

const isFiltered = computed(() => !!(queryParams.title?.trim() || queryParams.status))

function isFirst(index: number) {
  return (queryParams.pageNum || 1) === 1 && index === 0
}

function isLast(index: number) {
  return ((queryParams.pageNum || 1) - 1) * (queryParams.pageSize || 20) + index >= total.value - 1
}

const createDefaultForm = (): CmsBanner => ({
  id: undefined,
  title: '',
  subtitle: '',
  badgeText: '',
  imageUrl: '',
  themeStyle: 'blue',
  jumpType: 'company_intro',
  jumpTarget: '',
  sortOrder: undefined,
  status: '1'
})

const form = ref<CmsBanner>(createDefaultForm())

const needsJumpTarget = computed(() =>
  ['course_category', 'course_detail', 'notice_detail'].includes(form.value.jumpType)
)

const stats = ref<Record<string, any>>({})
const rules = {
  imageUrl: [{ required: true, message: '请上传或填写封面图片地址', trigger: 'blur' }],
  jumpType: [{ required: true, message: '请选择点击跳转目标', trigger: 'change' }],
  jumpTarget: [
    {
      validator: (_rule: any, value: string, callback: (err?: Error) => void) => {
        if (needsJumpTarget.value && (!value || !value.trim())) {
          callback(new Error('请选择具体关联目标'))
        } else {
          callback()
        }
      },
      trigger: 'change'
    }
  ]
}

function formatJumpTarget(row: CmsBanner) {
  return row.invalidReason || row.targetLabel || '待修正'
}

function badgeColorClass(row: CmsBanner) {
  if (row.themeStyle === 'red') return 'badge-amber'
  if (row.themeStyle === 'indigo') return 'badge-indigo'
  if (row.themeStyle === 'teal') return 'badge-teal'
  return 'badge-blue'
}

function formatShortTime(val?: string) {
  if (!val) return '-'
  return proxy.parseTime(val, '{y}-{m}-{d} {h}:{i}') || val
}

async function getList() {
  loading.value = true
  try {
    const [res, summary] = await Promise.all([listBanners(queryParams), contentStats('banner')])
    stats.value = summary.data || {}
    bannerList.value = res.rows || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

function handleQuery() {
  queryParams.pageNum = 1
  getList()
}

async function handleMove(row: CmsBanner, direction: 'top' | 'up' | 'down') {
  if (!row.id || moving.value) return
  moving.value = true
  try {
    await moveBanner(row.id, direction)
    proxy.$modal.msgSuccess('轮播顺序已更新')
    await getList()
  } finally {
    moving.value = false
  }
}

function handleAdd() {
  loadTargets()
  form.value = createDefaultForm()
  dialogTitle.value = '新增轮播图'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function handleUpdate(row: CmsBanner) {
  if (!row.id) return
  await loadTargets()
  const res = await getBanner(row.id)
  form.value = { ...createDefaultForm(), ...(res.data || {}), sortOrder: undefined }
  dialogTitle.value = '编辑轮播图'
  open.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function submitForm() {
  await formRef.value?.validate()
  submitting.value = true
  try {
    const payload = { ...form.value, sortOrder: undefined }
    if (payload.id) {
      await updateBanner(payload)
      proxy.$modal.msgSuccess('轮播图已更新')
    } else {
      await addBanner(payload)
      proxy.$modal.msgSuccess('轮播图已新增')
    }
    open.value = false
    await getList()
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
  await getList()
}

async function handleDelete(row: CmsBanner) {
  if (!row.id) return
  await proxy.$modal.confirm(`确认删除轮播图“${row.title}”吗？删除后其余轮播将自动补齐连续序号。`)
  await delBanner([row.id])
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
    font-size: 16px;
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

.filter-sort-tip {
  font-size: 12px;
  color: #94a3b8;
  margin-left: 6px;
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

  &.is-invalid {
    color: #e11d48;
    font-weight: 500;
  }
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

.sim-home {
  &__search {
    background: #ffffff;
    border-radius: 999px;
    padding: 7px 12px;
    font-size: 11.5px;
    color: #86909c;
    margin-bottom: 10px;
    border: 1px solid #eef1f6;
  }
}

.sim-banner-card {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  min-height: 142px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(13, 43, 107, 0.16);

  &.theme-blue {
    background: linear-gradient(135deg, #0c2766 0%, #1546a3 55%, #2364d2 100%);
  }

  &.theme-red {
    background: linear-gradient(135deg, #131c36 0%, #1d2b53 58%, #283b6e 100%);
  }

  &.theme-indigo {
    background: linear-gradient(135deg, #1e286e 0%, #34449e 60%, #4b5cc4 100%);
  }

  &.theme-teal {
    background: linear-gradient(135deg, #0b4f5a 0%, #0d7a7f 60%, #149e99 100%);
  }

  &__bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.65;
  }

  &__scrim {
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, rgba(10, 32, 86, 0.76) 0%, rgba(10, 32, 86, 0.25) 65%, transparent 100%);

    &.is-gold {
      background: linear-gradient(90deg, rgba(15, 23, 52, 0.88) 0%, rgba(22, 34, 70, 0.5) 70%, rgba(22, 34, 70, 0.25) 100%);
    }
  }

  &__content {
    position: relative;
    z-index: 2;
    max-width: 84%;
  }

  &__badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.18);
    border: 1px solid rgba(255, 255, 255, 0.26);
    color: #e6f0ff;
    font-size: 10px;
    margin-bottom: 6px;

    &.is-gold {
      background: rgba(243, 200, 103, 0.18);
      border-color: rgba(243, 200, 103, 0.42);
      color: #f4d17a;
    }
  }

  &__title {
    font-size: 16px;
    font-weight: 700;
    line-height: 1.3;
    margin-bottom: 4px;
  }

  &__sub {
    font-size: 11.5px;
    color: rgba(255, 255, 255, 0.88);
    margin-bottom: 10px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__cta {
    display: inline-flex;
    align-items: center;
    padding: 4px 11px;
    border-radius: 999px;
    background: rgba(22, 119, 255, 0.88);
    border: 1px solid rgba(147, 197, 253, 0.45);
    font-size: 11px;
    font-weight: 600;

    &.is-gold {
      background: rgba(243, 200, 103, 0.22);
      border-color: rgba(243, 200, 103, 0.55);
      color: #f6d580;
    }
  }
}

.sim-jump-explain {
  margin-top: 12px;
  background: #ffffff;
  border: 1px solid #ebeef5;
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 12px;
  line-height: 1.5;

  .k {
    color: #86909c;
  }

  .v {
    color: #1677ff;
    font-weight: 600;
  }
}
</style>
