<template>
  <div class="ops-page">
    <Workspace
      title="课程管理"
      :columns="['课程名称', '授课安排', '学费', '上架状态']"
      :widths="['', '23%', '16%', '15%']"
      action-width="236px"
      v-model:page="page"
      v-model:size="size"
      :total="total"
      :loading="loading"
      :busy="busy"
      :failed="failed"
      :sortable="can(permission + 'edit') && (total > 1 || sorting || !!filtered)"
      :sorting="sorting"
      sort-label="课程"
      @sort="sortMode"
      @load="load"
      @search="search"
      @reset="clearFilters"
    >
      <template #actions>
        <EnrollmentPolicy v-if="can(permission + 'edit')" />
        <el-button v-if="can(permission + 'add')" type="primary" icon="Plus" @click="edit()">新增课程</el-button>
      </template>
      <template #filters>
        <el-input v-model.trim="query.name" clearable placeholder="搜索课程名称或简称" @clear="search" />
        <el-select v-model="query.category" placeholder="全部认证类别" clearable filterable @change="search">
          <el-option v-for="c in categories" :key="c.code" :value="c.code!" :label="c.name" />
        </el-select>
        <el-select v-model="query.status" clearable placeholder="全部状态" @change="search">
          <el-option value="1" label="已上架" /><el-option value="0" label="已下架" />
        </el-select>
        <el-select v-model="query.onlinePayEnabled" clearable placeholder="支付设置" @change="search">
          <el-option :value="true" label="已开启" /><el-option :value="false" label="已关闭" />
        </el-select>
        <el-select v-model="query.isHomeRecommend" clearable placeholder="首页推荐" @change="search">
          <el-option :value="1" label="已推荐" /><el-option :value="0" label="未推荐" />
        </el-select>
      </template>
      <tr v-for="(row, i) in rows" :key="row.id">
        <td>
          <div class="ops-record">
            <el-image
              v-if="row.coverUrl || row.categoryIcon"
              :src="media(row.coverUrl || row.categoryIcon)"
              fit="contain"
              class="ops-thumb"
            />
            <div>
              <div class="ops-name">{{ row.name }}</div>
              <small
                >{{ row.categoryName || '类别已失效'
                }}<template v-if="row.isHomeRecommend"> · {{ rank(row) }}</template></small
              >
            </div>
          </div>
        </td>
        <td data-label="授课安排">
          {{ row.hoursDesc || '课时待补全'
          }}<small>{{ [row.teachingMode, row.classType].filter(Boolean).join(' · ') }}</small>
        </td>
        <td data-label="学费">
          {{ currency.format(row.priceFen / 100) }}<small>{{ purchaseMode(row.onlinePayEnabled) }}</small>
        </td>
        <td data-label="上架状态">
          <span class="ops-status" :class="{ live: row.status === '1' }">{{
            row.status === '1' ? '已上架' : '已下架'
          }}</span>
        </td>
        <td>
          <RowOrder
            v-if="sorting"
            :first="page === 1 && i === 0"
            :last="(page - 1) * size + Number(i) + 1 === total"
            @move="(d: Direction) => move(Number(i), d, () => moveCourse(row.id!, d))"
          />
          <SaleActions
            v-else
            type="course"
            @toggle="toggle(row)"
            @remove="drop(row)"
            :row="row"
            @edit="edit(row)"
            @manual="manual?.start(undefined, $event)"
          />
        </td>
      </tr>
    </Workspace>
    <ManualOrder ref="manual" @saved="load" />
    <EditorPanel
      v-model="open"
      :value="form"
      :title="form.id ? '编辑课程' : '新增课程'"
      :busy="busy"
      @save="submit"
      :width="660"
    >
      <el-form-item label="课程名称" required><el-input v-model="form.name" maxlength="120" clearable /></el-form-item>
      <div class="ops-grid">
        <el-form-item label="认证类别" required>
          <el-select v-model="form.category" filterable placeholder="选择类别">
            <el-option
              v-for="c in categories"
              :key="c.code"
              :value="c.code!"
              :label="c.name + (c.status === '0' ? '（停用）' : '')"
              :disabled="c.status !== '1'"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="form.id && form.status === '1' ? '学费（下架后可改）' : '学费（元）'" required
          ><el-input-number
            v-model="form.price"
            :disabled="!!form.id && form.status === '1'"
            :controls="false"
            :precision="2"
            :min="0"
            :max="21474836.47"
        /></el-form-item>
        <el-form-item label="总课时" required
          ><el-input-number v-model="form.totalHours" :min="1" :precision="0" controls-position="right"
        /></el-form-item>
        <el-form-item label="培训天数"
          ><el-input-number
            v-model="form.trainingDays"
            :min="1"
            :precision="0"
            controls-position="right"
            placeholder="选填"
        /></el-form-item>
        <el-form-item label="授课方式" required
          ><el-select v-model="form.teachingMode"
            ><el-option v-for="v in modes" :key="v" :value="v" :label="v" /></el-select
        ></el-form-item>
        <el-form-item label="班型"
          ><el-select
            v-model="form.classType"
            placeholder="选择或输入"
            clearable
            filterable
            allow-create
            default-first-option
          >
            <el-option v-for="v in classTypes" :key="v" :value="v" :label="v" /> </el-select
        ></el-form-item>
      </div>
      <ContactSelect v-model="form.contactId" />
      <el-form-item label="课程简介" :required="form.status === '1'">
        <MarkdownEditor v-model="form.intro" :rows="3" />
      </el-form-item>
      <el-form-item label="适合人群"><el-input v-model="form.audience" maxlength="200" /></el-form-item>
      <el-form-item label="补充说明"
        ><el-input v-model="form.deliveryDesc" maxlength="100" placeholder="选填"
      /></el-form-item>
      <div class="ops-grid">
        <el-form-item label="课程封面"><Photo v-model="form.coverUrl" /></el-form-item>
        <div>
          <el-form-item label="支付开关">
            <el-switch v-model="form.onlinePayEnabled" class="mr10" />
            <span>{{ purchaseMode(form.onlinePayEnabled) }}</span>
          </el-form-item>
          <el-form-item v-if="!form.id" label="上架状态"
            ><el-radio-group v-model="form.status"
              ><el-radio value="0">下架</el-radio><el-radio value="1">上架</el-radio></el-radio-group
            ></el-form-item
          >
          <el-checkbox v-model="form.isHomeRecommend" :true-value="1" :false-value="0">首页推荐</el-checkbox>
        </div>
      </div>
      <el-form-item v-if="form.isHomeRecommend || form.shortTitle" label="首页短标题">
        <el-input v-model="form.shortTitle" maxlength="120" placeholder="默认使用课程名称" />
      </el-form-item>
    </EditorPanel>
  </div>
</template>
<script setup lang="ts" name="Course">
import { paymentChange, toggleSale, usePaymentMode } from '@/components/Operations/sales'
import { ref, computed, watch } from '@vue/runtime-core'
import {
  listCourses,
  listCourseOptions,
  categoryOptions,
  addCourse,
  getCourse,
  updateCourse,
  changeCourseStatus,
  delCourse,
  moveCourse
} from '@/api/course'
import type { BizCourse, CourseCategory, CourseQueryParams } from '@/types/api/course'
import EnrollmentPolicy from './EnrollmentPolicy.vue'
import ManualOrder from '../order/ManualOrder.vue'
import Workspace from '@/components/Operations/Workspace.vue'
import MarkdownEditor from '@/components/Operations/MarkdownEditor.vue'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import type { Direction } from '@/components/Operations/workspace'
import RowOrder from '@/components/Operations/RowOrder.vue'
import ContactSelect from '@/components/Operations/ContactSelect.vue'
import SaleActions from '@/components/Operations/SaleActions.vue'
import Photo from '@/components/Operations/Photo.vue'
import { media } from '@/components/Operations/media'
import { can, invalid, useWorkspace } from '@/components/Operations/workspace'
const { mockPayment, purchaseMode } = usePaymentMode()
const manual = ref<InstanceType<typeof ManualOrder>>()
const permission = 'business:course:'
const router = useRouter(),
  route = useRoute()
const currency = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
})
const categories = ref<CourseCategory[]>([])
const featured = ref<BizCourse[]>([])
const modes = ['线下实训', '在线直播', '混合授课']
const classTypes = ['全日制脱产', '周末精讲', '晚间班', '专家冲刺']
async function options() {
  const [cats, opts] = await Promise.all([categoryOptions(), listCourseOptions()])
  categories.value = cats.data || []
  featured.value = (opts.data || []).filter(
    (r) =>
      r.status === '1' && r.isHomeRecommend && categories.value.some((k) => k.code === r.category && k.status === '1')
  )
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
  remove,
  move,
  sorting,
  sortMode
} = useWorkspace(listCourses, (): CourseQueryParams => ({}), options)
const filtered = computed(() => Object.values(query.value).some((x) => x != null && x !== ''))
const fromRoute = () => (typeof route.query.category === 'string' ? route.query.category : undefined)
query.value.category = fromRoute()
watch(
  () => route.fullPath,
  () => {
    if (route.path === '/business/course') {
      query.value = { category: fromRoute() }
      sorting.value = false
      search()
    }
  }
)
function rank(row: BizCourse) {
  const idx = featured.value.findIndex((x) => x.id === row.id)
  return idx < 0 ? '上架后推荐' : idx < 2 ? '首页第 ' + (idx + 1) + ' 位' : '推荐候补'
}
type CourseForm = BizCourse & { price?: number }
const blank = (): CourseForm => ({
  name: '',
  category: categories.value.find((c) => c.code === query.value.category && c.status === '1')?.code || '',
  priceFen: 0,
  onlinePayEnabled: true,
  status: '0',
  teachingMode: '线下实训',
  isHomeRecommend: 0
})
const form = ref(blank())
let wasOnline = false
async function edit(row?: BizCourse) {
  const current = beginEdit()
  const f = row ? (await getCourse(row.id!)).data : undefined
  if (!current() || (row && !f)) return
  wasOnline = !!f?.onlinePayEnabled
  if (f) {
    const [mode, kind] = f.deliveryDesc?.split(' · ') || []
    if (
      mode === f.teachingMode &&
      f.deliveryDesc === mode + ' · ' + kind &&
      (kind === '近期开班' || (!f.classType && classTypes.includes(kind)))
    ) {
      if (!f.classType && kind !== '近期开班') f.classType = kind
      f.deliveryDesc = ''
    }
    form.value = {
      ...f,
      sortOrder: undefined,
      shortTitle: f.shortTitle === f.name ? '' : f.shortTitle,
      price: f.priceFen / 100
    }
  } else form.value = blank()
  open.value = true
}
function submit() {
  const { price, ...f } = form.value
  if (!f.name.trim()) return invalid('请填写课程名称')
  if (!f.category) return invalid('请选择认证类别')
  if (price == null || !Number.isFinite(price)) return invalid('请填写学费')
  if (!f.totalHours) return invalid('请选择总课时')
  if (!f.teachingMode) return invalid('请选择授课方式')
  if ((f.classType?.length || 0) > 60) return invalid('班型不能超过60个字')
  if (f.status === '1') {
    if (!categories.value.some((c) => c.code === f.category && c.status === '1')) return invalid('请先启用认证类别')
    if (!price) return invalid('上架课程的学费须大于零')
    if (!f.intro?.trim()) return invalid('请先填写课程简介')
  }
  return run(async () => {
    const changed = f.id && !!f.onlinePayEnabled !== wasOnline
    const changeReason = changed ? await paymentChange('course', f.id!, !!f.onlinePayEnabled) : undefined
    if (changed && !changeReason) return false
    const body = { ...f, changeReason, priceFen: Math.round(price * 100) }
    await (f.id ? updateCourse : addCourse)(body)
    open.value = false
  })
}
async function toggle(row: BizCourse) {
  const off = row.status === '1'
  if (!(await toggleSale('course', row, mockPayment.value))) return
  return run(() => changeCourseStatus(row.id!, off ? '0' : '1', row.version), off ? '已下架' : '已上架')
}
function drop(row: BizCourse) {
  return remove(row.name, () => delCourse(row.id!))
}
</script>
